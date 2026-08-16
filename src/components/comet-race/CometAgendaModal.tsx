import React from 'react';
import { X, Calendar, User, Phone, Car, Clock, CheckCircle2, Ban, ExternalLink, ArrowRight, ShieldCheck } from 'lucide-react';
import { CometVehicle } from '@/types/cometRace';
import { useNavigate } from 'react-router-dom';
import { toast } from 'sonner';

interface CometAgendaModalProps {
  vehicle: CometVehicle | null;
  onClose: () => void;
  onCheckIn: (vehicle: CometVehicle) => void;
  onCancelScheduled: (vehicle: CometVehicle) => void;
}

export const CometAgendaModal: React.FC<CometAgendaModalProps> = ({
  vehicle,
  onClose,
  onCheckIn,
  onCancelScheduled
}) => {
  const navigate = useNavigate();

  if (!vehicle) return null;

  const handleOpenFullAgenda = () => {
    onClose();
    navigate('/agenda');
  };

  const handleStartCheckIn = () => {
    onCheckIn(vehicle);
    onClose();
  };

  const handleCancel = () => {
    onCancelScheduled(vehicle);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-sm flex items-center justify-center p-4">
      <div 
        className="bg-[#0b1329] border border-cyan-500/50 w-full max-w-lg rounded-2xl p-6 shadow-2xl text-slate-100 space-y-5 animate-in zoom-in-95 duration-200"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between pb-3 border-b border-slate-800">
          <div className="flex items-center gap-3">
            <div className="p-2.5 bg-cyan-500/20 border border-cyan-500/40 rounded-xl text-cyan-300">
              <Calendar className="w-6 h-6" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-base font-black text-white uppercase tracking-wide">
                  AGENDAMENTO CARCONTROL
                </h2>
                <span className="text-[10px] font-mono font-bold bg-cyan-500/20 text-cyan-300 border border-cyan-500/40 px-2 py-0.5 rounded-full">
                  ESTACIONAMENTO
                </span>
              </div>
              <p className="text-xs text-slate-400 font-medium">
                Detalhes do compromisso do veículo agendado
              </p>
            </div>
          </div>
          <button 
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Card Principal do Veículo & Cliente */}
        <div className="bg-slate-900/90 border border-slate-800 rounded-xl p-4 space-y-3">
          <div className="flex items-center justify-between border-b border-slate-800/80 pb-2.5">
            <div className="flex items-center gap-2.5">
              <div 
                className="w-3 h-10 rounded-md" 
                style={{ backgroundColor: vehicle.corCarro || '#38bdf8' }} 
              />
              <div>
                <span className="font-mono font-black text-xl text-amber-400 tracking-wider">
                  {vehicle.placa}
                </span>
                <p className="text-xs text-slate-200 font-bold">
                  {vehicle.modelo}
                </p>
              </div>
            </div>

            <div className="text-right font-mono">
              <span className="text-[10px] text-slate-400 block font-semibold">ORDEM DE SERVIÇO</span>
              <span className="text-xs text-slate-200 font-bold bg-slate-800 px-2 py-0.5 rounded">
                OS #{vehicle.osNumber}
              </span>
            </div>
          </div>

          {/* Grid de Informações */}
          <div className="grid grid-cols-2 gap-3 text-xs pt-1">
            <div className="bg-slate-950/60 p-2.5 rounded-lg border border-slate-800/80">
              <span className="text-[10px] text-slate-400 font-mono uppercase block mb-1 flex items-center gap-1">
                <Clock className="w-3 h-3 text-cyan-400" /> DATA E HORA AGENDADA
              </span>
              <span className="font-mono font-extrabold text-cyan-300 text-sm">
                📅 {vehicle.dataAgendamentoFormatada || vehicle.dataHora || vehicle.entrandoTimestamp}
              </span>
            </div>

            <div className="bg-slate-950/60 p-2.5 rounded-lg border border-slate-800/80">
              <span className="text-[10px] text-slate-400 font-mono uppercase block mb-1 flex items-center gap-1">
                <User className="w-3 h-3 text-amber-400" /> CLIENTE
              </span>
              <span className="font-bold text-slate-100 truncate block">
                {vehicle.cliente}
              </span>
            </div>
          </div>

          {/* Diagnóstico / Serviço Solicitado */}
          <div className="bg-slate-950/60 p-2.5 rounded-lg border border-slate-800/80 text-xs">
            <span className="text-[10px] text-slate-400 font-mono uppercase block mb-1">
              📝 SERVIÇO / DIAGNÓSTICO PREVISTO
            </span>
            <p className="text-slate-300 font-medium italic">
              "{vehicle.statusTexto || 'Revisão e manutenção programada no CarControl'}"
            </p>
          </div>
        </div>

        {/* Botões de Ação */}
        <div className="space-y-2.5 pt-1">
          <button
            onClick={handleStartCheckIn}
            className="w-full py-3 px-4 bg-gradient-to-r from-emerald-600 to-teal-500 hover:from-emerald-500 hover:to-teal-400 text-slate-950 font-black text-xs uppercase tracking-wider rounded-xl shadow-lg transition-all active:scale-95 flex items-center justify-center gap-2"
          >
            <CheckCircle2 className="w-4 h-4" />
            <span>🏁 ENTRAR NA OFICINA AGORA (REALIZAR CHECK-IN)</span>
          </button>

          <div className="grid grid-cols-2 gap-2.5">
            <button
              onClick={handleCancel}
              className="py-2.5 px-3 bg-rose-950/80 hover:bg-rose-900 border border-rose-600/80 text-rose-300 font-bold text-xs uppercase tracking-wider rounded-xl transition-all active:scale-95 flex items-center justify-center gap-1.5"
            >
              <Ban className="w-3.5 h-3.5 text-rose-400" />
              <span>DESMARCAR / CANCELAR</span>
            </button>

            <button
              onClick={handleOpenFullAgenda}
              className="py-2.5 px-3 bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 font-bold text-xs uppercase tracking-wider rounded-xl transition-all active:scale-95 flex items-center justify-center gap-1.5"
            >
              <ExternalLink className="w-3.5 h-3.5 text-cyan-400" />
              <span>VER AGENDA COMPLETA</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
