import React, { useState } from 'react';
import { CometVehicle, VehicleStage } from '@/types/cometRace';
import { User, GripVertical, ExternalLink, CheckCircle2, ShieldAlert, ArrowRight, Play, Wrench } from 'lucide-react';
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

export interface PistaColumnConfig {
  key: string;
  label: string;
  sublabel: string;
  color: string;
  badgeBg: string;
  stages: string[];
  defaultTargetStage: VehicleStage;
}

const PISTA_PADRAO_COLUMNS: PistaColumnConfig[] = [
  {
    key: 'pista_entrada',
    label: '1. ENTRADA',
    sublabel: 'Agendados & Check-in',
    color: 'border-cyan-500 text-cyan-400',
    badgeBg: 'bg-cyan-500/10 border-cyan-500/30',
    stages: ['wf_agendamento', 'wf_checkin', 'entrada'],
    defaultTargetStage: 'wf_checkin'
  },
  {
    key: 'pista_proposta',
    label: '2. PROPOSTA',
    sublabel: 'Diagnóstico, Orçamento & Liberado (Farol 🚦)',
    color: 'border-amber-500 text-amber-400',
    badgeBg: 'bg-amber-500/10 border-amber-500/30',
    stages: ['wf_diagnostico', 'wf_orcamento', 'wf_liberado', 'diagnostico', 'orcamento'],
    defaultTargetStage: 'wf_orcamento'
  },
  {
    key: 'pista_execucao',
    label: '3. EXECUÇÃO',
    sublabel: 'Boxes & Testes de Pista',
    color: 'border-orange-500 text-orange-400',
    badgeBg: 'bg-orange-500/10 border-orange-500/30',
    stages: ['wf_execucao', 'wf_testes', 'execucao'],
    defaultTargetStage: 'wf_execucao'
  },
  {
    key: 'pista_standby',
    label: '4. STAND BY',
    sublabel: 'Aguardando Peças / Pausado',
    color: 'border-rose-500 text-rose-400',
    badgeBg: 'bg-rose-500/10 border-rose-500/30',
    stages: ['standby'],
    defaultTargetStage: 'standby'
  },
  {
    key: 'pista_finalizado',
    label: '5. FINALIZADO',
    sublabel: 'Finalizados & Cancelados',
    color: 'border-emerald-500 text-emerald-400',
    badgeBg: 'bg-emerald-500/10 border-emerald-500/30',
    stages: ['wf_finalizado', 'wf_cancelado', 'finalizacao', 'podio'],
    defaultTargetStage: 'wf_finalizado'
  }
];

