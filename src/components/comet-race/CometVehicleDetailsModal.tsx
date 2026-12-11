import React, { useEffect, useState } from 'react';
import { 
  X, 
  Wrench, 
  ArrowRight, 
  User, 
  CheckCircle2, 
  Circle, 
  AlertTriangle, 
  ShieldCheck, 
  Play, 
  ExternalLink, 
  ListChecks, 
  Plus, 
  Trash2, 
  Layers, 
  Sparkles,
  ChevronRight,
  ClipboardCheck
} from 'lucide-react';
import { CometVehicle, VehicleStage, CometMechanic, CometBox } from '@/types/cometRace';
import { useApp } from '@/contexts/AppContext';
import { OSTask, ItemOS, OrdemServico } from '@/types/mecanicaflow';
import { toast } from 'sonner';
import { cometAudio } from '@/utils/cometAudio';

interface CometVehicleDetailsModalProps {
  vehicle: CometVehicle | null;
  onClose: () => void;
  mechanics: CometMechanic[];
  boxes: CometBox[];
  onUpdateVehicle: (updated: CometVehicle) => void;
  onDeliverVehicle?: (vehicle: CometVehicle) => void;
  onPlaySound?: () => void;
  onOpenRealOS?: (osId: string) => void;
  onOpenTasksOverlay?: (os: OrdemServico) => void;
}

const STAGE_LABELS: Record<VehicleStage, string> = {
  entrada: '1. ENTRADA (CHECK-IN)',
  diagnostico: '2. DIAGNÓSTICO',
  orcamento: '3. ORÇAMENTO',
  execucao: '4. EXECUÇÃO (BOXES)',
  standby: '5. STAND BY',
  finalizacao: '7. FINALIZAÇÃO',
  podio: '8. PÓDIO OFICIAL 🏆'
};

