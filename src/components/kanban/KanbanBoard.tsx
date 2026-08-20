"use client";

import { useState, useEffect, useMemo } from 'react';
import { useApp } from '@/contexts/AppContext';
import { KanbanColumn } from './KanbanColumn';
import { OSTableListView, OSScopeFilter } from './OSTableListView';
import { Wrench, Settings2, LayoutGrid, List, Calendar, Ban, Archive, CheckCircle2 } from 'lucide-react';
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
  const [tableScope, setTableScope] = useState<OSScopeFilter>('producao');
  const [showPeriodFilter, setShowPeriodFilter] = useState(false);

  const [pendingMove, setPendingMove] = useState<{ osId: string; stageId: string; rule: AutomationRule } | null>(null);
  const [occurrenceMove, setOccurrenceMove] = useState<{ os: OrdemServico; stageId: string; label: string } | null>(null);
  const [taskOS, setTaskOS] = useState<OrdemServico | null>(null);
  const [collapsedStages, setCollapsedStages] = useState<Record<string, boolean>>({});

  // Etapas exibidas no quadro Kanban (apenas etapas ativas de produção, sem 'wf_cancelado')
  const productionStages = useMemo(() => {
    return [...data.workflowStages]
      .filter(s => s.id !== 'wf_cancelado')
      .sort((a, b) => a.order - b.order);
  }, [data.workflowStages]);

  const allStages = useMemo(() => {
    return [...data.workflowStages].sort((a, b) => a.order - b.order);
  }, [data.workflowStages]);

  // Contadores para métricas no topo
  const scopeCounts = useMemo(() => {
    let producao = 0;
    let finalizadas = 0;
    let canceladas = 0;
    let excluidas = 0;

    data.ordensServico.forEach(os => {
      if (os.excluida) {
        excluidas++;
      } else if (os.cancelada || os.statusId === 'wf_cancelado') {
        canceladas++;
      } else if (os.statusId === 'wf_finalizado' || os.statusId === 'st6') {
        finalizadas++;
      } else {
        producao++;
      }
    });

    return { producao, finalizadas, canceladas, excluidas };
  }, [data.ordensServico]);

  useEffect(() => {
    setCollapsedStages(prev => {
      let changed = false;
      const next = { ...prev };
      productionStages.forEach(stage => {
        if (next[stage.id] === undefined) {
          const count = data.ordensServico.filter(os => !os.excluida && !os.cancelada && os.statusId === stage.id).length;
          if (count === 0) {
            next[stage.id] = true;
            changed = true;
          }
        }
      });
      return changed ? next : prev;
    });
  }, [productionStages, data.ordensServico]);

  const toggleCollapse = (stageId: string) => {
    setCollapsedStages(prev => ({ ...prev, [stageId]: !prev[stageId] }));
  };

  // Arquivar como excluída
  const handleArchiveDeleteOS = (id: string, motivo?: string) => {
    setData(prev => ({
      ...prev,
      ordensServico: prev.ordensServico.map(o => o.id === id ? {
        ...o,
        excluida: true,
        dataExclusao: new Date().toISOString(),
        motivoExclusao: motivo || 'Excluída pelo usuário'
      } : o)
    }));
    toast.success('Ordem de Serviço arquivada como excluída.');
  };

  // Excluir definitivamente
  const handlePermanentDeleteOS = (id: string) => {
    setData(prev => ({
      ...prev,
      ordensServico: prev.ordensServico.filter(o => o.id !== id)
    }));
    toast.info('Ordem de Serviço excluída permanentemente.');
  };

  // Cancelar OS
  const handleCancelOS = (id: string, motivo?: string) => {
    const now = new Date().toISOString();
    updateOSStatus(id, 'wf_cancelado', motivo || 'Cancelada pelo usuário');
    setData(prev => ({
      ...prev,
      ordensServico: prev.ordensServico.map(o => o.id === id ? {
        ...o,
        statusId: 'wf_cancelado',
        cancelada: true,
        dataCancelamento: now,
        motivoCancelamento: motivo || 'Cancelada pelo usuário'
      } : o)
    }));
    toast.warning('Ordem de Serviço cancelada e retirada do quadro de produção.');
  };

  // Restaurar OS (de cancelada ou excluída para ativa)
  const handleRestoreOS = (id: string) => {
    setData(prev => ({
      ...prev,
      ordensServico: prev.ordensServico.map(o => o.id === id ? {
        ...o,
        statusId: 'wf_checkin',
        cancelada: false,
        excluida: false,
        dataCancelamento: undefined,
        dataExclusao: undefined
      } : o)
    }));
    toast.success('Ordem de Serviço restaurada para a produção!');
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
        <div className="flex flex-wrap items-center justify-between gap-3 mb-3 px-1 flex-shrink-0">
          <div className="flex items-center gap-3">
            <div className="p-2.5 bg-primary/10 rounded-xl glow-orange"><Wrench className="w-6 h-6 text-primary" /></div>
            <div>
              <h1 className="text-xl font-black text-foreground">Ordens de Serviço</h1>
              <p className="text-xs text-muted-foreground">Gestão de produção, finalizações e arquivo</p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Atalhos de Status (Clicáveis para ir direto para a Tabela com o filtro certo) */}
            <div className="hidden lg:flex items-center gap-1.5 bg-secondary/50 p-1 rounded-xl border border-border">
              <button
                onClick={() => { setViewMode('table'); setTableScope('producao'); }}
                className="px-2.5 py-1 rounded-lg text-[11px] font-bold hover:bg-secondary flex items-center gap-1.5 text-foreground"
                title="Ver OSs ativas na produção"
              >
                <span className="w-2 h-2 rounded-full bg-primary" />
                <span>Produção: <strong>{scopeCounts.producao}</strong></span>
              </button>
              <button
                onClick={() => { setViewMode('table'); setTableScope('finalizadas'); }}
                className="px-2.5 py-1 rounded-lg text-[11px] font-bold hover:bg-secondary flex items-center gap-1.5 text-teal-600 dark:text-teal-400"
                title="Ver OSs finalizadas"
              >
                <CheckCircle2 className="w-3 h-3" />
                <span>Finalizadas: <strong>{scopeCounts.finalizadas}</strong></span>
              </button>
              <button
                onClick={() => { setViewMode('table'); setTableScope('canceladas'); }}
                className="px-2.5 py-1 rounded-lg text-[11px] font-bold hover:bg-secondary flex items-center gap-1.5 text-rose-600 dark:text-rose-400"
                title="Ver OSs canceladas"
              >
                <Ban className="w-3 h-3" />
                <span>Canceladas: <strong>{scopeCounts.canceladas}</strong></span>
              </button>
              <button
                onClick={() => { setViewMode('table'); setTableScope('excluidas'); }}
                className="px-2.5 py-1 rounded-lg text-[11px] font-bold hover:bg-secondary flex items-center gap-1.5 text-zinc-500 dark:text-zinc-400"
                title="Ver OSs arquivadas / excluídas"
              >
                <Archive className="w-3 h-3" />
                <span>Arquivo: <strong>{scopeCounts.excluidas}</strong></span>
              </button>
            </div>

            {/* Botão de Exibir/Ocultar Filtro por Período */}
            <button
              onClick={() => setShowPeriodFilter(!showPeriodFilter)}
              className="flex items-center gap-1.5 px-3 py-2 bg-secondary hover:bg-secondary/80 text-foreground text-xs font-bold rounded-xl transition-all border border-border active:scale-95"
            >
              <Calendar className="w-3.5 h-3.5 text-primary" />
              <span className="hidden sm:inline">{showPeriodFilter ? 'Ocultar Período' : 'Filtrar Período'}</span>
            </button>

            {/* Alternar entre Modo Tabela e Modo Kanban */}
            <button
              onClick={() => setViewMode(prev => prev === 'kanban' ? 'table' : 'kanban')}
              className="flex items-center gap-2 px-3.5 py-2 bg-primary text-white rounded-xl text-xs font-black hover:opacity-90 transition-all shadow-md active:scale-95"
            >
              {viewMode === 'table' ? (
                <>
                  <LayoutGrid className="w-4 h-4" />
                  <span>Quadro Kanban</span>
                </>
              ) : (
                <>
                  <List className="w-4 h-4" />
                  <span>Visualizar Lista / Tabela</span>
                </>
              )}
            </button>

            <button onClick={() => navigate('/configuracoes')} className="p-2 rounded-xl bg-secondary hover:bg-secondary/80 text-foreground border border-border" title="Configurações">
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
            stages={allStages}
            clientes={data.clientes}
            carros={data.carros}
            initialScope={tableScope}
            onOpenOS={(id) => {
              const os = data.ordensServico.find(o => o.id === id);
              if (os) {
                if (os.statusId === 'wf_execucao' || os.statusId === 'wf_testes') setTaskOS(os);
                else navigate(`/checkin?os=${id}`);
              }
            }}
            onDeleteOS={handleArchiveDeleteOS}
            onPermanentDeleteOS={handlePermanentDeleteOS}
            onCancelOS={handleCancelOS}
            onRestoreOS={handleRestoreOS}
            onUpdateStatus={(id, statusId) => updateOSStatus(id, statusId)}
            showPeriodFilter={showPeriodFilter}
            onTogglePeriodFilter={() => setShowPeriodFilter(!showPeriodFilter)}
          />
        ) : (
          <DragDropContext onDragEnd={handleDragEnd}>
            <div className="flex gap-2.5 items-start h-full min-w-max px-1">
              {productionStages.map(stage => {
                const isLocked = data.automationRules.some(r => r.active && r.isLocked && r.action === 'move_workflow_card' && r.targetValue === stage.id);
                // Ordens ordenadas em ordem decrescente (mais recente / maior número primeiro)
                const ordersInColumn = data.ordensServico
                  .filter(os => !os.excluida && !os.cancelada && os.statusId !== 'wf_cancelado' && os.statusId === stage.id)
                  .sort((a, b) => (b.numero || 0) - (a.numero || 0));

                return (
                  <KanbanColumn
                    key={stage.id}
                    statusKey={stage.id}
                    label={stage.label}
                    colorClass={stage.color}
                    orders={ordersInColumn}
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
