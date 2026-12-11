import React, { useState, useRef, useEffect, useMemo } from 'react';
import { Sun, CloudRain, Moon, Sunset, ZoomIn, ZoomOut, RefreshCw, Sparkles, CheckCircle, Clock, Volume2, Flame, AlertTriangle, Trophy, Calendar, Wrench, ShieldCheck, ArrowRight, Play, Maximize2, Minimize2, Eye, Compass, X } from 'lucide-react';
import { CometVehicle, CometMechanic, TelemetryEvent, WeatherMode, VehicleStage } from '@/types/cometRace';
import { cometAudio } from '@/utils/cometAudio';
import { toast } from 'sonner';
import { CometCircuit3DCanvas } from './CometCircuit3DCanvas';

interface CometCircuitCanvasProps {
  vehicles: CometVehicle[];
  onSelectVehicle: (vehicle: CometVehicle) => void;
  onMoveStage?: (vehicleId: string, newStage: VehicleStage, targetBoxSlot?: string) => void;
  onCancelScheduled?: (vehicle: CometVehicle) => void;
  onOpenAgenda?: (vehicle: CometVehicle) => void;
  onNewAgendamento?: () => void;
  isSimulating: boolean;
  onToggleSimulation?: () => void;
  weather: WeatherMode;
  setWeather: (w: WeatherMode) => void;
  isLightMode?: boolean;
  soundEnabled?: boolean;
  onToggleSound?: () => void;
  mechanics?: CometMechanic[];
  onAddTelemetryEvent?: (event: Omit<TelemetryEvent, 'id' | 'hora'>) => void;
  isExpandedView?: boolean;
  onToggleExpandView?: () => void;
}

export interface StageFocusConfig {
  key: string;
  name: string;
  shortName: string;
  icon: string;
  color: string;
  borderColor: string;
  badgeClass: string;
  targetX: number;
  targetY: number;
  zoomLevel: number;
  stageFilter: (v: CometVehicle) => boolean;
}

export const STAGE_FOCUS_CONFIGS: Record<string, StageFocusConfig> = {
  wf_agendamento: {
    key: 'wf_agendamento',
    name: 'Estacionamento • Agendados',
    shortName: 'Agendados',
    icon: '🅿️',
    color: '#38bdf8',
    borderColor: '#0284c7',
    badgeClass: 'bg-cyan-500/20 text-cyan-300 border-cyan-500/40',
    targetX: 250,
    targetY: 90,
    zoomLevel: 1.85,
    stageFilter: v => v.stage === 'wf_agendamento'
  },
  wf_checkin: {
    key: 'wf_checkin',
    name: '1. Entrada • Check-in',
    shortName: '1. Entrada',
    icon: '🏁',
    color: '#06b6d4',
    borderColor: '#0891b2',
    badgeClass: 'bg-cyan-500/20 text-cyan-300 border-cyan-500/40',
    targetX: 180,
    targetY: 360,
    zoomLevel: 1.85,
    stageFilter: v => v.stage === 'wf_checkin' || v.stage === 'entrada'
  },
  wf_diagnostico: {
    key: 'wf_diagnostico',
    name: '2. Diagnóstico • Scanner',
    shortName: '2. Diagnóstico',
    icon: '🔍',
    color: '#0ea5e9',
    borderColor: '#0284c7',
    badgeClass: 'bg-sky-500/20 text-sky-300 border-sky-500/40',
    targetX: 580,
    targetY: 200,
    zoomLevel: 1.85,
    stageFilter: v => v.stage === 'wf_diagnostico' || v.stage === 'diagnostico'
  },
  wf_orcamento: {
    key: 'wf_orcamento',
    name: '3. Orçamento • Aprovação',
    shortName: '3. Orçamento',
    icon: '📋',
    color: '#eab308',
    borderColor: '#ca8a04',
    badgeClass: 'bg-yellow-500/20 text-yellow-300 border-yellow-500/40',
    targetX: 980,
    targetY: 200,
    zoomLevel: 1.85,
    stageFilter: v => v.stage === 'wf_orcamento' || v.stage === 'orcamento' || v.stage === 'wf_liberado'
  },
  wf_execucao: {
    key: 'wf_execucao',
    name: '4. Execução • Pit Bays (Boxes)',
    shortName: '4. Boxes',
    icon: '🛠️',
    color: '#f97316',
    borderColor: '#ea580c',
    badgeClass: 'bg-orange-500/20 text-orange-300 border-orange-500/40',
    targetX: 750,
    targetY: 375,
    zoomLevel: 1.75,
    stageFilter: v => v.stage === 'wf_execucao' || v.stage === 'execucao'
  },
  wf_testes: {
    key: 'wf_testes',
    name: '5. Testes de Pista • Validação',
    shortName: '5. Testes',
    icon: '⚙️',
    color: '#a855f7',
    borderColor: '#9333ea',
    badgeClass: 'bg-purple-500/20 text-purple-300 border-purple-500/40',
    targetX: 1430,
    targetY: 390,
    zoomLevel: 1.85,
    stageFilter: v => v.stage === 'wf_testes'
  },
  standby: {
    key: 'standby',
    name: '6. Stand By • Aguardando / Peça',
    shortName: '6. Stand By',
    icon: '⚠️',
    color: '#ef4444',
    borderColor: '#dc2626',
    badgeClass: 'bg-rose-500/20 text-rose-300 border-rose-500/40',
    targetX: 140,
    targetY: 600,
    zoomLevel: 1.85,
    stageFilter: v => v.stage === 'standby'
  },
  wf_finalizado: {
    key: 'wf_finalizado',
    name: '7. Finalização • Pódio & Entrega',
    shortName: '7. Pódio',
    icon: '🏆',
    color: '#10b981',
    borderColor: '#059669',
    badgeClass: 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40',
    targetX: 860,
    targetY: 580,
    zoomLevel: 1.75,
    stageFilter: v => v.stage === 'wf_finalizado' || v.stage === 'podio' || v.stage === 'finalizacao' || v.stage === 'wf_cancelado'
  }
};

