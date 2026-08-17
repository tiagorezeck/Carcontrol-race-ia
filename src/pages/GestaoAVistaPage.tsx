"use client";

import { KanbanBoard } from '@/components/kanban/KanbanBoard';
import { CRMKanban } from '@/components/crm/CRMKanban';
import DashboardPage from '@/pages/DashboardPage';
import ComercialPage from '@/pages/ComercialPage';
import CometRacePage from '@/pages/CometRacePage';
import { 
  Maximize2, Clock, Users, Wrench, LayoutGrid, X, 
  Monitor, ChevronRight, ArrowLeft, BarChart3, 
  TrendingUp, LayoutDashboard, Copy, ExternalLink, Check, Play,
  Flag, Sparkles, CheckSquare, Layers
} from 'lucide-react';
import { useState, useEffect, useMemo } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { toast } from 'sonner';

import type { ComponentType } from 'react';

export type ModeKey = 'race-control' | 'oficina' | 'crm' | 'dashboard' | 'comercial';

interface ModuleConfig {
  id: ModeKey;
  label: string;
  badge?: string;
  icon: ComponentType<{ className?: string }>;
  color: string;
  bgBadge: string;
  desc: string;
}

const MODULES: ModuleConfig[] = [
  { 
    id: 'race-control', 
    label: 'Race Control (Comet)', 
    badge: 'Interativo • Pista 3D',
    icon: Flag, 
    color: 'text-amber-500', 
    bgBadge: 'bg-amber-500/10 text-amber-500 border-amber-500/30',
    desc: 'Circuito isométrico, telemetria em tempo real, boxes, pódio e pit wall da oficina.' 
  },
  { 
    id: 'oficina', 
    label: 'Painel da Oficina', 
    icon: Wrench, 
    color: 'text-primary', 
    bgBadge: 'bg-primary/10 text-primary border-primary/30',
    desc: 'Acompanhamento kanban do fluxo de serviços e ordens de serviço ativas.' 
  },
  { 
    id: 'crm', 
    label: 'Funil Comercial (CRM)', 
    icon: Users, 
    color: 'text-blue-500', 
    bgBadge: 'bg-blue-500/10 text-blue-500 border-blue-500/30',
    desc: 'Gestão de leads, propostas comerciais e oportunidades de pós-venda.' 
  },
  { 
    id: 'dashboard', 
    label: 'Dashboard de Gestão', 
    icon: LayoutDashboard, 
    color: 'text-emerald-500', 
    bgBadge: 'bg-emerald-500/10 text-emerald-500 border-emerald-500/30',
    desc: 'Indicadores financeiros, faturamento, tickets médios e produtividade.' 
  },
  { 
    id: 'comercial', 
    label: 'Análise Comercial', 
    icon: TrendingUp, 
    color: 'text-purple-500', 
    bgBadge: 'bg-purple-500/10 text-purple-500 border-purple-500/30',
    desc: 'Metas diárias/mensais, performance de vendas e comissionamento.' 
  },
];

