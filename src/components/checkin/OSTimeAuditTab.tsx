import { Clock, Activity, ShieldAlert, History } from 'lucide-react';
import type { OrdemServico, TipoOS, WorkflowStage } from '@/types/mecanicaflow';
import { parseISO, isValid, format } from 'date-fns';
import { ptBR } from 'date-fns/locale';

interface OSTimeAuditTabProps {
  currentTipoOS: TipoOS;
  auditStats: {
    oficina: string;
    andamento: string;
    parado: string;
    andamentoMin: number;
    paradoMin: number;
  };
  selectedOS: OrdemServico;
  workflowStages: WorkflowStage[];
}

export function OSTimeAuditTab({ currentTipoOS, auditStats, selectedOS, workflowStages }: OSTimeAuditTabProps) {
  const safeFormat = (dateStr?: string, fmt: string = "dd/MM 'às' HH:mm") => {
    if (!dateStr) return '---';
    try {
      const date = parseISO(dateStr);
      if (!isValid(date)) return '---';
      return format(date, fmt, { locale: ptBR });
    } catch {
      return '---';
    }
  };

  return (
    <div className="space-y-8">
      <div className="bg-card border-2 border-border rounded-[2.5rem] p-6 flex flex-col md:flex-row items-center justify-between gap-6 shadow-sm overflow-hidden relative">
        <div className={`absolute left-0 top-0 bottom-0 w-2 ${currentTipoOS === 'normal' ? 'bg-primary' : currentTipoOS === 'garantia' ? 'bg-status-warning' : 'bg-status-danger'}`} />
        <div className="flex items-center gap-4">
          <div className={`p-4 rounded-2xl ${currentTipoOS === 'normal' ? 'bg-primary/10 text-primary' : currentTipoOS === 'garantia' ? 'bg-status-warning text-white' : 'bg-status-danger text-white shadow-xl shadow-status-danger/20'}`}>
            <ShieldAlert className="w-6 h-6" />
          </div>
          <div>
            <h3 className="text-lg font-black text-foreground uppercase tracking-tight">Classificação Auditada: <span className={currentTipoOS === 'normal' ? 'text-primary' : currentTipoOS === 'garantia' ? 'text-status-warning' : 'text-status-danger'}>{currentTipoOS.toUpperCase()}</span></h3>
            <p className="text-xs text-muted-foreground font-bold uppercase">Este status impacta os indicadores de qualidade técnica e garantia.</p>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="bg-card border border-border rounded-[2rem] p-6 shadow-sm flex items-center gap-4">
          <div className="p-4 bg-primary/10 rounded-2xl text-primary"><Clock className="w-6 h-6" /></div>
          <div>
            <p className="text-[10px] font-black text-muted-foreground uppercase tracking-widest">Tempo Total de Oficina</p>
            <p className="text-xl font-black text-foreground">{auditStats.oficina}</p>
          </div>
        </div>
        <div className="bg-card border border-border rounded-[2rem] p-6 shadow-sm flex items-center gap-4">
          <div className="p-4 bg-emerald-500/10 rounded-2xl text-emerald-600"><Activity className="w-6 h-6" /></div>
          <div>
            <p className="text-[10px] font-black text-muted-foreground uppercase tracking-widest">Tempo de Execução</p>
            <p className="text-xl font-black text-emerald-600">{auditStats.andamento}</p>
          </div>
        </div>
        <div className="bg-card border border-border rounded-[2rem] p-6 shadow-sm flex items-center gap-4">
          <div className="p-4 bg-status-danger/10 rounded-2xl text-status-danger"><ShieldAlert className="w-6 h-6" /></div>
          <div>
            <p className="text-[10px] font-black text-muted-foreground uppercase tracking-widest">Tempo Travado / Parado</p>
            <p className="text-xl font-black text-status-danger">{auditStats.parado}</p>
          </div>
        </div>
      </div>

      <div className="bg-card border border-border rounded-[2.5rem] p-8 space-y-6 shadow-sm">
        <div className="flex items-center gap-3 mb-8">
          <History className="w-5 h-5 text-primary" />
          <h3 className="text-sm font-black text-foreground uppercase tracking-widest">Rastreabilidade e Relatos do Mecânico</h3>
        </div>

        <div className="relative pl-6 space-y-8 before:absolute before:left-2.5 before:top-2 before:bottom-2 before:w-0.5 before:bg-border">
          {selectedOS.historicoStatus?.slice().reverse().map((h, i) => {
            const statusCfg = workflowStages.find(s => s.id === h.statusId);
            return (
              <div key={i} className="relative group">
                <div className={`absolute -left-6 top-1.5 w-3.5 h-3.5 rounded-full ring-4 ring-background transition-all group-hover:scale-125 ${h.tipoTempo === 'andamento' ? 'bg-emerald-500' : h.tipoTempo === 'parado' ? 'bg-status-danger' : 'bg-primary'}`} />
                <div className="bg-secondary/30 hover:bg-secondary/40 rounded-3xl border border-border/50 p-6 transition-all">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-4">
                    <div>
                      <p className="text-xs font-black text-foreground uppercase tracking-wider">{statusCfg?.label || h.statusId}</p>
                      <div className="flex items-center gap-3 mt-1">
                        <p className="text-[9px] text-muted-foreground font-bold uppercase">{safeFormat(h.data)}</p>
                        {h.dataFim && <span className="text-muted-foreground opacity-30">➜</span>}
                        {h.dataFim && <p className="text-[9px] text-muted-foreground font-bold uppercase">{safeFormat(h.dataFim, "HH:mm")}</p>}
                      </div>
                    </div>
                  </div>
                  {h.relato && (
                    <div className="p-4 bg-card/60 border border-border rounded-2xl relative overflow-hidden">
                      <div className="absolute left-0 top-0 bottom-0 w-1 bg-primary" />
                      <p className="text-xs text-foreground italic leading-relaxed">"{h.relato}"</p>
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
