import React from 'react';
import { Wrench, ShieldAlert, Trophy, Award, User, Clock, ArrowUpRight } from 'lucide-react';
import { CometBox, CometVehicle, CometMechanic } from '@/types/cometRace';

interface CometBoxesAndRankingProps {
  boxes: CometBox[];
  vehicles: CometVehicle[];
  mechanics: CometMechanic[];
  onSelectVehicle: (vehicle: CometVehicle) => void;
  isLightMode?: boolean;
}

export const CometBoxesAndRanking: React.FC<CometBoxesAndRankingProps> = ({
  boxes,
  vehicles,
  mechanics,
  onSelectVehicle,
  isLightMode = false,
}) => {
  const standbyVehicles = vehicles.filter(v => v.stage === 'standby');
  const ocupadosCount = boxes.filter(b => vehicles.some(v => v.boxSlot === b.id)).length;

  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 w-full items-start">
      {/* 1. COMPLEXO DOS BOXES */}
      <div className={`border rounded-2xl p-4 shadow-sm transition-colors ${
        isLightMode ? 'bg-white border-slate-200 text-slate-800' : 'bg-slate-950 border-slate-800/80 text-slate-100'
      }`}>
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-2">
            <Wrench className="w-4 h-4 text-amber-500" />
            <h3 className={`text-xs font-black tracking-wider uppercase ${isLightMode ? 'text-slate-900' : 'text-slate-100'}`}>
              Complexo dos Boxes
            </h3>
          </div>
          <span className={`text-[11px] font-mono px-2 py-0.5 rounded border ${
            isLightMode ? 'bg-slate-100 text-slate-700 border-slate-200' : 'bg-slate-900 text-slate-400 border-slate-800'
          }`}>
            {ocupadosCount} / {boxes.length} ocupados
          </span>
        </div>

        <div className="space-y-2.5">
          {boxes.map((box) => {
            const vehicle = vehicles.find(v => v.boxSlot === box.id && v.stage === 'execucao');

            return (
              <div 
                key={box.id}
                className={`p-3 rounded-xl border transition-all ${
                  vehicle 
                    ? isLightMode ? 'bg-amber-50/70 border-amber-300' : 'bg-slate-900/90 border-amber-500/40 hover:border-amber-400/80' 
                    : isLightMode ? 'bg-slate-50/80 border-slate-200' : 'bg-slate-900/40 border-slate-800/60'
                }`}
              >
                <div className="flex items-center justify-between mb-1.5">
                  <span className={`text-xs font-black ${isLightMode ? 'text-slate-900' : 'text-slate-100'}`}>
                    {box.nome}
                  </span>
                  <span className={`text-[10px] font-bold px-2 py-0.5 rounded uppercase tracking-wider ${
                    vehicle 
                      ? 'bg-amber-500/20 text-amber-700 border border-amber-500/30 font-extrabold' 
                      : isLightMode ? 'bg-slate-200 text-slate-600' : 'bg-slate-800 text-slate-400'
                  }`}>
                    {vehicle ? 'EM EXECUÇÃO' : 'LIVRE'}
                  </span>
                </div>

                <div className={`flex items-center gap-2 text-xs mb-2 ${isLightMode ? 'text-slate-600' : 'text-slate-400'}`}>
                  <User className={`w-3.5 h-3.5 ${isLightMode ? 'text-slate-500' : 'text-slate-500'}`} />
                  <span className={`font-semibold ${isLightMode ? 'text-slate-800' : 'text-slate-200'}`}>{box.mecanicoPadrao}</span>
                  <span className={`text-[10px] font-bold px-1.5 py-0.2 rounded border ${
                    isLightMode ? 'bg-amber-100 text-amber-800 border-amber-300' : 'text-amber-400 bg-amber-950/60 border-amber-800/50'
                  }`}>
                    {box.mecanicoNivel}
                  </span>
                </div>

                {vehicle ? (
                  <div 
                    onClick={() => onSelectVehicle(vehicle)}
                    className={`border rounded-lg p-2 cursor-pointer transition-colors group ${
                      isLightMode 
                        ? 'bg-white border-amber-200 hover:border-amber-400 shadow-sm' 
                        : 'bg-slate-950/80 border-slate-800 hover:border-amber-500/50'
                    }`}
                  >
                    <div className="flex items-center justify-between text-xs mb-1">
                      <span className="font-mono font-bold text-amber-600">
                        {vehicle.placa}
                      </span>
                      <span className={`text-[11px] truncate max-w-[140px] ${isLightMode ? 'text-slate-700 font-medium' : 'text-slate-300'}`}>
                        {vehicle.modelo}
                      </span>
                    </div>

                    {/* Progress Bar */}
                    <div className="flex items-center gap-2">
                      <div className={`flex-1 h-2 rounded-full overflow-hidden border ${
                        isLightMode ? 'bg-slate-100 border-slate-200' : 'bg-slate-900 border-slate-800'
                      }`}>
                        <div 
                          className="bg-gradient-to-r from-amber-500 to-orange-500 h-full transition-all duration-500"
                          style={{ width: `${vehicle.progress}%` }}
                        />
                      </div>
                      <span className="text-[10px] font-mono font-bold text-amber-600">
                        {vehicle.progress}%
                      </span>
                    </div>
                  </div>
                ) : (
                  <div className={`text-[11px] italic py-1 text-center rounded border border-dashed ${
                    isLightMode ? 'text-slate-400 bg-slate-100/60 border-slate-200' : 'text-slate-500 bg-slate-950/40 border-slate-800/80'
                  }`}>
                    Box vago - Aguardando próximo veículo
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* 2. ÁREA LATERAL (STAND BY) */}
      <div className={`border rounded-2xl p-4 shadow-sm transition-colors ${
        isLightMode ? 'bg-white border-slate-200 text-slate-800' : 'bg-slate-950 border-slate-800/80 text-slate-100'
      }`}>
        <div className="flex items-center justify-between mb-2">
          <div className="flex items-center gap-2">
            <ShieldAlert className="w-4 h-4 text-rose-500" />
            <h3 className={`text-xs font-black tracking-wider uppercase ${isLightMode ? 'text-slate-900' : 'text-slate-100'}`}>
              Área Lateral (Stand By)
            </h3>
          </div>
          <span className={`text-[11px] font-mono px-2 py-0.5 rounded border ${
            isLightMode ? 'bg-rose-100 text-rose-800 border-rose-200' : 'text-rose-400 bg-rose-950/60 border-rose-800/60'
          }`}>
            {standbyVehicles.length} parados
          </span>
        </div>

        {standbyVehicles.length > 0 ? (
          <div className="space-y-2">
            {standbyVehicles.map(v => (
              <div 
                key={v.id}
                onClick={() => onSelectVehicle(v)}
                className={`border rounded-xl p-2.5 cursor-pointer transition-colors ${
                  isLightMode 
                    ? 'bg-rose-50/60 border-rose-200 hover:border-rose-400 shadow-sm' 
                    : 'bg-slate-900/90 border-rose-500/30 hover:border-rose-500/80'
                }`}
              >
                <div className="flex items-center justify-between text-xs mb-1">
                  <span className="font-mono font-bold text-rose-600">{v.placa}</span>
                  <span className={`text-[11px] ${isLightMode ? 'text-slate-700 font-medium' : 'text-slate-300'}`}>{v.modelo}</span>
                </div>
                <div className="flex items-center gap-1.5 text-[11px] text-amber-600 font-semibold">
                  <Clock className="w-3 h-3 text-amber-500" />
                  <span>{v.statusTexto}</span>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className={`text-xs italic py-2 text-center ${isLightMode ? 'text-slate-400' : 'text-slate-500'}`}>
            Nenhum veículo parado no momento.
          </div>
        )}
      </div>

      {/* 3. RANKING DOS PILOTOS (MECÂNICOS) */}
      <div className={`border rounded-2xl p-4 shadow-sm transition-colors flex-1 flex flex-col justify-between ${
        isLightMode ? 'bg-white border-slate-200 text-slate-800' : 'bg-slate-950 border-slate-800/80 text-slate-100'
      }`}>
        <div>
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center gap-2">
              <Trophy className="w-4 h-4 text-yellow-500" />
              <h3 className={`text-xs font-black tracking-wider uppercase ${isLightMode ? 'text-slate-900' : 'text-slate-100'}`}>
                Ranking dos Pilotos (Mecânicos)
              </h3>
            </div>
            <span className={`text-[10px] font-bold px-2 py-0.5 rounded border uppercase ${
              isLightMode ? 'bg-amber-100 text-amber-800 border-amber-300' : 'text-amber-400 bg-amber-950/60 border-amber-800/60'
            }`}>
              Temporada Ativa
            </span>
          </div>

          <div className="space-y-2.5">
            {mechanics.map((m) => {
              const percentageXp = Math.round((m.xpAtual / m.xpProximoNivel) * 100);

              return (
                <div 
                  key={m.id}
                  className={`border rounded-xl p-3 transition-colors ${
                    isLightMode 
                      ? 'bg-slate-50 border-slate-200 hover:border-slate-300 shadow-sm' 
                      : 'bg-slate-900/80 border-slate-800 hover:border-slate-700'
                  }`}
                >
                  <div className="flex items-center justify-between mb-2">
                    <div className="flex items-center gap-2.5">
                      <span className="font-black text-sm text-amber-600 font-mono">
                        #{m.posicaoRanking}
                      </span>
                      <img 
                        src={m.avatarUrl} 
                        alt={m.nome} 
                        className="w-8 h-8 rounded-full object-cover border border-amber-500/50 shadow"
                      />
                      <div>
                        <div className={`text-xs font-black ${isLightMode ? 'text-slate-900' : 'text-white'}`}>{m.nome}</div>
                        <div className={`text-[10px] ${isLightMode ? 'text-slate-500' : 'text-slate-400'}`}>
                          {m.cargo} • Nível {m.nivel}
                        </div>
                      </div>
                    </div>

                    <div className="text-right">
                      <div className="text-xs font-black text-amber-600 font-mono">
                        {m.pontos} pts
                      </div>
                      <div className="text-[10px] text-emerald-600 font-mono font-bold flex items-center justify-end gap-0.5">
                        <ArrowUpRight className="w-2.5 h-2.5" />
                        +{m.pontosGanhosHoje} pts
                      </div>
                    </div>
                  </div>

                  {/* XP Bar */}
                  <div className="space-y-1 mb-2">
                    <div className={`flex justify-between text-[10px] font-mono ${isLightMode ? 'text-slate-600' : 'text-slate-400'}`}>
                      <span>Progresso XP ({m.xpAtual} / {m.xpProximoNivel})</span>
                      <span className="text-amber-600 font-bold">{percentageXp}%</span>
                    </div>
                    <div className={`h-1.5 rounded-full overflow-hidden border ${
                      isLightMode ? 'bg-slate-200 border-slate-300' : 'bg-slate-950 border-slate-800'
                    }`}>
                      <div 
                        className="bg-gradient-to-r from-amber-500 to-yellow-400 h-full"
                        style={{ width: `${percentageXp}%` }}
                      />
                    </div>
                  </div>

                  {/* Badges */}
                  <div className="flex items-center justify-between text-[10px]">
                    <span className={`font-bold px-2 py-0.5 rounded border uppercase ${
                      m.medalha === 'ouro' 
                        ? isLightMode ? 'bg-amber-100 text-amber-800 border-amber-300' : 'bg-amber-500/20 text-amber-300 border-amber-500/40' 
                        : m.medalha === 'prata'
                        ? isLightMode ? 'bg-slate-200 text-slate-800 border-slate-300' : 'bg-slate-300/20 text-slate-200 border-slate-300/40'
                        : isLightMode ? 'bg-orange-100 text-orange-800 border-orange-300' : 'bg-orange-700/20 text-orange-300 border-orange-600/40'
                    }`}>
                      {m.medalha === 'ouro' ? '🥇 Ouro' : m.medalha === 'prata' ? '🥈 Prata' : '🥉 Bronze'}
                    </span>
                    <span className={`flex items-center gap-1 font-medium ${isLightMode ? 'text-slate-600' : 'text-slate-400'}`}>
                      <Award className="w-3 h-3 text-amber-500" />
                      {m.badgeTexto}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};
