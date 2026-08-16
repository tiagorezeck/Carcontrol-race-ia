"use client";

import { KanbanBoard } from '@/components/kanban/KanbanBoard';
import { CRMKanban } from '@/components/crm/CRMKanban';
import DashboardPage from '@/pages/DashboardPage';
import ComercialPage from '@/pages/ComercialPage';
import { 
  Maximize2, Clock, Users, Wrench, LayoutGrid, X, 
  Monitor, ChevronRight, ArrowLeft, BarChart3, 
  TrendingUp, LayoutDashboard, Copy, ExternalLink, Check, Play
} from 'lucide-react';
import { useState, useEffect, useMemo } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { toast } from 'sonner';

import type { ComponentType } from 'react';

type ModeKey = 'oficina' | 'crm' | 'dashboard' | 'comercial';

const MODULES: { id: ModeKey; label: string; icon: ComponentType<{ className?: string }>; color: string; desc: string }[] = [
  { id: 'oficina', label: 'Painel da Oficina', icon: Wrench, color: 'text-primary', desc: 'Acompanhamento do fluxo de serviços.' },
  { id: 'crm', label: 'Funil Comercial', icon: Users, color: 'text-blue-500', desc: 'Gestão de leads e oportunidades.' },
  { id: 'dashboard', label: 'Dashboard de Gestão', icon: LayoutDashboard, color: 'text-emerald-500', desc: 'Indicadores e saúde financeira.' },
  { id: 'comercial', label: 'Análise Comercial', icon: TrendingUp, color: 'text-amber-500', desc: 'Metas e performance de vendas.' },
];

