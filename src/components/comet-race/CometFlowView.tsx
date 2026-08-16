import React from 'react';
import { CometVehicle } from '@/types/cometRace';
import { List, Car, Clock, ShieldCheck, CheckCircle2 } from 'lucide-react';

interface CometFlowViewProps {
  vehicles: CometVehicle[];
  onSelectVehicle: (vehicle: CometVehicle) => void;
  isLightMode?: boolean;
}

export const CometFlowView: React.FC<CometFlowViewProps> = ({ 
  vehicles, 
  onSelectVehicle,
  isLightMode = false,
}) => {
  return (
    <div className={`border rounded-2xl p-5 shadow-xl space-y-4 transition-colors ${
      isLightMode 
        ? 'bg-white border-slate-200 text-slate-800' 
        : 'bg-slate-950 border-slate-800/80 text-slate-100'
    }`}>
      <div className={`flex items-center justify-between pb-3 border-b ${isLightMode ? 'border-slate-200' : 'border-slate-800'}`}>
        <div className="flex items-center gap-2">
          <List className="w-5 h-5 text-amber-500" />
          <div>
            <h3 className={`text-sm font-black uppercase tracking-wider ${isLightMode ? 'text-slate-900' : 'text-white'}`}>
              Lista de Veículos no Circuito
            </h3>
            <p className={`text-xs ${isLightMode ? 'text-slate-500' : 'text-slate-400'}`}>
              Mapeamento de telemetria e gargalos operacionais em tempo real
            </p>
          </div>
        </div>
        <span className={`text-xs font-mono border px-3 py-1 rounded-md font-bold ${
          isLightMode ? 'text-amber-700 bg-amber-50 border-amber-200' : 'text-amber-400 bg-amber-950/60 border-amber-800/60'
        }`}>
          {vehicles.length} Veículos no Circuito
        </span>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-left text-xs font-sans">
          <thead>
            <tr className={`border-b font-mono uppercase ${isLightMode ? 'border-slate-200 text-slate-500' : 'border-slate-800 text-slate-400'}`}>
              <th className="py-3 px-3">OS</th>
              <th className="py-3 px-3">Placa / Modelo</th>
              <th className="py-3 px-3">Cliente</th>
              <th className="py-3 px-3">Estágio Atual</th>
              <th className="py-3 px-3">Box / Mecânico</th>
              <th className="py-3 px-3">Progresso</th>
              <th className="py-3 px-3 text-right">Ação</th>
            </tr>
          </thead>
          <tbody className={`divide-y ${isLightMode ? 'divide-slate-200' : 'divide-slate-800/60'}`}>
            {vehicles.map(v => (
              <tr 
                key={v.id}
                className={`transition-colors cursor-pointer ${isLightMode ? 'hover:bg-slate-50' : 'hover:bg-slate-900/60'}`}
                onClick={() => onSelectVehicle(v)}
              >
                <td className="py-3 px-3 font-mono font-black text-amber-500">
                  OS-{v.osNumber}
                </td>
                <td className="py-3 px-3">
                  <div className={`font-bold font-mono ${isLightMode ? 'text-slate-900' : 'text-slate-100'}`}>{v.placa}</div>
                  <div className={`text-[11px] ${isLightMode ? 'text-slate-500' : 'text-slate-400'}`}>{v.modelo}</div>
                </td>
                <td className={`py-3 px-3 font-medium ${isLightMode ? 'text-slate-700' : 'text-slate-300'}`}>
                  {v.cliente}
                </td>
                <td className="py-3 px-3">
                  <span className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider border ${
                    isLightMode 
                      ? 'bg-cyan-50 border-cyan-200 text-cyan-800' 
                      : 'bg-slate-900 border-slate-700 text-cyan-400'
                  }`}>
                    {v.stage}
                  </span>
                </td>
                <td className={`py-3 px-3 ${isLightMode ? 'text-slate-700' : 'text-slate-300'}`}>
                  {v.mecanicoNome || 'Não Atribuído'}
                </td>
                <td className="py-3 px-3">
                  <div className="flex items-center gap-2 w-32">
                    <div className={`flex-1 h-2 rounded-full overflow-hidden border ${isLightMode ? 'bg-slate-100 border-slate-200' : 'bg-slate-900 border-slate-800'}`}>
                      <div 
                        className="bg-gradient-to-r from-amber-500 to-orange-500 h-full"
                        style={{ width: `${v.progress}%` }}
                      />
                    </div>
                    <span className="font-mono text-amber-500 font-bold">{v.progress}%</span>
                  </div>
                </td>
                <td className="py-3 px-3 text-right">
                  <button className={`border text-[11px] font-bold px-2.5 py-1 rounded-md transition-all ${
                    isLightMode
                      ? 'bg-white border-slate-300 hover:border-amber-500 text-slate-700 hover:text-amber-600'
                      : 'bg-slate-900 border-slate-700 hover:border-amber-500 text-slate-200 hover:text-amber-400'
                  }`}>
                    Inspecionar
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};
