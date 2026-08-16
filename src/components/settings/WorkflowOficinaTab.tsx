"use client";

import { useApp } from '@/contexts/AppContext';
import { 
  Zap, Plus, Trash2, Palette, Save, CheckCircle2, GripVertical 
} from 'lucide-react';
import { toast } from 'sonner';
import { DragDropContext, Droppable, Draggable, DropResult } from '@hello-pangea/dnd';

const CORES_DISPONIVEIS = [
  { val: 'blue-500', label: 'Azul' },
  { val: 'purple-500', label: 'Roxo' },
  { val: 'indigo-500', label: 'Anil' },
  { val: 'amber-500', label: 'Amarelo' },
  { val: 'orange-500', label: 'Laranja' },
  { val: 'emerald-500', label: 'Esmeralda' },
  { val: 'teal-600', label: 'Ciano' },
  { val: 'rose-500', label: 'Rosa' },
  { val: 'slate-500', label: 'Cinza' },
];

export function WorkflowOficinaTab() {
  const { data, setData } = useApp();

  const stages = [...data.workflowStages].sort((a, b) => a.order - b.order);

  const onDragEnd = (result: DropResult) => {
    if (!result.destination) return;

    const items = Array.from(stages);
    const [reorderedItem] = items.splice(result.source.index, 1);
    items.splice(result.destination.index, 0, reorderedItem);

    // Atualiza o campo 'order' de todos baseado na nova posição
    const updatedStages = items.map((stage, index) => ({
      ...stage,
      order: index
    }));

    setData(prev => ({ ...prev, workflowStages: updatedStages }));
    toast.success("Ordem do fluxo atualizada!");
  };

  const handleAddStage = () => {
    const newStage = {
      id: `wf_${Date.now()}`,
      label: 'Nova Etapa',
      color: 'slate-500',
      order: data.workflowStages.length
    };
    setData(prev => ({ ...prev, workflowStages: [...prev.workflowStages, newStage] }));
    toast.success("Etapa adicionada ao pátio!");
  };

  const handleRemoveStage = (id: string) => {
    if (data.workflowStages.length <= 3) {
      toast.error("A oficina precisa de pelo menos 3 etapas para operar.");
      return;
    }
    
    const hasOS = data.ordensServico.some(os => os.statusId === id);
    if (hasOS) {
      toast.error("Não é possível excluir uma etapa que possui Ordens de Serviço ativas.");
      return;
    }

    setData(prev => ({
      ...prev,
      workflowStages: prev.workflowStages.filter(s => s.id !== id)
    }));
    toast.success("Etapa removida.");
  };

  const handleUpdateStage = (id: string, field: string, value: string | number | boolean) => {
    setData(prev => ({
      ...prev,
      workflowStages: prev.workflowStages.map(s => s.id === id ? { ...s, [field]: value } : s)
    }));
  };

  return (
    <div className="space-y-6 animate-in fade-in duration-500">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="p-2 bg-primary/10 rounded-xl">
            <Zap className="w-5 h-5 text-primary" />
          </div>
          <div>
            <h2 className="text-lg font-black text-foreground">Workflow Operacional</h2>
            <p className="text-xs text-muted-foreground">Arraste para reordenar as colunas do pátio</p>
          </div>
        </div>
        <button 
          onClick={handleAddStage}
          className="touch-button flex items-center gap-2 px-4 py-2 bg-primary text-white rounded-xl font-bold text-xs shadow-lg shadow-primary/20"
        >
          <Plus className="w-4 h-4" /> Adicionar Coluna
        </button>
      </div>

      <div className="bg-card border border-border rounded-[2.5rem] p-8 space-y-4">
        <div className="bg-status-info/5 border border-status-info/20 p-4 rounded-2xl flex gap-3 mb-4">
          <CheckCircle2 className="w-5 h-5 text-status-info" />
          <p className="text-xs text-status-info leading-relaxed">
            Use o ícone lateral para arrastar e definir a ordem das colunas no seu Kanban.
          </p>
        </div>

        <DragDropContext onDragEnd={onDragEnd}>
          <Droppable droppableId="workflow-stages">
            {(provided) => (
              <div {...provided.droppableProps} ref={provided.innerRef} className="space-y-3">
                {stages.map((stage, index) => (
                  <Draggable key={stage.id} draggableId={stage.id} index={index}>
                    {(draggableProvided, snapshot) => (
                      <div
                        ref={draggableProvided.innerRef}
                        {...draggableProvided.draggableProps}
                        className={`flex flex-col sm:flex-row items-center gap-4 p-4 rounded-2xl border transition-all ${
                          snapshot.isDragging 
                            ? 'bg-card border-primary shadow-2xl scale-[1.02] z-50' 
                            : 'bg-secondary/30 border-border group hover:border-primary/20'
                        }`}
                      >
                        <div {...draggableProvided.dragHandleProps} className="p-2 text-muted-foreground hover:text-primary cursor-grab active:cursor-grabbing">
                          <GripVertical className="w-5 h-5" />
                        </div>

                        <div className="flex items-center gap-3 flex-1 w-full">
                          <span className="w-8 h-8 rounded-full bg-card text-foreground text-xs font-black flex items-center justify-center border border-border shrink-0">
                            {index + 1}
                          </span>
                          <input 
                            value={stage.label}
                            onChange={(e) => handleUpdateStage(stage.id, 'label', e.target.value)}
                            className="bg-transparent border-none font-bold text-foreground focus:ring-0 p-0 text-sm flex-1 outline-none"
                            placeholder="Nome da Etapa"
                          />
                        </div>
                        
                        <div className="flex items-center gap-4 w-full sm:w-auto justify-between border-t sm:border-t-0 border-border/50 pt-3 sm:pt-0">
                          <div className="flex items-center gap-2">
                            <div className={`w-3 h-3 rounded-full bg-${stage.color}`} />
                            <select 
                              value={stage.color}
                              onChange={(e) => handleUpdateStage(stage.id, 'color', e.target.value)}
                              className="bg-card border border-border rounded-lg text-[10px] font-bold uppercase p-1.5 outline-none focus:ring-1 ring-primary/30"
                            >
                              {CORES_DISPONIVEIS.map(c => (
                                <option key={c.val} value={c.val}>{c.label}</option>
                              ))}
                            </select>
                          </div>

                          <button 
                            onClick={() => handleRemoveStage(stage.id)}
                            className="p-2 hover:bg-status-danger/10 text-muted-foreground hover:text-status-danger rounded-lg transition-colors"
                            title="Excluir Coluna"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    )}
                  </Draggable>
                ))}
                {provided.placeholder}
              </div>
            )}
          </Droppable>
        </DragDropContext>
      </div>
    </div>
  );
}