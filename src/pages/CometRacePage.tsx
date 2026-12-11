import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useApp } from '@/contexts/AppContext';
import { CometHeader } from '@/components/comet-race/CometHeader';
import { CometKpiBar } from '@/components/comet-race/CometKpiBar';
import { CometCircuitCanvas } from '@/components/comet-race/CometCircuitCanvas';
import { CometBoxesAndRanking } from '@/components/comet-race/CometBoxesAndRanking';
import { CometLiveTiming } from '@/components/comet-race/CometLiveTiming';
import { CometMissionsAndTelemetry } from '@/components/comet-race/CometMissionsAndTelemetry';
import { CometPodiumRanking } from '@/components/comet-race/CometPodiumRanking';
import { CometKanbanView } from '@/components/comet-race/CometKanbanView';
import { CometFlowView } from '@/components/comet-race/CometFlowView';
import { CometNewVehicleModal } from '@/components/comet-race/CometNewVehicleModal';
import { CometVehicleDetailsModal } from '@/components/comet-race/CometVehicleDetailsModal';
import { CometAgendaModal } from '@/components/comet-race/CometAgendaModal';
import { CometNewAgendamentoModal } from '@/components/comet-race/CometNewAgendamentoModal';
import { ServiceTaskOverlay } from '@/components/kanban/ServiceTaskOverlay';
import { toast } from 'sonner';
import { cometAudio } from '@/utils/cometAudio';
import { generateNextOSNumber } from '@/utils/osNumber';

import { 
  INITIAL_BOXES, 
  INITIAL_TELEMETRY,
  playPitWallBeep
} from '@/services/cometRaceData';
import { 
  DEFAULT_RACE_MISSIONS,
  calculateCometMissionsProgress,
  SAMPLE_HISTORICO_METAS
} from '@/services/cometMissionsEngine';
import { 
  convertAppOSToCometVehicles, 
  convertAppUsuariosToMechanics, 
  seedSampleDataIfEmpty,
  STAGE_TO_WORKFLOW_MAP
} from '@/services/cometRaceSync';
import { 
  CometVehicle, 
  CometBox, 
  CometMission, 
  TelemetryEvent,
  ActiveTab,
  RaceTheme,
  WeatherMode,
  VehicleStage
} from '@/types/cometRace';
import { OrdemServico, Carro, Cliente } from '@/types/mecanicaflow';

