import { Clock, User, Package, AlertTriangle, ExternalLink, GripVertical, AlertCircle, ChevronRight, Calendar, MessageSquare, Wrench, UserCheck, Timer, ListChecks, ShieldAlert } from 'lucide-react';
import type { OrdemServico, StatusPeca, PrioridadeOS } from '@/types/mecanicaflow';
import { useTimer } from '@/hooks/useTimer';
import { useApp } from '@/contexts/AppContext';
import { Draggable } from '@hello-pangea/dnd';
import { format, parseISO, isToday, isTomorrow, startOfDay, isBefore, isAfter, isSameDay } from 'date-fns';
import { calculateOSDeadlineStats } from '@/lib/deadlineUtils';

interface KanbanServiceCardProps {
  os: OrdemServico;
  index: number;
  onOpen: () => void;
}

const priorityConfig: Record<PrioridadeOS, { label: string; color: string; indicator: string }> = {
  urgente: { label: 'Urgente', color: 'bg-status-danger text-white', indicator: 'bg-status-danger' },
  alta: { label: 'Alta', color: 'bg-orange-500 text-white', indicator: 'bg-orange-500' },
  normal: { label: 'Normal', color: 'bg-blue-500 text-white', indicator: 'bg-blue-500' },
  baixa: { label: 'Baixa', color: 'bg-slate-400 text-white', indicator: 'bg-slate-400' },
};

