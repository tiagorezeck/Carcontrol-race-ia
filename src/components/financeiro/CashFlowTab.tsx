import { useMemo } from 'react';
import { useApp } from '@/contexts/AppContext';
import { parseISO, startOfDay, endOfDay } from 'date-fns';
import { CashFlowRecord } from '@/types/cashflow';
import { calculateKPIs, prepareChartData } from '@/utils/cashFlowEngine';
import { CashFlowKPIs } from './CashFlowKPIs';
import { CashFlowChart } from './CashFlowChart';
import { DailyTransactionsList } from './DailyTransactionsList';

interface Props {
  periodoInicio: string;
  periodoFim: string;
}

export function CashFlowTab({ periodoInicio, periodoFim }: Props) {
  const { data } = useApp();

  // 1. Unifica todos os registros de vendas, despesas e movimentações em CashFlowRecord[]
  const allRecords = useMemo(() => {
    const list: CashFlowRecord[] = [];

    // A) Vendas (Entradas)
    (data.vendas || []).forEach(v => {
      const dStr = v.dataVenda || (v as unknown as { data?: string }).data || new Date().toISOString().split('T')[0];
      const dt = new Date(dStr + 'T12:00:00');
      const isPaid = v.pago || v.status === 'concluido' || v.status === 'faturado' || v.status === 'paga';
      list.push({
        id: v.id,
        sourceType: 'venda',
        DataParsed: dt,
        Valor: Math.abs(v.valorTotal || 0),
        Status: isPaid ? 'Realizado' : 'Previsto',
        Situação: isPaid ? 'Quitado' : 'Pendente',
        Descrição: v.numeroVenda ? `Venda #${v.numeroVenda}` : (v.observacoes || 'Venda / Ordem de Serviço'),
        Cliente: v.clienteNome || 'Cliente Balcão',
        Categoria: 'Receitas de Serviços / Peças',
        FormaPagamento: v.formaPagamento || 'pix',
        Conta: 'Caixa Geral'
      });
    });

    // B) Despesas (Saídas)
    (data.despesas || []).forEach(d => {
      const dStr = d.dataPagamento || d.dataVencimento || new Date().toISOString().split('T')[0];
      const dt = new Date(dStr + 'T12:00:00');
      list.push({
        id: d.id,
        sourceType: 'despesa',
        DataParsed: dt,
        Valor: -Math.abs(d.valor || 0),
        Status: d.pago ? 'Realizado' : 'Previsto',
        Situação: d.pago ? 'Quitado' : 'Pendente',
        Descrição: d.descricao || 'Despesa Operacional',
        Cliente: d.fornecedor || d.favorecido || 'Fornecedor',
        Categoria: d.categoria || 'Despesas Gerais',
        FormaPagamento: d.formaPagamento || 'boleto',
        Conta: d.contaId || 'Caixa Geral'
      });
    });

    // C) Movimentações de Caixa diretas (se não oriundas de id duplo)
    (data.movimentacoesCaixa || []).forEach(m => {
      if (m.id?.startsWith('desp_') || m.id?.startsWith('venda_')) return;
      const dStr = m.data || new Date().toISOString().split('T')[0];
      const dt = new Date(dStr + 'T12:00:00');
      const isIncome = m.tipo === 'entrada';
      const isConfirmed = m.status === 'confirmado' || m.status === 'realizado';
      list.push({
        id: m.id,
        sourceType: 'movimentacao',
        DataParsed: dt,
        Valor: isIncome ? Math.abs(m.valor || 0) : -Math.abs(m.valor || 0),
        Status: isConfirmed ? 'Realizado' : 'Previsto',
        Situação: isConfirmed ? 'Quitado' : 'Pendente',
        Descrição: m.descricao || 'Movimentação Bancária/Caixa',
        Cliente: m.responsavel || m.banco || '',
        Categoria: m.categoria || (isIncome ? 'Outras Receitas' : 'Outras Despesas'),
        FormaPagamento: m.formaPagamento || 'pix',
        SaldoEmConta: m.saldoMomento,
        Conta: m.banco || m.contaId || 'Caixa Geral'
      });
    });

    // D) Ordens de Serviço a Faturar (OS p/ Faturar)
    (data.ordensServico || []).forEach(o => {
      const jaEmVendas = (data.vendas || []).some(v => v.ordemServicoId === o.id);
      if (jaEmVendas) return;

      const dStr = (o.dataAbertura || '').split('T')[0] || new Date().toISOString().split('T')[0];
      const dt = new Date(dStr + 'T12:00:00');
      const totalOS = o.itens?.reduce((s, i) => s + (i.quantidade * i.valorUnitario), 0) || 0;
      if (totalOS <= 0) return;

      const cli = (data.clientes || []).find(c => c.id === o.clienteId);
      const isConcluido = o.statusId === 'concluido' || o.statusId === 'faturado' || o.statusId === 'st5';

      list.push({
        id: o.id,
        sourceType: 'ordem_servico',
        DataParsed: dt,
        Valor: Math.abs(totalOS),
        Status: isConcluido ? 'Realizado' : 'Previsto',
        Situação: isConcluido ? 'Quitado' : 'Pendente',
        Descrição: `OS #${o.numero} (A Faturar)`,
        Cliente: cli?.nome || 'Cliente OS',
        Categoria: 'Receitas de Serviços OS',
        FormaPagamento: 'a_faturar',
        Conta: 'Caixa Geral'
      });
    });

    return list.sort((a, b) => a.DataParsed.getTime() - b.DataParsed.getTime());
  }, [data.vendas, data.despesas, data.movimentacoesCaixa, data.ordensServico, data.clientes]);

  // 2. Converte datas de filtro
  const startDate = useMemo(() => {
    try {
      return parseISO(periodoInicio);
    } catch {
      return new Date();
    }
  }, [periodoInicio]);

  const endDate = useMemo(() => {
    try {
      return parseISO(periodoFim);
    } catch {
      return new Date();
    }
  }, [periodoFim]);

  // 3. Registros do período
  const recordsInPeriod = useMemo(() => {
    const sTime = startOfDay(startDate).getTime();
    const eTime = endOfDay(endDate).getTime();
    return allRecords.filter(r => {
      const t = r.DataParsed.getTime();
      return t >= sTime && t <= eTime;
    });
  }, [allRecords, startDate, endDate]);

  // 4. KPIs do Período
  const kpis = useMemo(() => {
    return calculateKPIs(recordsInPeriod, allRecords, startDate);
  }, [recordsInPeriod, allRecords, startDate]);

  // 5. Dados Diários para o Gráfico
  const chartData = useMemo(() => {
    return prepareChartData(recordsInPeriod, startDate, endDate, kpis.saldoAnterior);
  }, [recordsInPeriod, startDate, endDate, kpis.saldoAnterior]);

  return (
    <div className="space-y-6 animate-in fade-in duration-300">
      {/* Topo: KPIs em 4 Cards */}
      <CashFlowKPIs kpis={kpis} />

      {/* Centro: Gráfico Composto (Barras + Linha de Saldo) */}
      <CashFlowChart data={chartData} title="FDC - Fluxo de Caixa Diário" />

      {/* Base: Lançamentos Diários Agrupados em Accordion com Suporte a Edição */}
      <DailyTransactionsList records={recordsInPeriod} />
    </div>
  );
}
