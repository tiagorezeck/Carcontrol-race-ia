"use client";

import { useState, useMemo } from 'react';
import { useApp } from '@/contexts/AppContext';
import { 
  TrendingUp, Users, Clock, Car, CheckCircle2, 
  AlertCircle, Play, ChevronRight, Search, Filter,
  Calendar, ListChecks, ArrowLeftRight, UserCheck,
  RotateCcw, History
} from 'lucide-react';
import { toast } from 'sonner';
import { format, parseISO, isAfter, isBefore, addMinutes, isValid } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { PeriodFilter, getDateRange, type PeriodoPreset } from '@/components/financeiro/PeriodFilter';

export default function PerformancePage() {
  const { data, setData } = useApp();
  const [selectedMecanicoId, setSelectedMecanicoId] = useState<string>('todos');

  const [periodo, setPeriodo] = useState<PeriodoPreset>('hoje');
  const [customInicio, setCustomInicio] = useState('');
  const [customFim, setCustomFim] = useState('');
  
  const { inicio, fim } = useMemo(() => 
    getDateRange(periodo, customInicio, customFim), 
    [periodo, customInicio, customFim]
  );

interface Subtask {
  id: string;
  label: string;
  completed: boolean;
  completedAt?: string;
}

interface TarefaPerformanceItem {
  id: string;
  osId: string;
  numeroOS: number;
  placa: string;
  modelo: string;
  clienteNome: string;
  servicoNome: string;
  responsavelNome: string;
  mecanicoId?: string;
  tempoPrevistoMin: number;
  tempoGastoMin: number;
  status: 'pendente' | 'em_andamento' | 'concluido' | 'pausado';
  startTime?: string;
  endTime?: string;
  tasks: Subtask[];
}

  const mecanicos = useMemo(() => 
    data.usuarios.filter(u => u.perfil === 'mecanico' && u.ativo), 
  [data.usuarios]);

  const tarefasPerformance = useMemo(() => {
    const lista: TarefaPerformanceItem[] = [];
    data.ordensServico.forEach(os => {
      if (selectedMecanicoId !== 'todos' && os.mecanicoId !== selectedMecanicoId) return;

      const dataCriacao = os.dataCriacao.split('T')[0];
      const dataPrevista = os.dataPrevistaInicio?.split('T')[0];
      const isInRange = (dataCriacao >= inicio && dataCriacao <= fim) || 
                        (dataPrevista && dataPrevista >= inicio && dataPrevista <= fim);

      if (!isInRange) return;
      
      const carro = data.carros.find(c => c.id === os.carroId);
      const cliente = data.clientes.find(c => c.id === os.clienteId);
      const responsavel = data.usuarios.find(u => u.id === os.mecanicoId);

      os.itens.forEach(item => {
        if (item.tipo === 'peca') return;

        let status: 'planejado' | 'execucao' | 'atrasado' | 'concluido' = 'planejado';
        if (item.endTime) status = 'concluido';
        else if (item.startTime) status = 'execucao';
        
        if (status !== 'concluido' && os.dataPrevistaFim && isAfter(new Date(), parseISO(os.dataPrevistaFim))) {
          status = 'atrasado';
        }

        lista.push({
          id: item.id,
          osId: os.id,
          osNumero: os.numero,
          mecanicoId: os.mecanicoId,
          mecanicoNome: responsavel?.nome || 'Não atribuído',
          descricao: item.descricao,
          placa: carro?.placa || '---',
          cliente: cliente?.nome || 'Consumidor',
          startTime: item.startTime,
          endTime: item.endTime,
          plannedStartTime: os.dataPrevistaInicio,
          tasks: item.tasks || [],
          status,
          cor: status === 'execucao' ? 'bg-status-success' : 
               status === 'atrasado' ? 'bg-status-danger' : 
               status === 'concluido' ? 'bg-status-info' : 'bg-slate-400'
        });
      });
    });
    return lista;
  }, [data.ordensServico, data.carros, data.clientes, data.usuarios, selectedMecanicoId, inicio, fim]);

  const groupedTasks = useMemo(() => {
    const groups: Record<string, typeof tarefasPerformance> = {};
    
    tarefasPerformance.forEach(t => {
      const timeToUse = t.startTime || t.plannedStartTime;
      const hora = timeToUse ? format(parseISO(timeToUse), 'HH:mm') : 'Sem Hora';
      
      if (!groups[hora]) groups[hora] = [];
      groups[hora].push(t);
    });

    return Object.entries(groups).sort((a, b) => a[0].localeCompare(b[0]));
  }, [tarefasPerformance]);

  const toggleSubtask = (osId: string, itemId: string, taskId: string) => {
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
          })
        };
      })
    }));
  };

  const startTask = (osId: string, itemId: string) => {
    setData(prev => ({
      ...prev,
      ordensServico: prev.ordensServico.map(os => {
        if (os.id !== osId) return os;
        return {
          ...os,
          itens: os.itens.map(item => item.id === itemId ? { ...item, startTime: new Date().toISOString() } : item)
        };
      })
    }));
    toast.success("Tarefa iniciada!");
  };

  const endTask = (osId: string, itemId: string) => {
    const currentTask = tarefasPerformance.find(t => t.id === itemId);
    
    if (currentTask && currentTask.tasks.length > 0) {
      const pending = currentTask.tasks.filter((st: Subtask) => !st.completed);
      if (pending.length > 0) {
        toast.error(`Não é possível concluir: Existem ${pending.length} subtarefas pendentes!`, {
          description: "Marque todos os passos do serviço antes de finalizar."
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
    toast.info("Tarefa finalizada com sucesso!");
  };

  const undoTask = (osId: string, itemId: string) => {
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
    toast.warning("Serviço retornado para execução (revisão).");
  };

  return (
    <div className="max-w-7xl mx-auto space-y-8 pb-20">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
        <div className="flex items-center gap-4">
          <div className="p-3 bg-primary/10 rounded-2xl glow-orange">
            <TrendingUp className="w-7 h-7 text-primary" />
          </div>
          <div>
            <h1 className="text-2xl font-black text-foreground tracking-tight">Performance Técnica</h1>
            <p className="text-sm text-muted-foreground">Monitoramento de produtividade e tempo real</p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3">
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
              className="pl-10 pr-8 py-2.5 bg-card border border-border rounded-xl text-xs font-bold outline-none appearance-none cursor-pointer hover:border-primary/50 transition-all"
            >
              <option value="todos">Todos os Mecânicos</option>
              {mecanicos.map(m => <option key={m.id} value={m.id}>{m.nome}</option>)}
            </select>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        <div className="lg:col-span-8 space-y-4">
          <div className="bg-card border border-border rounded-[2.5rem] overflow-hidden shadow-sm">
            <div className="p-6 border-b border-border bg-secondary/20 flex items-center justify-between">
               <h2 className="text-sm font-black text-foreground uppercase tracking-widest">Cronograma Diário</h2>
               <div className="flex gap-4">
                  <div className="flex items-center gap-1.5"><div className="w-2 h-2 rounded-full bg-slate-400" /><span className="text-[9px] font-bold uppercase">Planejado</span></div>
                  <div className="flex items-center gap-1.5"><div className="w-2 h-2 rounded-full bg-status-success" /><span className="text-[9px] font-bold uppercase">Execução</span></div>
                  <div className="flex items-center gap-1.5"><div className="w-2 h-2 rounded-full bg-status-danger" /><span className="text-[9px] font-bold uppercase">Atrasado</span></div>
               </div>
            </div>
            
            <div className="divide-y divide-border">
              {groupedTasks.map(([hora, tasks]) => (
                <div key={hora} className="flex hover:bg-secondary/5 transition-colors">
                  <div className="w-20 p-6 border-r border-border bg-secondary/5 flex flex-col items-center justify-center shrink-0">
                    <span className="text-xs font-black font-mono text-foreground">{hora}</span>
                  </div>
                  <div className="flex-1 p-3 flex flex-col gap-3">
                    {tasks.map(t => (
                      <div key={t.id} className={`w-full flex items-center justify-between p-4 rounded-xl border-l-4 shadow-sm animate-in fade-in slide-in-from-left-2 duration-300 ${t.cor.replace('bg-', 'border-')} bg-card border border-border`}>
                         <div className="flex items-center gap-4">
                            <div className={`p-2.5 rounded-lg ${t.cor} text-white`}>
                               <Car className="w-4 h-4" />
                            </div>
                            <div>
                               <p className="text-xs font-black text-foreground leading-none">{t.descricao}</p>
                               <p className="text-[10px] text-muted-foreground mt-1 uppercase font-bold">
                                 OS #{t.osNumero} • {t.cliente} 
                               </p>
                               <div className="flex items-center gap-1 mt-1 text-[9px] font-black text-primary uppercase">
                                 <UserCheck className="w-3 h-3" /> {t.mecanicoNome}
                               </div>
                            </div>
                         </div>
                         <div className="flex items-center gap-6">
                            <div className="text-center px-4 border-l border-border hidden sm:block">
                               <p className="text-[9px] font-black text-muted-foreground uppercase">Placa</p>
                               <p className="text-xs font-black font-mono text-foreground">{t.placa}</p>
                            </div>
                            <div className={`status-badge px-3 py-1 rounded-full text-[8px] font-black text-white uppercase ${t.cor}`}>
                               {t.status}
                            </div>
                         </div>
                      </div>
                    ))}
                  </div>
                </div>
              ))}

              {groupedTasks.length === 0 && (
                <div className="py-20 text-center opacity-30">
                  <Clock className="w-12 h-12 mx-auto mb-4" />
                  <p className="text-sm font-black uppercase tracking-widest">Nenhuma atividade no período</p>
                </div>
              )}
            </div>
          </div>
        </div>

        <div className="lg:col-span-4 space-y-6">
          <div className="bg-card border border-border rounded-[2.5rem] p-8 shadow-sm h-fit">
            <div className="flex items-center gap-3 mb-8">
               <ListChecks className="w-5 h-5 text-primary" />
               <h2 className="text-sm font-black text-foreground uppercase tracking-widest">Painel de Operações</h2>
            </div>

            <div className="space-y-6">
              {/* SEÇÃO ATIVOS */}
              <div className="space-y-4">
                <p className="text-[10px] font-black text-primary uppercase tracking-[0.2em] ml-2">Tarefas Ativas</p>
                {tarefasPerformance.filter(t => t.status !== 'concluido').map(t => (
                  <div key={t.id} className="p-5 bg-secondary/30 border border-border rounded-3xl space-y-4 animate-in zoom-in-95 duration-300">
                    <div className="flex items-start justify-between">
                       <div className="flex-1 min-w-0">
                          <h3 className="text-sm font-black text-foreground truncate">{t.descricao}</h3>
                          <p className="text-[10px] text-muted-foreground font-bold uppercase tracking-tighter">OS #{t.osNumero} • {t.mecanicoNome}</p>
                       </div>
                       {!t.startTime ? (
                          <button onClick={() => startTask(t.osId, t.id)} className="p-2.5 bg-status-success text-white rounded-xl shadow-lg hover:scale-105 active:scale-95 transition-all">
                             <Play className="w-4 h-4" />
                          </button>
                       ) : (
                          <div className="flex gap-2">
                             <button onClick={() => endTask(t.osId, t.id)} className="px-3 py-1.5 bg-status-info text-white rounded-lg text-[9px] font-black uppercase shadow-md">CONCLUIR</button>
                          </div>
                       )}
                    </div>

                    {t.startTime && (
                      <div className="space-y-3 pt-4 border-t border-border/50">
                         <p className="text-[9px] font-black text-muted-foreground uppercase tracking-widest">Subtarefas do Serviço</p>
                         <div className="space-y-2">
                            {t.tasks.map((st: Subtask) => (
                              <label key={st.id} className={`flex items-center justify-between p-2 rounded-xl transition-all cursor-pointer border ${st.completed ? 'bg-status-success/5 border-status-success/20 opacity-60' : 'bg-card border-border hover:border-primary/30'}`}>
                                 <div className="flex items-center gap-3">
                                    <input 
                                      type="checkbox" 
                                      checked={st.completed}
                                      onChange={() => toggleSubtask(t.osId, t.id, st.id)}
                                      className="w-4 h-4 rounded border-border accent-status-success"
                                    />
                                    <span className={`text-[11px] font-bold ${st.completed ? 'line-through text-muted-foreground' : 'text-foreground'}`}>{st.label}</span>
                                 </div>
                                 {st.completedAt && (
                                   <span className="text-[8px] font-mono font-bold text-status-success">{format(parseISO(st.completedAt), 'HH:mm')}</span>
                                 )}
                              </label>
                            ))}
                            {t.tasks.length === 0 && (
                              <p className="text-[10px] text-muted-foreground italic text-center py-2">Sem subtarefas definidas.</p>
                            )}
                         </div>
                      </div>
                    )}

                    <div className="flex justify-between items-center text-[9px] font-black uppercase text-muted-foreground pt-2">
                       <span className="flex items-center gap-1"><Clock className="w-3 h-3" /> Início: {t.startTime ? format(parseISO(t.startTime), 'HH:mm') : '---'}</span>
                       <span className="text-primary">{t.tasks.filter((st: Subtask) => st.completed).length}/{t.tasks.length} concluídas</span>
                    </div>
                  </div>
                ))}
              </div>

              {/* SEÇÃO CONCLUÍDOS / REVISÃO */}
              <div className="space-y-4 pt-6">
                <div className="flex items-center gap-2 ml-2">
                  <History className="w-3.5 h-3.5 text-muted-foreground" />
                  <p className="text-[10px] font-black text-muted-foreground uppercase tracking-[0.2em]">Serviços Concluídos (Revisão)</p>
                </div>
                {tarefasPerformance.filter(t => t.status === 'concluido').map(t => (
                  <div key={t.id} className="p-4 bg-status-success/[0.03] border border-status-success/20 rounded-2xl flex items-center justify-between group">
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-foreground truncate">{t.descricao}</p>
                      <p className="text-[9px] text-muted-foreground uppercase font-black">OS #{t.osNumero} • {t.mecanicoNome}</p>
                    </div>
                    <button 
                      onClick={() => undoTask(t.osId, t.id)}
                      className="p-2 bg-secondary text-muted-foreground hover:text-status-warning hover:bg-status-warning/10 rounded-xl transition-all"
                      title="Retornar para Execução (Revisar)"
                    >
                      <RotateCcw className="w-4 h-4" />
                    </button>
                  </div>
                ))}
                {tarefasPerformance.filter(t => t.status === 'concluido').length === 0 && (
                  <p className="text-[10px] text-muted-foreground italic text-center opacity-60">Nenhum serviço finalizado hoje.</p>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}