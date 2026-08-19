"use client";

import { useState, useMemo } from 'react';
import { useApp } from '@/contexts/AppContext';
import { 
  Calendar, Search, ArrowUpRight, ArrowDownRight, ArrowLeftRight,
  Printer, MoreVertical, X, RotateCcw, Trash2, Pencil,
  Sparkles, Mic, Plus, Tag, Wallet, CreditCard,
  TrendingUp, TrendingDown, Clock, CheckCircle2, DollarSign, Filter
} from 'lucide-react';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { toast } from 'sonner';
import type { Venda, StatusVenda, MecanicaflowData } from '@/types/mecanicaflow';
import type { Dispatch, SetStateAction } from 'react';
import { EditTransactionModal } from '@/components/financeiro/EditTransactionModal';
import { CarlosLaunchModal } from '@/components/carlos/CarlosLaunchModal';
import { CashFlowRecord } from '@/types/cashflow';

export interface FluxoCaixaItem {
  id: string;
  sourceType: 'venda' | 'despesa' | 'movimentacao' | 'ordem_servico' | 'transferencia';
  tipo: 'receita' | 'despesa' | 'transferencia';
  dataStr: string;
  dataHora: Date;
  hora: string;
  descricao: string;
  clienteOuFavorecido: string;
  categoria: string;
  conta: string;
  forma: string;
  valor: number;
  status: 'realizado' | 'previsto' | 'cancelado';
  originalVendaId?: string;
  originalDespesaId?: string;
  originalOsId?: string;
}

interface FluxoCaixaTabProps {
  dataFiltro?: string;
  setDataFiltro?: (val: string) => void;
  buscaFluxo?: string;
  setBuscaFluxo?: (val: string) => void;
  filtroTipoFluxo?: 'receitas' | 'despesas' | null;
  setFiltroTipoFluxo?: Dispatch<SetStateAction<'receitas' | 'despesas' | null>>;
  movimentacoesDia?: unknown[];
  totaisDia?: { entradas: number; saidas: number; saldo: number };
  vendas?: Venda[];
  setLastVenda?: (venda: Venda | null) => void;
  setShowReceipt?: (show: boolean) => void;
  alterarStatusVenda?: (vendaId: string, novoStatus: StatusVenda) => void;
  setData?: Dispatch<SetStateAction<MecanicaflowData>>;
}

