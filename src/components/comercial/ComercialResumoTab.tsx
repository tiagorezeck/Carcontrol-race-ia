"use client";

import { useMemo, useState } from 'react';
import { useApp } from '@/contexts/AppContext';
import { 
  Target, DollarSign, TrendingUp, TrendingDown, Car, Users, 
  FileText, AlertCircle, CheckCircle2, Clock, PieChart, 
  Wrench, Package, Percent, Calendar, ArrowUpRight, ArrowDownRight, 
  Sparkles, Edit3, Layers, CreditCard, Wallet, Banknote, 
  QrCode, HelpCircle, Activity, UserCheck, BarChart3, ChevronRight, Check
} from 'lucide-react';
import { 
  format, eachDayOfInterval, isSameDay, getDay, parseISO 
} from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { toast } from 'sonner';
import type { OrdemServico, Venda, Cliente } from '@/types/mecanicaflow';

interface ComercialResumoTabProps {
  periodoInicio?: string;
  periodoFim?: string;
  totalVendas?: number;
  vendasCount?: number;
  ticketMedio?: number;
  perdasCRM?: {
    totalValor: number;
    totalQtd: number;
    stats: Array<{ motivo: string; qtd: number; valor: number }>;
  };
  itemsClientes?: Array<{ nome: string; valor: number; frequencia?: number; percentual?: number }>;
}

