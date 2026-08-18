import React, { useState, useEffect, useMemo } from 'react';
import { CometVehicle, VehicleStage } from '@/types/cometRace';
import { 
  User, 
  GripVertical, 
  ExternalLink, 
  ArrowRight, 
  Wrench, 
  ChevronRight, 
  ChevronLeft,
  Maximize2,
  Minimize2
} from 'lucide-react';
import { useApp } from '@/contexts/AppContext';
import { toast } from 'sonner';
import { cometAudio } from '@/utils/cometAudio';

interface CometKanbanViewProps {
  vehicles: CometVehicle[];
  onSelectVehicle: (vehicle: CometVehicle) => void;
  onMoveStage: (vehicleId: string, newStage: VehicleStage) => void;
  onOpenRealOS?: (osId: string) => void;
  isLightMode?: boolean;
}

export type StageCategoryGroup = 'entrada' | 'proposta' | 'execucao' | 'standby' | 'finalizado';

export interface WorkflowStageConfig {
  id: string;
  label: string;
  category: StageCategoryGroup;
  colorTheme: {
    border: string;
    text: string;
    badgeBg: string;
    badgeText: string;
    collapsedBg: string;
    hoverBorder: string;
    cardBorderHover: string;
    dotColor: string;
  };
}

// Stage category definitions & exact color themes as requested:
// Azul = Entrada | Amarelo = Proposta | Laranja = Execução | Vermelho = Stand By | Verde = Finalização
const CATEGORY_THEMES: Record<StageCategoryGroup, WorkflowStageConfig['colorTheme']> = {
  entrada: {
    border: 'border-blue-500/50',
    text: 'text-blue-400',
    badgeBg: 'bg-blue-500/10 border-blue-500/30 text-blue-400',
    badgeText: 'text-blue-300',
    collapsedBg: 'bg-blue-950/30 border-blue-500/30',
    hoverBorder: 'hover:border-blue-400',
    cardBorderHover: 'hover:border-blue-400',
    dotColor: 'bg-blue-500'
  },
  proposta: {
    border: 'border-yellow-500/50',
    text: 'text-yellow-400',
    badgeBg: 'bg-yellow-500/10 border-yellow-500/30 text-yellow-400',
    badgeText: 'text-yellow-300',
    collapsedBg: 'bg-yellow-950/30 border-yellow-500/30',
    hoverBorder: 'hover:border-yellow-400',
    cardBorderHover: 'hover:border-yellow-400',
    dotColor: 'bg-yellow-500'
  },
  execucao: {
    border: 'border-orange-500/50',
    text: 'text-orange-400',
    badgeBg: 'bg-orange-500/10 border-orange-500/30 text-orange-400',
    badgeText: 'text-orange-300',
    collapsedBg: 'bg-orange-950/30 border-orange-500/30',
    hoverBorder: 'hover:border-orange-400',
    cardBorderHover: 'hover:border-orange-400',
    dotColor: 'bg-orange-500'
  },
  standby: {
    border: 'border-red-500/50',
    text: 'text-red-400',
    badgeBg: 'bg-red-500/10 border-red-500/30 text-red-400',
    badgeText: 'text-red-300',
    collapsedBg: 'bg-red-950/30 border-red-500/30',
    hoverBorder: 'hover:border-red-400',
    cardBorderHover: 'hover:border-red-400',
    dotColor: 'bg-red-500'
  },
  finalizado: {
    border: 'border-emerald-500/50',
    text: 'text-emerald-400',
    badgeBg: 'bg-emerald-500/10 border-emerald-500/30 text-emerald-400',
    badgeText: 'text-emerald-300',
    collapsedBg: 'bg-emerald-950/30 border-emerald-500/30',
    hoverBorder: 'hover:border-emerald-400',
    cardBorderHover: 'hover:border-emerald-400',
    dotColor: 'bg-emerald-500'
  }
};