const GestaoAVistaPage = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const [time, setTime] = useState(new Date());
  const [selectedModes, setSelectedModes] = useState<ModeKey[]>([]);
  const [activeTabIdx, setActiveTabIdx] = useState(0);
  
  const activeModes = useMemo(() => {
    const m = searchParams.get('modes');
    return m ? (m.split(',') as ModeKey[]) : [];
  }, [searchParams]);

  useEffect(() => {
    const timer = setInterval(() => setTime(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  const toggleFullScreen = () => {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen();
    } else if (document.exitFullscreen) {
      document.exitFullscreen();
    }
  };

  const toggleModeSelection = (id: ModeKey) => {
    setSelectedModes(prev => 
      prev.includes(id) ? prev.filter(m => m !== id) : [...prev, id]
    );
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

  const copyTerminalLink = () => {
    const url = window.location.href;
    navigator.clipboard.writeText(url);
    toast.success("Link do monitor copiado!");
  };

  // TELA DE CONFIGURAÇÃO
  if (activeModes.length === 0) {
    return (
      <div className="min-h-screen bg-background flex flex-col items-center justify-center p-6 text-foreground">
        <div className="max-w-4xl w-full space-y-10 animate-in fade-in zoom-in duration-500">
          <div className="text-center space-y-3">
            <div className="w-20 h-20 bg-primary/10 rounded-[2rem] flex items-center justify-center mx-auto mb-6">
              <Monitor className="w-10 h-10 text-primary" />
            </div>
            <h1 className="text-4xl font-black tracking-tight italic">GESTÃO À VISTA</h1>
            <p className="text-muted-foreground font-bold uppercase tracking-[0.2em] text-[10px]">
              Selecione os módulos que deseja exibir na TV/Monitor
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {MODULES.map((mod) => {
              const isSelected = selectedModes.includes(mod.id);
              return (
                <button 
                  key={mod.id}
                  onClick={() => toggleModeSelection(mod.id)}
                  className={`flex items-center gap-4 p-6 rounded-[2rem] border-2 transition-all text-left group shadow-sm ${
                    isSelected 
                      ? 'border-primary bg-primary/5 ring-4 ring-primary/5' 
                      : 'border-border bg-card hover:border-primary/30'
                  }`}
                >
                  <div className={`p-4 rounded-2xl ${isSelected ? 'bg-primary text-white' : 'bg-secondary text-muted-foreground group-hover:text-primary transition-colors'}`}>
                    <mod.icon className="w-6 h-6" />
                  </div>
                  <div className="flex-1">
                    <h3 className="font-black text-sm uppercase tracking-wider">{mod.label}</h3>
                    <p className="text-[10px] text-muted-foreground font-bold mt-1 leading-tight">{mod.desc}</p>
                  </div>
                  <div className={`w-6 h-6 rounded-full border-2 flex items-center justify-center transition-all ${isSelected ? 'bg-primary border-primary text-white' : 'border-border'}`}>
                    {isSelected && <Check className="w-4 h-4" />}
                  </div>
                </button>
              );
            })}
          </div>

          <div className="flex flex-col items-center gap-4 pt-6">
            <button 
              onClick={launchTerminal}
              className="w-full sm:w-80 py-5 bg-primary text-white rounded-[2rem] font-black tracking-[0.1em] shadow-2xl shadow-primary/30 hover:scale-[1.02] active:scale-95 transition-all flex items-center justify-center gap-3"
            >
              <Play className="w-5 h-5" /> LANÇAR MONITOR
            </button>
            <button onClick={() => navigate('/')} className="flex items-center gap-2 text-muted-foreground hover:text-foreground transition-colors font-bold text-[10px] uppercase tracking-widest">
              <ArrowLeft className="w-4 h-4" /> Voltar ao Sistema Principal
            </button>
          </div>
        </div>
      </div>
    );
  }

  const currentMode = activeModes[activeTabIdx];

  // TELA DO MONITOR ATIVO
  return (
    <div className="fixed inset-0 bg-background flex flex-col overflow-hidden">
      {/* Header do Monitor com Navegação de Abas */}
      <div className="flex items-center justify-between gap-4 px-6 py-4 border-b border-border bg-card shadow-sm z-50">
        <div className="flex items-center gap-6">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 bg-primary rounded-xl flex items-center justify-center shadow-lg shadow-primary/20">
              <Monitor className="w-4 h-4 text-white" />
            </div>
            <p className="text-sm font-black text-foreground italic tracking-tight hidden lg:block">
              CAR<span className="text-primary">CONTROL</span> MONITOR
            </p>
          </div>
          
          {/* Navegador de Abas Selecionadas */}
          {activeModes.length > 1 && (
            <div className="flex items-center bg-secondary/50 p-1 rounded-xl border border-border">
              {activeModes.map((mode, idx) => {
                const config = MODULES.find(m => m.id === mode);
                return (
                  <button
                    key={mode}
                    onClick={() => setActiveTabIdx(idx)}
                    className={`flex items-center gap-2 px-4 py-2 rounded-lg text-[10px] font-black uppercase tracking-widest transition-all ${
                      activeTabIdx === idx 
                        ? 'bg-card text-primary shadow-sm ring-1 ring-border' 
                        : 'text-muted-foreground hover:text-foreground'
                    }`}
                  >
                    {config && <config.icon className="w-3.5 h-3.5" />}
                    {config?.label}
                  </button>
                );
              })}
            </div>
          )}
        </div>

        <div className="flex items-center gap-6">
          <div className="text-right hidden md:block border-r border-border pr-6">
            <p className="text-lg font-black font-mono text-primary leading-none">
              {time.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit', second: '2-digit' })}
            </p>
          </div>
          <div className="flex gap-1.5">
            <button onClick={copyTerminalLink} className="p-2.5 rounded-xl bg-secondary text-muted-foreground hover:text-primary transition-all" title="Copiar Link"><Copy className="w-4 h-4" /></button>
            <button onClick={toggleFullScreen} className="p-2.5 rounded-xl bg-secondary text-muted-foreground hover:text-primary transition-all" title="Tela Cheia"><Maximize2 className="w-4 h-4" /></button>
            <button onClick={() => navigate('/gestao-a-vista')} className="p-2.5 rounded-xl bg-status-danger/10 text-status-danger hover:bg-status-danger hover:text-white transition-all"><X className="w-4 h-4" /></button>
          </div>
        </div>
      </div>

      {/* Área de Conteúdo Única (Tela Cheia) */}
      <div className="flex-1 overflow-auto p-6 bg-secondary/10">
        <div className="max-w-[1800px] mx-auto animate-in fade-in slide-in-from-bottom-2 duration-500 h-full">
           {currentMode === 'oficina' && <KanbanBoard isGestaoAVista />}
           {currentMode === 'crm' && <CRMKanban isGestaoAVista />}
           {currentMode === 'dashboard' && <DashboardPage />}
           {currentMode === 'comercial' && <ComercialPage />}
        </div>
      </div>

      {/* Rodapé do Monitor */}
      <div className="px-6 py-2 bg-card border-t border-border flex items-center justify-between text-[9px] font-black uppercase tracking-[0.2em] text-muted-foreground">
         <div className="flex items-center gap-2">
            <div className="w-1.5 h-1.5 rounded-full bg-status-success animate-pulse" />
            Transmissão ao Vivo • Monitor Ativo
         </div>
         <div>CARCONTROL ELITE MANAGEMENT SYSTEM</div>
      </div>
    </div>
  );
};

export default GestaoAVistaPage;