export default function CometRacePage({ isGestaoAVista = false }: { isGestaoAVista?: boolean } = {}) {
  const { data, setData, updateOSStatus } = useApp();
  const navigate = useNavigate();

  const [boxes, setBoxes] = useState<CometBox[]>(INITIAL_BOXES);
  const [missions, setMissions] = useState<CometMission[]>(() => {
    return data.missoesDiarias && data.missoesDiarias.length > 0
      ? data.missoesDiarias
      : DEFAULT_RACE_MISSIONS;
  });
  const [telemetryEvents, setTelemetryEvents] = useState<TelemetryEvent[]>(INITIAL_TELEMETRY);

  // Recalcular progresso em tempo real sempre que ordens de serviço, vendas ou checkins mudarem
  useEffect(() => {
    if (!data) return;
    const baseMissions = data.missoesDiarias && data.missoesDiarias.length > 0 
      ? data.missoesDiarias 
      : missions;

    const calculated = calculateCometMissionsProgress(baseMissions, data);
    setMissions(calculated);
  }, [data?.ordensServico, data?.vendas, data?.checkIns]);

  const handleUpdateMissions = (newMissions: CometMission[]) => {
    const calculated = calculateCometMissionsProgress(newMissions, data);
    setMissions(calculated);
    setData(prev => ({
      ...prev,
      missoesDiarias: calculated
    }));
  };

  const [activeTab, setActiveTab] = useState<ActiveTab>('race-control');
  const [isSimulating, setIsSimulating] = useState<boolean>(false);
  const [isCircuitExpanded, setIsCircuitExpanded] = useState<boolean>(false);
  const [searchTerm, setSearchTerm] = useState<string>('');
  const [theme, setTheme] = useState<RaceTheme>('race-theme');
  const [weather, setWeather] = useState<WeatherMode>('night');
  const [soundEnabled, setSoundEnabled] = useState<boolean>(true);
  const [isLightMode, setIsLightMode] = useState<boolean>(() => {
    return localStorage.getItem('comet_race_light_mode') === 'true';
  });

  useEffect(() => {
    localStorage.setItem('comet_race_light_mode', String(isLightMode));
  }, [isLightMode]);

  const [isNewVehicleModalOpen, setIsNewVehicleModalOpen] = useState<boolean>(false);
  const [isNewAgendamentoModalOpen, setIsNewAgendamentoModalOpen] = useState<boolean>(false);
  const [selectedInspectVehicle, setSelectedInspectVehicle] = useState<CometVehicle | null>(null);
  const [selectedAgendaVehicle, setSelectedAgendaVehicle] = useState<CometVehicle | null>(null);
  const [selectedTaskOS, setSelectedTaskOS] = useState<OrdemServico | null>(null);

  // Auto-desmarcar agendamentos de dias anteriores que não compareceram na oficina
  useEffect(() => {
    if (!data?.ordensServico) return;

    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const pastDueOS = data.ordensServico.filter(os => {
      if (os.statusId !== 'wf_agendamento') return false;
      const dateStr = os.dataAgendamento || os.dataPrevistaInicio || os.dataCriacao;
      if (!dateStr) return false;
      const schedDate = new Date(dateStr);
      if (isNaN(schedDate.getTime())) return false;
      schedDate.setHours(0, 0, 0, 0);
      return schedDate.getTime() < today.getTime();
    });

    if (pastDueOS.length > 0) {
      setData(prev => ({
        ...prev,
        ordensServico: prev.ordensServico.map(os => {
          if (pastDueOS.some(p => p.id === os.id)) {
            return {
              ...os,
              statusId: 'wf_cancelado',
              observacoes: `${os.observacoes || ''} [Desmarcado automaticamente por ausência no dia agendado]`.trim()
            };
          }
          return os;
        })
      }));

      toast.info(`🗓️ ${pastDueOS.length} agendamento(s) de dias anteriores foram desmarcados automaticamente.`, {
        description: 'Veículos que não compareceram na data agendada foram removidos do estacionamento.'
      });
    }
  }, [data?.ordensServico, setData]);

  const handleCancelScheduled = (veh: CometVehicle) => {
    updateOSStatus(veh.id, 'wf_cancelado', 'Agendamento cancelado a pedido do cliente');
    cometAudio.playBrakingSound();
    toast.error(`🚫 Agendamento do veículo ${veh.placa} cancelado!`, {
      description: 'O agendamento foi desmarcado e removido da fila do estacionamento.'
    });

    const now = new Date();
    const timeStr = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
    const newEvent: TelemetryEvent = {
      id: `t-${Date.now()}`,
      hora: timeStr,
      tipo: 'checkin',
      titulo: 'Agendamento Cancelado',
      descricao: `OS #${veh.osNumber} [${veh.placa}] cancelada via CarControl.`,
      veiculoPlaca: veh.placa
    };
    setTelemetryEvents(prev => [newEvent, ...prev]);
  };

  const handleCheckInFromAgenda = (veh: CometVehicle) => {
    updateOSStatus(veh.id, 'wf_checkin', 'Entrada na oficina efetuada a partir do agendamento');
    playPitWallBeep(soundEnabled);
    toast.success(`🏁 Check-in efetuado para ${veh.placa}!`, {
      description: 'O veículo entrou na oficina e avançou para a etapa de Check-in.'
    });
  };

  const handleOpenRealOS = (id: string) => {
    const os = data.ordensServico.find(o => o.id === id || o.numero === Number(id));
    if (os) {
      if (os.statusId === 'wf_execucao' || os.statusId === 'wf_testes') {
        setSelectedTaskOS(os);
      } else {
        navigate(`/checkin?os=${os.id}`);
      }
    } else {
      navigate(`/checkin?os=${id}`);
    }
  };

  // Seed sample data if system OS data is empty
  useEffect(() => {
    if (data && (!data.ordensServico || data.ordensServico.length === 0)) {
      const seeded = seedSampleDataIfEmpty(data);
      setData(seeded);
    }
  }, [data, setData]);

  // Derive real vehicles and mechanics directly from system AppContext
  const vehicles = convertAppOSToCometVehicles(data);
  const trackVehicles = vehicles.filter(v => !v.entregueAoCliente);
  const mechanics = convertAppUsuariosToMechanics(data.usuarios || []);

  // Filtered vehicles on track based on search
  const filteredVehicles = trackVehicles.filter(v => 
    v.placa.toLowerCase().includes(searchTerm.toLowerCase()) ||
    v.modelo.toLowerCase().includes(searchTerm.toLowerCase()) ||
    v.osNumber.includes(searchTerm)
  );

  // Simulated traffic loop
  useEffect(() => {
    if (!isSimulating) return;

    const interval = setInterval(() => {
      // Random telemetry log generator
      if (Math.random() > 0.6) {
        playPitWallBeep(soundEnabled);
        const now = new Date();
        const timeStr = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
        
        const newEvent: TelemetryEvent = {
          id: `t-${Date.now()}`,
          hora: timeStr,
          tipo: 'box',
          titulo: 'Telemetria do Box',
          descricao: 'Monitoramento de temperatura dos pneus e nível de combustível normalizado.'
        };

        setTelemetryEvents(prev => [newEvent, ...prev.slice(0, 10)]);
      }
    }, 4000);

    return () => clearInterval(interval);
  }, [isSimulating, soundEnabled]);

  const handleAddVehicle = (newVehData: {
    clienteId?: string;
    clienteNome: string;
    telefone: string;
    veiculoModelo: string;
    placa: string;
    tipoServico: string;
    valorEstimado: number;
    mecanicoNome?: string;
    mecanicoId?: string;
  }) => {
    const nextNum = generateNextOSNumber(data.ordensServico);

    const existingCliente = newVehData.clienteId 
      ? data.clientes.find(c => c.id === newVehData.clienteId)
      : null;

    const newCliente: Cliente = existingCliente || {
      id: `cli-${Date.now()}`,
      nome: newVehData.cliente || 'Novo Cliente Race',
      telefone: newVehData.telefone || '(11) 99999-8888',
      criadoEm: new Date().toISOString()
    };

    const newCarro: Carro = {
      id: `car-${Date.now()}`,
      clienteId: newCliente.id,
      placa: (newVehData.placa || 'GT3-2026').toUpperCase(),
      marca: newVehData.categoria || 'Nacional',
      modelo: newVehData.modelo || 'Veículo Racing',
      ano: 2024,
      cor: newVehData.corCarro || 'Ciano',
      km: 10000
    };

    const rawStage = newVehData.stage || 'wf_checkin';
    const targetStatus = STAGE_TO_WORKFLOW_MAP[rawStage] || rawStage;
    const isLiberadoStatus = targetStatus === 'wf_liberado';

    const newOS: OrdemServico = {
      id: `os-${Date.now()}`,
      numero: nextNum,
      checkInId: `chk-${Date.now()}`,
      carroId: newCarro.id,
      clienteId: newCliente.id,
      mecanicoId: newVehData.mecanicoId || undefined,
      statusId: targetStatus,
      aprovadoPeloCliente: isLiberadoStatus || targetStatus === 'wf_execucao' || targetStatus === 'wf_testes' || targetStatus === 'wf_finalizado',
      dataCriacao: new Date().toISOString(),
      dataAgendamento: targetStatus === 'wf_agendamento' ? new Date().toISOString() : undefined,
      tempoDecorrido: 0,
      timerAtivo: true,
      descricaoDiagnostico: newVehData.defeito || newVehData.statusTexto || 'Nova Ordem de Serviço cadastrada via Race Control',
      itens: [
        {
          id: `it-${Date.now()}`,
          descricao: newVehData.defeito || 'Revisão Geral do Veículo',
          tipo: 'servico_terceiro',
          quantidade: 1,
          valorUnitario: 450
        }
      ]
    };

    setData(prev => ({
      ...prev,
      clientes: existingCliente ? prev.clientes : [newCliente, ...prev.clientes],
      carros: [newCarro, ...prev.carros],
      ordensServico: [newOS, ...prev.ordensServico]
    }));

    const now = new Date();
    const timeStr = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;

    // Telemetry entry
    const newEvent: TelemetryEvent = {
      id: `t-${Date.now()}`,
      hora: timeStr,
      tipo: 'checkin',
      titulo: 'OS Cadastrada no CarControl',
      descricao: `OS #${nextNum} [${newCarro.placa}] cadastrada na etapa ${targetStatus.toUpperCase()}.`,
      veiculoPlaca: newCarro.placa
    };
    setTelemetryEvents(prev => [newEvent, ...prev]);
    playPitWallBeep(soundEnabled);

    toast.success(`🏁 OS #${nextNum} [${newCarro.placa}] cadastrada no CarControl!`, {
      description: `O veículo de ${newCliente.nome} foi posicionado diretamente na etapa ${rawStage.toUpperCase()} do circuito.`
    });
  };

  const handleUpdateVehicle = (updated: CometVehicle) => {
    const targetStatus = STAGE_TO_WORKFLOW_MAP[updated.stage];
    if (targetStatus) {
      updateOSStatus(updated.id, targetStatus, `Estágio alterado para ${updated.stage}`);
    }

    // Update mechanic assignment, diagnosis text, and boxSlot on OS
    setData(prev => ({
      ...prev,
      ordensServico: prev.ordensServico.map(os => {
        if (os.id === updated.id) {
          return {
            ...os,
            mecanicoId: updated.mecanicoId,
            descricaoDiagnostico: updated.statusTexto,
            boxSlot: updated.boxSlot
          };
        }
        return os;
      })
    }));

    toast.success(`🏁 OS #${updated.osNumber} [${updated.placa}] atualizada com sucesso!`, {
      description: `Mecânico: ${updated.mecanicoNome || 'Nenhum'} | ${updated.boxSlot ? updated.boxSlot.toUpperCase() : 'Sem Box'}`
    });

    // Telemetry log
    const now = new Date();
    const timeStr = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
    const newEvent: TelemetryEvent = {
      id: `t-${Date.now()}`,
      hora: timeStr,
      tipo: 'box',
      titulo: 'Atualização no Sistema Real',
      descricao: `OS-${updated.osNumber} [${updated.placa}] movida para ${updated.stage.toUpperCase()}.`,
      veiculoPlaca: updated.placa
    };
    setTelemetryEvents(prev => [newEvent, ...prev]);
  };

  const handleMoveStageKanban = (vehicleId: string, newStage: VehicleStage, targetBoxSlot?: string) => {
    const targetVehicle = vehicles.find(v => v.id === vehicleId);

    // Farol Vermelho 🔴 Rule: Moving to Execução requires Farol Verde 🟢
    if ((newStage === 'wf_execucao' || newStage === 'execucao') && targetVehicle) {
      const isLiberado = targetVehicle.stage === 'wf_liberado' || targetVehicle.isLiberado || targetVehicle.semaphoro === 'green';
      if (!isLiberado) {
        cometAudio.playBrakingSound();
        toast.error(`⛔ FAROL VERMELHO! O veículo #${targetVehicle.osNumber} está na Proposta e NÃO foi Liberado. Acenda o Farol Verde (Liberado) para poder ir para os Boxes.`);
        return;
      }
    }

    const targetStatus = STAGE_TO_WORKFLOW_MAP[newStage] || newStage;
    if (targetStatus) {
      updateOSStatus(vehicleId, targetStatus, `Movido via Race Control para ${newStage}`);

      if (targetBoxSlot && (targetStatus === 'wf_execucao' || newStage === 'execucao')) {
        const boxNum = parseInt(targetBoxSlot.replace(/\D/g, ''), 10);
        const assignedMech = !targetVehicle?.mecanicoId && mechanics.length > 0 && !isNaN(boxNum)
          ? mechanics[(boxNum - 1) % mechanics.length]
          : null;

        setData(prev => ({
          ...prev,
          ordensServico: prev.ordensServico.map(os => {
            if (os.id === vehicleId) {
              return {
                ...os,
                boxSlot: targetBoxSlot,
                mecanicoId: os.mecanicoId || assignedMech?.id
              };
            }
            return os;
          })
        }));
      }

      playPitWallBeep(soundEnabled);

      const boxNotice = targetBoxSlot ? ` (${targetBoxSlot.toUpperCase()})` : '';
      toast.info(`🏎️ Veículo #${targetVehicle?.osNumber || ''} [${targetVehicle?.placa || ''}] movido para ${newStage.toUpperCase()}${boxNotice}!`, {
        description: 'Status sincronizado no Kanban de Oficina e no Race Control.'
      });

      const now = new Date();
      const timeStr = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;

      const newEvent: TelemetryEvent = {
        id: `t-${Date.now()}`,
        hora: timeStr,
        tipo: 'box',
        titulo: 'Movimentação no Pit Wall',
        descricao: `OS #${targetVehicle?.osNumber || ''} [${targetVehicle?.placa || ''}] avançou para ${newStage.toUpperCase()}${boxNotice}.`,
        veiculoPlaca: targetVehicle?.placa
      };
      setTelemetryEvents(prev => [newEvent, ...prev]);
    }
  };

  const handleToggleSimulation = () => {
    setIsSimulating(prev => {
      const next = !prev;
      if (next && soundEnabled) {
        cometAudio.playRaceStart();
      }
      return next;
    });
  };

  const handleToggleSoundFromCanvas = () => {
    setSoundEnabled(prev => {
      const next = !prev;
      cometAudio.setMuted(!next);
      if (next) cometAudio.playEngineRev();
      return next;
    });
  };

  const handleAddTelemetryEvent = (event: Omit<TelemetryEvent, 'id' | 'hora'>) => {
    const now = new Date();
    const hora = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
    setTelemetryEvents(prev => [
      { id: `t-${Date.now()}`, hora, ...event },
      ...prev.slice(0, 14)
    ]);
  };

  const handleDeliverVehicle = (veh: CometVehicle) => {
    const nowIso = new Date().toISOString();
    setData(prev => ({
      ...prev,
      ordensServico: prev.ordensServico.map(os =>
        os.id === veh.id
          ? {
              ...os,
              statusId: 'wf_finalizado',
              entregueAoCliente: true,
              dataEntrega: nowIso,
              dataFinalizacao: os.dataFinalizacao || nowIso,
              timerAtivo: false
            }
          : os
      )
    }));
    cometAudio.playEngineRev(undefined, 0.8);
    toast.success(`🚗 Veículo ${veh.placa} entregue ao cliente!`, {
      description: `OS #${veh.osNumber} saiu da pista e foi concluída.`
    });
    handleAddTelemetryEvent({
      tipo: 'podio',
      titulo: 'Entregue · Saiu da Pista',
      descricao: `OS #${veh.osNumber} [${veh.placa}] foi entregue ao cliente e deixou o circuito.`,
      veiculoPlaca: veh.placa
    });
  };

  const [tvSubView, setTvSubView] = useState<'track' | 'timing' | 'boxes' | 'podium'>('track');

  return (
    <div className={`${isGestaoAVista ? 'w-full h-full rounded-xl overflow-hidden' : 'h-screen w-screen overflow-y-auto'} flex flex-col font-sans selection:bg-amber-500 selection:text-black transition-colors ${
      isLightMode 
        ? 'bg-slate-100 text-slate-900' 
        : 'bg-slate-950 text-slate-100'
    }`}>
      {/* Top Header (Compacto ou Oculto no Modo TV se já temos o header do monitor) */}
      {!isGestaoAVista ? (
        <CometHeader
          activeTab={activeTab}
          setActiveTab={setActiveTab}
          onOpenNewVehicleModal={() => setIsNewVehicleModalOpen(true)}
          searchTerm={searchTerm}
          setSearchTerm={setSearchTerm}
          soundEnabled={soundEnabled}
          setSoundEnabled={setSoundEnabled}
          isLightMode={isLightMode}
          setIsLightMode={setIsLightMode}
        />
      ) : (
        <div className="flex items-center justify-between px-3 py-1 bg-card/80 border-b border-border/60 text-xs shrink-0">
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setTvSubView('track')}
              className={`px-2.5 py-0.5 rounded-lg font-bold text-[11px] transition-all flex items-center gap-1 ${
                tvSubView === 'track' 
                  ? 'bg-amber-500 text-black shadow-sm' 
                  : 'text-muted-foreground hover:text-foreground hover:bg-secondary/60'
              }`}
            >
              🏁 Circuito 3D
            </button>
            <button
              type="button"
              onClick={() => setTvSubView('timing')}
              className={`px-2.5 py-0.5 rounded-lg font-bold text-[11px] transition-all flex items-center gap-1 ${
                tvSubView === 'timing' 
                  ? 'bg-amber-500 text-black shadow-sm' 
                  : 'text-muted-foreground hover:text-foreground hover:bg-secondary/60'
              }`}
            >
              ⏱️ Live Timing
            </button>
            <button
              type="button"
              onClick={() => setTvSubView('boxes')}
              className={`px-2.5 py-0.5 rounded-lg font-bold text-[11px] transition-all flex items-center gap-1 ${
                tvSubView === 'boxes' 
                  ? 'bg-amber-500 text-black shadow-sm' 
                  : 'text-muted-foreground hover:text-foreground hover:bg-secondary/60'
              }`}
            >
              🔧 Boxes & Mecânicos
            </button>
            <button
              type="button"
              onClick={() => setTvSubView('podium')}
              className={`px-2.5 py-0.5 rounded-lg font-bold text-[11px] transition-all flex items-center gap-1 ${
                tvSubView === 'podium' 
                  ? 'bg-amber-500 text-black shadow-sm' 
                  : 'text-muted-foreground hover:text-foreground hover:bg-secondary/60'
              }`}
            >
              🏆 Pódio & Missões
            </button>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setIsLightMode(!isLightMode)}
              className="p-1 rounded-md text-muted-foreground hover:text-foreground"
              title={isLightMode ? "Modo Escuro" : "Modo Claro"}
            >
              {isLightMode ? '🌙' : '☀️'}
            </button>
            <button
              type="button"
              onClick={() => setSoundEnabled(!soundEnabled)}
              className="p-1 rounded-md text-muted-foreground hover:text-foreground"
              title={soundEnabled ? "Mudo" : "Ativar Som"}
            >
              {soundEnabled ? '🔊' : '🔇'}
            </button>
          </div>
        </div>
      )}

      {/* Main KPI Bar */}
      <CometKpiBar vehicles={trackVehicles} mechanics={mechanics} isLightMode={isLightMode} />

      {/* Main Content Body */}
      <main className={`flex-1 ${isGestaoAVista ? 'p-1.5 overflow-y-auto' : 'p-4 space-y-4'}`}>
        {activeTab === 'race-control' && (
          <div className="space-y-2.5">
            {/* Se estiver no Modo TV, exibe conforme a subview selecionada para não gerar rolagem excessiva */}
            {isGestaoAVista ? (
              <>
                {tvSubView === 'track' && (
                  <div className={`w-full rounded-xl border p-1 shadow-lg transition-colors ${
                    isLightMode ? 'bg-white border-slate-200' : 'bg-slate-950 border-slate-900'
                  }`}>
                    <CometCircuitCanvas
                      vehicles={filteredVehicles}
                      onSelectVehicle={setSelectedInspectVehicle}
                      onMoveStage={handleMoveStageKanban}
                      onCancelScheduled={handleCancelScheduled}
                      onOpenAgenda={(veh) => setSelectedAgendaVehicle(veh)}
                      onNewAgendamento={() => setIsNewAgendamentoModalOpen(true)}
                      isSimulating={isSimulating}
                      onToggleSimulation={handleToggleSimulation}
                      weather={weather}
                      setWeather={setWeather}
                      isLightMode={isLightMode}
                      soundEnabled={soundEnabled}
                      onToggleSound={handleToggleSoundFromCanvas}
                      mechanics={mechanics}
                      onAddTelemetryEvent={handleAddTelemetryEvent}
                    />
                  </div>
                )}

                {tvSubView === 'timing' && (
                  <div className="w-full">
                    <CometLiveTiming
                      vehicles={trackVehicles}
                      onSelectVehicle={setSelectedInspectVehicle}
                      isLightMode={isLightMode}
                    />
                  </div>
                )}

                {tvSubView === 'boxes' && (
                  <div className="w-full">
                    <CometBoxesAndRanking
                      boxes={boxes}
                      vehicles={trackVehicles}
                      mechanics={mechanics}
                      onSelectVehicle={setSelectedInspectVehicle}
                      isLightMode={isLightMode}
                    />
                  </div>
                )}

                {tvSubView === 'podium' && (
                  <div className="space-y-3">
                    <CometPodiumRanking
                      vehicles={vehicles}
                      onSelectVehicle={setSelectedInspectVehicle}
                      onDeliverVehicle={handleDeliverVehicle}
                      isLightMode={isLightMode}
                    />
                    <CometMissionsAndTelemetry
                      missions={missions}
                      telemetryEvents={telemetryEvents}
                      isLightMode={isLightMode}
                      appData={data}
                      onUpdateMissions={handleUpdateMissions}
                    />
                  </div>
                )}
              </>
            ) : isCircuitExpanded ? (
              <div className={`w-full rounded-2xl border p-1 shadow-2xl transition-colors ${
                isLightMode ? 'bg-white border-slate-200' : 'bg-slate-950 border-slate-900'
              }`}>
                <CometCircuitCanvas
                  vehicles={filteredVehicles}
                  onSelectVehicle={setSelectedInspectVehicle}
                  onMoveStage={handleMoveStageKanban}
                  onCancelScheduled={handleCancelScheduled}
                  onOpenAgenda={(veh) => setSelectedAgendaVehicle(veh)}
                  onNewAgendamento={() => setIsNewAgendamentoModalOpen(true)}
                  isSimulating={isSimulating}
                  onToggleSimulation={handleToggleSimulation}
                  weather={weather}
                  setWeather={setWeather}
                  isLightMode={isLightMode}
                  soundEnabled={soundEnabled}
                  onToggleSound={handleToggleSoundFromCanvas}
                  mechanics={mechanics}
                  onAddTelemetryEvent={handleAddTelemetryEvent}
                  isExpandedView={isCircuitExpanded}
                  onToggleExpandView={() => setIsCircuitExpanded(!isCircuitExpanded)}
                />
              </div>
            ) : (
              <>
                {/* 1. Full-Width Photorealistic Isometric Circuit */}
                <div className={`w-full rounded-2xl border p-1 shadow-2xl transition-colors ${
                  isLightMode ? 'bg-white border-slate-200' : 'bg-slate-950 border-slate-900'
                }`}>
                  <CometCircuitCanvas
                    vehicles={filteredVehicles}
                    onSelectVehicle={setSelectedInspectVehicle}
                    onMoveStage={handleMoveStageKanban}
                    onCancelScheduled={handleCancelScheduled}
                    onOpenAgenda={(veh) => setSelectedAgendaVehicle(veh)}
                    onNewAgendamento={() => setIsNewAgendamentoModalOpen(true)}
                    isSimulating={isSimulating}
                    onToggleSimulation={handleToggleSimulation}
                    weather={weather}
                    setWeather={setWeather}
                    isLightMode={isLightMode}
                    soundEnabled={soundEnabled}
                    onToggleSound={handleToggleSoundFromCanvas}
                    mechanics={mechanics}
                    onAddTelemetryEvent={handleAddTelemetryEvent}
                    isExpandedView={isCircuitExpanded}
                    onToggleExpandView={() => setIsCircuitExpanded(!isCircuitExpanded)}
                  />
                </div>

                {/* 2. Full-Width Live Timing */}
                <div className="w-full">
                  <CometLiveTiming
                    vehicles={trackVehicles}
                    onSelectVehicle={setSelectedInspectVehicle}
                    isLightMode={isLightMode}
                  />
                </div>

                {/* 3. Complexo dos Boxes & Ranking */}
                <div className="w-full">
                  <CometBoxesAndRanking
                    boxes={boxes}
                    vehicles={trackVehicles}
                    mechanics={mechanics}
                    onSelectVehicle={setSelectedInspectVehicle}
                    isLightMode={isLightMode}
                  />
                </div>

                {/* 4. Missões & Telemetria */}
                <CometMissionsAndTelemetry
                  missions={missions}
                  telemetryEvents={telemetryEvents}
                  isLightMode={isLightMode}
                  appData={data}
                  onUpdateMissions={handleUpdateMissions}
                />

                {/* 5. Card do Pódio */}
                <CometPodiumRanking
                  vehicles={vehicles}
                  onSelectVehicle={setSelectedInspectVehicle}
                  onDeliverVehicle={handleDeliverVehicle}
                  isLightMode={isLightMode}
                />
              </>
            )}
          </div>
        )}

        {activeTab === 'kanban' && (
          <CometKanbanView
            vehicles={filteredVehicles}
            onSelectVehicle={setSelectedInspectVehicle}
            onMoveStage={handleMoveStageKanban}
            onOpenRealOS={handleOpenRealOS}
            isLightMode={isLightMode}
          />
        )}

        {activeTab === 'flow-platform' && (
          <CometFlowView
            vehicles={filteredVehicles}
            onSelectVehicle={setSelectedInspectVehicle}
            isLightMode={isLightMode}
          />
        )}
      </main>

      {/* Modals */}
      <CometNewVehicleModal
        isOpen={isNewVehicleModalOpen}
        onClose={() => setIsNewVehicleModalOpen(false)}
        onAddVehicle={handleAddVehicle}
      />

      <CometVehicleDetailsModal
        key={selectedInspectVehicle?.id || 'no-vehicle'}
        vehicle={selectedInspectVehicle}
        onClose={() => setSelectedInspectVehicle(null)}
        mechanics={mechanics}
        boxes={boxes}
        onUpdateVehicle={handleUpdateVehicle}
        onDeliverVehicle={handleDeliverVehicle}
        onPlaySound={() => playPitWallBeep(soundEnabled)}
        onOpenRealOS={handleOpenRealOS}
        onOpenTasksOverlay={(os) => setSelectedTaskOS(os)}
      />

      <CometAgendaModal
        vehicle={selectedAgendaVehicle}
        onClose={() => setSelectedAgendaVehicle(null)}
        onCheckIn={handleCheckInFromAgenda}
        onCancelScheduled={handleCancelScheduled}
      />

      <CometNewAgendamentoModal
        isOpen={isNewAgendamentoModalOpen}
        onClose={() => setIsNewAgendamentoModalOpen(false)}
      />

      {selectedTaskOS && (
        <ServiceTaskOverlay
          os={selectedTaskOS}
          onClose={() => setSelectedTaskOS(null)}
        />
      )}
    </div>
  );
}

