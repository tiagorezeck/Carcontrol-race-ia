"use client";

import { useApp } from '@/contexts/AppContext';
import { 
  Users, Plus, Trash2, GripVertical, 
  Palette, CheckCircle2 
} from 'lucide-react';
import { toast } from 'sonner';
import { DragDropContext, Droppable, Draggable, DropResult } from '@hello-pangea/dnd';

const CORES_DISPONIVEIS = [
  { val: 'slate-400', label: 'Cinza' },
  { val: 'blue-400', label: 'Azul' },
  { val: 'purple-400', label: 'Roxo' },
  { val: 'amber-400', label: 'Amarelo' },
  { val: 'emerald-400', label: 'Verde' },
  { val: 'rose-500', label: 'Vermelho' },
  { val: 'orange-400', label: 'Laranja' },
  { val: 'teal-500', label: 'Ciano' },
];

export function CRMWorkflowTab() {
  const { data, setData } = useApp();

  const stages = [...data.crmStages].sort((a, b) => a.order - b.order);

  const onDragEnd = (result: DropResult) => {
    if (!result.destination) return;

    const items = Array.from(stages);
    const [reorderedItem] = items.splice(result.source.index, 1);
    items.splice(result.destination.index, 0, reorderedItem);

    const updatedStages = items.map((stage, index) => ({
      ...stage,
      order: index
    }));

    setData(prev => ({ ...prev, crmStages: updatedStages }));
    toast.success("Ordem do funil comercial atualizada!");
  };

  const handleAddStage = () => {
    const newStage = {
      id: `crm_${Date.now()}`,
      label: 'Nova Etapa',
      color: 'slate-400',
      order: data.crmStages.length
    };
    setData(prev => ({ ...prev, crmStages: [...prev.crmStages, newStage] }));
    toast.success("Etapa adicionada ao funil!");
  };

  const handleRemoveStage = (id: string) => {
    if (data.crmStages.length <= 2) {
      toast.error("O funil precisa de pelo menos 2 etapas.");
      return;
    }
    
    const hasOpts = data.oportunidades.some(o => o.status === id);
    if (hasOpts) {
      toast.error("Não é possível excluir uma etapa que possui cards ativos.");
      return;
    }

    setData(prev => ({
      ...prev,
      crmStages: prev.crmStages.filter(s => s.id !== id)
    }));
    toast.success("Etapa removida.");
  };

  const handleUpdateStage = (id: string, field: string, value: string | number | boolean) => {
    setData(prev => ({
      ...prev,
      crmStages: prev.crmStages.map(s => s.id === id ? { ...s, [field]: value } : s)
    }));
  };

  return (
    <div className="space-y-6 animate-in fade-in duration-500">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="p-2 bg-primary/10 rounded-xl">
            <Users className="w-5 h-5 text-primary" />
          </div>
          <div>
            <h2 className="text-lg font-black text-foreground">Pipeline Comercial</h2>
            <p className="text-xs text-muted-foreground">Arraste para reordenar as colunas do seu funil de vendas</p>
          </div>
        </div>
        <button 
          onClick={handleAddStage}
          className="touch-button flex items-center gap-2 px-4 py-2 bg-primary text-white rounded-xl font-bold text-xs"
        >
          <Plus className="w-4 h-4" /> Adicionar Etapa
        </button>
      </div>

      <div className="bg-card border border-border rounded-[2.5rem] p-8 space-y-4">
        <div className="bg-status-info/5 border border-status-info/20 p-4 rounded-2xl flex gap-3 mb-4">
          <CheckCircle2 className="w-5 h-5 text-status-info" />
          <p className="text-xs text-status-info leading-relaxed">
            <strong>Dica:</strong> A última etapa do funil (independente do nome) é considerada a etapa de <strong>Ganho</strong> ou <strong>Entrega</strong>. Você pode reordenar as etapas usando as alças laterais.
          </p>
        </div>

        <DragDropContext onDragEnd={onDragEnd}>
          <Droppable droppableId="crm-stages">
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
                            <Palette className="w-4 h-4 text-muted-foreground" />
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