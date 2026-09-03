"use client";

import { useState, useMemo, useEffect } from 'react';
import { useApp } from '@/contexts/AppContext';
import { useNavigate } from 'react-router-dom';
import { 
  TrendingUp, Users, Clock, Car, CheckCircle2, 
  AlertCircle, Play, ChevronRight, Search, Filter,
  Calendar, ListChecks, ArrowLeftRight, UserCheck,
  RotateCcw, History, Sparkles, Plus, CheckSquare,
  Square, ShieldCheck, Timer, ArrowUpRight, Wrench,
  ExternalLink, Layers, Eye, CheckCheck, Trash2
} from 'lucide-react';
import { toast } from 'sonner';
import { format, parseISO, isAfter, isBefore, addMinutes, isValid, differenceInMinutes } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { PeriodFilter, getDateRange, type PeriodoPreset } from '@/components/financeiro/PeriodFilter';
import { ServiceTaskOverlay } from '@/components/kanban/ServiceTaskOverlay';
import { cometAudio } from '@/utils/cometAudio';
import type { OrdemServico, ItemOS, OSTask } from '@/types/mecanicaflow';

export interface SubtaskItem {
  id: string;
  label: string;
  completed: boolean;
  completedAt?: string;
  mecanicoId?: string;
  tempoEstimadoMinutos?: number;
}

export interface TarefaOperacional {
  id: string;
  itemId: string;
  osId: string;
  osNumero: number;
  placa: string;
  veiculoNome: string;
  clienteNome: string;
  servicoNome: string;
  mecanicoId?: string;
  mecanicoNome: string;
  tempoPlanejadoMin: number;
  tempoRealMin: number;
  status: 'planejado' | 'execucao' | 'atrasado' | 'concluido';
  startTime?: string;
  endTime?: string;
  plannedStartTime?: string;
  plannedEndTime?: string;
  tasks: SubtaskItem[];
  corStatus: string;
  osRef: OrdemServico;
}

