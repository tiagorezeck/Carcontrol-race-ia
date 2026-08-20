"use client";

import React, { useState, useMemo } from 'react';
import { 
  OrdemServico, WorkflowStage, Cliente, Carro 
} from '@/types/mecanicaflow';
import { 
  Trash2, Pencil, Mail, MessageCircle, Calendar, 
  Search, Filter, Clock, ChevronDown, CheckCircle2, ArrowUpDown,
  Ban, Archive, RotateCcw, AlertTriangle, Eye, ShieldAlert, CheckCircle,
  FileText, Check, X
} from 'lucide-react';
import { format, parseISO } from 'date-fns';
import { toast } from 'sonner';
import { useTimer } from '@/hooks/useTimer';

export type OSScopeFilter = 'producao' | 'finalizadas' | 'canceladas' | 'excluidas' | 'todas';

interface OSTableListViewProps {
  ordensServico: OrdemServico[];
  stages: WorkflowStage[];
  clientes: Cliente[];
  carros: Carro[];
  onOpenOS: (id: string) => void;
  onDeleteOS: (id: string, motivo?: string) => void;
  onPermanentDeleteOS?: (id: string) => void;
  onCancelOS?: (id: string, motivo?: string) => void;
  onRestoreOS?: (id: string) => void;
  onUpdateStatus: (id: string, statusId: string) => void;
  showPeriodFilter: boolean;
  onTogglePeriodFilter: () => void;
  initialScope?: OSScopeFilter;
}

// Sub-componente para renderizar o timer de tempo por linha
function OSTimerCell({ os }: { os: OrdemServico }) {
  const { formatted } = useTimer(os.tempoDecorrido || 0, os.timerAtivo || false);
  return (
    <div className="flex items-center gap-1 font-mono text-xs text-muted-foreground font-bold">
      <Clock className={`w-3.5 h-3.5 ${os.timerAtivo ? 'text-emerald-500 animate-pulse' : 'text-muted-foreground'}`} />
      <span>{formatted || '00:00'}</span>
    </div>
  );
}

