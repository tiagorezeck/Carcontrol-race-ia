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
  Flag, Sparkles, CheckSquare, Layers, ZoomIn, ZoomOut, RotateCcw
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
    badge: '3D • Pista',
    icon: Flag, 
    color: 'text-amber-500', 
    bgBadge: 'bg-amber-500/10 text-amber-500 border-amber-500/30',
    desc: 'Circuito isométrico, telemetria, boxes, pódio e pit wall.' 
  },
  { 
    id: 'oficina', 
    label: 'Painel da Oficina', 
    icon: Wrench, 
    color: 'text-primary', 
    bgBadge: 'bg-primary/10 text-primary border-primary/30',
    desc: 'Kanban do fluxo de serviços e ordens de serviço ativas.' 
  },
  { 
    id: 'crm', 
    label: 'Funil Comercial (CRM)', 
    icon: Users, 
    color: 'text-blue-500', 
    bgBadge: 'bg-blue-500/10 text-blue-500 border-blue-500/30',
    desc: 'Gestão de leads, propostas comerciais e pós-venda.' 
  },
  { 
    id: 'dashboard', 
    label: 'Dashboard de Gestão', 
    icon: LayoutDashboard, 
    color: 'text-emerald-500', 
    bgBadge: 'bg-emerald-500/10 text-emerald-500 border-emerald-500/30',
    desc: 'Indicadores financeiros, faturamento, tickets médios e BI.' 
  },
  { 
    id: 'comercial', 
    label: 'Análise Comercial', 
    icon: TrendingUp, 
    color: 'text-purple-500', 
    bgBadge: 'bg-purple-500/10 text-purple-500 border-purple-500/30',
    desc: 'Metas diárias/mensais, performance e comissionamento.' 
  },
];