const GestaoAVistaPage = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const [time, setTime] = useState(new Date());
  const [selectedModes, setSelectedModes] = useState<ModeKey[]>(['race-control', 'oficina']);
  const [activeTabIdx, setActiveTabIdx] = useState(0);
  
  const activeModes = useMemo(() => {
    const m = searchParams.get('modes');
    if (!m) return [];
    return m.split(',').filter(k => 
      ['race-control', 'oficina', 'crm', 'dashboard', 'comercial'].includes(k)
    ) as ModeKey[];
  }, [searchParams]);

  useEffect(() => {
    const timer = setInterval(() => setTime(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  const toggleFullScreen = () => {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen().catch(() => {});
    } else if (document.exitFullscreen) {
      document.exitFullscreen().catch(() => {});
    }
  };

  const toggleModeSelection = (id: ModeKey) => {
    setSelectedModes(prev => 
      prev.includes(id) ? prev.filter(m => m !== id) : [...prev, id]
    );
  };

  const selectAll = () => {
    setSelectedModes(MODULES.map(m => m.id));
  };

  const clearSelection = () => {
    setSelectedModes([]);
  };

  const selectOnly = (id: ModeKey) => {
    setSelectedModes([id]);
  };

  const launchTerminal = () => {
    if (selectedModes.length === 0) {
      toast.error("Selecione pelo menos um módulo para monitorar.");
      return;
    }
    const params = new URLSearchParams();
    params.set('modes', selectedModes.join(','));
    const url = `${window.location.origin}${window.location.pathname}?${params.toString()}`;
    window.open(url, '_blank');
    toast.success("Monitor lançado com sucesso!");
  };

  const launchSingleMode = (id: ModeKey, e?: React.MouseEvent) => {
    e?.stopPropagation();
    const params = new URLSearchParams();
    params.set('modes', id);
    const url = `${window.location.origin}${window.location.pathname}?${params.toString()}`;
    window.open(url, '_blank');
    toast.success(`Abrindo ${MODULES.find(m => m.id === id)?.label} em nova aba!`);
  };

  const copySingleModeLink = (id: ModeKey, e?: React.MouseEvent) => {
    e?.stopPropagation();
    const params = new URLSearchParams();
    params.set('modes', id);
    const url = `${window.location.origin}${window.location.pathname}?${params.toString()}`;
    navigator.clipboard.writeText(url);
    toast.success(`Link direto de ${MODULES.find(m => m.id === id)?.label} copiado!`);
  };

  const copyTerminalLink = () => {
    const url = window.location.href;
    navigator.clipboard.writeText(url);
    toast.success("Link do monitor copiado!");
  };

  // TELA DE CONFIGURAÇÃO E GERADOR DE LINKS
  if (activeModes.length === 0) {
    return (
      <div className="min-h-screen bg-background flex flex-col items-center justify-center p-4 sm:p-6 text-foreground">
        <div className="max-w-4xl w-full space-y-8 animate-in fade-in zoom-in duration-500 py-6">
          <div className="text-center space-y-3">
            <div className="w-16 h-16 sm:w-20 sm:h-20 bg-primary/10 rounded-[2rem] flex items-center justify-center mx-auto mb-4 border border-primary/20 shadow-lg shadow-primary/10">
              <Monitor className="w-8 h-8 sm:w-10 sm:h-10 text-primary" />
            </div>
            <div className="flex items-center justify-center gap-2">
              <h1 className="text-3xl sm:text-4xl font-black tracking-tight italic">GESTÃO À VISTA & MODO TV</h1>
            </div>
            <p className="text-muted-foreground font-bold uppercase tracking-[0.2em] text-[11px] max-w-xl mx-auto">
              Selecione as abas para alternar no monitor ou abra qualquer módulo de forma independente em outra aba
            </p>

            {/* Presets Rápidos */}
            <div className="flex flex-wrap items-center justify-center gap-2 pt-2">
              <button
                type="button"
                onClick={() => selectOnly('race-control')}
                className="px-3 py-1.5 rounded-xl text-xs font-bold bg-amber-500/10 text-amber-500 hover:bg-amber-500/20 border border-amber-500/30 transition-all flex items-center gap-1.5"
              >
                <Flag className="w-3.5 h-3.5" /> Apenas Race Control
              </button>
              <button
                type="button"
                onClick={() => selectOnly('oficina')}
                className="px-3 py-1.5 rounded-xl text-xs font-bold bg-primary/10 text-primary hover:bg-primary/20 border border-primary/30 transition-all flex items-center gap-1.5"
              >
                <Wrench className="w-3.5 h-3.5" /> Apenas Oficina
              </button>
              <button
                type="button"
                onClick={() => selectOnly('dashboard')}
                className="px-3 py-1.5 rounded-xl text-xs font-bold bg-emerald-500/10 text-emerald-500 hover:bg-emerald-500/20 border border-emerald-500/30 transition-all flex items-center gap-1.5"
              >
                <LayoutDashboard className="w-3.5 h-3.5" /> Apenas Dashboard
              </button>
              <button
                type="button"
                onClick={selectAll}
                className="px-3 py-1.5 rounded-xl text-xs font-bold bg-secondary hover:bg-secondary/80 text-foreground border border-border transition-all flex items-center gap-1.5"
              >
                <CheckSquare className="w-3.5 h-3.5" /> Todos os Módulos
              </button>
              {selectedModes.length > 0 && (
                <button
                  type="button"
                  onClick={clearSelection}
                  className="px-3 py-1.5 rounded-xl text-xs font-bold text-muted-foreground hover:text-foreground transition-all"
                >
                  Limpar
                </button>
              )}
            </div>
          </div>

          {/* Grid de Módulos */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {MODULES.map((mod) => {
              const isSelected = selectedModes.includes(mod.id);
              return (
                <div 
                  key={mod.id}
                  onClick={() => toggleModeSelection(mod.id)}
                  className={`flex flex-col justify-between p-5 sm:p-6 rounded-[2rem] border-2 transition-all cursor-pointer group shadow-sm relative ${
                    isSelected 
                      ? 'border-primary bg-primary/5 ring-4 ring-primary/5' 
                      : 'border-border bg-card hover:border-primary/40 hover:bg-secondary/30'
                  }`}
                >
                  <div className="flex items-start gap-4">
                    <div className={`p-4 rounded-2xl shrink-0 transition-colors ${
                      isSelected 
                        ? 'bg-primary text-white shadow-md shadow-primary/20' 
                        : 'bg-secondary text-muted-foreground group-hover:text-primary'
                    }`}>
                      <mod.icon className="w-6 h-6" />
                    </div>

                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap mb-1">
                        <h3 className="font-black text-sm uppercase tracking-wider">{mod.label}</h3>
                        {mod.badge && (
                          <span className={`text-[9px] font-black uppercase px-2 py-0.5 rounded-full border ${mod.bgBadge}`}>
                            {mod.badge}
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-muted-foreground font-medium leading-relaxed">{mod.desc}</p>
                    </div>

                    <div className={`w-6 h-6 rounded-full border-2 flex items-center justify-center shrink-0 transition-all ${
                      isSelected ? 'bg-primary border-primary text-white' : 'border-border'
                    }`}>
                      {isSelected && <Check className="w-4 h-4" />}
                    </div>
                  </div>

                  {/* Ações Rápidas por Módulo (Abrir em Nova Aba / Copiar Link) */}
                  <div className="mt-4 pt-3 border-t border-border/60 flex items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={(e) => launchSingleMode(mod.id, e)}
                      className="flex items-center gap-1.5 text-xs font-bold text-primary hover:underline hover:text-primary/80 transition-colors py-1 px-2 rounded-lg hover:bg-primary/10"
                      title="Abrir este módulo isolado em outra aba"
                    >
                      <ExternalLink className="w-3.5 h-3.5" /> Abrir em outra aba
                    </button>

                    <button
                      type="button"
                      onClick={(e) => copySingleModeLink(mod.id, e)}
                      className="flex items-center gap-1 text-[11px] font-semibold text-muted-foreground hover:text-foreground transition-colors py-1 px-2 rounded-lg hover:bg-secondary"
                      title="Copiar link direto para esta aba"
                    >
                      <Copy className="w-3.5 h-3.5" /> Copiar link
                    </button>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Ações Principais de Lançamento */}
          <div className="flex flex-col items-center gap-4 pt-4">
            <button 
              type="button"
              onClick={launchTerminal}
              className="w-full sm:w-96 py-4 sm:py-5 bg-primary text-white rounded-[2rem] font-black tracking-[0.1em] shadow-2xl shadow-primary/30 hover:scale-[1.02] active:scale-95 transition-all flex items-center justify-center gap-3 text-sm sm:text-base"
            >
              <Play className="w-5 h-5 fill-white" /> LANÇAR MONITOR COM {selectedModes.length} ABA{selectedModes.length !== 1 ? 'S' : ''}
            </button>

            <button 
              type="button"
              onClick={() => navigate('/')} 
              className="flex items-center gap-2 text-muted-foreground hover:text-foreground transition-colors font-bold text-xs uppercase tracking-widest"
            >
              <ArrowLeft className="w-4 h-4" /> Voltar ao Sistema Principal
            </button>
          </div>
        </div>
      </div>
    );
  }

  const currentMode = activeModes[activeTabIdx] || activeModes[0];

  // TELA DO MONITOR ATIVO COM ABAS E SUPORTE A RACE CONTROL
  return (
    <div className="fixed inset-0 bg-background flex flex-col overflow-hidden">
      {/* Header do Monitor com Navegação de Abas */}
      <div className="flex items-center justify-between gap-4 px-4 sm:px-6 py-3 border-b border-border bg-card shadow-sm z-50 shrink-0">
        <div className="flex items-center gap-4 sm:gap-6 overflow-x-auto py-1">
          <div className="flex items-center gap-3 shrink-0">
            <div className="w-8 h-8 bg-primary rounded-xl flex items-center justify-center shadow-lg shadow-primary/20">
              <Monitor className="w-4 h-4 text-white" />
            </div>
            <p className="text-sm font-black text-foreground italic tracking-tight hidden md:block">
              CAR<span className="text-primary">CONTROL</span> MONITOR
            </p>
          </div>
          
          {/* Navegador de Abas Selecionadas */}
          {activeModes.length > 1 && (
            <div className="flex items-center bg-secondary/60 p-1 rounded-xl border border-border shrink-0 overflow-x-auto gap-1">
              {activeModes.map((mode, idx) => {
                const config = MODULES.find(m => m.id === mode);
                const isActive = activeTabIdx === idx;
                return (
                  <button
                    key={mode}
                    type="button"
                    onClick={() => setActiveTabIdx(idx)}
                    className={`flex items-center gap-2 px-3 sm:px-4 py-2 rounded-lg text-xs font-black uppercase tracking-wider transition-all whitespace-nowrap ${
                      isActive 
                        ? 'bg-card text-primary shadow-sm ring-1 ring-border' 
                        : 'text-muted-foreground hover:text-foreground hover:bg-card/50'
                    }`}
                  >
                    {config && <config.icon className={`w-4 h-4 ${isActive ? config.color : ''}`} />}
                    {config?.label}
                  </button>
                );
              })}
            </div>
          )}

          {activeModes.length === 1 && (
            <div className="flex items-center gap-2 px-3 py-1 bg-secondary/50 rounded-xl border border-border/80 text-xs font-bold">
              {(() => {
                const config = MODULES.find(m => m.id === activeModes[0]);
                if (!config) return null;
                return (
                  <>
                    <config.icon className={`w-4 h-4 ${config.color}`} />
                    <span>{config.label}</span>
                  </>
                );
              })()}
            </div>
          )}
        </div>

        <div className="flex items-center gap-3 sm:gap-6 shrink-0">
          <div className="text-right hidden md:block border-r border-border pr-6">
            <p className="text-lg font-black font-mono text-primary leading-none">
              {time.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit', second: '2-digit' })}
            </p>
          </div>
          <div className="flex items-center gap-1.5">
            <button 
              type="button"
              onClick={copyTerminalLink} 
              className="p-2.5 rounded-xl bg-secondary text-muted-foreground hover:text-primary transition-all" 
              title="Copiar Link Deste Monitor"
            >
              <Copy className="w-4 h-4" />
            </button>
            <button 
              type="button"
              onClick={toggleFullScreen} 
              className="p-2.5 rounded-xl bg-secondary text-muted-foreground hover:text-primary transition-all" 
              title="Tela Cheia"
            >
              <Maximize2 className="w-4 h-4" />
            </button>
            <button 
              type="button"
              onClick={() => navigate('/gestao-a-vista')} 
              className="p-2.5 rounded-xl bg-status-danger/10 text-status-danger hover:bg-status-danger hover:text-white transition-all"
              title="Configurar / Trocar Módulos"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>

      {/* Área de Conteúdo Única (Tela Cheia) */}
      <div className={`flex-1 overflow-auto ${currentMode === 'race-control' ? 'p-2 sm:p-4 bg-slate-950/20' : 'p-4 sm:p-6 bg-secondary/10'}`}>
        <div className="w-full max-w-[1920px] mx-auto animate-in fade-in slide-in-from-bottom-2 duration-300 h-full">
           {currentMode === 'race-control' && <CometRacePage isGestaoAVista={true} />}
           {currentMode === 'oficina' && <KanbanBoard isGestaoAVista />}
           {currentMode === 'crm' && <CRMKanban isGestaoAVista />}
           {currentMode === 'dashboard' && <DashboardPage />}
           {currentMode === 'comercial' && <ComercialPage />}
        </div>
      </div>

      {/* Rodapé do Monitor */}
      <div className="px-6 py-2 bg-card border-t border-border flex items-center justify-between text-[9px] font-black uppercase tracking-[0.2em] text-muted-foreground shrink-0">
         <div className="flex items-center gap-2">
            <div className="w-1.5 h-1.5 rounded-full bg-status-success animate-pulse" />
            Transmissão ao Vivo • Monitor Ativo {activeModes.length > 1 && `(${activeTabIdx + 1} de ${activeModes.length})`}
         </div>
         <div>CARCONTROL ELITE MANAGEMENT SYSTEM</div>
      </div>
    </div>
  );
};

export default GestaoAVistaPage;
