"use client";

import { useState } from 'react';
import { 
  X, Plus, CheckCircle2, Circle, ListChecks, Trash2, 
  ChevronRight, Wrench, ArrowRight, ClipboardCheck, 
  Clock, Calendar, Sparkles, UserCheck, Timer
} from 'lucide-react';
import { useApp } from '@/contexts/AppContext';
import { useNavigate } from 'react-router-dom';
import type { OrdemServico, ItemOS, OSTask } from '@/types/mecanicaflow';
import { OSChecklistModal } from '@/components/checklist/OSChecklistModal';
import { cometAudio } from '@/utils/cometAudio';
import { toast } from 'sonner';

interface Props {
  os: OrdemServico;
  onClose: () => void;
}

export function ServiceTaskOverlay({ os: initialOS, onClose }: Props) {
  const { data, setData } = useApp();
  const navigate = useNavigate();
  
  // SEMPRE busca a versão mais recente da OS do contexto global
  const os = data.ordensServico.find(o => o.id === initialOS.id) || initialOS;

  const [showChecklistModal, setShowChecklistModal] = useState(false);
  const [selectedItemId, setSelectedItemId] = useState<string | null>(
    os.itens.find(i => i.tipo !== 'peca' && !i.desmarcado)?.id || null
  );
  const [newTaskLabel, setNewTaskLabel] = useState('');

  const selectedItem = os.itens.find(i => i.id === selectedItemId);
  const services = os.itens.filter(i => i.tipo !== 'peca' && !i.desmarcado);

  const responsavel = data.usuarios.find(u => u.id === (selectedItem?.mecanicoId || os.mecanicoId));

  // Tempo planejado total da OS
  const totalPlannedMin = services.reduce((acc, s) => acc + (s.tempoEstimadoMinutos || 45), 0);

  const updateOS = (updatedItens: ItemOS[]) => {
    const allTasks = updatedItens
      .filter(i => i.tipo !== 'peca' && !i.desmarcado)
      .flatMap(i => i.tasks || []);

    let newProgress = os.progresso || 0;
    if (allTasks.length > 0) {
      const completedCount = allTasks.filter(t => t.completed).length;
      newProgress = Math.round((completedCount / allTasks.length) * 100);
    }

    setData(prev => ({
      ...prev,
      ordensServico: prev.ordensServico.map(o => o.id === os.id ? { 
        ...o, 
        itens: updatedItens,
        progresso: newProgress 
      } : o)
    }));
  };

  const addTask = () => {
    if (!selectedItemId || !newTaskLabel.trim()) return;
    
    const newTask: OSTask = {
      id: crypto.randomUUID(),
      label: newTaskLabel.trim(),
      completed: false,
      mecanicoId: selectedItem?.mecanicoId || os.mecanicoId
    };

    const updatedItens = os.itens.map(item => {
      if (item.id === selectedItemId) {
        return { ...item, tasks: [...(item.tasks || []), newTask] };
      }
      return item;
    });

    updateOS(updatedItens);
    setNewTaskLabel('');
    toast.success('Passo adicionado ao roteiro!');
  };

  const toggleTask = (taskId: string) => {
    const updatedItens = os.itens.map(item => {
      if (item.id === selectedItemId) {
        return {
          ...item,
          tasks: (item.tasks || []).map(t => {
            if (t.id === taskId) {
              const isNowCompleted = !t.completed;
              return { 
                ...t, 
                completed: isNowCompleted,
                completedAt: isNowCompleted ? new Date().toISOString() : undefined 
              };
            }
            return t;
          })
        };
      }
      return item;
    });
    updateOS(updatedItens);
    cometAudio.playRadioClick();
  };

  const removeTask = (taskId: string) => {
    const updatedItens = os.itens.map(item => {
      if (item.id === selectedItemId) {
        return {
          ...item,
          tasks: (item.tasks || []).filter(t => t.id !== taskId)
        };
      }
      return item;
    });
    updateOS(updatedItens);
    toast.info('Passo removido do roteiro.');
  };

  const handleUpdateTempoPlanejado = (minutes: number) => {
    if (!selectedItemId) return;
    const updatedItens = os.itens.map(item => {
      if (item.id === selectedItemId) {
        return { ...item, tempoEstimadoMinutos: minutes };
      }
      return item;
    });
    updateOS(updatedItens);
    toast.success(`Tempo planejado ajustado para ${minutes} min`);
  };

  const handleGenerateDefaultSteps = () => {
    if (!selectedItem) return;
    const desc = selectedItem.descricao.toLowerCase();
    let suggested = [
      'Inspecionar e posicionar o veículo no elevador',
      'Desmontagem dos componentes de fixação',
      'Execução do serviço técnico e substituição de itens',
      'Torqueamento conforme especificações de fábrica',
      'Limpeza técnica da área de trabalho e teste operacional'
    ];

    if (desc.includes('óleo') || desc.includes('oleo') || desc.includes('filtro')) {
      suggested = [
        'Posicionar veículo no elevador e retirar protetor de cárter',
        'Esgotar óleo quente do motor e inspecionar bujão',
        'Substituir filtro de óleo lubrificando a vedação',
        'Abastecer com óleo novo na viscosidade e especificação corretas',
        'Verificar nível na vareta e resetar aviso de revisão no painel'
      ];
    } else if (desc.includes('freio') || desc.includes('pastilha') || desc.includes('disco')) {
      suggested = [
        'Desmontar rodas e pinças de freio dianteiras/traseiras',
        'Medir espessura dos discos com micrômetro / paquímetro',
        'Limpar cavaletes e lubrificar pinos guia com graxa cerâmica',
        'Instalar pastilhas novas aplicando anti-chiado',
        'Realizar sangria do fluido de freio e teste de pedal'
      ];
    } else if (desc.includes('alinhamento') || desc.includes('balanceamento')) {
      suggested = [
        'Checar calibração dos pneus e folgas de suspensão/direção',
        'Fixar garras e alvos do alinhador 3D laser',
        'Ajustar convergência, cambagem e cáster conforme manual',
        'Balancear conjunto roda e pneu no dinamômetro digital',
        'Teste de rodagem e conferência do volante centralizado'
      ];
    }

    const currentLabels = new Set((selectedItem.tasks || []).map(t => t.label));
    const newTasks: OSTask[] = suggested
      .filter(label => !currentLabels.has(label))
      .map(label => ({
        id: crypto.randomUUID(),
        label,
        completed: false,
        mecanicoId: selectedItem.mecanicoId || os.mecanicoId
      }));

    if (newTasks.length === 0) {
      toast.info('Todos os passos sugeridos já estão no roteiro.');
      return;
    }

    const updatedItens = os.itens.map(item => {
      if (item.id === selectedItemId) {
        return { ...item, tasks: [...(item.tasks || []), ...newTasks] };
      }
      return item;
    });

    updateOS(updatedItens);
    toast.success(`${newTasks.length} passos sugeridos inseridos no roteiro!`);
  };

  const irParaOrcamento = () => {
    navigate(`/checkin?os=${os.id}`);
    onClose();
  };

  const irParaTarefasDiarias = () => {
    navigate('/performance');
    onClose();
  };

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-background/80 backdrop-blur-md">
      <div className="bg-card border-2 border-primary/20 rounded-[2.5rem] shadow-2xl w-full max-w-3xl overflow-hidden animate-in zoom-in-95 duration-200 flex flex-col max-h-[90vh]">
        
        {/* Header */}
        <div className="p-6 sm:p-7 border-b border-border bg-secondary/10 flex items-center justify-between shrink-0 gap-4">
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 rounded-2xl bg-primary/10 border border-primary/30 flex items-center justify-center text-primary">
              <ListChecks className="w-6 h-6" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-xl font-black text-foreground uppercase tracking-tight">Roteiro de Execução</h2>
                <span className="px-2.5 py-0.5 rounded-full bg-primary/10 text-primary border border-primary/30 text-[11px] font-mono font-black">
                  OS #{String(os.numero).padStart(4, '0')}
                </span>
              </div>
              <p className="text-xs text-muted-foreground font-medium mt-0.5">
                Roteiro técnico de passos • Tempo Total Planejado: <strong className="text-amber-600 font-mono">{totalPlannedMin} min</strong>
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button 
              type="button"
              onClick={irParaTarefasDiarias}
              className="px-3 py-1.5 bg-secondary text-foreground hover:bg-secondary/80 border border-border rounded-xl font-bold text-xs flex items-center gap-1.5 transition-all cursor-pointer"
              title="Acompanhar nas Tarefas Diárias"
            >
              <Timer className="w-3.5 h-3.5 text-primary" />
              <span className="hidden sm:inline">Tarefas Diárias</span>
            </button>

            <button 
              type="button"
              onClick={() => setShowChecklistModal(true)}
              className="px-3.5 py-1.5 bg-primary/10 text-primary border border-primary/30 rounded-xl font-black text-xs uppercase tracking-wider hover:bg-primary hover:text-white transition-all flex items-center gap-1.5 cursor-pointer"
            >
              <ClipboardCheck className="w-3.5 h-3.5" />
              <span>{os.diagnosticoChecklist ? 'Checklist' : 'Diagnóstico'}</span>
            </button>

            <button 
              type="button"
              onClick={onClose} 
              className="p-2 hover:bg-secondary rounded-xl transition-colors cursor-pointer"
            >
              <X className="w-5 h-5 text-muted-foreground" />
            </button>
          </div>
        </div>

        <div className="flex-1 flex overflow-hidden">
          {/* Menu Lateral de Serviços */}
          <div className="w-1/3 border-r border-border bg-secondary/5 overflow-y-auto p-4 space-y-2">
            <p className="text-[10px] font-black text-muted-foreground uppercase tracking-widest mb-3 ml-2">Serviços da OS</p>
            {services.map(s => {
              const taskCount = s.tasks?.length || 0;
              const doneCount = s.tasks?.filter(t => t.completed).length || 0;
              const isSelected = selectedItemId === s.id;
              const planned = s.tempoEstimadoMinutos || 45;

              return (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => setSelectedItemId(s.id)}
                  className={`w-full text-left p-3 rounded-2xl border-2 transition-all group flex flex-col gap-1 cursor-pointer ${
                    isSelected 
                      ? 'border-primary bg-primary/5 text-primary shadow-sm' 
                      : 'border-transparent hover:bg-secondary text-muted-foreground'
                  }`}
                >
                  <div className="flex items-center justify-between w-full">
                    <span className="text-xs font-black truncate pr-2 text-foreground">{s.descricao}</span>
                    {taskCount > 0 ? (
                      <span className={`text-[10px] font-black px-1.5 py-0.5 rounded-full font-mono ${doneCount === taskCount ? 'bg-emerald-500 text-white' : 'bg-secondary text-muted-foreground border border-border'}`}>
                        {doneCount}/{taskCount}
                      </span>
                    ) : <ChevronRight className="w-3.5 h-3.5 opacity-30" />}
                  </div>

                  <div className="flex items-center gap-2 text-[10px] text-muted-foreground">
                    <span className="flex items-center gap-1 font-mono">
                      <Clock className="w-3 h-3 text-amber-500" />
                      {planned} min
                    </span>
                  </div>
                </button>
              );
            })}

            {services.length === 0 && (
              <div className="text-center py-10 px-2">
                <Wrench className="w-8 h-8 text-muted-foreground/20 mx-auto mb-2" />
                <p className="text-[11px] text-muted-foreground italic mb-4">Nenhum serviço orçado nesta OS.</p>
                <button 
                  type="button"
                  onClick={irParaOrcamento}
                  className="w-full py-2 bg-primary/10 text-primary rounded-xl text-xs font-black uppercase hover:bg-primary hover:text-white transition-all flex items-center justify-center gap-1 cursor-pointer"
                >
                  Adicionar Itens <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            )}
          </div>

          {/* Área de Tarefas e Planejamento */}
          <div className="flex-1 overflow-y-auto p-6 sm:p-8 flex flex-col bg-card space-y-5">
            {selectedItem ? (
              <>
                {/* Header do Serviço Selecionado com Tempo Planejado */}
                <div className="pb-4 border-b border-border space-y-3">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div>
                      <h3 className="text-sm font-black text-foreground uppercase tracking-tight">
                        Serviço: <span className="text-primary">{selectedItem.descricao}</span>
                      </h3>
                      {responsavel && (
                        <p className="text-xs text-muted-foreground mt-0.5 flex items-center gap-1">
                          <UserCheck className="w-3.5 h-3.5 text-primary" />
                          <span>Mecânico: <strong className="text-foreground">{responsavel.nome}</strong></span>
                        </p>
                      )}
                    </div>

                    {/* Presets de Tempo Planejado */}
                    <div className="flex items-center gap-1.5 bg-secondary/40 p-1.5 rounded-xl border border-border">
                      <span className="text-[10px] font-black uppercase text-muted-foreground flex items-center gap-1">
                        <Clock className="w-3 h-3 text-amber-500" /> Planejado:
                      </span>
                      {[30, 45, 60, 90, 120].map(mins => (
                        <button
                          key={mins}
                          type="button"
                          onClick={() => handleUpdateTempoPlanejado(mins)}
                          className={`px-2 py-0.5 rounded-lg text-[10px] font-mono font-bold transition-all cursor-pointer ${
                            (selectedItem.tempoEstimadoMinutos || 45) === mins
                              ? 'bg-primary text-white shadow-sm'
                              : 'text-muted-foreground hover:bg-secondary hover:text-foreground'
                          }`}
                        >
                          {mins}m
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                {/* Input para Adicionar Novo Passo */}
                <div className="flex gap-2">
                  <input 
                    value={newTaskLabel}
                    onChange={e => setNewTaskLabel(e.target.value)}
                    onKeyDown={e => e.key === 'Enter' && addTask()}
                    placeholder="Adicionar passo do serviço (ex: Sangria de freios)..."
                    className="flex-1 px-4 py-2.5 bg-secondary/40 border border-border rounded-xl text-xs font-medium focus:ring-2 ring-primary/20 outline-none text-foreground placeholder:text-muted-foreground"
                  />
                  <button 
                    type="button"
                    onClick={addTask}
                    className="px-4 py-2.5 bg-primary text-primary-foreground rounded-xl shadow-sm hover:opacity-90 font-bold text-xs flex items-center gap-1 transition-all cursor-pointer"
                  >
                    <Plus className="w-4 h-4" />
                    <span>Adicionar</span>
                  </button>
                </div>

                {/* Botão para Gerar Sugestões Inteligentes */}
                {(!selectedItem.tasks || selectedItem.tasks.length === 0) && (
                  <button
                    type="button"
                    onClick={handleGenerateDefaultSteps}
                    className="w-full py-2.5 px-4 bg-primary/5 hover:bg-primary/10 border border-primary/20 rounded-2xl text-xs font-black text-primary flex items-center justify-center gap-2 transition-all cursor-pointer"
                  >
                    <Sparkles className="w-4 h-4 text-amber-500" />
                    <span>Gerar Roteiro Sugerido Automaticamente</span>
                  </button>
                )}

                {/* Lista de Passos */}
                <div className="space-y-2.5">
                  {selectedItem.tasks?.map((task) => (
                    <div 
                      key={task.id}
                      onClick={() => toggleTask(task.id)}
                      className={`flex items-center gap-3.5 p-3.5 rounded-2xl border transition-all cursor-pointer group select-none ${
                        task.completed 
                          ? 'border-emerald-500/20 bg-emerald-500/5 opacity-80' 
                          : 'border-border bg-card hover:border-primary/30 hover:shadow-sm'
                      }`}
                    >
                      <div className="shrink-0">
                        {task.completed ? (
                          <CheckCircle2 className="w-5 h-5 text-emerald-500" />
                        ) : (
                          <Circle className="w-5 h-5 text-muted-foreground/40 group-hover:text-primary transition-colors" />
                        )}
                      </div>
                      <span className={`text-xs font-bold flex-1 ${task.completed ? 'line-through text-muted-foreground' : 'text-foreground'}`}>
                        {task.label}
                      </span>
                      <button 
                        type="button"
                        onClick={(e) => { e.stopPropagation(); removeTask(task.id); }}
                        className="p-1 text-muted-foreground hover:text-rose-500 hover:bg-rose-500/10 rounded-lg transition-all opacity-0 group-hover:opacity-100 cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  ))}

                  {(!selectedItem.tasks || selectedItem.tasks.length === 0) && (
                    <div className="py-10 text-center border-2 border-dashed border-border rounded-3xl opacity-50 space-y-2">
                       <ListChecks className="w-8 h-8 mx-auto text-muted-foreground" />
                       <p className="text-xs font-bold text-foreground">Nenhum passo cadastrado no roteiro</p>
                       <p className="text-[11px] text-muted-foreground">Clique no botão de sugestões acima ou adicione passos manuais.</p>
                    </div>
                  )}
                </div>
              </>
            ) : (
              <div className="h-full flex flex-col items-center justify-center text-center opacity-40 space-y-2">
                <ListChecks className="w-12 h-12 text-muted-foreground" />
                <p className="text-sm font-black uppercase tracking-widest text-foreground">Selecione um serviço ao lado</p>
              </div>
            )}
          </div>
        </div>

        {/* Footer */}
        <div className="p-6 bg-secondary/10 border-t border-border shrink-0 flex items-center justify-between gap-4">
          <button 
            type="button"
            onClick={irParaTarefasDiarias}
            className="px-5 py-2.5 bg-secondary hover:bg-secondary/80 text-foreground border border-border rounded-2xl font-black text-xs uppercase tracking-wider transition-all flex items-center gap-2 cursor-pointer"
          >
            <Timer className="w-4 h-4 text-primary" />
            <span>Ver em Tarefas Diárias</span>
          </button>

          <button 
            type="button"
            onClick={onClose}
            className="flex-1 sm:flex-initial px-8 py-2.5 bg-foreground text-background rounded-2xl font-black text-xs uppercase tracking-widest hover:opacity-90 transition-all cursor-pointer"
          >
            Concluir e Fechar
          </button>
        </div>

        {showChecklistModal && (
          <OSChecklistModal 
            os={os} 
            onClose={() => setShowChecklistModal(false)} 
          />
        )}
      </div>
    </div>
  );
}