export default function PerformancePage() {
  const { data, setData } = useApp();
  const navigate = useNavigate();

  // Estados de Filtros e Visualização
  const [selectedMecanicoId, setSelectedMecanicoId] = useState<string>('todos');
  const [viewMode, setViewMode] = useState<'operacoes' | 'subtasks' | 'cronograma' | 'mecanicos'>('operacoes');
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState<'todos' | 'execucao' | 'planejado' | 'atrasado' | 'concluido'>('todos');
  const [subtaskFilter, setSubtaskFilter] = useState<'todas' | 'pendentes' | 'concluidas'>('todas');

  // Período
  const [periodo, setPeriodo] = useState<PeriodoPreset>('hoje');
  const [customInicio, setCustomInicio] = useState('');
  const [customFim, setCustomFim] = useState('');
  
  const { inicio, fim } = useMemo(() => 
    getDateRange(periodo, customInicio, customFim), 
    [periodo, customInicio, customFim]
  );

  // Estado para Modal do Roteiro de Execução de OS
  const [selectedOSForRoteiro, setSelectedOSForRoteiro] = useState<OrdemServico | null>(null);

  // Estado para Adicionar Novo Passo Inline
  const [newStepInputs, setNewStepInputs] = useState<Record<string, string>>({});

  // Mecânicos disponíveis
  const mecanicos = useMemo(() => 
    data.usuarios.filter(u => (u.perfil === 'mecanico' || u.cargo?.toLowerCase().includes('mecanic')) && u.ativo !== false), 
  [data.usuarios]);

  // Lista Consolidada de Tarefas Operacionais e Serviços
  const tarefasOperacionais = useMemo(() => {
    const lista: TarefaOperacional[] = [];
    const now = new Date();

    data.ordensServico.forEach(os => {
      // Filtro por mecânico da OS ou dos itens
      if (selectedMecanicoId !== 'todos' && os.mecanicoId !== selectedMecanicoId) {
        const hasItemWithMecanico = os.itens.some(i => i.mecanicoId === selectedMecanicoId);
        if (!hasItemWithMecanico) return;
      }

      const dataCriacao = os.dataCriacao?.split('T')[0] || '';
      const dataPrevista = os.dataPrevistaInicio?.split('T')[0] || '';
      const isInRange = (dataCriacao >= inicio && dataCriacao <= fim) || 
                        (dataPrevista && dataPrevista >= inicio && dataPrevista <= fim) ||
                        os.statusId === 'execucao' || os.statusId === 'diagnostico';

      if (!isInRange && periodo !== 'todos') return;
      
      const carro = data.carros.find(c => c.id === os.carroId);
      const cliente = data.clientes.find(c => c.id === os.clienteId);
      const responsavelGeral = data.usuarios.find(u => u.id === os.mecanicoId);

      os.itens.forEach(item => {
        if (item.tipo === 'peca' || item.desmarcado) return;

        // Mecânico específico do item ou da OS
        const itemMecanico = item.mecanicoId 
          ? data.usuarios.find(u => u.id === item.mecanicoId) 
          : responsavelGeral;

        // Cálculo de Tempo Planejado (em minutos)
        let tempoPlanejado = item.tempoEstimadoMinutos || 0;
        if (!tempoPlanejado) {
          const matchedServico = data.servicos?.find(s => s.id === item.produtoId || s.nome.toLowerCase() === item.descricao.toLowerCase());
          if (matchedServico?.tempoEstimado) {
            tempoPlanejado = matchedServico.tempoEstimado;
          } else if (os.dataPrevistaInicio && os.dataPrevistaFim) {
            const diffMin = differenceInMinutes(parseISO(os.dataPrevistaFim), parseISO(os.dataPrevistaInicio));
            const servicosCount = os.itens.filter(i => i.tipo !== 'peca' && !i.desmarcado).length || 1;
            tempoPlanejado = Math.max(15, Math.round(diffMin / servicosCount));
          } else {
            tempoPlanejado = 45; // Padrão
          }
        }

        // Cálculo de Tempo Real (em minutos)
        let tempoReal = 0;
        if (item.startTime) {
          const start = parseISO(item.startTime);
          const end = item.endTime ? parseISO(item.endTime) : now;
          tempoReal = Math.max(0, differenceInMinutes(end, start));
        }

        // Determinação de Status
        let status: 'planejado' | 'execucao' | 'atrasado' | 'concluido' = 'planejado';
        if (item.endTime) {
          status = 'concluido';
        } else if (item.startTime) {
          status = 'execucao';
        } else if (os.statusId === 'execucao') {
          status = 'execucao';
        }

        // Atrasado se passou do tempo previsto ou da data de entrega da OS
        if (status !== 'concluido') {
          if (os.dataPrevistaFim && isAfter(now, parseISO(os.dataPrevistaFim))) {
            status = 'atrasado';
          } else if (item.startTime && tempoReal > tempoPlanejado) {
            status = 'atrasado';
          }
        }

        const corStatus = status === 'execucao' ? 'bg-status-success' : 
                         status === 'atrasado' ? 'bg-status-danger' : 
                         status === 'concluido' ? 'bg-status-info' : 'bg-slate-400';

        lista.push({
          id: `${os.id}-${item.id}`,
          itemId: item.id,
          osId: os.id,
          osNumero: os.numero,
          placa: carro?.placa || '---',
          veiculoNome: carro ? `${carro.modelo} ${carro.marca || ''}`.trim() : 'Veículo',
          clienteNome: cliente?.nome || 'Consumidor',
          servicoNome: item.descricao,
          mecanicoId: item.mecanicoId || os.mecanicoId,
          mecanicoNome: itemMecanico?.nome || 'Não atribuído',
          tempoPlanejadoMin: tempoPlanejado,
          tempoRealMin: tempoReal,
          status,
          startTime: item.startTime,
          endTime: item.endTime,
          plannedStartTime: os.dataPrevistaInicio,
          plannedEndTime: os.dataPrevistaFim,
          tasks: (item.tasks || []) as SubtaskItem[],
          corStatus,
          osRef: os
        });
      });
    });

    return lista;
  }, [data.ordensServico, data.carros, data.clientes, data.usuarios, data.servicos, selectedMecanicoId, inicio, fim, periodo]);

  // Lista Filtrada por Busca e Status
  const filteredTarefas = useMemo(() => {
    return tarefasOperacionais.filter(t => {
      // Filtro de Status
      if (statusFilter !== 'todos' && t.status !== statusFilter) return false;

      // Filtro de Busca
      if (searchTerm.trim()) {
        const query = searchTerm.toLowerCase();
        const matchOS = String(t.osNumero).includes(query);
        const matchPlaca = t.placa.toLowerCase().includes(query);
        const matchVeiculo = t.veiculoNome.toLowerCase().includes(query);
        const matchCliente = t.clienteNome.toLowerCase().includes(query);
        const matchServico = t.servicoNome.toLowerCase().includes(query);
        const matchMecanico = t.mecanicoNome.toLowerCase().includes(query);
        const matchTasks = t.tasks.some(st => st.label.toLowerCase().includes(query));
        return matchOS || matchPlaca || matchVeiculo || matchCliente || matchServico || matchMecanico || matchTasks;
      }

      return true;
    });
  }, [tarefasOperacionais, statusFilter, searchTerm]);

  // Todas as Subtarefas / Passos consolidados (Unificação de Passos de OS)
  const todasSubtarefas = useMemo(() => {
    const list: Array<{
      subtaskId: string;
      label: string;
      completed: boolean;
      completedAt?: string;
      tempoEstimadoMin?: number;
      itemId: string;
      servicoNome: string;
      osId: string;
      osNumero: number;
      placa: string;
      veiculoNome: string;
      clienteNome: string;
      mecanicoNome: string;
      statusOS: string;
    }> = [];

    tarefasOperacionais.forEach(t => {
      t.tasks.forEach(st => {
        list.push({
          subtaskId: st.id,
          label: st.label,
          completed: st.completed,
          completedAt: st.completedAt,
          tempoEstimadoMin: st.tempoEstimadoMinutos,
          itemId: t.itemId,
          servicoNome: t.servicoNome,
          osId: t.osId,
          osNumero: t.osNumero,
          placa: t.placa,
          veiculoNome: t.veiculoNome,
          clienteNome: t.clienteNome,
          mecanicoNome: t.mecanicoNome,
          statusOS: t.status
        });
      });
    });

    return list;
  }, [tarefasOperacionais]);

  // Subtarefas filtradas para a visão de lista
  const filteredSubtarefas = useMemo(() => {
    return todasSubtarefas.filter(st => {
      if (subtaskFilter === 'pendentes' && st.completed) return false;
      if (subtaskFilter === 'concluidas' && !st.completed) return false;
      if (searchTerm.trim()) {
        const query = searchTerm.toLowerCase();
        return st.label.toLowerCase().includes(query) ||
               st.servicoNome.toLowerCase().includes(query) ||
               st.veiculoNome.toLowerCase().includes(query) ||
               st.placa.toLowerCase().includes(query) ||
               String(st.osNumero).includes(query) ||
               st.mecanicoNome.toLowerCase().includes(query);
      }
      return true;
    });
  }, [todasSubtarefas, subtaskFilter, searchTerm]);

  // Agrupamento para o Cronograma Diário (Timeline)
  const cronogramaGrouped = useMemo(() => {
    const groups: Record<string, TarefaOperacional[]> = {};
    
    filteredTarefas.forEach(t => {
      const timeToUse = t.startTime || t.plannedStartTime;
      const hora = timeToUse ? format(parseISO(timeToUse), 'HH:mm') : 'Sem Horário';
      
      if (!groups[hora]) groups[hora] = [];
      groups[hora].push(t);
    });

    return Object.entries(groups).sort((a, b) => a[0].localeCompare(b[0]));
  }, [filteredTarefas]);

  // Métricas Gerais
  const metrics = useMemo(() => {
    const totalServicos = tarefasOperacionais.length;
    const emExecucao = tarefasOperacionais.filter(t => t.status === 'execucao').length;
    const atrasadas = tarefasOperacionais.filter(t => t.status === 'atrasado').length;
    const concluidas = tarefasOperacionais.filter(t => t.status === 'concluido').length;
    
    const tempoPlanejadoTotalMin = tarefasOperacionais.reduce((acc, t) => acc + t.tempoPlanejadoMin, 0);
    const tempoRealTotalMin = tarefasOperacionais.reduce((acc, t) => acc + t.tempoRealMin, 0);

    const totalSteps = todasSubtarefas.length;
    const doneSteps = todasSubtarefas.filter(s => s.completed).length;

    return {
      totalServicos,
      emExecucao,
      atrasadas,
      concluidas,
      tempoPlanejadoTotalMin,
      tempoRealTotalMin,
      totalSteps,
      doneSteps,
      progressoGeralPercent: totalSteps > 0 ? Math.round((doneSteps / totalSteps) * 100) : 0
    };
  }, [tarefasOperacionais, todasSubtarefas]);

  // Formatador de minutos para horas/minutos amigável
  const formatTimeMinutes = (minutes: number) => {
    if (!minutes || minutes <= 0) return '0 min';
    const h = Math.floor(minutes / 60);
    const m = minutes % 60;
    if (h === 0) return `${m}m`;
    if (m === 0) return `${h}h`;
    return `${h}h ${m}m`;
  };

  // Funções de Manipulação de Subtarefas e Passos
  const toggleSubtask = (osId: string, itemId: string, taskId: string) => {
    setData(prev => ({
      ...prev,
      ordensServico: prev.ordensServico.map(os => {
        if (os.id !== osId) return os;
        
        const updatedItens = os.itens.map(item => {
          if (item.id !== itemId) return item;
          return {
            ...item,
            tasks: (item.tasks || []).map(t => {
              if (t.id !== taskId) return t;
              const isNowCompleted = !t.completed;
              return {
                ...t,
                completed: isNowCompleted,
                completedAt: isNowCompleted ? new Date().toISOString() : undefined
              };
            })
          };
        });

        // Recalcula progresso da OS
        const allTasks = updatedItens.filter(i => i.tipo !== 'peca').flatMap(i => i.tasks || []);
        let newProgresso = os.progresso || 0;
        if (allTasks.length > 0) {
          const completedCount = allTasks.filter(t => t.completed).length;
          newProgresso = Math.round((completedCount / allTasks.length) * 100);
        }

        return {
          ...os,
          itens: updatedItens,
          progresso: newProgresso
        };
      })
    }));

    cometAudio.playRadioClick();
  };

  // Adicionar Novo Passo Diretamente
  const handleAddNewStep = (osId: string, itemId: string) => {
    const label = (newStepInputs[itemId] || '').trim();
    if (!label) return;

    const newTask: OSTask = {
      id: crypto.randomUUID(),
      label,
      completed: false
    };

    setData(prev => ({
      ...prev,
      ordensServico: prev.ordensServico.map(os => {
        if (os.id !== osId) return os;
        return {
          ...os,
          itens: os.itens.map(item => {
            if (item.id !== itemId) return item;
            return {
              ...item,
              tasks: [...(item.tasks || []), newTask]
            };
          })
        };
      })
    }));

    setNewStepInputs(prev => ({ ...prev, [itemId]: '' }));
    toast.success('Passo adicionado ao roteiro da OS!');
  };

  // Iniciar Serviço
  const startService = (osId: string, itemId: string) => {
    setData(prev => ({
      ...prev,
      ordensServico: prev.ordensServico.map(os => {
        if (os.id !== osId) return os;
        return {
          ...os,
          statusId: os.statusId === 'diagnostico' || os.statusId === 'aprovado' ? 'execucao' : os.statusId,
          itens: os.itens.map(item => item.id === itemId ? { ...item, startTime: new Date().toISOString() } : item)
        };
      })
    }));
    toast.success("Serviço iniciado no pátio!");
  };

  // Concluir Serviço
  const endService = (osId: string, itemId: string) => {
    const currentTask = tarefasOperacionais.find(t => t.itemId === itemId && t.osId === osId);
    
    if (currentTask && currentTask.tasks.length > 0) {
      const pending = currentTask.tasks.filter(st => !st.completed);
      if (pending.length > 0) {
        toast.error(`Atenção: Existem ${pending.length} passos pendentes neste serviço!`, {
          description: "Marque todos os passos do roteiro antes de finalizar o serviço."
        });
        return;
      }
    }

    setData(prev => ({
      ...prev,
      ordensServico: prev.ordensServico.map(os => {
        if (os.id !== osId) return os;
        return {
          ...os,
          itens: os.itens.map(item => item.id === itemId ? { ...item, endTime: new Date().toISOString() } : item)
        };
      })
    }));
    toast.info("Serviço finalizado com sucesso!");
  };

  // Retornar Serviço para Execução
  const undoService = (osId: string, itemId: string) => {
    setData(prev => ({
      ...prev,
      ordensServico: prev.ordensServico.map(os => {
        if (os.id !== osId) return os;
        return {
          ...os,
          itens: os.itens.map(item => item.id === itemId ? { ...item, endTime: undefined } : item)
        };
      })
    }));
    toast.warning("Serviço retornado para execução.");
  };

  return (
    <div className="max-w-7xl mx-auto space-y-6 pb-20 animate-in fade-in duration-300">
      
      {/* 1. CABEÇALHO DA CENTRAL DE TAREFAS DIÁRIAS & ROTEIRO */}
      <div className="bg-card border-2 border-primary/20 rounded-[2.5rem] p-6 sm:p-8 shadow-sm relative overflow-hidden">
        <div className="absolute top-0 left-0 right-0 h-1.5 bg-gradient-to-r from-primary via-amber-500 to-emerald-500" />

        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="flex items-center gap-4">
            <div className="w-14 h-14 rounded-2xl bg-primary/10 border border-primary/30 flex items-center justify-center text-primary shadow-sm">
              <ListChecks className="w-7 h-7" />
            </div>
            <div>
              <div className="flex items-center gap-3">
                <h1 className="text-2xl font-black text-foreground tracking-tight uppercase">
                  Tarefas Diárias & Roteiro de Execução
                </h1>
                <span className="px-3 py-1 rounded-full bg-primary/10 text-primary border border-primary/30 text-xs font-mono font-black">
                  Oficina & Pátio
                </span>
              </div>
              <p className="text-xs sm:text-sm text-muted-foreground font-medium mt-0.5">
                Central integrada de acompanhamento operacional: serviços, passos de execução e tempos planejados em tempo real.
              </p>
            </div>
          </div>

          {/* Filtros Superiores */}
          <div className="flex flex-wrap items-center gap-2.5">
            <PeriodFilter 
              periodo={periodo} 
              setPeriodo={setPeriodo} 
              dataInicio={inicio} 
              dataFim={fim} 
              setDataInicio={setCustomInicio} 
              setDataFim={setCustomFim} 
            />

            <div className="relative">
              <Users className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
              <select 
                value={selectedMecanicoId}
                onChange={e => setSelectedMecanicoId(e.target.value)}
                className="pl-9 pr-8 py-2 bg-secondary/50 border border-border rounded-xl text-xs font-bold outline-none appearance-none cursor-pointer hover:border-primary/50 transition-all text-foreground"
              >
                <option value="todos">Todos os Mecânicos</option>
                {mecanicos.map(m => <option key={m.id} value={m.id}>{m.nome}</option>)}
              </select>
            </div>
          </div>
        </div>

        {/* 2. CARDS DE MÉTRICAS OPERACIONAIS E TEMPO */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 mt-6 pt-6 border-t border-border/80">
          <div className="bg-secondary/30 border border-border p-3.5 rounded-2xl">
            <p className="text-[10px] font-black uppercase tracking-wider text-muted-foreground">Total Serviços</p>
            <p className="text-lg font-black text-foreground font-mono mt-0.5">{metrics.totalServicos}</p>
          </div>

          <div className="bg-emerald-500/10 border border-emerald-500/20 p-3.5 rounded-2xl">
            <p className="text-[10px] font-black uppercase tracking-wider text-emerald-700 dark:text-emerald-400">Em Execução</p>
            <p className="text-lg font-black text-emerald-600 font-mono mt-0.5">{metrics.emExecucao}</p>
          </div>

          <div className="bg-rose-500/10 border border-rose-500/20 p-3.5 rounded-2xl">
            <p className="text-[10px] font-black uppercase tracking-wider text-rose-700 dark:text-rose-400">Atrasados / Críticos</p>
            <p className="text-lg font-black text-rose-600 font-mono mt-0.5">{metrics.atrasadas}</p>
          </div>

          <div className="bg-blue-500/10 border border-blue-500/20 p-3.5 rounded-2xl">
            <p className="text-[10px] font-black uppercase tracking-wider text-blue-700 dark:text-blue-400">Concluídos</p>
            <p className="text-lg font-black text-blue-600 font-mono mt-0.5">{metrics.concluidas}</p>
          </div>

          <div className="bg-amber-500/10 border border-amber-500/20 p-3.5 rounded-2xl">
            <p className="text-[10px] font-black uppercase tracking-wider text-amber-700 dark:text-amber-400 flex items-center gap-1">
              <Clock className="w-3 h-3" /> Tempo Planejado
            </p>
            <p className="text-lg font-black text-amber-600 font-mono mt-0.5">{formatTimeMinutes(metrics.tempoPlanejadoTotalMin)}</p>
          </div>

          <div className="bg-purple-500/10 border border-purple-500/20 p-3.5 rounded-2xl">
            <p className="text-[10px] font-black uppercase tracking-wider text-purple-700 dark:text-purple-400 flex items-center gap-1">
              <Timer className="w-3 h-3" /> Tempo Executado
            </p>
            <p className="text-lg font-black text-purple-600 font-mono mt-0.5">{formatTimeMinutes(metrics.tempoRealTotalMin)}</p>
          </div>
        </div>
      </div>

      {/* 3. BARRA DE CONTROLE: ABAS DE VISUALIZAÇÃO + BUSCA + FILTROS */}
      <div className="flex flex-col md:flex-row items-stretch md:items-center justify-between gap-4">
        {/* Seletor de Visão */}
        <div className="flex bg-secondary/50 p-1.5 rounded-2xl border border-border gap-1 overflow-x-auto">
          <button
            type="button"
            onClick={() => setViewMode('operacoes')}
            className={`px-4 py-2 rounded-xl text-xs font-black uppercase tracking-wider flex items-center gap-2 transition-all shrink-0 cursor-pointer ${
              viewMode === 'operacoes'
                ? 'bg-card text-primary shadow-sm border border-border'
                : 'text-muted-foreground hover:text-foreground'
            }`}
          >
            <Layers className="w-4 h-4" />
            <span>Painel de Operações ({filteredTarefas.length})</span>
          </button>

          <button
            type="button"
            onClick={() => setViewMode('subtasks')}
            className={`px-4 py-2 rounded-xl text-xs font-black uppercase tracking-wider flex items-center gap-2 transition-all shrink-0 cursor-pointer ${
              viewMode === 'subtasks'
                ? 'bg-card text-primary shadow-sm border border-border'
                : 'text-muted-foreground hover:text-foreground'
            }`}
          >
            <CheckSquare className="w-4 h-4" />
            <span>Passos & Subtarefas ({metrics.totalSteps})</span>
          </button>

          <button
            type="button"
            onClick={() => setViewMode('cronograma')}
            className={`px-4 py-2 rounded-xl text-xs font-black uppercase tracking-wider flex items-center gap-2 transition-all shrink-0 cursor-pointer ${
              viewMode === 'cronograma'
                ? 'bg-card text-primary shadow-sm border border-border'
                : 'text-muted-foreground hover:text-foreground'
            }`}
          >
            <Calendar className="w-4 h-4" />
            <span>Cronograma Diário (Linha do Tempo)</span>
          </button>
        </div>

        {/* Campo de Busca Rápida */}
        <div className="relative w-full md:w-80">
          <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <input
            type="text"
            value={searchTerm}
            onChange={e => setSearchTerm(e.target.value)}
            placeholder="Buscar por OS, placa, veículo, serviço ou passo..."
            className="w-full pl-10 pr-4 py-2 bg-card border border-border rounded-2xl text-xs font-medium focus:ring-2 ring-primary/20 focus:border-primary outline-none text-foreground placeholder:text-muted-foreground transition-all"
          />
        </div>
      </div>

      {/* 4. CONTEÚDO PRINCIPAL DE ACORDO COM A VISÃO ESCOLHIDA */}

      {/* VISÃO 1: PAINEL DE OPERAÇÕES & ROTEIROS ATIVOS */}
      {viewMode === 'operacoes' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Coluna Principal: Lista de Serviços & Roteiro */}
          <div className="lg:col-span-8 space-y-4">
            {/* Filtro Rápido de Status */}
            <div className="flex items-center gap-2 overflow-x-auto pb-1">
              {([
                { id: 'todos', label: 'Todos' },
                { id: 'execucao', label: 'Em Execução' },
                { id: 'planejado', label: 'Planejados' },
                { id: 'atrasado', label: 'Atrasados' },
                { id: 'concluido', label: 'Concluídos' }
              ] as const).map(f => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setStatusFilter(f.id)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                    statusFilter === f.id
                      ? 'bg-primary text-primary-foreground shadow-sm'
                      : 'bg-secondary/40 text-muted-foreground hover:bg-secondary hover:text-foreground'
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>

            {filteredTarefas.length === 0 ? (
              <div className="bg-card border border-border rounded-3xl p-12 text-center space-y-3 shadow-sm">
                <ListChecks className="w-12 h-12 text-muted-foreground/30 mx-auto" />
                <p className="text-base font-bold text-foreground">Nenhuma tarefa ou serviço encontrado</p>
                <p className="text-xs text-muted-foreground">
                  Ajuste os filtros de período, mecânico ou status para visualizar os serviços operacionais.
                </p>
              </div>
            ) : (
              <div className="space-y-4">
                {filteredTarefas.map(tarefa => {
                  const completedCount = tarefa.tasks.filter(t => t.completed).length;
                  const totalSteps = tarefa.tasks.length;
                  const isAllStepsDone = totalSteps > 0 && completedCount === totalSteps;

                  return (
                    <div 
                      key={tarefa.id}
                      className={`bg-card border-2 rounded-3xl p-5 sm:p-6 shadow-sm transition-all hover:shadow-md space-y-4 ${
                        tarefa.status === 'execucao' ? 'border-emerald-500/30 ring-1 ring-emerald-500/20' :
                        tarefa.status === 'atrasado' ? 'border-rose-500/30' :
                        tarefa.status === 'concluido' ? 'border-border/60 opacity-80' : 'border-border'
                      }`}
                    >
                      {/* Topo do Card: Identificação do Veículo + OS + Status */}
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-border/80">
                        <div className="flex items-start gap-3 min-w-0">
                          <div className={`w-10 h-10 rounded-2xl flex items-center justify-center shrink-0 ${
                            tarefa.status === 'execucao' ? 'bg-emerald-500/10 text-emerald-500' :
                            tarefa.status === 'atrasado' ? 'bg-rose-500/10 text-rose-500' :
                            tarefa.status === 'concluido' ? 'bg-blue-500/10 text-blue-500' : 'bg-secondary text-muted-foreground'
                          }`}>
                            <Car className="w-5 h-5" />
                          </div>

                          <div className="min-w-0">
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className="font-mono font-black text-xs px-2 py-0.5 rounded bg-secondary border border-border text-foreground">
                                OS #{String(tarefa.osNumero).padStart(4, '0')}
                              </span>
                              <span className="font-mono font-black text-xs px-2 py-0.5 rounded bg-primary/10 text-primary border border-primary/20">
                                {tarefa.placa}
                              </span>
                              <span className="text-xs font-bold text-foreground truncate max-w-[200px]">
                                {tarefa.veiculoNome}
                              </span>
                            </div>
                            <p className="text-[11px] text-muted-foreground mt-0.5">
                              Cliente: <strong className="text-foreground">{tarefa.clienteNome}</strong> • Responsável: <strong className="text-primary">{tarefa.mecanicoNome}</strong>
                            </p>
                          </div>
                        </div>

                        {/* Badges de Tempo Planejado & Status */}
                        <div className="flex items-center gap-2 shrink-0">
                          {/* Tempo Planejado */}
                          <div className="px-3 py-1 rounded-xl bg-amber-500/10 border border-amber-500/30 text-amber-700 dark:text-amber-400 text-xs font-black flex items-center gap-1.5" title="Tempo Planejado para Execução">
                            <Clock className="w-3.5 h-3.5" />
                            <span>Planejado: {formatTimeMinutes(tarefa.tempoPlanejadoMin)}</span>
                          </div>

                          {/* Tempo Real / Decorrido */}
                          {tarefa.startTime && (
                            <div className="px-3 py-1 rounded-xl bg-purple-500/10 border border-purple-500/30 text-purple-700 dark:text-purple-400 text-xs font-black flex items-center gap-1.5" title="Tempo Real Decorrido">
                              <Timer className="w-3.5 h-3.5" />
                              <span>Real: {formatTimeMinutes(tarefa.tempoRealMin)}</span>
                            </div>
                          )}

                          {/* Status Badge */}
                          <span className={`px-2.5 py-1 rounded-xl text-[10px] font-black uppercase tracking-wider text-white ${
                            tarefa.status === 'execucao' ? 'bg-emerald-600' :
                            tarefa.status === 'atrasado' ? 'bg-rose-600' :
                            tarefa.status === 'concluido' ? 'bg-blue-600' : 'bg-slate-500'
                          }`}>
                            {tarefa.status}
                          </span>
                        </div>
                      </div>

                      {/* Descrição do Serviço Principal */}
                      <div className="flex items-center justify-between gap-4">
                        <div className="flex items-center gap-2">
                          <Wrench className="w-4 h-4 text-primary shrink-0" />
                          <h3 className="text-sm sm:text-base font-black text-foreground uppercase tracking-tight">
                            {tarefa.servicoNome}
                          </h3>
                        </div>

                        {/* Botões de Ação de Início / Conclusão */}
                        <div className="flex items-center gap-2 shrink-0">
                          {!tarefa.startTime ? (
                            <button
                              type="button"
                              onClick={() => startService(tarefa.osId, tarefa.itemId)}
                              className="px-3.5 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-black uppercase tracking-wider shadow-sm flex items-center gap-1.5 transition-all cursor-pointer"
                            >
                              <Play className="w-3.5 h-3.5 fill-current" />
                              <span>Iniciar</span>
                            </button>
                          ) : tarefa.status !== 'concluido' ? (
                            <button
                              type="button"
                              onClick={() => endService(tarefa.osId, tarefa.itemId)}
                              className="px-3.5 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-black uppercase tracking-wider shadow-sm flex items-center gap-1.5 transition-all cursor-pointer"
                            >
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              <span>Concluir</span>
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() => undoService(tarefa.osId, tarefa.itemId)}
                              className="px-3 py-1 bg-secondary hover:bg-secondary/80 text-muted-foreground border border-border rounded-xl text-[11px] font-bold flex items-center gap-1 transition-all cursor-pointer"
                              title="Retornar para Execução"
                            >
                              <RotateCcw className="w-3 h-3" />
                              <span>Reabrir</span>
                            </button>
                          )}
                        </div>
                      </div>

                      {/* 5. PASSOS E SUBTAREFAS DO ROTEIRO (CHECKLIST INTERATIVO) */}
                      <div className="bg-secondary/20 border border-border/80 rounded-2xl p-4 space-y-3">
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-2">
                            <ListChecks className="w-4 h-4 text-primary" />
                            <span className="text-xs font-black uppercase tracking-wider text-foreground">
                              Passos do Roteiro de Execução
                            </span>
                          </div>

                          <span className={`text-[10px] font-mono font-black px-2 py-0.5 rounded-full ${
                            isAllStepsDone
                              ? 'bg-emerald-500 text-white'
                              : 'bg-secondary text-muted-foreground border border-border'
                          }`}>
                            {completedCount}/{totalSteps} passos concluídos
                          </span>
                        </div>

                        {/* Lista de Passos Cadastrados */}
                        {tarefa.tasks.length > 0 ? (
                          <div className="space-y-2">
                            {tarefa.tasks.map(step => (
                              <div
                                key={step.id}
                                onClick={() => toggleSubtask(tarefa.osId, tarefa.itemId, step.id)}
                                className={`flex items-center justify-between gap-3 p-3 rounded-xl border transition-all cursor-pointer group select-none ${
                                  step.completed
                                    ? 'bg-emerald-500/5 border-emerald-500/20 text-muted-foreground'
                                    : 'bg-card border-border hover:border-primary/40 text-foreground'
                                }`}
                              >
                                <div className="flex items-center gap-3 min-w-0 flex-1">
                                  <div className="shrink-0">
                                    {step.completed ? (
                                      <CheckCircle2 className="w-4 h-4 text-emerald-500" />
                                    ) : (
                                      <Square className="w-4 h-4 text-muted-foreground/40 group-hover:text-primary transition-colors" />
                                    )}
                                  </div>
                                  <span className={`text-xs font-semibold truncate ${step.completed ? 'line-through text-muted-foreground' : 'text-foreground'}`}>
                                    {step.label}
                                  </span>
                                </div>

                                {step.completedAt && (
                                  <span className="text-[10px] font-mono text-emerald-600 dark:text-emerald-400 shrink-0">
                                    {format(parseISO(step.completedAt), 'HH:mm')}
                                  </span>
                                )}
                              </div>
                            ))}
                          </div>
                        ) : (
                          <p className="text-[11px] text-muted-foreground italic py-1">
                            Nenhum passo definido ainda para este serviço. Adicione no campo abaixo.
                          </p>
                        )}

                        {/* Input Rápido para Adicionar Passo */}
                        <div className="flex gap-2 pt-1">
                          <input
                            type="text"
                            value={newStepInputs[tarefa.itemId] || ''}
                            onChange={e => setNewStepInputs(prev => ({ ...prev, [tarefa.itemId]: e.target.value }))}
                            onKeyDown={e => e.key === 'Enter' && handleAddNewStep(tarefa.osId, tarefa.itemId)}
                            placeholder="Adicionar novo passo ao roteiro deste serviço..."
                            className="flex-1 px-3 py-1.5 bg-card border border-border rounded-xl text-xs focus:ring-2 ring-primary/20 outline-none text-foreground placeholder:text-muted-foreground"
                          />
                          <button
                            type="button"
                            onClick={() => handleAddNewStep(tarefa.osId, tarefa.itemId)}
                            className="px-3 py-1.5 bg-primary hover:bg-primary/90 text-primary-foreground rounded-xl text-xs font-bold flex items-center gap-1 transition-all cursor-pointer shrink-0"
                          >
                            <Plus className="w-3.5 h-3.5" />
                            <span>Adicionar</span>
                          </button>
                        </div>
                      </div>

                      {/* Rodapé do Card: Ações de Acesso Rápido */}
                      <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-xs">
                        <button
                          type="button"
                          onClick={() => setSelectedOSForRoteiro(tarefa.osRef)}
                          className="text-primary hover:underline font-bold flex items-center gap-1 cursor-pointer"
                        >
                          <ListChecks className="w-3.5 h-3.5" />
                          <span>Abrir Roteiro Completo</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => navigate(`/checkin?os=${tarefa.osId}`)}
                          className="text-muted-foreground hover:text-foreground font-bold flex items-center gap-1 cursor-pointer"
                        >
                          <span>Ver OS #{tarefa.osNumero}</span>
                          <ArrowUpRight className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Coluna Lateral: Resumo por Mecânico & Ações Rápidas */}
          <div className="lg:col-span-4 space-y-6">
            {/* Card de Mecânicos e Carga Diária */}
            <div className="bg-card border border-border rounded-[2.5rem] p-6 shadow-sm space-y-4">
              <div className="flex items-center gap-2.5 pb-2 border-b border-border">
                <Users className="w-5 h-5 text-primary" />
                <h3 className="text-sm font-black uppercase tracking-wider text-foreground">
                  Produtividade dos Mecânicos
                </h3>
              </div>

              <div className="space-y-3">
                {mecanicos.map(mec => {
                  const tarefasDoMecanico = tarefasOperacionais.filter(t => t.mecanicoId === mec.id);
                  const planejadasMin = tarefasDoMecanico.reduce((acc, t) => acc + t.tempoPlanejadoMin, 0);
                  const executadasMin = tarefasDoMecanico.reduce((acc, t) => acc + t.tempoRealMin, 0);
                  const ativas = tarefasDoMecanico.filter(t => t.status === 'execucao').length;

                  return (
                    <div 
                      key={mec.id}
                      onClick={() => setSelectedMecanicoId(selectedMecanicoId === mec.id ? 'todos' : mec.id)}
                      className={`p-3.5 rounded-2xl border transition-all cursor-pointer ${
                        selectedMecanicoId === mec.id 
                          ? 'border-primary bg-primary/10 shadow-sm' 
                          : 'border-border bg-secondary/20 hover:bg-secondary/40'
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2.5">
                          <div className="w-8 h-8 rounded-xl bg-primary/20 text-primary flex items-center justify-center font-bold text-xs">
                            {mec.nome.charAt(0)}
                          </div>
                          <div>
                            <p className="text-xs font-bold text-foreground">{mec.nome}</p>
                            <p className="text-[10px] text-muted-foreground">{tarefasDoMecanico.length} serviços atribuídos</p>
                          </div>
                        </div>

                        {ativas > 0 && (
                          <span className="px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-600 border border-emerald-500/30 text-[10px] font-black animate-pulse">
                            {ativas} em curso
                          </span>
                        )}
                      </div>

                      <div className="grid grid-cols-2 gap-2 mt-3 pt-2.5 border-t border-border/60 text-[11px]">
                        <div>
                          <span className="text-muted-foreground block text-[10px] uppercase font-bold">Planejado:</span>
                          <span className="font-mono font-black text-amber-600">{formatTimeMinutes(planejadasMin)}</span>
                        </div>
                        <div>
                          <span className="text-muted-foreground block text-[10px] uppercase font-bold">Executado:</span>
                          <span className="font-mono font-black text-purple-600">{formatTimeMinutes(executadasMin)}</span>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Dica Operacional */}
            <div className="bg-primary/5 border border-primary/20 rounded-3xl p-5 space-y-2">
              <div className="flex items-center gap-2 text-primary font-black text-xs uppercase tracking-wider">
                <Sparkles className="w-4 h-4" />
                <span>Roteiro Sincronizado</span>
              </div>
              <p className="text-xs text-muted-foreground leading-relaxed">
                Todas as tarefas e passos marcados aqui são atualizados instantaneamente no Kanban, no Checklist de Qualidade, no Race Circuit e na visão do Mecânico.
              </p>
            </div>
          </div>
        </div>
      )}

      {/* VISÃO 2: PASSOS E SUBTAREFAS DE OS (CHECKLIST GERAL UNIFICADO) */}
      {viewMode === 'subtasks' && (
        <div className="bg-card border border-border rounded-[2.5rem] p-6 sm:p-8 shadow-sm space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-border">
            <div>
              <h2 className="text-lg font-black uppercase tracking-tight text-foreground flex items-center gap-2">
                <CheckSquare className="w-5 h-5 text-primary" />
                <span>Passos e Subtarefas de OS em Andamento</span>
              </h2>
              <p className="text-xs text-muted-foreground mt-0.5">
                Lista consolidada de todos os passos operacionais do roteiro das ordens de serviço ativas.
              </p>
            </div>

            {/* Filtro de Status das Subtarefas */}
            <div className="flex items-center gap-1.5 bg-secondary/50 p-1 rounded-xl border border-border shrink-0">
              {([
                { id: 'todas', label: 'Todas' },
                { id: 'pendentes', label: 'Pendentes' },
                { id: 'concluidas', label: 'Concluídas' }
              ] as const).map(f => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setSubtaskFilter(f.id)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                    subtaskFilter === f.id
                      ? 'bg-card text-primary shadow-sm font-black'
                      : 'text-muted-foreground hover:text-foreground'
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>
          </div>

          {filteredSubtarefas.length === 0 ? (
            <div className="py-16 text-center text-muted-foreground space-y-3">
              <CheckCircle2 className="w-12 h-12 text-emerald-500 mx-auto opacity-60" />
              <p className="text-sm font-bold text-foreground">Nenhuma subtarefa encontrada com os filtros atuais</p>
              <p className="text-xs text-muted-foreground">
                Crie novos passos no Roteiro de Execução das Ordens de Serviço para visualizá-las aqui.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
              {filteredSubtarefas.map(sub => (
                <div
                  key={sub.subtaskId}
                  className={`p-4 rounded-2xl border transition-all flex flex-col justify-between gap-3 ${
                    sub.completed
                      ? 'bg-emerald-500/5 border-emerald-500/20 opacity-70'
                      : 'bg-card border-border hover:border-primary/40 hover:shadow-sm'
                  }`}
                >
                  <div className="flex items-start gap-3 min-w-0">
                    <input
                      type="checkbox"
                      checked={sub.completed}
                      onChange={() => toggleSubtask(sub.osId, sub.itemId, sub.subtaskId)}
                      className="w-4 h-4 rounded border-border accent-primary cursor-pointer shrink-0 mt-0.5"
                    />
                    <div className="min-w-0 flex-1">
                      <p className={`text-xs font-bold leading-snug ${sub.completed ? 'line-through text-muted-foreground' : 'text-foreground'}`}>
                        {sub.label}
                      </p>
                      <p className="text-[11px] font-semibold text-primary mt-1">
                        🔧 {sub.servicoNome}
                      </p>
                      <p className="text-[10px] text-muted-foreground font-medium mt-0.5">
                        OS #{String(sub.osNumero).padStart(4, '0')} • {sub.veiculoNome} ({sub.placa}) • {sub.mecanicoNome}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center justify-between pt-2 border-t border-border/50 text-[10px]">
                    {sub.completedAt ? (
                      <span className="text-emerald-600 font-mono font-bold">
                        Feito às {format(parseISO(sub.completedAt), 'HH:mm')}
                      </span>
                    ) : (
                      <span className="text-muted-foreground font-mono">Pendente</span>
                    )}

                    <button
                      type="button"
                      onClick={() => navigate(`/checkin?os=${sub.osId}`)}
                      className="font-black text-primary hover:underline flex items-center gap-1 cursor-pointer"
                    >
                      <span>Ver OS</span>
                      <ArrowUpRight className="w-3 h-3" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* VISÃO 3: CRONOGRAMA DIÁRIO (LINHA DO TEMPO) */}
      {viewMode === 'cronograma' && (
        <div className="bg-card border border-border rounded-[2.5rem] overflow-hidden shadow-sm">
          <div className="p-6 border-b border-border bg-secondary/20 flex items-center justify-between">
            <h2 className="text-sm font-black text-foreground uppercase tracking-widest">
              Linha do Tempo Horária
            </h2>
            <div className="flex gap-4">
              <div className="flex items-center gap-1.5"><div className="w-2 h-2 rounded-full bg-slate-400" /><span className="text-[9px] font-bold uppercase">Planejado</span></div>
              <div className="flex items-center gap-1.5"><div className="w-2 h-2 rounded-full bg-status-success" /><span className="text-[9px] font-bold uppercase">Execução</span></div>
              <div className="flex items-center gap-1.5"><div className="w-2 h-2 rounded-full bg-status-danger" /><span className="text-[9px] font-bold uppercase">Atrasado</span></div>
            </div>
          </div>
          
          <div className="divide-y divide-border">
            {cronogramaGrouped.map(([hora, tasks]) => (
              <div key={hora} className="flex hover:bg-secondary/5 transition-colors">
                <div className="w-24 p-6 border-r border-border bg-secondary/5 flex flex-col items-center justify-center shrink-0">
                  <span className="text-xs font-black font-mono text-foreground">{hora}</span>
                </div>
                <div className="flex-1 p-4 flex flex-col gap-3">
                  {tasks.map(t => (
                    <div key={t.id} className={`w-full flex items-center justify-between p-4 rounded-2xl border-l-4 shadow-sm ${t.corStatus.replace('bg-', 'border-')} bg-card border border-border`}>
                      <div className="flex items-center gap-4">
                        <div className={`p-2.5 rounded-xl ${t.corStatus} text-white`}>
                          <Car className="w-4 h-4" />
                        </div>
                        <div>
                          <p className="text-xs sm:text-sm font-black text-foreground leading-none">{t.servicoNome}</p>
                          <p className="text-[10px] text-muted-foreground mt-1 uppercase font-bold">
                            OS #{t.osNumero} • {t.clienteNome} • {t.veiculoNome}
                          </p>
                          <div className="flex items-center gap-2 mt-1 text-[10px] font-black text-primary uppercase">
                            <span className="flex items-center gap-1"><UserCheck className="w-3 h-3" /> {t.mecanicoNome}</span>
                            <span>• ⏱️ Planejado: {formatTimeMinutes(t.tempoPlanejadoMin)}</span>
                          </div>
                        </div>
                      </div>
                      
                      <div className="flex items-center gap-4">
                        <div className="text-center px-4 border-l border-border hidden sm:block">
                          <p className="text-[9px] font-black text-muted-foreground uppercase">Placa</p>
                          <p className="text-xs font-black font-mono text-foreground">{t.placa}</p>
                        </div>
                        <div className={`px-3 py-1 rounded-full text-[9px] font-black text-white uppercase ${t.corStatus}`}>
                          {t.status}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            ))}

            {cronogramaGrouped.length === 0 && (
              <div className="py-20 text-center opacity-40">
                <Clock className="w-12 h-12 mx-auto mb-3" />
                <p className="text-sm font-black uppercase tracking-widest">Nenhuma atividade agendada para o período</p>
              </div>
            )}
          </div>
        </div>
      )}

      {/* MODAL DO ROTEIRO DE EXECUÇÃO */}
      {selectedOSForRoteiro && (
        <ServiceTaskOverlay
          os={selectedOSForRoteiro}
          onClose={() => setSelectedOSForRoteiro(null)}
        />
      )}

    </div>
  );
}
