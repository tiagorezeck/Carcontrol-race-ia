import type { StatusOS, OrdemServico } from '@/types/mecanicaflow';
import { KanbanServiceCard } from './KanbanServiceCard';
import { Droppable } from '@hello-pangea/dnd';
import { Lock, ChevronRight, ChevronLeft } from 'lucide-react';

interface KanbanColumnProps {
  statusKey: StatusOS;
  label: string;
  colorClass: string;
  orders: OrdemServico[];
  onOpenOS: (osId: string) => void;
  isLocked?: boolean;
  isCollapsed?: boolean;
  onToggleCollapse?: () => void;
}

export function KanbanColumn({ 
  statusKey, 
  label, 
  colorClass, 
  orders, 
  onOpenOS, 
  isLocked = false,
  isCollapsed = false,
  onToggleCollapse
}: KanbanColumnProps) {
  return (
    <div className={`flex flex-col flex-shrink-0 transition-all duration-300 h-full ${isCollapsed ? 'w-[48px]' : 'w-[235px]'}`}>
      {/* Header da Coluna */}
      <div className="flex items-center gap-1.5 mb-2 px-1 flex-shrink-0 h-7">
        <button 
          onClick={onToggleCollapse}
          className="p-1 hover:bg-secondary rounded-lg transition-colors"
          title={isCollapsed ? "Expandir" : "Recolher"}
        >
          {isCollapsed ? (
            <ChevronRight className="w-3.5 h-3.5 text-primary" />
          ) : (
            <ChevronLeft className="w-3.5 h-3.5 text-muted-foreground" />
          )}
        </button>
        
        {!isCollapsed && (
          <div className="flex items-center gap-1.5 flex-1 truncate">
            <div className={`w-2 h-2 rounded-full bg-${colorClass}`} />
            <h3 className="font-black text-[9.5px] uppercase tracking-wider text-muted-foreground truncate flex items-center gap-1">
              {label}
              {isLocked && <Lock className="w-2.5 h-2.5 text-status-danger" />}
            </h3>
          </div>
        )}
        
        <span className={`bg-secondary text-secondary-foreground text-[9px] font-black px-1.5 py-0.5 rounded-full border border-border ${isCollapsed ? 'mx-auto' : 'ml-auto'}`}>
          {orders.length}
        </span>
      </div>

      {/* Área de Conteúdo */}
      <div className={`relative flex-1 bg-secondary/30 rounded-2xl border border-border/50 transition-all overflow-y-auto scrollbar-thin ${isCollapsed ? 'overflow-hidden' : 'p-2'}`}>
        {isCollapsed ? (
          <button 
            onClick={onToggleCollapse}
            className="w-full h-full flex items-center justify-center py-6 group"
          >
            <h3 className="font-black text-[9px] uppercase tracking-[0.2em] text-muted-foreground whitespace-nowrap -rotate-90 origin-center group-hover:text-primary transition-colors">
              {label}
            </h3>
          </button>
        ) : (
          <Droppable droppableId={statusKey}>
            {(provided, snapshot) => (
              <div
                ref={provided.innerRef}
                {...provided.droppableProps}
                className={`flex flex-col gap-2 min-h-[400px] transition-colors ${
                  snapshot.isDraggingOver ? (isLocked ? 'bg-status-danger/5' : 'bg-primary/5') : ''
                }`}
              >
                {orders.map((os, index) => (
                  <KanbanServiceCard
                    key={os.id}
                    os={os}
                    index={index}
                    onOpen={() => onOpenOS(os.id)}
                  />
                ))}
                {provided.placeholder}

                {orders.length === 0 && !snapshot.isDraggingOver && (
                  <div className="flex flex-col items-center justify-center h-24 border-2 border-dashed border-border/50 rounded-2xl">
                    <p className="text-[8.5px] font-black text-muted-foreground/30 uppercase tracking-widest">
                      {isLocked ? 'Bloqueado' : 'Vazio'}
                    </p>
                  </div>
                )}
              </div>
            )}
          </Droppable>
        )}
      </div>
    </div>
  );
}