export const CometCircuitCanvas: React.FC<CometCircuitCanvasProps> = ({
  vehicles,
  onSelectVehicle,
  onMoveStage,
  onCancelScheduled,
  onOpenAgenda,
  onNewAgendamento,
  isSimulating,
  onToggleSimulation,
  weather,
  setWeather,
  isLightMode = false,
  soundEnabled = true,
  onToggleSound,
  mechanics = [],
  onAddTelemetryEvent,
  isExpandedView = false,
  onToggleExpandView,
}) => {
  const [zoom, setZoom] = useState<number>(1);
  const [panOffset, setPanOffset] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [focusedStage, setFocusedStage] = useState<string | null>(null);
  const [is3DMode, setIs3DMode] = useState<boolean>(() => {
    const saved = localStorage.getItem('comet_race_3d_mode');
    return saved === null ? true : saved === 'true';
  });

  useEffect(() => {
    localStorage.setItem('comet_race_3d_mode', String(is3DMode));
  }, [is3DMode]);

  const [boxCount, setBoxCount] = useState<number>(() => {
    const saved = Number(localStorage.getItem('comet_race_box_count') || '5');
    return Number.isFinite(saved) && saved >= 5 && saved <= 20 ? saved : 5;
  });

  const handleChangeBoxCount = (nextCount: number) => {
    const clamped = Math.max(5, Math.min(20, nextCount));
    setBoxCount(clamped);
    localStorage.setItem('comet_race_box_count', String(clamped));
  };
  const [hoveredVehicle, setHoveredVehicle] = useState<CometVehicle | null>(null);
  const [podiumModalTier, setPodiumModalTier] = useState<'ouro' | 'prata' | 'bronze' | null>(null);
  const [bouncingTier, setBouncingTier] = useState<'ouro' | 'prata' | 'bronze' | null>(null);
  const prevFinishedCountRef = useRef<number>(0);

  // Drag and Drop State
  const [draggedVehicle, setDraggedVehicle] = useState<CometVehicle | null>(null);
  const [dragPos, setDragPos] = useState<{ x: number; y: number } | null>(null);
  const [hoveredStageTarget, setHoveredStageTarget] = useState<VehicleStage | null>(null);
  const svgRef = useRef<SVGSVGElement | null>(null);

  // Touch State for 2-finger Pinch Zoom and Pan on Mobile/Tablet
  const touchStateRef = useRef<{
    dist: number;
    zoom: number;
    pan: { x: number; y: number };
    center: { x: number; y: number };
  } | null>(null);

  const triggerTrophyBounce = (tier: 'ouro' | 'prata' | 'bronze') => {
    setBouncingTier(tier);
    setTimeout(() => {
      setBouncingTier(null);
    }, 5000);
  };

  // Watch for newly finished vehicles to trigger 5-second bounce celebration
  useEffect(() => {
    const currentFinished = vehicles.filter(v => 
      v.stage === 'wf_finalizado' || v.stage === 'podio' || v.stage === 'st6' || v.progress === 100
    );
    if (currentFinished.length > prevFinishedCountRef.current && prevFinishedCountRef.current > 0) {
      const latest = currentFinished[currentFinished.length - 1];
      let tier: 'ouro' | 'prata' | 'bronze' = 'ouro';
      if (latest?.hasRetrabalho || (latest?.tempoMinutos && latest.tempoMinutos > 120)) {
        tier = 'bronze';
      } else if (latest?.tempoMinutos && latest.tempoMinutos > 75) {
        tier = 'prata';
      }
      triggerTrophyBounce(tier);
    }
    prevFinishedCountRef.current = currentFinished.length;
  }, [vehicles]);

  // Helper to filter finished vehicles for Podium Modal
  const getFinishedVehiclesByTier = (tier: 'ouro' | 'prata' | 'bronze') => {
    const finished = vehicles.filter(v => 
      v.stage === 'wf_finalizado' || 
      v.stage === 'podio' || 
      v.stage === 'st6' || 
      v.progress === 100
    );

    return finished.filter(v => {
      let vTier: 'ouro' | 'prata' | 'bronze' = 'ouro';
      if (v.hasRetrabalho || (v.tempoMinutos && v.tempoMinutos > 120)) {
        vTier = 'bronze';
      } else if (v.tempoMinutos && v.tempoMinutos > 75) {
        vTier = 'prata';
      }
      return vTier === tier;
    });
  };

  // Helper to format service time
  const formatTempoTotal = (minutos?: number) => {
    if (!minutos || minutos <= 0) return '45 min';
    const hrs = Math.floor(minutos / 60);
    const mins = minutos % 60;
    if (hrs === 0) return `${mins} min`;
    if (mins === 0) return `${hrs}h`;
    return `${hrs}h ${mins}m`;
  };

  // Helper to format date and time for parking lot vehicle card
  const formatVehicleDateAndHour = (veh: CometVehicle): string => {
    if (veh.dataHora) return veh.dataHora;
    if (veh.dataAgendamentoFormatada) return veh.dataAgendamentoFormatada;
    if (veh.entrandoTimestamp && veh.entrandoTimestamp.includes('/')) {
      return veh.entrandoTimestamp;
    }
    const today = new Date();
    const dia = String(today.getDate()).padStart(2, '0');
    const mes = String(today.getMonth() + 1).padStart(2, '0');
    const timeStr = veh.entrandoTimestamp || '09:00';
    return `${dia}/${mes} ${timeStr}`;
  };

  // Helper to parse date/time into timestamp for sorting scheduled vehicles
  const getVehicleScheduledTimestamp = (veh: CometVehicle): number => {
    if (veh.dataHora) {
      const match = veh.dataHora.match(/(\d{2})\/(\d{2})\s+(\d{2}):(\d{2})/);
      if (match) {
        const [, dia, mes, hora, min] = match;
        const year = new Date().getFullYear();
        return new Date(year, Number(mes) - 1, Number(dia), Number(hora), Number(min)).getTime();
      }
      const iso = new Date(veh.dataHora);
      if (!isNaN(iso.getTime())) return iso.getTime();
    }
    if (veh.entrandoTimestamp) {
      const match = veh.entrandoTimestamp.match(/(\d{2}):(\d{2})/);
      if (match) {
        const today = new Date();
        today.setHours(Number(match[1]), Number(match[2]), 0, 0);
        return today.getTime();
      }
    }
    return 0;
  };

  // Scheduled vehicles sorted ascending
  const scheduledVehiclesAll = vehicles.filter(v => v.stage === 'wf_agendamento');
  const sortedScheduledVehicles = [...scheduledVehiclesAll].sort(
    (a, b) => getVehicleScheduledTimestamp(a) - getVehicleScheduledTimestamp(b)
  );

  // Limit to 4 vehicles for parking lot
  const visibleScheduledVehicles = sortedScheduledVehicles.slice(0, 4);

  // Zoom control handlers
  const handleZoomIn = () => {
    setFocusedStage(null);
    setZoom(prev => Math.min(prev + 0.2, 2.5));
  };
  const handleZoomOut = () => {
    setFocusedStage(null);
    setZoom(prev => Math.max(prev - 0.2, 0.75));
  };
  const handleResetZoom = () => {
    setFocusedStage(null);
    setZoom(1);
    setPanOffset({ x: 0, y: 0 });
    cometAudio.playPitWrenchSound();
  };

  // Stage Spotlight Focus Handler
  const handleToggleStageFocus = (stageKey: string) => {
    if (focusedStage === stageKey) {
      // Re-click on same stage: Reset to full track!
      setFocusedStage(null);
      setZoom(1);
      setPanOffset({ x: 0, y: 0 });
      cometAudio.playPitWrenchSound();
      toast.info('🏁 Visão panorâmica da pista restaurada.');
    } else {
      const cfg = STAGE_FOCUS_CONFIGS[stageKey];
      if (!cfg) return;

      const countInStage = vehicles.filter(cfg.stageFilter).length;
      setFocusedStage(stageKey);
      setZoom(cfg.zoomLevel);
      setPanOffset({
        x: 790 - cfg.targetX,
        y: 360 - cfg.targetY
      });
      cometAudio.playEngineRev();
      toast.success(`🔍 Foco em: ${cfg.name}`, {
        description: `${countInStage} veículo(s) nesta etapa. Toque novamente para voltar à pista total.`
      });
    }
  };

  // Convert Mouse/Touch client event to SVG 1580x720 coordinates with inverse zoom & pan calculation
  const getSVGCoordinates = (clientX: number, clientY: number) => {
    if (!svgRef.current) return { x: 0, y: 0 };
    const rect = svgRef.current.getBoundingClientRect();
    const rawX = ((clientX - rect.left) / rect.width) * 1580;
    const rawY = ((clientY - rect.top) / rect.height) * 720;
    
    // Inverse transform of the g element around (790, 360)
    const cx = 790;
    const cy = 360;
    const unscaledX = (rawX - cx) / zoom + cx - panOffset.x;
    const unscaledY = (rawY - cy) / zoom + cy - panOffset.y;
    return { x: unscaledX, y: unscaledY };
  };

  // Determine stage based on SVG drop coordinates
  const getStageFromCoordinates = (x: number, y: number): VehicleStage => {
    // 1. Estacionamento Agendados (Top Left - Completely Outside Track)
    if (x < 480 && y < 155) return 'wf_agendamento';
    // 2. Check-in / Entrada (Left Curve Outside Track)
    if (x < 280 && y >= 155 && y < 480) return 'wf_checkin';
    // 3. Diagnóstico (Top Left Straight)
    if (x >= 400 && x < 750 && y < 270) return 'wf_diagnostico';
    // 4. Orçamento (Top Right Straight)
    if (x >= 750 && x < 1320 && y < 270) return 'wf_orcamento';
    // 5. Execução (Boxes / Pit Bays in Center)
    if (x >= 360 && x < 1180 && y >= 270 && y < 470) return 'wf_execucao';
    // 6. Testes (Right Curve)
    if (x >= 1320 && y >= 220 && y < 550) return 'wf_testes';
    // 7. Stand By / Quebrados (Bottom Left Outside)
    if (x < 360 && y >= 480) return 'standby';
    // 8. Finalizado & Pódio (Bottom Straight)
    if (x >= 360 && y >= 470) return 'wf_finalizado';

    return 'wf_execucao';
  };

  // When dragging begins on a car: Automatically reset zoom to 100% full view so user can move freely across the whole circuit!
  const handlePointerDown = (e: React.PointerEvent, vehicle: CometVehicle) => {
    e.stopPropagation();
    if (focusedStage || zoom > 1.05) {
      setFocusedStage(null);
      setZoom(1);
      setPanOffset({ x: 0, y: 0 });
    }
    const coords = getSVGCoordinates(e.clientX, e.clientY);
    setDraggedVehicle(vehicle);
    setDragPos(coords);
    (e.target as HTMLElement).setPointerCapture(e.pointerId);
  };

  const handlePointerMove = (e: React.PointerEvent) => {
    if (!draggedVehicle) return;
    const coords = getSVGCoordinates(e.clientX, e.clientY);
    setDragPos(coords);
    const targetStage = getStageFromCoordinates(coords.x, coords.y);
    setHoveredStageTarget(targetStage);
  };

  const handlePointerUp = (e: React.PointerEvent) => {
    if (draggedVehicle && dragPos) {
      const targetStage = getStageFromCoordinates(dragPos.x, dragPos.y);
      if (onMoveStage && targetStage !== draggedVehicle.stage) {
        // Enforce Farol Vermelho rule if target is execucao
        if (targetStage === 'execucao' || targetStage === 'wf_execucao') {
          const isLiberado = draggedVehicle.stage === 'wf_liberado' || draggedVehicle.isLiberado || draggedVehicle.semaphoro === 'green';
          if (!isLiberado) {
            cometAudio.playBrakingSound();
            toast.error(`⛔ FAROL VERMELHO! O veículo #${draggedVehicle.osNumber} está na Proposta e NÃO foi Liberado. Acenda o Farol Verde (Liberado) para ir aos Boxes.`);
            setDraggedVehicle(null);
            setDragPos(null);
            setHoveredStageTarget(null);
            return;
          }
        }

        onMoveStage(draggedVehicle.id, targetStage);
        if (targetStage === 'execucao' || targetStage === 'wf_execucao') {
          cometAudio.playEngineRev();
        } else if (targetStage === 'standby') {
          cometAudio.playBrakingSound();
        } else if (targetStage === 'wf_finalizado' || targetStage === 'podio' || targetStage === 'finalizacao') {
          cometAudio.playPitWrenchSound();
          let tier: 'ouro' | 'prata' | 'bronze' = 'ouro';
          if (draggedVehicle.hasRetrabalho || (draggedVehicle.tempoMinutos && draggedVehicle.tempoMinutos > 120)) {
            tier = 'bronze';
          } else if (draggedVehicle.tempoMinutos && draggedVehicle.tempoMinutos > 75) {
            tier = 'prata';
          }
          triggerTrophyBounce(tier);
        } else {
          cometAudio.playPitWrenchSound();
        }
      }
    }
    setDraggedVehicle(null);
    setDragPos(null);
    setHoveredStageTarget(null);
  };

  // Touch Pinch-to-Zoom & Pan Handlers (Mobile & Tablet)
  const handleTouchStart = (e: React.TouchEvent<SVGSVGElement>) => {
    if (e.touches.length === 2) {
      const t1 = e.touches[0];
      const t2 = e.touches[1];
      const dist = Math.hypot(t2.clientX - t1.clientX, t2.clientY - t1.clientY);
      const center = {
        x: (t1.clientX + t2.clientX) / 2,
        y: (t1.clientY + t2.clientY) / 2
      };
      touchStateRef.current = {
        dist,
        zoom,
        pan: { ...panOffset },
        center
      };
      if (focusedStage) setFocusedStage(null);
    }
  };

  const handleTouchMove = (e: React.TouchEvent<SVGSVGElement>) => {
    if (e.touches.length === 2 && touchStateRef.current && svgRef.current) {
      e.preventDefault();
      const t1 = e.touches[0];
      const t2 = e.touches[1];
      const dist = Math.hypot(t2.clientX - t1.clientX, t2.clientY - t1.clientY);
      const scaleFactor = dist / touchStateRef.current.dist;
      const newZoom = Math.max(0.75, Math.min(2.5, touchStateRef.current.zoom * scaleFactor));
      
      const center = {
        x: (t1.clientX + t2.clientX) / 2,
        y: (t1.clientY + t2.clientY) / 2
      };
      
      const rect = svgRef.current.getBoundingClientRect();
      const svgScale = 1580 / rect.width;
      const deltaX = (center.x - touchStateRef.current.center.x) * svgScale;
      const deltaY = (center.y - touchStateRef.current.center.y) * svgScale;
      
      setZoom(newZoom);
      setPanOffset({
        x: touchStateRef.current.pan.x + deltaX / newZoom,
        y: touchStateRef.current.pan.y + deltaY / newZoom
      });
    }
  };

  const handleTouchEnd = (e: React.TouchEvent<SVGSVGElement>) => {
    if (e.touches.length < 2) {
      touchStateRef.current = null;
    }
  };

  // Wheel zoom with Ctrl or Trackpad Pinch
  const handleWheel = (e: React.WheelEvent) => {
    if (e.ctrlKey || e.metaKey) {
      e.preventDefault();
      const delta = -e.deltaY * 0.003;
      setZoom(prev => Math.max(0.75, Math.min(2.5, prev + delta)));
    }
  };

  // Map vehicles to track coordinates with larger vehicle sizes and generous stagger spacing
  const getVehicleCoordinates = (vehicle: CometVehicle) => {
    if (!vehicle || !vehicle.id) {
      return { x: 200, y: 200, rotation: 0, labelPos: 'top' as const };
    }
    const st = vehicle.stage || 'wf_checkin';
    
    const sameStageVehicles = vehicles.filter(v => {
      if (st === 'wf_diagnostico' || st === 'diagnostico') return v.stage === 'wf_diagnostico' || v.stage === 'diagnostico';
      if (st === 'wf_orcamento' || st === 'orcamento' || st === 'wf_liberado') return v.stage === 'wf_orcamento' || v.stage === 'orcamento' || v.stage === 'wf_liberado';
      if (st === 'wf_execucao' || st === 'execucao') return v.stage === 'wf_execucao' || v.stage === 'execucao';
      if (st === 'wf_checkin' || st === 'entrada') return v.stage === 'wf_checkin' || v.stage === 'entrada';
      if (st === 'wf_finalizado' || st === 'podio' || st === 'finalizacao' || st === 'wf_cancelado') return v.stage === 'wf_finalizado' || v.stage === 'podio' || v.stage === 'finalizacao' || v.stage === 'wf_cancelado';
      return v.stage === st;
    });
    
    const idx = sameStageVehicles.findIndex(v => v.id === vehicle.id);
    const currIndex = idx >= 0 ? idx : 0;

    const lane = currIndex % 2; // 0 = faixa interna, 1 = faixa externa
    const row = Math.floor(currIndex / 2);
    const stagger = lane === 0 ? 30 : -30;

    // 0. AGENDAMENTO (Estacionamento de Agendados)
    if (st === 'wf_agendamento') {
      const slotX = 30 + (currIndex % 4) * 114;
      const slotY = 48 + Math.floor(currIndex / 4) * 42;
      return { x: slotX, y: slotY, rotation: 0, labelPos: 'bottom' as const, isParked: true };
    }

    // 1. ENTRADA (Check-in) - Subindo a pista esquerda
    if (st === 'wf_checkin' || st === 'entrada') {
      const baseX = lane === 0 ? 205 : 160;
      const baseY = 430 - (row * 82) - stagger;
      return { x: baseX, y: baseY, rotation: 270, labelPos: 'right' as const };
    }

    // 2. DIAGNÓSTICO - Reta superior esquerda
    if (st === 'wf_diagnostico' || st === 'diagnostico') {
      const baseX = 460 + (row * 96) + stagger;
      const baseY = lane === 0 ? 218 : 178;
      return { x: baseX, y: baseY, rotation: 0, labelPos: 'top' as const };
    }

    // 3. ORÇAMENTO & LIBERADO - Reta superior direita
    if (st === 'wf_orcamento' || st === 'orcamento' || st === 'wf_liberado') {
      const baseX = 880 + (row * 96) + stagger;
      const baseY = lane === 0 ? 218 : 178;
      return { x: baseX, y: baseY, rotation: 0, labelPos: 'top' as const };
    }

    // 4. EXECUÇÃO (Boxes / Pit Bays) - Elevadores do Box
    if (st === 'wf_execucao' || st === 'execucao') {
      const boxSlotIdx = currIndex % boxCount;
      const baseX = 460 + boxSlotIdx * 102;
      const baseY = 370;
      return { x: baseX, y: baseY, rotation: 0, labelPos: 'bottom' as const, isInsideBox: true };
    }

    // 5. TESTES DE PISTA - Curva direita
    if (st === 'wf_testes') {
      const baseX = lane === 0 ? 1435 : 1485;
      const baseY = 300 + (row * 82) + stagger;
      return { x: baseX, y: baseY, rotation: 90, labelPos: 'right' as const };
    }

    // 6. STAND BY - Quebrados com fumaça
    if (st === 'standby') {
      const baseX = lane === 0 ? 115 : 65;
      const baseY = 580 + (row * 52);
      return { x: baseX, y: baseY, rotation: 135, labelPos: 'right' as const, isBroken: true };
    }

    // 7. FINALIZAÇÃO & ENTREGA - Reta inferior
    if (st === 'wf_finalizado' || st === 'podio' || st === 'finalizacao' || st === 'wf_cancelado') {
      const baseX = 980 - (row * 96) - stagger;
      const baseY = lane === 0 ? 598 : 642;
      return { x: baseX, y: baseY, rotation: 180, labelPos: 'bottom' as const, isFinished: true };
    }

    return { x: 300 + (row * 65), y: 200, rotation: 0, labelPos: 'top' as const };
  };

  // Pit box definitions
  const pitBoxes = Array.from({ length: boxCount }).map((_, i) => ({
    id: `box-0${i + 1}`,
    number: `BOX 0${i + 1}`,
    x: 460 + i * 102,
    y: 370,
    especialidade: i === 0 ? 'Motor & Turbo' : i === 1 ? 'Suspensão & Freios' : i === 2 ? 'Injeção Eletrônica' : i === 3 ? 'Câmbio GT3' : i === 4 ? 'Elétrica & ECU' : 'Revisão Geral'
  }));

  // Handle Escape key to exit fullscreen expanded view mode or reset focus
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (focusedStage || zoom !== 1) {
          handleResetZoom();
        } else if (isExpandedView && onToggleExpandView) {
          onToggleExpandView();
        }
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isExpandedView, onToggleExpandView, focusedStage, zoom]);

  const activeFocusCfg = focusedStage ? STAGE_FOCUS_CONFIGS[focusedStage] : null;

  if (is3DMode) {
    return (
      <CometCircuit3DCanvas
        vehicles={vehicles}
        onSelectVehicle={onSelectVehicle}
        onMoveStage={onMoveStage}
        onOpenAgenda={onOpenAgenda}
        onNewAgendamento={onNewAgendamento}
        isSimulating={isSimulating}
        onToggleSimulation={onToggleSimulation}
        weather={weather}
        setWeather={setWeather}
        isLightMode={isLightMode}
        boxCount={boxCount}
        onChangeBoxCount={handleChangeBoxCount}
        soundEnabled={soundEnabled}
        onToggleSound={onToggleSound}
        mechanics={mechanics}
        onAddTelemetryEvent={onAddTelemetryEvent}
        isExpandedView={isExpandedView}
        onToggleExpandView={onToggleExpandView}
        onSwitchTo2D={() => setIs3DMode(false)}
      />
    );
  }

  return (
    <div className={`transition-all duration-300 flex flex-col ${
      isExpandedView
        ? 'fixed inset-0 z-[9999] w-screen h-screen p-3 sm:p-4 overflow-hidden shadow-2xl ' +
          (isLightMode ? 'bg-slate-100 text-slate-900' : 'bg-[#030712] text-slate-100')
        : 'border rounded-2xl p-2 sm:p-3 shadow-2xl relative overflow-hidden h-full min-h-[680px] ' +
          (isLightMode ? 'bg-white border-slate-200' : 'bg-[#070c18] border-slate-800/80')
    }`}>
      {/* Top Track Controls Header */}
      <div className="flex flex-wrap items-center justify-between gap-2.5 mb-2.5 z-10">
        <div className="flex flex-wrap items-center gap-2">
          <span className="bg-gradient-to-r from-orange-500 via-amber-500 to-yellow-400 text-slate-950 font-black text-[11px] px-2.5 py-1 rounded-md tracking-wider uppercase shadow-md flex items-center gap-1.5">
            <Sparkles className="w-3.5 h-3.5" />
            RACE CONTROL CIRCUIT
          </span>
          <button
            onClick={() => setIs3DMode(true)}
            className="bg-gradient-to-r from-cyan-500 to-blue-600 text-white font-black text-[11px] px-2.5 py-1 rounded-md tracking-wider uppercase shadow-md flex items-center gap-1.5 hover:opacity-90 transition-all cursor-pointer ml-1"
            title="Alternar para Simulador 3D Game"
          >
            🎮 3D Game
          </button>
          <div className="flex items-center gap-2 text-xs font-mono ml-1 sm:ml-2">
            <span className={isLightMode ? "text-slate-300" : "text-slate-700"}>|</span>
            <span className={`font-semibold text-[11px] sm:text-xs ${isLightMode ? "text-slate-700" : "text-slate-300"}`}>BOXES:</span>
            <select
              value={boxCount}
              onChange={(e) => {
                handleChangeBoxCount(Number(e.target.value));
                cometAudio.playPitWrenchSound();
              }}
              className={`border font-bold rounded-lg px-2 py-0.5 text-xs focus:outline-none focus:border-amber-500 cursor-pointer shadow-inner ${
                isLightMode ? 'bg-slate-50 border-slate-300 text-amber-700' : 'bg-slate-900 border-slate-700 text-amber-400'
              }`}
            >
              {Array.from({ length: 16 }, (_, i) => i + 5).map(n => (
                <option key={n} value={n}>{n} BOXES</option>
              ))}
            </select>
          </div>
        </div>

        {/* Weather & Zoom Toolbar */}
        <div className="flex items-center gap-2">
          {/* Audio Quick Test Buttons */}
          <div className={`hidden md:flex items-center border p-1 rounded-lg gap-1 text-[11px] font-mono ${
            isLightMode ? 'bg-slate-100 border-slate-300' : 'bg-slate-900/90 border-slate-800'
          }`}>
            <button
              onClick={() => cometAudio.playRaceStart()}
              className="px-2 py-1 bg-amber-500/20 hover:bg-amber-500/30 text-amber-600 dark:text-amber-300 border border-amber-500/40 rounded transition-all flex items-center gap-1 active:scale-95 cursor-pointer font-bold"
              title="Tocar som de Largada"
            >
              <span>🚦</span>
              <span className="hidden xl:inline">Largada</span>
            </button>
            <button
              onClick={() => cometAudio.playEngineRev()}
              className="px-2 py-1 bg-orange-500/20 hover:bg-orange-500/30 text-orange-600 dark:text-orange-300 border border-orange-500/40 rounded transition-all flex items-center gap-1 active:scale-95 cursor-pointer font-bold"
              title="Tocar som de Aceleração"
            >
              <span>🏎️</span>
              <span className="hidden xl:inline">Motor</span>
            </button>
            <button
              onClick={() => cometAudio.playBrakingSound()}
              className="px-2 py-1 bg-cyan-500/20 hover:bg-cyan-500/30 text-cyan-600 dark:text-cyan-300 border border-cyan-500/40 rounded transition-all flex items-center gap-1 active:scale-95 cursor-pointer font-bold"
              title="Tocar som de Frenagem"
            >
              <span>🛞</span>
              <span className="hidden xl:inline">Frenagem</span>
            </button>
          </div>

          <div className={`h-4 w-px hidden md:block ${isLightMode ? 'bg-slate-300' : 'bg-slate-800'}`} />

          {/* Weather Buttons */}
          <div className={`flex items-center border p-0.5 rounded-lg ${
            isLightMode ? 'bg-slate-100 border-slate-300 text-slate-600' : 'bg-slate-900/90 border-slate-800 text-slate-400'
          }`}>
            <button
              onClick={() => setWeather('day')}
              className={`p-1.5 rounded-md transition-all cursor-pointer ${weather === 'day' ? 'bg-amber-500 text-slate-950 font-bold shadow' : 'hover:text-slate-900 dark:hover:text-slate-200'}`}
              title="Modo Dia"
            >
              <Sun className="w-3.5 h-3.5" />
            </button>
            <button
              onClick={() => setWeather('sunset')}
              className={`p-1.5 rounded-md transition-all cursor-pointer ${weather === 'sunset' ? 'bg-orange-500 text-slate-950 font-bold shadow' : 'hover:text-slate-900 dark:hover:text-slate-200'}`}
              title="Modo Sunset"
            >
              <Sunset className="w-3.5 h-3.5" />
            </button>
            <button
              onClick={() => setWeather('rain')}
              className={`p-1.5 rounded-md transition-all cursor-pointer ${weather === 'rain' ? 'bg-cyan-500 text-slate-950 font-bold shadow' : 'hover:text-slate-900 dark:hover:text-slate-200'}`}
              title="Modo Chuva"
            >
              <CloudRain className="w-3.5 h-3.5" />
            </button>
            <button
              onClick={() => setWeather('night')}
              className={`p-1.5 rounded-md transition-all cursor-pointer ${weather === 'night' ? 'bg-indigo-600 text-white font-bold shadow' : 'hover:text-slate-900 dark:hover:text-slate-200'}`}
              title="Modo Noite"
            >
              <Moon className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className={`h-4 w-px ${isLightMode ? 'bg-slate-300' : 'bg-slate-800'}`} />

          {/* Zoom Buttons with percentage */}
          <div className={`flex items-center border p-0.5 rounded-lg gap-0.5 ${
            isLightMode ? 'bg-slate-100 border-slate-300 text-slate-700' : 'bg-slate-900/90 border-slate-800 text-slate-300'
          }`}>
            <button onClick={handleZoomOut} className="p-1.5 hover:text-amber-400 rounded transition-colors cursor-pointer" title="Diminuir Zoom">
              <ZoomOut className="w-3.5 h-3.5" />
            </button>
            <span className="text-[10px] font-mono font-bold px-1 min-w-[36px] text-center select-none">
              {Math.round(zoom * 100)}%
            </span>
            <button onClick={handleZoomIn} className="p-1.5 hover:text-amber-400 rounded transition-colors cursor-pointer" title="Aumentar Zoom">
              <ZoomIn className="w-3.5 h-3.5" />
            </button>
            <button onClick={handleResetZoom} className="p-1.5 hover:text-amber-400 rounded transition-colors cursor-pointer" title="Resetar Pista Completa (100%)">
              <RefreshCw className={`w-3.5 h-3.5 ${zoom !== 1 || focusedStage ? 'text-amber-400 animate-spin-once' : ''}`} />
            </button>
          </div>

          {/* Single Expanded View Toggle */}
          {onToggleExpandView && (
            <>
              <div className={`h-4 w-px ${isLightMode ? 'bg-slate-300' : 'bg-slate-800'}`} />
              <button
                onClick={onToggleExpandView}
                className={`px-2.5 py-1.5 border rounded-lg transition-all flex items-center gap-1.5 text-xs font-black cursor-pointer shadow-sm active:scale-95 ${
                  isExpandedView
                    ? 'bg-gradient-to-r from-orange-500 to-amber-500 text-slate-950 border-amber-400 hover:from-orange-400 hover:to-amber-400'
                    : isLightMode
                    ? 'bg-amber-100/90 border-amber-300 text-amber-900 hover:bg-amber-200'
                    : 'bg-amber-500/20 border-amber-500/40 text-amber-400 hover:bg-amber-500/30'
                }`}
                title={isExpandedView ? "Restaurar Visão Geral com Cards" : "Ver Circuito em Tela Única Expandida"}
              >
                {isExpandedView ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
                <span className="hidden sm:inline">{isExpandedView ? "Sair da Tela Única" : "Tela Única"}</span>
              </button>
            </>
          )}
        </div>
      </div>

      {/* QUICK STAGE SPOTLIGHT CHIPS BAR */}
      <div className={`flex items-center gap-1.5 overflow-x-auto pb-1.5 mb-2 no-scrollbar text-xs ${
        isLightMode ? 'text-slate-700' : 'text-slate-300'
      }`}>
        <span className="text-[10px] font-mono font-bold uppercase text-muted-foreground flex items-center gap-1 whitespace-nowrap pl-0.5 pr-1">
          <Compass className="w-3 h-3 text-amber-500" />
          Focar Etapa:
        </span>
        {Object.values(STAGE_FOCUS_CONFIGS).map(cfg => {
          const count = vehicles.filter(cfg.stageFilter).length;
          const isFocused = focusedStage === cfg.key;
          return (
            <button
              key={cfg.key}
              onClick={() => handleToggleStageFocus(cfg.key)}
              className={`px-2.5 py-1 rounded-lg font-mono text-[11px] font-bold border transition-all flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer shadow-sm active:scale-95 ${
                isFocused
                  ? 'bg-amber-500 text-slate-950 border-amber-300 shadow-md ring-2 ring-amber-400/40 scale-105'
                  : isLightMode
                  ? 'bg-slate-100 hover:bg-slate-200 border-slate-200 text-slate-800'
                  : 'bg-slate-900/80 hover:bg-slate-800 border-slate-800 text-slate-200'
              }`}
            >
              <span>{cfg.icon}</span>
              <span>{cfg.shortName}</span>
              <span className={`text-[10px] px-1.5 py-0.2 rounded-full font-black ${
                isFocused
                  ? 'bg-slate-950 text-amber-400'
                  : isLightMode
                  ? 'bg-slate-200 text-slate-700'
                  : 'bg-slate-800 text-slate-300'
              }`}>
                {count}
              </span>
            </button>
          );
        })}
        {(focusedStage || zoom !== 1) && (
          <button
            onClick={handleResetZoom}
            className="px-2.5 py-1 rounded-lg font-mono text-[11px] font-black border border-red-500/40 bg-red-500/10 text-red-400 hover:bg-red-500/20 transition-all flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer"
            title="Voltar à Pista Completa"
          >
            <X className="w-3 h-3" />
            <span>Pista Total</span>
          </button>
        )}
      </div>

      {/* Active Focus Floating Indicator Banner */}
      {activeFocusCfg && (
        <div className="absolute top-24 left-1/2 -translate-x-1/2 z-30 animate-in fade-in slide-in-from-top-3 duration-300 pointer-events-auto">
          <div className="bg-[#0b1329]/95 border-2 border-amber-500 text-amber-300 px-3.5 py-1.5 rounded-full shadow-2xl backdrop-blur-md flex items-center gap-2.5 text-xs font-mono font-bold ring-4 ring-amber-500/20">
            <span className="text-base">{activeFocusCfg.icon}</span>
            <span>Foco: <strong className="text-white uppercase">{activeFocusCfg.name}</strong></span>
            <span className="text-[10px] bg-amber-500 text-slate-950 px-2 py-0.5 rounded-full font-black">
              {vehicles.filter(activeFocusCfg.stageFilter).length} VEÍCULO(S)
            </span>
            <button
              onClick={handleResetZoom}
              className="ml-1 bg-amber-500/20 hover:bg-amber-500 hover:text-slate-950 text-amber-300 px-2 py-0.5 rounded-full text-[10px] font-black uppercase transition-colors cursor-pointer flex items-center gap-1"
            >
              <span>✕ Restaurar Pista</span>
            </button>
          </div>
        </div>
      )}

      {/* Main Track Viewport Container */}
      <div 
        onWheel={handleWheel}
        className={`relative flex-1 rounded-xl border overflow-hidden flex items-center justify-center transition-colors duration-700 ${
          isLightMode
            ? 'bg-slate-100 border-slate-200'
            : weather === 'night' 
            ? 'bg-[#030612] border-slate-900/90' 
            : weather === 'rain'
            ? 'bg-[#060c1c] border-slate-900/90'
            : 'bg-[#091022] border-slate-900/90'
        }`}
      >
        {/* Rain Effect */}
        {weather === 'rain' && (
          <div className="absolute inset-0 pointer-events-none bg-[radial-gradient(#38bdf8_1px,transparent_1px)] [background-size:18px_18px] opacity-30 animate-pulse z-20" />
        )}

        {/* SVG Photorealistic Racetrack Canvas */}
        <div className="w-full h-full flex items-center justify-center p-0.5 select-none overflow-hidden relative">
          <svg
            ref={svgRef}
            viewBox="0 0 1580 720"
            className="w-full h-full max-h-[85vh] object-contain drop-shadow-2xl select-none touch-none"
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onTouchStart={handleTouchStart}
            onTouchMove={handleTouchMove}
            onTouchEnd={handleTouchEnd}
          >
            <defs>
              {/* CSS Animations */}
              <style>{`
                @keyframes fumacaPuff1 {
                  0% { transform: translate(0, 0) scale(0.6); opacity: 0.85; }
                  50% { transform: translate(-10px, -20px) scale(1.4); opacity: 0.5; }
                  100% { transform: translate(-24px, -45px) scale(2.3); opacity: 0; }
                }
                @keyframes fumacaPuff2 {
                  0% { transform: translate(0, 0) scale(0.5); opacity: 0.9; }
                  50% { transform: translate(8px, -25px) scale(1.6); opacity: 0.6; }
                  100% { transform: translate(16px, -52px) scale(2.6); opacity: 0; }
                }
                .anim-smoke-1 { animation: fumacaPuff1 2.2s infinite ease-out; }
                .anim-smoke-2 { animation: fumacaPuff2 2.6s infinite ease-out 0.8s; }
              `}</style>

              {/* Gradients */}
              <linearGradient id="asphaltGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#252c3c" />
                <stop offset="50%" stopColor="#181e2b" />
                <stop offset="100%" stopColor="#0d121c" />
              </linearGradient>

              <linearGradient id="racingLineGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#080a10" stopOpacity="0.8" />
                <stop offset="100%" stopColor="#030408" stopOpacity="0.9" />
              </linearGradient>

              <linearGradient id="pitRoadGrad" x1="0%" y1="0%" x2="100%" y2="0%">
                <stop offset="0%" stopColor="#1e273a" />
                <stop offset="100%" stopColor="#121826" />
              </linearGradient>

              {/* Checkered Finish Line Pattern */}
              <pattern id="checkeredPattern" width="18" height="18" patternUnits="userSpaceOnUse">
                <rect width="9" height="9" fill="#ffffff" />
                <rect x="9" width="9" height="9" fill="#0f172a" />
                <rect y="9" width="9" height="9" fill="#0f172a" />
                <rect x="9" y="9" width="9" height="9" fill="#ffffff" />
              </pattern>

              {/* Red-White 3D Bevelled Curbs Pattern */}
              <pattern id="curbPattern" width="28" height="12" patternUnits="userSpaceOnUse">
                <rect width="14" height="12" fill="#ef4444" />
                <rect width="14" height="3" fill="#f87171" />
                <rect x="14" width="14" height="12" fill="#f8fafc" />
                <rect x="14" width="14" height="3" fill="#ffffff" />
              </pattern>

              {/* Headlight Beam */}
              <linearGradient id="headlightBeamGrad" x1="0%" y1="50%" x2="100%" y2="50%">
                <stop offset="0%" stopColor="#ffffff" stopOpacity="0.85" />
                <stop offset="35%" stopColor="#fef08a" stopOpacity="0.45" />
                <stop offset="100%" stopColor="#38bdf8" stopOpacity="0" />
              </linearGradient>

              {/* Glow Filters */}
              <filter id="glowCyanFilter" x="-30%" y="-30%" width="160%" height="160%">
                <feGaussianBlur stdDeviation="6" result="blur" />
                <feComposite in="SourceGraphic" in2="blur" operator="over" />
              </filter>
              <filter id="glowOrangeFilter" x="-30%" y="-30%" width="160%" height="160%">
                <feGaussianBlur stdDeviation="7" result="blur" />
                <feComposite in="SourceGraphic" in2="blur" operator="over" />
              </filter>
              <filter id="dropShadow" x="-20%" y="-20%" width="140%" height="140%">
                <feDropShadow dx="3" dy="6" stdDeviation="5" floodColor="#000000" floodOpacity="0.75" />
              </filter>
            </defs>

            {/* Transformable Circuit Group (Controlled via Zoom & Pan) */}
            <g 
              style={{ 
                transform: `scale(${zoom}) translate(${panOffset.x}px, ${panOffset.y}px)`, 
                transformOrigin: '790px 360px',
                transition: draggedVehicle ? 'none' : 'transform 0.45s cubic-bezier(0.16, 1, 0.3, 1)'
              }}
            >
              {/* --- ISOMETRIC ENVIRONMENT BACKGROUND --- */}
              <rect x="0" y="0" width="1580" height="720" fill={isLightMode ? "#f1f5f9" : "#060b17"} />

              {/* Landscape Turf Pad */}
              <path
                d="M 10 10 L 1570 10 L 1570 710 L 10 710 Z"
                fill={isLightMode ? "#e2e8f0" : "#040e1a"}
                stroke={isLightMode ? "#cbd5e1" : "#0e1b2e"}
                strokeWidth="2"
              />

              {/* Vegetation Clumps */}
              <g opacity="0.4" filter="url(#dropShadow)">
                <circle cx="80" cy="40" r="16" fill={isLightMode ? "#059669" : "#047857"} />
                <circle cx="100" cy="35" r="20" fill={isLightMode ? "#047857" : "#065f46"} />
                <circle cx="1530" cy="50" r="22" fill={isLightMode ? "#059669" : "#047857"} />
                <circle cx="40" cy="680" r="20" fill={isLightMode ? "#059669" : "#047857"} />
                <circle cx="1540" cy="670" r="24" fill={isLightMode ? "#059669" : "#047857"} />
              </g>

              {/* --- 🅿️ ESTACIONAMENTO DE AGENDADOS (TOP LEFT - OUTSIDE TRACK) --- */}
              <g transform="translate(18, 12)">
                {/* Parking Lot Ground Apron */}
                <rect
                  x="0"
                  y="0"
                  width="508"
                  height="168"
                  rx="14"
                  fill={isLightMode ? "#ffffff" : "#0c1527"}
                  stroke={focusedStage === 'wf_agendamento' ? '#38bdf8' : isLightMode ? "#cbd5e1" : "#1e293b"}
                  strokeWidth={focusedStage === 'wf_agendamento' ? "3" : "2"}
                  filter="url(#dropShadow)"
                />
                <rect
                  x="6"
                  y="6"
                  width="496"
                  height="156"
                  rx="10"
                  fill={isLightMode ? "#f8fafc" : "#09101d"}
                  stroke={isLightMode ? "#cbd5e1" : "#334155"}
                  strokeWidth="1"
                  strokeDasharray="4 4"
                />

                {/* Parking Lot Title Card (Clickable to Focus) */}
                <foreignObject x="10" y="8" width="488" height="40">
                  <div 
                    onClick={() => handleToggleStageFocus('wf_agendamento')}
                    className={`h-[36px] border rounded-lg px-2.5 py-1 text-xs font-bold flex items-center justify-between shadow-sm cursor-pointer transition-all hover:scale-[1.005] select-none whitespace-nowrap overflow-hidden ${
                      focusedStage === 'wf_agendamento'
                        ? 'bg-cyan-950/95 border-cyan-400 text-cyan-200 ring-2 ring-cyan-400/40'
                        : isLightMode 
                        ? 'bg-white border-cyan-300 text-cyan-800 hover:border-cyan-500' 
                        : 'bg-slate-900/95 border-cyan-500/60 text-cyan-300 hover:border-cyan-400'
                    }`}
                  >
                    <div className="flex items-center gap-1.5 font-mono whitespace-nowrap shrink-0">
                      <span className="text-amber-500 text-sm">🅿️</span>
                      <span className="font-black uppercase tracking-tight text-[11px] text-white">ESTACIONAMENTO</span>
                      <span className="text-slate-400 font-bold">•</span>
                      <span className="font-bold text-cyan-400 uppercase text-[11px]">AGENDADOS</span>
                      <span className="text-[8.5px] bg-cyan-500/20 text-cyan-300 px-1.5 py-0.5 rounded font-mono font-bold whitespace-nowrap ml-0.5">🔍 Focar</span>
                    </div>

                    <div className="flex items-center gap-1.5 font-mono whitespace-nowrap shrink-0">
                      <span className={`text-[10px] px-2 py-0.5 rounded font-mono font-black whitespace-nowrap ${
                        isLightMode ? 'bg-cyan-100 text-cyan-800' : 'bg-cyan-500/20 text-cyan-300 border border-cyan-500/30'
                      }`}>
                        {visibleScheduledVehicles.length} / {scheduledVehiclesAll.length} AGENDADOS
                      </span>

                      {/* Botão para Agendar Carro */}
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          if (onNewAgendamento) onNewAgendamento();
                        }}
                        className="flex items-center gap-1 bg-amber-500 hover:bg-amber-400 text-slate-950 px-2 py-1 rounded font-mono font-black text-[10px] transition-transform active:scale-95 shadow shrink-0 cursor-pointer"
                        title="Agendar novo veículo no CarControl"
                      >
                        <span className="text-xs font-black leading-none">+</span>
                        <span className="leading-none">AGENDAR</span>
                      </button>
                    </div>
                  </div>
                </foreignObject>

                {/* 4 Car Bays inside Parking Lot with Larger Cars */}
                {visibleScheduledVehicles.length === 0 ? (
                  <g 
                    className="cursor-pointer" 
                    onClick={() => onNewAgendamento && onNewAgendamento()}
                  >
                    <text x="254" y="92" textAnchor="middle" fill={isLightMode ? "#94a3b8" : "#475569"} fontSize="12" fontFamily="monospace" fontWeight="medium">
                      Nenhum veículo agendado no momento
                    </text>
                    <rect x="174" y="110" width="160" height="28" rx="14" fill="#f59e0b" filter="url(#dropShadow)" />
                    <text x="254" y="128" textAnchor="middle" fill="#000000" fontSize="10.5" fontFamily="monospace" fontWeight="900">
                      + AGENDAR NOVO CARRO
                    </text>
                  </g>
                ) : (
                  visibleScheduledVehicles.map((veh, slotIdx) => {
                    const sx = 72 + slotIdx * 122;
                    const sy = 112;

                    return (
                      <g key={veh.id} transform={`translate(${sx}, ${sy})`}>
                        {/* Marked Parking Space Bay */}
                        <rect
                          x="-56"
                          y="-44"
                          width="112"
                          height="88"
                          rx="8"
                          fill={isLightMode ? "#f1f5f9" : "#091222"}
                          stroke={isLightMode ? "#cbd5e1" : "#1e293b"}
                          strokeWidth="1"
                          strokeDasharray="3 3"
                        />

                        {/* 1º A ENTRAR Badge */}
                        {slotIdx === 0 && (
                          <g transform="translate(0, -47)">
                            <rect x="-40" y="-8" width="80" height="16" rx="4" fill="#f59e0b" filter="url(#dropShadow)" />
                            <text x="0" y="3" textAnchor="middle" fill="#000000" fontWeight="900" fontSize="8" fontFamily="monospace">
                              1º A ENTRAR ⚡
                            </text>
                          </g>
                        )}

                        {/* GT3 HYPERCAR GRAPHIC (Scale ~1.18x) */}
                        <g transform="translate(0, 10) scale(1.18)">
                          {/* Shadow & Glow */}
                          <ellipse cx="-2" cy="3" rx="26" ry="13" fill="#000000" opacity="0.65" />
                          <ellipse cx="0" cy="0" rx="24" ry="12" fill={veh.corCarro || "#38bdf8"} opacity="0.5" filter="url(#glowCyanFilter)" />

                          {/* Wheels */}
                          <rect x="12" y="-15" width="10" height="4.5" rx="1.5" fill="#090d16" stroke="#475569" strokeWidth="0.8" />
                          <rect x="12" y="10.5" width="10" height="4.5" rx="1.5" fill="#090d16" stroke="#475569" strokeWidth="0.8" />
                          <rect x="-18" y="-15" width="10" height="4.5" rx="1.5" fill="#090d16" stroke="#475569" strokeWidth="0.8" />
                          <rect x="-18" y="10.5" width="10" height="4.5" rx="1.5" fill="#090d16" stroke="#475569" strokeWidth="0.8" />

                          {/* Front Carbon Splitter */}
                          <path d="M 22 -11 L 28 -7 L 28 7 L 22 11 Z" fill="#0f172a" stroke="#334155" strokeWidth="0.8" />

                          {/* Chassis Hull */}
                          <rect
                            x="-22"
                            y="-12"
                            width="46"
                            height="24"
                            rx="5.5"
                            fill={veh.corCarro || "#38bdf8"}
                            stroke="#f8fafc"
                            strokeWidth="1.3"
                            filter="url(#dropShadow)"
                          />

                          {/* Hood Vents */}
                          <path d="M 9 -7 L 18 -3 L 18 3 L 9 7 Z" fill="#020617" opacity="0.6" />

                          {/* Racing Stripes */}
                          <line x1="-20" y1="-2" x2="24" y2="-2" stroke="#ffffff" strokeWidth="1.3" opacity="0.75" />
                          <line x1="-20" y1="2" x2="24" y2="2" stroke="#ffffff" strokeWidth="1.3" opacity="0.75" />

                          {/* Windshield Canopy */}
                          <path d="M -9 -8 L 9 -6 L 13 0 L 9 6 L -9 8 Z" fill="#020617" stroke="#38bdf8" strokeWidth="0.8" />

                          {/* Rear Wing */}
                          <rect x="-26" y="-14" width="4.5" height="28" rx="1" fill="#090d16" stroke={veh.corCarro || "#38bdf8"} strokeWidth="1" />

                          {/* Headlights */}
                          <circle cx="23" cy="-8" r="2.2" fill="#ffffff" filter="url(#glowCyanFilter)" />
                          <circle cx="23" cy="8" r="2.2" fill="#ffffff" filter="url(#glowCyanFilter)" />

                          {/* Tail Lights */}
                          <rect x="-23" y="-9" width="2.5" height="4" fill="#ef4444" filter="url(#glowOrangeFilter)" />
                          <rect x="-23" y="5" width="2.5" height="4" fill="#ef4444" filter="url(#glowOrangeFilter)" />
                        </g>

                        {/* CARD REDONDINHO (Pill Card Badge: Placa & Data) */}
                        <g
                          transform="translate(0, -22)"
                          className="cursor-pointer hover:scale-105 transition-transform"
                          onClick={() => {
                            if (onOpenAgenda) onOpenAgenda(veh);
                            else onSelectVehicle(veh);
                          }}
                        >
                          {/* Pill Background */}
                          <rect
                            x="-48"
                            y="-12"
                            width="96"
                            height="24"
                            rx="12"
                            fill="#030712"
                            stroke={veh.corCarro || "#38bdf8"}
                            strokeWidth="1.5"
                            filter="url(#dropShadow)"
                          />

                          {/* Placa & Data Text */}
                          <text x="-3" y="1" textAnchor="middle" fill="#ffffff" fontWeight="900" fontSize="8.5" fontFamily="monospace">
                            {veh.placa} • <tspan fill="#38bdf8">{formatVehicleDateAndHour(veh)}</tspan>
                          </text>

                          {/* Cancel Button */}
                          <g
                            transform="translate(40, 0)"
                            className="cursor-pointer hover:scale-125 transition-transform"
                            onClick={(e) => {
                              e.stopPropagation();
                              if (onCancelScheduled) onCancelScheduled(veh);
                            }}
                          >
                            <circle cx="0" cy="0" r="8" fill="#ef4444" stroke="#ffffff" strokeWidth="1" filter="url(#dropShadow)" />
                            <text x="0" y="2.5" textAnchor="middle" fill="#ffffff" fontSize="8.5" fontWeight="black">✕</text>
                          </g>
                        </g>
                      </g>
                    );
                  })
                )}
              </g>

              {/* --- MAIN WIDER ASPHALT RACETRACK LOOP --- */}

              {/* Outer Track Base Shadow */}
              <path
                d="M 220 360 C 220 220, 360 200, 520 200 L 1280 200 C 1460 200, 1530 310, 1500 450 C 1470 590, 1320 620, 1140 620 L 460 620 C 240 620, 180 500, 220 360 Z"
                fill="none"
                stroke="#020610"
                strokeWidth="135"
                strokeLinejoin="round"
                strokeLinecap="round"
              />

              {/* Red & White Outer Curb Strip Edge */}
              <path
                d="M 220 360 C 220 220, 360 200, 520 200 L 1280 200 C 1460 200, 1530 310, 1500 450 C 1470 590, 1320 620, 1140 620 L 460 620 C 240 620, 180 500, 220 360 Z"
                fill="none"
                stroke="url(#curbPattern)"
                strokeWidth="118"
                strokeLinejoin="round"
                strokeLinecap="round"
              />

              {/* Asphalt Main Surface (Wide 100px Asphalt) */}
              <path
                d="M 220 360 C 220 220, 360 200, 520 200 L 1280 200 C 1460 200, 1530 310, 1500 450 C 1470 590, 1320 620, 1140 620 L 460 620 C 240 620, 180 500, 220 360 Z"
                fill="none"
                stroke="url(#asphaltGrad)"
                strokeWidth="100"
                strokeLinejoin="round"
                strokeLinecap="round"
              />

              {/* Racing Line Rubber Groove */}
              <path
                d="M 220 360 C 220 220, 360 200, 520 200 L 1280 200 C 1460 200, 1530 310, 1500 450 C 1470 590, 1320 620, 1140 620 L 460 620 C 240 620, 180 500, 220 360 Z"
                fill="none"
                stroke="url(#racingLineGrad)"
                strokeWidth="45"
                strokeLinejoin="round"
                strokeLinecap="round"
                opacity="0.85"
              />

              {/* Neon Cyan Outer Edge Line */}
              <path
                d="M 220 360 C 220 220, 360 200, 520 200 L 1280 200 C 1460 200, 1530 310, 1500 450 C 1470 590, 1320 620, 1140 620 L 460 620 C 240 620, 180 500, 220 360 Z"
                fill="none"
                stroke="#38bdf8"
                strokeWidth="2"
                filter="url(#glowCyanFilter)"
                opacity="0.6"
              />

              {/* Track Center Line (Dashed White - Separating Two Lanes) */}
              <path
                d="M 220 360 C 220 220, 360 200, 520 200 L 1280 200 C 1460 200, 1530 310, 1500 450 C 1470 590, 1320 620, 1140 620 L 460 620 C 240 620, 180 500, 220 360 Z"
                fill="none"
                stroke="#94a3b8"
                strokeWidth="2.5"
                strokeDasharray="16 16"
              />

              {/* Pit Road Branch Lane */}
              <path
                d="M 340 320 C 340 400, 380 410, 440 410 L 1080 410 C 1130 410, 1180 450, 1180 530"
                fill="none"
                stroke="url(#pitRoadGrad)"
                strokeWidth="60"
                strokeLinecap="round"
              />

              {/* Checkered Finish Line Grid */}
              <g transform="translate(940, 570)">
                <rect width="28" height="100" fill="url(#checkeredPattern)" stroke="#ffffff" strokeWidth="2" filter="url(#dropShadow)" />
                <text x="14" y="-8" textAnchor="middle" fill="#ffffff" fontWeight="900" fontSize="11" fontFamily="monospace" letterSpacing="1">
                  CHEGADA 🏁
                </text>
              </g>

              {/* --- STAGE CARDS / BANNERS OUTSIDE THE TRACK (CLICKABLE SPOTLIGHT ZOOM) --- */}

              {/* 1. ENTRADA & CHECK-IN */}
              <foreignObject x="25" y="305" width="140" height="58">
                <div 
                  onClick={() => handleToggleStageFocus('wf_checkin')}
                  className={`border-2 rounded-xl p-1.5 shadow-xl text-center backdrop-blur transition-all cursor-pointer hover:scale-105 ${
                    focusedStage === 'wf_checkin'
                      ? 'bg-cyan-950/95 border-cyan-400 ring-2 ring-cyan-400 text-white'
                      : isLightMode 
                      ? 'bg-white/95 border-cyan-500 text-slate-800 hover:border-cyan-400' 
                      : 'bg-slate-900/95 border-cyan-500/80 text-slate-100 hover:border-cyan-400'
                  }`}
                >
                  <p className="text-[10px] font-black font-mono text-cyan-400 uppercase tracking-wider flex items-center justify-center gap-1">
                    <span>🏁</span> 1. ENTRADA
                  </p>
                  <p className={`text-[8.5px] font-semibold ${isLightMode ? 'text-slate-600' : 'text-slate-300'}`}>Check-in & Triagem</p>
                  <p className="text-[7.5px] font-mono font-bold text-cyan-400/80 mt-0.5">🔍 Toque p/ Focar</p>
                </div>
              </foreignObject>

              {/* 2. DIAGNÓSTICO */}
              <foreignObject x="445" y="118" width="170" height="58">
                <div 
                  onClick={() => handleToggleStageFocus('wf_diagnostico')}
                  className={`border-2 rounded-xl p-1.5 shadow-xl text-center backdrop-blur transition-all cursor-pointer hover:scale-105 ${
                    focusedStage === 'wf_diagnostico'
                      ? 'bg-sky-950/95 border-sky-400 ring-2 ring-sky-400 text-white'
                      : isLightMode 
                      ? 'bg-white/95 border-sky-500 text-slate-800 hover:border-sky-400' 
                      : 'bg-slate-900/95 border-sky-500/80 text-slate-100 hover:border-sky-400'
                  }`}
                >
                  <p className="text-[10px] font-black font-mono text-sky-400 uppercase tracking-wider flex items-center justify-center gap-1">
                    <span>🔍</span> 2. DIAGNÓSTICO
                  </p>
                  <p className={`text-[8.5px] font-semibold ${isLightMode ? 'text-slate-600' : 'text-slate-300'}`}>Análise & Scanner</p>
                  <p className="text-[7.5px] font-mono font-bold text-sky-400/80 mt-0.5">🔍 Toque p/ Focar</p>
                </div>
              </foreignObject>

              {/* 3. ORÇAMENTO */}
              <foreignObject x="875" y="118" width="180" height="58">
                <div 
                  onClick={() => handleToggleStageFocus('wf_orcamento')}
                  className={`border-2 rounded-xl p-1.5 shadow-xl text-center backdrop-blur transition-all cursor-pointer hover:scale-105 ${
                    focusedStage === 'wf_orcamento'
                      ? 'bg-yellow-950/95 border-yellow-400 ring-2 ring-yellow-400 text-white'
                      : isLightMode 
                      ? 'bg-white/95 border-yellow-500 text-slate-800 hover:border-yellow-400' 
                      : 'bg-slate-900/95 border-yellow-500/80 text-slate-100 hover:border-yellow-400'
                  }`}
                >
                  <p className="text-[10px] font-black font-mono text-yellow-500 uppercase tracking-wider flex items-center justify-center gap-1">
                    <span>📋</span> 3. ORÇAMENTO
                  </p>
                  <p className={`text-[8.5px] font-semibold ${isLightMode ? 'text-slate-600' : 'text-slate-300'}`}>Aprovação de Serviços</p>
                  <p className="text-[7.5px] font-mono font-bold text-yellow-500/80 mt-0.5">🔍 Toque p/ Focar</p>
                </div>
              </foreignObject>

              {/* 4. EXECUÇÃO / PIT BAYS */}
              <foreignObject x="535" y="265" width="230" height="48">
                <div 
                  onClick={() => handleToggleStageFocus('wf_execucao')}
                  className={`border-2 rounded-xl px-2.5 py-1 shadow-xl text-center backdrop-blur transition-all cursor-pointer hover:scale-105 ${
                    focusedStage === 'wf_execucao'
                      ? 'bg-orange-950/95 border-orange-400 ring-2 ring-orange-400 text-white'
                      : isLightMode 
                      ? 'bg-white/95 border-orange-500 text-slate-800 hover:border-orange-400' 
                      : 'bg-slate-900/95 border-orange-500/80 text-slate-100 hover:border-orange-400'
                  }`}
                >
                  <p className="text-[11px] font-black font-mono text-orange-400 uppercase tracking-wider flex items-center justify-center gap-1.5">
                    <span>🛠️</span> 4. EXECUÇÃO • PIT BAYS
                  </p>
                  <p className={`text-[8.5px] font-semibold ${isLightMode ? 'text-slate-600' : 'text-slate-300'}`}>Boxes de Manutenção Ativa</p>
                </div>
              </foreignObject>

              {/* 5. TESTES DE PISTA */}
              <foreignObject x="1415" y="335" width="150" height="58">
                <div 
                  onClick={() => handleToggleStageFocus('wf_testes')}
                  className={`border-2 rounded-xl p-1.5 shadow-xl text-center backdrop-blur transition-all cursor-pointer hover:scale-105 ${
                    focusedStage === 'wf_testes'
                      ? 'bg-purple-950/95 border-purple-400 ring-2 ring-purple-400 text-white'
                      : isLightMode 
                      ? 'bg-white/95 border-purple-500 text-slate-800 hover:border-purple-400' 
                      : 'bg-slate-900/95 border-purple-500/80 text-slate-100 hover:border-purple-400'
                  }`}
                >
                  <p className="text-[10px] font-black font-mono text-purple-400 uppercase tracking-wider flex items-center justify-center gap-1">
                    <span>⚙️</span> 5. TESTES
                  </p>
                  <p className={`text-[8.5px] font-semibold ${isLightMode ? 'text-slate-600' : 'text-slate-300'}`}>Pista & Validação</p>
                  <p className="text-[7.5px] font-mono font-bold text-purple-400/80 mt-0.5">🔍 Toque p/ Focar</p>
                </div>
              </foreignObject>

              {/* 6. STAND BY / QUEBRADOS */}
              <foreignObject x="25" y="585" width="170" height="58">
                <div 
                  onClick={() => handleToggleStageFocus('standby')}
                  className={`border-2 rounded-xl p-1.5 shadow-xl text-center backdrop-blur transition-all cursor-pointer hover:scale-105 ${
                    focusedStage === 'standby'
                      ? 'bg-rose-950/95 border-rose-400 ring-2 ring-rose-400 text-white'
                      : isLightMode 
                      ? 'bg-white/95 border-red-500 text-slate-800 hover:border-red-400' 
                      : 'bg-slate-900/95 border-red-500/80 text-slate-100 hover:border-red-400'
                  }`}
                >
                  <p className="text-[10px] font-black font-mono text-rose-400 uppercase tracking-wider flex items-center justify-center gap-1">
                    <span>⚠️</span> 6. STAND BY
                  </p>
                  <p className={`text-[8.5px] font-semibold ${isLightMode ? 'text-slate-600' : 'text-slate-300'}`}>Aguardando Peça / Retenção</p>
                  <p className="text-[7.5px] font-mono font-bold text-rose-400/80 mt-0.5">🔍 Toque p/ Focar</p>
                </div>
              </foreignObject>

              {/* 7. FINALIZAÇÃO & ENTREGA */}
              <foreignObject x="695" y="635" width="190" height="58">
                <div 
                  onClick={() => handleToggleStageFocus('wf_finalizado')}
                  className={`border-2 rounded-xl p-1.5 shadow-xl text-center backdrop-blur transition-all cursor-pointer hover:scale-105 ${
                    focusedStage === 'wf_finalizado'
                      ? 'bg-emerald-950/95 border-emerald-400 ring-2 ring-emerald-400 text-white'
                      : isLightMode 
                      ? 'bg-white/95 border-emerald-500 text-slate-800 hover:border-emerald-400' 
                      : 'bg-slate-900/95 border-emerald-500/80 text-slate-100 hover:border-emerald-400'
                  }`}
                >
                  <p className="text-[10px] font-black font-mono text-emerald-400 uppercase tracking-wider flex items-center justify-center gap-1">
                    <span>🏁</span> 7. FINALIZAÇÃO
                  </p>
                  <p className={`text-[8.5px] font-semibold ${isLightMode ? 'text-slate-600' : 'text-slate-300'}`}>Pós Faixa Quadriculada</p>
                  <p className="text-[7.5px] font-mono font-bold text-emerald-400/80 mt-0.5">🔍 Toque p/ Focar</p>
                </div>
              </foreignObject>

              {/* --- 🛠️ PIT BOXES / BOX BAYS --- */}
              <g transform="translate(0, 0)">
                {pitBoxes.map((box, bIdx) => {
                  const execucaoVehicles = vehicles.filter(v => v.stage === 'wf_execucao' || v.stage === 'execucao');
                  const vehInBox = execucaoVehicles.find(v => v.boxSlot === box.id) || execucaoVehicles[bIdx];
                  
                  return (
                    <g key={box.id} transform={`translate(${box.x}, ${box.y})`}>
                      {/* Physical Box Frame */}
                      <rect
                        x="-44"
                        y="-42"
                        width="88"
                        height="84"
                        rx="10"
                        fill={isLightMode ? "#ffffff" : "#0a101f"}
                        stroke={vehInBox ? "#f97316" : isLightMode ? "#cbd5e1" : "#334155"}
                        strokeWidth={vehInBox ? "2" : "1"}
                        filter="url(#dropShadow)"
                      />
                      
                      {/* Metallic Hydraulic Lift Rails */}
                      <line x1="-36" y1="-30" x2="-36" y2="30" stroke={isLightMode ? "#94a3b8" : "#475569"} strokeWidth="3" />
                      <line x1="36" y1="-30" x2="36" y2="30" stroke={isLightMode ? "#94a3b8" : "#475569"} strokeWidth="3" />
                      <line x1="-40" y1="0" x2="40" y2="0" stroke={isLightMode ? "#cbd5e1" : "#334155"} strokeWidth="1.5" strokeDasharray="3 3" />

                      {/* Box Header Badge */}
                      <rect x="-40" y="-38" width="80" height="17" rx="4" fill={isLightMode ? "#f8fafc" : "#020617"} stroke={isLightMode ? "#e2e8f0" : "none"} />
                      <text x="0" y="-26" textAnchor="middle" fill={isLightMode ? "#d97706" : "#facc15"} fontWeight="900" fontSize="9.5" fontFamily="monospace">
                        {box.number}
                      </text>

                      {/* Status LED Light */}
                      <circle cx="32" cy="-30" r="3" fill={vehInBox ? "#f97316" : "#10b981"} />

                      {/* Mechanic Specialty Label */}
                      <text x="0" y="36" textAnchor="middle" fill={isLightMode ? "#475569" : "#64748b"} fontWeight="bold" fontSize="7.5" fontFamily="sans-serif">
                        {box.especialidade}
                      </text>
                    </g>
                  );
                })}
              </g>

              {/* --- 🏆 PÓDIO (PODIUM STAND) --- */}
              <g transform="translate(770, 480)">
                {/* Podium Title Badge */}
                <g className="cursor-pointer group" onClick={() => { setPodiumModalTier('ouro'); triggerTrophyBounce('ouro'); }}>
                  <rect x="-190" y="-45" width="380" height="26" rx="8" fill={isLightMode ? "#ffffff" : "#020617"} stroke="#f59e0b" strokeWidth="1.5" className="group-hover:stroke-amber-400" />
                  <text x="0" y="-28" textAnchor="middle" fill="#d97706" fontWeight="900" fontSize="11" fontFamily="sans-serif" letterSpacing="0.5">
                    🏆 PÓDIO DA SEMANA • CLIQUE PARA VER A LISTA
                  </text>
                </g>

                {/* 2nd Place Silver Pedestal (Left) */}
                <g className="cursor-pointer group transition-transform hover:scale-105" onClick={() => { setPodiumModalTier('prata'); triggerTrophyBounce('prata'); }}>
                  <rect x="-110" y="28" width="70" height="34" rx="6" fill={isLightMode ? "#f8fafc" : "url(#asphaltGrad)"} stroke="#94a3b8" strokeWidth="2.5" className="group-hover:stroke-slate-200" filter="url(#dropShadow)" />
                  <text x="-75" y="52" textAnchor="middle" fill={isLightMode ? "#475569" : "#94a3b8"} fontWeight="900" fontSize="16" fontFamily="monospace">
                    2º 🥈
                  </text>
                  <text x="-75" y="20" textAnchor="middle" fontSize="18" className={bouncingTier === 'prata' ? 'animate-bounce' : ''}>
                    🥈
                  </text>
                </g>

                {/* 1st Place Gold Pedestal (Center) */}
                <g className="cursor-pointer group transition-transform hover:scale-105" onClick={() => { setPodiumModalTier('ouro'); triggerTrophyBounce('ouro'); }}>
                  <rect x="-35" y="10" width="70" height="52" rx="6" fill={isLightMode ? "#f8fafc" : "url(#asphaltGrad)"} stroke="#eab308" strokeWidth="3" className="group-hover:stroke-amber-300" filter="url(#dropShadow)" />
                  <text x="0" y="42" textAnchor="middle" fill="#d97706" fontWeight="900" fontSize="20" fontFamily="monospace">
                    1º 🥇
                  </text>
                  <text x="0" y="0" textAnchor="middle" fontSize="20" className={bouncingTier === 'ouro' ? 'animate-bounce' : ''}>
                    🏆
                  </text>
                </g>

                {/* 3rd Place Bronze Pedestal (Right) */}
                <g className="cursor-pointer group transition-transform hover:scale-105" onClick={() => { setPodiumModalTier('bronze'); triggerTrophyBounce('bronze'); }}>
                  <rect x="40" y="36" width="70" height="26" rx="6" fill={isLightMode ? "#f8fafc" : "url(#asphaltGrad)"} stroke="#b45309" strokeWidth="2.5" className="group-hover:stroke-amber-500" filter="url(#dropShadow)" />
                  <text x="75" y="55" textAnchor="middle" fill="#b45309" fontWeight="900" fontSize="15" fontFamily="monospace">
                    3º 🥉
                  </text>
                  <text x="75" y="28" textAnchor="middle" fontSize="18" className={bouncingTier === 'bronze' ? 'animate-bounce' : ''}>
                    🥉
                  </text>
                </g>
              </g>

              {/* --- DYNAMIC VEHICLES ON CIRCUIT (LARGER GT3 HYPERCARS ~30% BIGGER) --- */}
              {vehicles.filter(v => v.stage !== 'wf_agendamento').map((v) => {
                const coords = getVehicleCoordinates(v);
                const isHovered = hoveredVehicle?.id === v.id;
                const isBeingDragged = draggedVehicle?.id === v.id;

                return (
                  <g
                    key={v.id}
                    transform={`translate(${coords.x}, ${coords.y}) rotate(${coords.rotation})`}
                    className="cursor-grab active:cursor-grabbing transition-all duration-700 ease-out group"
                    onPointerDown={(e) => handlePointerDown(e, v)}
                    onClick={() => {
                      if (!draggedVehicle) {
                        cometAudio.playEngineRev();
                        onSelectVehicle(v);
                      }
                    }}
                    onMouseEnter={() => {
                      if (!draggedVehicle) setHoveredVehicle(v);
                    }}
                    onMouseLeave={() => setHoveredVehicle(null)}
                    opacity={isBeingDragged ? 0.35 : 1}
                  >
                    {/* --- SMOKE EFFECT FOR STANDBY / BROKEN CARS --- */}
                    {coords.isBroken && (
                      <g transform="translate(18, -2)" className="pointer-events-none z-30">
                        <circle cx="0" cy="0" r="10" fill="#94a3b8" className="anim-smoke-1" />
                        <circle cx="4" cy="-4" r="12" fill="#64748b" className="anim-smoke-2" />
                        <g transform="rotate(-135)">
                          <text x="0" y="-26" textAnchor="middle" fill="#ef4444" fontSize="12" fontWeight="900">⚠️ QUEBRADO</text>
                        </g>
                      </g>
                    )}

                    {/* --- VOLUMETRIC HEADLIGHT BEAMS --- */}
                    {!coords.isBroken && !coords.isParked && !isLightMode && (
                      <g opacity={weather === 'night' ? 0.95 : 0.7}>
                        <polygon points="22,-8 100,-32 100,15" fill="url(#headlightBeamGrad)" />
                        <polygon points="22,8 100,-15 100,32" fill="url(#headlightBeamGrad)" />
                      </g>
                    )}

                    {/* --- EXHAUST BACKFIRE NITRO FLAME --- */}
                    {isSimulating && !coords.isBroken && !coords.isParked && (
                      <g transform="translate(-28, 0)">
                        <polygon points="0,-5 -22,-1 0,3" fill="#f59e0b" className="animate-pulse" />
                        <polygon points="0,-2 -22,1 0,5" fill="#ef4444" className="animate-pulse" />
                      </g>
                    )}

                    {/* --- TIRE SKID MARKS --- */}
                    {!coords.isParked && (
                      <g opacity="0.4">
                        <line x1="-26" y1="-11" x2="-50" y2="-11" stroke="#000000" strokeWidth="3" strokeDasharray="4 4" />
                        <line x1="-26" y1="11" x2="-50" y2="11" stroke="#000000" strokeWidth="3" strokeDasharray="4 4" />
                      </g>
                    )}

                    {/* --- REALISTIC GROUND SHADOW & NEON UNDERGLOW --- */}
                    <ellipse cx="-2" cy="4" rx="32" ry="16" fill="#000000" opacity="0.65" />
                    <ellipse cx="0" cy="0" rx="30" ry="15" fill={v.corCarro} opacity={isHovered ? "0.95" : "0.5"} filter="url(#glowCyanFilter)" />

                    {/* --- HYPERCAR GT3 BODY STRUCTURE (ENLARGED ~30%) --- */}
                    <g transform="scale(1.28)">
                      {/* Wheels */}
                      <rect x="11" y="-15" width="10" height="4.5" rx="1.5" fill="#090d16" stroke="#475569" strokeWidth="0.8" />
                      <rect x="11" y="10.5" width="10" height="4.5" rx="1.5" fill="#090d16" stroke="#475569" strokeWidth="0.8" />
                      <rect x="-18" y="-15" width="10" height="4.5" rx="1.5" fill="#090d16" stroke="#475569" strokeWidth="0.8" />
                      <rect x="-18" y="10.5" width="10" height="4.5" rx="1.5" fill="#090d16" stroke="#475569" strokeWidth="0.8" />

                      {/* Front Carbon Splitter */}
                      <path d="M 22 -11 L 28 -7 L 28 7 L 22 11 Z" fill="#0f172a" stroke="#334155" strokeWidth="0.8" />

                      {/* Main Chassis Hull */}
                      <rect
                        x="-22"
                        y="-12"
                        width="46"
                        height="24"
                        rx="5.5"
                        fill={v.corCarro}
                        stroke={isHovered ? "#f59e0b" : "#f8fafc"}
                        strokeWidth={isHovered ? "2.4" : "1.3"}
                        filter="url(#dropShadow)"
                      />

                      {/* Hood Vents */}
                      <path d="M 9 -7 L 18 -3 L 18 3 L 9 7 Z" fill="#020617" opacity="0.6" />

                      {/* Dual Racing Stripes */}
                      <line x1="-20" y1="-2" x2="24" y2="-2" stroke="#ffffff" strokeWidth="1.3" opacity="0.75" />
                      <line x1="-20" y1="2" x2="24" y2="2" stroke="#ffffff" strokeWidth="1.3" opacity="0.75" />

                      {/* Cockpit Glass Canopy */}
                      <path d="M -9 -8 L 9 -6 L 13 0 L 9 6 L -9 8 Z" fill="#020617" stroke="#38bdf8" strokeWidth="0.8" />

                      {/* Carbon GT Rear Wing */}
                      <rect x="-26" y="-14" width="4.5" height="28" rx="1" fill="#090d16" stroke={v.corCarro} strokeWidth="1" />

                      {/* Headlights */}
                      <circle cx="23" cy="-8" r="2.2" fill="#ffffff" filter="url(#glowCyanFilter)" />
                      <circle cx="23" cy="8" r="2.2" fill="#ffffff" filter="url(#glowCyanFilter)" />

                      {/* Tail Lights */}
                      <rect x="-23" y="-9" width="2.5" height="4" fill="#ef4444" filter="url(#glowOrangeFilter)" />
                      <rect x="-23" y="5" width="2.5" height="4" fill="#ef4444" filter="url(#glowOrangeFilter)" />
                    </g>

                    {/* --- OS NUMBER TAG & PROGRESS PILL BADGE --- */}
                    <g transform={`translate(0, ${coords.labelPos === 'bottom' ? 34 : -34}) rotate(${-coords.rotation})`}>
                      <rect
                        x="-48"
                        y="-12"
                        width="96"
                        height="24"
                        rx="12"
                        fill="#030712"
                        stroke={isHovered ? "#f59e0b" : v.corCarro}
                        strokeWidth="1.6"
                        filter="url(#dropShadow)"
                      />
                      <text x="0" y="1.5" textAnchor="middle" fill="#ffffff" fontWeight="900" fontSize="9.5" fontFamily="monospace">
                        {v.placa} • <tspan fill="#f59e0b">{v.progress}%</tspan>
                      </text>
                      <rect x="-36" y="5" width="72" height="3" rx="1.5" fill="#1e293b" />
                      <rect x="-36" y="5" width={(72 * v.progress) / 100} height="3" rx="1.5" fill={v.progress === 100 ? "#10b981" : "#f97316"} />
                    </g>
                  </g>
                );
              })}

              {/* --- FLOATING DETAILED HOVER TOOLTIP --- */}
              {hoveredVehicle && !draggedVehicle && (() => {
                const hCoords = getVehicleCoordinates(hoveredVehicle);
                let offsetX = -110;
                let offsetY = -155;

                if (hCoords.y < 160) {
                  offsetY = 30;
                }
                if (hCoords.x < 120) {
                  offsetX = -10;
                } else if (hCoords.x > 1460) {
                  offsetX = -210;
                }

                return (
                  <g transform={`translate(${hCoords.x}, ${hCoords.y})`} className="pointer-events-none z-50">
                    <g transform={`translate(${offsetX}, ${offsetY})`}>
                      <foreignObject width="220" height="150">
                        <div className="bg-[#0b1329]/95 border-2 border-amber-500/90 rounded-xl p-3 shadow-2xl text-slate-100 font-sans text-xs space-y-1.5 backdrop-blur-md ring-2 ring-amber-500/40">
                          <div className="flex items-center justify-between pb-1 border-b border-slate-800">
                            <div className="flex items-center gap-1.5">
                              <span className="w-2.5 h-2.5 rounded-full shadow" style={{ backgroundColor: hoveredVehicle.corCarro }} />
                              <span className="font-mono font-black text-amber-400 text-xs">
                                {hoveredVehicle.placa}
                              </span>
                            </div>
                            <span className="font-mono text-[10px] text-slate-300 bg-slate-800 px-1.5 py-0.5 rounded font-bold">
                              OS-{hoveredVehicle.osNumber}
                            </span>
                          </div>
                          
                          <div className="flex items-center gap-1.5 text-slate-200 text-[11px] font-medium">
                            <span className="text-cyan-400">👤</span>
                            <span className="truncate">{hoveredVehicle.cliente}</span>
                          </div>

                          <div className="flex items-center justify-between text-[11px] font-mono">
                            <div className="flex items-center gap-1 text-emerald-400 font-bold">
                              <CheckCircle className="w-3 h-3" />
                              <span>{hoveredVehicle.progress}% concluído</span>
                            </div>
                            <span className="text-amber-400 font-bold font-mono">Arrastar ⇄</span>
                          </div>

                          {(hoveredVehicle.stage === 'wf_liberado' || hoveredVehicle.isLiberado || hoveredVehicle.semaphoro === 'green') && (
                            <div className="bg-emerald-950/90 border border-emerald-500/80 rounded px-2 py-1 text-[10px] font-black text-emerald-300 flex items-center justify-between shadow">
                              <span className="flex items-center gap-1">
                                <span className="w-2 h-2 rounded-full bg-emerald-400 animate-ping" />
                                <span>FAROL VERDE 🟢</span>
                              </span>
                              <span className="text-[9px] text-emerald-200 font-bold uppercase tracking-wider">Liberado</span>
                            </div>
                          )}

                          <div className="text-[10px] text-slate-300 font-semibold truncate pt-1 border-t border-slate-800/80 flex items-center justify-between">
                            <span className="text-slate-400">{hoveredVehicle.modelo}</span>
                            <span className="text-orange-400 uppercase font-mono">{hoveredVehicle.stage}</span>
                          </div>
                        </div>
                      </foreignObject>
                    </g>
                  </g>
                );
              })()}

              {/* --- FLOATING ACTIVE DRAGGED VEHICLE SPRITE --- */}
              {draggedVehicle && dragPos && (
                <g transform={`translate(${dragPos.x}, ${dragPos.y})`} className="pointer-events-none z-50">
                  <circle cx="0" cy="0" r="36" fill="#38bdf8" opacity="0.25" className="animate-ping" />
                  <rect x="-28" y="-14" width="56" height="28" rx="7" fill={draggedVehicle.corCarro} stroke="#fef08a" strokeWidth="2.5" filter="url(#glowOrangeFilter)" />
                  <rect x="-42" y="-36" width="84" height="24" rx="12" fill="#030712" stroke="#f59e0b" strokeWidth="1.8" />
                  <text x="0" y="-20" textAnchor="middle" fill="#ffffff" fontWeight="900" fontSize="11" fontFamily="monospace">
                    {draggedVehicle.placa}
                  </text>
                </g>
              )}
            </g>
          </svg>
        </div>

        {/* Floating Mini HUD in Canvas Corner (Ideal for Mobile / Tablet Zoom Control) */}
        <div className="absolute bottom-3 right-3 z-30 flex items-center gap-1 bg-[#091124]/90 border border-slate-700/80 p-1 rounded-xl shadow-2xl backdrop-blur">
          <button
            onClick={handleZoomOut}
            className="p-1.5 hover:bg-slate-800 text-slate-300 hover:text-amber-400 rounded-lg transition-colors cursor-pointer active:scale-95"
            title="Diminuir Zoom"
          >
            <ZoomOut className="w-4 h-4" />
          </button>
          <button
            onClick={handleResetZoom}
            className="px-2 py-1 hover:bg-slate-800 text-xs font-mono font-black text-amber-400 rounded-lg transition-colors cursor-pointer active:scale-95 flex items-center gap-1"
            title="Restaurar Visão Total (100%)"
          >
            <span>{Math.round(zoom * 100)}%</span>
            <RefreshCw className="w-3 h-3" />
          </button>
          <button
            onClick={handleZoomIn}
            className="p-1.5 hover:bg-slate-800 text-slate-300 hover:text-amber-400 rounded-lg transition-colors cursor-pointer active:scale-95"
            title="Aumentar Zoom"
          >
            <ZoomIn className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Track Legend Footer */}
      <div className="flex flex-wrap items-center justify-between gap-3 mt-2.5 pt-2 border-t border-slate-900 text-[11px] text-slate-400 font-mono">
        <div className="flex flex-wrap items-center gap-4">
          <div className="flex items-center gap-1.5">
            <div className="w-2.5 h-2.5 rounded-full bg-amber-400 shadow-[0_0_8px_#facc15]" />
            <span>🅿️ Agendados</span>
          </div>
          <div className="flex items-center gap-1.5">
            <div className="w-2.5 h-2.5 rounded-full bg-cyan-400 shadow-[0_0_8px_#22d3ee]" />
            <span>Check-in & Diagnóstico</span>
          </div>
          <div className="flex items-center gap-1.5">
            <div className="w-2.5 h-2.5 rounded-full bg-yellow-400 shadow-[0_0_8px_#facc15]" />
            <span>Orçamento</span>
          </div>
          <div className="flex items-center gap-1.5">
            <div className="w-2.5 h-2.5 rounded-full bg-orange-500 shadow-[0_0_8px_#f97316]" />
            <span>Execução (Boxes)</span>
          </div>
          <div className="flex items-center gap-1.5">
            <div className="w-2.5 h-2.5 rounded-full bg-rose-500 shadow-[0_0_8px_#f43f5e]" />
            <span>Stand By (Quebrados)</span>
          </div>
          <div className="flex items-center gap-1.5">
            <div className="w-2.5 h-2.5 rounded-full bg-emerald-400 shadow-[0_0_8px_#34d399]" />
            <span>Finalização & Pódio 🏆</span>
          </div>
        </div>

        <div className="text-slate-500 text-[10px] flex items-center gap-2">
          <span>💡 Dica: Toque na etapa para focar ou use 2 dedos para zoom</span>
          <span>•</span>
          <span>RACE CONTROL CIRCUIT</span>
        </div>
      </div>

      {/* Modal / Popup for Podium Tier Vehicle List */}
      {podiumModalTier && (
        <div className="fixed inset-0 z-[10000] flex items-center justify-center p-4 bg-black/80 backdrop-blur-md animate-fadeIn">
          <div className={`w-full max-w-2xl rounded-2xl border p-5 shadow-2xl space-y-4 max-h-[90vh] overflow-y-auto ${
            isLightMode ? 'bg-white border-slate-200 text-slate-800' : 'bg-[#091124] border-amber-500/40 text-slate-100'
          }`}>
            {/* Modal Header */}
            <div className="flex items-center justify-between pb-3 border-b border-slate-200 dark:border-slate-800">
              <div className="flex items-center gap-3">
                <div className={`p-2.5 rounded-xl text-xl font-bold border ${
                  podiumModalTier === 'ouro' ? 'bg-amber-500/20 border-amber-500/40 text-amber-400' :
                  podiumModalTier === 'prata' ? 'bg-slate-400/20 border-slate-400/40 text-slate-300' :
                  'bg-amber-800/20 border-amber-700/40 text-amber-500'
                }`}>
                  {podiumModalTier === 'ouro' ? '🥇' : podiumModalTier === 'prata' ? '🥈' : '🥉'}
                </div>
                <div>
                  <h3 className="text-lg font-black tracking-wide uppercase flex items-center gap-2">
                    {podiumModalTier === 'ouro' ? 'PÓDIO OURO 🥇' : podiumModalTier === 'prata' ? 'PÓDIO PRATA 🥈' : 'PÓDIO BRONZE 🥉'}
                  </h3>
                  <p className="text-xs text-muted-foreground">
                    {podiumModalTier === 'ouro' ? 'Veículos entregues no prazo máximo com excelência' :
                     podiumModalTier === 'prata' ? 'Veículos concluídos com ótimo tempo e padrão' :
                     'Veículos concluídos ou com retrabalho/atraso monitorado'}
                  </p>
                </div>
              </div>

              {/* Tabs inside modal to switch tier */}
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setPodiumModalTier('ouro')}
                  className={`px-2.5 py-1 rounded-lg text-xs font-bold transition-all border cursor-pointer ${
                    podiumModalTier === 'ouro' ? 'bg-amber-500 text-black border-amber-400' : 'bg-slate-900/50 text-slate-400 border-slate-800'
                  }`}
                >
                  🥇 Ouro
                </button>
                <button
                  type="button"
                  onClick={() => setPodiumModalTier('prata')}
                  className={`px-2.5 py-1 rounded-lg text-xs font-bold transition-all border cursor-pointer ${
                    podiumModalTier === 'prata' ? 'bg-slate-300 text-black border-slate-200' : 'bg-slate-900/50 text-slate-400 border-slate-800'
                  }`}
                >
                  🥈 Prata
                </button>
                <button
                  type="button"
                  onClick={() => setPodiumModalTier('bronze')}
                  className={`px-2.5 py-1 rounded-lg text-xs font-bold transition-all border cursor-pointer ${
                    podiumModalTier === 'bronze' ? 'bg-amber-700 text-white border-amber-600' : 'bg-slate-900/50 text-slate-400 border-slate-800'
                  }`}
                >
                  🥉 Bronze
                </button>
                <button
                  type="button"
                  onClick={() => setPodiumModalTier(null)}
                  className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors text-lg font-black ml-2 cursor-pointer"
                >
                  ✕
                </button>
              </div>
            </div>

            {/* List of Vehicles */}
            {(() => {
              const tierVehicles = getFinishedVehiclesByTier(podiumModalTier);
              if (tierVehicles.length === 0) {
                return (
                  <div className="p-8 text-center rounded-xl border border-dashed border-slate-800/80 my-4 space-y-2">
                    <Trophy className="w-10 h-10 mx-auto text-amber-500/50" />
                    <p className="text-sm font-bold text-slate-300">Nenhum veículo neste grau do pódio ainda.</p>
                    <p className="text-xs text-slate-500">Conclua Ordens de Serviço no Race Control para preencher o pódio da vitória.</p>
                  </div>
                );
              }

              return (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                  {tierVehicles.map(v => (
                    <div
                      key={v.id}
                      onClick={() => {
                        setPodiumModalTier(null);
                        if (onSelectVehicle) onSelectVehicle(v);
                      }}
                      className={`p-3 rounded-xl border transition-all cursor-pointer hover:scale-[1.02] flex flex-col justify-between space-y-2.5 ${
                        isLightMode ? 'bg-slate-50 border-slate-200 hover:border-amber-500' : 'bg-slate-900/90 border-slate-800 hover:border-amber-500/80'
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <span className="w-3 h-3 rounded-full shadow-sm" style={{ backgroundColor: v.corCarro }} />
                          <span className="font-mono font-black text-amber-400 text-sm">{v.placa}</span>
                        </div>
                        <span className="font-mono text-xs px-2 py-0.5 rounded bg-slate-800 text-slate-300 font-bold">
                          OS-{v.osNumber}
                        </span>
                      </div>

                      <div className="text-xs space-y-1">
                        <p className="font-bold text-foreground truncate">{v.modelo}</p>
                        <p className="text-muted-foreground truncate">👤 {v.cliente}</p>
                      </div>

                      <div className="flex items-center justify-between text-[11px] font-mono pt-2 border-t border-slate-800/60">
                        <span className="text-emerald-400 font-bold">100% Concluído</span>
                        <span className="text-amber-400 font-bold flex items-center gap-1">Inspecionar 🔍</span>
                      </div>
                    </div>
                  ))}
                </div>
              );
            })()}
          </div>
        </div>
      )}
    </div>
  );
};
