import React, { useState, useMemo } from 'react';
import { 
  Target, Radio, CheckCircle2, Clock, Sparkles, Settings, 
  FileText, Users, User, ChevronRight, Car, AlertCircle, RefreshCw, Search, X, Edit3
} from 'lucide-react';
import { CometMission, TelemetryEvent } from '@/types/cometRace';
import { MecanicaFlowData } from '@/types/mecanicaflow';
import { CometMissionsConfigModal } from './CometMissionsConfigModal';
import { CometMissionsReportModal } from './CometMissionsReportModal';
import { generateMissionsPDF } from '@/services/cometMissionsReportPDF';
import { SAMPLE_HISTORICO_METAS } from '@/services/cometMissionsEngine';

interface CometMissionsAndTelemetryProps {
  missions: CometMission[];
  telemetryEvents: TelemetryEvent[];
  isLightMode?: boolean;
  appData: MecanicaFlowData;
  onUpdateMissions: (updated: CometMission[]) => void;
}

export const CometMissionsAndTelemetry: React.FC<CometMissionsAndTelemetryProps> = ({
  missions,
  telemetryEvents,
  isLightMode = false,
  appData,
  onUpdateMissions
}) => {
  // Filtros: 'todas', 'geral', 'individual' ou ID de colaborador
  const [filterEscopo, setFilterEscopo] = useState<string>('todas');
  const [searchNome, setSearchNome] = useState<string>('');
  const [isConfigModalOpen, setIsConfigModalOpen] = useState(false);
  const [selectedMissionIdForEdit, setSelectedMissionIdForEdit] = useState<string | null>(null);
  const [isReportModalOpen, setIsReportModalOpen] = useState(false);

  // Lista de colaboradores/mecânicos
  const colaboradores = appData.usuarios?.filter(u => u.role === 'mecanico' || u.role === 'gerente' || u.nome) || [];

  const handleCardClick = (missionId: string) => {
    setSelectedMissionIdForEdit(missionId);
    setIsConfigModalOpen(true);
  };

  const handleOpenNewOrList = () => {
    setSelectedMissionIdForEdit(null);
    setIsConfigModalOpen(true);
  };

  // Filtrar missões de acordo com o filtro ativo e busca por nome
  const filteredMissions = useMemo(() => {
    let result = missions;

    if (filterEscopo === 'geral') {
      result = result.filter(m => m.escopo === 'geral');
    } else if (filterEscopo === 'individual') {
      result = result.filter(m => m.escopo === 'individual');
    } else if (filterEscopo !== 'todas') {
      result = result.filter(m => m.colaboradorId === filterEscopo || m.colaboradorNome?.toLowerCase() === filterEscopo.toLowerCase());
    }

    if (searchNome.trim()) {
      const term = searchNome.toLowerCase().trim();
      result = result.filter(m => 
        (m.colaboradorNome && m.colaboradorNome.toLowerCase().includes(term)) ||
        (m.titulo && m.titulo.toLowerCase().includes(term)) ||
        (m.veiculoPlaca && m.veiculoPlaca.toLowerCase().includes(term))
      );
    }

    return result;
  }, [missions, filterEscopo, searchNome]);

  const concluidasCount = missions.filter(m => m.concluida || m.progressoAtual >= m.progressoTotal).length;
  const historico = appData.historicoMetas || SAMPLE_HISTORICO_METAS;

  const totalIndividuais = missions.filter(m => m.escopo === 'individual').length;

  return (
    <>
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Panel 1: MISSÕES & METAS DIÁRIAS (GERAIS E INDIVIDUAIS) */}
        <div className={`border rounded-2xl p-4 sm:p-5 shadow-xl transition-colors flex flex-col justify-between ${
          isLightMode ? 'bg-white border-slate-200 text-slate-800' : 'bg-slate-950 border-slate-800/80 text-slate-100'
        }`}>
          <div>
            {/* Header com botões de Configurar e Gerar PDF */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4 pb-3 border-b border-border/50">
              <div className="flex items-center gap-3">
                <div className="p-2 rounded-xl bg-emerald-500/10 text-emerald-500 border border-emerald-500/20">
                  <Target className="w-5 h-5" />
                </div>
                <div>
                  <h3 className={`text-sm sm:text-base font-black tracking-wider uppercase ${isLightMode ? 'text-slate-900' : 'text-slate-100'}`}>
                    Missões & Metas do Dia
                  </h3>
                  <span className="text-xs text-muted-foreground">
                    Progresso em tempo real sincronizado com OSs e Vendas
                  </span>
                </div>
              </div>

              <div className="flex items-center gap-2 self-end sm:self-center">
                {/* Botão Gerar Relatório PDF */}
                <button
                  type="button"
                  onClick={() => setIsReportModalOpen(true)}
                  className="px-3 py-1.5 rounded-xl text-xs font-black uppercase tracking-wider bg-rose-500/10 hover:bg-rose-500/20 text-rose-500 border border-rose-500/30 flex items-center gap-1.5 transition-all shadow-sm"
                  title="Gerar Relatório Executivo em PDF (Geral + Individual de cada dia)"
                >
                  <FileText className="w-4 h-4" />
                  <span>PDF Metas</span>
                </button>

                {/* Botão Configurar Metas */}
                <button
                  type="button"
                  onClick={handleOpenNewOrList}
                  className="px-3 py-1.5 rounded-xl text-xs font-black bg-secondary hover:bg-primary/10 hover:text-primary text-muted-foreground border border-border transition-all flex items-center gap-1.5 shadow-sm"
                  title="Configurar Metas Gerais e Individuais"
                >
                  <Settings className="w-4 h-4" />
                  <span className="hidden sm:inline">Configurar</span>
                </button>

                <span className="text-xs sm:text-sm font-mono text-emerald-600 bg-emerald-500/10 border border-emerald-500/30 px-2.5 py-1 rounded-xl font-bold ml-1">
                  {concluidasCount} / {missions.length}
                </span>
              </div>
            </div>

            {/* Filtros de Escopo */}
            <div className="flex items-center gap-2 overflow-x-auto pb-2 mb-3 scrollbar-subtle">
              <button
                type="button"
                onClick={() => {
                  setFilterEscopo('todas');
                  setSearchNome('');
                }}
                className={`px-3 py-1.5 rounded-xl text-xs font-black uppercase tracking-wider shrink-0 transition-all ${
                  filterEscopo === 'todas'
                    ? 'bg-emerald-600 text-white shadow-sm'
                    : isLightMode ? 'bg-slate-100 text-slate-600 hover:bg-slate-200' : 'bg-slate-900 text-slate-400 hover:bg-slate-800'
                }`}
              >
                🏁 Todas ({missions.length})
              </button>

              <button
                type="button"
                onClick={() => setFilterEscopo('geral')}
                className={`px-3 py-1.5 rounded-xl text-xs font-black uppercase tracking-wider shrink-0 transition-all ${
                  filterEscopo === 'geral'
                    ? 'bg-emerald-600 text-white shadow-sm'
                    : isLightMode ? 'bg-slate-100 text-slate-600 hover:bg-slate-200' : 'bg-slate-900 text-slate-400 hover:bg-slate-800'
                }`}
              >
                🏢 Gerais ({missions.filter(m => m.escopo === 'geral').length})
              </button>

              <button
                type="button"
                onClick={() => setFilterEscopo('individual')}
                className={`px-3 py-1.5 rounded-xl text-xs font-black uppercase tracking-wider shrink-0 transition-all flex items-center gap-1.5 ${
                  filterEscopo === 'individual'
                    ? 'bg-indigo-600 text-white shadow-sm'
                    : isLightMode ? 'bg-slate-100 text-slate-600 hover:bg-slate-200' : 'bg-slate-900 text-slate-400 hover:bg-slate-800'
                }`}
              >
                <User className="w-3.5 h-3.5" />
                <span>Individuais ({totalIndividuais})</span>
              </button>

              {/* Seletor rápido de colaboradores com metas */}
              {colaboradores.map(c => {
                const countColab = missions.filter(m => m.colaboradorId === c.id || m.colaboradorNome?.toLowerCase() === c.nome.toLowerCase()).length;
                if (countColab === 0) return null;
                return (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => {
                      setFilterEscopo(c.id);
                      setSearchNome('');
                    }}
                    className={`px-3 py-1.5 rounded-xl text-xs font-bold shrink-0 transition-all ${
                      filterEscopo === c.id
                        ? 'bg-indigo-600 text-white shadow-sm'
                        : isLightMode ? 'bg-indigo-50 text-indigo-700 hover:bg-indigo-100' : 'bg-indigo-950/40 text-indigo-300 hover:bg-indigo-900/60'
                    }`}
                  >
                    👤 {c.nome.split(' ')[0]} ({countColab})
                  </button>
                );
              })}
            </div>

            {/* Filtro por Nome (Destacado quando em Individuais ou quando pesquisando) */}
            <div className="mb-3 transition-all">
              <div className={`relative flex items-center rounded-xl border transition-all ${
                filterEscopo === 'individual' 
                  ? 'bg-indigo-500/10 border-indigo-500/30 ring-1 ring-indigo-500/20' 
                  : isLightMode ? 'bg-slate-50 border-slate-200' : 'bg-slate-900/90 border-slate-800'
              }`}>
                <Search className={`w-4 h-4 ml-3 shrink-0 ${filterEscopo === 'individual' ? 'text-indigo-500' : 'text-muted-foreground'}`} />
                <input
                  type="text"
                  value={searchNome}
                  onChange={(e) => setSearchNome(e.target.value)}
                  placeholder="Filtrar por nome do colaborador ou placa..."
                  className="w-full px-3 py-2 text-xs sm:text-sm bg-transparent border-0 focus:outline-none focus:ring-0 text-foreground placeholder:text-muted-foreground font-medium"
                />
                {searchNome && (
                  <button
                    type="button"
                    onClick={() => setSearchNome('')}
                    className="p-1.5 mr-2 rounded-lg hover:bg-slate-200 dark:hover:bg-slate-800 text-muted-foreground hover:text-foreground transition-colors"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </div>

            {/* Lista de Cards de Missões */}
            <div className="space-y-3 max-h-[380px] overflow-y-auto pr-1 scrollbar-subtle">
              {filteredMissions.map((mission) => {
                const isConcluida = mission.concluida || mission.progressoAtual >= mission.progressoTotal;
                const percentage = Math.min(100, Math.round((mission.progressoAtual / (mission.progressoTotal || 1)) * 100));
                const isAuto = mission.modoApuracao !== 'manual' && mission.categoria !== 'personalizada';

                return (
                  <div 
                    key={mission.id}
                    onClick={() => handleCardClick(mission.id)}
                    className={`group p-3.5 sm:p-4 rounded-2xl border transition-all shadow-sm cursor-pointer hover:scale-[1.01] ${
                      isConcluida
                        ? isLightMode 
                          ? 'bg-emerald-50/90 border-emerald-300 hover:border-emerald-400 hover:shadow-emerald-500/10' 
                          : 'bg-emerald-950/20 border-emerald-500/40 hover:border-emerald-500/70 hover:shadow-emerald-950/40'
                        : isLightMode 
                          ? 'bg-slate-50 border-slate-200 hover:border-emerald-500/50 hover:bg-slate-100/80 hover:shadow-slate-300/40' 
                          : 'bg-slate-900/80 border-slate-800 hover:border-emerald-500/50 hover:bg-slate-900 hover:shadow-emerald-950/30'
                    }`}
                    title="Clique para abrir e editar esta meta no Gerenciador"
                  >
                    <div className="flex items-start justify-between gap-3 mb-1.5">
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 flex-wrap mb-1.5">
                          <span className={`px-2.5 py-0.5 rounded-lg text-[11px] sm:text-xs font-black uppercase tracking-wider border ${
                            mission.escopo === 'individual'
                              ? 'bg-indigo-500/10 text-indigo-500 border-indigo-500/30'
                              : 'bg-emerald-500/10 text-emerald-500 border-emerald-500/30'
                          }`}>
                            {mission.escopo === 'individual' ? `👤 ${mission.colaboradorNome || 'Colaborador'}` : '🏢 Geral'}
                          </span>

                          <span className={`px-2 py-0.5 rounded-lg text-[10px] font-bold uppercase tracking-wider border flex items-center gap-1 ${
                            isAuto
                              ? 'bg-cyan-500/10 text-cyan-600 dark:text-cyan-400 border-cyan-500/30'
                              : 'bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/30'
                          }`}>
                            {isAuto ? '⚡ Auto' : '🖐️ Manual'}
                          </span>

                          {mission.horarioLimite && (
                            <span className="px-2 py-0.5 rounded-lg text-[11px] sm:text-xs font-mono font-bold bg-amber-500/10 text-amber-500 border border-amber-500/30 flex items-center gap-1">
                              <Clock className="w-3 h-3" /> Até {mission.horarioLimite}
                            </span>
                          )}

                          {mission.veiculoPlaca && (
                            <span className="px-2 py-0.5 rounded-lg text-[11px] sm:text-xs font-mono font-bold bg-secondary text-foreground border border-border">
                              🚗 {mission.veiculoPlaca}
                            </span>
                          )}
                        </div>

                        <span className={`text-sm sm:text-base font-bold block leading-snug group-hover:text-emerald-500 transition-colors ${isLightMode ? 'text-slate-900' : 'text-slate-100'}`}>
                          {mission.titulo}
                        </span>
                        {mission.descricao && (
                          <p className="text-xs text-muted-foreground mt-1">
                            {mission.descricao}
                          </p>
                        )}
                      </div>

                      <div className="flex flex-col items-end gap-1.5 shrink-0">
                        {isConcluida ? (
                          <span className="flex items-center gap-1.5 text-xs font-extrabold text-emerald-600 bg-emerald-500/20 border border-emerald-500/40 px-2.5 py-1 rounded-xl uppercase tracking-wider shadow-sm">
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            CONCLUÍDO ✓
                          </span>
                        ) : (
                          <span className="text-xs font-mono font-bold text-amber-500 bg-amber-500/10 px-2.5 py-1 rounded-xl border border-amber-500/20">
                            {mission.progressoAtual} / {mission.progressoTotal} {mission.unidade || ''}
                          </span>
                        )}

                        <span className="text-[10px] text-muted-foreground group-hover:text-emerald-500 font-bold flex items-center gap-0.5 opacity-60 group-hover:opacity-100 transition-all">
                          <Edit3 className="w-3 h-3" /> Editar
                        </span>
                      </div>
                    </div>

                    <div className={`text-xs sm:text-sm my-2 font-mono flex items-center justify-between ${isLightMode ? 'text-slate-600' : 'text-slate-400'}`}>
                      <span className="text-amber-500 font-bold">
                        Recompensa: +{mission.recompensaXp} XP / +{mission.recompensaPts} Pts
                      </span>
                      <span className={`font-black ${isLightMode ? 'text-slate-800' : 'text-slate-200'}`}>{percentage}%</span>
                    </div>

                    {/* Barra de Progresso com animação */}
                    <div className={`h-2.5 rounded-full overflow-hidden border ${isLightMode ? 'bg-slate-200 border-slate-300' : 'bg-slate-950 border-slate-800'}`}>
                      <div 
                        className={`h-full transition-all duration-700 ${
                          isConcluida 
                            ? 'bg-emerald-500 shadow-[0_0_10px_rgba(16,185,129,0.5)]' 
                            : 'bg-gradient-to-r from-amber-500 to-orange-500'
                        }`}
                        style={{ width: `${percentage}%` }}
                      />
                    </div>
                  </div>
                );
              })}

              {filteredMissions.length === 0 && (
                <div className="py-10 text-center text-muted-foreground">
                  <Target className="w-10 h-10 mx-auto mb-2 opacity-30" />
                  <p className="font-bold text-sm">Nenhuma meta encontrada para este filtro.</p>
                  {searchNome && (
                    <button
                      type="button"
                      onClick={() => setSearchNome('')}
                      className="mt-2 text-xs text-indigo-500 underline font-semibold"
                    >
                      Limpar filtro de busca por nome
                    </button>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Panel 2: TELEMETRIA & FEED DE EVENTOS AO VIVO */}
        <div className={`border rounded-2xl p-4 sm:p-5 shadow-xl flex flex-col justify-between transition-colors ${
          isLightMode ? 'bg-white border-slate-200 text-slate-800' : 'bg-slate-950 border-slate-800/80 text-slate-100'
        }`}>
          <div>
            <div className="flex items-center justify-between mb-4 pb-3 border-b border-border/50">
              <div className="flex items-center gap-3">
                <div className="p-2 rounded-xl bg-cyan-500/10 text-cyan-500 border border-cyan-500/20">
                  <Radio className="w-5 h-5 animate-pulse" />
                </div>
                <div>
                  <h3 className={`text-sm sm:text-base font-black tracking-wider uppercase ${isLightMode ? 'text-slate-900' : 'text-slate-100'}`}>
                    Telemetria & Feed de Eventos
                  </h3>
                  <span className="text-xs text-muted-foreground">
                    Registro dinâmico de operações e eventos do circuito
                  </span>
                </div>
              </div>
              <span className="text-xs font-extrabold text-rose-500 bg-rose-500/10 border border-rose-500/30 px-2.5 py-1 rounded-xl uppercase tracking-wider flex items-center gap-1.5 shadow-sm">
                <span className="w-2 h-2 rounded-full bg-rose-500 animate-ping" />
                AO VIVO
              </span>
            </div>

            {/* Radio Pit Wall AI Narrator Banner */}
            <div className={`border rounded-2xl p-3.5 mb-3 shadow-inner flex items-start gap-3 ${
              isLightMode ? 'bg-amber-50 border-amber-200 text-amber-900' : 'bg-amber-950/40 border-amber-500/50 text-amber-300'
            }`}>
              <div className="p-2 bg-amber-500/20 rounded-xl text-amber-600 border border-amber-500/30 shrink-0">
                <Radio className="w-4 h-4 animate-pulse" />
              </div>
              <div>
                <div className="text-xs font-black tracking-widest text-amber-600 uppercase mb-0.5">
                  RÁDIO DA CENTRAL DE CORRIDA (IA NARRATORA)
                </div>
                <p className={`text-xs sm:text-sm font-semibold italic leading-relaxed ${isLightMode ? 'text-amber-800' : 'text-amber-200'}`}>
                  "Rádio Pit Wall: Todas as metas individuais e gerais do dia sincronizadas com o quadro de telemetria."
                </p>
              </div>
            </div>

            {/* Timeline Feed Stream */}
            <div className="space-y-3 max-h-[380px] overflow-y-auto pr-1 scrollbar-subtle">
              {telemetryEvents.map((event) => (
                <div 
                  key={event.id}
                  className={`border rounded-xl p-3 flex items-start gap-3 transition-colors shadow-sm ${
                    isLightMode
                      ? 'bg-slate-50 border-slate-200 hover:border-slate-300'
                      : 'bg-slate-900/80 border-slate-800/80 hover:border-slate-700'
                  }`}
                >
                  <div className={`text-xs sm:text-sm font-mono font-black text-amber-500 border px-2.5 py-1 rounded-lg shrink-0 ${
                    isLightMode ? 'bg-white border-slate-200' : 'bg-slate-950 border-slate-800'
                  }`}>
                    {event.hora}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className={`text-xs sm:text-sm font-bold mb-0.5 truncate ${isLightMode ? 'text-slate-900' : 'text-slate-100'}`}>
                      {event.titulo}
                    </div>
                    <p className={`text-xs sm:text-[13px] font-sans leading-relaxed ${isLightMode ? 'text-slate-600' : 'text-slate-300'}`}>
                      {event.descricao}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Modais de Configuração e Relatório */}
      <CometMissionsConfigModal
        isOpen={isConfigModalOpen}
        onClose={() => {
          setIsConfigModalOpen(false);
          setSelectedMissionIdForEdit(null);
        }}
        initialEditingMissionId={selectedMissionIdForEdit}
        missions={missions}
        onSaveMissions={onUpdateMissions}
        appData={appData}
        isLightMode={isLightMode}
      />

      <CometMissionsReportModal
        isOpen={isReportModalOpen}
        onClose={() => setIsReportModalOpen(false)}
        historico={historico}
        missoesHoje={missions}
        appData={appData}
        isLightMode={isLightMode}
      />
    </>
  );
};

