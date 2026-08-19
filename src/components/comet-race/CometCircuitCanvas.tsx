import React, { useState, useRef, useEffect } from 'react';
import { Sun, CloudRain, Moon, ZoomIn, ZoomOut, RefreshCw, Sparkles, CheckCircle, Clock, Volume2, Flame, AlertTriangle, Trophy, Calendar, Wrench, ShieldCheck, ArrowRight, Play, Maximize2, Minimize2 } from 'lucide-react';
import { CometVehicle, WeatherMode, VehicleStage } from '@/types/cometRace';
import { cometAudio } from '@/utils/cometAudio';
import { toast } from 'sonner';

interface CometCircuitCanvasProps {
  vehicles: CometVehicle[];
  onSelectVehicle: (vehicle: CometVehicle) => void;
  onMoveStage?: (vehicleId: string, newStage: VehicleStage) => void;
  onCancelScheduled?: (vehicle: CometVehicle) => void;
  onOpenAgenda?: (vehicle: CometVehicle) => void;
  onNewAgendamento?: () => void;
  isSimulating: boolean;
  weather: WeatherMode;
  setWeather: (w: WeatherMode) => void;
  isLightMode?: boolean;
  isExpandedView?: boolean;
  onToggleExpandView?: () => void;
}

export const CometCircuitCanvas: React.FC<CometCircuitCanvasProps> = ({
  vehicles,
  onSelectVehicle,
  onMoveStage,
  onCancelScheduled,
  onOpenAgenda,
  onNewAgendamento,
  isSimulating,
  weather,
  setWeather,
  isLightMode = false,
  isExpandedView = false,
  onToggleExpandView,
}) => {
  const [zoom, setZoom] = useState<number>(1);
  const [boxCount, setBoxCount] = useState<number>(6);
  const [hoveredVehicle, setHoveredVehicle] = useState<CometVehicle | null>(null);
  const [podiumModalTier, setPodiumModalTier] = useState<'ouro' | 'prata' | 'bronze' | null>(null);
  const [bouncingTier, setBouncingTier] = useState<'ouro' | 'prata' | 'bronze' | null>(null);
  const prevFinishedCountRef = useRef<number>(0);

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

  // Drag and Drop State
  const [draggedVehicle, setDraggedVehicle] = useState<CometVehicle | null>(null);
  const [dragPos, setDragPos] = useState<{ x: number; y: number } | null>(null);
  const [hoveredStageTarget, setHoveredStageTarget] = useState<VehicleStage | null>(null);
  const svgRef = useRef<SVGSVGElement | null>(null);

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

  // Scheduled vehicles sorted ascending so earliest ("que estão para entrar primeiro") appear first
  const scheduledVehiclesAll = vehicles.filter(v => v.stage === 'wf_agendamento');
  const sortedScheduledVehicles = [...scheduledVehiclesAll].sort(
    (a, b) => getVehicleScheduledTimestamp(a) - getVehicleScheduledTimestamp(b)
  );

  // Limit to ONLY 4 vehicles as requested ("Para ficar organizado, deixe aparecer apenas 4 carros com seus cards de identificação")
  const visibleScheduledVehicles = sortedScheduledVehicles.slice(0, 4);

  // Podium classification logic
  const getPodiumData = () => {
    const finished = vehicles.filter(
      v => v.stage === 'wf_finalizado' || v.stage === 'podio' || v.stage === 'st6' || v.progress === 100
    );

    const ouro = finished.find(v => (v.tempoMinutos || 0) <= 75 && !v.hasRetrabalho) || finished[0];
    const prata = finished.find(v => v.id !== ouro?.id && ((v.tempoMinutos || 0) <= 120 || !v.hasRetrabalho)) || finished.find(v => v.id !== ouro?.id);
    const bronze = finished.find(v => v.id !== ouro?.id && v.id !== prata?.id);

    const result = [];
    if (ouro) {
      result.push({
        tipo: 'ouro',
        medalhaTitle: 'OURO 🥇',
        icon: '🥇',
        badgeColor: 'border-amber-500/80 bg-amber-500/20 text-amber-300',
        cardBorderBg: 'border-amber-500/60 bg-gradient-to-b from-amber-950/40 via-[#0b1329] to-[#070c18]',
        criterio: 'Sem problemas e finalizado antes ou próximo do tempo previsto',
        vehicle: ouro
      });
    }
    if (prata) {
      result.push({
        tipo: 'prata',
        medalhaTitle: 'PRATA 🥈',
        icon: '🥈',
        badgeColor: 'border-slate-300/80 bg-slate-400/20 text-slate-200',
        cardBorderBg: 'border-slate-400/60 bg-gradient-to-b from-slate-900/50 via-[#0b1329] to-[#070c18]',
        criterio: 'Bom tempo de execução',
        vehicle: prata
      });
    }
    if (bronze) {
      result.push({
        tipo: 'bronze',
        medalhaTitle: 'BRONZE 🥉',
        icon: '🥉',
        badgeColor: 'border-amber-800/80 bg-amber-900/30 text-amber-500',
        cardBorderBg: 'border-amber-800/60 bg-gradient-to-b from-amber-950/50 via-[#0b1329] to-[#070c18]',
        criterio: 'Finalizado e entregue ao cliente',
        vehicle: bronze
      });
    }
    return result;
  };

  const podiumData = getPodiumData();

  const handleZoomIn = () => setZoom(prev => Math.min(prev + 0.15, 1.5));
  const handleZoomOut = () => setZoom(prev => Math.max(prev - 0.15, 0.7));
  const handleResetZoom = () => setZoom(1);

  // Convert Mouse/Touch client event to SVG 1580x720 coordinates
  const getSVGCoordinates = (clientX: number, clientY: number) => {
    if (!svgRef.current) return { x: 0, y: 0 };
    const rect = svgRef.current.getBoundingClientRect();
    const x = ((clientX - rect.left) / rect.width) * 1580;
    const y = ((clientY - rect.top) / rect.height) * 720;
    return { x, y };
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

  const handlePointerDown = (e: React.PointerEvent, vehicle: CometVehicle) => {
    e.stopPropagation();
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

  // Map vehicles to realistic isometric track & two-lane (duas mãos) coordinates
  const getVehicleCoordinates = (vehicle: CometVehicle) => {
    if (!vehicle || !vehicle.id) {
      return { x: 200, y: 200, rotation: 0, labelPos: 'top' as const };
    }
    const st = vehicle.stage || 'wf_checkin';
    
    // Find index of this vehicle among all vehicles in the same stage group deterministically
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

    const lane = currIndex % 2; // 0 = faixa interna, 1 = faixa externa (duas mãos)
    const row = Math.floor(currIndex / 2);
    const stagger = lane === 0 ? 25 : -25; // Um mais para frente que o outro

    // 0. AGENDAMENTO (Estacionamento de Agendados) - Top Left Outside Track (4-Column x 2-Row Compact Grid)
    if (st === 'wf_agendamento') {
      const slotX = 30 + (currIndex % 4) * 106;
      const slotY = 48 + Math.floor(currIndex / 4) * 38;
      return { x: slotX, y: slotY, rotation: 0, labelPos: 'bottom' as const, isParked: true };
    }

    // 1. ENTRADA (Check-in) - Mão dupla subindo a pista esquerda
    if (st === 'wf_checkin' || st === 'entrada') {
      const baseX = lane === 0 ? 205 : 165;
      const baseY = 430 - (row * 70) - stagger;
      return { x: baseX, y: baseY, rotation: 270, labelPos: 'right' as const };
    }

    // 2. DIAGNÓSTICO - Mão dupla reta superior esquerda (indo para a direita)
    if (st === 'wf_diagnostico' || st === 'diagnostico') {
      const baseX = 460 + (row * 85) + stagger;
      const baseY = lane === 0 ? 215 : 180;
      return { x: baseX, y: baseY, rotation: 0, labelPos: 'top' as const };
    }

    // 3. ORÇAMENTO & LIBERADO - Mão dupla reta superior direita (indo para a direita)
    if (st === 'wf_orcamento' || st === 'orcamento' || st === 'wf_liberado') {
      const baseX = 880 + (row * 85) + stagger;
      const baseY = lane === 0 ? 215 : 180;
      return { x: baseX, y: baseY, rotation: 0, labelPos: 'top' as const };
    }

    // 4. EXECUÇÃO (Boxes / Pit Bays) - Estacionados no Elevador do Box!
    if (st === 'wf_execucao' || st === 'execucao') {
      const boxSlotIdx = currIndex % boxCount;
      const baseX = 460 + boxSlotIdx * 100;
      const baseY = 370;
      return { x: baseX, y: baseY, rotation: 0, labelPos: 'bottom' as const, isInsideBox: true };
    }

    // 5. TESTES DE PISTA - Mão dupla na curva direita (descendo a pista)
    if (st === 'wf_testes') {
      const baseX = lane === 0 ? 1440 : 1480;
      const baseY = 300 + (row * 70) + stagger;
      return { x: baseX, y: baseY, rotation: 90, labelPos: 'right' as const };
    }

    // 6. STAND BY - Area de escape / quebrados (virados de lado com fumaça!)
    if (st === 'standby') {
      const baseX = lane === 0 ? 110 : 70;
      const baseY = 580 + (row * 45);
      return { x: baseX, y: baseY, rotation: 135, labelPos: 'right' as const, isBroken: true };
    }

    // 7. FINALIZAÇÃO & ENTREGA - Mão dupla reta inferior PÓS-FAIXA QUADRICULADA (indo para a esquerda)
    if (st === 'wf_finalizado' || st === 'podio' || st === 'finalizacao' || st === 'wf_cancelado') {
      const baseX = 980 - (row * 85) - stagger;
      const baseY = lane === 0 ? 600 : 640;
      return { x: baseX, y: baseY, rotation: 180, labelPos: 'bottom' as const, isFinished: true };
    }

    // Fallback
    return { x: 300 + (row * 60), y: 200, rotation: 0, labelPos: 'top' as const };
  };

  // Pit box definitions
  const pitBoxes = Array.from({ length: boxCount }).map((_, i) => ({
    id: `box-0${i + 1}`,
    number: `BOX 0${i + 1}`,
    x: 460 + i * 100,
    y: 370,
    especialidade: i === 0 ? 'Motor & Turbo' : i === 1 ? 'Suspensão & Freios' : i === 2 ? 'Injeção Eletrônica' : i === 3 ? 'Câmbio GT3' : i === 4 ? 'Elétrica & ECU' : 'Revisão Geral'
  }));

  // Handle Escape key to exit fullscreen expanded view mode
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isExpandedView && onToggleExpandView) {
        onToggleExpandView();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isExpandedView, onToggleExpandView]);

  return (
    <div className={`transition-all duration-300 flex flex-col ${
      isExpandedView
        ? 'fixed inset-0 z-[9999] w-screen h-screen p-4 overflow-hidden shadow-2xl ' +
          (isLightMode ? 'bg-slate-100 text-slate-900' : 'bg-[#030712] text-slate-100')
        : 'border rounded-2xl p-2 shadow-2xl relative overflow-hidden h-full min-h-[680px] ' +
          (isLightMode ? 'bg-white border-slate-200' : 'bg-[#070c18] border-slate-800/80')
    }`}>
      {/* Top Track Controls Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 mb-3 z-10">
        <div className="flex items-center gap-2">
          <span className="bg-gradient-to-r from-orange-500 via-amber-500 to-yellow-400 text-slate-950 font-black text-[11px] px-2.5 py-1 rounded-md tracking-wider uppercase shadow-md flex items-center gap-1.5">
            <Sparkles className="w-3.5 h-3.5" />
            RACE CONTROL CIRCUIT
          </span>
          <div className="flex items-center gap-2 text-xs font-mono ml-2">
            <span className={isLightMode ? "text-slate-300" : "text-slate-600"}>|</span>
            <span className={`font-semibold ${isLightMode ? "text-slate-700" : "text-slate-300"}`}>BOXES NO PIT LANE:</span>
            <select
              value={boxCount}
              onChange={(e) => {
                setBoxCount(Number(e.target.value));
                cometAudio.playPitWrenchSound();
              }}
              className={`border font-bold rounded-lg px-2.5 py-1 text-xs focus:outline-none focus:border-amber-500 cursor-pointer shadow-inner ${
                isLightMode ? 'bg-slate-50 border-slate-300 text-amber-700' : 'bg-slate-900 border-slate-700 text-amber-400'
              }`}
            >
              <option value={4}>4 BOXES (BAYS)</option>
              <option value={6}>6 BOXES (BAYS)</option>
              <option value={8}>8 BOXES (BAYS)</option>
            </select>
          </div>
        </div>

        {/* Weather & Zoom Toolbar */}
        <div className="flex items-center gap-2">
          {/* Audio Quick Test Buttons */}
          <div className={`flex items-center border p-1 rounded-lg gap-1 text-[11px] font-mono ${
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

          <div className={`h-4 w-px ${isLightMode ? 'bg-slate-300' : 'bg-slate-800'}`} />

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

          {/* Zoom Buttons */}
          <div className={`flex items-center border p-0.5 rounded-lg ${
            isLightMode ? 'bg-slate-100 border-slate-300 text-slate-600' : 'bg-slate-900/90 border-slate-800 text-slate-400'
          }`}>
            <button onClick={handleZoomIn} className="p-1.5 hover:text-slate-900 dark:hover:text-white rounded transition-colors cursor-pointer" title="Aumentar Zoom">
              <ZoomIn className="w-3.5 h-3.5" />
            </button>
            <button onClick={handleZoomOut} className="p-1.5 hover:text-slate-900 dark:hover:text-white rounded transition-colors cursor-pointer" title="Diminuir Zoom">
              <ZoomOut className="w-3.5 h-3.5" />
            </button>
            <button onClick={handleResetZoom} className="p-1.5 hover:text-slate-900 dark:hover:text-white rounded transition-colors cursor-pointer" title="Resetar Zoom">
              <RefreshCw className="w-3.5 h-3.5" />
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
                <span>{isExpandedView ? "Sair da Tela Única" : "Tela Única (Circuito)"}</span>
              </button>
            </>
          )}
        </div>
      </div>

      {/* Main Track Viewport Container */}
      <div className={`relative flex-1 rounded-xl border overflow-hidden flex items-center justify-center transition-colors duration-700 ${
        isLightMode
          ? 'bg-slate-100 border-slate-200'
          : weather === 'night' 
          ? 'bg-[#030612] border-slate-900/90' 
          : weather === 'rain'
          ? 'bg-[#060c1c] border-slate-900/90'
          : 'bg-[#091022] border-slate-900/90'
      }`}>
        {/* Rain Effect */}
        {weather === 'rain' && (
          <div className="absolute inset-0 pointer-events-none bg-[radial-gradient(#38bdf8_1px,transparent_1px)] [background-size:18px_18px] opacity-30 animate-pulse z-20" />
        )}

        {/* SVG Photorealistic Racetrack Canvas */}
        <div 
          className="w-full h-full flex items-center justify-center transition-transform duration-300 ease-out cursor-grab active:cursor-grabbing p-1"
          style={{ transform: `scale(${zoom})` }}
        >
          <svg
            ref={svgRef}
            viewBox="0 0 1580 720"
            className="w-full h-full max-h-[85vh] object-contain drop-shadow-2xl select-none touch-none"
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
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

            {/* --- 🅿️ ESTACIONAMENTO DE AGENDADOS (COMPLETELY OUTSIDE THE TRACK - TOP LEFT) --- */}
            <g transform="translate(18, 12)">
              {/* Parking Lot Ground Apron */}
              <rect
                x="0"
                y="0"
                width="500"
                height="165"
                rx="14"
                fill={isLightMode ? "#ffffff" : "#0c1527"}
                stroke={isLightMode ? "#cbd5e1" : "#1e293b"}
                strokeWidth="2"
                filter="url(#dropShadow)"
              />
              <rect
                x="6"
                y="6"
                width="488"
                height="153"
                rx="10"
                fill={isLightMode ? "#f8fafc" : "#09101d"}
                stroke={isLightMode ? "#cbd5e1" : "#334155"}
                strokeWidth="1"
                strokeDasharray="4 4"
              />

              {/* Parking Lot Title Card */}
              <foreignObject x="12" y="8" width="476" height="28">
                <div className={`border rounded-lg px-2.5 py-1 text-xs font-bold flex items-center justify-between shadow-sm ${
                  isLightMode 
                    ? 'bg-white border-cyan-300 text-cyan-800' 
                    : 'bg-slate-900/90 border-cyan-500/50 text-cyan-300'
                }`}>
                  <div className="flex items-center gap-1.5 font-mono">
                    <span className="text-amber-500">🅿️</span>
                    <span className="font-extrabold uppercase">ESTACIONAMENTO • AGENDADOS</span>
                  </div>

                  <div className="flex items-center gap-2">
                    <span className={`text-[10px] px-2 py-0.5 rounded font-mono font-black ${
                      isLightMode ? 'bg-cyan-100 text-cyan-800' : 'bg-cyan-500/20 text-cyan-300'
                    }`}>
                      {visibleScheduledVehicles.length} DE {scheduledVehiclesAll.length} AGENDADOS
                    </span>

                    {/* Botão para Agendar Carro */}
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        if (onNewAgendamento) onNewAgendamento();
                      }}
                      className="flex items-center gap-1 bg-amber-500 hover:bg-amber-400 text-slate-950 px-2 py-0.5 rounded font-mono font-black text-[10px] transition-transform active:scale-95 shadow"
                      title="Agendar novo veículo no CarControl"
                    >
                      <span className="text-xs font-black">+</span>
                      <span>AGENDAR</span>
                    </button>
                  </div>
                </div>
              </foreignObject>

              {/* 4 Car Bays inside Parking Lot */}
              {visibleScheduledVehicles.length === 0 ? (
                <g 
                  className="cursor-pointer" 
                  onClick={() => onNewAgendamento && onNewAgendamento()}
                >
                  <text x="250" y="82" textAnchor="middle" fill={isLightMode ? "#94a3b8" : "#475569"} fontSize="11" fontFamily="monospace" fontWeight="medium">
                    Nenhum veículo agendado no momento
                  </text>
                  <rect x="170" y="98" width="160" height="26" rx="13" fill="#f59e0b" filter="url(#dropShadow)" />
                  <text x="250" y="115" textAnchor="middle" fill="#000000" fontSize="10" fontFamily="monospace" fontWeight="900">
                    + AGENDAR NOVO CARRO
                  </text>
                </g>
              ) : (
                visibleScheduledVehicles.map((veh, slotIdx) => {
                  const sx = 68 + slotIdx * 120;
                  const sy = 110;

                  return (
                    <g key={veh.id} transform={`translate(${sx}, ${sy})`}>
                      {/* Marked Parking Space Bay */}
                      <rect
                        x="-52"
                        y="-42"
                        width="104"
                        height="84"
                        rx="8"
                        fill={isLightMode ? "#f1f5f9" : "#091222"}
                        stroke={isLightMode ? "#cbd5e1" : "#1e293b"}
                        strokeWidth="1"
                        strokeDasharray="3 3"
                      />

                      {/* 1º A ENTRAR Badge */}
                      {slotIdx === 0 && (
                        <g transform="translate(0, -45)">
                          <rect x="-38" y="-8" width="76" height="15" rx="4" fill="#f59e0b" filter="url(#dropShadow)" />
                          <text x="0" y="2.5" textAnchor="middle" fill="#000000" fontWeight="900" fontSize="7.5" fontFamily="monospace">
                            1º A ENTRAR ⚡
                          </text>
                        </g>
                      )}

                      {/* GT3 HYPERCAR GRAPHIC (Facing Right) */}
                      <g transform="translate(0, 10)">
                        {/* Shadow & Glow */}
                        <ellipse cx="-2" cy="3" rx="24" ry="12" fill="#000000" opacity="0.65" />
                        <ellipse cx="0" cy="0" rx="22" ry="11" fill={veh.corCarro || "#38bdf8"} opacity="0.5" filter="url(#glowCyanFilter)" />

                        {/* Wheels */}
                        <rect x="10" y="-14" width="9" height="4" rx="1.5" fill="#090d16" stroke="#475569" strokeWidth="0.8" />
                        <rect x="10" y="10" width="9" height="4" rx="1.5" fill="#090d16" stroke="#475569" strokeWidth="0.8" />
                        <rect x="-16" y="-14" width="9" height="4" rx="1.5" fill="#090d16" stroke="#475569" strokeWidth="0.8" />
                        <rect x="-16" y="10" width="9" height="4" rx="1.5" fill="#090d16" stroke="#475569" strokeWidth="0.8" />

                        {/* Front Carbon Splitter */}
                        <path d="M 20 -10 L 25 -6 L 25 6 L 20 10 Z" fill="#0f172a" stroke="#334155" strokeWidth="0.8" />

                        {/* Chassis Hull */}
                        <rect
                          x="-20"
                          y="-11"
                          width="42"
                          height="22"
                          rx="5"
                          fill={veh.corCarro || "#38bdf8"}
                          stroke="#f8fafc"
                          strokeWidth="1.2"
                          filter="url(#dropShadow)"
                        />

                        {/* Hood Vents */}
                        <path d="M 8 -6 L 16 -3 L 16 3 L 8 6 Z" fill="#020617" opacity="0.6" />

                        {/* Racing Stripes */}
                        <line x1="-18" y1="-2" x2="22" y2="-2" stroke="#ffffff" strokeWidth="1.2" opacity="0.75" />
                        <line x1="-18" y1="2" x2="22" y2="2" stroke="#ffffff" strokeWidth="1.2" opacity="0.75" />

                        {/* Windshield Canopy */}
                        <path d="M -8 -7 L 8 -5 L 12 0 L 8 5 L -8 7 Z" fill="#020617" stroke="#38bdf8" strokeWidth="0.8" />

                        {/* Rear Wing */}
                        <rect x="-24" y="-13" width="4" height="26" rx="1" fill="#090d16" stroke={veh.corCarro || "#38bdf8"} strokeWidth="1" />

                        {/* Headlights */}
                        <circle cx="21" cy="-7" r="2" fill="#ffffff" filter="url(#glowCyanFilter)" />
                        <circle cx="21" cy="7" r="2" fill="#ffffff" filter="url(#glowCyanFilter)" />

                        {/* Tail Lights */}
                        <rect x="-21" y="-8" width="2" height="4" fill="#ef4444" filter="url(#glowOrangeFilter)" />
                        <rect x="-21" y="4" width="2" height="4" fill="#ef4444" filter="url(#glowOrangeFilter)" />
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
                          x="-46"
                          y="-11"
                          width="92"
                          height="22"
                          rx="11"
                          fill="#030712"
                          stroke={veh.corCarro || "#38bdf8"}
                          strokeWidth="1.5"
                          filter="url(#dropShadow)"
                        />

                        {/* Placa & Data Text */}
                        <text x="-2" y="1" textAnchor="middle" fill="#ffffff" fontWeight="900" fontSize="8" fontFamily="monospace">
                          {veh.placa} • <tspan fill="#38bdf8">{formatVehicleDateAndHour(veh)}</tspan>
                        </text>

                        {/* Cancel Button (Botão de Cancelar Agendamento) */}
                        <g
                          transform="translate(38, 0)"
                          className="cursor-pointer hover:scale-125 transition-transform"
                          onClick={(e) => {
                            e.stopPropagation();
                            if (onCancelScheduled) onCancelScheduled(veh);
                          }}
                        >
                          <circle cx="0" cy="0" r="7.5" fill="#ef4444" stroke="#ffffff" strokeWidth="1" filter="url(#dropShadow)" />
                          <text x="0" y="2.5" textAnchor="middle" fill="#ffffff" fontSize="8" fontWeight="black">✕</text>
                        </g>
                      </g>
                    </g>
                  );
                })
              )}
            </g>

            {/* --- MAIN WIDER ASPHALT RACETRACK LOOP (STRETCHED TO FULL WIDTH) --- */}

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

            {/* Asphalt Main Surface (Super Wide 100px Asphalt) */}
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

            {/* Checkered Finish Line Grid (Faixa Quadriculada INSIDE ASPHALT: y=570 to 670) */}
            <g transform="translate(940, 570)">
              <rect width="28" height="100" fill="url(#checkeredPattern)" stroke="#ffffff" strokeWidth="2" filter="url(#dropShadow)" />
              <text x="14" y="-8" textAnchor="middle" fill="#ffffff" fontWeight="900" fontSize="11" fontFamily="monospace" letterSpacing="1">
                CHEGADA 🏁
              </text>
            </g>

            {/* --- STAGE CARDS / BANNERS OUTSIDE THE TRACK --- */}

            {/* 1. ENTRADA & CHECK-IN (Outside Left Curve) */}
            <foreignObject x="30" y="310" width="130" height="50">
              <div className={`border-2 rounded-xl p-2 shadow-xl text-center backdrop-blur transition-colors ${
                isLightMode ? 'bg-white/95 border-cyan-500 text-slate-800' : 'bg-slate-900/95 border-cyan-500/80 text-slate-100'
              }`}>
                <p className="text-[10px] font-black font-mono text-cyan-500 uppercase tracking-wider flex items-center justify-center gap-1">
                  <span>🏁</span> 1. ENTRADA
                </p>
                <p className={`text-[9px] font-semibold ${isLightMode ? 'text-slate-600' : 'text-slate-300'}`}>Check-in & Triagem</p>
              </div>
            </foreignObject>

            {/* 2. DIAGNÓSTICO (Outside Top Left Straight) */}
            <foreignObject x="450" y="125" width="160" height="50">
              <div className={`border-2 rounded-xl p-2 shadow-xl text-center backdrop-blur transition-colors ${
                isLightMode ? 'bg-white/95 border-sky-500 text-slate-800' : 'bg-slate-900/95 border-sky-500/80 text-slate-100'
              }`}>
                <p className="text-[10px] font-black font-mono text-sky-500 uppercase tracking-wider flex items-center justify-center gap-1">
                  <span>🔍</span> 2. DIAGNÓSTICO
                </p>
                <p className={`text-[9px] font-semibold ${isLightMode ? 'text-slate-600' : 'text-slate-300'}`}>Análise & Scanner</p>
              </div>
            </foreignObject>

            {/* 3. ORÇAMENTO (Outside Top Right Straight) */}
            <foreignObject x="880" y="125" width="170" height="50">
              <div className={`border-2 rounded-xl p-2 shadow-xl text-center backdrop-blur transition-colors ${
                isLightMode ? 'bg-white/95 border-yellow-500 text-slate-800' : 'bg-slate-900/95 border-yellow-500/80 text-slate-100'
              }`}>
                <p className="text-[10px] font-black font-mono text-yellow-600 uppercase tracking-wider flex items-center justify-center gap-1">
                  <span>📋</span> 3. ORÇAMENTO
                </p>
                <p className={`text-[9px] font-semibold ${isLightMode ? 'text-slate-600' : 'text-slate-300'}`}>Aprovação de Serviços</p>
              </div>
            </foreignObject>

            {/* 4. EXECUÇÃO / PIT BAYS (Center Region Card) */}
            <foreignObject x="540" y="270" width="220" height="42">
              <div className={`border-2 rounded-xl px-3 py-1.5 shadow-xl text-center backdrop-blur transition-colors ${
                isLightMode ? 'bg-white/95 border-orange-500 text-slate-800' : 'bg-slate-900/95 border-orange-500/80 text-slate-100'
              }`}>
                <p className="text-[11px] font-black font-mono text-orange-500 uppercase tracking-wider flex items-center justify-center gap-1.5">
                  <span>🛠️</span> 4. EXECUÇÃO • PIT BAYS
                </p>
                <p className={`text-[9px] font-semibold ${isLightMode ? 'text-slate-600' : 'text-slate-300'}`}>Boxes de Manutenção Ativa</p>
              </div>
            </foreignObject>

            {/* 5. TESTES DE PISTA (Outside Right Curve) */}
            <foreignObject x="1420" y="340" width="140" height="50">
              <div className={`border-2 rounded-xl p-2 shadow-xl text-center backdrop-blur transition-colors ${
                isLightMode ? 'bg-white/95 border-purple-500 text-slate-800' : 'bg-slate-900/95 border-purple-500/80 text-slate-100'
              }`}>
                <p className="text-[10px] font-black font-mono text-purple-600 uppercase tracking-wider flex items-center justify-center gap-1">
                  <span>⚙️</span> 5. TESTES
                </p>
                <p className={`text-[9px] font-semibold ${isLightMode ? 'text-slate-600' : 'text-slate-300'}`}>Pista & Validação</p>
              </div>
            </foreignObject>

            {/* 6. STAND BY / QUEBRADOS (Outside Bottom Left) */}
            <foreignObject x="30" y="590" width="160" height="50">
              <div className={`border-2 rounded-xl p-2 shadow-xl text-center backdrop-blur transition-colors ${
                isLightMode ? 'bg-white/95 border-red-500 text-slate-800' : 'bg-slate-900/95 border-red-500/80 text-slate-100'
              }`}>
                <p className="text-[10px] font-black font-mono text-red-500 uppercase tracking-wider flex items-center justify-center gap-1">
                  <span>⚠️</span> 6. STAND BY
                </p>
                <p className={`text-[9px] font-semibold ${isLightMode ? 'text-slate-600' : 'text-slate-300'}`}>Aguardando Peça / Retenção</p>
              </div>
            </foreignObject>

            {/* 7. FINALIZAÇÃO & ENTREGA (Outside Bottom Straight - Below Asphalt) */}
            <foreignObject x="700" y="640" width="180" height="50">
              <div className={`border-2 rounded-xl p-2 shadow-xl text-center backdrop-blur transition-colors ${
                isLightMode ? 'bg-white/95 border-emerald-500 text-slate-800' : 'bg-slate-900/95 border-emerald-500/80 text-slate-100'
              }`}>
                <p className="text-[10px] font-black font-mono text-emerald-600 uppercase tracking-wider flex items-center justify-center gap-1">
                  <span>🏁</span> 7. FINALIZAÇÃO
                </p>
                <p className={`text-[9px] font-semibold ${isLightMode ? 'text-slate-600' : 'text-slate-300'}`}>Pós Faixa Quadriculada</p>
              </div>
            </foreignObject>

            {/* --- 🛠️ PIT BOXES / BOX BAYS ("AS CAIXA PARA CADA CARRO") --- */}
            <g transform="translate(0, 0)">
              {pitBoxes.map((box, bIdx) => {
                const execucaoVehicles = vehicles.filter(v => v.stage === 'wf_execucao' || v.stage === 'execucao');
                const vehInBox = execucaoVehicles.find(v => v.boxSlot === box.id) || execucaoVehicles[bIdx];
                
                return (
                  <g key={box.id} transform={`translate(${box.x}, ${box.y})`}>
                    {/* Outer Box Bay Container Rectangle / Physical Box Frame */}
                    <rect
                      x="-42"
                      y="-40"
                      width="84"
                      height="80"
                      rx="10"
                      fill={isLightMode ? "#ffffff" : "#0a101f"}
                      stroke={vehInBox ? "#f97316" : isLightMode ? "#cbd5e1" : "#334155"}
                      strokeWidth={vehInBox ? "2" : "1"}
                      filter="url(#dropShadow)"
                    />
                    
                    {/* Metallic Hydraulic Lift Rails */}
                    <line x1="-34" y1="-28" x2="-34" y2="28" stroke={isLightMode ? "#94a3b8" : "#475569"} strokeWidth="3" />
                    <line x1="34" y1="-28" x2="34" y2="28" stroke={isLightMode ? "#94a3b8" : "#475569"} strokeWidth="3" />
                    <line x1="-38" y1="0" x2="38" y2="0" stroke={isLightMode ? "#cbd5e1" : "#334155"} strokeWidth="1.5" strokeDasharray="3 3" />

                    {/* Box Header Badge */}
                    <rect x="-38" y="-36" width="76" height="16" rx="4" fill={isLightMode ? "#f8fafc" : "#020617"} stroke={isLightMode ? "#e2e8f0" : "none"} />
                    <text x="0" y="-24" textAnchor="middle" fill={isLightMode ? "#d97706" : "#facc15"} fontWeight="900" fontSize="9" fontFamily="monospace">
                      {box.number}
                    </text>

                    {/* Status LED Light: Green = Available / Free, Orange = Car Working */}
                    <circle cx="30" cy="-28" r="3" fill={vehInBox ? "#f97316" : "#10b981"} />

                    {/* Mechanic Specialty Label */}
                    <text x="0" y="34" textAnchor="middle" fill={isLightMode ? "#475569" : "#64748b"} fontWeight="bold" fontSize="7" fontFamily="sans-serif">
                      {box.especialidade}
                    </text>
                  </g>
                );
              })}
            </g>

            {/* --- 🏆 PÓDIO (PODIUM STAND BELOW BOXES & OUTSIDE THE TRACK) --- */}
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
                {/* Silver Medal Icon on top of 2nd place stand */}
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
                {/* Golden Trophy on top of 1st place stand */}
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
                {/* Bronze Medal Icon on top of 3rd place stand */}
                <text x="75" y="28" textAnchor="middle" fontSize="18" className={bouncingTier === 'bronze' ? 'animate-bounce' : ''}>
                  🥉
                </text>
              </g>
            </g>

            {/* --- DYNAMIC VEHICLES ON CIRCUIT (DUAS MÃOS / SIDE-BY-SIDE / NO STACKING) --- */}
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
                  {/* --- SMOKE EFFECT FOR STANDBY / BROKEN CARS ("SOLTANDO FUMAÇA") --- */}
                  {coords.isBroken && (
                    <g transform="translate(14, -2)" className="pointer-events-none z-30">
                      <circle cx="0" cy="0" r="8" fill="#94a3b8" className="anim-smoke-1" />
                      <circle cx="3" cy="-3" r="10" fill="#64748b" className="anim-smoke-2" />
                      <g transform="rotate(-135)">
                        <text x="0" y="-22" textAnchor="middle" fill="#ef4444" fontSize="11" fontWeight="900">⚠️ QUEBRADO</text>
                      </g>
                    </g>
                  )}

                  {/* --- VOLUMETRIC HEADLIGHT BEAMS (ONLY IN DARK MODE) --- */}
                  {!coords.isBroken && !coords.isParked && !isLightMode && (
                    <g opacity={weather === 'night' ? 0.9 : 0.65}>
                      <polygon points="18,-7 85,-28 85,12" fill="url(#headlightBeamGrad)" />
                      <polygon points="18,7 85,-12 85,28" fill="url(#headlightBeamGrad)" />
                    </g>
                  )}

                  {/* --- EXHAUST BACKFIRE NITRO FLAME (WHEN SIMULATING) --- */}
                  {isSimulating && !coords.isBroken && !coords.isParked && (
                    <g transform="translate(-24, 0)">
                      <polygon points="0,-4 -18,-1 0,2" fill="#f59e0b" className="animate-pulse" />
                      <polygon points="0,-1 -18,1 0,4" fill="#ef4444" className="animate-pulse" />
                    </g>
                  )}

                  {/* --- TIRE SKID MARKS --- */}
                  {!coords.isParked && (
                    <g opacity="0.4">
                      <line x1="-22" y1="-9" x2="-42" y2="-9" stroke="#000000" strokeWidth="2.5" strokeDasharray="3 3" />
                      <line x1="-22" y1="9" x2="-42" y2="9" stroke="#000000" strokeWidth="2.5" strokeDasharray="3 3" />
                    </g>
                  )}

                  {/* --- REALISTIC GROUND SHADOW & NEON UNDERGLOW --- */}
                  <ellipse cx="-2" cy="3" rx="26" ry="13" fill="#000000" opacity="0.65" />
                  <ellipse cx="0" cy="0" rx="24" ry="12" fill={v.corCarro} opacity={isHovered ? "0.9" : "0.45"} filter="url(#glowCyanFilter)" />

                  {/* --- HYPERCAR GT3 BODY STRUCTURE --- */}

                  {/* Wheels */}
                  <rect x="10" y="-14" width="9" height="4" rx="1.5" fill="#090d16" stroke="#475569" strokeWidth="0.8" />
                  <rect x="10" y="10" width="9" height="4" rx="1.5" fill="#090d16" stroke="#475569" strokeWidth="0.8" />
                  <rect x="-16" y="-14" width="9" height="4" rx="1.5" fill="#090d16" stroke="#475569" strokeWidth="0.8" />
                  <rect x="-16" y="10" width="9" height="4" rx="1.5" fill="#090d16" stroke="#475569" strokeWidth="0.8" />

                  {/* Front Carbon Splitter */}
                  <path d="M 20 -10 L 25 -6 L 25 6 L 20 10 Z" fill="#0f172a" stroke="#334155" strokeWidth="0.8" />

                  {/* Main Aerodynamic Chassis Hull */}
                  <rect
                    x="-20"
                    y="-11"
                    width="42"
                    height="22"
                    rx="5"
                    fill={v.corCarro}
                    stroke={isHovered ? "#f59e0b" : "#f8fafc"}
                    strokeWidth={isHovered ? "2.2" : "1.2"}
                    filter="url(#dropShadow)"
                  />

                  {/* Hood Vents */}
                  <path d="M 8 -6 L 16 -3 L 16 3 L 8 6 Z" fill="#020617" opacity="0.6" />

                  {/* Dual Racing Stripes */}
                  <line x1="-18" y1="-2" x2="22" y2="-2" stroke="#ffffff" strokeWidth="1.2" opacity="0.75" />
                  <line x1="-18" y1="2" x2="22" y2="2" stroke="#ffffff" strokeWidth="1.2" opacity="0.75" />

                  {/* Cockpit Glass Canopy */}
                  <path d="M -8 -7 L 8 -5 L 12 0 L 8 5 L -8 7 Z" fill="#020617" stroke="#38bdf8" strokeWidth="0.8" />

                  {/* Carbon GT Rear Wing */}
                  <rect x="-24" y="-13" width="4" height="26" rx="1" fill="#090d16" stroke={v.corCarro} strokeWidth="1" />

                  {/* Headlights */}
                  <circle cx="21" cy="-7" r="2" fill="#ffffff" filter="url(#glowCyanFilter)" />
                  <circle cx="21" cy="7" r="2" fill="#ffffff" filter="url(#glowCyanFilter)" />

                  {/* Tail Lights */}
                  <rect x="-21" y="-8" width="2" height="4" fill="#ef4444" filter="url(#glowOrangeFilter)" />
                  <rect x="-21" y="4" width="2" height="4" fill="#ef4444" filter="url(#glowOrangeFilter)" />

                  {/* --- OS NUMBER TAG & PROGRESS PILL BADGE --- */}
                  <g transform={`translate(0, ${coords.labelPos === 'bottom' ? 28 : -28}) rotate(${-coords.rotation})`}>
                    <rect
                      x="-42"
                      y="-11"
                      width="84"
                      height="22"
                      rx="11"
                      fill="#030712"
                      stroke={isHovered ? "#f59e0b" : v.corCarro}
                      strokeWidth="1.5"
                      filter="url(#dropShadow)"
                    />
                    <text x="0" y="1" textAnchor="middle" fill="#ffffff" fontWeight="900" fontSize="9" fontFamily="monospace">
                      {v.placa} • <tspan fill="#f59e0b">{v.progress}%</tspan>
                    </text>
                    <rect x="-32" y="4" width="64" height="3" rx="1.5" fill="#1e293b" />
                    <rect x="-32" y="4" width={(64 * v.progress) / 100} height="3" rx="1.5" fill={v.progress === 100 ? "#10b981" : "#f97316"} />
                  </g>
                </g>
              );
            })}

            {/* --- TOP OVERLAY LAYER: FLOATING DETAILED HOVER TOOLTIP (ALWAYS RENDERED ON TOP OF ALL CARS) --- */}
            {hoveredVehicle && !draggedVehicle && (() => {
              const hCoords = getVehicleCoordinates(hoveredVehicle);
              let offsetX = -110;
              let offsetY = -150;

              if (hCoords.y < 160) {
                offsetY = 25;
              }
              if (hCoords.x < 120) {
                offsetX = -10;
              } else if (hCoords.x > 1460) {
                offsetX = -210;
              }

              return (
                <g transform={`translate(${hCoords.x}, ${hCoords.y})`} className="pointer-events-none z-50">
                  <g transform={`translate(${offsetX}, ${offsetY})`}>
                    <foreignObject width="220" height="145">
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
                <circle cx="0" cy="0" r="32" fill="#38bdf8" opacity="0.25" className="animate-ping" />
                <rect x="-24" y="-12" width="48" height="24" rx="6" fill={draggedVehicle.corCarro} stroke="#fef08a" strokeWidth="2" filter="url(#glowOrangeFilter)" />
                <rect x="-35" y="-30" width="70" height="20" rx="10" fill="#030712" stroke="#f59e0b" strokeWidth="1.5" />
                <text x="0" y="-17" textAnchor="middle" fill="#ffffff" fontWeight="900" fontSize="10" fontFamily="monospace">
                  {draggedVehicle.placa}
                </text>
              </g>
            )}
          </svg>
        </div>
      </div>

      {/* Track Legend Footer */}
      <div className="flex flex-wrap items-center justify-between gap-3 mt-3 pt-2 border-t border-slate-900 text-[11px] text-slate-400 font-mono">
        <div className="flex flex-wrap items-center gap-4">
          <div className="flex items-center gap-1.5">
            <div className="w-2.5 h-2.5 rounded-full bg-amber-400 shadow-[0_0_8px_#facc15]" />
            <span>🅿️ Agendados (Fora da Pista)</span>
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
            <span>Execução (Caixas / Pit Bays)</span>
          </div>
          <div className="flex items-center gap-1.5">
            <div className="w-2.5 h-2.5 rounded-full bg-rose-500 shadow-[0_0_8px_#f43f5e]" />
            <span>Stand By (Quebrados c/ Fumaça)</span>
          </div>
          <div className="flex items-center gap-1.5">
            <div className="w-2.5 h-2.5 rounded-full bg-emerald-400 shadow-[0_0_8px_#34d399]" />
            <span>Finalização & Pódio 🏆</span>
          </div>
        </div>

        <div className="text-slate-500 text-[10px]">
          Circuito Alargado Duas Mãos • RACE CONTROL CIRCUIT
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
