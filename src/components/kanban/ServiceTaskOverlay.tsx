"use client";

import { useState } from 'react';
import { X, Plus, CheckCircle2, Circle, ListChecks, Trash2, ChevronRight, Wrench, ArrowRight, ClipboardCheck } from 'lucide-react';
import { useApp } from '@/contexts/AppContext';
import { useNavigate } from 'react-router-dom';
import type { OrdemServico, ItemOS, OSTask } from '@/types/mecanicaflow';
import { OSChecklistModal } from '@/components/checklist/OSChecklistModal';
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
    os.itens.find(i => i.tipo !== 'peca')?.id || null
  );
  const [newTaskLabel, setNewTaskLabel] = useState('');

  const selectedItem = os.itens.find(i => i.id === selectedItemId);
  const services = os.itens.filter(i => i.tipo !== 'peca');

  const updateOS = (updatedItens: ItemOS[]) => {
    setData(prev => ({
      ...prev,
      ordensServico: prev.ordensServico.map(o => o.id === os.id ? { ...o, itens: updatedItens } : o)
    }));
  };

  const addTask = () => {
    if (!selectedItemId || !newTaskLabel.trim()) return;
    
    const newTask: OSTask = {
      id: crypto.randomUUID(),
      label: newTaskLabel.trim(),
      completed: false
    };

    const updatedItens = os.itens.map(item => {
      if (item.id === selectedItemId) {
        return { ...item, tasks: [...(item.tasks || []), newTask] };
      }
      return item;
    });

    updateOS(updatedItens);
    setNewTaskLabel('');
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
  };

  const irParaOrcamento = () => {
    navigate(`/checkin?os=${os.id}`);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-background/80 backdrop-blur-md">
      <div className="bg-card border-2 border-primary/20 rounded-[2.5rem] shadow-2xl w-full max-w-2xl overflow-hidden animate-in zoom-in-95 duration-200 flex flex-col max-h-[85vh]">
        
        {/* Header */}
        <div className="p-6 sm:p-8 border-b border-border bg-secondary/10 flex items-center justify-between shrink-0 gap-4">
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 rounded-2xl bg-primary/10 flex items-center justify-center text-primary">
              <ListChecks className="w-6 h-6" />
            </div>
            <div>
              <h2 className="text-xl font-black text-foreground uppercase tracking-tight">Roteiro de Execução</h2>
              <p className="text-[10px] text-muted-foreground font-black uppercase tracking-widest">OS #{String(os.numero).padStart(4, '0')} • Check-list de Tarefas</p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button 
              onClick={() => setShowChecklistModal(true)}
              className="px-4 py-2 bg-primary/10 text-primary border border-primary/30 rounded-xl font-black text-xs uppercase tracking-wider hover:bg-primary hover:text-white transition-all flex items-center gap-2"
            >
              <ClipboardCheck className="w-4 h-4" />
              {os.diagnosticoChecklist ? 'Abrir Checklist' : 'Diagnóstico / Checklist'}
            </button>

            <button onClick={onClose} className="p-2 hover:bg-secondary rounded-xl transition-colors">
              <X className="w-6 h-6 text-muted-foreground" />
            </button>
          </div>
        </div>

        <div className="flex-1 flex overflow-hidden">
          {/* Menu Lateral de Serviços */}
          <div className="w-1/3 border-r border-border bg-secondary/5 overflow-y-auto p-4 space-y-2">
            <p className="text-[9px] font-black text-muted-foreground uppercase tracking-widest mb-4 ml-2">Serviços da OS</p>
            {services.map(s => (
              <button
                key={s.id}
                onClick={() => setSelectedItemId(s.id)}
                className={`w-full text-left p-3 rounded-xl border-2 transition-all group flex items-center justify-between ${
                  selectedItemId === s.id 
                    ? 'border-primary bg-primary/5 text-primary' 
                    : 'border-transparent hover:bg-secondary text-muted-foreground'
                }`}
              >
                <span className="text-xs font-bold truncate pr-2">{s.descricao}</span>
                {s.tasks?.length ? (
                   <span className={`text-[9px] font-black px-1.5 py-0.5 rounded-full ${s.tasks.every(t => t.completed) ? 'bg-status-success text-white' : 'bg-secondary text-muted-foreground border border-border'}`}>
                     {s.tasks.filter(t => t.completed).length}/{s.tasks.length}
                   </span>
                ) : <ChevronRight className="w-3 h-3 opacity-30" />}
              </button>
            ))}
            {services.length === 0 && (
              <div className="text-center py-10 px-2">
                <Wrench className="w-8 h-8 text-muted-foreground/20 mx-auto mb-2" />
                <p className="text-[10px] text-muted-foreground italic mb-4">Nenhum serviço orçado nesta OS.</p>
                <button 
                  onClick={irParaOrcamento}
                  className="w-full py-2 bg-primary/10 text-primary rounded-lg text-[9px] font-black uppercase hover:bg-primary hover:text-white transition-all flex items-center justify-center gap-1"
                >
                  Adicionar Itens <ArrowRight className="w-3 h-3" />
                </button>
              </div>
            )}
          </div>

          {/* Área de Tarefas */}
          <div className="flex-1 overflow-y-auto p-8 flex flex-col bg-card">
            {selectedItem ? (
              <>
                <h3 className="text-sm font-black text-foreground uppercase tracking-widest mb-6 pb-2 border-b border-border">
                  Tarefas: <span className="text-primary">{selectedItem.descricao}</span>
                </h3>

                <div className="flex gap-2 mb-6">
                  <input 
                    value={newTaskLabel}
                    onChange={e => setNewTaskLabel(e.target.value)}
                    onKeyDown={e => e.key === 'Enter' && addTask()}
                    placeholder="Adicionar passo do serviço..."
                    className="flex-1 px-4 py-3 bg-secondary border border-border rounded-xl text-sm focus:ring-2 ring-primary/20 outline-none"
                  />
                  <button 
                    onClick={addTask}
                    className="p-3 bg-primary text-white rounded-xl shadow-lg hover:scale-105 transition-all"
                  >
                    <Plus className="w-5 h-5" />
                  </button>
                </div>

                <div className="space-y-3">
                  {selectedItem.tasks?.map((task) => (
                    <div 
                      key={task.id}
                      onClick={() => toggleTask(task.id)}
                      className={`flex items-center gap-4 p-4 rounded-2xl border-2 transition-all cursor-pointer group ${
                        task.completed 
                          ? 'border-status-success/20 bg-status-success/5 opacity-70' 
                          : 'border-border bg-secondary/30 hover:border-primary/20'
                      }`}
                    >
                      <div className="shrink-0">
                        {task.completed ? (
                          <CheckCircle2 className="w-6 h-6 text-status-success" />
                        ) : (
                          <Circle className="w-6 h-6 text-muted-foreground/30" />
                        )}
                      </div>
                      <span className={`text-sm font-bold flex-1 ${task.completed ? 'line-through text-muted-foreground' : 'text-foreground'}`}>
                        {task.label}
                      </span>
                      <button 
                        onClick={(e) => { e.stopPropagation(); removeTask(task.id); }}
                        className="p-1.5 text-muted-foreground hover:text-status-danger hover:bg-status-danger/10 rounded-lg transition-all opacity-0 group-hover:opacity-100"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  ))}

                  {(!selectedItem.tasks || selectedItem.tasks.length === 0) && (
                    <div className="py-12 text-center border-2 border-dashed border-border rounded-3xl opacity-40">
                       <Plus className="w-8 h-8 mx-auto mb-2" />
                       <p className="text-[10px] font-black uppercase tracking-widest">Nenhuma tarefa definida</p>
                    </div>
                  )}
                </div>
              </>
            ) : (
              <div className="h-full flex flex-col items-center justify-center text-center opacity-30">
                <ListChecks className="w-12 h-12 mb-4" />
                <p className="text-sm font-black uppercase tracking-widest">Selecione um serviço ao lado</p>
              </div>
            )}
          </div>
        </div>

        {/* Footer */}
        <div className="p-6 bg-secondary/10 border-t border-border shrink-0 flex items-center justify-between gap-4">
          <button 
            onClick={() => setShowChecklistModal(true)}
            className="px-6 py-3 bg-primary/10 text-primary border border-primary/30 rounded-2xl font-black text-xs uppercase tracking-widest hover:bg-primary hover:text-white transition-all flex items-center gap-2"
          >
            <ClipboardCheck className="w-4 h-4" />
            {os.diagnosticoChecklist ? 'Abrir Diagnóstico / Checklist' : 'Iniciar Diagnóstico / Checklist'}
          </button>

          <button 
            onClick={onClose}
            className="flex-1 py-3 bg-foreground text-background rounded-2xl font-black text-xs uppercase tracking-widest hover:opacity-90 transition-all"
          >
            Fechar e Voltar ao Pátio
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