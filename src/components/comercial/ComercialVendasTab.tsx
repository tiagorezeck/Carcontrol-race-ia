"use client";

import { useState, useMemo, useEffect } from 'react';
import { useApp } from '@/contexts/AppContext';
import { 
  BarChart3, Calendar, Search, Download, Printer, 
  ShoppingCart, FileText, TrendingUp, DollarSign, Wrench, Package,
  User, Car, X, Eye, ArrowUpRight
} from 'lucide-react';
import type { Venda, OrdemServico, Cliente, FormaPagamento } from '@/types/mecanicaflow';
import { useOficinaConfig } from '@/pages/ConfiguracoesPage';
import { ReceiptDocument } from '@/components/financeiro/ReceiptDocument';
import { toast } from 'sonner';

export interface UnifiedBillingItem {
  id: string;
  sourceType: 'venda' | 'os';
  numeroFormatado: string;
  data: string;
  dataParsed: Date;
  clienteId?: string;
  clienteNome: string;
  clienteTelefone?: string;
  carroId?: string;
  carroDescricao?: string;
  carroPlaca?: string;
  vendedorMecanicoNome?: string;
  formaPagamento: FormaPagamento;
  parcelas?: number;
  valorTotal: number;
  desconto: number;
  valorBruto: number;
  totalPecas: number;
  totalServicos: number;
  qtdItens: number;
  resumoItens: string;
  itensDetalhados: Array<{
    descricao: string;
    quantidade: number;
    valorUnitario: number;
    valorTotal: number;
    tipo: 'peca' | 'servico' | 'produto';
  }>;
  rawVenda?: Venda;
  rawOS?: OrdemServico;
}

interface ComercialVendasTabProps {
  vendasPeriodo?: Venda[];
  clientes?: Cliente[];
  periodoInicio?: string;
  periodoFim?: string;
}

