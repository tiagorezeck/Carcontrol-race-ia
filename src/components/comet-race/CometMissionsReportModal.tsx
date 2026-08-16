import React, { useState } from 'react';
import { 
  X, FileText, Download, Calendar, Filter, User, 
  CheckCircle2, AlertTriangle, TrendingUp, Sparkles, Printer 
} from 'lucide-react';
import { CometMission, HistoricoMetasDia } from '@/types/cometRace';
import { MecanicaFlowData, Usuario } from '@/types/mecanicaflow';
import { generateMissionsPDF } from '@/services/cometMissionsReportPDF';

interface CometMissionsReportModalProps {
  isOpen: boolean;
  onClose: () => void;
  historico: HistoricoMetasDia[];
  missoesHoje: CometMission[];
  appData: MecanicaFlowData;
  isLightMode?: boolean;
}

export const CometMissionsReportModal: React.FC<CometMissionsReportModalProps> = ({
  isOpen,
  onClose,
  historico,
  missoesHoje,
  appData,
  isLightMode = false
}) => {
  const [periodo, setPeriodo] = useState<'hoje' | '7dias' | '30dias' | 'todos'>('todos');
  const [colaboradorId, setColaboradorId] = useState<string>('todos');

  const colaboradores: Usuario[] = appData.usuarios?.filter(u => u.role === 'mecanico' || u.role === 'gerente' || u.nome) || [];

  if (!isOpen) return null;

  const handlePrint = () => {
    generateMissionsPDF(historico, missoesHoje, appData, { periodo, colaboradorId });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm animate-in fade-in duration-200">
      <div className={`w-full max-w-lg rounded-3xl border shadow-2xl overflow-hidden flex flex-col ${
        isLightMode ? 'bg-white border-slate-200 text-slate-900' : 'bg-slate-950 border-slate-800 text-slate-100'
      }`}>
        
        {/* Header */}
        <div className={`px-6 py-4 border-b flex items-center justify-between shrink-0 ${
          isLightMode ? 'bg-slate-50 border-slate-200' : 'bg-slate-900/60 border-slate-800'
        }`}>
          <div className="flex items-center gap-3">
            <div className="p-2.5 bg-rose-500/10 text-rose-500 rounded-xl border border-rose-500/20">
              <FileText className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-black uppercase tracking-wider">
                Exportar Relatório em PDF
              </h2>
              <p className="text-xs text-muted-foreground">
                Metas diárias, atingimento histórico e auditoria individual por colaborador
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-full hover:bg-slate-200 dark:hover:bg-slate-800 text-muted-foreground hover:text-foreground transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Form Filters */}
        <div className="p-6 space-y-4 text-xs">
          
          <div>
            <label className="text-[10px] font-black uppercase text-muted-foreground block mb-1.5">
              Período de Análise *
            </label>
            <div className="grid grid-cols-2 gap-2">
              {[
                { key: 'hoje', label: 'Hoje' },
                { key: '7dias', label: 'Últimos 7 Dias' },
                { key: '30dias', label: 'Últimos 30 Dias' },
                { key: 'todos', label: 'Histórico Completo' }
              ].map(p => (
                <button
                  key={p.key}
                  type="button"
                  onClick={() => setPeriodo(p.key as typeof periodo)}
                  className={`p-2.5 rounded-xl border text-center font-bold transition-all ${
                    periodo === p.key
                      ? 'bg-rose-500/15 border-rose-500 text-rose-600 dark:text-rose-400 shadow-sm'
                      : 'bg-secondary/40 border-border text-muted-foreground hover:text-foreground'
                  }`}
                >
                  {p.label}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="text-[10px] font-black uppercase text-muted-foreground block mb-1.5">
              Filtro de Colaborador no Relatório
            </label>
            <select
              value={colaboradorId}
              onChange={e => setColaboradorId(e.target.value)}
              className="w-full p-2.5 bg-secondary border border-border rounded-xl font-bold text-foreground"
            >
              <option value="todos">Todos os Colaboradores (Relatório Geral + Fichas Individuais)</option>
              {colaboradores.map(c => (
                <option key={c.id} value={c.id}>
                  👤 {c.nome} ({c.cargo || 'Mecânico'})
                </option>
              ))}
            </select>
          </div>

          {/* Destaque Informativo do Relatório */}
          <div className="p-3.5 rounded-2xl bg-secondary/50 border border-border space-y-2">
            <h4 className="font-bold text-foreground text-xs flex items-center gap-1.5">
              <Sparkles className="w-4 h-4 text-amber-500" />
              O Relatório em PDF Conterá:
            </h4>
            <ul className="space-y-1 text-muted-foreground text-[11px] list-disc list-inside">
              <li>Métricas gerais da oficina (Faturamento, Entregas no Pódio, Orçamentos);</li>
              <li>Tabela de atingimento de metas de todos os dias selecionados;</li>
              <li>Ficha individual de cada colaborador com suas metas destinadas, status e prazos;</li>
              <li>Auditoria de metas cumpridas vs. não atingidas e pontuação no ranking.</li>
            </ul>
          </div>

          {/* Botões */}
          <div className="flex justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-5 py-2.5 bg-secondary text-foreground rounded-xl font-bold hover:bg-secondary/80 transition-colors"
            >
              Cancelar
            </button>
            <button
              type="button"
              onClick={handlePrint}
              className="px-6 py-2.5 bg-rose-600 text-white rounded-xl font-black uppercase tracking-wider hover:bg-rose-500 transition-all shadow-md flex items-center gap-2"
            >
              <Printer className="w-4 h-4" />
              <span>Gerar Relatório PDF</span>
            </button>
          </div>

        </div>

      </div>
    </div>
  );
};
