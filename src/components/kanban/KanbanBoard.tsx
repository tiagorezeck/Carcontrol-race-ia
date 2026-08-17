"use client";

import { useState, useEffect, useMemo } from 'react';
import { useApp } from '@/contexts/AppContext';
import { KanbanColumn } from './KanbanColumn';
import { OSTableListView } from './OSTableListView';
import { Wrench, Settings2, LayoutGrid, List, Calendar } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { DragDropContext, DropResult } from '@hello-pangea/dnd';
import { toast } from 'sonner';
import { useAutomation } from '@/hooks/useAutomation';
import { TransitionCheckpointModal } from './TransitionCheckpointModal';
import { TransitionOccurrenceModal } from './TransitionOccurrenceModal';
import { ServiceTaskOverlay } from './ServiceTaskOverlay';
import type { KanbanBoardProps, AutomationRule, OrdemServico } from '@/types/mecanicaflow';

export function KanbanBoard({ isGestaoAVista = false }: KanbanBoardProps) {
  const { data, setData, updateOSStatus } = useApp();
  const navigate = useNavigate();

  const [viewMode, setViewMode] = useState<'kanban' | 'table'>('kanban');
  const [showPeriodFilter, setShowPeriodFilter] = useState(false);

  const [pendingMove, setPendingMove] = useState<{ osId: string; stageId: string; rule: AutomationRule } | null>(null);
  const [occurrenceMove, setOccurrenceMove] = useState<{ os: OrdemServico; stageId: string; label: string } | null>(null);
  const [taskOS, setTaskOS] = useState<OrdemServico | null>(null);
  const [collapsedStages, setCollapsedStages] = useState<Record<string, boolean>>({});

  const stages = useMemo(() => {
    return [...data.workflowStages].sort((a, b) => a.order - b.order);
  }, [data.workflowStages]);

  useEffect(() => {
    setCollapsedStages(prev => {
      let changed = false;
      const next = { ...prev };
      data.workflowStages.forEach(stage => {
        if (next[stage.id] === undefined) {
          const count = data.ordensServico.filter(os => os.statusId === stage.id).length;
          if (count === 0) {
            next[stage.id] = true;
            changed = true;
          }
        }
      });
      return changed ? next : prev;
    });
  }, [data.workflowStages, data.ordensServico]);

  const toggleCollapse = (stageId: string) => {
    setCollapsedStages(prev => ({ ...prev, [stageId]: !prev[stageId] }));
  };

  const handleDeleteOS = (id: string) => {
    setData(prev => ({
      ...prev,
      ordensServico: prev.ordensServico.filter(o => o.id !== id)
    }));
  };

  const handleDragEnd = (result: DropResult) => {
    const { destination, source, draggableId } = result;
    if (!destination) return;
    if (destination.droppableId === source.droppableId && destination.index === source.index) return;

    const os = data.ordensServico.find(o => o.id === draggableId);
    if (!os) return;

    const targetStage = data.workflowStages.find(s => s.id === destination.droppableId);

    // 1. Verifica Checkpoints (Regras de Negócio)
    const checkpointRule = data.automationRules.find(r => 
      r.active && 
      r.action === 'move_workflow_card' && 
      r.targetValue === destination.droppableId &&
      r.checkpoints && r.checkpoints.length > 0
    );

    if (checkpointRule) {
      setPendingMove({ osId: draggableId, stageId: destination.droppableId, rule: checkpointRule });
      return;
    }

    // 2. Intercepta para capturar ocorrência (Auditoria)
    setOccurrenceMove({ 
      os, 
      stageId: destination.droppableId, 
      label: targetStage?.label || 'Nova Etapa' 
    });
  };

  const finalizeMoveWithOccurrence = (relato: string) => {
    if (!occurrenceMove) return;
    const osId = occurrenceMove.os.id;
    const stageId = occurrenceMove.stageId;

    updateOSStatus(osId, stageId, relato);
    setOccurrenceMove(null);
  };

  return (
    <div className="flex flex-col h-full overflow-hidden">
      {pendingMove && (
        <TransitionCheckpointModal 
          rule={pendingMove.rule}
          onConfirm={() => {
            const os = data.ordensServico.find(o => o.id === pendingMove.osId);
            const stage = data.workflowStages.find(s => s.id === pendingMove.stageId);
            setPendingMove(null);
            if (os) setOccurrenceMove({ os, stageId: pendingMove.stageId, label: stage?.label || '' });
          }}
          onCancel={() => setPendingMove(null)}
        />
      )}

      {occurrenceMove && (
        <TransitionOccurrenceModal 
          osNumero={occurrenceMove.os.numero}
          stageId={occurrenceMove.stageId}
          stageLabel={occurrenceMove.label}
          onConfirm={finalizeMoveWithOccurrence}
          onCancel={() => setOccurrenceMove(null)}
        />
      )}

      {taskOS && <ServiceTaskOverlay os={taskOS} onClose={() => setTaskOS(null)} />}

      {/* CABEÇALHO DO PAINEL DE ORDENS DE SERVIÇO */}
      {!isGestaoAVista && (
        <div className="flex flex-wrap items-center justify-between gap-4 mb-4 px-1 flex-shrink-0">
          <div className="flex items-center gap-3">
            <div className="p-2.5 bg-primary/10 rounded-xl glow-orange"><Wrench className="w-6 h-6 text-primary" /></div>
            <div>
              <h1 className="text-xl font-black text-foreground">Ordens de Serviço</h1>
              <p className="text-xs text-muted-foreground">Gestão em lista e Kanban da oficina</p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {/* Botão de Exibir/Ocultar Filtro por Período */}
            <button
              onClick={() => setShowPeriodFilter(!showPeriodFilter)}
              className="flex items-center gap-1.5 px-3.5 py-2 bg-primary/90 text-white text-xs font-black rounded-xl hover:bg-primary transition-all shadow-sm active:scale-95"
            >
              <Calendar className="w-3.5 h-3.5" />
              <span>{showPeriodFilter ? 'Ocultar Filtro por Período' : 'Exibir Filtro por Período'}</span>
            </button>

            {/* Alternar entre Modo Tabela e Modo Kanban */}
            <button
              onClick={() => setViewMode(prev => prev === 'kanban' ? 'table' : 'kanban')}
              className="flex items-center gap-2 px-4 py-2 bg-primary text-white rounded-xl text-xs font-black hover:opacity-90 transition-all shadow-md active:scale-95"
            >
              {viewMode === 'table' ? (
                <>
                  <LayoutGrid className="w-4 h-4" />
                  <span>Visualizar como Kanban</span>
                </>
              ) : (
                <>
                  <List className="w-4 h-4" />
                  <span>Visualizar como Tabela</span>
                </>
              )}
            </button>

            <button onClick={() => navigate('/configuracoes')} className="p-2 rounded-xl bg-secondary hover:bg-secondary/80 text-foreground border border-border">
              <Settings2 className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* RENDERIZAÇÃO MODO TABELA / LISTA OU MODO KANBAN */}
      <div className="flex-1 overflow-y-auto overflow-x-auto scrollbar-thin pb-4">
        {viewMode === 'table' ? (
          <OSTableListView
            ordensServico={data.ordensServico}
            stages={stages}
            clientes={data.clientes}
            carros={data.carros}
            onOpenOS={(id) => {
              const os = data.ordensServico.find(o => o.id === id);
              if (os) {
                if (os.statusId === 'wf_execucao' || os.statusId === 'wf_testes') setTaskOS(os);
                else navigate(`/checkin?os=${id}`);
              }
            }}
            onDeleteOS={handleDeleteOS}
            onUpdateStatus={(id, statusId) => updateOSStatus(id, statusId)}
            showPeriodFilter={showPeriodFilter}
            onTogglePeriodFilter={() => setShowPeriodFilter(!showPeriodFilter)}
          />
        ) : (
          <DragDropContext onDragEnd={handleDragEnd}>
            <div className="flex gap-2.5 items-start h-full min-w-max px-1">
              {stages.map(stage => {
                const isLocked = data.automationRules.some(r => r.active && r.isLocked && r.action === 'move_workflow_card' && r.targetValue === stage.id);
                return (
                  <KanbanColumn
                    key={stage.id}
                    statusKey={stage.id}
                    label={stage.label}
                    colorClass={stage.color}
                    orders={data.ordensServico.filter(os => os.statusId === stage.id)}
                    onOpenOS={(id) => {
                      const os = data.ordensServico.find(o => o.id === id);
                      if (os) {
                        if (stage.id === 'wf_execucao' || stage.id === 'wf_testes') setTaskOS(os);
                        else navigate(`/checkin?os=${id}`);
                      }
                    }}
                    isLocked={isLocked}
                    isCollapsed={collapsedStages[stage.id]}
                    onToggleCollapse={() => toggleCollapse(stage.id)}
                  />
                );
              })}
            </div>
          </DragDropContext>
        )}
      </div>
    </div>
  );
}