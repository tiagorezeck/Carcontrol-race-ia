import { 
  ArrowLeft, RefreshCcw, LayoutDashboard, FileText, 
  ShieldCheck, Hammer 
} from 'lucide-react';
import type { OrdemServico, Cliente, Carro, WorkflowStage, TipoOS } from '@/types/mecanicaflow';
import { OSProcessStepper } from '@/components/checkin/OSProcessStepper';

interface OSHeaderDetailsProps {
  selectedOS: OrdemServico;
  cliente: Cliente | undefined;
  carro: Carro | undefined;
  stage: WorkflowStage | undefined;
  currentTipoOS: TipoOS;
  isFinalizada: boolean;
  onNavigateBack: () => void;
  onReabrirOS: () => void;
  onNavigateDashboard: () => void;
  handleUpdateOS: (id: string, updates: Partial<OrdemServico>) => void;
}

export function OSHeaderDetails({
  selectedOS,
  cliente,
  carro,
  stage,
  currentTipoOS,
  isFinalizada,
  onNavigateBack,
  onReabrirOS,
  onNavigateDashboard,
  handleUpdateOS,
}: OSHeaderDetailsProps) {
  const headerConfig = {
    normal: { icon: FileText, bg: 'bg-primary/10 text-primary' },
    garantia: { icon: ShieldCheck, bg: 'bg-status-warning text-white' },
    retrabalho: { icon: Hammer, bg: 'bg-status-danger text-white' }
  }[currentTipoOS] || { icon: FileText, bg: 'bg-primary/10 text-primary' };

  const HeaderIcon = headerConfig.icon;

  return (
    <>
      <div className="flex items-center justify-between mb-4">
        <button onClick={onNavigateBack} className="text-primary hover:underline text-sm font-bold flex items-center gap-1">
          <ArrowLeft className="w-4 h-4" /> Voltar
        </button>
        <div className="flex gap-2">
          {isFinalizada && (
            <button onClick={onReabrirOS} className="text-status-warning hover:bg-status-warning/10 text-xs font-black uppercase flex items-center gap-2 px-3 py-1.5 bg-card rounded-lg border border-status-warning/30 shadow-sm transition-all">
              <RefreshCcw className="w-3.5 h-3.5" /> Reabrir OS
            </button>
          )}
          <button onClick={onNavigateDashboard} className="text-muted-foreground hover:text-primary text-xs font-black uppercase flex items-center gap-2 px-3 py-1.5 bg-secondary/50 rounded-lg border border-border">
            <LayoutDashboard className="w-3.5 h-3.5" /> Painel
          </button>
        </div>
      </div>

      <div className="bg-card border border-border rounded-2xl p-6 shadow-sm mb-6 flex flex-col xl:flex-row xl:items-center justify-between gap-6">
        <div className="flex items-center gap-4">
          <div className={`w-12 h-12 rounded-xl flex items-center justify-center shadow-lg transition-colors duration-300 ${headerConfig.bg}`}>
            <HeaderIcon className="w-6 h-6" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-xl font-black text-foreground uppercase tracking-tight">OS #{String(selectedOS.numero).padStart(4, '0')}</h2>
              {currentTipoOS !== 'normal' && (
                <span className={`px-2 py-0.5 ${currentTipoOS === 'garantia' ? 'bg-status-warning/10 text-status-warning border-status-warning/20' : 'bg-status-danger/10 text-status-danger border-status-danger/20'} text-[8px] font-black uppercase rounded border`}>
                  {currentTipoOS}
                </span>
              )}
            </div>
            <div className="flex wrap items-center gap-3 mt-0.5">
              <p className="text-xs font-bold text-muted-foreground uppercase">{cliente?.nome || 'Cliente não identificado'}</p>
              <span className="w-1 h-1 rounded-full bg-border" />
              <p className="text-xs font-mono font-bold text-primary">{carro?.placa || '---'}</p>
            </div>
          </div>
        </div>

        <div className="flex-1 flex flex-col lg:flex-row items-center gap-6 xl:border-l xl:border-r border-border px-6">
          <div className="flex-1 min-w-0">
            <OSProcessStepper os={selectedOS} />
          </div>
          <div className="flex items-center gap-2 shrink-0">
            {[
              { id: 'normal', label: 'Normal', icon: FileText, activeColor: 'bg-primary' },
              { id: 'garantia', label: 'Garantia', icon: ShieldCheck, activeColor: 'bg-status-warning' },
              { id: 'retrabalho', label: 'Retrabalho', icon: Hammer, activeColor: 'bg-status-danger' }
            ].map(t => {
              const isActive = currentTipoOS === t.id;
              const OptionIcon = t.icon;
              return (
                <button
                  key={t.id}
                  onClick={() => handleUpdateOS(selectedOS.id, { tipoOS: t.id as TipoOS })}
                  className={`flex flex-col items-center justify-center w-16 h-12 rounded-xl border-2 transition-all group ${
                    isActive 
                      ? `${t.activeColor} border-transparent text-white shadow-lg shadow-black/10 scale-105` 
                      : 'bg-secondary/40 border-transparent text-muted-foreground hover:bg-secondary hover:border-border'
                  }`}
                >
                  <OptionIcon className={`w-4 h-4 mb-1 transition-colors ${isActive ? 'text-white' : 'text-muted-foreground group-hover:text-primary'}`} />
                  <span className="text-[7px] font-black uppercase tracking-widest leading-none">{t.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        <div className="flex items-center gap-4 border-t xl:border-t-0 border-border pt-4 xl:pt-0 shrink-0">
          <div className="text-right">
            <p className="text-[9px] font-black text-muted-foreground uppercase tracking-widest mb-1">Status Atual</p>
            <div className={`px-3 py-1 rounded-full bg-${stage?.color}/10 text-${stage?.color} text-[10px] font-black uppercase border border-${stage?.color}/20`}>
              {stage?.label}
            </div>
          </div>
        </div>
      </div>
    </>
  );
}