export function ComercialResumoTab({
  periodoInicio,
  periodoFim,
  totalVendas: totalVendasProp,
  vendasCount: vendasCountProp,
  ticketMedio: ticketMedioProp,
  perdasCRM: perdasCRMProp,
  itemsClientes: itemsClientesProp,
}: ComercialResumoTabProps) {
  const { data, setData } = useApp();
  const [editingMeta, setEditingMeta] = useState(false);
  const [newMetaValue, setNewMetaValue] = useState<string>('');

  const config = data.oficinaConfig;
  const diasTrabalhadosSemana = config?.diasTrabalhadosSemana || [1, 2, 3, 4, 5];
  const datasExcluidas = config?.datasExcluidas || [];

  // Datas de referência padrão (se não vier por props, assume o mês corrente)
  const dataInicio = periodoInicio || new Date(new Date().getFullYear(), new Date().getMonth(), 1).toISOString().split('T')[0];
  const dataFim = periodoFim || new Date().toISOString().split('T')[0];

  // 1. DADOS DE VENDAS E OS NO PERÍODO
  const vendasPeriodo = useMemo(() => {
    return (data.vendas || []).filter(v => v.dataVenda >= dataInicio && v.dataVenda <= dataFim);
  }, [data.vendas, dataInicio, dataFim]);

  const ossFaturadasPeriodo = useMemo(() => {
    return (data.ordensServico || []).filter(os => {
      const isFaturada = os.statusId === 'st6' || os.statusId === 'wf_finalizado' || os.statusId === 'concluido' || os.statusId === 'faturar';
      const dt = os.dataFinalizacao || os.dataFimReal || os.dataFimPrevista || os.dataAbertura;
      return isFaturada && dt >= dataInicio && dt <= dataFim;
    });
  }, [data.ordensServico, dataInicio, dataFim]);

  // 2. ORÇAMENTOS EM ABERTO (PIPELINE / CLIENTES QUE NÃO FECHARAM AINDA)
  const orcamentosEmAberto = useMemo(() => {
    return (data.ordensServico || []).filter(os => {
      const isOrcamento = (
        os.statusId === 'wf_orcamento' || 
        os.statusId === 'st1' || 
        os.statusId === 'orcamento' || 
        os.statusId === 'wf_diagnostico' || 
        os.statusId === 'aprovacao_pendente'
      );
      const naoFinalizada = os.statusId !== 'wf_finalizado' && os.statusId !== 'st6' && os.statusId !== 'wf_cancelado';
      const naoAprovada = !os.aprovadoPeloCliente;
      return isOrcamento && naoFinalizada && naoAprovada;
    });
  }, [data.ordensServico]);

  const totalOrcamentosAbertosQtd = orcamentosEmAberto.length;
  const totalOrcamentosAbertosValor = useMemo(() => {
    return orcamentosEmAberto.reduce((acc, os) => {
      if (os.valorTotal && os.valorTotal > 0) return acc + os.valorTotal;
      const somaItens = (os.itens || []).reduce((si, item) => si + (item.quantidade * item.valorUnitario), 0);
      const totalComDesconto = Math.max(0, somaItens - (os.desconto || 0));
      return acc + (totalComDesconto || 0);
    }, 0);
  }, [orcamentosEmAberto]);

  // 3. APURAÇÃO CONSOLIDADA DE RECEITAS (VENDAS BALCÃO + OSs FATURADAS)
  const totaisConsolidados = useMemo(() => {
    // Vendas Balcão
    const totalVendasBalcao = vendasPeriodo.reduce((acc, v) => acc + (v.valorTotal || 0), 0);
    const qtdVendasBalcao = vendasPeriodo.length;

    // OSs Faturadas
    const totalOSsFaturadas = ossFaturadasPeriodo.reduce((acc, os) => {
      if (os.valorTotal && os.valorTotal > 0) return acc + os.valorTotal;
      const somaItens = (os.itens || []).reduce((si, item) => si + (item.quantidade * item.valorUnitario), 0);
      return acc + Math.max(0, somaItens - (os.desconto || 0));
    }, 0);
    const qtdOSsFaturadas = ossFaturadasPeriodo.length;

    // Faturamento Consolidado Geral
    const faturamentoTotal = totalVendasBalcao + totalOSsFaturadas;
    const totalOperacoes = qtdVendasBalcao + qtdOSsFaturadas;

    // Composição Peças vs Serviços
    let totalPecas = 0;
    let totalServicos = 0;
    let totalDescontos = 0;

    vendasPeriodo.forEach(v => {
      (v.itens || []).forEach(item => {
        totalPecas += (item.quantidade * item.valorUnitario);
      });
      totalDescontos += (v.desconto || 0);
    });

    ossFaturadasPeriodo.forEach(os => {
      (os.itens || []).forEach(item => {
        const val = item.quantidade * item.valorUnitario;
        if (item.tipo === 'peca') {
          totalPecas += val;
        } else {
          totalServicos += val;
        }
      });
      totalDescontos += (os.desconto || 0);
    });

    const percentualPecas = faturamentoTotal > 0 ? (totalPecas / (totalPecas + totalServicos)) * 100 : 0;
    const percentualServicos = faturamentoTotal > 0 ? (totalServicos / (totalPecas + totalServicos)) * 100 : 0;

    // Veículos Atendidos Únicos
    const veiculosSet = new Set<string>();
    ossFaturadasPeriodo.forEach(os => {
      if (os.carroId) veiculosSet.add(os.carroId);
      else if (os.carro?.placa) veiculosSet.add(os.carro.placa.toUpperCase());
    });

    const veiculosAtendidosCount = veiculosSet.size > 0 ? veiculosSet.size : qtdOSsFaturadas;

    // Clientes Únicos Atendidos
    const clientesSet = new Set<string>();
    vendasPeriodo.forEach(v => {
      if (v.clienteId) clientesSet.add(v.clienteId);
    });
    ossFaturadasPeriodo.forEach(os => {
      if (os.clienteId) clientesSet.add(os.clienteId);
    });
    const clientesAtendidosCount = clientesSet.size;

    // Ticket Médio
    const ticketMedioGeral = totalOperacoes > 0 ? faturamentoTotal / totalOperacoes : 0;
    const ticketMedioPorVeiculo = veiculosAtendidosCount > 0 ? faturamentoTotal / veiculosAtendidosCount : 0;
    const ticketMedioOS = qtdOSsFaturadas > 0 ? totalOSsFaturadas / qtdOSsFaturadas : 0;
    const ticketMedioBalcao = qtdVendasBalcao > 0 ? totalVendasBalcao / qtdVendasBalcao : 0;

    // Taxa de Conversão de Orçamentos
    const totalOSsNoPeriodo = (data.ordensServico || []).filter(os => os.dataAbertura >= dataInicio && os.dataAbertura <= dataFim);
    const totalOSsAprovadas = totalOSsNoPeriodo.filter(os => os.statusId === 'st6' || os.statusId === 'wf_finalizado' || os.aprovadoPeloCliente);
    const taxaConversao = totalOSsNoPeriodo.length > 0 ? (totalOSsAprovadas.length / totalOSsNoPeriodo.length) * 100 : 0;

    // Formas de Pagamento
    const formasPagamento: Record<string, { total: number; qtd: number }> = {};
    vendasPeriodo.forEach(v => {
      const f = v.formaPagamento || 'outros';
      if (!formasPagamento[f]) formasPagamento[f] = { total: 0, qtd: 0 };
      formasPagamento[f].total += v.valorTotal;
      formasPagamento[f].qtd += 1;
    });

    ossFaturadasPeriodo.forEach(os => {
      const f = os.formaPagamento || 'pix';
      if (!formasPagamento[f]) formasPagamento[f] = { total: 0, qtd: 0 };
      formasPagamento[f].total += (os.valorTotal || 0);
      formasPagamento[f].qtd += 1;
    });

    return {
      faturamentoTotal,
      totalVendasBalcao,
      qtdVendasBalcao,
      totalOSsFaturadas,
      qtdOSsFaturadas,
      totalOperacoes,
      totalPecas,
      totalServicos,
      totalDescontos,
      percentualPecas,
      percentualServicos,
      veiculosAtendidosCount,
      clientesAtendidosCount,
      ticketMedioGeral,
      ticketMedioPorVeiculo,
      ticketMedioOS,
      ticketMedioBalcao,
      totalOSsNoPeriodoCount: totalOSsNoPeriodo.length,
      totalOSsAprovadasCount: totalOSsAprovadas.length,
      taxaConversao,
      formasPagamento
    };
  }, [vendasPeriodo, ossFaturadasPeriodo, data.ordensServico, dataInicio, dataFim]);

  // 4. META & DIAS ÚTEIS DO PERÍODO
  const metaPeriodo = useMemo(() => {
    // Procura se tem meta específica cadastrada em metas financeiras
    const metaFin = (data.metasFinanceiras || []).find(m => m.ativo && m.categoriaAlvo === 'receita_total');
    if (metaFin && metaFin.valorAlvo > 0) return metaFin.valorAlvo;
    if (config?.metaMensal && config.metaMensal > 0) return config.metaMensal;
    return 60000; // Valor padrão de meta sugerido
  }, [data.metasFinanceiras, config?.metaMensal]);

  const calculoMeta = useMemo(() => {
    let diasDoPeriodo: Date[] = [];
    try {
      diasDoPeriodo = eachDayOfInterval({
        start: parseISO(dataInicio),
        end: parseISO(dataFim)
      });
    } catch {
      diasDoPeriodo = [new Date()];
    }

    const hoje = new Date().toISOString().split('T')[0];

    const diasUteisTotais = diasDoPeriodo.filter(dia => {
      const diaSemana = getDay(dia);
      const str = format(dia, 'yyyy-MM-dd');
      return diasTrabalhadosSemana.includes(diaSemana) && !datasExcluidas.includes(str);
    });

    const diasUteisTranscorridos = diasUteisTotais.filter(dia => format(dia, 'yyyy-MM-dd') <= hoje);
    const diasUteisRestantes = diasUteisTotais.filter(dia => format(dia, 'yyyy-MM-dd') > hoje);

    const qtdDiasUteisTotais = Math.max(1, diasUteisTotais.length);
    const qtdDiasUteisTranscorridos = Math.max(1, diasUteisTranscorridos.length);
    const qtdDiasUteisRestantes = diasUteisRestantes.length;

    const atingimentoPercentual = metaPeriodo > 0 ? (totaisConsolidados.faturamentoTotal / metaPeriodo) * 100 : 0;
    const valorRestante = Math.max(0, metaPeriodo - totaisConsolidados.faturamentoTotal);
    
    const ritmoDiarioAtual = totaisConsolidados.faturamentoTotal / qtdDiasUteisTranscorridos;
    const metaDiariaNecessaria = qtdDiasUteisRestantes > 0 ? valorRestante / qtdDiasUteisRestantes : 0;
    const projecaoFechamento = ritmoDiarioAtual * qtdDiasUteisTotais;
    const projecaoPercentual = metaPeriodo > 0 ? (projecaoFechamento / metaPeriodo) * 100 : 0;

    const isMetaAtingida = totaisConsolidados.faturamentoTotal >= metaPeriodo;
    const isNoRitmo = projecaoFechamento >= metaPeriodo;

    return {
      metaPeriodo,
      atingimentoPercentual,
      valorRestante,
      qtdDiasUteisTotais,
      qtdDiasUteisTranscorridos,
      qtdDiasUteisRestantes,
      ritmoDiarioAtual,
      metaDiariaNecessaria,
      projecaoFechamento,
      projecaoPercentual,
      isMetaAtingida,
      isNoRitmo
    };
  }, [dataInicio, dataFim, diasTrabalhadosSemana, datasExcluidas, metaPeriodo, totaisConsolidados.faturamentoTotal]);

  // 5. RANKING DE VENDEDORES / MECÂNICOS
  const rankingEquipe = useMemo(() => {
    const equipeMap: Record<string, { id: string; nome: string; perfil: string; totalFaturado: number; totalOSs: number; totalVendas: number; ticketMedio: number }> = {};

    (data.usuarios || []).filter(u => u.ativo).forEach(u => {
      equipeMap[u.id] = {
        id: u.id,
        nome: u.nome,
        perfil: u.perfil,
        totalFaturado: 0,
        totalOSs: 0,
        totalVendas: 0,
        ticketMedio: 0
      };
    });

    // Soma vendas balcão
    vendasPeriodo.forEach(v => {
      const vId = v.vendedorId || 'geral';
      if (equipeMap[vId]) {
        equipeMap[vId].totalFaturado += v.valorTotal;
        equipeMap[vId].totalVendas += 1;
      }
    });

    // Soma OSs faturadas
    ossFaturadasPeriodo.forEach(os => {
      const respId = os.consultorId || os.mecanicoId || 'geral';
      if (equipeMap[respId]) {
        equipeMap[respId].totalFaturado += (os.valorTotal || 0);
        equipeMap[respId].totalOSs += 1;
      }
    });

    return Object.values(equipeMap)
      .map(item => {
        const totalOps = item.totalOSs + item.totalVendas;
        return {
          ...item,
          ticketMedio: totalOps > 0 ? item.totalFaturado / totalOps : 0
        };
      })
      .filter(item => item.totalFaturado > 0 || item.totalOSs > 0 || item.totalVendas > 0)
      .sort((a, b) => b.totalFaturado - a.totalFaturado);
  }, [data.usuarios, vendasPeriodo, ossFaturadasPeriodo]);

  // 6. TOP 5 MODELOS DE VEÍCULOS MAIS ATENDIDOS
  const topModelosCarros = useMemo(() => {
    const modelosCount: Record<string, { modelo: string; qtd: number; valor: number }> = {};

    ossFaturadasPeriodo.forEach(os => {
      const modelo = os.carro?.modelo || (os.carroId ? data.carros?.find(c => c.id === os.carroId)?.modelo : 'Diversos') || 'Não Identificado';
      if (!modelosCount[modelo]) {
        modelosCount[modelo] = { modelo, qtd: 0, valor: 0 };
      }
      modelosCount[modelo].qtd += 1;
      modelosCount[modelo].valor += (os.valorTotal || 0);
    });

    return Object.values(modelosCount).sort((a, b) => b.qtd - a.qtd).slice(0, 5);
  }, [ossFaturadasPeriodo, data.carros]);

  // 7. PERDAS CRM / NÃO FECHADOS
  const perdasCRM = perdasCRMProp || {
    totalValor: 0,
    totalQtd: 0,
    stats: []
  };

  const formatCurrency = (val: number) => {
    return new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(val);
  };

  const handleSalvarMeta = () => {
    const valor = parseFloat(newMetaValue.replace(/[^\d.,]/g, '').replace(',', '.'));
    if (isNaN(valor) || valor <= 0) {
      toast.error('Informe um valor válido para a meta.');
      return;
    }

    const newConfig = { ...(data.oficinaConfig || { nome: 'Minha Oficina' }), metaMensal: valor };
    setData(prev => ({
      ...prev,
      oficinaConfig: newConfig
    }));

    setEditingMeta(false);
    toast.success(`Meta mensal atualizada para ${formatCurrency(valor)}!`);
  };

  return (
    <div className="space-y-6 animate-in fade-in duration-500 pb-8">
      
      {/* 1. CARD HERO: BARRA DE META E ATINGIMENTO VISUAL */}
      <div className="bg-card border border-border rounded-2xl p-5 md:p-6 shadow-sm relative overflow-hidden">
        {/* Glow de fundo sutil */}
        <div className="absolute top-0 right-0 w-80 h-80 bg-primary/5 rounded-full blur-3xl pointer-events-none -mr-20 -mt-20" />

        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-5 border-b border-border/70">
          <div className="flex items-center gap-3.5">
            <div className={`w-12 h-12 rounded-2xl flex items-center justify-center shrink-0 shadow-sm ${
              calculoMeta.isMetaAtingida 
                ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400' 
                : 'bg-primary/10 text-primary'
            }`}>
              <Target className="w-6 h-6" />
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="text-base font-black text-foreground uppercase tracking-wide">
                  Meta de Faturamento Comercial
                </h2>
                <span className={`text-[11px] font-extrabold px-2.5 py-0.5 rounded-full uppercase tracking-wider flex items-center gap-1 ${
                  calculoMeta.isMetaAtingida
                    ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border border-emerald-500/30'
                    : calculoMeta.isNoRitmo
                      ? 'bg-blue-500/15 text-blue-600 dark:text-blue-400 border border-blue-500/30'
                      : 'bg-amber-500/15 text-amber-600 dark:text-amber-400 border border-amber-500/30'
                }`}>
                  {calculoMeta.isMetaAtingida ? (
                    <>
                      <CheckCircle2 className="w-3.5 h-3.5" /> Meta Batida 🎉
                    </>
                  ) : calculoMeta.isNoRitmo ? (
                    <>
                      <ArrowUpRight className="w-3.5 h-3.5" /> No Ritmo da Meta 🚀
                    </>
                  ) : (
                    <>
                      <AlertCircle className="w-3.5 h-3.5" /> Acelerar Vendas ⚠️
                    </>
                  )}
                </span>
              </div>
              <p className="text-xs text-muted-foreground mt-0.5">
                Período apurado: <span className="font-semibold text-foreground">{dataInicio ? new Date(dataInicio + 'T12:00:00').toLocaleDateString('pt-BR') : ''}</span> até <span className="font-semibold text-foreground">{dataFim ? new Date(dataFim + 'T12:00:00').toLocaleDateString('pt-BR') : ''}</span> ({calculoMeta.qtdDiasUteisTotais} dias úteis)
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            {!editingMeta ? (
              <div className="flex items-center gap-2">
                <div className="text-right">
                  <span className="text-[10px] uppercase font-black text-muted-foreground tracking-wider block">
                    Alvo da Meta
                  </span>
                  <span className="text-lg font-black font-mono text-foreground">
                    {formatCurrency(calculoMeta.metaPeriodo)}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setNewMetaValue(calculoMeta.metaPeriodo.toString());
                    setEditingMeta(true);
                  }}
                  className="p-2 hover:bg-secondary rounded-xl text-muted-foreground hover:text-foreground transition-colors border border-border/70"
                  title="Editar valor da meta mensal"
                >
                  <Edit3 className="w-4 h-4" />
                </button>
              </div>
            ) : (
              <div className="flex items-center gap-2 bg-secondary/70 p-1.5 rounded-xl border border-border">
                <input
                  type="number"
                  value={newMetaValue}
                  onChange={e => setNewMetaValue(e.target.value)}
                  className="w-28 px-2 py-1 text-sm font-mono font-bold bg-background rounded-lg border border-border text-foreground"
                  placeholder="R$ Meta"
                  autoFocus
                />
                <button
                  type="button"
                  onClick={handleSalvarMeta}
                  className="p-1.5 bg-primary text-primary-foreground hover:opacity-90 rounded-lg text-xs font-bold"
                  title="Salvar meta"
                >
                  <Check className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setEditingMeta(false)}
                  className="p-1.5 hover:bg-muted text-muted-foreground hover:text-foreground rounded-lg text-xs"
                >
                  Cancelar
                </button>
              </div>
            )}
          </div>
        </div>

        {/* BARRA DE PROGRESSO COM VALORES E MARCADORES */}
        <div className="mt-5 space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
            <div>
              <span className="text-xs font-bold text-muted-foreground uppercase tracking-wider block">
                Faturamento Realizado
              </span>
              <div className="flex items-baseline gap-2 mt-0.5">
                <span className="text-3xl font-black font-mono tracking-tight text-foreground">
                  {formatCurrency(totaisConsolidados.faturamentoTotal)}
                </span>
                <span className="text-xs font-bold text-muted-foreground">
                  de {formatCurrency(calculoMeta.metaPeriodo)}
                </span>
              </div>
            </div>
            <div className="text-left sm:text-right">
              <span className="text-2xl font-black font-mono text-primary">
                {calculoMeta.atingimentoPercentual.toFixed(1)}%
              </span>
              <span className="text-xs text-muted-foreground font-semibold block">
                concluído
              </span>
            </div>
          </div>

          {/* BARRA VISUAL */}
          <div className="relative w-full h-4 bg-secondary/80 rounded-full overflow-hidden p-0.5 border border-border/70">
            <div
              className={`h-full rounded-full transition-all duration-700 ${
                calculoMeta.isMetaAtingida
                  ? 'bg-gradient-to-r from-emerald-500 to-teal-400'
                  : calculoMeta.isNoRitmo
                    ? 'bg-gradient-to-r from-primary to-blue-500'
                    : 'bg-gradient-to-r from-amber-500 to-orange-500'
              }`}
              style={{ width: `${Math.min(100, Math.max(0, calculoMeta.atingimentoPercentual))}%` }}
            />
          </div>

          {/* RITMO & PROJEÇÃO RÁPIDA */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-2.5 pt-2">
            <div className="p-2.5 bg-secondary/40 rounded-xl border border-border/50">
              <span className="text-[10px] font-black uppercase tracking-wider text-muted-foreground block">
                {calculoMeta.isMetaAtingida ? 'Excedente da Meta' : 'Falta para a Meta'}
              </span>
              <span className={`text-sm font-black font-mono mt-0.5 block ${
                calculoMeta.isMetaAtingida ? 'text-emerald-600 dark:text-emerald-400' : 'text-foreground'
              }`}>
                {calculoMeta.isMetaAtingida 
                  ? `+ ${formatCurrency(totaisConsolidados.faturamentoTotal - calculoMeta.metaPeriodo)}` 
                  : formatCurrency(calculoMeta.valorRestante)}
              </span>
            </div>

            <div className="p-2.5 bg-secondary/40 rounded-xl border border-border/50">
              <span className="text-[10px] font-black uppercase tracking-wider text-muted-foreground block">
                Ritmo Diário Atual
              </span>
              <span className="text-sm font-black font-mono text-foreground mt-0.5 block">
                {formatCurrency(calculoMeta.ritmoDiarioAtual)} /dia
              </span>
            </div>

            <div className="p-2.5 bg-secondary/40 rounded-xl border border-border/50">
              <span className="text-[10px] font-black uppercase tracking-wider text-muted-foreground block">
                Meta Diária Restante
              </span>
              <span className="text-sm font-black font-mono text-foreground mt-0.5 block">
                {calculoMeta.qtdDiasUteisRestantes > 0 && !calculoMeta.isMetaAtingida
                  ? `${formatCurrency(calculoMeta.metaDiariaNecessaria)} /dia`
                  : '—'}
              </span>
            </div>

            <div className="p-2.5 bg-secondary/40 rounded-xl border border-border/50">
              <span className="text-[10px] font-black uppercase tracking-wider text-muted-foreground block">
                Projeção de Fechamento
              </span>
              <span className={`text-sm font-black font-mono mt-0.5 block ${
                calculoMeta.projecaoFechamento >= calculoMeta.metaPeriodo 
                  ? 'text-emerald-600 dark:text-emerald-400' 
                  : 'text-amber-600 dark:text-amber-400'
              }`}>
                {formatCurrency(calculoMeta.projecaoFechamento)} ({calculoMeta.projecaoPercentual.toFixed(0)}%)
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* 2. LINHA DE INDICADORES PRIMORDIAIS DE VENDAS & OPERACIONAL */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3">
        
        {/* TOTAL FATURADO GERAL */}
        <div className="bg-card border border-border rounded-2xl p-4 shadow-sm flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-black uppercase tracking-wider text-muted-foreground">
              Total Faturado
            </span>
            <div className="p-1.5 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 rounded-lg">
              <DollarSign className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-2">
            <span className="text-xl font-black font-mono text-foreground tracking-tight block">
              {formatCurrency(totaisConsolidados.faturamentoTotal)}
            </span>
            <span className="text-[10px] text-muted-foreground font-semibold mt-1 block">
              {totaisConsolidados.totalOperacoes} operações faturadas
            </span>
          </div>
        </div>

        {/* VEÍCULOS / CARROS ATENDIDOS */}
        <div className="bg-card border border-border rounded-2xl p-4 shadow-sm flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-black uppercase tracking-wider text-muted-foreground">
              Carros Atendidos
            </span>
            <div className="p-1.5 bg-blue-500/10 text-blue-600 dark:text-blue-400 rounded-lg">
              <Car className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-2">
            <span className="text-xl font-black font-mono text-foreground tracking-tight block">
              {totaisConsolidados.veiculosAtendidosCount} veículos
            </span>
            <span className="text-[10px] text-muted-foreground font-semibold mt-1 block">
              Méd. {formatCurrency(totaisConsolidados.ticketMedioPorVeiculo)} /carro
            </span>
          </div>
        </div>

        {/* CLIENTES ATENDIDOS */}
        <div className="bg-card border border-border rounded-2xl p-4 shadow-sm flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-black uppercase tracking-wider text-muted-foreground">
              Clientes Atendidos
            </span>
            <div className="p-1.5 bg-purple-500/10 text-purple-600 dark:text-purple-400 rounded-lg">
              <Users className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-2">
            <span className="text-xl font-black font-mono text-foreground tracking-tight block">
              {totaisConsolidados.clientesAtendidosCount} clientes
            </span>
            <span className="text-[10px] text-muted-foreground font-semibold mt-1 block">
              {totaisConsolidados.qtdVendasBalcao} balcão • {totaisConsolidados.qtdOSsFaturadas} OSs
            </span>
          </div>
        </div>

        {/* ORÇAMENTOS EM ABERTO (NÃO FECHARAM AINDA / PENDENTES) */}
        <div className="bg-card border border-border rounded-2xl p-4 shadow-sm flex flex-col justify-between relative overflow-hidden">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-black uppercase tracking-wider text-amber-600 dark:text-amber-400">
              Orçamentos Abertos
            </span>
            <div className="p-1.5 bg-amber-500/10 text-amber-600 dark:text-amber-400 rounded-lg">
              <FileText className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-2">
            <span className="text-xl font-black font-mono text-amber-600 dark:text-amber-400 tracking-tight block">
              {totalOrcamentosAbertosQtd} em aberto
            </span>
            <span className="text-[10px] font-bold font-mono text-muted-foreground mt-1 block">
              Represado: {formatCurrency(totalOrcamentosAbertosValor)}
            </span>
          </div>
        </div>

        {/* TAXA DE CONVERSÃO DE ORÇAMENTOS */}
        <div className="bg-card border border-border rounded-2xl p-4 shadow-sm flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-black uppercase tracking-wider text-muted-foreground">
              Conversão de OSs
            </span>
            <div className="p-1.5 bg-teal-500/10 text-teal-600 dark:text-teal-400 rounded-lg">
              <Percent className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-2">
            <span className="text-xl font-black font-mono text-teal-600 dark:text-teal-400 tracking-tight block">
              {totaisConsolidados.taxaConversao.toFixed(1)}%
            </span>
            <span className="text-[10px] text-muted-foreground font-semibold mt-1 block">
              {totaisConsolidados.totalOSsAprovadasCount} aprovadas de {totaisConsolidados.totalOSsNoPeriodoCount}
            </span>
          </div>
        </div>

        {/* TICKET MÉDIO GERAL */}
        <div className="bg-card border border-border rounded-2xl p-4 shadow-sm flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-black uppercase tracking-wider text-muted-foreground">
              Ticket Médio
            </span>
            <div className="p-1.5 bg-primary/10 text-primary rounded-lg">
              <Activity className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-2">
            <span className="text-xl font-black font-mono text-foreground tracking-tight block">
              {formatCurrency(totaisConsolidados.ticketMedioGeral)}
            </span>
            <span className="text-[10px] text-muted-foreground font-semibold mt-1 block">
              OSs: {formatCurrency(totaisConsolidados.ticketMedioOS)}
            </span>
          </div>
        </div>

      </div>

      {/* 3. COMPOSIÇÃO DE VENDAS & DETALHAMENTO DE PRODUTOS VS SERVIÇOS */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        
        {/* COMPOSIÇÃO: MÃO DE OBRA VS PEÇAS */}
        <div className="bg-card border border-border rounded-2xl p-5 shadow-sm space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-black text-foreground uppercase tracking-wider flex items-center gap-2">
              <PieChart className="w-4 h-4 text-primary" />
              Composição de Faturamento
            </h3>
            <span className="text-[10px] font-bold text-muted-foreground">
              Total Líquido
            </span>
          </div>

          {/* Barra de Proporção */}
          <div className="space-y-2">
            <div className="w-full h-3 bg-secondary rounded-full overflow-hidden flex">
              <div 
                className="h-full bg-blue-500 transition-all duration-500" 
                style={{ width: `${totaisConsolidados.percentualServicos}%` }}
                title={`Serviços: ${totaisConsolidados.percentualServicos.toFixed(1)}%`}
              />
              <div 
                className="h-full bg-purple-500 transition-all duration-500" 
                style={{ width: `${totaisConsolidados.percentualPecas}%` }}
                title={`Peças: ${totaisConsolidados.percentualPecas.toFixed(1)}%`}
              />
            </div>
            <div className="flex justify-between text-[11px] font-bold">
              <span className="text-blue-600 dark:text-blue-400 flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-blue-500" />
                Mão de Obra ({totaisConsolidados.percentualServicos.toFixed(0)}%)
              </span>
              <span className="text-purple-600 dark:text-purple-400 flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-purple-500" />
                Peças ({totaisConsolidados.percentualPecas.toFixed(0)}%)
              </span>
            </div>
          </div>

          {/* Cards de Valores */}
          <div className="grid grid-cols-2 gap-2 pt-2">
            <div className="p-3 bg-secondary/30 rounded-xl border border-border/50">
              <span className="text-[10px] font-black uppercase tracking-wider text-muted-foreground block">
                Mão de Obra (Serviços)
              </span>
              <span className="text-base font-black font-mono text-foreground mt-1 block">
                {formatCurrency(totaisConsolidados.totalServicos)}
              </span>
            </div>

            <div className="p-3 bg-secondary/30 rounded-xl border border-border/50">
              <span className="text-[10px] font-black uppercase tracking-wider text-muted-foreground block">
                Peças & Produtos
              </span>
              <span className="text-base font-black font-mono text-foreground mt-1 block">
                {formatCurrency(totaisConsolidados.totalPecas)}
              </span>
            </div>
          </div>

          {/* Descontos e Canal */}
          <div className="flex items-center justify-between text-xs pt-2 border-t border-border/60 text-muted-foreground">
            <span>Descontos Concedidos:</span>
            <span className="font-bold font-mono text-status-danger">
              - {formatCurrency(totaisConsolidados.totalDescontos)}
            </span>
          </div>
        </div>

        {/* FORMAS DE PAGAMENTO / LIQUIDEZ */}
        <div className="bg-card border border-border rounded-2xl p-5 shadow-sm space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-black text-foreground uppercase tracking-wider flex items-center gap-2">
              <CreditCard className="w-4 h-4 text-primary" />
              Mix de Meios de Pagamento
            </h3>
            <span className="text-[10px] font-bold text-muted-foreground">
              Recebimentos
            </span>
          </div>

          <div className="space-y-3">
            {Object.entries(totaisConsolidados.formasPagamento).length === 0 ? (
              <p className="text-xs text-muted-foreground text-center py-6">
                Nenhum pagamento registrado no período.
              </p>
            ) : (
              Object.entries(totaisConsolidados.formasPagamento)
                .sort((a, b) => b[1].total - a[1].total)
                .map(([forma, item]) => {
                  const perc = totaisConsolidados.faturamentoTotal > 0 
                    ? (item.total / totaisConsolidados.faturamentoTotal) * 100 
                    : 0;

                  const getLabelForma = (f: string) => {
                    switch (f) {
                      case 'pix': return 'Pix';
                      case 'cartao_credito': return 'Cartão de Crédito';
                      case 'cartao_debito': return 'Cartão de Débito';
                      case 'dinheiro': return 'Dinheiro em Espécie';
                      case 'boleto': return 'Boleto Bancário';
                      case 'a_prazo': return 'A Prazo / Crediário';
                      default: return f.toUpperCase();
                    }
                  };

                  return (
                    <div key={forma} className="space-y-1">
                      <div className="flex justify-between text-xs font-bold">
                        <span className="text-foreground">{getLabelForma(forma)}</span>
                        <span className="font-mono text-muted-foreground">
                          {formatCurrency(item.total)} <span className="text-[10px] font-normal">({perc.toFixed(0)}%)</span>
                        </span>
                      </div>
                      <div className="w-full h-1.5 bg-secondary rounded-full overflow-hidden">
                        <div className="h-full bg-primary" style={{ width: `${perc}%` }} />
                      </div>
                    </div>
                  );
                })
            )}
          </div>
        </div>

        {/* ORÇAMENTOS EM ABERTO & MOTIVOS DE PERDA */}
        <div className="bg-card border border-border rounded-2xl p-5 shadow-sm space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-black text-foreground uppercase tracking-wider flex items-center gap-2">
              <AlertCircle className="w-4 h-4 text-amber-500" />
              Pipeline & Motivos de Perda
            </h3>
            <span className="text-[10px] font-bold text-status-danger font-mono">
              Perdas: {formatCurrency(perdasCRM.totalValor)}
            </span>
          </div>

          <div className="space-y-3">
            {perdasCRM.stats.length === 0 ? (
              <div className="p-3 bg-secondary/30 rounded-xl text-center">
                <p className="text-xs text-muted-foreground">
                  Nenhuma perda de orçamento registrada no período.
                </p>
                <p className="text-[11px] text-primary font-bold mt-1">
                  {totalOrcamentosAbertosQtd} orçamentos ativos aguardando resposta
                </p>
              </div>
            ) : (
              perdasCRM.stats.slice(0, 4).map((s, i) => {
                const perc = perdasCRM.totalValor > 0 ? (s.valor / perdasCRM.totalValor) * 100 : 0;
                return (
                  <div key={i} className="space-y-1">
                    <div className="flex justify-between text-xs font-bold">
                      <span className="text-foreground truncate max-w-[160px]">{s.motivo}</span>
                      <span className="font-mono text-status-danger text-[11px]">
                        {formatCurrency(s.valor)} ({s.qtd})
                      </span>
                    </div>
                    <div className="w-full h-1.5 bg-secondary rounded-full overflow-hidden">
                      <div className="h-full bg-status-danger" style={{ width: `${perc}%` }} />
                    </div>
                  </div>
                );
              })
            )}
          </div>

          {/* Destaque de Ação Rápida */}
          <div className="p-3 bg-amber-500/10 border border-amber-500/20 rounded-xl flex items-center justify-between">
            <div>
              <span className="text-[10px] font-black uppercase text-amber-700 dark:text-amber-300 block">
                Oportunidades em Aberto
              </span>
              <span className="text-xs font-bold text-foreground">
                {totalOrcamentosAbertosQtd} orçamentos ({formatCurrency(totalOrcamentosAbertosValor)})
              </span>
            </div>
            <span className="text-[10px] font-bold text-amber-600 dark:text-amber-400 bg-amber-500/20 px-2 py-0.5 rounded-full">
              Follow-up
            </span>
          </div>
        </div>

      </div>

      {/* 4. RANKING DE VENDEDORES/MECÂNICOS, TOP CLIENTES E MODELOS DE CARROS */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        
        {/* RANKING DE VENDEDORES & MECÂNICOS */}
        <div className="bg-card border border-border rounded-2xl p-5 shadow-sm space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-black text-foreground uppercase tracking-wider flex items-center gap-2">
              <UserCheck className="w-4 h-4 text-primary" />
              Desempenho por Colaborador
            </h3>
            <span className="text-[10px] font-bold text-muted-foreground">
              Faturamento
            </span>
          </div>

          <div className="space-y-3">
            {rankingEquipe.length === 0 ? (
              <p className="text-xs text-muted-foreground text-center py-6">
                Nenhum colaborador com vendas vinculadas no período.
              </p>
            ) : (
              rankingEquipe.slice(0, 5).map((colab, i) => (
                <div key={colab.id} className="flex items-center justify-between p-2 rounded-xl hover:bg-secondary/40 transition-colors">
                  <div className="flex items-center gap-3">
                    <span className="w-6 h-6 rounded-lg text-[10px] font-black flex items-center justify-center bg-primary/10 text-primary">
                      {i + 1}
                    </span>
                    <div>
                      <span className="text-xs text-foreground font-bold block">{colab.nome}</span>
                      <span className="text-[10px] text-muted-foreground">
                        {colab.totalOSs > 0 ? `${colab.totalOSs} OSs` : ''} {colab.totalVendas > 0 ? `${colab.totalVendas} vendas` : ''}
                      </span>
                    </div>
                  </div>
                  <div className="text-right">
                    <span className="text-xs font-bold font-mono text-foreground block">
                      {formatCurrency(colab.totalFaturado)}
                    </span>
                    <span className="text-[10px] text-muted-foreground">
                      Méd. {formatCurrency(colab.ticketMedio)}
                    </span>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        {/* TOP 5 CLIENTES */}
        <div className="bg-card border border-border rounded-2xl p-5 shadow-sm space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-black text-foreground uppercase tracking-wider flex items-center gap-2">
              <Users className="w-4 h-4 text-purple-500" />
              Top 5 Clientes (Faturamento)
            </h3>
            <span className="text-[10px] font-bold text-muted-foreground">
              Volume
            </span>
          </div>

          <div className="space-y-3">
            {(!itemsClientesProp || itemsClientesProp.length === 0) ? (
              <p className="text-xs text-muted-foreground text-center py-6">
                Nenhum cliente com compras no período.
              </p>
            ) : (
              itemsClientesProp.slice(0, 5).map((c, i) => (
                <div key={i} className="flex items-center justify-between p-2 rounded-xl hover:bg-secondary/40 transition-colors">
                  <div className="flex items-center gap-3">
                    <span className="w-6 h-6 rounded-lg text-[10px] font-black flex items-center justify-center bg-purple-500/10 text-purple-600 dark:text-purple-400">
                      {i + 1}
                    </span>
                    <div>
                      <span className="text-xs text-foreground font-bold block truncate max-w-[140px]">{c.nome}</span>
                      {c.frequencia && (
                        <span className="text-[10px] text-muted-foreground">
                          {c.frequencia} atendimentos
                        </span>
                      )}
                    </div>
                  </div>
                  <span className="text-xs font-bold font-mono text-foreground">
                    {formatCurrency(c.valor)}
                  </span>
                </div>
              ))
            )}
          </div>
        </div>

        {/* TOP MODELOS DE VEÍCULOS MAIS ATENDIDOS */}
        <div className="bg-card border border-border rounded-2xl p-5 shadow-sm space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-black text-foreground uppercase tracking-wider flex items-center gap-2">
              <Car className="w-4 h-4 text-blue-500" />
              Modelos de Carros Mais Atendidos
            </h3>
            <span className="text-[10px] font-bold text-muted-foreground">
              Passagens
            </span>
          </div>

          <div className="space-y-3">
            {topModelosCarros.length === 0 ? (
              <p className="text-xs text-muted-foreground text-center py-6">
                Nenhum veículo registrado nas OSs do período.
              </p>
            ) : (
              topModelosCarros.map((item, i) => (
                <div key={i} className="flex items-center justify-between p-2 rounded-xl hover:bg-secondary/40 transition-colors">
                  <div className="flex items-center gap-3">
                    <span className="w-6 h-6 rounded-lg text-[10px] font-black flex items-center justify-center bg-blue-500/10 text-blue-600 dark:text-blue-400">
                      {i + 1}
                    </span>
                    <div>
                      <span className="text-xs text-foreground font-bold block truncate max-w-[140px]">{item.modelo}</span>
                      <span className="text-[10px] text-muted-foreground">
                        {item.qtd} {item.qtd === 1 ? 'passagem' : 'passagens'}
                      </span>
                    </div>
                  </div>
                  <span className="text-xs font-bold font-mono text-foreground">
                    {formatCurrency(item.valor)}
                  </span>
                </div>
              ))
            )}
          </div>
        </div>

      </div>

    </div>
  );
}