export function KanbanServiceCard({ os, index, onOpen }: KanbanServiceCardProps) {
  const { data } = useApp();
  const { formatted } = useTimer(os.tempoDecorrido, os.timerAtivo);

  const cliente = data.clientes.find(c => c.id === os.clienteId);
  const carro = data.carros.find(c => c.id === os.carroId);
  const mecanico = data.usuarios.find(u => u.id === os.mecanicoId);
  
  const prio = priorityConfig[os.prioridade || 'normal'];
  const sla = calculateOSDeadlineStats(os);
  const hasActiveBlocks = os.bloqueios?.some(b => !b.resolvido);

  // Lógica de Prazo Automático
  const deadlineBadge = (() => {
    if (!os.dataPrevistaFim) return null;
    const deadlineDate = parseISO(os.dataPrevistaFim);
    const isFinalizada = os.statusId === 'wf_finalizado';

    if (isFinalizada) {
      const finishDate = os.dataFinalizacao ? parseISO(os.dataFinalizacao) : new Date();
      
      // Regras de cor para entrega:
      if (isBefore(finishDate, startOfDay(deadlineDate))) {
        return { label: 'ENTREGUE', color: 'bg-status-success text-white' }; // Verde: adiantado
      } else if (isSameDay(finishDate, deadlineDate)) {
        return { label: 'ENTREGUE', color: 'bg-status-warning text-white' }; // Amarelo: no dia
      } else {
        return { label: 'ENTREGUE', color: 'bg-status-danger text-white' }; // Vermelho: atrasado
      }
    }

    // Lógica para OS em andamento:
    if (isToday(deadlineDate)) return { label: 'HOJE', color: 'bg-status-danger text-white' };
    if (isTomorrow(deadlineDate)) return { label: 'AMANHÃ', color: 'bg-status-warning text-white' };
    return { label: 'NO PRAZO', color: 'bg-status-success text-white' };
  })();

  // Progresso das tarefas
  const services = os.itens.filter(i => i.tipo !== 'peca');
  const allTasks = services.flatMap(s => s.tasks || []);
  const completedTasks = allTasks.filter(t => t.completed).length;
  const totalTasks = allTasks.length;

  const openWhatsApp = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (!cliente?.telefone) return;
    const phone = cliente.telefone.replace(/\D/g, '');
    window.open(`https://wa.me/55${phone}`, '_blank');
  };

  return (
    <Draggable draggableId={os.id} index={index}>
      {(provided, snapshot) => (
        <div
          ref={provided.innerRef}
          {...provided.draggableProps}
          {...provided.dragHandleProps}
          className={`kanban-card group relative overflow-hidden flex flex-col bg-card border border-border rounded-xl p-2.5 transition-all ${
            snapshot.isDragging ? 'shadow-2xl ring-2 ring-primary border-primary z-50 scale-105' : 'hover:border-primary/40 hover:shadow-md'
          } ${hasActiveBlocks ? 'border-status-danger/40 bg-status-danger/[0.02]' : ''}`}
          onClick={onOpen}
        >
          {/* Indicador de Prioridade lateral */}
          <div className={`absolute left-0 top-0 bottom-0 w-1 ${hasActiveBlocks ? 'bg-status-danger animate-pulse' : prio.indicator}`} />

          <div className="flex items-center justify-between mb-2 pl-1">
            <div className="flex items-center gap-1.5 min-w-0">
              <span className="text-mono text-[8.5px] font-black text-primary uppercase tracking-tighter truncate">
                OS #{String(os.numero).padStart(4, '0')}
              </span>
              {hasActiveBlocks && (
                <div className="flex items-center gap-0.5 px-1 py-0.5 rounded bg-status-danger text-white text-[7px] font-black uppercase animate-bounce shrink-0">
                  <ShieldAlert className="w-2 h-2" /> BLOQ.
                </div>
              )}
            </div>
            <div className="flex gap-1 items-center shrink-0">
              {deadlineBadge && (
                <div className={`text-[7.5px] px-1.5 py-0.5 rounded-full font-black uppercase tracking-tight ${deadlineBadge.color}`}>
                  {deadlineBadge.label}
                </div>
              )}
              <div className={`text-[7.5px] px-1.5 py-0.5 rounded-full font-black uppercase tracking-tight ${prio.color}`}>
                {prio.label}
              </div>
            </div>
          </div>

          <div className="flex flex-col gap-0.5 mb-2 pl-1">
            <div className="flex items-center justify-between gap-1.5">
              <h4 className="font-black text-xs text-foreground leading-tight truncate flex-1">
                {carro ? `${carro.marca} ${carro.modelo}` : 'Veículo'}
              </h4>
              {carro?.placa && (
                <span className="px-1.5 py-0.5 bg-zinc-200 border border-zinc-400 rounded-md text-[10.5px] font-black font-mono text-zinc-950 shadow-2xs shrink-0">
                  {carro.placa}
                </span>
              )}
            </div>
            <p className="text-[9.5px] text-muted-foreground font-medium truncate">
              {cliente?.nome || 'Consumidor'}
            </p>
          </div>

          {/* SLA Progress */}
          {sla && (
            <div className="mb-2 space-y-1 pl-1">
              <div className="flex justify-between items-center text-[7.5px] font-black uppercase tracking-tight">
                <span className={sla.status === 'vencido' ? 'text-status-danger' : sla.status === 'atencao' ? 'text-status-warning' : 'text-muted-foreground'}>
                  {sla.status === 'vencido' ? 'ATRASADO' : `PRAZO: ${Math.round(sla.percentualConsumido)}%`}
                </span>
                <span className="text-muted-foreground font-mono">
                  {format(parseISO(os.dataPrevistaFim!), 'dd/MM HH:mm')}
                </span>
              </div>
              <div className="h-1 w-full bg-secondary rounded-full overflow-hidden">
                <div 
                  className={`h-full transition-all duration-500 ${
                    sla.status === 'vencido' ? 'bg-status-danger' : 
                    sla.status === 'atencao' ? 'bg-status-warning animate-pulse' : 
                    'bg-status-success'
                  }`}
                  style={{ width: `${Math.min(sla.percentualConsumido, 100)}%` }}
                />
              </div>
            </div>
          )}

          <div className="flex flex-wrap items-center gap-1 mt-auto pl-1 pt-1.5 border-t border-border/50">
            {cliente?.telefone && (
              <button 
                onClick={openWhatsApp}
                className="p-1 bg-status-success/10 text-status-success rounded hover:bg-status-success hover:text-white transition-all shrink-0"
                title="WhatsApp"
              >
                <MessageSquare className="w-3 h-3" />
              </button>
            )}

            {totalTasks > 0 && (
              <div className={`flex items-center gap-1 px-1.5 py-0.5 rounded text-[8px] font-black border transition-colors shrink-0 ${completedTasks === totalTasks ? 'bg-status-success/10 text-status-success border-status-success/20' : 'bg-secondary text-muted-foreground border-border'}`}>
                 <ListChecks className="w-3 h-3" />
                 <span>{completedTasks}/{totalTasks}</span>
              </div>
            )}

            <div className="flex items-center gap-1 bg-secondary/50 px-1.5 py-0.5 rounded border border-border/50 shrink-0">
              <Wrench className="w-2.5 h-2.5 text-primary" />
              <span className="text-[8px] font-black text-foreground uppercase truncate max-w-[55px]">
                {mecanico ? mecanico.nome.split(' ')[0] : 'S/ MEC'}
              </span>
            </div>
            
            <div className="flex items-center gap-0.5 ml-auto shrink-0">
               <Clock className={`w-2.5 h-2.5 ${os.timerAtivo ? 'text-primary animate-pulse' : 'text-muted-foreground'}`} />
               <span className="text-[9px] font-black font-mono text-foreground">
                 {formatted}
               </span>
            </div>
          </div>
        </div>
      )}
    </Draggable>
  );
}