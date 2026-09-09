import { 
  ArrowLeft, RefreshCcw, LayoutDashboard, FileText, 
  ShieldCheck, Hammer, Wrench, User, UserCheck,
  ClipboardCheck, Stethoscope, Calculator, FileCheck, Clock, CheckCircle2, ListChecks
} from 'lucide-react';
import type { OrdemServico, Cliente, Carro, WorkflowStage, TipoOS } from '@/types/mecanicaflow';
import { OSProcessStepper } from '@/components/checkin/OSProcessStepper';
import { useApp } from '@/contexts/AppContext';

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
  osTab?: string;
  onTabChange?: (tab: string) => void;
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
  osTab,
  onTabChange,
}: OSHeaderDetailsProps) {
  const { data } = useApp();

  const headerConfig = {
    normal: { icon: FileText, bg: 'bg-primary/10 text-primary' },
    garantia: { icon: ShieldCheck, bg: 'bg-status-warning text-white' },
    retrabalho: { icon: Hammer, bg: 'bg-status-danger text-white' }
  }[currentTipoOS] || { icon: FileText, bg: 'bg-primary/10 text-primary' };

  const HeaderIcon = headerConfig.icon;

  const usuarios = data.usuarios || [];
  const mecanicos = usuarios.filter(u => u.perfil === 'mecanico' || u.cargo?.toLowerCase().includes('mecanic') || true);
  const vendedores = usuarios.filter(u => u.perfil === 'vendedor' || u.perfil === 'caixa' || u.perfil === 'admin' || u.perfil === 'gerente' || true);

  const mecanicoAtual = usuarios.find(u => u.id === selectedOS.mecanicoId);
  const vendedorAtual = usuarios.find(u => u.id === selectedOS.vendedorId || u.nome === selectedOS.responsavelComercialNome);

  const tabs = [
    { id: 'resumo', label: 'CHECK-IN', icon: ClipboardCheck }, 
    { id: 'diagnostico', label: 'DIAGNÓSTICO', icon: Stethoscope }, 
    { id: 'cotacao', label: 'COTAÇÃO', icon: Calculator }, 
    { id: 'proposta', label: 'PROPOSTA', icon: FileCheck }, 
    { id: 'roteiro', label: 'TAREFAS', icon: ListChecks },
    { id: 'planejamento', label: 'AUDITORIA', icon: Clock }, 
    { id: 'entrega', label: 'FINALIZAÇÃO', icon: CheckCircle2 }
  ];

  return (
    <div className="print:hidden">
      {/* BARRA SUPERIOR FIXA / STICKY COM OS BOTÕES DE NAVEGAÇÃO DA OS */}
      <div className="sticky top-2 z-30 bg-card/95 backdrop-blur-md p-1.5 sm:p-2 rounded-2xl border border-border/80 shadow-md mb-5 flex flex-wrap items-center justify-between gap-2 transition-all">
        {/* Lado Esquerdo: Botão Voltar */}
        <button 
          onClick={onNavigateBack} 
          className="px-3.5 py-2 bg-secondary hover:bg-secondary/80 text-foreground font-bold text-xs rounded-xl flex items-center gap-1.5 transition-all border border-border/60 hover:border-border shadow-2xs cursor-pointer shrink-0"
        >
          <ArrowLeft className="w-4 h-4 text-primary" /> Voltar
        </button>

        {/* Centro: ABAS FIXAS DA OS COM ÍCONES E DESIGN MODERNO */}
        {onTabChange && (
          <div className="flex-1 flex items-center justify-center bg-muted/60 p-1 rounded-xl overflow-x-auto scrollbar-none max-w-4xl mx-auto gap-1">
            {tabs.map(tab => {
              const isActive = osTab === tab.id;
              const Icon = tab.icon;
              return (
                <button
                  key={tab.id}
                  onClick={() => onTabChange(tab.id)}
                  className={`flex-1 py-2 px-3 rounded-lg text-[10px] sm:text-[11px] font-black uppercase tracking-wider transition-all whitespace-nowrap text-center cursor-pointer flex items-center justify-center gap-1.5 ${
                    isActive 
                      ? 'bg-primary text-primary-foreground shadow-md shadow-primary/20 scale-[1.02] border border-primary/30' 
                      : 'text-muted-foreground hover:text-foreground hover:bg-background/80'
                  }`}
                >
                  <Icon className={`w-3.5 h-3.5 shrink-0 ${isActive ? 'text-primary-foreground' : 'text-primary'}`} />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </div>
        )}

        {/* Lado Direito: Reabrir OS (se finalizada) e Painel */}
        <div className="flex items-center gap-2 shrink-0">
          {isFinalizada && (
            <button 
              onClick={onReabrirOS} 
              className="text-status-warning hover:bg-status-warning/10 text-xs font-black uppercase flex items-center gap-1.5 px-3 py-2 bg-card rounded-xl border border-status-warning/30 shadow-2xs transition-all cursor-pointer"
            >
              <RefreshCcw className="w-3.5 h-3.5" /> Reabrir OS
            </button>
          )}
          <button 
            onClick={onNavigateDashboard} 
            className="px-3.5 py-2 bg-secondary hover:bg-secondary/80 text-foreground border border-border rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 shadow-2xs cursor-pointer"
          >
            <LayoutDashboard className="w-3.5 h-3.5 text-primary" /> Painel
          </button>
        </div>
      </div>

      <div className="bg-card border border-border rounded-2xl p-5 shadow-sm mb-6 space-y-4">
        {/* Linha Principal de Identificação da OS e Stepper */}
        <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-6">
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
              <div className="flex flex-wrap items-center gap-2 mt-0.5">
                <p className="text-xs font-bold text-muted-foreground uppercase">{cliente?.nome || 'Cliente não identificado'}</p>
                <span className="w-1 h-1 rounded-full bg-border" />
                <p className="text-xs font-mono font-bold text-primary">{carro?.placa || '---'}</p>
                {carro?.modelo && (
                  <>
                    <span className="w-1 h-1 rounded-full bg-border" />
                    <p className="text-xs font-bold text-muted-foreground">{carro.marca} {carro.modelo}</p>
                  </>
                )}
              </div>
            </div>
          </div>

          <div className="flex-1 flex flex-col lg:flex-row items-center gap-6 xl:border-l xl:border-r border-border px-4 xl:px-6">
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

        {/* Faixa Complementar: Mecânico Responsável & Vendedor Responsável em Destaque */}
        <div className="pt-3 border-t border-border/60 flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="flex flex-wrap items-center gap-4 sm:gap-6">
            {/* Seletor de Mecânico Responsável */}
            <div className="flex items-center gap-2 bg-muted/40 hover:bg-muted/70 px-3 py-1.5 rounded-xl border border-border/80 transition-all">
              <div className="p-1 bg-amber-500/10 text-amber-600 rounded-lg">
                <Wrench className="w-3.5 h-3.5" />
              </div>
              <div className="flex flex-col">
                <span className="text-[9px] font-black text-muted-foreground uppercase tracking-wider leading-none">Mecânico Resp.</span>
                <select
                  value={selectedOS.mecanicoId || ''}
                  onChange={(e) => handleUpdateOS(selectedOS.id, { mecanicoId: e.target.value || undefined })}
                  className="bg-transparent text-xs font-bold text-foreground focus:outline-hidden cursor-pointer p-0 -ml-0.5"
                >
                  <option value="">-- Selecionar Mecânico --</option>
                  {mecanicos.map(m => (
                    <option key={m.id} value={m.id}>{m.nome} ({m.cargo || 'Mecânico'})</option>
                  ))}
                </select>
              </div>
            </div>

            {/* Seletor de Vendedor / Atendimento Responsável */}
            <div className="flex items-center gap-2 bg-muted/40 hover:bg-muted/70 px-3 py-1.5 rounded-xl border border-border/80 transition-all">
              <div className="p-1 bg-blue-500/10 text-blue-600 rounded-lg">
                <UserCheck className="w-3.5 h-3.5" />
              </div>
              <div className="flex flex-col">
                <span className="text-[9px] font-black text-muted-foreground uppercase tracking-wider leading-none">Vendedor / Comercial</span>
                <select
                  value={selectedOS.vendedorId || ''}
                  onChange={(e) => {
                    const val = e.target.value;
                    const usr = usuarios.find(u => u.id === val);
                    handleUpdateOS(selectedOS.id, {
                      vendedorId: val || undefined,
                      responsavelComercialNome: usr ? usr.nome : undefined,
                      responsavelComercialId: val || undefined
                    });
                  }}
                  className="bg-transparent text-xs font-bold text-foreground focus:outline-hidden cursor-pointer p-0 -ml-0.5"
                >
                  <option value="">-- Selecionar Vendedor --</option>
                  {vendedores.map(v => (
                    <option key={v.id} value={v.id}>{v.nome} ({v.cargo || v.perfil})</option>
                  ))}
                </select>
              </div>
            </div>
          </div>

          {/* Badges Rápidas de Visualização Rápida */}
          <div className="flex items-center gap-2 text-[11px] font-medium text-muted-foreground">
            <span className="px-2.5 py-1 rounded-lg bg-amber-500/10 text-amber-700 dark:text-amber-300 font-bold border border-amber-500/20 flex items-center gap-1.5">
              <Wrench className="w-3 h-3" />
              {mecanicoAtual ? mecanicoAtual.nome : (selectedOS.mecanicoId || 'Sem Mecânico')}
            </span>
            <span className="px-2.5 py-1 rounded-lg bg-blue-500/10 text-blue-700 dark:text-blue-300 font-bold border border-blue-500/20 flex items-center gap-1.5">
              <User className="w-3 h-3" />
              {vendedorAtual ? vendedorAtual.nome : (selectedOS.responsavelComercialNome || selectedOS.vendedorId || 'Sem Vendedor')}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
