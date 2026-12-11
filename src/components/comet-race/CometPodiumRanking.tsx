import React, { useState } from 'react';
import { Trophy, Clock, User, Wrench, CheckCircle2 } from 'lucide-react';
import { CometVehicle } from '../../types/cometRace';

interface CometPodiumRankingProps {
  vehicles: CometVehicle[];
  onSelectVehicle?: (vehicle: CometVehicle) => void;
  onDeliverVehicle?: (vehicle: CometVehicle) => void;
  isLightMode?: boolean;
}

export const CometPodiumRanking: React.FC<CometPodiumRankingProps> = ({
  vehicles,
  onSelectVehicle,
  onDeliverVehicle,
  isLightMode = false,
}) => {
  const [filterTier, setFilterTier] = useState<'all' | 'ouro' | 'prata' | 'bronze'>('all');

  const formatTempoTotal = (min: number) => {
    if (!min || min <= 0) return '25 min';
    const h = Math.floor(min / 60);
    const m = min % 60;
    if (h === 0) return `${m} min`;
    return `${h}h ${m}m`;
  };

  // Apenas veículos finalizados / entregues que terminaram a corrida vão para o Pódio
  const finishedVehicles = vehicles.filter(v => 
    v.stage === 'wf_finalizado' || 
    v.stage === 'podio' || 
    v.stage === 'st6' || 
    v.progress === 100
  );

  // Avaliação individual de cada veículo finalizado com base em tempo e qualidade
  const evaluatedVehicles = finishedVehicles.map((v) => {
    let tier: 'ouro' | 'prata' | 'bronze' = 'ouro';
    let label = 'OURO 🥇';
    let icon = '🥇';
    let criterio = 'Serviço concluído e entregue dentro do tempo previsto';
    
    if (v.hasRetrabalho || v.tempoMinutos > 120) {
      tier = 'bronze';
      label = 'BRONZE 🥉';
      icon = '🥉';
      criterio = 'Finalizado com atraso ou teve observações no tempo de box';
    } else if (v.tempoMinutos > 75) {
      tier = 'prata';
      label = 'PRATA 🥈';
      icon = '🥈';
      criterio = 'Entregue com ótimo padrão e tempo de execução';
    }

    return {
      vehicle: v,
      tier,
      label,
      icon,
      criterio,
    };
  });

  const ouroCount = evaluatedVehicles.filter(x => x.tier === 'ouro').length;
  const prataCount = evaluatedVehicles.filter(x => x.tier === 'prata').length;
  const bronzeCount = evaluatedVehicles.filter(x => x.tier === 'bronze').length;

  const filtered = evaluatedVehicles.filter(x => filterTier === 'all' || x.tier === filterTier);

  return (
    <div className={`border rounded-2xl p-4 shadow-xl transition-colors ${
      isLightMode ? 'bg-white border-slate-200 text-slate-800' : 'bg-[#091124] border-amber-500/30 text-slate-100'
    }`}>
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 pb-3 mb-4 border-b border-slate-200 dark:border-slate-800">
        <div className="flex items-center gap-2.5">
          <div className="p-2 rounded-xl bg-amber-500/10 border border-amber-500/30 text-amber-500">
            <Trophy className="w-5 h-5" />
          </div>
          <div>
            <h3 className={`text-base font-black tracking-wider uppercase flex items-center gap-2 ${
              isLightMode ? 'text-slate-900' : 'text-amber-400 font-mono'
            }`}>
              CARD DO PÓDIO • CLASSIFICAÇÃO DOS VEÍCULOS
            </h3>
            <p className={`text-xs ${isLightMode ? 'text-slate-500' : 'text-slate-400'}`}>
              Nota individual de cada carro no circuito baseada no tempo de execução, qualidade e retrabalho
            </p>
          </div>
        </div>

        {/* Filter Badges */}
        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={() => setFilterTier('all')}
            className={`px-3 py-1 rounded-lg text-xs font-bold transition-all border cursor-pointer ${
              filterTier === 'all'
                ? isLightMode ? 'bg-slate-900 text-white border-slate-900' : 'bg-amber-500 text-black border-amber-400'
                : isLightMode ? 'bg-slate-100 text-slate-700 border-slate-200' : 'bg-slate-900 text-slate-400 border-slate-800'
            }`}
          >
            Todos ({evaluatedVehicles.length})
          </button>
          <button
            onClick={() => setFilterTier('ouro')}
            className={`px-3 py-1 rounded-lg text-xs font-bold transition-all border cursor-pointer flex items-center gap-1 ${
              filterTier === 'ouro'
                ? 'bg-amber-500/20 text-amber-600 dark:text-amber-300 border-amber-500'
                : isLightMode ? 'bg-amber-50 text-amber-800 border-amber-200' : 'bg-amber-950/40 text-amber-400 border-amber-800/60'
            }`}
          >
            <span>🥇</span> Ouro ({ouroCount})
          </button>
          <button
            onClick={() => setFilterTier('prata')}
            className={`px-3 py-1 rounded-lg text-xs font-bold transition-all border cursor-pointer flex items-center gap-1 ${
              filterTier === 'prata'
                ? 'bg-slate-400/20 text-slate-800 dark:text-slate-200 border-slate-400'
                : isLightMode ? 'bg-slate-100 text-slate-700 border-slate-300' : 'bg-slate-900 text-slate-300 border-slate-800'
            }`}
          >
            <span>🥈</span> Prata ({prataCount})
          </button>
          <button
            onClick={() => setFilterTier('bronze')}
            className={`px-3 py-1 rounded-lg text-xs font-bold transition-all border cursor-pointer flex items-center gap-1 ${
              filterTier === 'bronze'
                ? 'bg-amber-800/20 text-amber-700 dark:text-amber-400 border-amber-700'
                : isLightMode ? 'bg-orange-50 text-orange-800 border-orange-200' : 'bg-amber-950/40 text-amber-500 border-amber-900/60'
            }`}
          >
            <span>🥉</span> Bronze ({bronzeCount})
          </button>
        </div>
      </div>

      {/* Grid of Individual Car Podium Cards */}
      {filtered.length === 0 ? (
        <div className={`p-8 text-center rounded-xl border border-dashed my-2 ${
          isLightMode ? 'bg-slate-50 border-slate-300 text-slate-600' : 'bg-slate-900/50 border-slate-800 text-slate-400'
        }`}>
          <Trophy className="w-8 h-8 mx-auto mb-2 text-amber-500 opacity-60 animate-pulse" />
          <p className="text-xs font-bold text-foreground">
            Pódio da Vitória: Aguardando Veículos Finalizados
          </p>
          <p className="text-[11px] text-muted-foreground mt-1 max-w-md mx-auto">
            Apenas os veículos com Ordem de Serviço concluída e entregue ao cliente entram no Pódio do Race Control.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 2xl:grid-cols-6 gap-3">
          {filtered.map(({ vehicle: v, tier, label, icon, criterio }) => {
          let badgeBg = '';
          let cardBorder = '';

          if (tier === 'ouro') {
            badgeBg = isLightMode 
              ? 'bg-amber-100 text-amber-800 border-amber-300' 
              : 'bg-amber-500/20 text-amber-300 border-amber-500/50';
            cardBorder = isLightMode
              ? 'bg-amber-50/40 border-amber-300 hover:border-amber-400'
              : 'bg-slate-900/90 border-amber-500/40 hover:border-amber-400';
          } else if (tier === 'prata') {
            badgeBg = isLightMode 
              ? 'bg-slate-200 text-slate-800 border-slate-300' 
              : 'bg-slate-400/20 text-slate-200 border-slate-400/50';
            cardBorder = isLightMode
              ? 'bg-slate-50/60 border-slate-300 hover:border-slate-400'
              : 'bg-slate-900/90 border-slate-700 hover:border-slate-500';
          } else {
            badgeBg = isLightMode 
              ? 'bg-orange-100 text-orange-900 border-orange-300' 
              : 'bg-amber-900/40 text-amber-400 border-amber-700/60';
            cardBorder = isLightMode
              ? 'bg-orange-50/40 border-orange-300 hover:border-orange-400'
              : 'bg-slate-900/90 border-amber-900/60 hover:border-amber-700';
          }

          return (
            <div
              key={v.id}
              onClick={() => onSelectVehicle?.(v)}
              className={`border rounded-xl p-3 flex flex-col justify-between transition-all cursor-pointer shadow-sm hover:shadow-md ${cardBorder}`}
            >
              <div>
                {/* Header Badge */}
                <div className="flex items-center justify-between pb-1.5 mb-2 border-b border-slate-200 dark:border-slate-800">
                  <span className={`text-[11px] font-black px-2 py-0.5 rounded border flex items-center gap-1 ${badgeBg}`}>
                    <span>{icon}</span>
                    <span>{label}</span>
                  </span>
                  <span className={`text-[10px] font-mono font-bold px-1.5 py-0.5 rounded border ${
                    isLightMode ? 'bg-slate-100 text-slate-600 border-slate-200' : 'bg-slate-950 text-slate-400 border-slate-800'
                  }`}>
                    OS-{v.osNumber}
                  </span>
                </div>

                {/* Car Model & Placa */}
                <div className="flex items-start justify-between gap-1 mb-2">
                  <div className="flex-1 min-w-0">
                    <div className={`text-xs font-black truncate ${isLightMode ? 'text-slate-900' : 'text-slate-100'}`}>
                      {v.modelo}
                    </div>
                    <div className={`text-[10px] font-mono font-bold px-1.5 py-0.2 rounded border inline-block mt-0.5 ${
                      isLightMode 
                        ? 'bg-amber-100 text-amber-900 border-amber-300' 
                        : 'bg-amber-950/80 text-amber-400 border-amber-500/40'
                    }`}>
                      {v.placa}
                    </div>
                  </div>
                  <span className="w-2 h-2 rounded-full mt-1 shrink-0 shadow-sm" style={{ backgroundColor: v.corCarro }} />
                </div>

                {/* Details list: Piloto, Mecânico, Tempo */}
                <div className={`space-y-1 text-[11px] mb-2 font-sans ${isLightMode ? 'text-slate-600' : 'text-slate-300'}`}>
                  <div className="flex items-center justify-between">
                    <span className={`text-[10px] flex items-center gap-1 ${isLightMode ? 'text-slate-500' : 'text-slate-400'}`}>
                      <User className="w-3 h-3 text-cyan-500" /> Piloto:
                    </span>
                    <span className="font-semibold truncate max-w-[100px] text-right">{v.cliente}</span>
                  </div>

                  <div className="flex items-center justify-between">
                    <span className={`text-[10px] flex items-center gap-1 ${isLightMode ? 'text-slate-500' : 'text-slate-400'}`}>
                      <Wrench className="w-3 h-3 text-amber-500" /> Mecânico:
                    </span>
                    <span className="font-semibold truncate max-w-[100px] text-right">
                      {v.mecanicoNome || 'Carlos M.'}
                    </span>
                  </div>

                  <div className="flex items-center justify-between">
                    <span className={`text-[10px] flex items-center gap-1 ${isLightMode ? 'text-slate-500' : 'text-slate-400'}`}>
                      <Clock className="w-3 h-3 text-emerald-500" /> Tempo:
                    </span>
                    <span className={`font-mono font-bold px-1.5 py-0.2 rounded text-[10px] border ${
                      isLightMode 
                        ? 'bg-emerald-50 text-emerald-800 border-emerald-300' 
                        : 'bg-emerald-950/80 text-emerald-400 border-emerald-500/40'
                    }`}>
                      {formatTempoTotal(v.tempoMinutos)}
                    </span>
                  </div>
                </div>
              </div>

              {/* Criterion Note */}
              <div className={`text-[10px] italic p-1.5 rounded border leading-tight ${
                isLightMode 
                  ? 'bg-slate-100/80 text-slate-600 border-slate-200' 
                  : 'bg-slate-950/80 text-slate-400 border-slate-800/80'
              }`}>
                "{criterio}"
              </div>

              {/* Pós-Pódio: Entregue (Sair da Pista) */}
              {v.entregueAoCliente ? (
                <div className="mt-2 py-1.5 px-2 rounded-lg border border-emerald-500/40 bg-emerald-500/15 text-emerald-400 text-[10px] font-black uppercase tracking-wider flex items-center justify-center gap-1">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span>Entregue • Saiu da Pista</span>
                </div>
              ) : (
                onDeliverVehicle && (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onDeliverVehicle(v);
                    }}
                    className="mt-2 w-full py-1.5 px-2 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black text-[10px] uppercase tracking-wider flex items-center justify-center gap-1 shadow transition-all active:scale-95 cursor-pointer"
                    title="Marcar veículo como entregue para sair da pista"
                  >
                    <span>🚗 Entregue (Sair da Pista)</span>
                  </button>
                )
              )}
            </div>
          );
        })}
      </div>
      )}
    </div>
  );
};
