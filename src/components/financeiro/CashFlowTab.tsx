import { useState, useMemo } from 'react';
import { useApp } from '@/contexts/AppContext';
import { parseISO, startOfDay, endOfDay, addMonths, subMonths, startOfMonth, endOfMonth, format } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { Calendar, ChevronLeft, ChevronRight, Clock, RefreshCcw } from 'lucide-react';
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
  const [monthOffset, setMonthOffset] = useState<number>(0);

  // Base date para navegação mensal
  const baseDate = useMemo(() => {
    try {
      return parseISO(periodoInicio);
    } catch {
      return new Date();
    }
  }, [periodoInicio]);

  // Data de início e fim efetivamente visualizadas no DFC
  const { startDate, endDate, monthLabel } = useMemo(() => {
    if (monthOffset === 0 && periodoInicio && periodoFim) {
      const s = parseISO(periodoInicio);
      const e = parseISO(periodoFim);
      return {
        startDate: s,
        endDate: e,
        monthLabel: format(s, "MMMM 'de' yyyy", { locale: ptBR })
      };
    }

    const targetDate = addMonths(baseDate, monthOffset);
    const s = startOfMonth(targetDate);
    const e = endOfMonth(targetDate);

    return {
      startDate: s,
      endDate: e,
      monthLabel: format(targetDate, "MMMM 'de' yyyy", { locale: ptBR })
    };
  }, [baseDate, monthOffset, periodoInicio, periodoFim]);

  // 1. Unifica todos os registros de vendas, despesas e movimentações em CashFlowRecord[]
  const allRecords = useMemo(() => {
    const list: CashFlowRecord[] = [];
    const seenIds = new Set<string>();
    const vendaIds = new Set<string>();
    const despesaIds = new Set<string>();
    const osIdsWithVenda = new Set<string>();

    // A) Vendas (Entradas)
    (data.vendas || []).forEach(v => {
      if (!v.id || seenIds.has(v.id)) return;
      seenIds.add(v.id);
      vendaIds.add(v.id);
      if (v.ordemServicoId) osIdsWithVenda.add(v.ordemServicoId);

      const dStr = v.dataVenda || (v as unknown as { data?: string }).data || new Date().toISOString().split('T')[0];
      const dt = new Date(dStr + 'T12:00:00');
      const isCancelled = v.status === 'cancelada' || v.status === 'devolvida';
      const isPaid = !isCancelled && (v.pago || v.status === 'concluido' || v.status === 'faturado' || v.status === 'paga');

      list.push({
        id: v.id,
        sourceType: 'venda',
        DataParsed: dt,
        Valor: Math.abs(v.valorTotal || 0),
        Status: isCancelled ? 'Cancelado' : isPaid ? 'Realizado' : 'Previsto',
        Situação: isCancelled ? 'Cancelado' : isPaid ? 'Quitado' : 'Pendente',
        Descrição: v.tipo === 'ordem_servico' 
          ? `OS #${data.ordensServico?.find(o => o.id === v.ordemServicoId)?.numero || ''} (Faturada)` 
          : (v.numeroVenda ? `Venda #${v.numeroVenda}` : (v.observacoes || 'Venda Balcão')),
        Cliente: data.clientes?.find(c => c.id === v.clienteId)?.nome || v.clienteNome || 'Consumidor Final',
        Categoria: 'Receitas de Serviços / Peças',
        FormaPagamento: v.formaPagamento || 'pix',
        Conta: 'Caixa Geral'
      });
    });

    // B) Despesas (Saídas)
    (data.despesas || []).forEach(d => {
      if (!d.id || seenIds.has(d.id)) return;
      seenIds.add(d.id);
      despesaIds.add(d.id);

      const dStr = d.dataPagamento || d.dataVencimento || new Date().toISOString().split('T')[0];
      const dt = new Date(dStr + 'T12:00:00');
      const plano = (data.planoContas || []).find(p => p.codigo === d.categoria);
      const isCancelled = (d as unknown as { status?: string }).status === 'cancelado';

      list.push({
        id: d.id,
        sourceType: 'despesa',
        DataParsed: dt,
        Valor: -Math.abs(d.valor || 0),
        Status: isCancelled ? 'Cancelado' : d.pago ? 'Realizado' : 'Previsto',
        Situação: isCancelled ? 'Cancelado' : d.pago ? 'Quitado' : 'Pendente',
        Descrição: d.descricao || 'Despesa Operacional',
        Cliente: d.fornecedorId || d.fornecedor || d.favorecido || plano?.nome || 'Fornecedor',
        Categoria: plano?.nome || d.categoria || 'Despesas Gerais',
        FormaPagamento: d.formaPagamento || 'boleto',
        Conta: data.contasBancarias?.find(c => c.id === d.contaId)?.nome || d.contaId || 'Caixa Geral'
      });
    });

    // C) Movimentações de Caixa diretas (apenas movimentações avulsas / transferências, sem duplicar vendas ou despesas)
    (data.movimentacoesCaixa || []).forEach(m => {
      if (!m.id || seenIds.has(m.id)) return;

      // Se a movimentação referencia uma venda ou despesa que já foi incluída, não duplica!
      if (m.referencia && (vendaIds.has(m.referencia) || despesaIds.has(m.referencia) || osIdsWithVenda.has(m.referencia))) {
        return;
      }
      if (vendaIds.has(m.id) || despesaIds.has(m.id)) {
        return;
      }
      if (m.id.startsWith('desp_') || m.id.startsWith('venda_')) {
        return;
      }

      seenIds.add(m.id);

      const dStr = m.data || new Date().toISOString().split('T')[0];
      const dt = new Date(dStr + 'T12:00:00');
      const isTransfer = m.tipo === 'transferencia';
      const isIncome = m.tipo === 'entrada';
      const isCancelled = m.status === 'cancelado';
      const isConfirmed = !isCancelled && (m.status === 'confirmado' || m.status === 'realizado');

      list.push({
        id: m.id,
        sourceType: isTransfer ? 'transferencia' : 'movimentacao',
        DataParsed: dt,
        Valor: isTransfer ? m.valor : (isIncome ? Math.abs(m.valor || 0) : -Math.abs(m.valor || 0)),
        Status: isCancelled ? 'Cancelado' : isTransfer ? 'Transferência' : isConfirmed ? 'Realizado' : 'Previsto',
        Situação: isCancelled ? 'Cancelado' : isTransfer ? 'Transferência' : isConfirmed ? 'Quitado' : 'Pendente',
        Descrição: m.descricao || (isTransfer ? 'Transferência entre Contas' : 'Movimentação Bancária/Caixa'),
        Cliente: m.responsavel || m.banco || '',
        Categoria: m.categoria || (isTransfer ? 'Transferência Interna' : (isIncome ? 'Outras Receitas' : 'Outras Despesas')),
        FormaPagamento: m.formaPagamento || 'pix',
        SaldoEmConta: m.saldoMomento,
        Conta: m.banco || m.contaId || 'Caixa Geral'
      });
    });

    // D) Ordens de Serviço a Faturar (OSs não faturadas em vendas)
    (data.ordensServico || []).forEach(o => {
      if (osIdsWithVenda.has(o.id) || (data.vendas || []).some(v => v.ordemServicoId === o.id)) return;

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
  }, [data.vendas, data.despesas, data.movimentacoesCaixa, data.ordensServico, data.clientes, data.planoContas, data.contasBancarias]);

  // 3. Registros do período selecionado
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
      {/* NAVEGADOR DE PERÍODO/MÊS DO DFC (Mês Anterior, Mês Atual, Próximos Meses) */}
      <div className="bg-card border border-border rounded-2xl p-4 shadow-2xs flex flex-col sm:flex-row items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="p-2.5 bg-primary/10 text-primary rounded-xl">
            <Calendar className="w-5 h-5" />
          </div>
          <div>
            <span className="text-[10px] font-black uppercase text-muted-foreground tracking-widest block">
              Período de Análise DFC
            </span>
            <h3 className="text-base font-black text-foreground capitalize">
              {monthLabel}
            </h3>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto justify-end">
          {/* Botão Mês Anterior */}
          <button
            onClick={() => setMonthOffset(prev => prev - 1)}
            className="px-3 py-1.5 rounded-xl border border-border hover:bg-muted font-bold text-xs flex items-center gap-1 transition text-foreground"
            title="Ver Mês Anterior"
          >
            <ChevronLeft className="w-4 h-4" />
            <span>Mês Anterior</span>
          </button>

          {/* Botão Reset / Mês Atual */}
          {monthOffset !== 0 && (
            <button
              onClick={() => setMonthOffset(0)}
              className="px-3 py-1.5 rounded-xl bg-primary text-white font-bold text-xs flex items-center gap-1 transition shadow-xs"
            >
              <RefreshCcw className="w-3.5 h-3.5" />
              <span>Mês Atual</span>
            </button>
          )}

          {/* Botão Próximo Mês / Projeção */}
          <button
            onClick={() => setMonthOffset(prev => prev + 1)}
            className="px-3 py-1.5 rounded-xl border border-border hover:bg-muted font-bold text-xs flex items-center gap-1 transition text-foreground"
            title="Ver Próximo Mês / Projeções"
          >
            <span>Próximo Mês</span>
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Topo: KPIs em 4 Cards */}
      <CashFlowKPIs kpis={kpis} />

      {/* Centro: Gráfico Composto (Barras + Linha de Saldo) */}
      <CashFlowChart data={chartData} title="FDC - Fluxo de Caixa Diário" />

      {/* Base: Lançamentos Diários Agrupados em Accordion com Suporte a Edição */}
      <DailyTransactionsList records={recordsInPeriod} />
    </div>
  );
}
