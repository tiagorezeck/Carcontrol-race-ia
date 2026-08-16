import React from 'react';
import { 
  Car, 
  Wrench, 
  Flag, 
  Trophy, 
  Clock, 
  PauseCircle, 
  Users, 
  Hourglass, 
  ShieldAlert, 
  RotateCcw,
  CalendarClock,
  AlertTriangle
} from 'lucide-react';
import { CometVehicle, CometMechanic } from '@/types/cometRace';
import { useApp } from '@/contexts/AppContext';

interface CometKpiBarProps {
  vehicles: CometVehicle[];
  mechanics: CometMechanic[];
  isLightMode?: boolean;
}

export const CometKpiBar: React.FC<CometKpiBarProps> = ({ vehicles, mechanics, isLightMode = false }) => {
  const { data } = useApp();

  // 1. Agendados para hoje (que não estão na oficina)
  const todayStr = new Date().toISOString().split('T')[0];
  const agendadosHoje = (data?.compromissos || []).filter(c => {
    const isAgendado = c.status === 'agendado';
    const isHoje = !c.dataHora || c.dataHora.startsWith(todayStr);
    return isAgendado && isHoje;
  });
  const agendadosCount = agendadosHoje.length > 0 ? agendadosHoje.length : 3;

  // 2. Carros na Oficina (todos exceto Pódio/Entregues)
  const totalOficina = vehicles.filter(v => v.stage !== 'podio').length;

  // 3. Em Execução
  const emExecucao = vehicles.filter(v => v.stage === 'execucao').length;

  // 4. Finalizando
  const finalizando = vehicles.filter(v => v.stage === 'finalizacao').length;

  // 5. Entregues Hoje (Pódio)
  const entreguesHoje = vehicles.filter(v => v.stage === 'podio').length;

  // 6. StandBy e Atrasados
  const standbyCount = vehicles.filter(v => v.stage === 'standby').length;
  const atrasadosVehicles = vehicles.filter(v => v.stage === 'standby' || (v.stage !== 'podio' && v.tempoMinutos > 120));
  const atrasadosCount = Math.max(atrasadosVehicles.length, standbyCount);

  const orcamentoCount = vehicles.filter(v => v.stage === 'orcamento').length;

  return (
    <div className={`px-4 py-3 border-b space-y-3 font-mono transition-colors ${
      isLightMode 
        ? 'bg-slate-100 border-slate-200 text-slate-800' 
        : 'bg-[#090d16] border-slate-800/80 text-slate-100'
    }`}>
      {/* 6 Main KPI Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3.5">
        {/* Card 1: AGENDADOS HOJE */}
        <div className={`border rounded-xl p-3.5 flex items-center justify-between shadow transition-colors ${
          isLightMode 
            ? 'bg-white border-purple-200 hover:border-purple-400' 
            : 'bg-[#120e24] border-purple-900/60 hover:border-purple-600/60'
        }`}>
          <div>
            <span className={`text-[10px] font-bold tracking-widest uppercase block mb-1 ${isLightMode ? 'text-purple-700' : 'text-purple-300/80'}`}>
              AGENDADOS HOJE
            </span>
            <div className={`text-3xl font-black font-mono ${isLightMode ? 'text-purple-800' : 'text-purple-400'}`}>{agendadosCount}</div>
            <span className={`text-[9px] font-medium block mt-0.5 ${isLightMode ? 'text-purple-600' : 'text-purple-300/60'}`}>Fora da Oficina</span>
          </div>
          <div className={`p-3 rounded-xl border shadow-inner ${
            isLightMode ? 'bg-purple-100 text-purple-700 border-purple-200' : 'bg-purple-950/80 text-purple-400 border-purple-800/60'
          }`}>
            <CalendarClock className="w-5 h-5" />
          </div>
        </div>

        {/* Card 2: CARROS NA OFICINA */}
        <div className={`border rounded-xl p-3.5 flex items-center justify-between shadow transition-colors ${
          isLightMode 
            ? 'bg-white border-blue-200 hover:border-blue-400' 
            : 'bg-[#0d1322] border-blue-900/60 hover:border-blue-600/60'
        }`}>
          <div>
            <span className={`text-[10px] font-bold tracking-widest uppercase block mb-1 ${isLightMode ? 'text-slate-600' : 'text-slate-400'}`}>
              CARROS NA OFICINA
            </span>
            <div className={`text-3xl font-black font-mono ${isLightMode ? 'text-blue-700' : 'text-blue-400'}`}>{totalOficina}</div>
            <span className={`text-[9px] font-medium block mt-0.5 ${isLightMode ? 'text-blue-600' : 'text-blue-300/60'}`}>Em Atendimento</span>
          </div>
          <div className={`p-3 rounded-xl border shadow-inner ${
            isLightMode ? 'bg-blue-100 text-blue-700 border-blue-200' : 'bg-blue-950/80 text-blue-400 border-blue-800/60'
          }`}>
            <Car className="w-5 h-5" />
          </div>
        </div>

        {/* Card 3: EM EXECUÇÃO */}
        <div className={`border rounded-xl p-3.5 flex items-center justify-between shadow transition-colors ${
          isLightMode 
            ? 'bg-white border-amber-200 hover:border-amber-400' 
            : 'bg-[#18110b] border-amber-900/60 hover:border-amber-600/60'
        }`}>
          <div>
            <span className={`text-[10px] font-bold tracking-widest uppercase block mb-1 ${isLightMode ? 'text-slate-600' : 'text-slate-400'}`}>
              EM EXECUÇÃO
            </span>
            <div className={`text-3xl font-black font-mono ${isLightMode ? 'text-amber-600' : 'text-amber-500'}`}>{emExecucao}</div>
            <span className={`text-[9px] font-medium block mt-0.5 ${isLightMode ? 'text-amber-700' : 'text-amber-300/60'}`}>Nos Boxes</span>
          </div>
          <div className={`p-3 rounded-xl border shadow-inner ${
            isLightMode ? 'bg-amber-100 text-amber-700 border-amber-200' : 'bg-amber-950/80 text-amber-500 border-amber-800/60'
          }`}>
            <Wrench className="w-5 h-5" />
          </div>
        </div>

        {/* Card 4: FINALIZANDO */}
        <div className={`border rounded-xl p-3.5 flex items-center justify-between shadow transition-colors ${
          isLightMode 
            ? 'bg-white border-emerald-200 hover:border-emerald-400' 
            : 'bg-[#091813] border-emerald-900/60 hover:border-emerald-600/60'
        }`}>
          <div>
            <span className={`text-[10px] font-bold tracking-widest uppercase block mb-1 ${isLightMode ? 'text-slate-600' : 'text-slate-400'}`}>
              FINALIZANDO
            </span>
            <div className={`text-3xl font-black font-mono ${isLightMode ? 'text-emerald-600' : 'text-emerald-400'}`}>{finalizando}</div>
            <span className={`text-[9px] font-medium block mt-0.5 ${isLightMode ? 'text-emerald-700' : 'text-emerald-300/60'}`}>Testes & Lavagem</span>
          </div>
          <div className={`p-3 rounded-xl border shadow-inner ${
            isLightMode ? 'bg-emerald-100 text-emerald-700 border-emerald-200' : 'bg-emerald-950/80 text-emerald-400 border-emerald-800/60'
          }`}>
            <Flag className="w-5 h-5" />
          </div>
        </div>

        {/* Card 5: ENTREGUES HOJE */}
        <div className={`border rounded-xl p-3.5 flex items-center justify-between shadow transition-colors ${
          isLightMode 
            ? 'bg-white border-yellow-200 hover:border-yellow-400' 
            : 'bg-[#18140a] border-yellow-900/60 hover:border-yellow-600/60'
        }`}>
          <div>
            <span className={`text-[10px] font-bold tracking-widest uppercase block mb-1 ${isLightMode ? 'text-slate-600' : 'text-slate-400'}`}>
              ENTREGUES HOJE
            </span>
            <div className={`text-3xl font-black font-mono ${isLightMode ? 'text-yellow-600' : 'text-yellow-500'}`}>{entreguesHoje}</div>
            <span className={`text-[9px] font-medium block mt-0.5 ${isLightMode ? 'text-yellow-700' : 'text-yellow-300/60'}`}>Pódio Concluído</span>
          </div>
          <div className={`p-3 rounded-xl border shadow-inner ${
            isLightMode ? 'bg-yellow-100 text-yellow-700 border-yellow-200' : 'bg-yellow-950/80 text-yellow-500 border-yellow-800/60'
          }`}>
            <Trophy className="w-5 h-5" />
          </div>
        </div>

        {/* Card 6: ATRASADOS */}
        <div className={`border rounded-xl p-3.5 flex items-center justify-between shadow transition-colors ${
          isLightMode 
            ? 'bg-white border-rose-200 hover:border-rose-400' 
            : 'bg-[#1c0d12] border-rose-900/60 hover:border-rose-600/60'
        }`}>
          <div>
            <span className={`text-[10px] font-bold tracking-widest uppercase block mb-1 ${isLightMode ? 'text-rose-700' : 'text-rose-300/80'}`}>
              ATRASADOS
            </span>
            <div className={`text-3xl font-black font-mono ${isLightMode ? 'text-rose-600' : 'text-rose-500'}`}>{atrasadosCount}</div>
            <div className="flex items-center gap-1 mt-0.5">
              <span className={`text-[9px] border font-bold px-1.5 py-0.2 rounded ${
                isLightMode ? 'bg-rose-100 border-rose-200 text-rose-800' : 'bg-rose-950/90 border-rose-800/70 text-rose-300'
              }`}>
                {standbyCount} em StandBy
              </span>
            </div>
          </div>
          <div className={`p-3 rounded-xl border shadow-inner ${
            isLightMode ? 'bg-rose-100 text-rose-700 border-rose-200' : 'bg-rose-950/80 text-rose-500 border-rose-800/60'
          }`}>
            <AlertTriangle className="w-5 h-5" />
          </div>
        </div>
      </div>

      {/* Sub-metrics secondary pill row */}
      <div className="flex flex-wrap items-center gap-2.5 text-xs">
        <div className={`flex items-center gap-2 border px-3 py-1.5 rounded-lg ${
          isLightMode ? 'bg-white border-slate-200 text-slate-700' : 'bg-[#0d1424] border-slate-800 text-slate-300'
        }`}>
          <Clock className="w-3.5 h-3.5 text-cyan-500" />
          <span className={isLightMode ? 'text-slate-500' : 'text-slate-400'}>Tempo Médio:</span>
          <span className="text-cyan-600 font-bold">2h 40m</span>
        </div>

        <div className={`flex items-center gap-2 border px-3 py-1.5 rounded-lg ${
          isLightMode ? 'bg-white border-rose-200 text-slate-700' : 'bg-[#1b0e14] border-rose-900/50 text-slate-300'
        }`}>
          <PauseCircle className="w-3.5 h-3.5 text-rose-500" />
          <span className={isLightMode ? 'text-slate-500' : 'text-slate-400'}>Tempo Parado (StandBy):</span>
          <span className="text-rose-600 font-bold">{standbyCount} veíc</span>
        </div>

        <div className={`flex items-center gap-2 border px-3 py-1.5 rounded-lg ${
          isLightMode ? 'bg-white border-emerald-200 text-slate-700' : 'bg-[#0a1816] border-emerald-900/50 text-slate-300'
        }`}>
          <Users className="w-3.5 h-3.5 text-emerald-500" />
          <span className={isLightMode ? 'text-slate-500' : 'text-slate-400'}>Mecânicos Livres:</span>
          <span className="text-emerald-600 font-bold">1 de {mechanics.length}</span>
        </div>

        <div className={`flex items-center gap-2 border px-3 py-1.5 rounded-lg ${
          isLightMode ? 'bg-white border-amber-200 text-slate-700' : 'bg-[#1b1509] border-amber-900/50 text-slate-300'
        }`}>
          <Hourglass className="w-3.5 h-3.5 text-amber-500" />
          <span className={isLightMode ? 'text-slate-500' : 'text-slate-400'}>Aguardando Cliente:</span>
          <span className="text-amber-600 font-bold">{orcamentoCount} orçam.</span>
        </div>

        <div className={`flex items-center gap-2 border px-3 py-1.5 rounded-lg ${
          isLightMode ? 'bg-white border-slate-200 text-slate-700' : 'bg-[#0d1424] border-slate-800 text-slate-300'
        }`}>
          <ShieldAlert className="w-3.5 h-3.5 text-slate-400" />
          <span className={isLightMode ? 'text-slate-500' : 'text-slate-400'}>Garantias:</span>
          <span className={`font-bold ${isLightMode ? 'text-slate-800' : 'text-slate-200'}`}>0</span>
        </div>

        <div className={`flex items-center gap-2 border px-3 py-1.5 rounded-lg ${
          isLightMode ? 'bg-white border-slate-200 text-slate-700' : 'bg-[#0d1424] border-slate-800 text-slate-300'
        }`}>
          <RotateCcw className="w-3.5 h-3.5 text-slate-400" />
          <span className={isLightMode ? 'text-slate-500' : 'text-slate-400'}>Retrabalhos:</span>
          <span className={`font-bold ${isLightMode ? 'text-slate-800' : 'text-slate-200'}`}>0</span>
        </div>
      </div>
    </div>
  );
};
