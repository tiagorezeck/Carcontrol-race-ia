import React, { useState } from 'react';
import { X, Wrench, ArrowRight, User, CheckCircle2, AlertTriangle, ShieldCheck, Play, ExternalLink } from 'lucide-react';
import { CometVehicle, VehicleStage, CometMechanic, CometBox } from '@/types/cometRace';
import { toast } from 'sonner';

interface CometVehicleDetailsModalProps {
  vehicle: CometVehicle | null;
  onClose: () => void;
  mechanics: CometMechanic[];
  boxes: CometBox[];
  onUpdateVehicle: (updated: CometVehicle) => void;
  onPlaySound?: () => void;
  onOpenRealOS?: (osId: string) => void;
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
  onPlaySound,
  onOpenRealOS
}) => {
  const [currentStage, setCurrentStage] = useState<VehicleStage>(vehicle?.stage || 'entrada');
  const [currentProgress, setCurrentProgress] = useState<number>(vehicle?.progress || 0);
  const [selectedMechanicId, setSelectedMechanicId] = useState<string>(vehicle?.mecanicoId || '');
  const [selectedBox, setSelectedBox] = useState<'box-01' | 'box-02' | 'box-03' | undefined>(vehicle?.boxSlot);
  const [statusTexto, setStatusTexto] = useState<string>(vehicle?.statusTexto || '');

  const [checklist, setChecklist] = useState({
    inspecaoLataria: true,
    verificacaoOleo: false,
    scannerInjecao: true,
    testeRodagem: false,
    lavagem: false,
    fotosAnexadas: false,
  });

  if (!vehicle) return null;

  const toggleChecklistItem = (key: keyof typeof checklist) => {
    setChecklist(prev => ({ ...prev, [key]: !prev[key] }));
  };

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
    <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-sm flex justify-end">
      {/* Click outside backdrop */}
      <div className="flex-1" onClick={onClose} />

      {/* Lateral Drawer Content Panel */}
      <div className="bg-[#0b1329] border-l border-slate-800/90 w-full max-w-lg md:max-w-xl h-full overflow-y-auto p-6 shadow-2xl text-slate-100 space-y-4 flex flex-col justify-between animate-in slide-in-from-right duration-300">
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
                <span className="font-mono text-[10px] bg-slate-800/80 text-slate-400 px-1.5 py-0.5 rounded">
                  OS-{vehicle.osNumber}
                </span>
              </div>
              <p className="text-xs text-slate-400 font-medium">
                {vehicle.modelo}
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
          className="w-full py-2.5 px-3 bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-xs uppercase tracking-wider rounded-xl shadow-md flex items-center justify-center gap-2 border border-amber-300 transition-all active:scale-95"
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
              onClick={() => {
                setCurrentStage('wf_liberado');
                toast.success('🟢 FAROL VERDE! Veículo liberado para os Boxes.');
              }}
              className={`py-2 px-3 rounded-lg text-xs font-extrabold uppercase tracking-wider border flex items-center justify-center gap-1.5 transition-all ${
                currentStage === 'wf_liberado'
                  ? 'bg-emerald-500 text-slate-950 border-emerald-300 shadow-lg'
                  : 'bg-emerald-950/50 hover:bg-emerald-900/60 border-emerald-800/80 text-emerald-300'
              }`}
            >
              <span>LIBERAR (FAROL VERDE 🟢)</span>
            </button>
            <button
              onClick={() => {
                if (currentStage !== 'wf_liberado') {
                  toast.error('⛔ FAROL VERMELHO! O veículo precisa ser LIBERADO (Farol Verde) primeiro.');
                  return;
                }
                setCurrentStage('wf_execucao');
                toast.success('🏎️ Veículo enviado para os BOXES (Execução)!');
              }}
              className={`py-2 px-3 rounded-lg text-xs font-extrabold uppercase tracking-wider border flex items-center justify-center gap-1.5 transition-all ${
                currentStage === 'wf_execucao'
                  ? 'bg-orange-500 text-slate-950 border-orange-300 shadow-lg'
                  : 'bg-orange-950/50 hover:bg-orange-900/60 border-orange-800/80 text-orange-300'
              }`}
            >
              <span>IR PRO BOX (EXECUÇÃO 🏎️)</span>
            </button>
          </div>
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
              onChange={(e) => setSelectedBox((e.target.value as 'box-01' | 'box-02' | 'box-03') || undefined)}
              className="w-full bg-slate-900 border border-slate-800 focus:border-amber-500 text-slate-200 text-xs rounded-lg px-2.5 py-1.5 focus:outline-none"
            >
              <option value="">Nenhum Box</option>
              <option value="box-01">Box 01 - Performance</option>
              <option value="box-02">Box 02 - Suspensão</option>
              <option value="box-03">Box 03 - Diagnóstico</option>
            </select>
          </div>
        </div>

        {/* Quality Checklist */}
        <div className="bg-slate-950/40 border border-slate-800/60 rounded-xl p-3 space-y-2">
          <div className="flex items-center justify-between text-xs font-bold text-emerald-400">
            <div className="flex items-center gap-1.5">
              <CheckCircle2 className="w-3.5 h-3.5" />
              <span>CHECKLIST DE QUALIDADE</span>
            </div>
            <span className="text-[10px] bg-emerald-950 border border-emerald-800/80 px-1.5 py-0.5 rounded font-mono">+20 PTS</span>
          </div>

          <div className="grid grid-cols-1 gap-1.5 text-xs text-slate-300">
            <label 
              onClick={() => toggleChecklistItem('inspecaoLataria')}
              className="flex items-center justify-between p-2 rounded bg-slate-900/80 border border-slate-800 cursor-pointer hover:border-slate-700"
            >
              <span>Inspeção de Lataria e Pintura</span>
              <input type="checkbox" checked={checklist.inspecaoLataria} readOnly className="accent-orange-500 w-4 h-4 cursor-pointer" />
            </label>
            <label 
              onClick={() => toggleChecklistItem('verificacaoOleo')}
              className="flex items-center justify-between p-2 rounded bg-slate-900/80 border border-slate-800 cursor-pointer hover:border-slate-700"
            >
              <span>Verificação de Óleo e Nível de Fluidos</span>
              <input type="checkbox" checked={checklist.verificacaoOleo} readOnly className="accent-orange-500 w-4 h-4 cursor-pointer" />
            </label>
            <label 
              onClick={() => toggleChecklistItem('scannerInjecao')}
              className="flex items-center justify-between p-2 rounded bg-slate-900/80 border border-slate-800 cursor-pointer hover:border-slate-700"
            >
              <span>Passagem do Scanner de Injeção</span>
              <input type="checkbox" checked={checklist.scannerInjecao} readOnly className="accent-orange-500 w-4 h-4 cursor-pointer" />
            </label>
            <label 
              onClick={() => toggleChecklistItem('testeRodagem')}
              className="flex items-center justify-between p-2 rounded bg-slate-900/80 border border-slate-800 cursor-pointer hover:border-slate-700"
            >
              <span>Teste Dinâmico de Rodagem</span>
              <input type="checkbox" checked={checklist.testeRodagem} readOnly className="accent-orange-500 w-4 h-4 cursor-pointer" />
            </label>
            <label 
              onClick={() => toggleChecklistItem('lavagem')}
              className="flex items-center justify-between p-2 rounded bg-slate-900/80 border border-slate-800 cursor-pointer hover:border-slate-700"
            >
              <span>Lavagem e Higienização Final</span>
              <input type="checkbox" checked={checklist.lavagem} readOnly className="accent-orange-500 w-4 h-4 cursor-pointer" />
            </label>
            <label 
              onClick={() => toggleChecklistItem('fotosAnexadas')}
              className="flex items-center justify-between p-2 rounded bg-slate-900/80 border border-slate-800 cursor-pointer hover:border-slate-700"
            >
              <span>Fotos do Veículo Anexadas</span>
              <input type="checkbox" checked={checklist.fotosAnexadas} readOnly className="accent-orange-500 w-4 h-4 cursor-pointer" />
            </label>
          </div>
        </div>
      </div>

      {/* Action Button: Salvar & Ver Kanban */}
      <button
        onClick={handleSave}
        className="w-full py-3 bg-gradient-to-r from-orange-600 to-amber-500 hover:from-orange-500 hover:to-amber-400 text-slate-950 font-black text-xs uppercase tracking-wider rounded-xl shadow-lg transition-all active:scale-95 flex items-center justify-center gap-2 mt-4"
      >
        <ArrowRight className="w-4 h-4" />
        <span>SALVAR & ATUALIZAR STATUS</span>
      </button>
    </div>
  </div>
);
};
