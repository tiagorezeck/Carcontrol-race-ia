"use client";

import React, { useMemo, useState } from 'react';
import { useApp } from '@/contexts/AppContext';
import { 
  TrendingUp, 
  Package, 
  BarChart3, 
  ArrowUpRight, 
  Download,
  AlertTriangle,
  FileText,
  Target,
  Trophy,
  Users,
  CheckCircle2,
  Printer
} from 'lucide-react';
import { generateMissionsPDF } from '@/services/cometMissionsReportPDF';
import { DEFAULT_RACE_MISSIONS, SAMPLE_HISTORICO_METAS, calculateCometMissionsProgress } from '@/services/cometMissionsEngine';
import { CometMissionsReportModal } from '@/components/comet-race/CometMissionsReportModal';

const RelatoriosPage = () => {
  const { data } = useApp();
  const [periodo, setPeriodo] = useState('30');
  const [isMissionsReportModalOpen, setIsMissionsReportModalOpen] = useState(false);

  // Cálculo dinâmico de motivos de perda
  const motivosStats = useMemo(() => {
    const perdas = data.oportunidades.filter(o => o.status === 'perdido' && o.motivoPerda);
    const totalPerdas = perdas.length;
    
    const contagem: Record<string, number> = {};
    perdas.forEach(p => {
      if (p.motivoPerda) contagem[p.motivoPerda] = (contagem[p.motivoPerda] || 0) + 1;
    });

    return Object.entries(contagem)
      .map(([motivo, qtd]) => ({
        motivo,
        qtd,
        percentual: totalPerdas > 0 ? (qtd / totalPerdas) * 100 : 0
      }))
      .sort((a, b) => b.qtd - a.qtd);
  }, [data.oportunidades]);

  // Resumo de Metas do Race Control
  const missoesHoje = useMemo(() => {
    const base = data.missoesDiarias && data.missoesDiarias.length > 0 
      ? data.missoesDiarias 
      : DEFAULT_RACE_MISSIONS;
    return calculateCometMissionsProgress(base, data);
  }, [data]);

  const historicoMetas = data.historicoMetas || SAMPLE_HISTORICO_METAS;
  const concluidasHoje = missoesHoje.filter(m => m.concluida || m.progressoAtual >= m.progressoTotal).length;

  return (
    <div className="max-w-[1400px] mx-auto pb-20 space-y-8 animate-in fade-in duration-300">
      
      {/* Header Principal */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-black text-foreground tracking-tight">Relatórios & Inteligência</h1>
          <p className="text-muted-foreground font-medium text-sm">
            Métricas de desempenho financeiro, curvas ABC, telemetria e metas diárias
          </p>
        </div>

        <div className="flex items-center gap-3">
          <button
            onClick={() => setIsMissionsReportModalOpen(true)}
            className="px-4 py-2.5 rounded-2xl bg-rose-600 hover:bg-rose-500 text-white font-black uppercase text-xs tracking-wider shadow-lg shadow-rose-600/20 flex items-center gap-2 transition-all active:scale-95"
          >
            <Printer className="w-4 h-4" />
            <span>Exportar Relatório Metas (PDF)</span>
          </button>
        </div>
      </div>

      {/* Banner / Card Especial de Metas & Performance Gamificada */}
      <div className="bg-gradient-to-br from-slate-900 via-slate-950 to-indigo-950 text-white p-6 sm:p-8 rounded-[2.5rem] border border-slate-800 shadow-2xl relative overflow-hidden">
        <div className="absolute right-0 top-0 w-96 h-96 bg-rose-500/10 rounded-full blur-3xl pointer-events-none" />
        
        <div className="relative z-10 flex flex-col lg:flex-row items-start lg:items-center justify-between gap-6">
          <div className="space-y-2 max-w-2xl">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 text-xs font-black uppercase tracking-wider">
              <Target className="w-3.5 h-3.5" />
              Race Control • Telemetria de Produtividade
            </div>
            <h2 className="text-2xl font-black tracking-tight">
              Relatório Executivo de Metas Gerais e Individuais
            </h2>
            <p className="text-slate-300 text-xs sm:text-sm leading-relaxed">
              Acompanhe o atingimento de metas diárias de faturamento, prazos de entrega no pódio e pontuação individual de cada mecânico em todos os dias registrados.
            </p>
          </div>

          <div className="flex items-center gap-4 bg-slate-900/80 border border-slate-800 p-4 rounded-2xl shrink-0">
            <div className="text-center px-2">
              <div className="text-2xl font-black text-emerald-400 font-mono">
                {concluidasHoje} / {missoesHoje.length}
              </div>
              <div className="text-[10px] uppercase font-bold text-slate-400">Metas Hoje</div>
            </div>
            <div className="h-8 w-px bg-slate-800" />
            <div className="text-center px-2">
              <div className="text-2xl font-black text-amber-400 font-mono">
                {historicoMetas.length + 1}
              </div>
              <div className="text-[10px] uppercase font-bold text-slate-400">Dias Auditados</div>
            </div>
            <button
              onClick={() => generateMissionsPDF(historicoMetas, missoesHoje, data, { periodo: 'todos', colaboradorId: 'todos' })}
              className="ml-2 px-4 py-2.5 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl text-xs font-black uppercase tracking-wider transition-all flex items-center gap-1.5 shadow-md"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Baixar PDF</span>
            </button>
          </div>
        </div>
      </div>

      {/* Grid de Relatórios Operacionais e Perdas */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        
        {/* Curva ABC / Faturamento */}
        <div className="lg:col-span-8 space-y-6">
          <div className="bg-card border border-border rounded-[2.5rem] p-6 sm:p-8 shadow-sm space-y-6">
            <div className="flex items-center justify-between border-b border-border/50 pb-4">
              <div className="flex items-center gap-3">
                <div className="p-2.5 bg-primary/10 text-primary rounded-xl">
                  <TrendingUp className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-lg font-black text-foreground">Metas & Performance das OSs do Mês</h3>
                  <p className="text-xs text-muted-foreground">Volume de ordens de serviço finalizadas vs faturamento</p>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="p-4 rounded-2xl bg-secondary/50 border border-border">
                <div className="text-[10px] font-black uppercase text-muted-foreground">Total de OSs no Mês</div>
                <div className="text-2xl font-black text-foreground font-mono mt-1">
                  {data.ordensServico.length}
                </div>
              </div>
              <div className="p-4 rounded-2xl bg-emerald-500/10 border border-emerald-500/20">
                <div className="text-[10px] font-black uppercase text-emerald-600 dark:text-emerald-400">OSs Finalizadas (Pódio)</div>
                <div className="text-2xl font-black text-emerald-600 dark:text-emerald-400 font-mono mt-1">
                  {data.ordensServico.filter(o => o.statusId === 'wf_finalizado' || o.statusId === 'podio').length}
                </div>
              </div>
              <div className="p-4 rounded-2xl bg-amber-500/10 border border-amber-500/20">
                <div className="text-[10px] font-black uppercase text-amber-600 dark:text-amber-400">Em Execução / Boxes</div>
                <div className="text-2xl font-black text-amber-600 dark:text-amber-400 font-mono mt-1">
                  {data.ordensServico.filter(o => o.statusId === 'wf_execucao' || o.statusId === 'wf_testes').length}
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Inteligência de Perda Dinâmica */}
        <div className="lg:col-span-4 space-y-6">
          <div className="flex items-center justify-between">
            <h3 className="text-xl font-black text-foreground">Motivos de Perda</h3>
            <AlertTriangle className="w-5 h-5 text-muted-foreground" />
          </div>
          <div className="bg-card border border-border rounded-[2.5rem] p-6 sm:p-8 shadow-sm space-y-6">
            {motivosStats.length > 0 ? (
              <div className="space-y-4">
                {motivosStats.map((m, i) => (
                  <div key={i} className="space-y-2">
                    <div className="flex justify-between text-xs font-black uppercase tracking-widest">
                      <span>{m.motivo}</span>
                      <span className="text-muted-foreground">{m.qtd} ({m.percentual.toFixed(0)}%)</span>
                    </div>
                    <div className="h-2 bg-secondary rounded-full overflow-hidden">
                      <div 
                        className="h-full bg-rose-500 transition-all duration-500" 
                        style={{ width: `${m.percentual}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="py-10 text-center">
                <p className="text-sm text-muted-foreground font-bold">Nenhuma perda registrada no período.</p>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Modal de Relatório de Metas em PDF */}
      <CometMissionsReportModal
        isOpen={isMissionsReportModalOpen}
        onClose={() => setIsMissionsReportModalOpen(false)}
        historico={historicoMetas}
        missoesHoje={missoesHoje}
        appData={data}
      />

    </div>
  );
};

export default RelatoriosPage;
