import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { 
  Wrench, Users, DollarSign, Activity, Flag, FileSpreadsheet, 
  MessageSquareShare, Timer, Camera, Mic, Monitor, LogOut, 
  Sparkles, Shield, ChevronDown, Check, KeyRound, Radio
} from 'lucide-react';
import { useApp } from '@/contexts/AppContext';
import { useAuth } from '@/contexts/AuthContext';
import { useTheme } from '@/contexts/ThemeContext';
import { CloudSyncIndicator } from '@/components/layout/CloudSyncIndicator';
import { CarlosLaunchModal } from '@/components/carlos/CarlosLaunchModal';
import { GoogleDriveModal } from '@/components/settings/GoogleDriveModal';
import { MOBILE_TOOLS_CONFIG, MobileRoleCategory, MobileToolId } from '@/types/mobileTools';
import { MobileVendedorTool } from './tools/MobileVendedorTool';
import { MobileMecanicoTool } from './tools/MobileMecanicoTool';
import { MobileFinanceiroTool } from './tools/MobileFinanceiroTool';
import { MobileGestorTool } from './tools/MobileGestorTool';

export function MobileAppLayout() {
  const navigate = useNavigate();
  const { data } = useApp();
  const { user, logout } = useAuth();
  const { theme, toggleTheme } = useTheme();

  // Navigation State
  const [activeBottomNav, setActiveBottomNav] = useState<'hub' | 'vendedor' | 'mecanico' | 'financeiro' | 'gestor'>('hub');
  const [selectedRoleFilter, setSelectedRoleFilter] = useState<MobileRoleCategory>('todos');
  const [isLaunchModalOpen, setIsLaunchModalOpen] = useState(false);
  const [isDriveModalOpen, setIsDriveModalOpen] = useState(false);
  const [isUserMenuOpen, setIsUserMenuOpen] = useState(false);

  // Permissões do usuário atual
  const userAccess = user?.modulosAcesso || [
    'crm_leads', 'pos_venda', 'cotacao_proposta', 'checkin_rapido',
    'race_control_pista', 'timer_execucao', 'laudo_fotos', 'requisicao_pecas',
    'contas_pagar_receber', 'carlos_fin_lancador', 'saldos_bancarios', 'radar_gerencial'
  ];

  // Ferramentas visíveis
  const visibleTools = MOBILE_TOOLS_CONFIG.filter(tool => {
    const roleMatches = selectedRoleFilter === 'todos' || tool.category === selectedRoleFilter;
    const hasPermission = user?.perfil === 'admin' || userAccess.includes(tool.id);
    return roleMatches && hasPermission;
  });

  const handleOpenTool = (toolId: MobileToolId) => {
    if (['crm_leads', 'pos_venda', 'cotacao_proposta', 'checkin_rapido'].includes(toolId)) {
      setActiveBottomNav('vendedor');
    } else if (['race_control_pista', 'timer_execucao', 'laudo_fotos', 'requisicao_pecas'].includes(toolId)) {
      setActiveBottomNav('mecanico');
    } else if (['contas_pagar_receber', 'carlos_fin_lancador', 'saldos_bancarios'].includes(toolId)) {
      setActiveBottomNav('financeiro');
    } else if (['radar_gerencial', 'chaveiro_modulos'].includes(toolId)) {
      setActiveBottomNav('gestor');
    }
  };

  return (
    <div className="flex flex-col min-h-screen bg-background text-foreground select-none max-w-md mx-auto relative shadow-2xl border-x border-border/40">
      {/* HEADER COMPACTO MOBILE */}
      <header className="sticky top-0 z-40 bg-card/95 backdrop-blur-md border-b border-border px-4 py-3 flex items-center justify-between shadow-sm">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-primary to-amber-500 flex items-center justify-center text-white font-black text-sm shadow-md">
            C
          </div>
          <div>
            <h1 className="text-xs font-black tracking-tight leading-none text-foreground flex items-center gap-1">
              CAR<span className="text-primary">CONTROL</span>
              <span className="text-[9px] px-1.5 py-0.2 bg-primary/15 text-primary rounded-full font-black uppercase">POCKET</span>
            </h1>
            <p className="text-[10px] text-muted-foreground font-semibold mt-0.5">
              {user?.nome || 'Operador'} • <span className="uppercase text-primary font-bold">{user?.perfil || 'Usuário'}</span>
            </p>
          </div>
        </div>

        {/* Ações Rápidas do Topo */}
        <div className="flex items-center gap-1.5">
          {/* Botão de Gravação Carlos FIN */}
          <button
            onClick={() => setIsLaunchModalOpen(true)}
            className="p-2 bg-gradient-to-r from-orange-500 to-amber-500 text-white rounded-xl shadow-md hover:brightness-110 active:scale-90 transition-all flex items-center gap-1"
            title="Abrir FIN por Voz"
          >
            <Mic className="w-4 h-4" />
            <span className="text-[10px] font-black hidden sm:inline">FIN</span>
          </button>

          {/* Sincronização Google Drive */}
          <CloudSyncIndicator onOpenDriveModal={() => setIsDriveModalOpen(true)} />

          {/* Trocar para Modo Desktop */}
          <button
            onClick={() => navigate('/')}
            className="p-2 bg-secondary hover:bg-secondary/80 text-muted-foreground hover:text-foreground rounded-xl transition-colors"
            title="Alternar para Visão Desktop Completa"
          >
            <Monitor className="w-4 h-4" />
          </button>

          {/* Logout Rápido */}
          <button
            onClick={logout}
            className="p-2 bg-rose-500/10 hover:bg-rose-500/20 text-rose-500 rounded-xl transition-colors"
            title="Sair"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </header>

      {/* CORPO PRINCIPAL */}
      <main className="flex-1 p-3 overflow-y-auto">
        {/* VISTA 1: HUB DA CAIXA DE FERRAMENTAS */}
        {activeBottomNav === 'hub' && (
          <div className="space-y-4 pb-20">
            {/* Banner Boas-vindas e Modo de Trabalho */}
            <div className="p-4 bg-gradient-to-br from-card to-secondary border border-border rounded-3xl space-y-2 shadow-sm">
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-black uppercase tracking-widest text-primary flex items-center gap-1">
                  <Wrench className="w-3.5 h-3.5" /> Caixa de Ferramentas
                </span>
                <span className="text-[10px] font-bold text-muted-foreground">
                  {visibleTools.length} Ferramentas
                </span>
              </div>
              <h2 className="text-base font-black text-foreground">
                Pronto para a execução, {user?.nome?.split(' ')[0] || 'Técnico'}!
              </h2>
              <p className="text-xs text-muted-foreground leading-relaxed">
                Acesse suas ferramentas dedicadas de cotação, chão de oficina, controle financeiro ou funil de vendas.
              </p>
            </div>

            {/* Filtros Rápidos por Papel */}
            <div className="flex gap-1.5 overflow-x-auto pb-1 scrollbar-none">
              {[
                { id: 'todos', label: '🧰 Todas' },
                { id: 'vendedor', label: '💼 Vendedor / CRM' },
                { id: 'mecanico', label: '🔧 Mecânico / Pista' },
                { id: 'financeiro', label: '💰 Financeiro' },
                { id: 'gestor', label: '📊 Gestor' },
              ].map(f => (
                <button
                  key={f.id}
                  onClick={() => setSelectedRoleFilter(f.id as MobileRoleCategory)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap transition-all border ${
                    selectedRoleFilter === f.id
                      ? 'bg-primary text-white border-primary shadow-sm font-black'
                      : 'bg-card text-muted-foreground border-border hover:text-foreground'
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>

            {/* Grid da Caixa de Ferramentas */}
            <div className="grid grid-cols-2 gap-2.5">
              {visibleTools.map(tool => (
                <button
                  key={tool.id}
                  onClick={() => handleOpenTool(tool.id)}
                  className="p-3.5 bg-card hover:bg-secondary/40 border border-border hover:border-primary/40 rounded-2xl text-left space-y-2 shadow-sm active:scale-95 transition-all flex flex-col justify-between"
                >
                  <div className="flex items-center justify-between">
                    <div className={`w-9 h-9 rounded-xl flex items-center justify-center ${tool.bgColor} ${tool.color} border ${tool.borderColor}`}>
                      {tool.category === 'vendedor' && <Users className="w-4.5 h-4.5" />}
                      {tool.category === 'mecanico' && <Wrench className="w-4.5 h-4.5" />}
                      {tool.category === 'financeiro' && <DollarSign className="w-4.5 h-4.5" />}
                      {tool.category === 'gestor' && <Activity className="w-4.5 h-4.5" />}
                    </div>
                    <span className="text-[9px] font-black uppercase px-2 py-0.5 rounded-full bg-secondary text-muted-foreground">
                      {tool.category}
                    </span>
                  </div>

                  <div>
                    <h3 className="text-xs font-bold text-foreground leading-snug">
                      {tool.name}
                    </h3>
                    <p className="text-[10px] text-muted-foreground line-clamp-2 mt-0.5">
                      {tool.shortDesc}
                    </p>
                  </div>
                </button>
              ))}
            </div>
          </div>
        )}

        {/* VISTA 2: FERRAMENTA DO VENDEDOR */}
        {activeBottomNav === 'vendedor' && (
          <MobileVendedorTool />
        )}

        {/* VISTA 3: FERRAMENTA DO MECÂNICO */}
        {activeBottomNav === 'mecanico' && (
          <MobileMecanicoTool />
        )}

        {/* VISTA 4: FERRAMENTA DO FINANCEIRO */}
        {activeBottomNav === 'financeiro' && (
          <MobileFinanceiroTool onOpenCarlosLaunchModal={() => setIsLaunchModalOpen(true)} />
        )}

        {/* VISTA 5: FERRAMENTA DO GESTOR */}
        {activeBottomNav === 'gestor' && (
          <MobileGestorTool />
        )}
      </main>

      {/* BOTTOM NAVIGATION BAR (ESTILO APP NATIVO) */}
      <nav className="sticky bottom-0 z-40 bg-card/95 backdrop-blur-md border-t border-border px-2 py-2 flex items-center justify-around shadow-2xl">
        <button
          onClick={() => setActiveBottomNav('hub')}
          className={`flex flex-col items-center gap-1 py-1 px-2 rounded-xl transition-all ${
            activeBottomNav === 'hub' ? 'text-primary font-black scale-105' : 'text-muted-foreground hover:text-foreground'
          }`}
        >
          <Wrench className="w-4 h-4" />
          <span className="text-[10px]">Caixa</span>
        </button>

        <button
          onClick={() => setActiveBottomNav('vendedor')}
          className={`flex flex-col items-center gap-1 py-1 px-2 rounded-xl transition-all ${
            activeBottomNav === 'vendedor' ? 'text-primary font-black scale-105' : 'text-muted-foreground hover:text-foreground'
          }`}
        >
          <FileSpreadsheet className="w-4 h-4" />
          <span className="text-[10px]">Cotações</span>
        </button>

        <button
          onClick={() => setActiveBottomNav('mecanico')}
          className={`flex flex-col items-center gap-1 py-1 px-2 rounded-xl transition-all ${
            activeBottomNav === 'mecanico' ? 'text-amber-500 font-black scale-105' : 'text-muted-foreground hover:text-foreground'
          }`}
        >
          <Flag className="w-4 h-4" />
          <span className="text-[10px]">Pista</span>
        </button>

        <button
          onClick={() => setActiveBottomNav('financeiro')}
          className={`flex flex-col items-center gap-1 py-1 px-2 rounded-xl transition-all ${
            activeBottomNav === 'financeiro' ? 'text-emerald-500 font-black scale-105' : 'text-muted-foreground hover:text-foreground'
          }`}
        >
          <DollarSign className="w-4 h-4" />
          <span className="text-[10px]">Financeiro</span>
        </button>

        <button
          onClick={() => setActiveBottomNav('gestor')}
          className={`flex flex-col items-center gap-1 py-1 px-2 rounded-xl transition-all ${
            activeBottomNav === 'gestor' ? 'text-purple-500 font-black scale-105' : 'text-muted-foreground hover:text-foreground'
          }`}
        >
          <Activity className="w-4 h-4" />
          <span className="text-[10px]">Radar</span>
        </button>
      </nav>

      {/* MODAL DO CARLOS FIN */}
      <CarlosLaunchModal
        isOpen={isLaunchModalOpen}
        onClose={() => setIsLaunchModalOpen(false)}
      />

      {/* MODAL DO GOOGLE DRIVE */}
      <GoogleDriveModal
        isOpen={isDriveModalOpen}
        onClose={() => setIsDriveModalOpen(false)}
        onOpenCheckpoints={() => setIsDriveModalOpen(false)}
      />
    </div>
  );
}