const GestaoAVistaPage = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const [time, setTime] = useState(new Date());
  const [selectedModes, setSelectedModes] = useState<ModeKey[]>(['race-control', 'oficina']);
  const [activeTabIdx, setActiveTabIdx] = useState(0);
  
  // Escala de Visualização (Zoom) para caber perfeitamente na tela do notebook
  const [zoomScale, setZoomScale] = useState<number>(() => {
    const saved = localStorage.getItem('gestao_a_vista_zoom');
    return saved ? Number(saved) : 85;
  });
  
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

  const handleZoomChange = (newZoom: number) => {
    const clamped = Math.min(Math.max(newZoom, 65), 120);
    setZoomScale(clamped);
    localStorage.setItem('gestao_a_vista_zoom', String(clamped));
  };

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

  // TELA DE CONFIGURAÇÃO E GERADOR DE LINKS (OTIMIZADA PARA CABER EM 1 TELA DE NOTEBOOK)
  if (activeModes.length === 0) {
    return (
      <div className="h-screen w-screen bg-background flex flex-col items-center justify-center p-3 sm:p-4 text-foreground overflow-y-auto">
        <div className="max-w-4xl w-full space-y-3.5 animate-in fade-in zoom-in duration-300 my-auto">
          
          {/* Header Compacto */}
          <div className="text-center space-y-1.5">
            <div className="w-10 h-10 bg-primary/10 rounded-2xl flex items-center justify-center mx-auto border border-primary/20 shadow-md shadow-primary/10">
              <Monitor className="w-5 h-5 text-primary" />
            </div>
            <div className="flex items-center justify-center gap-2">
              <h1 className="text-xl sm:text-2xl font-black tracking-tight italic">GESTÃO À VISTA & MODO TV</h1>
            </div>
            <p className="text-muted-foreground font-bold uppercase tracking-[0.15em] text-[10px] max-w-lg mx-auto">
              Selecione as abas para o monitor ou abra qualquer módulo de forma independente
            </p>

            {/* Presets Rápidos */}
            <div className="flex flex-wrap items-center justify-center gap-1.5 pt-1">
              <button
                type="button"
                onClick={() => selectOnly('race-control')}
                className="px-2.5 py-1 rounded-lg text-[11px] font-bold bg-amber-500/10 text-amber-500 hover:bg-amber-500/20 border border-amber-500/30 transition-all flex items-center gap-1"
              >
                <Flag className="w-3 h-3" /> Race Control
              </button>
              <button
                type="button"
                onClick={() => selectOnly('oficina')}
                className="px-2.5 py-1 rounded-lg text-[11px] font-bold bg-primary/10 text-primary hover:bg-primary/20 border border-primary/30 transition-all flex items-center gap-1"
              >
                <Wrench className="w-3 h-3" /> Oficina
              </button>
              <button
                type="button"
                onClick={() => selectOnly('dashboard')}
                className="px-2.5 py-1 rounded-lg text-[11px] font-bold bg-emerald-500/10 text-emerald-500 hover:bg-emerald-500/20 border border-emerald-500/30 transition-all flex items-center gap-1"
              >
                <LayoutDashboard className="w-3 h-3" /> Dashboard
              </button>
              <button
                type="button"
                onClick={selectAll}
                className="px-2.5 py-1 rounded-lg text-[11px] font-bold bg-secondary hover:bg-secondary/80 text-foreground border border-border transition-all flex items-center gap-1"
              >
                <CheckSquare className="w-3 h-3" /> Todos
              </button>
              {selectedModes.length > 0 && (
                <button
                  type="button"
                  onClick={clearSelection}
                  className="px-2 py-1 rounded-lg text-[11px] font-bold text-muted-foreground hover:text-foreground transition-all"
                >
                  Limpar
                </button>
              )}
            </div>
          </div>

          {/* Grid Compacto de Módulos */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
            {MODULES.map((mod) => {
              const isSelected = selectedModes.includes(mod.id);
              return (
                <div 
                  key={mod.id}
                  onClick={() => toggleModeSelection(mod.id)}
                  className={`flex flex-col justify-between p-3 rounded-2xl border transition-all cursor-pointer group shadow-sm relative ${
                    isSelected 
                      ? 'border-primary bg-primary/5 ring-2 ring-primary/20' 
                      : 'border-border bg-card hover:border-primary/40 hover:bg-secondary/30'
                  }`}
                >
                  <div className="flex items-start gap-2.5">
                    <div className={`p-2 rounded-xl shrink-0 transition-colors ${
                      isSelected 
                        ? 'bg-primary text-white shadow-sm shadow-primary/20' 
                        : 'bg-secondary text-muted-foreground group-hover:text-primary'
                    }`}>
                      <mod.icon className="w-4 h-4" />
                    </div>

                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <h3 className="font-black text-xs uppercase tracking-wide truncate">{mod.label}</h3>
                        {mod.badge && (
                          <span className={`text-[8px] font-black uppercase px-1.5 py-0.2 rounded-full border ${mod.bgBadge}`}>
                            {mod.badge}
                          </span>
                        )}
                      </div>
                      <p className="text-[10px] text-muted-foreground font-medium line-clamp-2 mt-0.5">{mod.desc}</p>
                    </div>

                    <div className={`w-4 h-4 rounded-full border flex items-center justify-center shrink-0 transition-all ${
                      isSelected ? 'bg-primary border-primary text-white' : 'border-border'
                    }`}>
                      {isSelected && <Check className="w-3 h-3" />}
                    </div>
                  </div>

                  {/* Ações Rápidas por Módulo */}
                  <div className="mt-2.5 pt-2 border-t border-border/50 flex items-center justify-between gap-1 text-[10px]">
                    <button
                      type="button"
                      onClick={(e) => launchSingleMode(mod.id, e)}
                      className="flex items-center gap-1 font-bold text-primary hover:underline transition-colors py-0.5 px-1.5 rounded hover:bg-primary/10"
                      title="Abrir em outra aba independente"
                    >
                      <ExternalLink className="w-3 h-3" /> Abrir em outra aba
                    </button>

                    <button
                      type="button"
                      onClick={(e) => copySingleModeLink(mod.id, e)}
                      className="flex items-center gap-1 font-semibold text-muted-foreground hover:text-foreground transition-colors py-0.5 px-1.5 rounded hover:bg-secondary"
                      title="Copiar link direto"
                    >
                      <Copy className="w-3 h-3" /> Copiar link
                    </button>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Ações Principais de Lançamento */}
          <div className="flex flex-col items-center gap-2 pt-1">
            <button 
              type="button"
              onClick={launchTerminal}
              className="w-full sm:w-80 py-2.5 sm:py-3 bg-primary text-white rounded-xl font-black tracking-[0.08em] shadow-xl shadow-primary/20 hover:scale-[1.01] active:scale-95 transition-all flex items-center justify-center gap-2 text-xs sm:text-sm"
            >
              <Play className="w-4 h-4 fill-white" /> LANÇAR MONITOR ({selectedModes.length} ABA{selectedModes.length !== 1 ? 'S' : ''})
            </button>

            <button 
              type="button"
              onClick={() => navigate('/')} 
              className="flex items-center gap-1.5 text-muted-foreground hover:text-foreground transition-colors font-bold text-[10px] uppercase tracking-wider"
            >
              <ArrowLeft className="w-3.5 h-3.5" /> Voltar ao Sistema Principal
            </button>
          </div>
        </div>
      </div>
    );
  }

  const currentMode = activeModes[activeTabIdx] || activeModes[0];

  // TELA DO MONITOR ATIVO (COMPACTA, COM ZOOM AJUSTÁVEL E SEM ROLAGEM FORÇADA NO NOTEBOOK)
  return (
    <div className="fixed inset-0 bg-background flex flex-col overflow-hidden select-none">
      {/* Header Compacto do Monitor */}
      <div className="flex items-center justify-between gap-2 px-3 py-1.5 border-b border-border bg-card shadow-sm z-50 shrink-0 h-11">
        <div className="flex items-center gap-3 overflow-x-auto py-0.5">
          <div className="flex items-center gap-2 shrink-0">
            <div className="w-6 h-6 bg-primary rounded-lg flex items-center justify-center shadow-sm shadow-primary/20">
              <Monitor className="w-3.5 h-3.5 text-white" />
            </div>
            <p className="text-xs font-black text-foreground italic tracking-tight hidden lg:block">
              CAR<span className="text-primary">CONTROL</span> TV
            </p>
          </div>
          
          {/* Navegador de Abas Selecionadas */}
          {activeModes.length > 1 && (
            <div className="flex items-center bg-secondary/70 p-0.5 rounded-lg border border-border shrink-0 overflow-x-auto gap-0.5">
              {activeModes.map((mode, idx) => {
                const config = MODULES.find(m => m.id === mode);
                const isActive = activeTabIdx === idx;
                return (
                  <button
                    key={mode}
                    type="button"
                    onClick={() => setActiveTabIdx(idx)}
                    className={`flex items-center gap-1.5 px-2.5 py-1 rounded-md text-[11px] font-black uppercase tracking-wider transition-all whitespace-nowrap ${
                      isActive 
                        ? 'bg-card text-primary shadow-sm ring-1 ring-border' 
                        : 'text-muted-foreground hover:text-foreground hover:bg-card/40'
                    }`}
                  >
                    {config && <config.icon className={`w-3.5 h-3.5 ${isActive ? config.color : ''}`} />}
                    {config?.label}
                  </button>
                );
              })}
            </div>
          )}

          {activeModes.length === 1 && (
            <div className="flex items-center gap-1.5 px-2 py-0.5 bg-secondary/50 rounded-lg border border-border/80 text-[11px] font-bold">
              {(() => {
                const config = MODULES.find(m => m.id === activeModes[0]);
                if (!config) return null;
                return (
                  <>
                    <config.icon className={`w-3.5 h-3.5 ${config.color}`} />
                    <span>{config.label}</span>
                  </>
                );
              })()}
            </div>
          )}
        </div>

        {/* Controles do Monitor: Zoom + Relógio + Tela Cheia + Fechar */}
        <div className="flex items-center gap-2 sm:gap-3 shrink-0">
          
          {/* Controle de Escala / Densidade (Zoom) */}
          <div className="flex items-center bg-secondary/60 rounded-lg p-0.5 border border-border text-[10px] font-mono">
            <button
              type="button"
              onClick={() => handleZoomChange(zoomScale - 5)}
              className="p-1 hover:bg-card rounded text-muted-foreground hover:text-foreground transition-colors"
              title="Diminuir Escala (Caber mais na tela)"
            >
              <ZoomOut className="w-3 h-3" />
            </button>
            
            <button
              type="button"
              onClick={() => handleZoomChange(85)}
              className="px-1.5 font-bold hover:text-primary transition-colors text-foreground"
              title="Redefinir Escala Ideal para Notebook (85%)"
            >
              {zoomScale}%
            </button>

            <button
              type="button"
              onClick={() => handleZoomChange(zoomScale + 5)}
              className="p-1 hover:bg-card rounded text-muted-foreground hover:text-foreground transition-colors"
              title="Aumentar Escala"
            >
              <ZoomIn className="w-3 h-3" />
            </button>
          </div>

          <div className="text-right hidden sm:block border-r border-border pr-2.5">
            <p className="text-xs font-black font-mono text-primary leading-none">
              {time.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit', second: '2-digit' })}
            </p>
          </div>

          <div className="flex items-center gap-1">
            <button 
              type="button"
              onClick={copyTerminalLink} 
              className="p-1.5 rounded-lg bg-secondary text-muted-foreground hover:text-primary transition-all" 
              title="Copiar Link Deste Monitor"
            >
              <Copy className="w-3.5 h-3.5" />
            </button>
            <button 
              type="button"
              onClick={toggleFullScreen} 
              className="p-1.5 rounded-lg bg-secondary text-muted-foreground hover:text-primary transition-all" 
              title="Tela Cheia"
            >
              <Maximize2 className="w-3.5 h-3.5" />
            </button>
            <button 
              type="button"
              onClick={() => navigate('/gestao-a-vista')} 
              className="p-1.5 rounded-lg bg-status-danger/10 text-status-danger hover:bg-status-danger hover:text-white transition-all"
              title="Configurar / Trocar Módulos"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>

      {/* Área de Conteúdo Escalável (Sem rolagem forçada) */}
      <div 
        className={`flex-1 overflow-auto ${currentMode === 'race-control' ? 'p-1.5 bg-slate-950/30' : 'p-2 bg-secondary/10'}`}
        style={{
          // Aplica o zoom selecionado para caber 100% no notebook
          zoom: `${zoomScale}%`
        }}
      >
        <div className="w-full max-w-[1920px] mx-auto h-full">
           {currentMode === 'race-control' && <CometRacePage isGestaoAVista={true} />}
           {currentMode === 'oficina' && <KanbanBoard isGestaoAVista />}
           {currentMode === 'crm' && <CRMKanban isGestaoAVista />}
           {currentMode === 'dashboard' && <DashboardPage />}
           {currentMode === 'comercial' && <ComercialPage />}
        </div>
      </div>

      {/* Rodapé Fino do Monitor */}
      <div className="px-4 py-1 bg-card border-t border-border flex items-center justify-between text-[8.5px] font-black uppercase tracking-[0.15em] text-muted-foreground shrink-0 h-6">
         <div className="flex items-center gap-2">
            <div className="w-1.5 h-1.5 rounded-full bg-status-success animate-pulse" />
            Ao Vivo • Monitor TV {activeModes.length > 1 && `(${activeTabIdx + 1}/${activeModes.length})`} • Escala: {zoomScale}%
         </div>
         <div>CARCONTROL ELITE MANAGEMENT</div>
      </div>
    </div>
  );
};

export default GestaoAVistaPage;