export function ComercialVendasTab({ periodoInicio, periodoFim }: ComercialVendasTabProps) {
  const { data } = useApp();
  const { config } = useOficinaConfig();

  // Estados de filtros
  const [periodoPredefinido, setPeriodoPredefinido] = useState<
    'hoje' | 'ontem' | '7dias' | '30dias' | 'este_mes' | 'mes_anterior' | 'personalizado'
  >('este_mes');
  
  const [dataInicio, setDataInicio] = useState(() => {
    if (periodoInicio) return periodoInicio;
    const d = new Date();
    return new Date(d.getFullYear(), d.getMonth(), 1).toISOString().split('T')[0];
  });
  const [dataFim, setDataFim] = useState(() => {
    if (periodoFim) return periodoFim;
    return new Date().toISOString().split('T')[0];
  });

  // Atualizar quando props mudam se fornecidas
  useEffect(() => {
    if (periodoInicio) setDataInicio(periodoInicio);
    if (periodoFim) setDataFim(periodoFim);
  }, [periodoInicio, periodoFim]);

  const [filtroTipo, setFiltroTipo] = useState<'todos' | 'venda' | 'os'>('todos');
  const [filtroPagamento, setFiltroPagamento] = useState<string>('todos');
  const [busca, setBusca] = useState('');

  // Modal de Detalhes e Recibo
  const [selectedItem, setSelectedItem] = useState<UnifiedBillingItem | null>(null);
  const [receiptVenda, setReceiptVenda] = useState<Venda | null>(null);

  // Aplicação rápida de períodos
  const handlePeriodoChange = (tipo: 'hoje' | 'ontem' | '7dias' | '30dias' | 'este_mes' | 'mes_anterior' | 'personalizado') => {
    setPeriodoPredefinido(tipo);
    const hoje = new Date();
    const hojeStr = hoje.toISOString().split('T')[0];

    if (tipo === 'hoje') {
      setDataInicio(hojeStr);
      setDataFim(hojeStr);
    } else if (tipo === 'ontem') {
      const ontem = new Date(hoje);
      ontem.setDate(ontem.getDate() - 1);
      const ontemStr = ontem.toISOString().split('T')[0];
      setDataInicio(ontemStr);
      setDataFim(ontemStr);
    } else if (tipo === '7dias') {
      const d = new Date(hoje);
      d.setDate(d.getDate() - 6);
      setDataInicio(d.toISOString().split('T')[0]);
      setDataFim(hojeStr);
    } else if (tipo === '30dias') {
      const d = new Date(hoje);
      d.setDate(d.getDate() - 29);
      setDataInicio(d.toISOString().split('T')[0]);
      setDataFim(hojeStr);
    } else if (tipo === 'este_mes') {
      const primeiro = new Date(hoje.getFullYear(), hoje.getMonth(), 1).toISOString().split('T')[0];
      setDataInicio(primeiro);
      setDataFim(hojeStr);
    } else if (tipo === 'mes_anterior') {
      const primeiro = new Date(hoje.getFullYear(), hoje.getMonth() - 1, 1).toISOString().split('T')[0];
      const ultimo = new Date(hoje.getFullYear(), hoje.getMonth(), 0).toISOString().split('T')[0];
      setDataInicio(primeiro);
      setDataFim(ultimo);
    }
  };

  // Consolidação Unificada de Vendas e OSs Faturadas
  const itensUnificados = useMemo(() => {
    const lista: UnifiedBillingItem[] = [];
    const clientesMap = new Map((data.clientes || []).map(c => [c.id, c]));
    const carrosMap = new Map((data.carros || []).map(c => [c.id, c]));
    const usuariosMap = new Map((data.usuarios || []).map(u => [u.id, u]));
    const osMap = new Map((data.ordensServico || []).map(o => [o.id, o]));

    // 1. Processar todas as vendas registradas (balcão e OS)
    (data.vendas || []).forEach(v => {
      if (v.status === 'cancelada') return;

      const dataVendaStr = v.dataVenda ? v.dataVenda.split('T')[0] : '';
      const dataParsed = v.dataVenda ? new Date(v.dataVenda) : new Date();

      const cliente = v.clienteId ? clientesMap.get(v.clienteId) : undefined;
      const linkedOS = v.ordemServicoId ? osMap.get(v.ordemServicoId) : undefined;
      const carro = linkedOS ? carrosMap.get(linkedOS.carroId) : undefined;
      const vendedor = v.vendedorId ? usuariosMap.get(v.vendedorId) : undefined;

      const itens = v.itens || [];
      const totalPecas = itens
        .filter(i => i.tipo === 'peca' || i.tipo === 'produto')
        .reduce((sum, i) => sum + (i.quantidade * i.valorUnitario), 0);
      const totalServicos = itens
        .filter(i => i.tipo === 'servico')
        .reduce((sum, i) => sum + (i.quantidade * i.valorUnitario), 0);
      const valorBruto = itens.reduce((sum, i) => sum + (i.quantidade * i.valorUnitario), 0);

      const isOS = !!v.ordemServicoId || !!linkedOS;
      const numeroFormatado = isOS 
        ? `OS #${linkedOS?.numero || v.ordemServicoId?.replace('os_', '') || ''}`
        : `Venda #${v.id.substring(0, 6).toUpperCase()}`;

      const itensDetalhados = itens.map(i => ({
        descricao: i.descricao,
        quantidade: i.quantidade,
        valorUnitario: i.valorUnitario,
        valorTotal: i.quantidade * i.valorUnitario,
        tipo: (i.tipo === 'servico' ? 'servico' : 'peca') as 'peca' | 'servico' | 'produto'
      }));

      const resumo = itens.length === 1 
        ? itens[0].descricao 
        : `${itens.length} itens (${itens.map(i => i.descricao).slice(0, 2).join(', ')}${itens.length > 2 ? '...' : ''})`;

      lista.push({
        id: v.id,
        sourceType: isOS ? 'os' : 'venda',
        numeroFormatado,
        data: dataVendaStr,
        dataParsed,
        clienteId: v.clienteId || linkedOS?.clienteId,
        clienteNome: cliente?.nome || 'Cliente Balcão / Avulso',
        clienteTelefone: cliente?.telefone,
        carroId: carro?.id,
        carroDescricao: carro ? `${carro.modelo} ${carro.marca || ''}`.trim() : undefined,
        carroPlaca: carro?.placa,
        vendedorMecanicoNome: vendedor?.nome || (linkedOS?.mecanicoId ? usuariosMap.get(linkedOS.mecanicoId)?.nome : undefined),
        formaPagamento: v.formaPagamento || 'pix',
        parcelas: v.parcelas,
        valorTotal: v.valorTotal || 0,
        desconto: v.desconto || 0,
        valorBruto: valorBruto || v.valorTotal || 0,
        totalPecas,
        totalServicos,
        qtdItens: itens.length,
        resumoItens: resumo,
        itensDetalhados,
        rawVenda: v,
        rawOS: linkedOS
      });
    });

    // 2. Incluir OSs com status faturado/concluído que eventualmente não geraram registro de venda separado
    const vendasOSIds = new Set(
      (data.vendas || [])
        .filter(v => v.ordemServicoId && v.status !== 'cancelada')
        .map(v => v.ordemServicoId as string)
    );

    (data.ordensServico || []).forEach(os => {
      const isFaturada = os.statusId === 'st6' || os.statusId === 'wf_finalizado' || os.statusId === 'concluido' || os.statusId === 'faturar';
      if (!isFaturada || vendasOSIds.has(os.id)) return;

      const dataStr = os.dataFinalizacao ? os.dataFinalizacao.split('T')[0] : (os.dataCriacao ? os.dataCriacao.split('T')[0] : '');
      const dataParsed = os.dataFinalizacao ? new Date(os.dataFinalizacao) : (os.dataCriacao ? new Date(os.dataCriacao) : new Date());

      const cliente = clientesMap.get(os.clienteId);
      const carro = carrosMap.get(os.carroId);
      const mecanico = os.mecanicoId ? usuariosMap.get(os.mecanicoId) : undefined;

      const itens = os.itens || [];
      const totalPecas = itens
        .filter(i => i.tipo === 'peca' || i.tipo === 'produto')
        .reduce((sum, i) => sum + (i.quantidade * i.valorUnitario), 0);
      const totalServicos = itens
        .filter(i => i.tipo === 'servico')
        .reduce((sum, i) => sum + (i.quantidade * i.valorUnitario), 0);
      const totalGeral = totalPecas + totalServicos;

      const itensDetalhados = itens.map(i => ({
        descricao: i.descricao,
        quantidade: i.quantidade,
        valorUnitario: i.valorUnitario,
        valorTotal: i.quantidade * i.valorUnitario,
        tipo: (i.tipo === 'servico' ? 'servico' : 'peca') as 'peca' | 'servico' | 'produto'
      }));

      const resumo = itens.length === 1 
        ? itens[0].descricao 
        : `${itens.length} itens (${itens.map(i => i.descricao).slice(0, 2).join(', ')}${itens.length > 2 ? '...' : ''})`;

      lista.push({
        id: `os_${os.id}`,
        sourceType: 'os',
        numeroFormatado: `OS #${os.numero}`,
        data: dataStr,
        dataParsed,
        clienteId: os.clienteId,
        clienteNome: cliente?.nome || 'Cliente não identificado',
        clienteTelefone: cliente?.telefone,
        carroId: carro?.id,
        carroDescricao: carro ? `${carro.modelo} ${carro.marca || ''}`.trim() : undefined,
        carroPlaca: carro?.placa,
        vendedorMecanicoNome: mecanico?.nome,
        formaPagamento: 'pix',
        valorTotal: totalGeral,
        desconto: 0,
        valorBruto: totalGeral,
        totalPecas,
        totalServicos,
        qtdItens: itens.length,
        resumoItens: resumo,
        itensDetalhados,
        rawOS: os
      });
    });

    // Ordenação decrescente: mais recentes primeiro
    return lista.sort((a, b) => b.dataParsed.getTime() - a.dataParsed.getTime());
  }, [data.vendas, data.ordensServico, data.clientes, data.carros, data.usuarios]);

  // Filtragem
  const itensFiltrados = useMemo(() => {
    return itensUnificados.filter(item => {
      // Filtro de Data
      if (dataInicio && item.data && item.data < dataInicio) return false;
      if (dataFim && item.data && item.data > dataFim) return false;

      // Filtro de Tipo
      if (filtroTipo !== 'todos' && item.sourceType !== filtroTipo) return false;

      // Filtro de Forma de Pagamento
      if (filtroPagamento !== 'todos' && item.formaPagamento !== filtroPagamento) return false;

      // Busca por Texto
      if (busca.trim()) {
        const query = busca.toLowerCase();
        const matchesQuery = 
          item.numeroFormatado.toLowerCase().includes(query) ||
          item.clienteNome.toLowerCase().includes(query) ||
          (item.carroPlaca && item.carroPlaca.toLowerCase().includes(query)) ||
          (item.carroDescricao && item.carroDescricao.toLowerCase().includes(query)) ||
          (item.vendedorMecanicoNome && item.vendedorMecanicoNome.toLowerCase().includes(query)) ||
          item.resumoItens.toLowerCase().includes(query) ||
          item.itensDetalhados.some(i => i.descricao.toLowerCase().includes(query));
        
        if (!matchesQuery) return false;
      }

      return true;
    });
  }, [itensUnificados, dataInicio, dataFim, filtroTipo, filtroPagamento, busca]);

  // Estatísticas e Totais Consolidados do Período Filtrado
  const estatisticas = useMemo(() => {
    let totalGeral = 0;
    let totalBruto = 0;
    let totalDescontos = 0;
    let totalVendasBalcao = 0;
    let qtdVendasBalcao = 0;
    let totalOSs = 0;
    let qtdOSs = 0;
    let totalPecasOS = 0;
    let totalServicosOS = 0;

    const porFormaPagamento: Record<string, { total: number; qtd: number }> = {};

    itensFiltrados.forEach(item => {
      totalGeral += item.valorTotal;
      totalBruto += item.valorBruto;
      totalDescontos += item.desconto;

      if (item.sourceType === 'venda') {
        totalVendasBalcao += item.valorTotal;
        qtdVendasBalcao += 1;
      } else {
        totalOSs += item.valorTotal;
        qtdOSs += 1;
        totalPecasOS += item.totalPecas;
        totalServicosOS += item.totalServicos;
      }

      const forma = item.formaPagamento || 'outros';
      if (!porFormaPagamento[forma]) {
        porFormaPagamento[forma] = { total: 0, qtd: 0 };
      }
      porFormaPagamento[forma].total += item.valorTotal;
      porFormaPagamento[forma].qtd += 1;
    });

    const totalOperacoes = itensFiltrados.length;
    const ticketMedioGeral = totalOperacoes > 0 ? totalGeral / totalOperacoes : 0;
    const ticketMedioVenda = qtdVendasBalcao > 0 ? totalVendasBalcao / qtdVendasBalcao : 0;
    const ticketMedioOS = qtdOSs > 0 ? totalOSs / qtdOSs : 0;

    return {
      totalGeral,
      totalBruto,
      totalDescontos,
      totalOperacoes,
      ticketMedioGeral,
      totalVendasBalcao,
      qtdVendasBalcao,
      ticketMedioVenda,
      totalOSs,
      qtdOSs,
      ticketMedioOS,
      totalPecasOS,
      totalServicosOS,
      porFormaPagamento
    };
  }, [itensFiltrados]);

  // Exportar para CSV limpo
  const handleExportCSV = () => {
    if (itensFiltrados.length === 0) {
      toast.error('Nenhum dado para exportar no período selecionado.');
      return;
    }

    const headers = ['Tipo', 'Número', 'Data', 'Cliente', 'Telefone', 'Veículo', 'Placa', 'Vendedor/Mecânico', 'Forma Pagamento', 'Total Peças (R$)', 'Total Serviços (R$)', 'Desconto (R$)', 'Total Final (R$)'];
    
    const rows = itensFiltrados.map(i => [
      i.sourceType === 'os' ? 'Ordem de Serviço' : 'Venda Balcão',
      `"${i.numeroFormatado}"`,
      i.data ? new Date(i.data + 'T12:00:00').toLocaleDateString('pt-BR') : '',
      `"${i.clienteNome.replace(/"/g, '""')}"`,
      `"${i.clienteTelefone || ''}"`,
      `"${(i.carroDescricao || '').replace(/"/g, '""')}"`,
      `"${i.carroPlaca || ''}"`,
      `"${(i.vendedorMecanicoNome || '').replace(/"/g, '""')}"`,
      `"${i.formaPagamento.toUpperCase()}"`,
      i.totalPecas.toFixed(2),
      i.totalServicos.toFixed(2),
      i.desconto.toFixed(2),
      i.valorTotal.toFixed(2)
    ]);

    const csvContent = 'data:text/csv;charset=utf-8,\uFEFF' + 
      [headers.join(';'), ...rows.map(e => e.join(';'))].join('\n');

    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `relatorio_vendas_os_${dataInicio}_a_${dataFim}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);

    toast.success('Relatório CSV exportado com sucesso!');
  };

  const handlePrint = () => {
    window.print();
  };

  const formatCurrency = (val: number) => {
    return new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(val);
  };

  if (receiptVenda) {
    return (
      <ReceiptDocument
        venda={receiptVenda}
        cliente={data.clientes.find(c => c.id === receiptVenda.clienteId)}
        onClose={() => setReceiptVenda(null)}
      />
    );
  }

  return (
    <div className="space-y-4 animate-in fade-in duration-500 pb-8">

      {/* CABEÇALHO DO RELATÓRIO COM AÇÕES RÁPIDAS */}
      <div className="bg-card border border-border p-4 rounded-2xl shadow-sm flex flex-col md:flex-row items-start md:items-center justify-between gap-4 print:hidden">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-primary/10 flex items-center justify-center text-primary shrink-0">
            <BarChart3 className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-sm font-black text-foreground uppercase tracking-wide">
              Relatório de Vendas e Faturamento de OS
            </h2>
            <p className="text-xs text-muted-foreground">
              Demonstrativo consolidado de faturamento, vendas balcão e ordens de serviço finalizadas.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 w-full md:w-auto flex-wrap">
          <button
            type="button"
            onClick={handleExportCSV}
            className="flex items-center gap-1.5 px-3.5 py-2 bg-secondary text-foreground hover:bg-secondary/80 rounded-xl font-bold text-xs transition-colors border border-border"
          >
            <Download className="w-4 h-4 text-muted-foreground" />
            <span>Exportar CSV</span>
          </button>

          <button
            type="button"
            onClick={handlePrint}
            className="flex items-center gap-1.5 px-3.5 py-2 bg-primary text-primary-foreground hover:opacity-90 rounded-xl font-bold text-xs transition-opacity shadow-sm"
          >
            <Printer className="w-4 h-4" />
            <span>Imprimir Relatório</span>
          </button>
        </div>
      </div>

      {/* CARDS DE RESUMO / KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        {/* TOTAL GERAL FATURADO */}
        <div className="bg-card border border-border p-4 rounded-2xl shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-black text-muted-foreground uppercase tracking-wider">
              Total Faturado
            </span>
            <div className="p-2 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 rounded-xl">
              <DollarSign className="w-4 h-4" />
            </div>
          </div>
          <p className="text-2xl font-black text-foreground mt-2 font-mono tracking-tight">
            {formatCurrency(estatisticas.totalGeral)}
          </p>
          <div className="flex items-center justify-between text-[11px] text-muted-foreground mt-2 pt-2 border-t border-border/50">
            <span>{estatisticas.totalOperacoes} operações no período</span>
            <span className="font-semibold text-foreground">
              Méd. {formatCurrency(estatisticas.ticketMedioGeral)}
            </span>
          </div>
        </div>

        {/* VENDAS BALCÃO */}
        <div className="bg-card border border-border p-4 rounded-2xl shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-black text-muted-foreground uppercase tracking-wider">
              Vendas Balcão
            </span>
            <div className="p-2 bg-blue-500/10 text-blue-600 dark:text-blue-400 rounded-xl">
              <ShoppingCart className="w-4 h-4" />
            </div>
          </div>
          <p className="text-2xl font-black text-foreground mt-2 font-mono tracking-tight">
            {formatCurrency(estatisticas.totalVendasBalcao)}
          </p>
          <div className="flex items-center justify-between text-[11px] text-muted-foreground mt-2 pt-2 border-t border-border/50">
            <span>{estatisticas.qtdVendasBalcao} vendas</span>
            <span className="font-semibold text-foreground">
              Méd. {formatCurrency(estatisticas.ticketMedioVenda)}
            </span>
          </div>
        </div>

        {/* OSs FATURADAS */}
        <div className="bg-card border border-border p-4 rounded-2xl shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-black text-muted-foreground uppercase tracking-wider">
              OSs Faturadas
            </span>
            <div className="p-2 bg-purple-500/10 text-purple-600 dark:text-purple-400 rounded-xl">
              <FileText className="w-4 h-4" />
            </div>
          </div>
          <p className="text-2xl font-black text-foreground mt-2 font-mono tracking-tight">
            {formatCurrency(estatisticas.totalOSs)}
          </p>
          <div className="flex items-center justify-between text-[11px] text-muted-foreground mt-2 pt-2 border-t border-border/50">
            <span>{estatisticas.qtdOSs} OSs finalizadas</span>
            <span className="font-semibold text-foreground">
              Méd. {formatCurrency(estatisticas.ticketMedioOS)}
            </span>
          </div>
        </div>

        {/* COMPOSIÇÃO: PEÇAS VS SERVIÇOS */}
        <div className="bg-card border border-border p-4 rounded-2xl shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-black text-muted-foreground uppercase tracking-wider">
              Composição OSs
            </span>
            <div className="p-2 bg-amber-500/10 text-amber-600 dark:text-amber-400 rounded-xl">
              <TrendingUp className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-2 space-y-1">
            <div className="flex items-center justify-between text-xs">
              <span className="text-muted-foreground flex items-center gap-1">
                <Wrench className="w-3 h-3 text-primary" /> Serviços:
              </span>
              <span className="font-mono font-bold text-foreground">
                {formatCurrency(estatisticas.totalServicosOS)}
              </span>
            </div>
            <div className="flex items-center justify-between text-xs">
              <span className="text-muted-foreground flex items-center gap-1">
                <Package className="w-3 h-3 text-amber-500" /> Peças/Prod:
              </span>
              <span className="font-mono font-bold text-foreground">
                {formatCurrency(estatisticas.totalPecasOS)}
              </span>
            </div>
          </div>
          <div className="text-[10px] text-muted-foreground mt-2 pt-1 border-t border-border/50 text-right">
            Descontos: <span className="font-mono font-bold text-rose-500">-{formatCurrency(estatisticas.totalDescontos)}</span>
          </div>
        </div>
      </div>

      {/* BARRA DE FILTROS OBJETIVOS */}
      <div className="bg-card border border-border p-3.5 rounded-2xl shadow-sm space-y-3 print:hidden">
        {/* FILTROS DE PERÍODO RÁPIDO */}
        <div className="flex items-center justify-between flex-wrap gap-2">
          <div className="flex items-center gap-1.5 flex-wrap">
            <span className="text-xs font-bold text-muted-foreground mr-1 flex items-center gap-1">
              <Calendar className="w-3.5 h-3.5" /> Período:
            </span>
            {[
              { key: 'hoje', label: 'Hoje' },
              { key: 'ontem', label: 'Ontem' },
              { key: '7dias', label: 'Últimos 7 dias' },
              { key: '30dias', label: 'Últimos 30 dias' },
              { key: 'este_mes', label: 'Este Mês' },
              { key: 'mes_anterior', label: 'Mês Passado' },
              { key: 'personalizado', label: 'Personalizado' },
            ].map(p => (
              <button
                key={p.key}
                type="button"
                onClick={() => handlePeriodoChange(p.key as 'hoje' | 'ontem' | '7dias' | '30dias' | 'este_mes' | 'mes_anterior' | 'personalizado')}
                className={`px-2.5 py-1 rounded-lg text-xs font-bold transition-all ${
                  periodoPredefinido === p.key
                    ? 'bg-primary text-primary-foreground shadow-sm'
                    : 'bg-secondary/60 text-muted-foreground hover:text-foreground hover:bg-secondary'
                }`}
              >
                {p.label}
              </button>
            ))}
          </div>

          {/* INPUTS DE DATA */}
          <div className="flex items-center gap-2">
            <div className="flex items-center gap-1 bg-secondary/40 border border-border px-2 py-1 rounded-lg">
              <span className="text-[10px] font-bold text-muted-foreground uppercase">De:</span>
              <input
                type="date"
                value={dataInicio}
                onChange={e => {
                  setDataInicio(e.target.value);
                  setPeriodoPredefinido('personalizado');
                }}
                className="bg-transparent text-xs font-mono font-bold text-foreground outline-none cursor-pointer"
              />
            </div>
            <div className="flex items-center gap-1 bg-secondary/40 border border-border px-2 py-1 rounded-lg">
              <span className="text-[10px] font-bold text-muted-foreground uppercase">Até:</span>
              <input
                type="date"
                value={dataFim}
                onChange={e => {
                  setDataFim(e.target.value);
                  setPeriodoPredefinido('personalizado');
                }}
                className="bg-transparent text-xs font-mono font-bold text-foreground outline-none cursor-pointer"
              />
            </div>
          </div>
        </div>

        {/* FILTRO DE TIPO, FORMA DE PAGAMENTO E BUSCA */}
        <div className="grid grid-cols-1 md:grid-cols-12 gap-2.5 pt-2 border-t border-border/50">
          {/* BUSCA POR TEXTO */}
          <div className="md:col-span-6 relative">
            <Search className="w-4 h-4 text-muted-foreground absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Buscar por cliente, placa, veículo, número de OS/Venda ou item..."
              value={busca}
              onChange={e => setBusca(e.target.value)}
              className="w-full pl-9 pr-3 py-1.5 bg-secondary/40 border border-border rounded-xl text-xs text-foreground placeholder:text-muted-foreground outline-none focus:border-primary/50 transition-colors"
            />
            {busca && (
              <button
                type="button"
                onClick={() => setBusca('')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          {/* FILTRO DE ORIGEM/TIPO */}
          <div className="md:col-span-3">
            <select
              value={filtroTipo}
              onChange={e => setFiltroTipo(e.target.value as 'todos' | 'venda' | 'os')}
              className="w-full px-3 py-1.5 bg-secondary/40 border border-border rounded-xl text-xs font-bold text-foreground outline-none focus:border-primary/50 transition-colors"
            >
              <option value="todos">Todos (Vendas + OSs)</option>
              <option value="venda">Apenas Vendas Balcão</option>
              <option value="os">Apenas OSs Faturadas</option>
            </select>
          </div>

          {/* FILTRO DE FORMA DE PAGAMENTO */}
          <div className="md:col-span-3">
            <select
              value={filtroPagamento}
              onChange={e => setFiltroPagamento(e.target.value)}
              className="w-full px-3 py-1.5 bg-secondary/40 border border-border rounded-xl text-xs font-bold text-foreground outline-none focus:border-primary/50 transition-colors capitalize"
            >
              <option value="todos">Todas as Formas de Pagamento</option>
              <option value="pix">Pix</option>
              <option value="dinheiro">Dinheiro</option>
              <option value="credito">Cartão de Crédito</option>
              <option value="debito">Cartão de Débito</option>
              <option value="boleto">Boleto</option>
              <option value="transferencia">Transferência</option>
            </select>
          </div>
        </div>
      </div>

      {/* CABEÇALHO PARA IMPRESSÃO (visível apenas na impressão) */}
      <div className="hidden print:block p-4 border-b border-black mb-4">
        <div className="flex justify-between items-center">
          <div>
            <h1 className="text-xl font-bold uppercase">{config.nome || 'Mecânica'}</h1>
            <p className="text-xs text-gray-600">{config.cnpj ? `CNPJ: ${config.cnpj}` : ''} {config.telefone ? `• Tel: ${config.telefone}` : ''}</p>
            <p className="text-xs text-gray-600">{config.endereco || ''}</p>
          </div>
          <div className="text-right">
            <h2 className="text-base font-bold uppercase">Relatório de Vendas e Faturamento de OS</h2>
            <p className="text-xs">Período: {dataInicio ? new Date(dataInicio + 'T12:00:00').toLocaleDateString('pt-BR') : ''} até {dataFim ? new Date(dataFim + 'T12:00:00').toLocaleDateString('pt-BR') : ''}</p>
            <p className="text-xs text-gray-500">Emitido em: {new Date().toLocaleString('pt-BR')}</p>
          </div>
        </div>

        <div className="grid grid-cols-4 gap-2 mt-4 pt-3 border-t border-gray-300 text-xs">
          <div><strong>Total Faturado:</strong> {formatCurrency(estatisticas.totalGeral)}</div>
          <div><strong>Vendas Balcão:</strong> {formatCurrency(estatisticas.totalVendasBalcao)} ({estatisticas.qtdVendasBalcao})</div>
          <div><strong>OSs Faturadas:</strong> {formatCurrency(estatisticas.totalOSs)} ({estatisticas.qtdOSs})</div>
          <div><strong>Ticket Médio:</strong> {formatCurrency(estatisticas.ticketMedioGeral)}</div>
        </div>
      </div>

      {/* TABELA CONSOLIDADA DE VENDAS E OSs FATURADAS */}
      <div className="bg-card border border-border rounded-2xl overflow-x-auto shadow-sm">
        <table className="w-full text-xs">
          <thead>
            <tr className="bg-secondary/60 text-muted-foreground text-left">
              <th className="p-3.5 font-black uppercase tracking-widest text-[10px]">Data & Hora</th>
              <th className="p-3.5 font-black uppercase tracking-widest text-[10px]">Origem / Nº</th>
              <th className="p-3.5 font-black uppercase tracking-widest text-[10px]">Cliente / Veículo</th>
              <th className="p-3.5 font-black uppercase tracking-widest text-[10px]">Composição / Itens</th>
              <th className="p-3.5 font-black uppercase tracking-widest text-[10px]">Pagamento</th>
              <th className="p-3.5 font-black uppercase tracking-widest text-[10px] text-right">Valor Total</th>
              <th className="p-3.5 text-right font-black uppercase tracking-widest text-[10px] print:hidden">Ações</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {itensFiltrados.map(item => (
              <tr 
                key={item.id} 
                className="hover:bg-secondary/20 transition-colors"
              >
                {/* DATA & HORA */}
                <td className="p-3.5 font-mono text-muted-foreground whitespace-nowrap">
                  <div className="font-bold text-foreground">
                    {item.dataParsed.toLocaleDateString('pt-BR')}
                  </div>
                  <div className="text-[10px] text-muted-foreground">
                    {item.dataParsed.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}
                  </div>
                </td>

                {/* TIPO E NÚMERO */}
                <td className="p-3.5 whitespace-nowrap">
                  <div className="flex items-center gap-1.5">
                    {item.sourceType === 'os' ? (
                      <span className="flex items-center gap-1 px-2 py-0.5 rounded-md bg-purple-500/10 text-purple-600 dark:text-purple-400 font-black text-[10px] uppercase border border-purple-500/20">
                        <FileText className="w-3 h-3" />
                        {item.numeroFormatado}
                      </span>
                    ) : (
                      <span className="flex items-center gap-1 px-2 py-0.5 rounded-md bg-blue-500/10 text-blue-600 dark:text-blue-400 font-black text-[10px] uppercase border border-blue-500/20">
                        <ShoppingCart className="w-3 h-3" />
                        {item.numeroFormatado}
                      </span>
                    )}
                  </div>
                  {item.vendedorMecanicoNome && (
                    <div className="text-[10px] text-muted-foreground mt-0.5">
                      Resp: <span className="font-semibold text-foreground">{item.vendedorMecanicoNome}</span>
                    </div>
                  )}
                </td>

                {/* CLIENTE / VEÍCULO */}
                <td className="p-3.5">
                  <div className="font-bold text-foreground flex items-center gap-1.5">
                    <User className="w-3 h-3 text-muted-foreground shrink-0" />
                    <span>{item.clienteNome}</span>
                  </div>
                  {item.carroDescricao && (
                    <div className="flex items-center gap-1 text-[10px] text-muted-foreground font-semibold mt-0.5">
                      <Car className="w-3 h-3 text-primary shrink-0" />
                      <span>{item.carroDescricao}</span>
                      {item.carroPlaca && (
                        <span className="bg-secondary px-1 py-0.2 rounded font-mono text-foreground font-bold">
                          {item.carroPlaca}
                        </span>
                      )}
                    </div>
                  )}
                </td>

                {/* COMPOSIÇÃO / ITENS */}
                <td className="p-3.5 max-w-[280px]">
                  <p className="text-foreground font-medium truncate" title={item.resumoItens}>
                    {item.resumoItens}
                  </p>
                  {item.sourceType === 'os' ? (
                    <div className="flex items-center gap-2 text-[10px] text-muted-foreground mt-0.5">
                      {item.totalServicos > 0 && (
                        <span className="text-primary font-semibold">
                          Serviços: {formatCurrency(item.totalServicos)}
                        </span>
                      )}
                      {item.totalPecas > 0 && (
                        <span className="text-amber-600 dark:text-amber-400 font-semibold">
                          Peças: {formatCurrency(item.totalPecas)}
                        </span>
                      )}
                    </div>
                  ) : (
                    <div className="text-[10px] text-muted-foreground mt-0.5">
                      {item.qtdItens} {item.qtdItens === 1 ? 'item vendido' : 'itens vendidos'}
                    </div>
                  )}
                </td>

                {/* FORMA DE PAGAMENTO */}
                <td className="p-3.5 whitespace-nowrap">
                  <div className="flex items-center gap-1.5 text-xs font-bold text-foreground capitalize">
                    {item.formaPagamento === 'pix' ? (
                      <span className="w-2 h-2 rounded-full bg-emerald-500"></span>
                    ) : item.formaPagamento === 'dinheiro' ? (
                      <span className="w-2 h-2 rounded-full bg-green-600"></span>
                    ) : (
                      <span className="w-2 h-2 rounded-full bg-blue-500"></span>
                    )}
                    <span>{item.formaPagamento}</span>
                  </div>
                  {item.parcelas && item.parcelas > 1 && (
                    <div className="text-[10px] text-muted-foreground">
                      {item.parcelas}x de {formatCurrency(item.valorTotal / item.parcelas)}
                    </div>
                  )}
                </td>

                {/* VALOR TOTAL */}
                <td className="p-3.5 text-right whitespace-nowrap">
                  <div className="font-black font-mono text-sm text-foreground">
                    {formatCurrency(item.valorTotal)}
                  </div>
                  {item.desconto > 0 && (
                    <div className="text-[10px] text-rose-500 font-semibold">
                      Desc: -{formatCurrency(item.desconto)}
                    </div>
                  )}
                </td>

                {/* AÇÕES */}
                <td className="p-3.5 text-right print:hidden whitespace-nowrap">
                  <div className="flex items-center justify-end gap-1.5">
                    <button
                      type="button"
                      onClick={() => setSelectedItem(item)}
                      className="p-1.5 bg-secondary hover:bg-secondary/80 text-foreground rounded-lg font-bold text-xs transition-colors flex items-center gap-1"
                      title="Ver detalhes completos"
                    >
                      <Eye className="w-3.5 h-3.5 text-muted-foreground" />
                      <span className="hidden sm:inline">Detalhes</span>
                    </button>

                    {item.rawVenda && (
                      <button
                        type="button"
                        onClick={() => setReceiptVenda(item.rawVenda!)}
                        className="p-1.5 hover:bg-primary/10 text-muted-foreground hover:text-primary rounded-lg transition-colors"
                        title="Ver Comprovante / Recibo"
                      >
                        <Printer className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </td>
              </tr>
            ))}

            {itensFiltrados.length === 0 && (
              <tr>
                <td colSpan={7} className="p-12 text-center text-muted-foreground">
                  <div className="max-w-xs mx-auto space-y-2">
                    <BarChart3 className="w-8 h-8 mx-auto text-muted-foreground/50" />
                    <p className="font-bold text-foreground">Nenhuma venda ou OS encontrada</p>
                    <p className="text-xs text-muted-foreground">
                      Nenhum faturamento encontrado para os filtros e período selecionados. Tente alterar o período ou a busca.
                    </p>
                  </div>
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {/* MODAL DE DETALHES COMPLETOS DA OPERAÇÃO */}
      {selectedItem && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-card border border-border rounded-2xl shadow-xl w-full max-w-2xl max-h-[90vh] flex flex-col overflow-hidden animate-in zoom-in-95">
            {/* CABEÇALHO DO MODAL */}
            <div className="p-4 border-b border-border flex items-center justify-between bg-secondary/30">
              <div className="flex items-center gap-3">
                <div className={`p-2 rounded-xl ${
                  selectedItem.sourceType === 'os' 
                    ? 'bg-purple-500/10 text-purple-600 dark:text-purple-400' 
                    : 'bg-blue-500/10 text-blue-600 dark:text-blue-400'
                }`}>
                  {selectedItem.sourceType === 'os' ? <FileText className="w-5 h-5" /> : <ShoppingCart className="w-5 h-5" />}
                </div>
                <div>
                  <h3 className="text-sm font-black text-foreground">
                    Detalhes do Faturamento • {selectedItem.numeroFormatado}
                  </h3>
                  <p className="text-xs text-muted-foreground">
                    {selectedItem.dataParsed.toLocaleString('pt-BR')} • {selectedItem.sourceType === 'os' ? 'Ordem de Serviço Faturada' : 'Venda Balcão'}
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setSelectedItem(null)}
                className="p-1.5 hover:bg-secondary rounded-lg text-muted-foreground hover:text-foreground"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* CORPO DO MODAL */}
            <div className="p-4 overflow-y-auto space-y-4 text-xs flex-1">
              {/* DADOS DO CLIENTE E VEÍCULO */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 bg-secondary/20 p-3 rounded-xl border border-border/50">
                <div>
                  <span className="text-[10px] font-bold text-muted-foreground uppercase">Cliente:</span>
                  <p className="font-bold text-foreground text-sm">{selectedItem.clienteNome}</p>
                  {selectedItem.clienteTelefone && (
                    <p className="text-muted-foreground">{selectedItem.clienteTelefone}</p>
                  )}
                </div>
                {selectedItem.carroDescricao && (
                  <div>
                    <span className="text-[10px] font-bold text-muted-foreground uppercase">Veículo:</span>
                    <p className="font-bold text-foreground text-sm">{selectedItem.carroDescricao}</p>
                    {selectedItem.carroPlaca && (
                      <p className="font-mono text-primary font-bold">Placa: {selectedItem.carroPlaca}</p>
                    )}
                  </div>
                )}
              </div>

              {/* TABELA DE ITENS (PEÇAS E SERVIÇOS) */}
              <div>
                <h4 className="font-bold text-foreground text-xs uppercase tracking-wider mb-2 flex items-center justify-between">
                  <span>Itens Faturados ({selectedItem.itensDetalhados.length})</span>
                  {selectedItem.sourceType === 'os' && (
                    <span className="text-[10px] text-muted-foreground font-normal">
                      Serviços: {formatCurrency(selectedItem.totalServicos)} • Peças: {formatCurrency(selectedItem.totalPecas)}
                    </span>
                  )}
                </h4>
                <div className="border border-border rounded-xl overflow-hidden">
                  <table className="w-full text-xs">
                    <thead>
                      <tr className="bg-secondary/50 text-muted-foreground text-left">
                        <th className="p-2.5 font-bold uppercase tracking-wider text-[10px]">Tipo</th>
                        <th className="p-2.5 font-bold uppercase tracking-wider text-[10px]">Descrição</th>
                        <th className="p-2.5 font-bold uppercase tracking-wider text-[10px] text-center">Qtd</th>
                        <th className="p-2.5 font-bold uppercase tracking-wider text-[10px] text-right">Unitário</th>
                        <th className="p-2.5 font-bold uppercase tracking-wider text-[10px] text-right">Total</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border">
                      {selectedItem.itensDetalhados.map((item, idx) => (
                        <tr key={idx} className="hover:bg-secondary/10">
                          <td className="p-2.5">
                            {item.tipo === 'servico' ? (
                              <span className="px-1.5 py-0.5 rounded text-[9px] font-bold uppercase bg-primary/10 text-primary">
                                Serviço
                              </span>
                            ) : (
                              <span className="px-1.5 py-0.5 rounded text-[9px] font-bold uppercase bg-amber-500/10 text-amber-600 dark:text-amber-400">
                                Peça
                              </span>
                            )}
                          </td>
                          <td className="p-2.5 font-medium text-foreground">{item.descricao}</td>
                          <td className="p-2.5 text-center font-mono">{item.quantidade}</td>
                          <td className="p-2.5 text-right font-mono text-muted-foreground">
                            {formatCurrency(item.valorUnitario)}
                          </td>
                          <td className="p-2.5 text-right font-mono font-bold text-foreground">
                            {formatCurrency(item.valorTotal)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* RESUMO FINANCEIRO DO LANÇAMENTO */}
              <div className="bg-secondary/30 p-3.5 rounded-xl border border-border space-y-1.5">
                <div className="flex justify-between text-muted-foreground">
                  <span>Subtotal Bruto:</span>
                  <span className="font-mono">{formatCurrency(selectedItem.valorBruto)}</span>
                </div>
                {selectedItem.desconto > 0 && (
                  <div className="flex justify-between text-rose-500 font-semibold">
                    <span>Desconto Concedido:</span>
                    <span className="font-mono">-{formatCurrency(selectedItem.desconto)}</span>
                  </div>
                )}
                <div className="flex justify-between text-foreground font-black text-sm pt-2 border-t border-border">
                  <span>Total Pago:</span>
                  <span className="font-mono text-base text-primary">
                    {formatCurrency(selectedItem.valorTotal)}
                  </span>
                </div>
                <div className="flex justify-between text-[11px] text-muted-foreground pt-1">
                  <span>Forma de Pagamento:</span>
                  <span className="font-bold text-foreground uppercase">
                    {selectedItem.formaPagamento}
                    {selectedItem.parcelas && selectedItem.parcelas > 1 ? ` (${selectedItem.parcelas}x)` : ''}
                  </span>
                </div>
              </div>
            </div>

            {/* RODAPÉ DO MODAL */}
            <div className="p-4 border-t border-border bg-secondary/30 flex items-center justify-between">
              <button
                type="button"
                onClick={() => setSelectedItem(null)}
                className="px-4 py-2 bg-secondary hover:bg-secondary/80 text-foreground rounded-xl font-bold text-xs transition-colors"
              >
                Fechar
              </button>

              {selectedItem.rawVenda && (
                <button
                  type="button"
                  onClick={() => {
                    const venda = selectedItem.rawVenda!;
                    setSelectedItem(null);
                    setReceiptVenda(venda);
                  }}
                  className="flex items-center gap-1.5 px-4 py-2 bg-primary text-primary-foreground hover:opacity-90 rounded-xl font-bold text-xs transition-opacity shadow-sm"
                >
                  <Printer className="w-4 h-4" />
                  <span>Imprimir Comprovante</span>
                </button>
              )}
            </div>
          </div>
        </div>
      )}

    </div>
  );
}
