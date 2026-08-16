import React from 'react';
import { Timer, TrendingUp, ChevronRight } from 'lucide-react';
import { CometVehicle } from '@/types/cometRace';

interface CometLiveTimingProps {
  vehicles: CometVehicle[];
  onSelectVehicle: (vehicle: CometVehicle) => void;
  isLightMode?: boolean;
}

export const CometLiveTiming: React.FC<CometLiveTimingProps> = ({
  vehicles,
  onSelectVehicle,
  isLightMode = false,
}) => {
  // Performance Calculation & Sorting
  const calculatePerformance = (v: CometVehicle) => {
    let stageWeight = 0;
    if (v.stage === 'podio') stageWeight = 100;
    else if (v.stage === 'finalizacao') stageWeight = 80;
    else if (v.stage === 'execucao') stageWeight = 60;
    else if (v.stage === 'orcamento') stageWeight = 40;
    else if (v.stage === 'diagnostico') stageWeight = 25;
    else if (v.stage === 'entrada') stageWeight = 10;
    else if (v.stage === 'standby') stageWeight = 5;

    return v.progress + stageWeight;
  };

  const rankedVehicles = [...vehicles].sort((a, b) => calculatePerformance(b) - calculatePerformance(a));

  return (
    <div className={`border rounded-xl p-3 shadow-2xl flex flex-col font-mono text-[11px] select-none transition-colors ${
      isLightMode ? 'bg-white border-slate-200 text-slate-800' : 'bg-[#11131b] border-slate-800/90 text-slate-100'
    }`}>
      {/* F1 Style Header Bar */}
      <div className={`flex items-center justify-between pb-2 mb-2 border-b ${isLightMode ? 'border-slate-200' : 'border-slate-800'}`}>
        <div className="flex items-center gap-2">
          <div className="flex items-center gap-1.5 bg-red-600/20 text-red-500 border border-red-500/40 px-2 py-0.5 rounded text-[10px] font-black tracking-wider uppercase animate-pulse">
            <span className="w-1.5 h-1.5 rounded-full bg-red-500" />
            LIVE TIMING
          </div>
          <span className={`font-bold tracking-wider uppercase text-xs ${isLightMode ? 'text-slate-900' : 'text-slate-300'}`}>
            CLASSIFICAÇÃO DE PERFORMANCE
          </span>
        </div>
        <div className="flex items-center gap-3 text-[10px] text-slate-400">
          <span className="flex items-center gap-1">
            <TrendingUp className="w-3 h-3 text-emerald-500" />
            <strong className={isLightMode ? 'text-slate-800' : 'text-slate-200'}>{vehicles.length}</strong> NO CIRCUITO
          </span>
        </div>
      </div>

      {/* Live Timing Two-Column Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 lg:gap-6">
        {/* Column 1 */}
        <div className="overflow-x-auto pr-0 lg:pr-2">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className={`text-[10px] font-bold border-b uppercase tracking-wider ${
                isLightMode ? 'text-slate-500 border-slate-200' : 'text-slate-400 border-slate-800/90'
              }`}>
                <th className="py-1.5 px-2 text-center w-7">POS</th>
                <th className="py-1.5 px-2">PLACA / VEÍCULO</th>
                <th className="py-1.5 px-2">PROPRIETÁRIO</th>
                <th className="py-1.5 px-2">MECÂNICO</th>
                <th className="py-1.5 px-2 text-center">ETAPA</th>
                <th className="py-1.5 px-2 text-right">TEMPO / GAP</th>
                <th className="py-1.5 px-2 text-center">TYRE</th>
              </tr>
            </thead>
            <tbody className={`divide-y ${isLightMode ? 'divide-slate-200' : 'divide-slate-800/50'}`}>
              {rankedVehicles.slice(0, Math.ceil(rankedVehicles.length / 2)).map((v, idx) => {
                const pos = idx + 1;
                const isLeader = pos === 1;

                let compound = 'M';
                let compoundBg = isLightMode 
                  ? 'bg-amber-100 text-amber-800 border-amber-300' 
                  : 'bg-yellow-500/20 text-yellow-300 border-yellow-500/50';
                if (v.stage === 'podio' || v.stage === 'finalizacao') {
                  compound = 'S';
                  compoundBg = isLightMode 
                    ? 'bg-rose-100 text-rose-800 border-rose-300' 
                    : 'bg-red-500/20 text-red-400 border-red-500/50';
                } else if (v.stage === 'standby') {
                  compound = 'PIT';
                  compoundBg = isLightMode 
                    ? 'bg-rose-200 text-rose-900 border-rose-400 font-bold animate-pulse' 
                    : 'bg-rose-600/30 text-rose-300 border-rose-500/60 font-bold animate-pulse';
                } else if (v.stage === 'execucao') {
                  compound = 'H';
                  compoundBg = isLightMode 
                    ? 'bg-slate-200 text-slate-800 border-slate-300' 
                    : 'bg-slate-300/20 text-slate-200 border-slate-400/50';
                }

                return (
                  <tr
                    key={v.id}
                    onClick={() => onSelectVehicle(v)}
                    className={`transition-colors cursor-pointer group ${
                      isLightMode ? 'hover:bg-slate-100' : 'hover:bg-slate-800/60'
                    }`}
                  >
                    <td className="py-1.5 px-2 text-center font-black">
                      <span className={`inline-block w-5 text-center ${
                        pos === 1 ? 'text-amber-500 text-xs font-black' : pos === 2 ? (isLightMode ? 'text-slate-700' : 'text-slate-200') : pos === 3 ? 'text-orange-500' : (isLightMode ? 'text-slate-400' : 'text-slate-500')
                      }`}>
                        {pos}
                      </span>
                    </td>
                    <td className="py-1.5 px-2">
                      <div className="flex items-center gap-1.5">
                        <span className="w-1 h-4 rounded-full shrink-0" style={{ backgroundColor: v.corCarro }} />
                        <span className={`font-black transition-colors tracking-wide ${
                          isLightMode ? 'text-slate-900 group-hover:text-amber-600' : 'text-slate-100 group-hover:text-amber-400'
                        }`}>
                          {v.placa}
                        </span>
                        <span className={`text-[10px] truncate max-w-[90px] font-sans ${
                          isLightMode ? 'text-slate-500' : 'text-slate-400'
                        }`}>
                          {v.modelo}
                        </span>
                      </div>
                    </td>
                    <td className={`py-1.5 px-2 font-sans font-medium truncate max-w-[100px] ${
                      isLightMode ? 'text-slate-700' : 'text-slate-300'
                    }`}>
                      {v.cliente}
                    </td>
                    <td className={`py-1.5 px-2 font-sans truncate max-w-[90px] ${
                      isLightMode ? 'text-slate-600' : 'text-slate-400'
                    }`}>
                      {v.mecanicoNome || <span className={isLightMode ? 'text-slate-400 italic' : 'text-slate-600 italic'}>Livre</span>}
                    </td>
                    <td className="py-1.5 px-2 text-center font-sans">
                      <span className={`inline-block px-1.5 py-0.2 rounded text-[9px] font-bold uppercase tracking-wider ${
                        v.stage === 'podio' 
                          ? isLightMode ? 'bg-amber-100 text-amber-800 border border-amber-300' : 'bg-amber-500/20 text-amber-300 border border-amber-500/40' :
                        v.stage === 'finalizacao' 
                          ? isLightMode ? 'bg-emerald-100 text-emerald-800 border border-emerald-300' : 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40' :
                        v.stage === 'execucao' 
                          ? isLightMode ? 'bg-orange-100 text-orange-800 border border-orange-300' : 'bg-orange-500/20 text-orange-300 border border-orange-500/40' :
                        v.stage === 'standby' 
                          ? isLightMode ? 'bg-rose-100 text-rose-800 border border-rose-300' : 'bg-rose-500/20 text-rose-300 border border-rose-500/40' :
                        isLightMode ? 'bg-cyan-100 text-cyan-800 border border-cyan-300' : 'bg-cyan-500/20 text-cyan-300 border border-cyan-500/40'
                      }`}>
                        {v.stage === 'podio' && 'PÓDIO'}
                        {v.stage === 'finalizacao' && 'FINALIZADO'}
                        {v.stage === 'execucao' && 'EXECUÇÃO'}
                        {v.stage === 'standby' && 'STANDBY'}
                        {v.stage === 'orcamento' && 'ORÇAMENTO'}
                        {v.stage === 'diagnostico' && 'DIAGNÓSTICO'}
                        {v.stage === 'entrada' && 'CHECK-IN'}
                      </span>
                    </td>
                    <td className="py-1.5 px-2 text-right">
                      {isLeader ? (
                        <span className={`font-bold px-1.5 py-0.5 rounded text-[10px] border ${
                          isLightMode ? 'text-purple-800 bg-purple-100 border-purple-300' : 'text-purple-300 bg-purple-950/60 border-purple-800/80'
                        }`}>
                          LÍDER 100%
                        </span>
                      ) : (
                        <span className={isLightMode ? 'text-emerald-600 font-semibold' : 'text-emerald-400 font-semibold'}>
                          +{((100 - v.progress) * 0.4).toFixed(1)}s
                        </span>
                      )}
                    </td>
                    <td className="py-1.5 px-2 text-center">
                      <span className={`inline-flex items-center justify-center min-w-[20px] h-4 px-1 rounded-full border text-[9px] font-black ${compoundBg}`}>
                        {compound}
                      </span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {/* Column 2 */}
        <div className={`overflow-x-auto lg:border-l lg:pl-4 ${isLightMode ? 'lg:border-slate-200' : 'lg:border-slate-700/80'}`}>
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className={`text-[10px] font-bold border-b uppercase tracking-wider ${
                isLightMode ? 'text-slate-500 border-slate-200' : 'text-slate-400 border-slate-800/90'
              }`}>
                <th className="py-1.5 px-2 text-center w-7">POS</th>
                <th className="py-1.5 px-2">PLACA / VEÍCULO</th>
                <th className="py-1.5 px-2">PROPRIETÁRIO</th>
                <th className="py-1.5 px-2">MECÂNICO</th>
                <th className="py-1.5 px-2 text-center">ETAPA</th>
                <th className="py-1.5 px-2 text-right">TEMPO / GAP</th>
                <th className="py-1.5 px-2 text-center">TYRE</th>
              </tr>
            </thead>
            <tbody className={`divide-y ${isLightMode ? 'divide-slate-200' : 'divide-slate-800/50'}`}>
              {rankedVehicles.slice(Math.ceil(rankedVehicles.length / 2)).map((v, idx) => {
                const realPos = Math.ceil(rankedVehicles.length / 2) + idx + 1;

                let compound = 'M';
                let compoundBg = isLightMode 
                  ? 'bg-amber-100 text-amber-800 border-amber-300' 
                  : 'bg-yellow-500/20 text-yellow-300 border-yellow-500/50';
                if (v.stage === 'podio' || v.stage === 'finalizacao') {
                  compound = 'S';
                  compoundBg = isLightMode 
                    ? 'bg-rose-100 text-rose-800 border-rose-300' 
                    : 'bg-red-500/20 text-red-400 border-red-500/50';
                } else if (v.stage === 'standby') {
                  compound = 'PIT';
                  compoundBg = isLightMode 
                    ? 'bg-rose-200 text-rose-900 border-rose-400 font-bold animate-pulse' 
                    : 'bg-rose-600/30 text-rose-300 border-rose-500/60 font-bold animate-pulse';
                } else if (v.stage === 'execucao') {
                  compound = 'H';
                  compoundBg = isLightMode 
                    ? 'bg-slate-200 text-slate-800 border-slate-300' 
                    : 'bg-slate-300/20 text-slate-200 border-slate-400/50';
                }

                return (
                  <tr
                    key={v.id}
                    onClick={() => onSelectVehicle(v)}
                    className={`transition-colors cursor-pointer group ${
                      isLightMode ? 'hover:bg-slate-100' : 'hover:bg-slate-800/60'
                    }`}
                  >
                    <td className="py-1.5 px-2 text-center font-black">
                      <span className={`inline-block w-5 text-center ${isLightMode ? 'text-slate-500' : 'text-slate-400'}`}>
                        {realPos}
                      </span>
                    </td>
                    <td className="py-1.5 px-2">
                      <div className="flex items-center gap-1.5">
                        <span className="w-1 h-4 rounded-full shrink-0" style={{ backgroundColor: v.corCarro }} />
                        <span className={`font-black transition-colors tracking-wide ${
                          isLightMode ? 'text-slate-900 group-hover:text-amber-600' : 'text-slate-100 group-hover:text-amber-400'
                        }`}>
                          {v.placa}
                        </span>
                        <span className={`text-[10px] truncate max-w-[90px] font-sans ${
                          isLightMode ? 'text-slate-500' : 'text-slate-400'
                        }`}>
                          {v.modelo}
                        </span>
                      </div>
                    </td>
                    <td className={`py-1.5 px-2 font-sans font-medium truncate max-w-[100px] ${
                      isLightMode ? 'text-slate-700' : 'text-slate-300'
                    }`}>
                      {v.cliente}
                    </td>
                    <td className={`py-1.5 px-2 font-sans truncate max-w-[90px] ${
                      isLightMode ? 'text-slate-600' : 'text-slate-400'
                    }`}>
                      {v.mecanicoNome || <span className={isLightMode ? 'text-slate-400 italic' : 'text-slate-600 italic'}>Livre</span>}
                    </td>
                    <td className="py-1.5 px-2 text-center font-sans">
                      <span className={`inline-block px-1.5 py-0.2 rounded text-[9px] font-bold uppercase tracking-wider ${
                        v.stage === 'podio' 
                          ? isLightMode ? 'bg-amber-100 text-amber-800 border border-amber-300' : 'bg-amber-500/20 text-amber-300 border border-amber-500/40' :
                        v.stage === 'finalizacao' 
                          ? isLightMode ? 'bg-emerald-100 text-emerald-800 border border-emerald-300' : 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40' :
                        v.stage === 'execucao' 
                          ? isLightMode ? 'bg-orange-100 text-orange-800 border border-orange-300' : 'bg-orange-500/20 text-orange-300 border border-orange-500/40' :
                        v.stage === 'standby' 
                          ? isLightMode ? 'bg-rose-100 text-rose-800 border border-rose-300' : 'bg-rose-500/20 text-rose-300 border border-rose-500/40' :
                        isLightMode ? 'bg-cyan-100 text-cyan-800 border border-cyan-300' : 'bg-cyan-500/20 text-cyan-300 border border-cyan-500/40'
                      }`}>
                        {v.stage === 'podio' && 'PÓDIO'}
                        {v.stage === 'finalizacao' && 'FINALIZADO'}
                        {v.stage === 'execucao' && 'EXECUÇÃO'}
                        {v.stage === 'standby' && 'STANDBY'}
                        {v.stage === 'orcamento' && 'ORÇAMENTO'}
                        {v.stage === 'diagnostico' && 'DIAGNÓSTICO'}
                        {v.stage === 'entrada' && 'CHECK-IN'}
                      </span>
                    </td>
                    <td className="py-1.5 px-2 text-right">
                      <span className={isLightMode ? 'text-emerald-600 font-semibold' : 'text-emerald-400 font-semibold'}>
                        +{((100 - v.progress) * 0.4).toFixed(1)}s
                      </span>
                    </td>
                    <td className="py-1.5 px-2 text-center">
                      <span className={`inline-flex items-center justify-center min-w-[20px] h-4 px-1 rounded-full border text-[9px] font-black ${compoundBg}`}>
                        {compound}
                      </span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

