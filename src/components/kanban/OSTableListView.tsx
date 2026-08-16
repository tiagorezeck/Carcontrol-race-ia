"use client";

import React, { useState, useMemo } from 'react';
import { 
  OrdemServico, WorkflowStage, Cliente, Carro 
} from '@/types/mecanicaflow';
import { 
  Trash2, Pencil, Mail, MessageCircle, Calendar, 
  Search, Filter, Clock, ChevronDown, CheckCircle2, ArrowUpDown
} from 'lucide-react';
import { format, parseISO } from 'date-fns';
import { toast } from 'sonner';
import { useTimer } from '@/hooks/useTimer';

interface OSTableListViewProps {
  ordensServico: OrdemServico[];
  stages: WorkflowStage[];
  clientes: Cliente[];
  carros: Carro[];
  onOpenOS: (id: string) => void;
  onDeleteOS: (id: string) => void;
  onUpdateStatus: (id: string, statusId: string) => void;
  showPeriodFilter: boolean;
  onTogglePeriodFilter: () => void;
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
  onUpdateStatus,
  showPeriodFilter,
  onTogglePeriodFilter
}: OSTableListViewProps) {
  const [selectedStageId, setSelectedStageId] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState('');
  
  // Filtros de Período
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');

  // Ordenação
  const [sortField, setSortField] = useState<'numero' | 'data' | 'valor'>('numero');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('desc');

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

  // Contagem de OSs por etapa
  const countsByStage = useMemo(() => {
    const counts: Record<string, number> = { all: ordensServico.length };
    stages.forEach(st => {
      counts[st.id] = 0;
    });
    ordensServico.forEach(os => {
      if (counts[os.statusId] !== undefined) {
        counts[os.statusId]++;
      }
    });
    return counts;
  }, [ordensServico, stages]);

  // Lista filtrada e ordenada
  const filteredOSList = useMemo(() => {
    return ordensServico.filter(os => {
      // 1. Filtro por Aba de Etapa
      if (selectedStageId !== 'all' && os.statusId !== selectedStageId) {
        return false;
      }

      // 2. Filtro de Busca
      if (searchQuery.trim()) {
        const query = searchQuery.toLowerCase().trim();
        const cliente = clienteMap.get(os.clienteId);
        const carro = carroMap.get(os.carroId);

        const matchNumero = String(os.numero).includes(query);
        const matchCliente = cliente?.nome.toLowerCase().includes(query) || false;
        const matchTelefone = cliente?.telefone.includes(query) || false;
        const matchVeiculo = carro ? `${carro.marca} ${carro.modelo} ${carro.placa}`.toLowerCase().includes(query) : false;

        if (!matchNumero && !matchCliente && !matchTelefone && !matchVeiculo) {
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
        valA = a.numero;
        valB = b.numero;
      } else if (sortField === 'data') {
        valA = new Date(a.dataCriacao).getTime();
        valB = new Date(b.dataCriacao).getTime();
      } else if (sortField === 'valor') {
        valA = a.itens.reduce((sum, i) => sum + (i.quantidade * i.valorUnitario), 0);
        valB = b.itens.reduce((sum, i) => sum + (i.quantidade * i.valorUnitario), 0);
      }

      return sortOrder === 'asc' ? valA - valB : valB - valA;
    });
  }, [ordensServico, selectedStageId, searchQuery, showPeriodFilter, startDate, endDate, sortField, sortOrder, clienteMap, carroMap]);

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

  return (
    <div className="space-y-4 animate-in fade-in duration-300">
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

      {/* TABS DE ETAPAS (PILL BUTTONS) COM CONTAGEM */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-2 scrollbar-thin">
        {/* Aba Todas */}
        <button
          onClick={() => setSelectedStageId('all')}
          className={`px-3 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap transition-all flex items-center gap-1.5 shrink-0 ${
            selectedStageId === 'all'
              ? 'bg-primary text-white shadow-sm'
              : 'bg-secondary/80 text-muted-foreground hover:text-foreground hover:bg-secondary'
          }`}
        >
          <span>Todas as O.S</span>
          <span className={`px-1.5 py-0.2 text-[10px] rounded-full font-mono ${
            selectedStageId === 'all' ? 'bg-white/20 text-white' : 'bg-background text-foreground'
          }`}>
            {countsByStage['all']}
          </span>
        </button>

        {/* Abas individuais das Etapas */}
        {stages.map(stage => {
          const count = countsByStage[stage.id] || 0;
          const isSelected = selectedStageId === stage.id;

          return (
            <button
              key={stage.id}
              onClick={() => setSelectedStageId(stage.id)}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap transition-all flex items-center gap-1.5 shrink-0 ${
                isSelected
                  ? 'bg-primary text-white shadow-sm'
                  : 'bg-secondary/80 text-muted-foreground hover:text-foreground hover:bg-secondary'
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

      {/* CAMPO DE BUSCA E CONTROLE DE QUANTIDADE */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 bg-card border border-border p-3 rounded-2xl">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-muted-foreground absolute left-3 top-2.5" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Buscar por O.S, cliente, modelo do veículo, placa ou telefone..."
            className="w-full pl-9 pr-4 py-1.5 bg-secondary/50 border border-border/80 rounded-xl text-xs text-foreground placeholder:text-muted-foreground outline-none focus:border-primary transition-all"
          />
        </div>

        <div className="flex items-center gap-2 self-end sm:self-auto">
          <span className="text-[11px] font-bold text-muted-foreground">
            Exibindo <strong className="text-foreground">{filteredOSList.length}</strong> de {ordensServico.length} O.S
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
                <th className="p-3.5">Veículo/Placa</th>
                <th className="p-3.5">Contato</th>
                <th 
                  className="p-3.5 cursor-pointer hover:text-foreground transition-colors"
                  onClick={() => {
                    if (sortField === 'valor') setSortOrder(prev => prev === 'asc' ? 'desc' : 'asc');
                    else { setSortField('valor'); setSortOrder('desc'); }
                  }}
                >
                  <div className="flex items-center gap-1">
                    <span>Valor Final</span>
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
                    <span>Data de Abertura</span>
                    <ArrowUpDown className="w-3 h-3" />
                  </div>
                </th>
                <th className="p-3.5">Situação</th>
                <th className="p-3.5 text-center">Ações</th>
                <th className="p-3.5 text-right">Tempo</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/60 text-xs">
              {filteredOSList.length === 0 ? (
                <tr>
                  <td colSpan={9} className="p-8 text-center text-muted-foreground">
                    Nenhuma Ordem de Serviço encontrada com os filtros selecionados.
                  </td>
                </tr>
              ) : (
                filteredOSList.map((os) => {
                  const cliente = clienteMap.get(os.clienteId);
                  const carro = carroMap.get(os.carroId);

                  const valorTotal = os.itens.reduce((acc, item) => acc + (item.quantidade * item.valorUnitario), 0);

                  const formattedDate = os.dataCriacao ? (() => {
                    try {
                      return format(parseISO(os.dataCriacao), 'dd/MM/yyyy HH:mm:ss');
                    } catch {
                      return os.dataCriacao;
                    }
                  })() : '-';

                  const currentStage = stages.find(s => s.id === os.statusId) || {
                    id: os.statusId,
                    label: os.statusId,
                    color: 'bg-muted'
                  };

                  return (
                    <tr 
                      key={os.id} 
                      className="hover:bg-secondary/30 transition-colors group cursor-pointer"
                      onClick={() => onOpenOS(os.id)}
                    >
                      {/* Número O.S */}
                      <td className="p-3.5 font-mono font-bold text-foreground">
                        {String(os.numero).padStart(4, '0')}
                      </td>

                      {/* Cliente */}
                      <td className="p-3.5 font-bold text-foreground uppercase tracking-tight">
                        {cliente?.nome || 'Cliente não identificado'}
                      </td>

                      {/* Veículo / Placa */}
                      <td className="p-3.5">
                        <div className="flex flex-col">
                          <span className="font-bold text-foreground uppercase">
                            {carro ? `${carro.marca} ${carro.modelo}` : 'Veículo não informado'}
                          </span>
                          <span className="font-mono text-[10px] text-muted-foreground uppercase font-bold">
                            {carro?.placa || '-'}
                          </span>
                        </div>
                      </td>

                      {/* Contato */}
                      <td className="p-3.5 font-mono text-muted-foreground">
                        {cliente?.telefone || '-'}
                      </td>

                      {/* Valor Final */}
                      <td className="p-3.5 font-mono font-bold text-foreground">
                        R$ {valorTotal.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                      </td>

                      {/* Data de Abertura */}
                      <td className="p-3.5 font-mono text-muted-foreground text-[11px]">
                        {formattedDate}
                      </td>

                      {/* Situação (Dropdown para alterar etapa direto) */}
                      <td className="p-3.5" onClick={(e) => e.stopPropagation()}>
                        <div className="relative inline-block">
                          <select
                            value={os.statusId}
                            onChange={(e) => onUpdateStatus(os.id, e.target.value)}
                            className="bg-secondary text-foreground text-[11px] font-bold px-2.5 py-1 rounded-lg border border-border outline-none cursor-pointer hover:border-primary transition-all appearance-none pr-6"
                          >
                            {stages.map(st => (
                              <option key={st.id} value={st.id} className="bg-card text-foreground">
                                {st.label}
                              </option>
                            ))}
                          </select>
                          <ChevronDown className="w-3 h-3 text-muted-foreground absolute right-2 top-2 pointer-events-none" />
                        </div>
                      </td>

                      {/* Ações */}
                      <td className="p-3.5" onClick={(e) => e.stopPropagation()}>
                        <div className="flex items-center justify-center gap-1">
                          {/* Excluir */}
                          <button
                            onClick={() => {
                              if (confirm(`Tem certeza que deseja excluir a OS #${os.numero}?`)) {
                                onDeleteOS(os.id);
                                toast.success(`OS #${os.numero} excluída com sucesso!`);
                              }
                            }}
                            className="p-1.5 hover:bg-rose-500/10 text-muted-foreground hover:text-rose-500 rounded-lg transition-all"
                            title="Excluir O.S"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>

                          {/* Editar / Abrir */}
                          <button
                            onClick={() => onOpenOS(os.id)}
                            className="p-1.5 hover:bg-primary/10 text-muted-foreground hover:text-primary rounded-lg transition-all"
                            title="Editar O.S"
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
