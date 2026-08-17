import React, { useState, useEffect, useMemo } from 'react';
import { 
  Flag, Timer, Camera, PackageOpen, Play, Pause, Square, 
  CheckCircle2, Clock, Car, User, Wrench, AlertTriangle, Send, 
  ChevronRight, Box as BoxIcon, ArrowRight, PenTool, LayoutList
} from 'lucide-react';
import { useApp } from '@/contexts/AppContext';
import { useAuth } from '@/contexts/AuthContext';
import { OrdemServico, ItemOS } from '@/types/mecanicaflow';
import { CometCircuitCanvas } from '@/components/comet-race/CometCircuitCanvas';
import { DigitalSignatureModal } from '@/components/ui/DigitalSignatureModal';
import { convertAppOSToCometVehicles } from '@/services/cometRaceSync';
import { CometVehicle, VehicleStage } from '@/types/cometRace';
import { toast } from 'sonner';

interface MobileMecanicoToolProps {
  initialSubTab?: 'pista' | 'timer' | 'laudo' | 'requisicao';
}

export function MobileMecanicoTool({ initialSubTab = 'pista' }: MobileMecanicoToolProps) {
  const { data, setData, updateOrdemServico, updateOSStatus } = useApp();
  const { user } = useAuth();
  const [activeTab, setActiveTab] = useState<'pista' | 'timer' | 'laudo' | 'requisicao'>(initialSubTab);

  // Modo de visualização da Pista: Pista Interativa (Carrinhos SVG) vs Lista
  const [pistaViewMode, setPistaViewMode] = useState<'circuito' | 'lista'>('circuito');

  // Modal de Assinatura Digital
  const [isSignatureModalOpen, setIsSignatureModalOpen] = useState(false);
  const [selectedOsForSignature, setSelectedOsForSignature] = useState<string>('');

  // Selected vehicle for details modal
  const [selectedVehForDetails, setSelectedVehForDetails] = useState<CometVehicle | null>(null);

  // Timer State
  const [selectedOsIdForTimer, setSelectedOsIdForTimer] = useState<string>('');
  const [isTimerRunning, setIsTimerRunning] = useState(false);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [timerStartTime, setTimerStartTime] = useState<number | null>(null);

  // Laudo Fotográfico State
  const [laudoOsId, setLaudoOsId] = useState('');
  const [laudoDescricao, setLaudoDescricao] = useState('');
  const [laudoGravidade, setLaudoGravidade] = useState<'leve' | 'critico' | 'urgente'>('critico');
  const [laudoFotos, setLaudoFotos] = useState<string[]>([]);

  // Requisição Almoxarifado State
  const [reqOsId, setReqOsId] = useState('');
  const [reqSearchPeca, setReqSearchPeca] = useState('');
  const [reqQtd, setReqQtd] = useState(1);
  const [reqObservacao, setReqObservacao] = useState('');
  const [requisicoesEnviadas, setRequisicoesEnviadas] = useState<Array<{ id: string; peca: string; qtd: number; osNumero: string; hora: string; status: 'pendente' | 'entregue' }>>([
    { id: '1', peca: 'Óleo 5W30 Sintético (Litro)', qtd: 4, osNumero: 'OS-1042', hora: '14:20', status: 'entregue' },
    { id: '2', peca: 'Filtro de Óleo Fram', qtd: 1, osNumero: 'OS-1042', hora: '14:21', status: 'entregue' },
    { id: '3', peca: 'Pastilha de Freio Diant. Cobreq', qtd: 1, osNumero: 'OS-1088', hora: '15:10', status: 'pendente' }
  ]);

  // Lista de OSs e Veículos Comet Sync
  const ordens = data.ordensServico || [];
  const cometVehicles = useMemo(() => convertAppOSToCometVehicles(data), [data]);
  
  // Timer tick effect
  useEffect(() => {
    let interval: ReturnType<typeof setInterval> | null = null;
    if (isTimerRunning) {
      interval = setInterval(() => {
        setElapsedSeconds(prev => prev + 1);
      }, 1000);
    }
    return () => {
      if (interval) clearInterval(interval);
    };
  }, [isTimerRunning]);

  // Formatação de Tempo HH:MM:SS
  const formatTimer = (totalSeconds: number) => {
    const hours = Math.floor(totalSeconds / 3600);
    const minutes = Math.floor((totalSeconds % 3600) / 60);
    const seconds = totalSeconds % 60;
    return `${hours.toString().padStart(2, '0')}:${minutes.toString().padStart(2, '0')}:${seconds.toString().padStart(2, '0')}`;
  };

  const handleStartTimer = (osId: string) => {
    if (!osId) {
      toast.error("Selecione uma Ordem de Serviço.");
      return;
    }
    setSelectedOsIdForTimer(osId);
    setIsTimerRunning(true);
    setTimerStartTime(Date.now());
    toast.success("Cronômetro iniciado para a OS selecionada!");
  };

  const handlePauseTimer = () => {
    setIsTimerRunning(false);
    toast.info("Cronômetro pausado.");
  };

  const handleFinishTimer = () => {
    if (!selectedOsIdForTimer) return;
    const os = ordens.find(o => o.id === selectedOsIdForTimer);
    const tempoMinutos = Math.max(1, Math.round(elapsedSeconds / 60));
    
    if (os) {
      const updatedObs = (os.observacoes || '') + ` | Apontamento M.O (${user?.nome || 'Mecânico'}): +${tempoMinutos} min`;
      updateOrdemServico(selectedOsIdForTimer, {
        observacoes: updatedObs
      });
      toast.success(`Apontamento de ${tempoMinutos} minutos registrado na ${os.numeroOS}!`);
    }

    setIsTimerRunning(false);
    setElapsedSeconds(0);
    setTimerStartTime(null);
  };

  // Status Avançar na Pista
  const stagesOrder = [
    { id: 'wf_checkin', label: '1. Check-in', color: 'border-blue-500 text-blue-500 bg-blue-500/10' },
    { id: 'wf_diagnostico', label: '2. Diagnóstico', color: 'border-amber-500 text-amber-500 bg-amber-500/10' },
    { id: 'wf_orcamento', label: '3. Orçamento / Peças', color: 'border-orange-500 text-orange-500 bg-orange-500/10' },
    { id: 'wf_liberado', label: '4. Liberado', color: 'border-emerald-500 text-emerald-500 bg-emerald-500/10' },
    { id: 'wf_execucao', label: '5. Em Execução', color: 'border-cyan-500 text-cyan-500 bg-cyan-500/10' },
    { id: 'wf_testes', label: '6. Testes Finais', color: 'border-purple-500 text-purple-500 bg-purple-500/10' },
    { id: 'wf_finalizado', label: '7. Finalizado', color: 'border-emerald-600 text-emerald-600 bg-emerald-600/10' }
  ];

  const handleAdvanceOsStage = (osId: string, currentStatusId: string) => {
    const currentIndex = stagesOrder.findIndex(s => s.id === currentStatusId);
    if (currentIndex >= 0 && currentIndex < stagesOrder.length - 1) {
      const nextStage = stagesOrder[currentIndex + 1];
      updateOrdemServico(osId, { statusId: nextStage.id });
      toast.success(`Veículo avançado para ${nextStage.label}!`);
    } else {
      toast.info("Veículo já está no estágio final.");
    }
  };

  // Handlers Laudo
  const handleAddLaudoFotoMock = () => {
    // Adiciona simulação de foto registrada
    const mockPhotos = [
      'https://images.unsplash.com/photo-1486006920555-c77dce18193b?w=500&auto=format&fit=crop&q=60',
      'https://images.unsplash.com/photo-1619642751034-765dfdf7c58e?w=500&auto=format&fit=crop&q=60'
    ];
    setLaudoFotos([...laudoFotos, mockPhotos[laudoFotos.length % mockPhotos.length]]);
    toast.success("Foto do laudo capturada com sucesso!");
  };

  const handleSaveLaudo = (e: React.FormEvent) => {
    e.preventDefault();
    if (!laudoOsId || !laudoDescricao.trim()) {
      toast.error("Selecione a OS e descreva o laudo técnico.");
      return;
    }
    const os = ordens.find(o => o.id === laudoOsId);
    if (os) {
      const laudoText = `[LAUDO TÉCNICO - ${laudoGravidade.toUpperCase()}] ${laudoDescricao.trim()} (Técnico: ${user?.nome || 'Oficina'})`;
      updateOrdemServico(laudoOsId, {
        observacoes: (os.observacoes || '') ? `${os.observacoes} | ${laudoText}` : laudoText
      });
      toast.success("Laudo registrado e anexado à Ordem de Serviço!");
      setLaudoDescricao('');
      setLaudoFotos([]);
    }
  };

  // Handlers Requisição
  const handleSendRequisicao = (e: React.FormEvent) => {
    e.preventDefault();
    if (!reqPecaValida) {
      toast.error("Selecione a peça ou digite o nome.");
      return;
    }
    const os = ordens.find(o => o.id === reqOsId);
    const novaReq = {
      id: crypto.randomUUID(),
      peca: reqSearchPeca.trim(),
      qtd: reqQtd,
      osNumero: os?.numeroOS || 'Geral',
      hora: new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }),
      status: 'pendente' as const
    };
    setRequisicoesEnviadas([novaReq, ...requisicoesEnviadas]);
    toast.success(`Requisição de ${reqQtd}x ${reqSearchPeca} enviada ao Almoxarifado!`);
    setReqSearchPeca('');
    setReqQtd(1);
    setReqObservacao('');
  };

  const reqPecaValida = reqSearchPeca.trim().length > 0;

  // Produtos do Estoque para Autocomplete
  const estoqueProdutos = data.produtosEstoque || [];
  const pecasSugeridas = useMemo(() => {
    if (!reqSearchPeca) return estoqueProdutos.slice(0, 5);
    return estoqueProdutos.filter(p => p.nome.toLowerCase().includes(reqSearchPeca.toLowerCase())).slice(0, 5);
  }, [estoqueProdutos, reqSearchPeca]);

  return (
    <div className="space-y-4 pb-20">
      {/* Sub-navegação em Pílulas */}
      <div className="grid grid-cols-4 gap-1 p-1 bg-secondary/60 rounded-2xl border border-border">
        <button
          onClick={() => setActiveTab('pista')}
          className={`py-2 px-1 text-center rounded-xl text-xs font-bold transition-all flex flex-col items-center gap-1 ${
            activeTab === 'pista' 
              ? 'bg-amber-500 text-slate-950 font-black shadow-md shadow-amber-500/20' 
              : 'text-muted-foreground hover:text-foreground'
          }`}
        >
          <Flag className="w-4 h-4" />
          <span className="truncate">Pista & Box</span>
        </button>

        <button
          onClick={() => setActiveTab('timer')}
          className={`py-2 px-1 text-center rounded-xl text-xs font-bold transition-all flex flex-col items-center gap-1 ${
            activeTab === 'timer' 
              ? 'bg-cyan-500 text-slate-950 font-black shadow-md shadow-cyan-500/20' 
              : 'text-muted-foreground hover:text-foreground'
          }`}
        >
          <Timer className="w-4 h-4" />
          <span className="truncate">Timer M.O</span>
        </button>

        <button
          onClick={() => setActiveTab('laudo')}
          className={`py-2 px-1 text-center rounded-xl text-xs font-bold transition-all flex flex-col items-center gap-1 ${
            activeTab === 'laudo' 
              ? 'bg-rose-500 text-white font-black shadow-md shadow-rose-500/20' 
              : 'text-muted-foreground hover:text-foreground'
          }`}
        >
          <Camera className="w-4 h-4" />
          <span className="truncate">Laudo Fotos</span>
        </button>

        <button
          onClick={() => setActiveTab('requisicao')}
          className={`py-2 px-1 text-center rounded-xl text-xs font-bold transition-all flex flex-col items-center gap-1 ${
            activeTab === 'requisicao' 
              ? 'bg-orange-500 text-white font-black shadow-md shadow-orange-500/20' 
              : 'text-muted-foreground hover:text-foreground'
          }`}
        >
          <PackageOpen className="w-4 h-4" />
          <span className="truncate">Pedir Peça</span>
        </button>
      </div>

      {/* ABA 1: PISTA RACE CONTROL CHÃO DE OFICINA (COM VISTA CIRCUITO TOUCH E ASSINATURA DIGITAL) */}
      {activeTab === 'pista' && (
        <div className="space-y-3">
          <div className="flex items-center justify-between p-3 bg-card border border-border rounded-2xl flex-wrap gap-2">
            <div>
              <h3 className="text-xs font-black uppercase tracking-wider text-amber-500 flex items-center gap-1.5">
                <Flag className="w-4 h-4" /> Pista & Race Control Mobile
              </h3>
              <p className="text-[11px] text-muted-foreground">Arraste os carros na pista ou acione assinaturas digitais</p>
            </div>

            <div className="flex items-center gap-1.5">
              {/* Alternar entre Circuito Interativo e Lista */}
              <div className="flex items-center bg-secondary p-1 rounded-xl border border-border">
                <button
                  type="button"
                  onClick={() => setPistaViewMode('circuito')}
                  className={`px-2.5 py-1 text-[11px] font-extrabold rounded-lg transition-all flex items-center gap-1 ${
                    pistaViewMode === 'circuito'
                      ? 'bg-amber-500 text-slate-950 shadow-sm'
                      : 'text-muted-foreground hover:text-foreground'
                  }`}
                >
                  <Flag className="w-3.5 h-3.5" />
                  <span>Pista</span>
                </button>
                <button
                  type="button"
                  onClick={() => setPistaViewMode('lista')}
                  className={`px-2.5 py-1 text-[11px] font-extrabold rounded-lg transition-all flex items-center gap-1 ${
                    pistaViewMode === 'lista'
                      ? 'bg-amber-500 text-slate-950 shadow-sm'
                      : 'text-muted-foreground hover:text-foreground'
                  }`}
                >
                  <LayoutList className="w-3.5 h-3.5" />
                  <span>Lista</span>
                </button>
              </div>

              {/* Botão de Assinatura Digital de Documentos */}
              <button
                type="button"
                onClick={() => {
                  if (ordens.length > 0) {
                    setSelectedOsForSignature(ordens[0].id);
                  }
                  setIsSignatureModalOpen(true);
                }}
                className="px-3 py-1.5 bg-primary text-white text-xs font-black rounded-xl shadow-md flex items-center gap-1.5 active:scale-95 transition-all"
                title="Assinar Proposta ou Termo Digitalmente"
              >
                <PenTool className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Assinatura Digital</span>
              </button>
            </div>
          </div>

          {/* MODO CIRCUITO EXCLUSIVO PISTA LIMPA (RACE CONTROL DIRETO NO MOBILE) */}
          {pistaViewMode === 'circuito' && (
            <div className="w-full bg-slate-950 border border-border rounded-2xl p-1 shadow-lg overflow-hidden">
              <CometCircuitCanvas
                vehicles={cometVehicles}
                onSelectVehicle={(v) => {
                  toast.info(`Veículo ${v.placa} selecionado! OS #${v.osNumber}`, {
                    description: `Cliente: ${v.cliente} | Estágio: ${v.stage}`
                  });
                }}
                onMoveStage={(vId, newStage) => {
                  updateOSStatus(vId, newStage as VehicleStage, `Avançado via Pista Mobile`);
                  toast.success(`Veículo movido para ${newStage}!`);
                }}
                isSimulating={false}
                weather="night"
                setWeather={() => {}}
                isLightMode={false}
              />
            </div>
          )}

          {/* Cards Rápidos dos Carros no Pátio (Modo Lista) */}
          {pistaViewMode === 'lista' && (
            <div className="space-y-2">
              {ordens.length === 0 ? (
                <div className="p-8 text-center bg-card border border-border rounded-2xl text-muted-foreground text-xs">
                  Nenhum veículo em atendimento no momento.
                </div>
              ) : (
                ordens.map(os => {
                  const cliente = (data.clientes || []).find(c => c.id === os.clienteId);
                  const carro = (data.carros || []).find(c => c.id === os.carroId);
                  const stage = stagesOrder.find(s => s.id === os.statusId) || stagesOrder[0];
                  const isLiberadoOuExecucao = os.statusId === 'wf_liberado' || os.statusId === 'wf_execucao';

                  return (
                    <div 
                      key={os.id}
                      className="p-3 bg-card border border-border rounded-2xl space-y-2.5 shadow-sm hover:border-amber-500/50 transition-colors"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="text-xs font-black text-foreground">{os.numeroOS}</span>
                            <span className="text-xs font-black font-mono px-2 py-0.5 bg-secondary border border-border rounded-md text-primary">
                              {carro?.placa || 'PLACA'}
                            </span>
                            {/* Farol / Semáforo de Status */}
                            <span className={`w-2.5 h-2.5 rounded-full ${isLiberadoOuExecucao ? 'bg-emerald-500 animate-pulse' : 'bg-amber-500'}`} />
                          </div>
                          <p className="text-xs text-foreground font-semibold mt-0.5">
                            {carro ? `${carro.marca} ${carro.modelo}` : 'Veículo em Atendimento'}
                          </p>
                          <p className="text-[11px] text-muted-foreground flex items-center gap-1">
                            <User className="w-3 h-3" /> {cliente?.nome || 'Cliente Balcão'}
                          </p>
                        </div>

                        <div className="text-right flex flex-col items-end gap-1">
                          <span className={`text-[10px] font-black uppercase px-2.5 py-1 rounded-full border ${stage.color}`}>
                            {stage.label.split('. ')[1] || stage.label}
                          </span>

                          {os.termoAssinado && (
                            <span className="text-[9px] font-bold text-emerald-500 bg-emerald-500/10 px-2 py-0.5 rounded-full border border-emerald-500/20 flex items-center gap-1">
                              <PenTool className="w-2.5 h-2.5" /> Assinado
                            </span>
                          )}
                        </div>
                      </div>

                      {os.descricaoProblema && (
                        <p className="text-[11px] text-muted-foreground bg-secondary/50 p-2 rounded-xl border border-border/40">
                          <strong>Serviço:</strong> {os.descricaoProblema}
                        </p>
                      )}

                      {/* Barra de Ações Rápidas do Mecânico */}
                      <div className="flex items-center gap-2 pt-1 border-t border-border/60 flex-wrap">
                        <button
                          onClick={() => {
                            setSelectedOsIdForTimer(os.id);
                            setActiveTab('timer');
                          }}
                          className="py-1.5 px-2.5 bg-secondary hover:bg-cyan-500 hover:text-slate-950 text-foreground border border-border rounded-xl text-xs font-bold flex items-center gap-1 transition-all active:scale-95"
                        >
                          <Timer className="w-3.5 h-3.5" />
                          <span>Timer</span>
                        </button>

                        <button
                          onClick={() => {
                            setLaudoOsId(os.id);
                            setActiveTab('laudo');
                          }}
                          className="py-1.5 px-2.5 bg-secondary hover:bg-rose-500 hover:text-white text-foreground border border-border rounded-xl text-xs font-bold flex items-center gap-1 transition-all active:scale-95"
                        >
                          <Camera className="w-3.5 h-3.5" />
                          <span>Foto</span>
                        </button>

                        <button
                          onClick={() => {
                            setSelectedOsForSignature(os.id);
                            setIsSignatureModalOpen(true);
                          }}
                          className="py-1.5 px-2.5 bg-primary/10 hover:bg-primary hover:text-white text-primary border border-primary/30 rounded-xl text-xs font-bold flex items-center gap-1 transition-all active:scale-95"
                        >
                          <PenTool className="w-3.5 h-3.5" />
                          <span>Assinar</span>
                        </button>

                        <button
                          onClick={() => handleAdvanceOsStage(os.id, os.statusId)}
                          className="flex-1 py-1.5 px-3 bg-amber-500 hover:bg-amber-400 text-slate-950 font-black rounded-xl text-xs flex items-center justify-center gap-1 shadow-sm active:scale-95 transition-all"
                        >
                          <span>Próximo Passo</span>
                          <ArrowRight className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          )}
        </div>
      )}

      {/* ABA 2: APONTAMENTO & TIMER DE MÃO DE OBRA */}
      {activeTab === 'timer' && (
        <div className="space-y-4">
          <div className="p-4 bg-card border border-border rounded-2xl space-y-3">
            <h4 className="text-xs font-black uppercase text-cyan-500 tracking-wider flex items-center gap-1.5">
              <Timer className="w-4 h-4" /> Cronômetro de Execução
            </h4>

            <div>
              <label className="text-[10px] font-bold text-muted-foreground uppercase block mb-1">
                Selecione a Ordem de Serviço *
              </label>
              <select
                value={selectedOsIdForTimer}
                onChange={e => setSelectedOsIdForTimer(e.target.value)}
                className="w-full p-2.5 bg-secondary border border-border rounded-xl text-xs font-bold text-foreground focus:outline-none"
              >
                <option value="">Selecione o veículo...</option>
                {ordens.map(os => {
                  const carro = (data.carros || []).find(c => c.id === os.carroId);
                  return (
                    <option key={os.id} value={os.id}>
                      {os.numeroOS} — {carro?.placa || 'PLACA'} ({carro?.modelo || 'Carro'})
                    </option>
                  );
                })}
              </select>
            </div>

            {/* Display Gigante do Timer */}
            <div className="p-6 bg-slate-950 border-2 border-cyan-500/50 rounded-2xl flex flex-col items-center justify-center space-y-2 shadow-inner">
              <div className="flex items-center gap-2 text-cyan-400 text-[10px] font-black uppercase tracking-widest">
                <span className={`w-2.5 h-2.5 rounded-full ${isTimerRunning ? 'bg-cyan-400 animate-ping' : 'bg-slate-600'}`} />
                {isTimerRunning ? 'TEMPO EM EXECUÇÃO' : 'CRONÔMETRO PARADO'}
              </div>
              <div className="text-4xl sm:text-5xl font-black font-mono text-white tracking-widest drop-shadow-md">
                {formatTimer(elapsedSeconds)}
              </div>
              <p className="text-[11px] text-slate-400 font-medium">
                Mecânico: <strong className="text-white">{user?.nome || 'Operador'}</strong>
              </p>
            </div>

            {/* Botões de Ação do Timer */}
            <div className="grid grid-cols-3 gap-2">
              {!isTimerRunning ? (
                <button
                  type="button"
                  onClick={() => handleStartTimer(selectedOsIdForTimer)}
                  className="col-span-2 py-3 bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-black text-xs rounded-xl flex items-center justify-center gap-1.5 shadow-md active:scale-95"
                >
                  <Play className="w-4 h-4 fill-slate-950" />
                  <span>Iniciar Serviço</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={handlePauseTimer}
                  className="col-span-2 py-3 bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-xs rounded-xl flex items-center justify-center gap-1.5 shadow-md active:scale-95"
                >
                  <Pause className="w-4 h-4 fill-slate-950" />
                  <span>Pausar</span>
                </button>
              )}

              <button
                type="button"
                onClick={handleFinishTimer}
                disabled={elapsedSeconds === 0}
                className="py-3 bg-emerald-600 hover:bg-emerald-500 text-white font-black text-xs rounded-xl flex items-center justify-center gap-1 shadow-md active:scale-95 disabled:opacity-40"
              >
                <CheckCircle2 className="w-4 h-4" />
                <span>Salvar M.O</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ABA 3: LAUDO FOTOGRÁFICO */}
      {activeTab === 'laudo' && (
        <form onSubmit={handleSaveLaudo} className="p-4 bg-card border border-border rounded-2xl space-y-3">
          <h4 className="text-xs font-black uppercase text-rose-500 tracking-wider flex items-center gap-1.5">
            <Camera className="w-4 h-4" /> Registro de Laudo Fotográfico
          </h4>

          <div>
            <label className="text-[10px] font-bold text-muted-foreground uppercase block mb-1">
              Ordem de Serviço do Veículo *
            </label>
            <select
              value={laudoOsId}
              onChange={e => setLaudoOsId(e.target.value)}
              required
              className="w-full p-2.5 bg-secondary border border-border rounded-xl text-xs font-bold text-foreground focus:outline-none"
            >
              <option value="">Selecione a OS...</option>
              {ordens.map(os => {
                const carro = (data.carros || []).find(c => c.id === os.carroId);
                return (
                  <option key={os.id} value={os.id}>
                    {os.numeroOS} — {carro?.placa || 'PLACA'} ({carro?.modelo || 'Carro'})
                  </option>
                );
              })}
            </select>
          </div>

          <div>
            <label className="text-[10px] font-bold text-muted-foreground uppercase block mb-1">
              Gravidade do Problema Identificado
            </label>
            <div className="grid grid-cols-3 gap-2">
              {[
                { id: 'leve', label: '🟢 Leve', color: 'border-emerald-500' },
                { id: 'critico', label: '🟡 Atenção', color: 'border-amber-500' },
                { id: 'urgente', label: '🔴 Urgente', color: 'border-rose-500' }
              ].map(g => (
                <button
                  type="button"
                  key={g.id}
                  onClick={() => setLaudoGravidade(g.id as 'leve' | 'critico' | 'urgente')}
                  className={`py-2 text-xs font-bold rounded-xl border transition-all ${
                    laudoGravidade === g.id 
                      ? `${g.color} bg-secondary text-foreground font-black ring-2 ring-primary/40` 
                      : 'border-border text-muted-foreground'
                  }`}
                >
                  {g.label}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="text-[10px] font-bold text-muted-foreground uppercase block mb-1">
              Descrição Técnica do Defeito / Peça *
            </label>
            <textarea
              required
              rows={3}
              placeholder="Ex: Pastilhas de freio dianteiras gastas até a base metálica. Disco com desgaste irregular e necessita substituição."
              value={laudoDescricao}
              onChange={e => setLaudoDescricao(e.target.value)}
              className="w-full p-2 bg-secondary border border-border rounded-xl text-xs text-foreground focus:outline-none"
            />
          </div>

          {/* Fotos Anexadas */}
          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="text-[10px] font-bold text-muted-foreground uppercase">
                Fotos da Peça ({laudoFotos.length})
              </label>
              <button
                type="button"
                onClick={handleAddLaudoFotoMock}
                className="px-2.5 py-1 bg-rose-500 text-white rounded-lg text-xs font-bold flex items-center gap-1"
              >
                <Camera className="w-3.5 h-3.5" /> Tirar Foto
              </button>
            </div>

            {laudoFotos.length > 0 ? (
              <div className="grid grid-cols-2 gap-2 mt-2">
                {laudoFotos.map((url, i) => (
                  <div key={i} className="relative rounded-xl overflow-hidden border border-border aspect-video">
                    <img src={url} alt={`Laudo ${i}`} className="w-full h-full object-cover" />
                    <span className="absolute bottom-1 left-1 bg-black/70 text-white text-[9px] px-1.5 py-0.5 rounded font-bold">
                      Foto #{i + 1}
                    </span>
                  </div>
                ))}
              </div>
            ) : (
              <div className="p-4 bg-secondary/40 border border-dashed border-border rounded-xl text-center text-xs text-muted-foreground">
                Nenhuma foto anexada ainda. Clique em "Tirar Foto" para registrar.
              </div>
            )}
          </div>

          <button
            type="submit"
            className="w-full py-3 bg-rose-500 text-white font-black text-xs rounded-xl shadow-lg active:scale-98 flex items-center justify-center gap-1.5"
          >
            <Send className="w-4 h-4" />
            <span>Salvar Laudo & Notificar Consultor</span>
          </button>
        </form>
      )}

      {/* ABA 4: REQUISIÇÃO DE PEÇAS AO ALMOXARIFADO */}
      {activeTab === 'requisicao' && (
        <div className="space-y-4">
          <form onSubmit={handleSendRequisicao} className="p-4 bg-card border border-border rounded-2xl space-y-3">
            <h4 className="text-xs font-black uppercase text-orange-500 tracking-wider flex items-center gap-1.5">
              <PackageOpen className="w-4 h-4" /> Pedir Peça para a Bancada
            </h4>

            <div>
              <label className="text-[10px] font-bold text-muted-foreground uppercase block mb-1">
                Para qual Ordem de Serviço?
              </label>
              <select
                value={reqOsId}
                onChange={e => setReqOsId(e.target.value)}
                className="w-full p-2.5 bg-secondary border border-border rounded-xl text-xs font-bold text-foreground focus:outline-none"
              >
                <option value="">Geral / Sem OS Vinculada</option>
                {ordens.map(os => {
                  const carro = (data.carros || []).find(c => c.id === os.carroId);
                  return (
                    <option key={os.id} value={os.id}>
                      {os.numeroOS} — {carro?.placa || 'PLACA'} ({carro?.modelo || 'Carro'})
                    </option>
                  );
                })}
              </select>
            </div>

            <div>
              <label className="text-[10px] font-bold text-muted-foreground uppercase block mb-1">
                Nome da Peça ou Produto *
              </label>
              <input
                type="text"
                required
                placeholder="Ex: Óleo 5W30 Sintético, Filtro de Ar, Pastilha..."
                value={reqSearchPeca}
                onChange={e => setReqSearchPeca(e.target.value)}
                className="w-full p-2 bg-secondary border border-border rounded-xl text-xs text-foreground focus:outline-none"
              />

              {/* Sugestões Rápidas de Estoque */}
              {pecasSugeridas.length > 0 && (
                <div className="flex flex-wrap gap-1 mt-1.5">
                  {pecasSugeridas.map(p => (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => setReqSearchPeca(p.nome)}
                      className="px-2 py-0.5 bg-secondary hover:bg-primary/10 text-primary border border-border/80 rounded-md text-[10px] font-semibold"
                    >
                      + {p.nome} (Est: {p.estoqueAtual})
                    </button>
                  ))}
                </div>
              )}
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="text-[10px] font-bold text-muted-foreground uppercase block mb-1">Quantidade</label>
                <input
                  type="number"
                  min="1"
                  value={reqQtd}
                  onChange={e => setReqQtd(Number(e.target.value) || 1)}
                  className="w-full p-2 bg-secondary border border-border rounded-xl text-xs text-foreground font-bold text-center"
                />
              </div>
              <div>
                <label className="text-[10px] font-bold text-muted-foreground uppercase block mb-1">Box / Local</label>
                <input
                  type="text"
                  readOnly
                  value={`Box ${user?.especialidade || '01'}`}
                  className="w-full p-2 bg-secondary/70 border border-border rounded-xl text-xs text-muted-foreground font-bold text-center"
                />
              </div>
            </div>

            <button
              type="submit"
              className="w-full py-3 bg-orange-500 text-white font-black text-xs rounded-xl shadow-md active:scale-98 flex items-center justify-center gap-1.5"
            >
              <Send className="w-4 h-4" />
              <span>Enviar Pedido ao Almoxarifado</span>
            </button>
          </form>

          {/* Histórico Recente de Requisições */}
          <div className="space-y-2">
            <h5 className="text-[10px] font-black uppercase text-muted-foreground tracking-wider px-1">
              Pedidos Recentes
            </h5>
            {requisicoesEnviadas.map(req => (
              <div key={req.id} className="p-2.5 bg-card border border-border rounded-xl flex items-center justify-between text-xs">
                <div>
                  <p className="font-bold text-foreground">{req.qtd}x {req.peca}</p>
                  <p className="text-[10px] text-muted-foreground">{req.osNumero} • {req.hora}</p>
                </div>
                <span className={`px-2 py-0.5 rounded-full text-[10px] font-black uppercase border ${
                  req.status === 'entregue' 
                    ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20' 
                    : 'bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/20 animate-pulse'
                }`}>
                  {req.status === 'entregue' ? 'Entregue' : 'Aguardando'}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* MODAL DE ASSINATURA DIGITAL */}
      <DigitalSignatureModal
        isOpen={isSignatureModalOpen}
        osId={selectedOsForSignature}
        initialType="termo"
        onClose={() => setIsSignatureModalOpen(false)}
      />
    </div>
  );
}