export function classifyStageCategory(stageId: string): StageCategoryGroup {
  const s = stageId.toLowerCase();
  
  if (s === 'standby' || s.includes('stand') || s.includes('bloquead') || s === 'wf_cancelado') {
    return 'standby';
  }
  if (s.includes('agend') || s.includes('check') || s.includes('entrada') || s === 'wf_agendamento' || s === 'wf_checkin') {
    return 'entrada';
  }
  if (s.includes('diag') || s.includes('orc') || s.includes('orç') || s.includes('liber') || s === 'wf_diagnostico' || s === 'wf_orcamento' || s === 'wf_liberado') {
    return 'proposta';
  }
  if (s.includes('exec') || s.includes('manut') || s.includes('test') || s === 'wf_execucao' || s === 'wf_testes') {
    return 'execucao';
  }
  if (s.includes('final') || s.includes('podio') || s.includes('pód') || s.includes('st6') || s === 'wf_finalizado') {
    return 'finalizado';
  }

  return 'proposta';
}

export const CometKanbanView: React.FC<CometKanbanViewProps> = ({
  vehicles,
  onSelectVehicle,
  onMoveStage,
  onOpenRealOS,
  isLightMode = false,
}) => {
  const { data, updateOSStatus } = useApp();
  const [draggedVehicleId, setDraggedVehicleId] = useState<string | null>(null);
  const [dragOverStageId, setDragOverStageId] = useState<string | null>(null);
  const [collapsedStages, setCollapsedStages] = useState<Record<string, boolean>>({});

  // Build list of all workflow stages mirroring CarControl
  const allStages = useMemo(() => {
    const list = [...(data.workflowStages || [])].sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
    
    // Ensure 'standby' is present if not already in list
    const hasStandby = list.some(s => s.id === 'standby');
    if (!hasStandby) {
      list.splice(list.findIndex(s => s.id === 'wf_execucao') + 1 || list.length - 2, 0, {
        id: 'standby',
        label: 'Stand By / Peças',
        color: 'red-500',
        order: 5.5
      });
    }

    return list.map(stage => {
      const category = classifyStageCategory(stage.id);
      return {
        ...stage,
        category,
        colorTheme: CATEGORY_THEMES[category]
      };
    });
  }, [data.workflowStages]);

  // Helper to map vehicle to specific workflow stage ID
  const getVehicleStageId = (v: CometVehicle): string => {
    if (v.stage === 'standby') return 'standby';
    if (v.stage === 'wf_agendamento') return 'wf_agendamento';
    if (v.stage === 'wf_checkin' || v.stage === 'entrada') return 'wf_checkin';
    if (v.stage === 'wf_diagnostico' || v.stage === 'diagnostico') return 'wf_diagnostico';
    if (v.stage === 'wf_orcamento' || v.stage === 'orcamento') return 'wf_orcamento';
    if (v.stage === 'wf_liberado') return 'wf_liberado';
    if (v.stage === 'wf_execucao' || v.stage === 'execucao') return 'wf_execucao';
    if (v.stage === 'wf_testes') return 'wf_testes';
    if (v.stage === 'wf_finalizado' || v.stage === 'podio' || v.stage === 'st6' || v.stage === 'finalizacao') return 'wf_finalizado';
    if (v.stage === 'wf_cancelado') return 'wf_cancelado';
    return v.stage;
  };

  // Auto-collapse empty columns by default (mirroring CarControl)
  useEffect(() => {
    setCollapsedStages(prev => {
      let changed = false;
      const next = { ...prev };
      allStages.forEach(stage => {
        if (next[stage.id] === undefined) {
          const count = vehicles.filter(v => getVehicleStageId(v) === stage.id).length;
          if (count === 0) {
            next[stage.id] = true;
            changed = true;
          }
        }
      });
      return changed ? next : prev;
    });
  }, [allStages, vehicles]);

  const toggleCollapse = (stageId: string) => {
    setCollapsedStages(prev => ({ ...prev, [stageId]: !prev[stageId] }));
  };

  const expandAll = () => {
    const next: Record<string, boolean> = {};
    allStages.forEach(s => { next[s.id] = false; });
    setCollapsedStages(next);
  };

  const collapseEmpty = () => {
    const next: Record<string, boolean> = {};
    allStages.forEach(stage => {
      const count = vehicles.filter(v => getVehicleStageId(v) === stage.id).length;
      next[stage.id] = count === 0;
    });
    setCollapsedStages(next);
  };

  const handleDragStart = (e: React.DragEvent, vehicleId: string) => {
    e.dataTransfer.setData('text/plain', vehicleId);
    e.dataTransfer.effectAllowed = 'move';
    setDraggedVehicleId(vehicleId);
  };

  const handleDragEnd = () => {
    setDraggedVehicleId(null);
    setDragOverStageId(null);
  };

  const handleDragOver = (e: React.DragEvent, stageId: string) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
    if (dragOverStageId !== stageId) {
      setDragOverStageId(stageId);
    }
  };

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
  };

  const handleDrop = (e: React.DragEvent, targetStageId: string) => {
    e.preventDefault();
    const vehicleId = e.dataTransfer.getData('text/plain') || draggedVehicleId;
    if (!vehicleId) return;

    const vehicle = vehicles.find(v => v.id === vehicleId);
    if (!vehicle) return;

    // RULE ENFORCEMENT: Dropping into EXECUÇÃO requires Farol VERDE (Liberado)!
    if (targetStageId === 'wf_execucao' || targetStageId === 'execucao') {
      const isLiberado = vehicle.stage === 'wf_liberado' || vehicle.isLiberado || vehicle.semaphoro === 'green';
      if (!isLiberado) {
        cometAudio.playBrakingSound();
        toast.error(`⛔ FAROL VERMELHO! O veículo #${vehicle.osNumber} está na Proposta e NÃO foi Liberado. Acenda o Farol Verde (Liberado) para enviar aos Boxes.`);
        setDraggedVehicleId(null);
        setDragOverStageId(null);
        return;
      }
    }

    onMoveStage(vehicleId, targetStageId as VehicleStage);
    setDraggedVehicleId(null);
    setDragOverStageId(null);
  };

  // Sub-status badge display
  const getSubStatusLabel = (v: CometVehicle) => {
    if (v.stage === 'wf_agendamento') return { label: 'Agendado', color: 'bg-blue-950 text-blue-300 border-blue-800' };
    if (v.stage === 'wf_checkin' || v.stage === 'entrada') return { label: 'Check-in', color: 'bg-blue-950 text-blue-300 border-blue-800' };
    if (v.stage === 'wf_diagnostico' || v.stage === 'diagnostico') return { label: 'Diagnóstico', color: 'bg-yellow-950 text-yellow-300 border-yellow-800' };
    if (v.stage === 'wf_orcamento' || v.stage === 'orcamento') return { label: 'Orçamento', color: 'bg-yellow-950 text-yellow-300 border-yellow-800' };
    if (v.stage === 'wf_liberado') return { label: 'Liberado 🟢', color: 'bg-emerald-950 text-emerald-300 border-emerald-700' };
    if (v.stage === 'wf_execucao' || v.stage === 'execucao') return { label: 'Em Execução (Box)', color: 'bg-orange-950 text-orange-300 border-orange-800' };
    if (v.stage === 'wf_testes') return { label: 'Testes de Pista', color: 'bg-teal-950 text-teal-300 border-teal-800' };
    if (v.stage === 'standby') return { label: 'Stand By / Peças', color: 'bg-red-950 text-red-300 border-red-800' };
    if (v.stage === 'wf_finalizado' || v.stage === 'podio') return { label: 'Pódio 🏆', color: 'bg-emerald-950 text-emerald-300 border-emerald-800' };
    if (v.stage === 'wf_cancelado') return { label: 'Cancelado ❌', color: 'bg-red-950 text-red-300 border-red-800' };
    return { label: String(v.stage), color: 'bg-slate-900 text-slate-300 border-slate-700' };
  };

  return (
    <div className="space-y-3 select-none">
      {/* Top Bar for Kanban Controls & Category Color Legend */}
      <div className="flex flex-wrap items-center justify-between gap-3 p-2.5 rounded-xl border bg-slate-900/80 border-slate-800 text-xs">
        {/* Category Legend */}
        <div className="flex flex-wrap items-center gap-4">
          <span className="font-bold text-slate-400 text-[11px]">ETAPAS DO CARCONTROL:</span>
          <div className="flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-blue-500 shadow-[0_0_6px_#3b82f6]" />
            <span className="font-semibold text-blue-400">Entrada (Azul)</span>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-yellow-500 shadow-[0_0_6px_#eab308]" />
            <span className="font-semibold text-yellow-400">Proposta (Amarelo)</span>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-orange-500 shadow-[0_0_6px_#f97316]" />
            <span className="font-semibold text-orange-400">Execução (Laranja)</span>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-red-500 shadow-[0_0_6px_#ef4444]" />
            <span className="font-semibold text-red-400">Stand By (Vermelho)</span>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 shadow-[0_0_6px_#10b981]" />
            <span className="font-semibold text-emerald-400">Finalização (Verde)</span>
          </div>
        </div>

        {/* Column Expand / Collapse Controls */}
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={expandAll}
            className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-300 font-bold text-[11px] transition-all flex items-center gap-1 cursor-pointer"
            title="Expandir todas as colunas do Kanban"
          >
            <Maximize2 className="w-3 h-3 text-amber-400" />
            <span>Expandir Todas</span>
          </button>
          <button
            type="button"
            onClick={collapseEmpty}
            className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-300 font-bold text-[11px] transition-all flex items-center gap-1 cursor-pointer"
            title="Recolher colunas sem veículos (Espelho CarControl)"
          >
            <Minimize2 className="w-3 h-3 text-amber-400" />
            <span>Recolher Vazias</span>
          </button>
        </div>
      </div>

      {/* Main Kanban Columns Grid */}
      <div className="flex gap-3 overflow-x-auto pb-4 items-start min-h-[500px] scrollbar-thin">
        {allStages.map((stage) => {
          const stageVehicles = vehicles.filter(v => getVehicleStageId(v) === stage.id);
          const isCollapsed = !!collapsedStages[stage.id];
          const isHovered = dragOverStageId === stage.id;
          const theme = stage.colorTheme;

          // Collapsed Slim Bar View (Exact mirror of CarControl)
          if (isCollapsed) {
            return (
              <div
                key={stage.id}
                onDragOver={(e) => handleDragOver(e, stage.id)}
                onDragLeave={handleDragLeave}
                onDrop={(e) => handleDrop(e, stage.id)}
                onClick={() => toggleCollapse(stage.id)}
                className={`flex-shrink-0 w-[48px] min-h-[460px] rounded-2xl border p-2 flex flex-col items-center justify-between transition-all cursor-pointer shadow-lg group ${
                  theme.collapsedBg
                } ${isHovered ? 'border-amber-400 scale-[1.02] bg-amber-500/10' : theme.border}`}
                title={`Expandir etapa: ${stage.label}`}
              >
                {/* Header button icon */}
                <div className="flex flex-col items-center gap-2">
                  <div className="p-1.5 rounded-lg bg-slate-900/80 border border-slate-700 text-amber-400 group-hover:bg-amber-500 group-hover:text-black transition-colors">
                    <ChevronRight className="w-3.5 h-3.5" />
                  </div>
                  <span className={`w-2.5 h-2.5 rounded-full ${theme.dotColor}`} />
                </div>

                {/* Rotated Label */}
                <div className="flex-1 flex items-center justify-center my-6">
                  <span className={`font-black text-[11px] uppercase tracking-[0.18em] whitespace-nowrap -rotate-90 origin-center ${theme.text} group-hover:text-white transition-colors`}>
                    {stage.label}
                  </span>
                </div>

                {/* Vehicle Count Badge */}
                <span className={`font-mono font-black text-xs px-2 py-0.5 rounded-md border ${theme.badgeBg}`}>
                  {stageVehicles.length}
                </span>
              </div>
            );
          }

          // Full Expanded Column View
          return (
            <div
              key={stage.id}
              onDragOver={(e) => handleDragOver(e, stage.id)}
              onDragLeave={handleDragLeave}
              onDrop={(e) => handleDrop(e, stage.id)}
              className={`flex-shrink-0 w-[260px] min-h-[460px] rounded-2xl border p-3 flex flex-col transition-all shadow-xl ${
                isLightMode
                  ? isHovered ? 'bg-amber-100/90 border-amber-400 scale-[1.01]' : 'bg-slate-200/80 border-slate-300'
                  : isHovered ? 'bg-amber-500/10 border-amber-400 scale-[1.01]' : 'bg-[#0b1329] border-slate-800/90'
              }`}
            >
              {/* Column Header */}
              <div className={`p-2.5 rounded-xl border mb-3 flex items-center justify-between ${theme.badgeBg}`}>
                <div className="flex items-center gap-2 truncate">
                  <button
                    type="button"
                    onClick={() => toggleCollapse(stage.id)}
                    className="p-1 hover:bg-slate-800 rounded-md transition-colors text-slate-400 hover:text-white cursor-pointer"
                    title="Recolher esta coluna"
                  >
                    <ChevronLeft className="w-3.5 h-3.5" />
                  </button>
                  <span className={`w-2.5 h-2.5 rounded-full ${theme.dotColor}`} />
                  <span className={`text-xs font-black uppercase tracking-wider truncate ${theme.text}`}>
                    {stage.label}
                  </span>
                </div>

                <span className={`font-mono font-black px-2 py-0.5 rounded-md text-xs border shadow-inner ${
                  isLightMode ? 'bg-white border-slate-300 text-slate-800' : 'bg-slate-950 border-slate-800 text-white'
                }`}>
                  {stageVehicles.length}
                </span>
              </div>

              {/* Cards List Body */}
              <div className="space-y-3 flex-1 overflow-y-auto min-h-[380px] scrollbar-thin pr-0.5">
                {stageVehicles.map((v) => {
                  const isBeingDragged = draggedVehicleId === v.id;
                  const subTag = getSubStatusLabel(v);
                  const isLiberado = v.stage === 'wf_liberado' || v.isLiberado || v.semaphoro === 'green';

                  return (
                    <div
                      key={v.id}
                      draggable
                      onDragStart={(e) => handleDragStart(e, v.id)}
                      onDragEnd={handleDragEnd}
                      onClick={() => onSelectVehicle(v)}
                      className={`border rounded-xl p-3 cursor-grab active:cursor-grabbing hover:border-amber-500 transition-all shadow-md group space-y-2.5 ${
                        isLightMode
                          ? isBeingDragged ? 'opacity-30 border-dashed border-amber-500 bg-white' : 'bg-white border-slate-200 text-slate-800'
                          : isBeingDragged ? 'opacity-30 border-dashed border-amber-500 bg-slate-900' : 'bg-slate-900/90 border-slate-800/90 text-slate-100'
                      }`}
                    >
                      {/* OS Tag & Placa */}
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-1.5">
                          <GripVertical className="w-3.5 h-3.5 text-slate-400" />
                          <span className="font-mono font-black text-xs text-amber-500">
                            OS-{v.osNumber}
                          </span>
                        </div>
                        <span className={`font-mono font-extrabold text-xs px-2 py-0.5 rounded-md border shadow-inner ${
                          isLightMode ? 'bg-slate-100 border-slate-300 text-slate-900' : 'bg-slate-950 border-slate-800 text-white'
                        }`}>
                          {v.placa}
                        </span>
                      </div>

                      {/* Modelo & Cliente */}
                      <div>
                        <div className={`text-xs font-bold truncate ${isLightMode ? 'text-slate-900' : 'text-slate-100'}`}>
                          {v.modelo}
                        </div>
                        <div className={`text-[11px] flex items-center gap-1 mt-0.5 ${isLightMode ? 'text-slate-600' : 'text-slate-400'}`}>
                          <User className="w-3 h-3 text-cyan-500" />
                          <span className="truncate">{v.cliente}</span>
                        </div>
                      </div>

                      {/* Sub-status Tag */}
                      <div className="flex items-center justify-between gap-1 text-[10px]">
                        <span className={`px-2 py-0.5 rounded-md border font-semibold ${subTag.color}`}>
                          {subTag.label}
                        </span>
                        {v.mecanicoNome && v.mecanicoNome !== 'Não atribuído' && (
                          <span className={`font-mono truncate text-[10px] flex items-center gap-1 ${isLightMode ? 'text-slate-600' : 'text-slate-400'}`}>
                            <Wrench className="w-2.5 h-2.5 text-amber-500" />
                            {v.mecanicoNome.split(' ')[0]}
                          </span>
                        )}
                      </div>

                      {/* Progress Bar */}
                      <div className="flex items-center gap-2">
                        <div className={`flex-1 h-1.5 rounded-full overflow-hidden border ${
                          isLightMode ? 'bg-slate-100 border-slate-200' : 'bg-slate-950 border-slate-800'
                        }`}>
                          <div 
                            className="bg-gradient-to-r from-amber-500 to-orange-500 h-full transition-all duration-300"
                            style={{ width: `${v.progress}%` }}
                          />
                        </div>
                        <span className="text-[10px] font-mono font-bold text-amber-500">
                          {v.progress}%
                        </span>
                      </div>

                      {/* --- PROPOSTA FAROL (SEMÁFORO) CONTROL BAR --- */}
                      {(stage.category === 'proposta' || stage.id === 'wf_liberado' || stage.id === 'wf_orcamento') && (
                        <div className="pt-2 border-t border-slate-800/80 space-y-1.5">
                          {isLiberado ? (
                            <div className="bg-emerald-950/80 border border-emerald-500/60 rounded-lg p-1.5 flex items-center justify-between text-[11px] font-bold text-emerald-300 shadow-sm">
                              <div className="flex items-center gap-1.5">
                                <span className="w-2.5 h-2.5 rounded-full bg-emerald-400 animate-ping" />
                                <span>FAROL VERDE 🟢</span>
                              </div>
                              <button
                                onClick={(e) => {
                                  e.stopPropagation();
                                  cometAudio.playRaceStart();
                                  onMoveStage(v.id, 'wf_execucao');
                                  toast.success(`🏎️ Veículo #${v.osNumber} enviado para os BOXES (Execução)!`);
                                }}
                                className="bg-emerald-500 hover:bg-emerald-400 text-slate-950 px-2 py-0.5 rounded font-black text-[10px] uppercase tracking-wider transition-all flex items-center gap-1 cursor-pointer"
                                title="Avançar para os Boxes"
                              >
                                <span>Ir pro Box</span>
                                <ArrowRight className="w-3 h-3" />
                              </button>
                            </div>
                          ) : (
                            <div className="bg-red-950/80 border border-red-500/60 rounded-lg p-1.5 flex items-center justify-between text-[11px] font-bold text-red-300 shadow-sm">
                              <div className="flex items-center gap-1.5">
                                <span className="w-2.5 h-2.5 rounded-full bg-red-500 animate-pulse" />
                                <span>FAROL VERMELHO 🔴</span>
                              </div>
                              <button
                                onClick={(e) => {
                                  e.stopPropagation();
                                  cometAudio.playRaceStart();
                                  updateOSStatus(v.id, 'wf_liberado', 'Aprovado e Liberado com Farol Verde');
                                  toast.success(`🟢 FAROL VERDE ACESO! Veículo #${v.osNumber} LIBERADO com sucesso!`);
                                }}
                                className="bg-emerald-500 hover:bg-emerald-400 text-slate-950 px-2 py-0.5 rounded font-black text-[10px] uppercase tracking-wider transition-all flex items-center gap-1 shadow cursor-pointer"
                                title="Acender Farol Verde para liberar o carro para os Boxes"
                              >
                                <span>Liberar 🟢</span>
                              </button>
                            </div>
                          )}
                        </div>
                      )}

                      {/* Action Button: Abrir OS Completa */}
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          if (onOpenRealOS) {
                            onOpenRealOS(v.id);
                          } else {
                            onSelectVehicle(v);
                          }
                        }}
                        className="w-full mt-1 py-1.5 px-2 bg-slate-950 hover:bg-amber-500 hover:text-slate-950 border border-slate-800 hover:border-amber-400 text-amber-400 rounded-lg text-[10px] font-bold tracking-wider uppercase flex items-center justify-center gap-1.5 transition-all shadow-sm cursor-pointer"
                        title="Abrir detalhes completos da OS no sistema CarControl"
                      >
                        <ExternalLink className="w-3 h-3" />
                        <span>Abrir OS Completa</span>
                      </button>
                    </div>
                  );
                })}

                {stageVehicles.length === 0 && (
                  <div className={`text-xs text-slate-500 text-center italic py-16 border border-dashed rounded-xl transition-colors ${
                    isHovered ? 'border-amber-400 text-amber-300 font-bold bg-amber-500/5' : 'border-slate-800/80'
                  }`}>
                    {isHovered ? 'Solte aqui para mover' : 'Nenhum veículo nesta etapa'}
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