export function FluxoCaixaTab({
  setLastVenda,
  setShowReceipt,
  alterarStatusVenda: propAlterarStatusVenda
}: FluxoCaixaTabProps) {
  const { data, setData } = useApp();

  // Estados de navegação e filtros - idênticos ao padrão Lançar Conta
  const [subTab, setSubTab] = useState<'todos' | 'vendas' | 'despesas' | 'transferencias'>('todos');
  const [filtroPeriodo, setFiltroPeriodo] = useState<'todos' | 'hoje' | '7dias' | 'mes' | 'custom'>('todos');
  const [dataInicioCustom, setDataInicioCustom] = useState<string>(new Date().toISOString().split('T')[0]);
  const [dataFimCustom, setDataFimCustom] = useState<string>(new Date().toISOString().split('T')[0]);
  const [filtroStatus, setFiltroStatus] = useState<'todos' | 'realizado' | 'previsto' | 'cancelado'>('todos');
  const [busca, setBusca] = useState('');

  // Controle do Card FIN / Carlos Launch Modal
  const [finModalOpen, setFinModalOpen] = useState(false);
  const [finModalStep, setFinModalStep] = useState<'input' | 'review'>('review');
  const [finModalType, setFinModalType] = useState<'saida' | 'entrada' | 'transferencia'>('saida');
  const [finInitialText, setFinInitialText] = useState('');

  // Modal de edição detalhada
  const [editingRecord, setEditingRecord] = useState<CashFlowRecord | null>(null);

  const hojeStr = new Date().toISOString().split('T')[0];

  const openFinModal = (type: 'saida' | 'entrada' | 'transferencia', step: 'input' | 'review' = 'review', initialText = '') => {
    setFinModalType(type);
    setFinModalStep(step);
    setFinInitialText(initialText);
    setFinModalOpen(true);
  };

  const alterarStatusVenda = (vendaId: string, novoStatus: StatusVenda) => {
    if (propAlterarStatusVenda) {
      propAlterarStatusVenda(vendaId, novoStatus);
      return;
    }
    const venda = data.vendas.find(v => v.id === vendaId);
    if (!venda) return;

    setData(prev => ({
      ...prev,
      vendas: prev.vendas.map(v => v.id === vendaId ? { ...v, status: novoStatus, pago: novoStatus === 'paga' } : v),
      movimentacoesCaixa: novoStatus === 'cancelada' 
        ? prev.movimentacoesCaixa.filter(m => m.referencia !== vendaId && m.id !== vendaId)
        : prev.movimentacoesCaixa
    }));
    toast.success(`Status da venda alterado para ${novoStatus}.`);
  };

  // 1. UNIFICAÇÃO COMPLETA DE TODOS OS FLUXOS (Vendas, Despesas/Lançar Conta, OSs, Movimentações, Transferências)
  // Sem duplicidade de lançamentos e ordenado estritamente em ORDEM DECRESCENTE (mais novo no topo)
  const todosLancamentos = useMemo(() => {
    const lista: FluxoCaixaItem[] = [];
    const seenIds = new Set<string>();
    const vendaIds = new Set<string>();
    const despesaIds = new Set<string>();
    const osIdsWithVenda = new Set<string>();

    // A) VENDAS E OSS FATURADAS
    (data.vendas || []).forEach(v => {
      if (!v.id || seenIds.has(v.id)) return;
      seenIds.add(v.id);
      vendaIds.add(v.id);
      if (v.ordemServicoId) osIdsWithVenda.add(v.ordemServicoId);

      const dStr = v.dataVenda || (v as unknown as { data?: string }).data || hojeStr;
      const dataHora = new Date(dStr.includes('T') ? dStr : `${dStr}T12:00:00`);
      const hora = dStr.includes('T') 
        ? new Date(dStr).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })
        : '12:00';
      const isCancelled = v.status === 'cancelada' || v.status === 'devolvida';
      const isPaid = !isCancelled && (v.pago || v.status === 'concluido' || v.status === 'faturado' || v.status === 'paga');

      const desc = v.tipo === 'ordem_servico' 
        ? `OS #${data.ordensServico?.find(o => o.id === v.ordemServicoId)?.numero || ''} (Faturada)`
        : (v.numeroVenda ? `Venda #${v.numeroVenda}` : (v.observacoes || 'Venda Balcão'));

      const clienteNome = data.clientes?.find(c => c.id === v.clienteId)?.nome || v.clienteNome || 'Consumidor Final';

      lista.push({
        id: v.id,
        sourceType: 'venda',
        tipo: 'receita',
        dataStr: dStr.slice(0, 10),
        dataHora,
        hora,
        descricao: desc,
        clienteOuFavorecido: clienteNome,
        categoria: 'Vendas & Serviços',
        conta: 'Caixa Geral',
        forma: v.formaPagamento || 'pix',
        valor: Math.abs(v.valorTotal || 0),
        status: isCancelled ? 'cancelado' : isPaid ? 'realizado' : 'previsto',
        originalVendaId: v.id,
        originalOsId: v.ordemServicoId
      });
    });

    // B) CONTAS A PAGAR / DESPESAS (Lançar Conta)
    (data.despesas || []).forEach(d => {
      if (!d.id || seenIds.has(d.id)) return;
      seenIds.add(d.id);
      despesaIds.add(d.id);

      const dStr = d.dataPagamento || d.dataVencimento || (d as unknown as { createdAt?: string }).createdAt || hojeStr;
      const dataHora = new Date(dStr.includes('T') ? dStr : `${dStr}T12:00:00`);
      const hora = dStr.includes('T')
        ? new Date(dStr).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })
        : '--:--';
      const plano = (data.planoContas || []).find(p => p.codigo === d.categoria);
      const isCancelled = (d as unknown as { status?: string }).status === 'cancelado';
      const status: 'realizado' | 'previsto' | 'cancelado' = isCancelled ? 'cancelado' : d.pago ? 'realizado' : 'previsto';
      const contaNome = data.contasBancarias?.find(c => c.id === d.contaId)?.nome || d.contaId || 'Caixa Geral';

      lista.push({
        id: d.id,
        sourceType: 'despesa',
        tipo: 'despesa',
        dataStr: dStr.slice(0, 10),
        dataHora,
        hora,
        descricao: d.descricao || 'Despesa Operacional',
        clienteOuFavorecido: d.fornecedorId || d.fornecedor || d.favorecido || plano?.nome || 'Fornecedor',
        categoria: plano?.nome || d.categoria || 'Despesas Gerais',
        conta: contaNome,
        forma: d.formaPagamento || 'boleto',
        valor: Math.abs(d.valor || 0),
        status,
        originalDespesaId: d.id
      });
    });

    // C) MOVIMENTAÇÕES DE CAIXA E BANCOS (Receitas Avulsas / Transferências / Sem Duplicar Vendas ou Despesas)
    (data.movimentacoesCaixa || []).forEach(m => {
      if (!m.id || seenIds.has(m.id)) return;

      // Se já está vinculado a uma venda ou despesa, não duplica!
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

      const dStr = m.data || hojeStr;
      const dataHora = new Date(dStr.includes('T') ? dStr : `${dStr}T12:00:00`);
      const isTransfer = m.tipo === 'transferencia';
      const isIncome = m.tipo === 'entrada';
      const isCancelled = m.status === 'cancelado';
      const isConfirmed = !isCancelled && (m.status === 'confirmado' || m.status === 'realizado');

      const contaNome = m.banco || data.contasBancarias?.find(c => c.id === m.contaId)?.nome || 'Caixa Geral';

      lista.push({
        id: m.id,
        sourceType: isTransfer ? 'transferencia' : 'movimentacao',
        tipo: isTransfer ? 'transferencia' : isIncome ? 'receita' : 'despesa',
        dataStr: dStr.slice(0, 10),
        dataHora,
        hora: '12:00',
        descricao: m.descricao || (isTransfer ? 'Transferência entre Contas' : 'Movimentação Bancária/Caixa'),
        clienteOuFavorecido: m.responsavel || m.banco || (isTransfer ? 'Transferência' : isIncome ? 'Receita Avulsa' : 'Despesa Avulsa'),
        categoria: m.categoria || (isTransfer ? 'Transferência Interna' : isIncome ? 'Outras Receitas' : 'Outras Despesas'),
        conta: contaNome,
        forma: m.formaPagamento || 'pix',
        valor: Math.abs(m.valor || 0),
        status: isCancelled ? 'cancelado' : isConfirmed ? 'realizado' : 'previsto'
      });
    });

    // D) ORDENS DE SERVIÇO A FATURAR (Receitas Previstas de OSs não faturadas)
    (data.ordensServico || []).forEach(o => {
      if (osIdsWithVenda.has(o.id) || (data.vendas || []).some(v => v.ordemServicoId === o.id)) return;

      const dStr = (o.dataAbertura || '').split('T')[0] || hojeStr;
      const dataHora = new Date(`${dStr}T12:00:00`);
      const totalOS = o.itens?.reduce((s, i) => s + (i.quantidade * i.valorUnitario), 0) || 0;
      if (totalOS <= 0) return;

      const cli = data.clientes?.find(c => c.id === o.clienteId);
      const isConcluido = o.statusId === 'concluido' || o.statusId === 'faturado' || o.statusId === 'st5';

      lista.push({
        id: o.id,
        sourceType: 'ordem_servico',
        tipo: 'receita',
        dataStr: dStr,
        dataHora,
        hora: '10:00',
        descricao: `OS #${o.numero} (A Faturar)`,
        clienteOuFavorecido: cli?.nome || 'Cliente OS',
        categoria: 'Receitas de Serviços OS',
        conta: 'Caixa Geral',
        forma: 'A faturar',
        valor: Math.abs(totalOS),
        status: isConcluido ? 'realizado' : 'previsto',
        originalOsId: o.id
      });
    });

    // ORDENAÇÃO ESTRITA: DECRESCENTE (mais recente primeiro)
    return lista.sort((a, b) => {
      const cmpData = (b.dataStr || '').localeCompare(a.dataStr || '');
      if (cmpData !== 0) return cmpData;
      return b.dataHora.getTime() - a.dataHora.getTime();
    });
  }, [data.vendas, data.despesas, data.movimentacoesCaixa, data.ordensServico, data.clientes, data.planoContas, data.contasBancarias, hojeStr]);

  // 2. FILTRAGEM DINÂMICA
  const lancamentosFiltrados = useMemo(() => {
    return todosLancamentos.filter(item => {
      // Filtro de Sub-Aba
      if (subTab === 'vendas' && item.tipo !== 'receita') return false;
      if (subTab === 'despesas' && item.tipo !== 'despesa') return false;
      if (subTab === 'transferencias' && item.tipo !== 'transferencia' && item.sourceType !== 'movimentacao') return false;

      // Filtro de Status
      if (filtroStatus !== 'todos' && item.status !== filtroStatus) return false;

      // Filtro de Período
      if (filtroPeriodo === 'hoje') {
        if (item.dataStr !== hojeStr) return false;
      } else if (filtroPeriodo === '7dias') {
        const seteDiasAtras = new Date();
        seteDiasAtras.setDate(seteDiasAtras.getDate() - 7);
        const seteDiasStr = seteDiasAtras.toISOString().split('T')[0];
        if (item.dataStr < seteDiasStr) return false;
      } else if (filtroPeriodo === 'mes') {
        const mesAtualStr = hojeStr.slice(0, 7);
        if (!item.dataStr.startsWith(mesAtualStr)) return false;
      } else if (filtroPeriodo === 'custom') {
        if (item.dataStr < dataInicioCustom || item.dataStr > dataFimCustom) return false;
      }

      // Filtro de Busca
      if (busca.trim()) {
        const termo = busca.toLowerCase();
        const matches = 
          (item.descricao || '').toLowerCase().includes(termo) ||
          (item.clienteOuFavorecido || '').toLowerCase().includes(termo) ||
          (item.categoria || '').toLowerCase().includes(termo) ||
          (item.conta || '').toLowerCase().includes(termo) ||
          (item.forma || '').toLowerCase().includes(termo);
        if (!matches) return false;
      }

      return true;
    });
  }, [todosLancamentos, subTab, filtroStatus, filtroPeriodo, hojeStr, dataInicioCustom, dataFimCustom, busca]);

  // 3. TOTAIS E KPIS
  const totais = useMemo(() => {
    let entradasRealizadas = 0;
    let saidasRealizadas = 0;
    let totalPrevisto = 0;
    let totalTransferencias = 0;

    lancamentosFiltrados.forEach(m => {
      if (m.status === 'cancelado') return; // Cancelados não entram nos totais

      if (m.tipo === 'transferencia') {
        totalTransferencias += m.valor;
        return;
      }

      if (m.status === 'realizado') {
        if (m.tipo === 'receita') {
          entradasRealizadas += m.valor;
        } else {
          saidasRealizadas += m.valor;
        }
      } else if (m.status === 'previsto') {
        totalPrevisto += m.valor;
      }
    });

    const saldoRealizado = entradasRealizadas - saidasRealizadas;

    return {
      entradas: entradasRealizadas,
      saidas: saidasRealizadas,
      saldo: saldoRealizado,
      previsto: totalPrevisto,
      transferencias: totalTransferencias
    };
  }, [lancamentosFiltrados]);

  const handleEditClick = (item: FluxoCaixaItem) => {
    if (item.sourceType === 'venda' && item.originalVendaId) {
      const v = data.vendas?.find(vend => vend.id === item.originalVendaId);
      if (v && setLastVenda && setShowReceipt) {
        setLastVenda(v);
        setShowReceipt(true);
        return;
      }
    }

    const record: CashFlowRecord = {
      id: item.id,
      sourceType: item.sourceType === 'transferencia' ? 'transferencia' : item.sourceType === 'ordem_servico' ? 'ordem_servico' : item.sourceType,
      DataParsed: item.dataHora,
      Valor: item.tipo === 'receita' ? item.valor : item.tipo === 'despesa' ? -item.valor : item.valor,
      Status: item.status === 'realizado' ? 'Realizado' : item.status === 'cancelado' ? 'Cancelado' : 'Previsto',
      Situação: item.status === 'realizado' ? 'Quitado' : item.status === 'cancelado' ? 'Cancelado' : 'Pendente',
      Descrição: item.descricao,
      Cliente: item.clienteOuFavorecido,
      Categoria: item.categoria,
      FormaPagamento: item.forma,
      Conta: item.conta
    };

    setEditingRecord(record);
  };

  const handleExcluir = (item: FluxoCaixaItem) => {
    if (item.sourceType === 'venda') {
      alterarStatusVenda(item.id, 'cancelada');
      return;
    }

    if (item.sourceType === 'despesa') {
      setData(prev => ({
        ...prev,
        despesas: prev.despesas.filter(d => d.id !== item.id),
        movimentacoesCaixa: prev.movimentacoesCaixa.filter(m => m.referencia !== item.id)
      }));
      toast.success('Despesa removida do fluxo.');
      return;
    }

    // Movimentação / Transferência
    setData(prev => ({
      ...prev,
      movimentacoesCaixa: prev.movimentacoesCaixa.filter(m => m.id !== item.id)
    }));
    toast.success('Lançamento removido.');
  };

  return (
    <div className="space-y-4 animate-in fade-in slide-in-from-bottom-2 pb-6">
      
      {/* Modal de Edição Unificado FIN */}
      {editingRecord && (
        <CarlosLaunchModal
          isOpen={Boolean(editingRecord)}
          editingRecord={editingRecord}
          onClose={() => setEditingRecord(null)}
        />
      )}

      {/* Modal Unificado Carlos / FIN */}
      {finModalOpen && (
        <CarlosLaunchModal
          isOpen={finModalOpen}
          onClose={() => setFinModalOpen(false)}
          initialType={finModalType}
          initialStep={finModalStep}
          initialText={finInitialText}
        />
      )}

      {/* BANNER RÁPIDO FIN - PADRÃO IGUAL AO LANÇAR CONTA */}
      <div className="bg-gradient-to-r from-primary/10 via-background to-secondary/30 border border-primary/20 p-3.5 rounded-2xl flex flex-wrap items-center justify-between gap-3 shrink-0 shadow-sm">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-primary/20 flex items-center justify-center text-primary shrink-0 shadow-inner">
            <DollarSign className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-sm font-black text-foreground">Fluxo de Caixa Contínuo</h2>
              <span className="text-[10px] bg-primary/15 text-primary px-2 py-0.5 rounded-full font-bold uppercase tracking-wider">
                Unificado
              </span>
            </div>
            <p className="text-xs text-muted-foreground">
              Todas as entradas, vendas, despesas, OSs e transferências em ordem decrescente.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <button
            onClick={() => openFinModal('saida', 'input')}
            className="flex items-center gap-1.5 px-3 py-2 bg-secondary hover:bg-secondary/80 text-foreground border border-border rounded-xl text-xs font-bold transition-all hover:scale-[1.02]"
            title="Ditar lançamento com IA"
          >
            <Mic className="w-3.5 h-3.5 text-primary" />
            <span>Ditar / IA</span>
          </button>

          <button
            onClick={() => openFinModal('saida', 'review')}
            className="flex items-center gap-1.5 px-3 py-2 bg-rose-500/10 hover:bg-rose-500/20 text-rose-600 dark:text-rose-400 border border-rose-500/20 rounded-xl text-xs font-bold transition-all hover:scale-[1.02]"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Lançar Conta</span>
          </button>

          <button
            onClick={() => openFinModal('entrada', 'review')}
            className="flex items-center gap-1.5 px-3 py-2 bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20 rounded-xl text-xs font-bold transition-all hover:scale-[1.02]"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Receita Avulsa</span>
          </button>

          <button
            onClick={() => openFinModal('transferencia', 'review')}
            className="flex items-center gap-1.5 px-3 py-2 bg-slate-500/10 hover:bg-slate-500/20 text-slate-400 border border-slate-500/20 rounded-xl text-xs font-bold transition-all hover:scale-[1.02]"
          >
            <ArrowLeftRight className="w-3.5 h-3.5" />
            <span>Transferência</span>
          </button>
        </div>
      </div>

      {/* KPI CARDS RESUMO DO FLUXO */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 shrink-0">
        <div className="bg-card border border-border p-3.5 rounded-2xl shadow-sm">
          <div className="flex items-center justify-between text-muted-foreground mb-1">
            <span className="text-[10px] font-black uppercase tracking-wider">Entradas Realizadas</span>
            <ArrowUpRight className="w-4 h-4 text-emerald-500" />
          </div>
          <p className="text-lg font-black font-mono text-emerald-600 dark:text-emerald-400">
            + R$ {totais.entradas.toFixed(2)}
          </p>
          <p className="text-[10px] text-muted-foreground mt-0.5">Vendas + OSs + Receitas</p>
        </div>

        <div className="bg-card border border-border p-3.5 rounded-2xl shadow-sm">
          <div className="flex items-center justify-between text-muted-foreground mb-1">
            <span className="text-[10px] font-black uppercase tracking-wider">Saídas Realizadas</span>
            <ArrowDownRight className="w-4 h-4 text-rose-500" />
          </div>
          <p className="text-lg font-black font-mono text-rose-600 dark:text-rose-400">
            - R$ {totais.saidas.toFixed(2)}
          </p>
          <p className="text-[10px] text-muted-foreground mt-0.5">Contas e Despesas Pagas</p>
        </div>

        <div className="bg-card border border-border p-3.5 rounded-2xl shadow-sm">
          <div className="flex items-center justify-between text-muted-foreground mb-1">
            <span className="text-[10px] font-black uppercase tracking-wider">Saldo Líquido</span>
            <Wallet className="w-4 h-4 text-primary" />
          </div>
          <p className={`text-lg font-black font-mono ${totais.saldo >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'}`}>
            R$ {totais.saldo.toFixed(2)}
          </p>
          <p className="text-[10px] text-muted-foreground mt-0.5">Resultado Realizado</p>
        </div>

        <div className="bg-card border border-border p-3.5 rounded-2xl shadow-sm">
          <div className="flex items-center justify-between text-muted-foreground mb-1">
            <span className="text-[10px] font-black uppercase tracking-wider">Previstos / Pendentes</span>
            <Clock className="w-4 h-4 text-amber-500" />
          </div>
          <p className="text-lg font-black font-mono text-amber-500 dark:text-amber-400">
            R$ {totais.previsto.toFixed(2)}
          </p>
          <p className="text-[10px] text-amber-500/80 mt-0.5">Contas e OSs a liquidar</p>
        </div>
      </div>

      {/* BARRA DE FILTROS E SUB-ABAS (IGUAL AO PADRÃO LANÇAR CONTA) */}
      <div className="bg-card border border-border p-3.5 rounded-2xl shadow-sm space-y-3 shrink-0">
        
        <div className="flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-3">
          
          {/* Sub-abas */}
          <div className="flex items-center bg-secondary/60 p-1 rounded-xl border border-border overflow-x-auto">
            {[
              { key: 'todos', label: 'Todos os Lançamentos', icon: DollarSign },
              { key: 'vendas', label: 'Vendas & Receitas', icon: TrendingUp },
              { key: 'despesas', label: 'Contas & Despesas', icon: TrendingDown },
              { key: 'transferencias', label: 'Transferências & Avulsos', icon: ArrowLeftRight }
            ].map(tab => (
              <button
                key={tab.key}
                onClick={() => setSubTab(tab.key as 'todos' | 'vendas' | 'despesas' | 'transferencias')}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-all whitespace-nowrap ${
                  subTab === tab.key
                    ? 'bg-card text-foreground shadow-sm'
                    : 'text-muted-foreground hover:text-foreground'
                }`}
              >
                <tab.icon className="w-3.5 h-3.5" />
                <span>{tab.label}</span>
              </button>
            ))}
          </div>

          {/* Filtro de Período */}
          <div className="flex items-center gap-1.5 flex-wrap">
            {[
              { key: 'todos', label: 'Fluxo Contínuo (Tudo)' },
              { key: 'hoje', label: 'Hoje' },
              { key: '7dias', label: '7 Dias' },
              { key: 'mes', label: 'Mês Atual' },
              { key: 'custom', label: 'Período' }
            ].map(p => (
              <button
                key={p.key}
                onClick={() => setFiltroPeriodo(p.key as 'todos' | 'hoje' | '7dias' | 'mes' | 'custom')}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition-all ${
                  filtroPeriodo === p.key
                    ? 'bg-primary text-primary-foreground shadow-sm'
                    : 'bg-secondary text-muted-foreground hover:text-foreground'
                }`}
              >
                {p.label}
              </button>
            ))}

            {filtroPeriodo === 'custom' && (
              <div className="flex items-center gap-1 ml-1 bg-secondary p-1 rounded-lg border border-border">
                <input
                  type="date"
                  value={dataInicioCustom}
                  onChange={e => setDataInicioCustom(e.target.value)}
                  className="bg-card border border-border rounded px-1.5 py-0.5 text-[10px] font-bold"
                />
                <span className="text-[10px] text-muted-foreground">até</span>
                <input
                  type="date"
                  value={dataFimCustom}
                  onChange={e => setDataFimCustom(e.target.value)}
                  className="bg-card border border-border rounded px-1.5 py-0.5 text-[10px] font-bold"
                />
              </div>
            )}
          </div>
        </div>

        {/* Linha de Busca e Filtro de Status */}
        <div className="flex flex-col sm:flex-row items-center gap-3">
          <div className="relative flex-1 w-full">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
            <input
              type="text"
              placeholder="Pesquisar lançamentos, clientes, categorias, contas..."
              value={busca}
              onChange={e => setBusca(e.target.value)}
              className="w-full pl-9 pr-4 py-2 bg-secondary border border-border rounded-xl text-xs focus:outline-none focus:ring-1 focus:ring-primary/50 text-foreground"
            />
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <Filter className="w-3.5 h-3.5 text-muted-foreground" />
            <select
              value={filtroStatus}
              onChange={e => setFiltroStatus(e.target.value as 'todos' | 'realizado' | 'previsto' | 'cancelado')}
              className="bg-secondary border border-border rounded-xl px-3 py-2 text-xs font-bold focus:outline-none focus:ring-1 focus:ring-primary/50 text-foreground"
            >
              <option value="todos">Status: Todos</option>
              <option value="realizado">Realizados / Pagos</option>
              <option value="previsto">Previstos (Amarelo)</option>
              <option value="cancelado">Cancelados (Riscado)</option>
            </select>
          </div>
        </div>

      </div>

      {/* TABELA DE FLUXO CONTÍNUO EM ORDEM DECRESCENTE */}
      <div className="bg-card border border-border rounded-2xl overflow-x-auto shadow-sm">
        <table className="w-full text-xs">
          <thead>
            <tr className="bg-secondary/60 text-muted-foreground text-left">
              <th className="p-3.5 font-black uppercase tracking-widest text-[10px]">Data & Hora</th>
              <th className="p-3.5 font-black uppercase tracking-widest text-[10px]">Descrição / Origem</th>
              <th className="p-3.5 font-black uppercase tracking-widest text-[10px]">Conta & Pagamento</th>
              <th className="p-3.5 font-black uppercase tracking-widest text-[10px] text-right">Valor</th>
              <th className="p-3.5 font-black uppercase tracking-widest text-[10px] text-center">Status</th>
              <th className="p-3.5 text-right font-black uppercase tracking-widest text-[10px]">Ações</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {lancamentosFiltrados.map(m => {
              const isCancelled = m.status === 'cancelado';
              const isTransfer = m.tipo === 'transferencia';
              const isPrevisto = m.status === 'previsto';
              const isIncome = m.tipo === 'receita';

              // Cores conforme as regras do usuário:
              // - Previstos: Amarelo
              // - Cancelados: Cinza transparente riscado
              // - Transferências: Cinza
              // - Realizados: Verde (entrada) / Vermelho (saída)
              let valorStyle = 'text-foreground';
              let badgeStyle = 'bg-muted text-muted-foreground';

              if (isCancelled) {
                valorStyle = 'text-muted-foreground/50 opacity-50 line-through';
                badgeStyle = 'bg-muted/40 text-muted-foreground line-through border border-border';
              } else if (isTransfer) {
                valorStyle = 'text-slate-400 dark:text-slate-500 font-bold';
                badgeStyle = 'bg-slate-500/15 text-slate-400 border border-slate-500/30';
              } else if (isPrevisto) {
                valorStyle = 'text-amber-500 dark:text-amber-400 font-bold';
                badgeStyle = 'bg-amber-500/15 text-amber-500 border border-amber-500/30';
              } else {
                // Realizado
                valorStyle = isIncome 
                  ? 'text-emerald-600 dark:text-emerald-400 font-bold' 
                  : 'text-rose-600 dark:text-rose-400 font-bold';
                badgeStyle = isIncome
                  ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border border-emerald-500/30'
                  : 'bg-rose-500/15 text-rose-600 dark:text-rose-400 border border-rose-500/30';
              }

              return (
                <tr 
                  key={m.id} 
                  className={`hover:bg-secondary/20 transition-colors ${isCancelled ? 'opacity-50' : ''}`}
                >
                  {/* Data & Hora */}
                  <td className="p-3.5">
                    <div className="flex items-center gap-2">
                      <Calendar className="w-3.5 h-3.5 text-muted-foreground shrink-0" />
                      <div>
                        <p className={`font-mono font-bold ${isCancelled ? 'line-through text-muted-foreground' : 'text-foreground'}`}>
                          {m.dataStr ? new Date(m.dataStr + 'T12:00:00').toLocaleDateString('pt-BR') : '—'}
                        </p>
                        <span className="text-[10px] text-muted-foreground font-mono">{m.hora}</span>
                      </div>
                    </div>
                  </td>

                  {/* Descrição & Favorecido / Categoria */}
                  <td className="p-3.5">
                    <div className="flex items-start gap-2">
                      {isCancelled ? (
                        <X className="w-4 h-4 text-muted-foreground/50 shrink-0 mt-0.5" />
                      ) : isTransfer ? (
                        <ArrowLeftRight className="w-4 h-4 text-slate-400 shrink-0 mt-0.5" />
                      ) : isIncome ? (
                        <ArrowUpRight className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5" />
                      ) : (
                        <ArrowDownRight className="w-4 h-4 text-rose-500 shrink-0 mt-0.5" />
                      )}
                      <div>
                        <p className={`font-bold ${isCancelled ? 'line-through text-muted-foreground' : 'text-foreground'}`}>
                          {m.descricao}
                        </p>
                        <div className="flex items-center gap-2 mt-0.5 flex-wrap">
                          {m.clienteOuFavorecido && (
                            <span className="text-[10px] text-muted-foreground font-semibold">
                              {m.clienteOuFavorecido}
                            </span>
                          )}
                          {m.categoria && (
                            <span className="flex items-center gap-1 text-[9px] uppercase font-bold px-1.5 py-0.2 rounded bg-secondary text-primary border border-border">
                              <Tag className="w-2.5 h-2.5" /> {m.categoria}
                            </span>
                          )}
                        </div>
                      </div>
                    </div>
                  </td>

                  {/* Conta & Forma de Pagamento */}
                  <td className="p-3.5">
                    <div className="space-y-0.5">
                      <div className="flex items-center gap-1.5 text-[10px] font-bold text-primary uppercase">
                        <Wallet className="w-3 h-3" /> {m.conta}
                      </div>
                      <div className="flex items-center gap-1.5 text-[10px] font-bold text-muted-foreground uppercase">
                        <CreditCard className="w-3 h-3" /> {m.forma}
                      </div>
                    </div>
                  </td>

                  {/* Valor Formatado */}
                  <td className="p-3.5 text-right font-black font-mono text-sm">
                    <span className={valorStyle}>
                      {isCancelled 
                        ? `R$ ${m.valor.toFixed(2)}` 
                        : isTransfer 
                        ? `R$ ${m.valor.toFixed(2)}` 
                        : isIncome 
                        ? `+ R$ ${m.valor.toFixed(2)}` 
                        : `- R$ ${m.valor.toFixed(2)}`}
                    </span>
                  </td>

                  {/* Status Badge */}
                  <td className="p-3.5 text-center">
                    <span className={`status-badge text-[9px] font-bold ${badgeStyle}`}>
                      {isCancelled ? 'CANCELADO' : isTransfer ? 'TRANSFERÊNCIA' : isPrevisto ? 'PREVISTO' : 'REALIZADO'}
                    </span>
                  </td>

                  {/* Ações */}
                  <td className="p-3.5 text-right">
                    <div className="flex justify-end items-center gap-1">
                      <button
                        onClick={() => handleEditClick(m)}
                        className="p-1.5 hover:bg-primary/10 text-primary rounded-lg transition-colors"
                        title={m.sourceType === 'venda' ? "Ver Cupom da Venda" : "Editar Lançamento"}
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </button>

                      {m.sourceType === 'venda' && m.originalVendaId && (
                        <button 
                          onClick={() => {
                            const v = data.vendas?.find(vend => vend.id === m.originalVendaId);
                            if (v && setLastVenda && setShowReceipt) {
                              setLastVenda(v);
                              setShowReceipt(true);
                            }
                          }} 
                          className="p-1.5 hover:bg-primary/10 text-primary rounded-lg transition-colors" 
                          title="Reimprimir Cupom"
                        >
                          <Printer className="w-3.5 h-3.5" />
                        </button>
                      )}

                      <Popover>
                        <PopoverTrigger asChild>
                          <button className="p-1.5 hover:bg-secondary rounded-lg text-muted-foreground">
                            <MoreVertical className="w-3.5 h-3.5" />
                          </button>
                        </PopoverTrigger>
                        <PopoverContent className="w-48 p-1" align="end">
                          <div className="space-y-1">
                            {m.sourceType === 'venda' ? (
                              <>
                                <button 
                                  onClick={() => alterarStatusVenda(m.id, 'cancelada')} 
                                  className="w-full flex items-center gap-2 px-3 py-2 text-xs font-bold text-rose-500 hover:bg-rose-500/10 rounded-md transition-colors"
                                >
                                  <X className="w-3.5 h-3.5" /> Cancelar Venda
                                </button>
                                <button 
                                  onClick={() => alterarStatusVenda(m.id, 'devolvida')} 
                                  className="w-full flex items-center gap-2 px-3 py-2 text-xs font-bold text-amber-500 hover:bg-amber-500/10 rounded-md transition-colors"
                                >
                                  <RotateCcw className="w-3.5 h-3.5" /> Devolução / Troca
                                </button>
                              </>
                            ) : (
                              <button 
                                onClick={() => handleExcluir(m)} 
                                className="w-full flex items-center gap-2 px-3 py-2 text-xs font-bold text-rose-500 hover:bg-rose-500/10 rounded-md transition-colors"
                              >
                                <Trash2 className="w-3.5 h-3.5" /> Excluir Lançamento
                              </button>
                            )}
                          </div>
                        </PopoverContent>
                      </Popover>
                    </div>
                  </td>
                </tr>
              );
            })}

            {lancamentosFiltrados.length === 0 && (
              <tr>
                <td colSpan={6} className="p-12 text-center text-muted-foreground italic">
                  Nenhuma movimentação encontrada com os filtros selecionados.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

    </div>
  );
}