export function OSTableListView({
  ordensServico,
  stages,
  clientes,
  carros,
  onOpenOS,
  onDeleteOS,
  onPermanentDeleteOS,
  onCancelOS,
  onRestoreOS,
  onUpdateStatus,
  showPeriodFilter,
  onTogglePeriodFilter,
  initialScope = 'producao'
}: OSTableListViewProps) {
  // Escopo principal (Produção, Finalizadas, Canceladas, Excluídas, Todas)
  const [scope, setScope] = useState<OSScopeFilter>(initialScope);
  const [selectedStageId, setSelectedStageId] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState('');
  
  // Filtros de Período
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');

  // Ordenação (Padrão: decrescente por número da OS)
  const [sortField, setSortField] = useState<'numero' | 'data' | 'valor'>('numero');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('desc');

  // Modais de Ação (Cancelar e Excluir)
  const [cancelModalOS, setCancelModalOS] = useState<OrdemServico | null>(null);
  const [cancelReason, setCancelReason] = useState('');
  
  const [deleteModalOS, setDeleteModalOS] = useState<OrdemServico | null>(null);
  const [deleteReason, setDeleteReason] = useState('');

  // Mapeamento de Clientes e Carros para busca rápida
  const clienteMap = useMemo(() => {
    const map = new Map<string, Cliente>();
    clientes.forEach(c => map.set(c.id, c));
    return map;
  }, [clientes]);

  const carroMap = useMemo(() => {
    const map = new Map<string, Carro>();
    carros.forEach(c => map.set(c.id, c));
    return map;
  }, [carros]);

  // Contagens por Categoria Geral
  const countsByScope = useMemo(() => {
    let producao = 0;
    let finalizadas = 0;
    let canceladas = 0;
    let excluidas = 0;
    const todas = ordensServico.length;

    ordensServico.forEach(os => {
      if (os.excluida) {
        excluidas++;
      } else if (os.cancelada || os.statusId === 'wf_cancelado') {
        canceladas++;
      } else if (os.statusId === 'wf_finalizado' || os.statusId === 'st6') {
        finalizadas++;
      } else {
        producao++;
      }
    });

    return { producao, finalizadas, canceladas, excluidas, todas };
  }, [ordensServico]);

  // Contagem de OSs por etapa (considerando apenas as não excluídas e não canceladas)
  const countsByStage = useMemo(() => {
    const counts: Record<string, number> = { all: countsByScope.producao };
    stages.forEach(st => {
      counts[st.id] = 0;
    });
    ordensServico.forEach(os => {
      if (!os.excluida && !os.cancelada && os.statusId !== 'wf_cancelado') {
        if (counts[os.statusId] !== undefined) {
          counts[os.statusId]++;
        }
      }
    });
    return counts;
  }, [ordensServico, stages, countsByScope.producao]);

  // Lista filtrada e ordenada
  const filteredOSList = useMemo(() => {
    return ordensServico.filter(os => {
      const isExcluida = !!os.excluida;
      const isCancelada = !!os.cancelada || os.statusId === 'wf_cancelado';
      const isFinalizada = !isExcluida && !isCancelada && (os.statusId === 'wf_finalizado' || os.statusId === 'st6');
      const isEmProducao = !isExcluida && !isCancelada && !isFinalizada;

      // 1. Filtro por Escopo
      if (scope === 'producao') {
        if (!isEmProducao) return false;
        if (selectedStageId !== 'all' && os.statusId !== selectedStageId) return false;
      } else if (scope === 'finalizadas') {
        if (!isFinalizada) return false;
      } else if (scope === 'canceladas') {
        if (!isCancelada || isExcluida) return false;
      } else if (scope === 'excluidas') {
        if (!isExcluida) return false;
      } else if (scope === 'todas') {
        if (selectedStageId !== 'all' && os.statusId !== selectedStageId) return false;
      }

      // 2. Filtro de Busca Unificada
      if (searchQuery.trim()) {
        const query = searchQuery.toLowerCase().trim();
        const cliente = clienteMap.get(os.clienteId);
        const carro = carroMap.get(os.carroId);

        const matchNumero = String(os.numero || '').includes(query);
        const matchCliente = cliente?.nome?.toLowerCase().includes(query) || false;
        const matchTelefone = cliente?.telefone?.replace(/\D/g, '').includes(query.replace(/\D/g, '')) || false;
        const matchEmail = cliente?.email?.toLowerCase().includes(query) || false;
        const matchVeiculo = carro ? `${carro.marca || ''} ${carro.modelo || ''} ${carro.placa || ''}`.toLowerCase().includes(query) : false;
        const matchMotivoCancel = os.motivoCancelamento?.toLowerCase().includes(query) || false;
        const matchMotivoExclusao = os.motivoExclusao?.toLowerCase().includes(query) || false;

        if (!matchNumero && !matchCliente && !matchTelefone && !matchEmail && !matchVeiculo && !matchMotivoCancel && !matchMotivoExclusao) {
          return false;
        }
      }

      // 3. Filtro por Data
      if (showPeriodFilter) {
        if (startDate && os.dataCriacao) {
          const osDate = new Date(os.dataCriacao).getTime();
          const start = new Date(startDate + 'T00:00:00').getTime();
          if (osDate < start) return false;
        }
        if (endDate && os.dataCriacao) {
          const osDate = new Date(os.dataCriacao).getTime();
          const end = new Date(endDate + 'T23:59:59').getTime();
          if (osDate > end) return false;
        }
      }

      return true;
    }).sort((a, b) => {
      let valA = 0;
      let valB = 0;

      if (sortField === 'numero') {
        valA = a.numero || 0;
        valB = b.numero || 0;
      } else if (sortField === 'data') {
        valA = new Date(a.dataCriacao || 0).getTime();
        valB = new Date(b.dataCriacao || 0).getTime();
      } else if (sortField === 'valor') {
        valA = (a.itens || []).reduce((sum, i) => sum + (i.quantidade * i.valorUnitario), 0);
        valB = (b.itens || []).reduce((sum, i) => sum + (i.quantidade * i.valorUnitario), 0);
      }

      return sortOrder === 'asc' ? valA - valB : valB - valA;
    });
  }, [ordensServico, scope, selectedStageId, searchQuery, showPeriodFilter, startDate, endDate, sortField, sortOrder, clienteMap, carroMap]);

  const handleOpenWhatsApp = (telefone?: string, osNumero?: number) => {
    if (!telefone) {
      toast.error('Telefone não cadastrado para este cliente');
      return;
    }
    const cleanPhone = telefone.replace(/\D/g, '');
    const numOS = osNumero ? String(osNumero).padStart(4, '0') : '';
    const text = encodeURIComponent(`Olá! Entramos em contato referente à sua Ordem de Serviço #${numOS}.`);
    window.open(`https://wa.me/55${cleanPhone}?text=${text}`, '_blank');
  };

  const handleOpenEmail = (email?: string, osNumero?: number) => {
    if (!email) {
      toast.error('E-mail não cadastrado para este cliente');
      return;
    }
    const numOS = osNumero ? String(osNumero).padStart(4, '0') : '';
    const subject = encodeURIComponent(`Ordem de Serviço #${numOS}`);
    window.open(`mailto:${email}?subject=${subject}`, '_blank');
  };

  const handleConfirmCancel = () => {
    if (!cancelModalOS) return;
    if (onCancelOS) {
      onCancelOS(cancelModalOS.id, cancelReason);
    } else {
      onUpdateStatus(cancelModalOS.id, 'wf_cancelado');
    }
    setCancelModalOS(null);
    setCancelReason('');
  };

  const handleConfirmDelete = () => {
    if (!deleteModalOS) return;
    onDeleteOS(deleteModalOS.id, deleteReason);
    setDeleteModalOS(null);
    setDeleteReason('');
  };

  return (
    <div className="space-y-4 animate-in fade-in duration-300">
      {/* MODAL DE CONFIRMAÇÃO DE CANCELAMENTO DE OS */}
      {cancelModalOS && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-card border border-border rounded-2xl p-6 max-w-md w-full shadow-2xl space-y-4 animate-in zoom-in-95 duration-200">
            <div className="flex items-center gap-3 text-rose-500">
              <div className="p-3 bg-rose-500/10 rounded-xl">
                <Ban className="w-6 h-6 text-rose-500" />
              </div>
              <div>
                <h3 className="text-base font-black text-foreground">Cancelar Ordem de Serviço</h3>
                <p className="text-xs text-muted-foreground">OS #{String(cancelModalOS.numero).padStart(4, '0')}</p>
              </div>
            </div>

            <p className="text-xs text-muted-foreground">
              A Ordem de Serviço sairá do quadro ativo da produção e ficará registrada permanentemente na aba <strong>Canceladas</strong> para consulta futura e auditoria.
            </p>

            <div>
              <label className="text-[11px] font-bold text-foreground block mb-1.5">
                Motivo do cancelamento (opcional):
              </label>
              <textarea
                value={cancelReason}
                onChange={(e) => setCancelReason(e.target.value)}
                placeholder="Ex: Cliente desistiu por valor, veículo vendido, reagendado para o próximo mês..."
                rows={3}
                className="w-full p-3 bg-secondary/50 border border-border rounded-xl text-xs text-foreground placeholder:text-muted-foreground outline-none focus:border-rose-500 transition-all resize-none"
              />
            </div>

            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => { setCancelModalOS(null); setCancelReason(''); }}
                className="px-4 py-2 bg-secondary hover:bg-secondary/80 text-foreground rounded-xl text-xs font-bold transition-all"
              >
                Voltar
              </button>
              <button
                type="button"
                onClick={handleConfirmCancel}
                className="px-4 py-2 bg-rose-600 hover:bg-rose-700 text-white rounded-xl text-xs font-black transition-all shadow-md shadow-rose-600/20"
              >
                Confirmar Cancelamento
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL DE CONFIRMAÇÃO DE ARQUIVAMENTO / EXCLUSÃO DE OS */}
      {deleteModalOS && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-card border border-border rounded-2xl p-6 max-w-md w-full shadow-2xl space-y-4 animate-in zoom-in-95 duration-200">
            <div className="flex items-center gap-3 text-amber-500">
              <div className="p-3 bg-amber-500/10 rounded-xl">
                <Archive className="w-6 h-6 text-amber-500" />
              </div>
              <div>
                <h3 className="text-base font-black text-foreground">Arquivar / Excluir OS</h3>
                <p className="text-xs text-muted-foreground">OS #{String(deleteModalOS.numero).padStart(4, '0')}</p>
              </div>
            </div>

            <p className="text-xs text-muted-foreground">
              A OS será arquivada como <strong>Excluída</strong>. Você poderá consultá-la ou restaurá-la a qualquer momento na aba <strong>Excluídas / Arquivo</strong>.
            </p>

            <div>
              <label className="text-[11px] font-bold text-foreground block mb-1.5">
                Motivo da exclusão / arquivamento:
              </label>
              <input
                type="text"
                value={deleteReason}
                onChange={(e) => setDeleteReason(e.target.value)}
                placeholder="Ex: Lançamento em duplicidade, teste de cadastro..."
                className="w-full px-3 py-2 bg-secondary/50 border border-border rounded-xl text-xs text-foreground placeholder:text-muted-foreground outline-none focus:border-amber-500 transition-all"
              />
            </div>

            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => { setDeleteModalOS(null); setDeleteReason(''); }}
                className="px-4 py-2 bg-secondary hover:bg-secondary/80 text-foreground rounded-xl text-xs font-bold transition-all"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={handleConfirmDelete}
                className="px-4 py-2 bg-amber-600 hover:bg-amber-700 text-white rounded-xl text-xs font-black transition-all shadow-md shadow-amber-600/20"
              >
                Arquivar como Excluída
              </button>
            </div>
          </div>
        </div>
      )}

      {/* PAINEL DE FILTRO DE PERÍODO (SE EXIBIDO) */}
      {showPeriodFilter && (
        <div className="bg-card border border-border rounded-2xl p-4 shadow-sm space-y-3">
          <div className="flex items-center justify-between">
            <h4 className="text-xs font-black text-foreground uppercase tracking-wider flex items-center gap-2">
              <Calendar className="w-4 h-4 text-primary" /> Filtro por Período de Abertura
            </h4>
            <div className="flex gap-2">
              <button
                onClick={() => {
                  const today = new Date().toISOString().split('T')[0];
                  setStartDate(today);
                  setEndDate(today);
                }}
                className="px-2.5 py-1 text-[10px] font-bold bg-secondary hover:bg-secondary/80 rounded-lg text-foreground"
              >
                Hoje
              </button>
              <button
                onClick={() => {
                  const now = new Date();
                  const past = new Date(now.setDate(now.getDate() - 7)).toISOString().split('T')[0];
                  const today = new Date().toISOString().split('T')[0];
                  setStartDate(past);
                  setEndDate(today);
                }}
                className="px-2.5 py-1 text-[10px] font-bold bg-secondary hover:bg-secondary/80 rounded-lg text-foreground"
              >
                Últimos 7 Dias
              </button>
              <button
                onClick={() => {
                  setStartDate('');
                  setEndDate('');
                }}
                className="px-2.5 py-1 text-[10px] font-bold bg-secondary hover:bg-secondary/80 rounded-lg text-muted-foreground"
              >
                Limpar Período
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="text-[10px] font-bold text-muted-foreground uppercase block mb-1">Data Inicial</label>
              <input
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="w-full px-3 py-1.5 bg-secondary/60 border border-border rounded-xl text-xs text-foreground outline-none focus:border-primary font-mono"
              />
            </div>
            <div>
              <label className="text-[10px] font-bold text-muted-foreground uppercase block mb-1">Data Final</label>
              <input
                type="date"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                className="w-full px-3 py-1.5 bg-secondary/60 border border-border rounded-xl text-xs text-foreground outline-none focus:border-primary font-mono"
              />
            </div>
          </div>
        </div>
      )}

      {/* TABS DE ESCOPO PRINCIPAL (EM PRODUÇÃO, FINALIZADAS, CANCELADAS, EXCLUÍDAS, TODAS) */}
      <div className="flex flex-wrap items-center gap-2 border-b border-border pb-3">
        {/* Em Produção */}
        <button
          onClick={() => { setScope('producao'); setSelectedStageId('all'); }}
          className={`px-4 py-2 rounded-xl text-xs font-black transition-all flex items-center gap-2 shadow-xs ${
            scope === 'producao'
              ? 'bg-primary text-white shadow-primary/20 shadow-md ring-2 ring-primary/30'
              : 'bg-secondary/80 text-foreground hover:bg-secondary'
          }`}
        >
          <span>Em Produção</span>
          <span className={`px-2 py-0.5 text-[10px] rounded-full font-mono font-bold ${
            scope === 'producao' ? 'bg-white/20 text-white' : 'bg-background text-muted-foreground'
          }`}>
            {countsByScope.producao}
          </span>
        </button>

        {/* Finalizadas */}
        <button
          onClick={() => { setScope('finalizadas'); setSelectedStageId('all'); }}
          className={`px-4 py-2 rounded-xl text-xs font-black transition-all flex items-center gap-2 shadow-xs ${
            scope === 'finalizadas'
              ? 'bg-teal-600 text-white shadow-teal-600/20 shadow-md ring-2 ring-teal-600/30'
              : 'bg-secondary/80 text-foreground hover:bg-secondary'
          }`}
        >
          <CheckCircle2 className="w-3.5 h-3.5" />
          <span>Finalizadas</span>
          <span className={`px-2 py-0.5 text-[10px] rounded-full font-mono font-bold ${
            scope === 'finalizadas' ? 'bg-white/20 text-white' : 'bg-background text-muted-foreground'
          }`}>
            {countsByScope.finalizadas}
          </span>
        </button>

        {/* Canceladas */}
        <button
          onClick={() => { setScope('canceladas'); setSelectedStageId('all'); }}
          className={`px-4 py-2 rounded-xl text-xs font-black transition-all flex items-center gap-2 shadow-xs ${
            scope === 'canceladas'
              ? 'bg-rose-600 text-white shadow-rose-600/20 shadow-md ring-2 ring-rose-600/30'
              : 'bg-secondary/80 text-foreground hover:bg-secondary'
          }`}
        >
          <Ban className="w-3.5 h-3.5" />
          <span>Canceladas</span>
          <span className={`px-2 py-0.5 text-[10px] rounded-full font-mono font-bold ${
            scope === 'canceladas' ? 'bg-white/20 text-white' : 'bg-background text-muted-foreground'
          }`}>
            {countsByScope.canceladas}
          </span>
        </button>

        {/* Excluídas / Arquivo */}
        <button
          onClick={() => { setScope('excluidas'); setSelectedStageId('all'); }}
          className={`px-4 py-2 rounded-xl text-xs font-black transition-all flex items-center gap-2 shadow-xs ${
            scope === 'excluidas'
              ? 'bg-zinc-700 text-white shadow-zinc-700/20 shadow-md ring-2 ring-zinc-700/30'
              : 'bg-secondary/80 text-foreground hover:bg-secondary'
          }`}
        >
          <Archive className="w-3.5 h-3.5" />
          <span>Excluídas / Arquivo</span>
          <span className={`px-2 py-0.5 text-[10px] rounded-full font-mono font-bold ${
            scope === 'excluidas' ? 'bg-white/20 text-white' : 'bg-background text-muted-foreground'
          }`}>
            {countsByScope.excluidas}
          </span>
        </button>

        {/* Todas (Busca Universal) */}
        <button
          onClick={() => { setScope('todas'); setSelectedStageId('all'); }}
          className={`px-4 py-2 rounded-xl text-xs font-black transition-all flex items-center gap-2 shadow-xs ${
            scope === 'todas'
              ? 'bg-indigo-600 text-white shadow-indigo-600/20 shadow-md ring-2 ring-indigo-600/30'
              : 'bg-secondary/80 text-foreground hover:bg-secondary'
          }`}
        >
          <span>Todas as O.S</span>
          <span className={`px-2 py-0.5 text-[10px] rounded-full font-mono font-bold ${
            scope === 'todas' ? 'bg-white/20 text-white' : 'bg-background text-muted-foreground'
          }`}>
            {countsByScope.todas}
          </span>
        </button>
      </div>

      {/* SUB-TABS DAS ETAPAS (QUANDO EM PRODUÇÃO OU TODAS) */}
      {(scope === 'producao' || scope === 'todas') && (
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 scrollbar-thin">
          <button
            onClick={() => setSelectedStageId('all')}
            className={`px-3 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap transition-all flex items-center gap-1.5 shrink-0 ${
              selectedStageId === 'all'
                ? 'bg-foreground text-background font-black shadow-xs'
                : 'bg-secondary/60 text-muted-foreground hover:text-foreground hover:bg-secondary'
            }`}
          >
            <span>Todas as Etapas</span>
            <span className={`px-1.5 py-0.2 text-[10px] rounded-full font-mono ${
              selectedStageId === 'all' ? 'bg-background/20 text-background' : 'bg-background text-foreground'
            }`}>
              {scope === 'producao' ? countsByScope.producao : countsByScope.todas}
            </span>
          </button>

          {stages.filter(st => st.id !== 'wf_cancelado').map(stage => {
            const count = countsByStage[stage.id] || 0;
            const isSelected = selectedStageId === stage.id;

            return (
              <button
                key={stage.id}
                onClick={() => setSelectedStageId(stage.id)}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap transition-all flex items-center gap-1.5 shrink-0 ${
                  isSelected
                    ? 'bg-primary text-white font-black shadow-xs'
                    : 'bg-secondary/60 text-muted-foreground hover:text-foreground hover:bg-secondary'
                }`}
              >
                <span>{stage.label}</span>
                <span className={`px-1.5 py-0.2 text-[10px] rounded-full font-mono ${
                  isSelected ? 'bg-white/20 text-white' : 'bg-background text-foreground'
                }`}>
                  {count}
                </span>
              </button>
            );
          })}
        </div>
      )}

      {/* CAMPO DE BUSCA E CONTROLE DE QUANTIDADE */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 bg-card border border-border p-3 rounded-2xl">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-muted-foreground absolute left-3 top-2.5" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Pesquisar por nº da OS, cliente, placa, veículo, telefone ou motivo..."
            className="w-full pl-9 pr-4 py-2 bg-secondary/50 border border-border/80 rounded-xl text-xs text-foreground placeholder:text-muted-foreground outline-none focus:border-primary transition-all"
          />
        </div>

        <div className="flex items-center gap-2 self-end sm:self-auto">
          <span className="text-[11px] font-bold text-muted-foreground">
            Exibindo <strong className="text-foreground">{filteredOSList.length}</strong> O.S em ordem decrescente
          </span>
        </div>
      </div>

      {/* TABELA DE ORDENS DE SERVIÇO */}
      <div className="bg-card border border-border rounded-2xl shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-secondary/70 border-b border-border text-[11px] font-black text-muted-foreground uppercase tracking-wider">
                <th 
                  className="p-3.5 cursor-pointer hover:text-foreground transition-colors"
                  onClick={() => {
                    if (sortField === 'numero') setSortOrder(prev => prev === 'asc' ? 'desc' : 'asc');
                    else { setSortField('numero'); setSortOrder('desc'); }
                  }}
                >
                  <div className="flex items-center gap-1">
                    <span>Número da O.S</span>
                    <ArrowUpDown className="w-3 h-3" />
                  </div>
                </th>
                <th className="p-3.5">Cliente</th>
                <th className="p-3.5">Veículo / Placa</th>
                <th className="p-3.5">Contato</th>
                <th 
                  className="p-3.5 cursor-pointer hover:text-foreground transition-colors"
                  onClick={() => {
                    if (sortField === 'valor') setSortOrder(prev => prev === 'asc' ? 'desc' : 'asc');
                    else { setSortField('valor'); setSortOrder('desc'); }
                  }}
                >
                  <div className="flex items-center gap-1">
                    <span>Valor Total</span>
                    <ArrowUpDown className="w-3 h-3" />
                  </div>
                </th>
                <th 
                  className="p-3.5 cursor-pointer hover:text-foreground transition-colors"
                  onClick={() => {
                    if (sortField === 'data') setSortOrder(prev => prev === 'asc' ? 'desc' : 'asc');
                    else { setSortField('data'); setSortOrder('desc'); }
                  }}
                >
                  <div className="flex items-center gap-1">
                    <span>Data Abertura</span>
                    <ArrowUpDown className="w-3 h-3" />
                  </div>
                </th>
                <th className="p-3.5">Situação / Status</th>
                <th className="p-3.5 text-center">Ações</th>
                <th className="p-3.5 text-right">Tempo</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/60 text-xs">
              {filteredOSList.length === 0 ? (
                <tr>
                  <td colSpan={9} className="p-10 text-center text-muted-foreground">
                    <div className="flex flex-col items-center justify-center gap-2">
                      <Search className="w-8 h-8 text-muted-foreground/40" />
                      <p className="font-bold">Nenhuma Ordem de Serviço encontrada.</p>
                      <p className="text-[11px]">Tente ajustar a busca ou alternar as abas de Produção, Finalizadas, Canceladas e Excluídas.</p>
                    </div>
                  </td>
                </tr>
              ) : (
                filteredOSList.map((os) => {
                  const cliente = clienteMap.get(os.clienteId);
                  const carro = carroMap.get(os.carroId);

                  const valorTotal = (os.itens || []).reduce((acc, item) => acc + (item.quantidade * item.valorUnitario), 0);

                  const formattedDate = os.dataCriacao ? (() => {
                    try {
                      return format(parseISO(os.dataCriacao), 'dd/MM/yyyy HH:mm');
                    } catch {
                      return os.dataCriacao;
                    }
                  })() : '-';

                  const isExcluida = !!os.excluida;
                  const isCancelada = !!os.cancelada || os.statusId === 'wf_cancelado';
                  const isFinalizada = !isExcluida && !isCancelada && (os.statusId === 'wf_finalizado' || os.statusId === 'st6');

                  const currentStage = stages.find(s => s.id === os.statusId) || {
                    id: os.statusId,
                    label: os.statusId,
                    color: 'bg-muted'
                  };

                  return (
                    <tr 
                      key={os.id} 
                      className={`hover:bg-secondary/30 transition-colors group cursor-pointer ${
                        isExcluida ? 'opacity-70 bg-zinc-500/5' : isCancelada ? 'opacity-85 bg-rose-500/5' : ''
                      }`}
                      onClick={() => onOpenOS(os.id)}
                    >
                      {/* Número O.S */}
                      <td className="p-3.5 font-mono font-bold text-foreground">
                        <div className="flex items-center gap-1.5">
                          <span className="font-black text-sm">#{String(os.numero || 0).padStart(4, '0')}</span>
                          {os.tipoOS && os.tipoOS !== 'normal' && (
                            <span className="px-1.5 py-0.5 rounded text-[8px] font-black uppercase bg-amber-500 text-white">
                              {os.tipoOS}
                            </span>
                          )}
                        </div>
                      </td>

                      {/* Cliente */}
                      <td className="p-3.5 font-bold text-foreground uppercase tracking-tight">
                        <div className="flex flex-col">
                          <span>{cliente?.nome || 'Cliente Consumidor'}</span>
                          {os.motivoCancelamento && isCancelada && (
                            <span className="text-[10px] text-rose-500 font-normal lowercase italic truncate max-w-[200px]" title={os.motivoCancelamento}>
                              Motivo: {os.motivoCancelamento}
                            </span>
                          )}
                          {os.motivoExclusao && isExcluida && (
                            <span className="text-[10px] text-zinc-400 font-normal lowercase italic truncate max-w-[200px]" title={os.motivoExclusao}>
                              Motivo: {os.motivoExclusao}
                            </span>
                          )}
                        </div>
                      </td>

                      {/* Veículo / Placa */}
                      <td className="p-3.5">
                        <div className="flex flex-col">
                          <span className="font-bold text-foreground uppercase">
                            {carro ? `${carro.marca || ''} ${carro.modelo || ''}` : 'Veículo não informado'}
                          </span>
                          <span className="font-mono text-[10px] text-muted-foreground uppercase font-bold">
                            {carro?.placa || '-'}
                          </span>
                        </div>
                      </td>

                      {/* Contato */}
                      <td className="p-3.5 font-mono text-muted-foreground text-[11px]">
                        {cliente?.telefone || '-'}
                      </td>

                      {/* Valor Total */}
                      <td className="p-3.5 font-mono font-bold text-foreground">
                        R$ {valorTotal.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                      </td>

                      {/* Data de Abertura */}
                      <td className="p-3.5 font-mono text-muted-foreground text-[11px]">
                        {formattedDate}
                      </td>

                      {/* Situação / Status Badge ou Dropdown */}
                      <td className="p-3.5" onClick={(e) => e.stopPropagation()}>
                        {isExcluida ? (
                          <div className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-zinc-500/15 text-zinc-400 text-[10px] font-black uppercase border border-zinc-500/30">
                            <Archive className="w-3 h-3" /> Excluída / Arquivada
                          </div>
                        ) : isCancelada ? (
                          <div className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-rose-500/15 text-rose-600 dark:text-rose-400 text-[10px] font-black uppercase border border-rose-500/30">
                            <Ban className="w-3 h-3" /> Cancelada
                          </div>
                        ) : isFinalizada ? (
                          <div className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-teal-500/15 text-teal-600 dark:text-teal-400 text-[10px] font-black uppercase border border-teal-500/30">
                            <CheckCircle2 className="w-3 h-3" /> Finalizada
                          </div>
                        ) : (
                          <div className="relative inline-block">
                            <select
                              value={os.statusId}
                              onChange={(e) => onUpdateStatus(os.id, e.target.value)}
                              className="bg-secondary text-foreground text-[11px] font-bold px-2.5 py-1 rounded-lg border border-border outline-none cursor-pointer hover:border-primary transition-all appearance-none pr-6"
                            >
                              {stages.filter(st => st.id !== 'wf_cancelado').map(st => (
                                <option key={st.id} value={st.id} className="bg-card text-foreground">
                                  {st.label}
                                </option>
                              ))}
                            </select>
                            <ChevronDown className="w-3 h-3 text-muted-foreground absolute right-2 top-2 pointer-events-none" />
                          </div>
                        )}
                      </td>

                      {/* Ações Inteligentes por Estado */}
                      <td className="p-3.5" onClick={(e) => e.stopPropagation()}>
                        <div className="flex items-center justify-center gap-1">
                          {/* Se for excluída: Botão Restaurar e Excluir Definitivo */}
                          {isExcluida ? (
                            <>
                              <button
                                onClick={() => {
                                  if (onRestoreOS) onRestoreOS(os.id);
                                }}
                                className="p-1.5 hover:bg-emerald-500/10 text-muted-foreground hover:text-emerald-500 rounded-lg transition-all"
                                title="Restaurar para a Produção"
                              >
                                <RotateCcw className="w-4 h-4" />
                              </button>
                              {onPermanentDeleteOS && (
                                <button
                                  onClick={() => {
                                    if (confirm(`Tem certeza que deseja apagar definitivamente a OS #${os.numero}? Esta ação não pode ser desfeita.`)) {
                                      onPermanentDeleteOS(os.id);
                                    }
                                  }}
                                  className="p-1.5 hover:bg-rose-500/10 text-muted-foreground hover:text-rose-500 rounded-lg transition-all"
                                  title="Excluir Definitivamente"
                                >
                                  <Trash2 className="w-4 h-4" />
                                </button>
                              )}
                            </>
                          ) : isCancelada ? (
                            /* Se for cancelada: Botão Reativar, Editar e Excluir */
                            <>
                              <button
                                onClick={() => {
                                  if (onRestoreOS) onRestoreOS(os.id);
                                }}
                                className="p-1.5 hover:bg-emerald-500/10 text-muted-foreground hover:text-emerald-500 rounded-lg transition-all"
                                title="Reativar OS para Produção"
                              >
                                <RotateCcw className="w-4 h-4" />
                              </button>
                              <button
                                onClick={() => setDeleteModalOS(os)}
                                className="p-1.5 hover:bg-zinc-500/10 text-muted-foreground hover:text-zinc-400 rounded-lg transition-all"
                                title="Arquivar / Excluir OS"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </>
                          ) : (
                            /* Se for em Produção ou Finalizada: Cancelar, Excluir, Abrir */
                            <>
                              {/* Cancelar OS */}
                              <button
                                onClick={() => setCancelModalOS(os)}
                                className="p-1.5 hover:bg-rose-500/10 text-muted-foreground hover:text-rose-500 rounded-lg transition-all"
                                title="Cancelar Ordem de Serviço"
                              >
                                <Ban className="w-4 h-4" />
                              </button>

                              {/* Arquivar / Excluir OS */}
                              <button
                                onClick={() => setDeleteModalOS(os)}
                                className="p-1.5 hover:bg-amber-500/10 text-muted-foreground hover:text-amber-500 rounded-lg transition-all"
                                title="Excluir / Arquivar OS"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </>
                          )}

                          {/* Editar / Abrir */}
                          <button
                            onClick={() => onOpenOS(os.id)}
                            className="p-1.5 hover:bg-primary/10 text-muted-foreground hover:text-primary rounded-lg transition-all"
                            title="Abrir / Ver Detalhes"
                          >
                            <Pencil className="w-4 h-4" />
                          </button>

                          {/* Email */}
                          <button
                            onClick={() => handleOpenEmail(cliente?.email, os.numero)}
                            className="p-1.5 hover:bg-blue-500/10 text-muted-foreground hover:text-blue-500 rounded-lg transition-all"
                            title="Enviar E-mail"
                          >
                            <Mail className="w-4 h-4" />
                          </button>

                          {/* WhatsApp */}
                          <button
                            onClick={() => handleOpenWhatsApp(cliente?.telefone, os.numero)}
                            className="p-1.5 hover:bg-emerald-500/10 text-muted-foreground hover:text-emerald-500 rounded-lg transition-all"
                            title="Abrir WhatsApp"
                          >
                            <MessageCircle className="w-4 h-4" />
                          </button>
                        </div>
                      </td>

                      {/* Tempo */}
                      <td className="p-3.5 text-right font-mono text-muted-foreground">
                        <OSTimerCell os={os} />
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