export const CometKanbanView: React.FC<CometKanbanViewProps> = ({
  vehicles,
  onSelectVehicle,
  onMoveStage,
  onOpenRealOS,
  isLightMode = false,
}) => {
  const { data, updateOSStatus } = useApp();
  const [draggedVehicleId, setDraggedVehicleId] = useState<string | null>(null);
  const [dragOverColumnKey, setDragOverColumnKey] = useState<string | null>(null);

  const handleDragStart = (e: React.DragEvent, vehicleId: string) => {
    e.dataTransfer.setData('text/plain', vehicleId);
    e.dataTransfer.effectAllowed = 'move';
    setDraggedVehicleId(vehicleId);
  };

  const handleDragEnd = () => {
    setDraggedVehicleId(null);
    setDragOverColumnKey(null);
  };

  const handleDragOver = (e: React.DragEvent, colKey: string) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
    if (dragOverColumnKey !== colKey) {
      setDragOverColumnKey(colKey);
    }
  };

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
  };

  const handleDrop = (e: React.DragEvent, targetCol: PistaColumnConfig) => {
    e.preventDefault();
    const vehicleId = e.dataTransfer.getData('text/plain') || draggedVehicleId;
    if (!vehicleId) return;

    const vehicle = vehicles.find(v => v.id === vehicleId);
    if (!vehicle) return;

    // RULE ENFORCEMENT: Dropping into EXECUÇÃO requires Farol VERDE (Liberado)!
    if (targetCol.key === 'pista_execucao') {
      const isLiberado = vehicle.stage === 'wf_liberado' || vehicle.isLiberado || vehicle.semaphoro === 'green';
      if (!isLiberado) {
        cometAudio.playBrakingSound();
        toast.error(`⛔ FAROL VERMELHO! O veículo #${vehicle.osNumber} está na Proposta e NÃO foi Liberado. Acenda o Farol Verde (Liberado) para enviar aos Boxes.`);
        setDraggedVehicleId(null);
        setDragOverColumnKey(null);
        return;
      }
    }

    onMoveStage(vehicleId, targetCol.defaultTargetStage);
    setDraggedVehicleId(null);
    setDragOverColumnKey(null);
  };

  // Helper to resolve sub-status label
  const getSubStatusLabel = (v: CometVehicle) => {
    if (v.stage === 'wf_agendamento') return { label: 'Agendado', color: 'bg-slate-800 text-slate-300' };
    if (v.stage === 'wf_checkin' || v.stage === 'entrada') return { label: 'Check-in', color: 'bg-cyan-950 text-cyan-300 border-cyan-800' };
    if (v.stage === 'wf_diagnostico' || v.stage === 'diagnostico') return { label: 'Diagnóstico', color: 'bg-purple-950 text-purple-300 border-purple-800' };
    if (v.stage === 'wf_orcamento' || v.stage === 'orcamento') return { label: 'Orçamento', color: 'bg-yellow-950 text-yellow-300 border-yellow-800' };
    if (v.stage === 'wf_liberado') return { label: 'Liberado 🟢', color: 'bg-emerald-950 text-emerald-300 border-emerald-700' };
    if (v.stage === 'wf_execucao' || v.stage === 'execucao') return { label: 'Em Execução (Box)', color: 'bg-orange-950 text-orange-300 border-orange-800' };
    if (v.stage === 'wf_testes') return { label: 'Testes de Pista', color: 'bg-teal-950 text-teal-300 border-teal-800' };
    if (v.stage === 'standby') return { label: 'Stand By / Peças', color: 'bg-rose-950 text-rose-300 border-rose-800' };
    if (v.stage === 'wf_finalizado' || v.stage === 'podio') return { label: 'Pódio 🏆', color: 'bg-amber-950 text-amber-300 border-amber-800' };
    if (v.stage === 'wf_cancelado') return { label: 'Cancelado ❌', color: 'bg-red-950 text-red-300 border-red-800' };
    return { label: String(v.stage), color: 'bg-slate-900 text-slate-300' };
  };

  return (
    <div className="grid grid-cols-1 md:grid-cols-3 lg:grid-cols-5 gap-4 overflow-x-auto pb-6 select-none min-w-full">
      {PISTA_PADRAO_COLUMNS.map((col) => {
        // Filter vehicles matching column stages
        const stageVehicles = vehicles.filter(v => {
          if (col.key === 'pista_entrada') return ['wf_agendamento', 'wf_checkin', 'entrada'].includes(v.stage);
          if (col.key === 'pista_proposta') return ['wf_diagnostico', 'wf_orcamento', 'wf_liberado', 'diagnostico', 'orcamento'].includes(v.stage);
          if (col.key === 'pista_execucao') return ['wf_execucao', 'wf_testes', 'execucao'].includes(v.stage);
          if (col.key === 'pista_standby') return v.stage === 'standby';
          if (col.key === 'pista_finalizado') return ['wf_finalizado', 'wf_cancelado', 'finalizacao', 'podio'].includes(v.stage);
          return false;
        });

        const isHovered = dragOverColumnKey === col.key;

        return (
          <div 
            key={col.key} 
            onDragOver={(e) => handleDragOver(e, col.key)}
            onDragLeave={handleDragLeave}
            onDrop={(e) => handleDrop(e, col)}
            className={`border rounded-2xl p-3.5 flex flex-col min-w-[240px] transition-all shadow-xl ${
              isLightMode
                ? isHovered ? 'bg-amber-100/90 border-amber-400 scale-[1.01]' : 'bg-slate-200/80 border-slate-300'
                : isHovered ? 'bg-amber-500/10 border-amber-400 scale-[1.01]' : 'bg-[#0b1329] border-slate-800/80'
            }`}
          >
            {/* Column Header */}
            <div className={`p-2.5 rounded-xl border mb-3.5 flex flex-col gap-1 ${col.badgeBg}`}>
              <div className="flex items-center justify-between">
                <span className={`text-xs font-black uppercase tracking-wider ${col.color}`}>
                  {col.label}
                </span>
                <span className={`border font-mono font-black px-2 py-0.5 rounded-md text-xs shadow-inner ${
                  isLightMode ? 'bg-white border-slate-300 text-amber-600' : 'bg-slate-950 border-slate-800 text-amber-400'
                }`}>
                  {stageVehicles.length}
                </span>
              </div>
              <span className={`text-[10px] font-medium ${isLightMode ? 'text-slate-600' : 'text-slate-400'}`}>
                {col.sublabel}
              </span>
            </div>

            {/* Cards Column Body */}
            <div className="space-y-3 flex-1 overflow-y-auto min-h-[380px]">
              {stageVehicles.map(v => {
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
                    className={`border rounded-xl p-3.5 cursor-grab active:cursor-grabbing hover:border-amber-500 transition-all shadow-md group space-y-2.5 ${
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
                    {col.key === 'pista_proposta' && (
                      <div className="pt-2 border-t border-slate-800/80 space-y-1.5">
                        {isLiberado ? (
                          <div className="bg-emerald-950/80 border border-emerald-500/60 rounded-lg p-1.5 flex items-center justify-between text-[11px] font-bold text-emerald-300 shadow-sm">
                            <div className="flex items-center gap-1.5">
                              <span className="w-2.5 h-2.5 rounded-full bg-emerald-400 animate-ping" />
                              <span>FAROL VERDE 🟢 (LIBERADO)</span>
                            </div>
                            <button
                              onClick={(e) => {
                                e.stopPropagation();
                                cometAudio.playRaceStart();
                                onMoveStage(v.id, 'wf_execucao');
                                toast.success(`🏎️ Veículo #${v.osNumber} enviado para os BOXES (Execução)!`);
                              }}
                              className="bg-emerald-500 hover:bg-emerald-400 text-slate-950 px-2 py-0.5 rounded font-black text-[10px] uppercase tracking-wider transition-all flex items-center gap-1"
                              title="Avançar para os Boxes"
                            >
                              <span>Ir pro Box</span>
                              <ArrowRight className="w-3 h-3" />
                            </button>
                          </div>
                        ) : (
                          <div className="bg-rose-950/80 border border-rose-500/60 rounded-lg p-1.5 flex items-center justify-between text-[11px] font-bold text-rose-300 shadow-sm">
                            <div className="flex items-center gap-1.5">
                              <span className="w-2.5 h-2.5 rounded-full bg-rose-500 animate-pulse" />
                              <span>FAROL VERMELHO 🔴 (BLOQUEADO)</span>
                            </div>
                            <button
                              onClick={(e) => {
                                e.stopPropagation();
                                cometAudio.playRaceStart();
                                updateOSStatus(v.id, 'wf_liberado', 'Aprovado e Liberado com Farol Verde');
                                toast.success(`🟢 FAROL VERDE ACESO! Veículo #${v.osNumber} LIBERADO com sucesso!`);
                              }}
                              className="bg-emerald-500 hover:bg-emerald-400 text-slate-950 px-2 py-0.5 rounded font-black text-[10px] uppercase tracking-wider transition-all flex items-center gap-1 shadow"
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
                      className="w-full mt-1 py-1.5 px-2 bg-slate-950 hover:bg-amber-500 hover:text-slate-950 border border-slate-800 hover:border-amber-400 text-amber-400 rounded-lg text-[10px] font-bold tracking-wider uppercase flex items-center justify-center gap-1.5 transition-all shadow-sm"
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
                  {isHovered ? 'Solte aqui para mover' : 'Nenhum veículo neste estágio'}
                </div>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
};