export const CometVehicleDetailsModal: React.FC<CometVehicleDetailsModalProps> = ({
  vehicle,
  onClose,
  mechanics,
  boxes,
  onUpdateVehicle,
  onDeliverVehicle,
  onPlaySound,
  onOpenRealOS,
  onOpenTasksOverlay
}) => {
  const { data, setData } = useApp();

  const [currentStage, setCurrentStage] = useState<VehicleStage>(vehicle?.stage || 'entrada');
  const [currentProgress, setCurrentProgress] = useState<number>(vehicle?.progress || 0);
  const [selectedMechanicId, setSelectedMechanicId] = useState<string>(vehicle?.mecanicoId || '');
  const [selectedBox, setSelectedBox] = useState<string | undefined>(vehicle?.boxSlot);
  const [statusTexto, setStatusTexto] = useState<string>(vehicle?.statusTexto || '');

  // Mode: 'qualidade' (Checklist de Qualidade) vs 'tarefas' (Tarefas dos Serviços orçados)
  const [activeChecklistMode, setActiveChecklistMode] = useState<'qualidade' | 'tarefas'>(() => {
    // Se o carro está na fase de execução ou testes, sugerir tarefas por padrão
    if (vehicle?.stage === 'wf_execucao' || vehicle?.stage === 'wf_testes' || vehicle?.stage === 'execucao') {
      return 'tarefas';
    }
    return 'qualidade';
  });

  // OS Real do AppContext
  const realOS = data?.ordensServico?.find(o => o.id === vehicle?.id || String(o.numero) === String(vehicle?.osNumber));
  const services = (realOS?.itens || []).filter(i => i.tipo !== 'peca');

  // Serviço selecionado para tarefas
  const [selectedServiceId, setSelectedServiceId] = useState<string | null>(() => {
    return services.length > 0 ? services[0].id : null;
  });
  const [newTaskInput, setNewTaskInput] = useState('');

  const activeService = services.find(s => s.id === selectedServiceId) || services[0];

  const [qualityChecklist, setQualityChecklist] = useState({
    inspecaoLataria: true,
    verificacaoOleo: false,
    scannerInjecao: true,
    testeRodagem: false,
    lavagem: false,
    fotosAnexadas: false,
  });

  useEffect(() => {
    if (!vehicle) return;
    setCurrentStage(vehicle.stage || 'entrada');
    setCurrentProgress(vehicle.progress || 0);
    setSelectedMechanicId(vehicle.mecanicoId || '');
    setSelectedBox(vehicle.boxSlot);
    setStatusTexto(vehicle.statusTexto || '');
    setActiveChecklistMode(
      vehicle.stage === 'wf_execucao' || vehicle.stage === 'wf_testes' || vehicle.stage === 'execucao'
        ? 'tarefas'
        : 'qualidade'
    );
  }, [vehicle?.id, vehicle?.stage, vehicle?.progress, vehicle?.mecanicoId, vehicle?.boxSlot, vehicle?.statusTexto]);

  if (!vehicle) return null;

  const toggleQualityItem = (key: keyof typeof qualityChecklist) => {
    setQualityChecklist(prev => ({ ...prev, [key]: !prev[key] }));
  };

  // Atualizar OS com novas tarefas
  const updateOSItens = (updatedItens: ItemOS[]) => {
    if (!realOS) return;

    // Recalcular progresso baseado nas tarefas concluídas
    const allTasks = updatedItens
      .filter(i => i.tipo !== 'peca')
      .flatMap(i => i.tasks || []);

    let newProgress = currentProgress;
    if (allTasks.length > 0) {
      const completedCount = allTasks.filter(t => t.completed).length;
      newProgress = Math.round((completedCount / allTasks.length) * 100);
      setCurrentProgress(newProgress);
    }

    setData(prev => ({
      ...prev,
      ordensServico: prev.ordensServico.map(o => o.id === realOS.id ? { 
        ...o, 
        itens: updatedItens,
        progresso: newProgress 
      } : o)
    }));

    onUpdateVehicle({
      ...vehicle,
      progress: newProgress
    });
  };

  // Toggle de tarefa de serviço
  const handleToggleTask = (itemId: string, taskId: string) => {
    if (!realOS) return;
    const updatedItens = realOS.itens.map(item => {
      if (item.id === itemId) {
        return {
          ...item,
          tasks: (item.tasks || []).map(t => {
            if (t.id === taskId) {
              const isNowCompleted = !t.completed;
              return {
                ...t,
                completed: isNowCompleted,
                completedAt: isNowCompleted ? new Date().toISOString() : undefined
              };
            }
            return t;
          })
        };
      }
      return item;
    });

    updateOSItens(updatedItens);
    cometAudio.playRadioClick();
  };

  // Adicionar nova tarefa ao serviço
  const handleAddTask = (itemId: string) => {
    if (!realOS || !newTaskInput.trim()) return;

    const newTask: OSTask = {
      id: crypto.randomUUID(),
      label: newTaskInput.trim(),
      completed: false
    };

    const updatedItens = realOS.itens.map(item => {
      if (item.id === itemId) {
        return {
          ...item,
          tasks: [...(item.tasks || []), newTask]
        };
      }
      return item;
    });

    updateOSItens(updatedItens);
    setNewTaskInput('');
    toast.success('Tarefa adicionada ao serviço com sucesso!');
  };

  // Remover tarefa
  const handleRemoveTask = (itemId: string, taskId: string) => {
    if (!realOS) return;
    const updatedItens = realOS.itens.map(item => {
      if (item.id === itemId) {
        return {
          ...item,
          tasks: (item.tasks || []).filter(t => t.id !== taskId)
        };
      }
      return item;
    });

    updateOSItens(updatedItens);
    toast.info('Tarefa removida.');
  };

  // Gerar passos sugeridos padrão para o serviço
  const handleGenerateDefaultTasks = (serviceItem: ItemOS) => {
    if (!realOS) return;

    const defaultStepLabels = [
      `Diagnóstico inicial e desmontagem: ${serviceItem.descricao}`,
      `Substituição/reparo dos componentes`,
      `Limpeza técnica e aplicação de torques`,
      `Teste de funcionamento e validação dinâmica`
    ];

    const newTasks: OSTask[] = defaultStepLabels.map(label => ({
      id: crypto.randomUUID(),
      label,
      completed: false
    }));

    const updatedItens = realOS.itens.map(item => {
      if (item.id === serviceItem.id) {
        return {
          ...item,
          tasks: [...(item.tasks || []), ...newTasks]
        };
      }
      return item;
    });

    updateOSItens(updatedItens);
    toast.success('Passos sugeridos gerados com sucesso!');
  };

  // Contagem geral de tarefas
  const allServiceTasks = services.flatMap(s => s.tasks || []);
  const completedTasksCount = allServiceTasks.filter(t => t.completed).length;
  const totalTasksCount = allServiceTasks.length;

  const handleSave = () => {
    const selectedMechanic = mechanics.find(m => m.id === selectedMechanicId);

    const updated: CometVehicle = {
      ...vehicle,
      stage: currentStage,
      progress: currentProgress,
      mecanicoId: selectedMechanicId || undefined,
      mecanicoNome: selectedMechanic?.nome || undefined,
      boxSlot: selectedBox,
      statusTexto
    };

    onUpdateVehicle(updated);
    if (onPlaySound) onPlaySound();
    onClose();
  };

  return (
    <div className="fixed inset-0 z-[10050] bg-slate-950/70 backdrop-blur-sm flex justify-end">
      {/* Click outside backdrop */}
      <div className="flex-1" onClick={onClose} />

      {/* Lateral Drawer Content Panel */}
      <div className="bg-[#0b1329] border-l border-slate-800/90 w-full max-w-lg md:max-w-xl h-full overflow-y-auto p-5 sm:p-6 shadow-2xl text-slate-100 space-y-4 flex flex-col justify-between animate-in slide-in-from-right duration-300">
        <div className="space-y-4">
          {/* Header */}
          <div className="flex items-center justify-between pb-3 border-b border-slate-800/80">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-full bg-blue-900/60 border border-blue-500/50 flex items-center justify-center font-mono font-black text-xs text-cyan-300 shadow">
                {vehicle.placa.substring(0, 3)}
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <span className="font-mono font-black text-slate-100 text-sm">
                    {vehicle.placa}
                  </span>
                  <span className="font-mono text-[10px] bg-slate-800/80 text-amber-400 font-bold px-1.5 py-0.5 rounded border border-slate-700">
                    OS-{vehicle.osNumber}
                  </span>
                </div>
                <p className="text-xs text-slate-400 font-medium">
                  {vehicle.modelo} {vehicle.cliente ? `• ${vehicle.cliente}` : ''}
                </p>
              </div>
            </div>
            <button 
              onClick={onClose}
              className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800/80 transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Action Button: Abrir OS no Sistema */}
          <button
            onClick={() => {
              onClose();
              if (onOpenRealOS) onOpenRealOS(vehicle.id);
            }}
            className="w-full py-2.5 px-3 bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-xs uppercase tracking-wider rounded-xl shadow-md flex items-center justify-center gap-2 border border-amber-300 transition-all active:scale-95 cursor-pointer"
          >
            <ExternalLink className="w-4 h-4" />
            <span>⚡ ABRIR OS COMPLETA NO CARCONTROL (#OS-{vehicle.osNumber})</span>
          </button>

          {/* Farol / Semáforo de Liberação & Estágios */}
          <div className="bg-slate-950/80 border border-slate-800 rounded-xl p-3.5 space-y-2.5 shadow-md">
            <div className="flex items-center justify-between">
              <span className="text-xs font-black uppercase tracking-wider text-slate-300">
                FAROL DE LIBERAÇÃO DA PISTA 🚦
              </span>
              {(currentStage === 'wf_liberado' || currentStage === 'wf_execucao' || currentStage === 'wf_testes' || currentStage === 'wf_finalizado') ? (
                <span className="bg-emerald-950 text-emerald-300 border border-emerald-600 px-2.5 py-0.5 rounded-full text-[10px] font-bold flex items-center gap-1 shadow">
                  <span className="w-2 h-2 rounded-full bg-emerald-400 animate-ping" />
                  FAROL VERDE 🟢 (LIBERADO)
                </span>
              ) : (
                <span className="bg-rose-950 text-rose-300 border border-rose-600 px-2.5 py-0.5 rounded-full text-[10px] font-bold flex items-center gap-1 shadow">
                  <span className="w-2 h-2 rounded-full bg-rose-500 animate-pulse" />
                  FAROL VERMELHO 🔴 (BLOQUEADO)
                </span>
              )}
            </div>

            {/* Quick Farol Toggle Buttons */}
            <div className="grid grid-cols-2 gap-2 pt-1">
              <button
                type="button"
                onClick={() => {
                  setCurrentStage('wf_liberado');
                  toast.success('🟢 FAROL VERDE! Veículo liberado para os Boxes.');
                }}
                className={`py-2 px-3 rounded-lg text-xs font-extrabold uppercase tracking-wider border flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                  currentStage === 'wf_liberado'
                    ? 'bg-emerald-500 text-slate-950 border-emerald-300 shadow-lg'
                    : 'bg-emerald-950/50 hover:bg-emerald-900/60 border-emerald-800/80 text-emerald-300'
                }`}
              >
                <span>LIBERAR (FAROL VERDE 🟢)</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  if (currentStage !== 'wf_liberado') {
                    toast.error('⛔ FAROL VERMELHO! O veículo precisa ser LIBERADO (Farol Verde) primeiro.');
                    return;
                  }
                  setCurrentStage('wf_execucao');
                  toast.success('🏎️ Veículo enviado para os BOXES (Execução)!');
                }}
                className={`py-2 px-3 rounded-lg text-xs font-extrabold uppercase tracking-wider border flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                  currentStage === 'wf_execucao'
                    ? 'bg-orange-500 text-slate-950 border-orange-300 shadow-lg'
                    : 'bg-orange-950/50 hover:bg-orange-900/60 border-orange-800/80 text-orange-300'
                }`}
              >
                <span>IR PRO BOX (EXECUÇÃO 🏎️)</span>
              </button>
            </div>

            {/* Quick progression to Pista de Testes / Pódio */}
            {(currentStage === 'wf_execucao' || currentStage === 'execucao' || currentStage === 'wf_testes' || currentStage === 'finalizacao') && (
              <div className="grid grid-cols-2 gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => {
                    setCurrentStage('wf_testes');
                    toast.success('🏎️ Veículo enviado para Testes na Pista! Ele já começou a rodar o circuito.');
                  }}
                  className={`py-2 px-3 rounded-lg text-[11px] font-extrabold uppercase tracking-wider border flex items-center justify-center gap-1 transition-all cursor-pointer ${
                    currentStage === 'wf_testes' || currentStage === 'finalizacao'
                      ? 'bg-purple-500 text-slate-950 border-purple-300 shadow-lg'
                      : 'bg-purple-950/50 hover:bg-purple-900/60 border-purple-800/80 text-purple-300'
                  }`}
                >
                  <span>TESTAR NA PISTA 🏁</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setCurrentStage('wf_finalizado');
                    setCurrentProgress(100);
                    toast.success('🏆 Veículo enviado para o Pódio Oficial!');
                  }}
                  className="py-2 px-3 rounded-lg text-[11px] font-extrabold uppercase tracking-wider border bg-amber-950/50 hover:bg-amber-900/60 border-amber-700/80 text-amber-300 flex items-center justify-center gap-1 transition-all cursor-pointer"
                >
                  <span>IR P/ PÓDIO 🏆</span>
                </button>
              </div>
            )}

            {/* Pós-Pódio: Botão Entregue para o carro sair da pista */}
            {(currentStage === 'wf_finalizado' || currentStage === 'podio') && !vehicle.entregueAoCliente && onDeliverVehicle && (
              <div className="pt-2 border-t border-slate-800/80">
                <button
                  type="button"
                  onClick={() => {
                    onDeliverVehicle(vehicle);
                    onClose();
                  }}
                  className="w-full py-2.5 px-3 rounded-xl text-xs font-black uppercase tracking-wider bg-emerald-500 hover:bg-emerald-400 text-slate-950 border border-emerald-300 shadow-lg flex items-center justify-center gap-2 transition-all active:scale-95 cursor-pointer"
                >
                  <ShieldCheck className="w-4 h-4" />
                  <span>🚗 ENTREGUE AO CLIENTE (SAIR DA PISTA)</span>
                </button>
              </div>
            )}
          </div>

          {/* Mecânico & Box Selector */}
          <div className="bg-slate-950/40 border border-slate-800/60 rounded-xl p-3 space-y-2">
            <label className="flex items-center gap-1.5 text-xs font-bold text-amber-400 uppercase tracking-wider">
              <Wrench className="w-3.5 h-3.5" />
              <span>Mecânico & Box Atribuído</span>
            </label>
            <div className="grid grid-cols-2 gap-2">
              <select
                value={selectedMechanicId}
                onChange={(e) => setSelectedMechanicId(e.target.value)}
                className="w-full bg-slate-900 border border-slate-800 focus:border-amber-500 text-slate-200 text-xs rounded-lg px-2.5 py-1.5 focus:outline-none"
              >
                <option value="">Selecionar Responsável</option>
                {mechanics.map(m => (
                  <option key={m.id} value={m.id}>{m.nome} ({m.cargo})</option>
                ))}
              </select>
              <select
                value={selectedBox || ''}
                onChange={(e) => setSelectedBox(e.target.value || undefined)}
                className="w-full bg-slate-900 border border-slate-800 focus:border-amber-500 text-slate-200 text-xs rounded-lg px-2.5 py-1.5 focus:outline-none"
              >
                <option value="">Nenhum Box</option>
                {Array.from({ length: 20 }, (_, i) => {
                  const id = `box-${String(i + 1).padStart(2, '0')}`;
                  const matchedBox = boxes.find(b => b.id === id);
                  const label = matchedBox
                    ? matchedBox.nome
                    : `BOX ${String(i + 1).padStart(2, '0')} - Execução`;
                  return (
                    <option key={id} value={id}>
                      {label}
                    </option>
                  );
                })}
              </select>
            </div>
          </div>

          {/* ========================================================================= */}
          {/* BOTÃO DE TROCA / SEGMENTED CONTROL: CHECKLIST QUALIDADE <-> TAREFAS DOS SERVIÇOS */}
          {/* ========================================================================= */}
          <div className="bg-slate-950/60 border border-slate-800 rounded-xl p-1 flex items-center gap-1 shadow-inner">
            <button
              type="button"
              onClick={() => setActiveChecklistMode('qualidade')}
              className={`flex-1 py-2 px-3 rounded-lg text-xs font-black uppercase tracking-wider flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                activeChecklistMode === 'qualidade'
                  ? 'bg-emerald-500 text-slate-950 shadow-md font-black ring-1 ring-emerald-300'
                  : 'text-slate-400 hover:text-slate-200 hover:bg-slate-900/60'
              }`}
            >
              <CheckCircle2 className="w-3.5 h-3.5" />
              <span>Checklist Qualidade</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveChecklistMode('tarefas')}
              className={`flex-1 py-2 px-3 rounded-lg text-xs font-black uppercase tracking-wider flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                activeChecklistMode === 'tarefas'
                  ? 'bg-amber-500 text-slate-950 shadow-md font-black ring-1 ring-amber-300'
                  : 'text-slate-400 hover:text-slate-200 hover:bg-slate-900/60'
              }`}
            >
              <ListChecks className="w-3.5 h-3.5" />
              <span>Tarefas ({totalTasksCount > 0 ? `${completedTasksCount}/${totalTasksCount}` : services.length})</span>
            </button>
          </div>

          {/* ========================================================================= */}
          {/* MODO 1: CHECKLIST DE QUALIDADE */}
          {/* ========================================================================= */}
          {activeChecklistMode === 'qualidade' && (
            <div className="bg-slate-950/40 border border-slate-800/60 rounded-xl p-3 space-y-2 animate-in fade-in duration-200">
              <div className="flex items-center justify-between text-xs font-bold text-emerald-400">
                <div className="flex items-center gap-1.5">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span>CHECKLIST DE QUALIDADE</span>
                </div>
                <button
                  type="button"
                  onClick={() => setActiveChecklistMode('tarefas')}
                  className="text-[10px] text-amber-400 hover:text-amber-300 bg-amber-950/50 border border-amber-800/80 px-2 py-0.5 rounded font-mono font-bold flex items-center gap-1 transition-colors cursor-pointer"
                >
                  <span>Mudar para Tarefas</span>
                  <ChevronRight className="w-3 h-3" />
                </button>
              </div>

              <div className="grid grid-cols-1 gap-1.5 text-xs text-slate-300">
                <label 
                  onClick={() => toggleQualityItem('inspecaoLataria')}
                  className="flex items-center justify-between p-2 rounded bg-slate-900/80 border border-slate-800 cursor-pointer hover:border-slate-700"
                >
                  <span>Inspeção de Lataria e Pintura</span>
                  <input type="checkbox" checked={qualityChecklist.inspecaoLataria} readOnly className="accent-emerald-500 w-4 h-4 cursor-pointer" />
                </label>
                <label 
                  onClick={() => toggleQualityItem('verificacaoOleo')}
                  className="flex items-center justify-between p-2 rounded bg-slate-900/80 border border-slate-800 cursor-pointer hover:border-slate-700"
                >
                  <span>Verificação de Óleo e Nível de Fluidos</span>
                  <input type="checkbox" checked={qualityChecklist.verificacaoOleo} readOnly className="accent-emerald-500 w-4 h-4 cursor-pointer" />
                </label>
                <label 
                  onClick={() => toggleQualityItem('scannerInjecao')}
                  className="flex items-center justify-between p-2 rounded bg-slate-900/80 border border-slate-800 cursor-pointer hover:border-slate-700"
                >
                  <span>Passagem do Scanner de Injeção</span>
                  <input type="checkbox" checked={qualityChecklist.scannerInjecao} readOnly className="accent-emerald-500 w-4 h-4 cursor-pointer" />
                </label>
                <label 
                  onClick={() => toggleQualityItem('testeRodagem')}
                  className="flex items-center justify-between p-2 rounded bg-slate-900/80 border border-slate-800 cursor-pointer hover:border-slate-700"
                >
                  <span>Teste Dinâmico de Rodagem</span>
                  <input type="checkbox" checked={qualityChecklist.testeRodagem} readOnly className="accent-emerald-500 w-4 h-4 cursor-pointer" />
                </label>
                <label 
                  onClick={() => toggleQualityItem('lavagem')}
                  className="flex items-center justify-between p-2 rounded bg-slate-900/80 border border-slate-800 cursor-pointer hover:border-slate-700"
                >
                  <span>Lavagem e Higienização Final</span>
                  <input type="checkbox" checked={qualityChecklist.lavagem} readOnly className="accent-emerald-500 w-4 h-4 cursor-pointer" />
                </label>
                <label 
                  onClick={() => toggleQualityItem('fotosAnexadas')}
                  className="flex items-center justify-between p-2 rounded bg-slate-900/80 border border-slate-800 cursor-pointer hover:border-slate-700"
                >
                  <span>Fotos do Veículo Anexadas</span>
                  <input type="checkbox" checked={qualityChecklist.fotosAnexadas} readOnly className="accent-emerald-500 w-4 h-4 cursor-pointer" />
                </label>
              </div>
            </div>
          )}

          {/* ========================================================================= */}
          {/* MODO 2: TAREFAS DOS SERVIÇOS ORÇADOS (ROTEIRO DE EXECUÇÃO) */}
          {/* ========================================================================= */}
          {activeChecklistMode === 'tarefas' && (
            <div className="bg-slate-950/60 border border-amber-500/40 rounded-xl p-3.5 space-y-3 animate-in fade-in duration-200">
              {/* Header do Bloco de Tarefas */}
              <div className="flex items-center justify-between pb-2 border-b border-slate-800">
                <div className="flex items-center gap-1.5">
                  <ListChecks className="w-4 h-4 text-amber-400" />
                  <span className="text-xs font-black uppercase tracking-wider text-amber-400">
                    ROTEIRO DE TAREFAS
                  </span>
                  <span className="text-[10px] font-mono text-slate-400">
                    ({completedTasksCount}/{totalTasksCount} concluídas)
                  </span>
                </div>

                <button
                  type="button"
                  onClick={() => setActiveChecklistMode('qualidade')}
                  className="text-[10px] text-emerald-400 hover:text-emerald-300 bg-emerald-950/50 border border-emerald-800/80 px-2 py-0.5 rounded font-mono font-bold flex items-center gap-1 transition-colors cursor-pointer"
                >
                  <span>Checklist Qualidade</span>
                  <ChevronRight className="w-3 h-3" />
                </button>
              </div>

              {/* Seletor / Tabs de Serviços Orçados */}
              {services.length > 0 ? (
                <div className="space-y-2">
                  {/* Pills de Serviços */}
                  <div className="flex gap-1.5 overflow-x-auto pb-1 scrollbar-thin">
                    {services.map(s => {
                      const isSelected = (activeService?.id === s.id);
                      const sTasks = s.tasks || [];
                      const sDone = sTasks.filter(t => t.completed).length;

                      return (
                        <button
                          key={s.id}
                          type="button"
                          onClick={() => setSelectedServiceId(s.id)}
                          className={`px-2.5 py-1.5 rounded-lg text-xs font-bold whitespace-nowrap flex items-center gap-1.5 border transition-all cursor-pointer ${
                            isSelected
                              ? 'bg-amber-500/20 border-amber-400 text-amber-300 ring-1 ring-amber-400/40'
                              : 'bg-slate-900 border-slate-800 text-slate-400 hover:border-slate-700 hover:text-slate-200'
                          }`}
                        >
                          <span className="truncate max-w-[130px]">{s.descricao}</span>
                          <span className={`text-[9px] font-mono font-black px-1.5 py-0.2 rounded-full ${
                            sTasks.length > 0 && sDone === sTasks.length 
                              ? 'bg-emerald-500 text-slate-950' 
                              : 'bg-slate-800 text-slate-300'
                          }`}>
                            {sDone}/{sTasks.length}
                          </span>
                        </button>
                      );
                    })}
                  </div>

                  {/* Título do Serviço Ativo */}
                  {activeService && (
                    <div className="pt-1">
                      <div className="text-[11px] font-mono font-black uppercase text-amber-400 tracking-wider">
                        TAREFAS: <span className="text-white">{activeService.descricao}</span>
                      </div>
                    </div>
                  )}

                  {/* Input para Adicionar Novo Passo de Tarefa */}
                  {activeService && (
                    <div className="flex gap-1.5 pt-1">
                      <input
                        type="text"
                        value={newTaskInput}
                        onChange={(e) => setNewTaskInput(e.target.value)}
                        onKeyDown={(e) => e.key === 'Enter' && handleAddTask(activeService.id)}
                        placeholder="Adicionar passo do serviço..."
                        className="flex-1 bg-slate-900/90 border border-slate-800 focus:border-amber-400 rounded-lg px-3 py-1.5 text-xs text-slate-100 placeholder:text-slate-500 outline-none"
                      />
                      <button
                        type="button"
                        onClick={() => handleAddTask(activeService.id)}
                        className="p-1.5 bg-amber-500 hover:bg-amber-400 text-slate-950 font-black rounded-lg transition-transform active:scale-95 shadow cursor-pointer"
                        title="Adicionar tarefa"
                      >
                        <Plus className="w-4 h-4" />
                      </button>
                    </div>
                  )}

                  {/* Lista de Tarefas do Serviço Ativo */}
                  {activeService && (
                    <div className="space-y-1.5 max-h-[220px] overflow-y-auto pr-0.5 scrollbar-thin">
                      {(activeService.tasks && activeService.tasks.length > 0) ? (
                        activeService.tasks.map(task => (
                          <div
                            key={task.id}
                            onClick={() => handleToggleTask(activeService.id, task.id)}
                            className={`flex items-center justify-between p-2.5 rounded-lg border transition-all cursor-pointer group select-none ${
                              task.completed
                                ? 'bg-emerald-950/30 border-emerald-500/40 text-slate-400'
                                : 'bg-slate-900/80 border-slate-800 hover:border-amber-500/50 text-slate-200'
                            }`}
                          >
                            <div className="flex items-center gap-2.5 flex-1 min-w-0 pr-2">
                              {task.completed ? (
                                <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                              ) : (
                                <Circle className="w-4 h-4 text-slate-500 group-hover:text-amber-400 shrink-0" />
                              )}
                              <span className={`text-xs font-medium truncate ${
                                task.completed ? 'line-through text-slate-400' : 'text-slate-200 font-semibold'
                              }`}>
                                {task.label}
                              </span>
                            </div>

                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                handleRemoveTask(activeService.id, task.id);
                              }}
                              className="p-1 text-slate-500 hover:text-rose-400 hover:bg-rose-950/50 rounded transition-colors opacity-0 group-hover:opacity-100 shrink-0 cursor-pointer"
                              title="Remover tarefa"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        ))
                      ) : (
                        <div className="p-4 rounded-lg border border-dashed border-slate-800 text-center space-y-2 bg-slate-900/30">
                          <p className="text-xs text-slate-400 italic">
                            Nenhuma tarefa definida para este serviço ainda.
                          </p>
                          <button
                            type="button"
                            onClick={() => handleGenerateDefaultTasks(activeService)}
                            className="inline-flex items-center gap-1.5 px-3 py-1 bg-amber-500/20 hover:bg-amber-500/30 text-amber-300 border border-amber-500/40 rounded-lg text-xs font-bold transition-all cursor-pointer"
                          >
                            <Sparkles className="w-3.5 h-3.5" />
                            <span>Gerar Passos Sugeridos</span>
                          </button>
                        </div>
                      )}
                    </div>
                  )}

                  {/* Botão para Abrir Roteiro Completo */}
                  {realOS && (
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        if (onOpenTasksOverlay) {
                          onOpenTasksOverlay(realOS);
                        } else if (onOpenRealOS) {
                          onOpenRealOS(realOS.id);
                        }
                      }}
                      className="w-full py-1.5 px-2 bg-slate-900 hover:bg-slate-850 border border-slate-800 hover:border-amber-500/40 text-amber-400 hover:text-amber-300 rounded-lg text-[11px] font-mono font-bold uppercase tracking-wider flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                    >
                      <Layers className="w-3.5 h-3.5" />
                      <span>Abrir Janela Completa de Roteiro da OS</span>
                    </button>
                  )}
                </div>
              ) : (
                /* Estado Vazio: Nenhum Serviço Orçado */
                <div className="p-5 rounded-lg border border-dashed border-slate-800 text-center space-y-3 bg-slate-900/30">
                  <Wrench className="w-8 h-8 text-slate-600 mx-auto" />
                  <div>
                    <p className="text-xs font-bold text-slate-300">Nenhum serviço orçado nesta OS</p>
                    <p className="text-[11px] text-slate-500">Adicione itens e serviços no Check-in/Orçamento para criar o roteiro de execução.</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      if (onOpenRealOS) onOpenRealOS(vehicle.id);
                    }}
                    className="px-3 py-1.5 bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-black uppercase rounded-lg transition-transform active:scale-95 cursor-pointer inline-flex items-center gap-1.5"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Adicionar Serviços na OS</span>
                  </button>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Footer Action Buttons */}
        <div className="space-y-2 mt-4">
          {(currentStage === 'wf_finalizado' || currentStage === 'podio') && !vehicle.entregueAoCliente && onDeliverVehicle && (
            <button
              type="button"
              onClick={() => {
                onDeliverVehicle(vehicle);
                onClose();
              }}
              className="w-full py-3 bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black text-xs uppercase tracking-wider rounded-xl shadow-lg transition-all active:scale-95 flex items-center justify-center gap-2 border border-emerald-300 cursor-pointer"
            >
              <ShieldCheck className="w-4 h-4" />
              <span>🚗 ENTREGUE • SAIR DA PISTA</span>
            </button>
          )}
          <button
            onClick={handleSave}
            className="w-full py-3 bg-gradient-to-r from-orange-600 to-amber-500 hover:from-orange-500 hover:to-amber-400 text-slate-950 font-black text-xs uppercase tracking-wider rounded-xl shadow-lg transition-all active:scale-95 flex items-center justify-center gap-2 cursor-pointer"
          >
            <ArrowRight className="w-4 h-4" />
            <span>SALVAR & ATUALIZAR STATUS</span>
          </button>
        </div>
      </div>
    </div>
  );
};

