"use client";

import { useState, useMemo, useEffect } from 'react';
import { useApp } from '@/contexts/AppContext';
import { useAutomation } from '@/hooks/useAutomation';
import { useNavigate } from 'react-router-dom';
import type { Lead, Oportunidade, StatusCompromisso, AutomationRule } from '@/types/mecanicaflow';
import { Inbox, Lock, ChevronLeft, ChevronRight } from 'lucide-react';
import { toast } from 'sonner';
import { CRMCard } from './CRMCard';
import { LeadDetailDrawer } from './LeadDetailDrawer';
import { CadastroModal } from '@/components/cadastros/CadastroModal';
import { TransitionCheckpointModal } from '@/components/kanban/TransitionCheckpointModal';
import { format } from 'date-fns';

interface CRMKanbanProps {
  busca?: string;
  isGestaoAVista?: boolean;
  onEditLead?: (lead: Lead) => void;
  onLinkCliente?: (optId: string) => void;
}

export function CRMKanban({ busca = '', isGestaoAVista = false, onEditLead, onLinkCliente }: CRMKanbanProps) {
  const { data, setData } = useApp();
  const { processAutomation } = useAutomation();
  const navigate = useNavigate();
  const [draggedItem, setDraggedItem] = useState<{ id: string, type: 'lead' | 'oportunidade' } | null>(null);
  
  const [pendingMove, setPendingMove] = useState<{ itemId: string; type: 'lead' | 'oportunidade'; stageId: string; rule: AutomationRule } | null>(null);
  const [schedulingModal, setSchedulingModal] = useState<{ isOpen: boolean, itemId: string, type: 'lead' | 'oportunidade', stageId: string } | null>(null);

  const [detailDrawer, setDetailDrawer] = useState<{ isOpen: boolean, item: Lead | Oportunidade | null, type: 'lead' | 'oportunidade' }>({ isOpen: false, item: null, type: 'lead' });
  
  const [collapsedStages, setCollapsedStages] = useState<Record<string, boolean>>({});

  const prospects = useMemo(() => data.leads.filter(l => !l.noFunil && l.statusLead !== 'excluido' && l.nome.toLowerCase().includes(busca.toLowerCase())), [data.leads, busca]);
  const oportunidades = useMemo(() => data.oportunidades.filter(o => o.cliente.toLowerCase().includes(busca.toLowerCase())), [data.oportunidades, busca]);
  const sortedStages = useMemo(() => [...data.crmStages].sort((a, b) => a.order - b.order), [data.crmStages]);

  useEffect(() => {
    const initialState: Record<string, boolean> = {};
    sortedStages.forEach(stage => {
      const count = oportunidades.filter(o => o.status === stage.id).length;
      if (count === 0) initialState[stage.id] = true;
    });
    setCollapsedStages(prev => ({ ...initialState, ...prev }));
  }, [sortedStages.length]);

  const toggleCollapse = (stageId: string) => {
    setCollapsedStages(prev => ({ ...prev, [stageId]: !prev[stageId] }));
  };

  const handleCompleteMove = (itemId: string, type: 'lead' | 'oportunidade', stageId: string, additionalData?: Record<string, unknown>) => {
    let finalOptId = itemId;

    setData(prev => {
      let updatedLeads = [...prev.leads];
      let updatedOpts = [...prev.oportunidades];
      const now = new Date().toISOString();

      if (type === 'lead') {
        const lead = prev.leads.find(l => l.id === itemId);
        if (lead) {
          updatedLeads = updatedLeads.map(l => l.id === lead.id ? { ...l, noFunil: true } : l);
          const newOptId = `OPT-${Date.now()}`;
          finalOptId = newOptId;
          updatedOpts.push({
            id: newOptId,
            cliente: lead.nome,
            clienteId: lead.clienteId,
            leadId: lead.id,
            titulo: lead.veiculoInteresse || 'Venda',
            valor: lead.valorEstimado || 0,
            vendedor: lead.vendedorResponsavel || 'Admin',
            status: stageId,
            dataCriacao: lead.dataCriacao || now,
            timeline: [{ id: crypto.randomUUID(), tipo: 'status', titulo: 'Entrou no Funil', descricao: `Movido para: ${prev.crmStages.find(s => s.id === stageId)?.label}`, data: now }, ...(additionalData?.timelineItem ? [additionalData.timelineItem] : [])]
          });
        }
      } else {
        updatedOpts = updatedOpts.map(o => {
          if (o.id === itemId) {
            return { 
              ...o, 
              status: stageId,
              dataGanho: stageId === 'crm_ganho' ? now : o.dataGanho, // Registro BI
              dataPerda: stageId === 'crm_perdido' ? now : o.dataPerda, // Registro BI
              timeline: [...(o.timeline || []), { id: crypto.randomUUID(), tipo: 'status', titulo: 'Mudança de Etapa', descricao: `Movido para: ${prev.crmStages.find(s => s.id === stageId)?.label}`, data: now }, ...(additionalData?.timelineItem ? [additionalData.timelineItem] : [])] 
            };
          }
          return o;
        });
      }

      const tempState = { ...prev, leads: updatedLeads, oportunidades: updatedOpts };
      return processAutomation(tempState, 'crm_stage_changed', { optId: finalOptId, stageId: stageId });
    });

    if (stageId === 'crm_faturamento') {
      const opt = oportunidades.find(o => o.id === finalOptId);
      if (opt && opt.osId) setTimeout(() => navigate(`/caixa?osId=${opt.osId}`), 500);
    }
    setPendingMove(null);
  };

  const onDrop = (stageId: string) => {
    if (!draggedItem || isGestaoAVista) return;

    const checkpointRule = data.automationRules.find(r => 
      r.active && r.action === 'move_crm_card' && r.targetValue === stageId && r.checkpoints && r.checkpoints.length > 0
    );

    if (checkpointRule) {
      setPendingMove({ itemId: draggedItem.id, type: draggedItem.type, stageId, rule: checkpointRule });
      setDraggedItem(null);
      return;
    }

    const lockRule = data.automationRules.find(r => r.active && r.isLocked && r.action === 'move_crm_card' && r.targetValue === stageId);
    if (lockRule) {
      toast.error(`Bloqueio: Esta etapa depende de uma ação na oficina.`);
      setDraggedItem(null);
      return;
    }

    if (stageId === 'crm_agendamento') {
      setSchedulingModal({ isOpen: true, itemId: draggedItem.id, type: draggedItem.type, stageId });
      setDraggedItem(null);
      return;
    }

    handleCompleteMove(draggedItem.id, draggedItem.type, stageId);
    setDraggedItem(null);
  };

  const handleSaveAgendamento = (values: Record<string, unknown>) => {
    if (!schedulingModal) return;
    const dataHora = `${values.data}T${values.hora}:00`;
    const novoComp = { id: crypto.randomUUID(), titulo: values.titulo, descricao: values.descricao, dataHora, tipo: 'Atendimento', status: 'agendado' as StatusCompromisso };
    setData(prev => ({ ...prev, compromissos: [...(prev.compromissos || []), novoComp] }));
    const timelineNote = { id: crypto.randomUUID(), tipo: 'agendamento' as const, titulo: 'Visita Agendada', descricao: `Agendado para: ${format(new Date(dataHora), 'dd/MM HH:mm')}`, data: new Date().toISOString() };
    handleCompleteMove(schedulingModal.itemId, schedulingModal.type, schedulingModal.stageId, { timelineItem: timelineNote });
    setSchedulingModal(null);
  };

  return (
    <div className="flex gap-4 items-start h-full">
      {pendingMove && (
        <TransitionCheckpointModal 
          rule={pendingMove.rule}
          onConfirm={() => handleCompleteMove(pendingMove.itemId, pendingMove.type, pendingMove.stageId)}
          onCancel={() => setPendingMove(null)}
        />
      )}

      {!isGestaoAVista && (
        <div className="w-80 flex-shrink-0 flex flex-col gap-3 bg-secondary/20 rounded-[2rem] p-3 border border-border/30 h-full overflow-y-auto scrollbar-thin">
          <div className="flex items-center gap-2 px-4 py-2 flex-shrink-0">
            <Inbox className="w-4 h-4 text-primary" />
            <h3 className="font-black text-[10px] uppercase tracking-widest text-muted-foreground">Inbox (Leads)</h3>
            <span className="ml-auto bg-primary/10 text-primary text-[10px] font-black px-2 py-0.5 rounded-full">{prospects.length}</span>
          </div>
          <div className="space-y-3 px-1">
            {prospects.map(lead => (
              <CRMCard key={lead.id} item={lead} type="lead" isDragging={draggedItem?.id === lead.id} onDragStart={() => setDraggedItem({ id: lead.id, type: 'lead' })} onClick={() => setDetailDrawer({ isOpen: true, item: lead, type: 'lead' })} />
            ))}
          </div>
        </div>
      )}

      <div className="flex-1 h-full overflow-auto scrollbar-thin">
        <div className="flex gap-4 items-start min-w-max pb-4 h-full">
          {sortedStages.map((stage) => {
            const isLocked = data.automationRules.some(r => r.active && r.isLocked && r.action === 'move_crm_card' && r.targetValue === stage.id);
            const isCollapsed = collapsedStages[stage.id];
            const optsInStage = oportunidades.filter(o => o.status === stage.id);

            return (
              <div key={stage.id} onDragOver={e => !isGestaoAVista && e.preventDefault()} onDrop={() => onDrop(stage.id)} className={`flex-shrink-0 transition-all duration-300 flex flex-col h-full ${isCollapsed ? 'w-[60px]' : 'w-80'}`}>
                {/* Header Alinhado */}
                <div className="flex items-center gap-2 px-2 py-1 flex-shrink-0 h-8 mb-2">
                  <button 
                    onClick={() => toggleCollapse(stage.id)}
                    className="p-1 hover:bg-secondary rounded-lg transition-colors"
                  >
                    {isCollapsed ? <ChevronRight className="w-4 h-4 text-primary" /> : <ChevronLeft className="w-4 h-4 text-muted-foreground" />}
                  </button>
                  
                  {!isCollapsed && (
                    <>
                      <div className={`w-2 h-2 rounded-full bg-${stage.color}`} />
                      <h3 className="font-black text-[10px] uppercase tracking-widest text-muted-foreground flex items-center gap-1.5 truncate">
                        {stage.label} 
                        {isLocked && <Lock className="w-2.5 h-2.5 text-status-danger" />}
                      </h3>
                    </>
                  )}
                  <span className="ml-auto bg-secondary text-secondary-foreground text-[10px] font-black px-2 py-0.5 rounded-full border border-border">
                    {optsInStage.length}
                  </span>
                </div>

                {/* Corpo da Coluna */}
                <div className={`flex-1 bg-secondary/30 ${isGestaoAVista ? 'rounded-xl' : 'rounded-[2rem]'} border border-border/50 flex flex-col ${isCollapsed ? 'overflow-hidden' : 'p-3'}`}>
                  {isCollapsed ? (
                    <button 
                      onClick={() => toggleCollapse(stage.id)}
                      className="w-full h-full flex items-center justify-center py-8 group"
                    >
                      <h3 className="font-black text-[10px] uppercase tracking-[0.2em] text-muted-foreground whitespace-nowrap -rotate-90 origin-center group-hover:text-primary transition-colors">
                        {stage.label}
                      </h3>
                    </button>
                  ) : (
                    <div className="space-y-3">
                      {optsInStage.map(opt => (
                        <CRMCard key={opt.id} item={opt} type="oportunidade" isDragging={draggedItem?.id === opt.id} onDragStart={() => setDraggedItem({ id: opt.id, type: 'oportunidade' })} onClick={() => setDetailDrawer({ isOpen: true, item: opt, type: 'oportunidade' })} />
                      ))}
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      <LeadDetailDrawer isOpen={detailDrawer.isOpen} onClose={() => setDetailDrawer(prev => ({ ...prev, isOpen: false }))} item={detailDrawer.item} type={detailDrawer.type} />
      {schedulingModal?.isOpen && (
        <CadastroModal title="Agendamento Comercial" initialValues={{ titulo: `Atendimento`, data: new Date().toISOString().split('T')[0], hora: '08:00' }} fields={[{ key: 'titulo', label: 'Assunto', required: true }, { key: 'data', label: 'Data', type: 'text', required: true, placeholder: 'AAAA-MM-DD' }, { key: 'hora', label: 'Horário', type: 'text', required: true, placeholder: '00:00' }, { key: 'descricao', label: 'Notas', type: 'textarea' }]} onSave={handleSaveAgendamento} onClose={() => setSchedulingModal(null)} />
      )}
    </div>
  );
}