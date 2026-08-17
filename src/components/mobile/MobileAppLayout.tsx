import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { 
  Wrench, Users, DollarSign, Activity, Flag, FileSpreadsheet, 
  MessageSquareShare, Timer, Camera, Mic, Monitor, LogOut, 
  Sparkles, Shield, ChevronDown, Check, KeyRound, Radio, PenTool
} from 'lucide-react';
import { useApp } from '@/contexts/AppContext';
import { useAuth } from '@/contexts/AuthContext';
import { useTheme } from '@/contexts/ThemeContext';
import { CloudSyncIndicator } from '@/components/layout/CloudSyncIndicator';
import { CarlosLaunchModal } from '@/components/carlos/CarlosLaunchModal';
import { GoogleDriveModal } from '@/components/settings/GoogleDriveModal';
import { DigitalSignatureModal } from '@/components/ui/DigitalSignatureModal';
import { MOBILE_TOOLS_CONFIG, MobileRoleCategory, MobileToolId } from '@/types/mobileTools';
import { MobileVendedorTool } from './tools/MobileVendedorTool';
import { MobileMecanicoTool } from './tools/MobileMecanicoTool';
import { MobileFinanceiroTool } from './tools/MobileFinanceiroTool';
import { MobileGestorTool } from './tools/MobileGestorTool';

export function MobileAppLayout() {
  const navigate = useNavigate();
  const { data } = useApp();
  const { user, logout, hasMobilePermission } = useAuth();
  const { theme, toggleTheme } = useTheme();

  // Navigation State — Auto-default based on role
  const getDefaultTab = (): 'hub' | 'vendedor' | 'mecanico' | 'financeiro' | 'gestor' => {
    if (user?.perfil === 'mecanico') return 'mecanico';
    if (user?.perfil === 'caixa') return 'vendedor';
    return 'hub';
  };

  const [activeBottomNav, setActiveBottomNav] = useState<'hub' | 'vendedor' | 'mecanico' | 'financeiro' | 'gestor'>(getDefaultTab());
  const [selectedRoleFilter, setSelectedRoleFilter] = useState<MobileRoleCategory>('todos');
  const [isLaunchModalOpen, setIsLaunchModalOpen] = useState(false);
  const [isDriveModalOpen, setIsDriveModalOpen] = useState(false);
  const [isSignatureModalOpen, setIsSignatureModalOpen] = useState(false);
  const [isUserMenuOpen, setIsUserMenuOpen] = useState(false);

  // Mapeamento preciso de ID de ferramenta para módulo de permissão
  const checkToolPermission = (toolId: MobileToolId) => {
    if (!user) return false;
    if (user.perfil === 'admin') return true;

    switch (toolId) {
      case 'crm_leads': return hasMobilePermission('crm');
      case 'pos_venda': return hasMobilePermission('pos-venda');
      case 'cotacao_proposta': return hasMobilePermission('checkin') || hasMobilePermission('comercial');
      case 'checkin_rapido': return hasMobilePermission('checkin');
      case 'race_control_pista': return hasMobilePermission('satelite');
      case 'timer_execucao': return hasMobilePermission('satelite') || hasMobilePermission('checkin');
      case 'laudo_fotos': return hasMobilePermission('checkin') || hasMobilePermission('satelite');
      case 'requisicao_pecas': return hasMobilePermission('estoque') || hasMobilePermission('satelite');
      case 'contas_pagar_receber': return hasMobilePermission('financeiro');
      case 'carlos_fin_lancador': return hasMobilePermission('financeiro') || hasMobilePermission('caixa');
      case 'saldos_bancarios': return hasMobilePermission('financeiro');
      case 'radar_gerencial': return hasMobilePermission('dashboard');
      case 'chaveiro_modulos': return user.perfil === 'admin' || user.perfil === 'gerente';
      default: return true;
    }
  };

  // Ferramentas visíveis
  const visibleTools = MOBILE_TOOLS_CONFIG.filter(tool => {
    const roleMatches = selectedRoleFilter === 'todos' || tool.category === selectedRoleFilter;
    const hasPerm = checkToolPermission(tool.id);
    return roleMatches && hasPerm;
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

  // Verificação de visibilidade das abas inferiores
  const canAccessVendedor = hasMobilePermission('crm') || hasMobilePermission('comercial') || hasMobilePermission('caixa') || hasMobilePermission('checkin');
  const canAccessMecanico = hasMobilePermission('satelite') || hasMobilePermission('checkin') || hasMobilePermission('agenda');
  const canAccessFinanceiro = hasMobilePermission('financeiro') || hasMobilePermission('caixa');
  const canAccessGestor = hasMobilePermission('dashboard') || user?.perfil === 'admin' || user?.perfil === 'gerente';

  return (
    <div className="flex flex-col min-h-screen bg-background text-foreground select-none w-full md:max-w-2xl lg:max-w-4xl mx-auto relative shadow-2xl md:border-x md:border-border/40">
      {/* HEADER COMPACTO MOBILE & TABLET */}
      <header className="sticky top-0 z-40 bg-card/95 backdrop-blur-md border-b border-border px-4 py-3 flex items-center justify-between shadow-sm">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-primary to-amber-500 flex items-center justify-center text-white font-black text-sm shadow-md">
            C
          </div>
          <div>
            <h1 className="text-xs sm:text-sm font-black tracking-tight leading-none text-foreground flex items-center gap-1">
              CAR<span className="text-primary">CONTROL</span>
              <span className="text-[9px] px-1.5 py-0.2 bg-primary/15 text-primary rounded-full font-black uppercase">POCKET / TABLET</span>
            </h1>
            <p className="text-[10px] text-muted-foreground font-semibold mt-0.5">
              {user?.nome || 'Operador'} • <span className="uppercase text-primary font-bold">{user?.perfil || 'Usuário'}</span>
            </p>
          </div>
        </div>

        {/* Ações Rápidas do Topo */}
        <div className="flex items-center gap-1.5">
          {/* Botão de Assinatura Digital */}
          <button
            onClick={() => setIsSignatureModalOpen(true)}
            className="p-2 sm:px-3 sm:py-1.5 bg-primary text-white rounded-xl shadow-md hover:brightness-110 active:scale-90 transition-all flex items-center gap-1.5 cursor-pointer"
            title="Abrir Assinatura Digital de Propostas e Termos"
          >
            <PenTool className="w-4 h-4" />
            <span className="text-xs font-black hidden sm:inline">Assinar</span>
          </button>

          {/* Botão de Gravação Carlos FIN */}
          {canAccessFinanceiro && (
            <button
              onClick={() => setIsLaunchModalOpen(true)}
              className="p-2 sm:px-3 sm:py-1.5 bg-gradient-to-r from-orange-500 to-amber-500 text-white rounded-xl shadow-md hover:brightness-110 active:scale-90 transition-all flex items-center gap-1.5 cursor-pointer"
              title="Abrir FIN por Voz"
            >
              <Mic className="w-4 h-4" />
              <span className="text-xs font-black hidden sm:inline">FIN Lançador</span>
            </button>
          )}

          {/* Sincronização Google Drive */}
          <CloudSyncIndicator onOpenDriveModal={() => setIsDriveModalOpen(true)} />

          {/* Trocar para Modo Desktop */}
          <button
            onClick={() => navigate('/')}
            className="p-2 bg-secondary hover:bg-secondary/80 text-muted-foreground hover:text-foreground rounded-xl transition-colors cursor-pointer"
            title="Alternar para Visão Desktop Completa"
          >
            <Monitor className="w-4 h-4" />
          </button>

          {/* Logout Rápido */}
          <button
            onClick={logout}
            className="p-2 bg-rose-500/10 hover:bg-rose-500/20 text-rose-500 rounded-xl transition-colors cursor-pointer"
            title="Sair"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </header>

      {/* CORPO PRINCIPAL */}
      <main className="flex-1 p-3 sm:p-4 overflow-y-auto">
        {/* VISTA 1: HUB DA CAIXA DE FERRAMENTAS */}
        {activeBottomNav === 'hub' && (
          <div className="space-y-4 pb-20">
            {/* Banner Boas-vindas e Modo de Trabalho */}
            <div className="p-4 sm:p-5 bg-gradient-to-br from-card to-secondary border border-border rounded-3xl space-y-2 shadow-sm">
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-black uppercase tracking-widest text-primary flex items-center gap-1">
                  <Wrench className="w-3.5 h-3.5" /> Caixa de Ferramentas
                </span>
                <span className="text-[10px] font-bold text-muted-foreground">
                  {visibleTools.length} Ferramentas Habilitadas
                </span>
              </div>
              <h2 className="text-base sm:text-lg font-black text-foreground">
                Pronto para a execução, {user?.nome?.split(' ')[0] || 'Técnico'}!
              </h2>
              <p className="text-xs text-muted-foreground leading-relaxed">
                Acesse suas ferramentas dedicadas de cotação, chão de oficina, controle financeiro ou funil de vendas conforme seu perfil.
              </p>
            </div>

            {/* Filtros Rápidos por Papel */}
            <div className="flex gap-1.5 overflow-x-auto pb-1 scrollbar-none">
              {[
                { id: 'todos', label: '🧰 Todas' },
                ...(canAccessVendedor ? [{ id: 'vendedor', label: '💼 Vendedor / CRM' }] : []),
                ...(canAccessMecanico ? [{ id: 'mecanico', label: '🔧 Mecânico / Pista' }] : []),
                ...(canAccessFinanceiro ? [{ id: 'financeiro', label: '💰 Financeiro' }] : []),
                ...(canAccessGestor ? [{ id: 'gestor', label: '📊 Gestor' }] : []),
              ].map(f => (
                <button
                  key={f.id}
                  onClick={() => setSelectedRoleFilter(f.id as MobileRoleCategory)}
                  className={`px-3.5 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap transition-all border cursor-pointer ${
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
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
              {visibleTools.map(tool => (
                <button
                  key={tool.id}
                  onClick={() => handleOpenTool(tool.id)}
                  className="p-4 bg-card hover:bg-secondary/40 border border-border hover:border-primary/40 rounded-2xl text-left space-y-2.5 shadow-sm active:scale-95 transition-all flex flex-col justify-between cursor-pointer"
                >
                  <div className="flex items-center justify-between">
                    <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${tool.bgColor} ${tool.color} border ${tool.borderColor}`}>
                      {tool.category === 'vendedor' && <Users className="w-5 h-5" />}
                      {tool.category === 'mecanico' && <Wrench className="w-5 h-5" />}
                      {tool.category === 'financeiro' && <DollarSign className="w-5 h-5" />}
                      {tool.category === 'gestor' && <Activity className="w-5 h-5" />}
                    </div>
                    <span className="text-[9px] font-black uppercase px-2 py-0.5 rounded-full bg-secondary text-muted-foreground">
                      {tool.category}
                    </span>
                  </div>

                  <div>
                    <h3 className="text-xs sm:text-sm font-bold text-foreground leading-snug">
                      {tool.name}
                    </h3>
                    <p className="text-[11px] text-muted-foreground line-clamp-2 mt-0.5">
                      {tool.shortDesc}
                    </p>
                  </div>
                </button>
              ))}
            </div>
          </div>
        )}

        {/* VISTA 2: FERRAMENTA DO VENDEDOR */}
        {activeBottomNav === 'vendedor' && canAccessVendedor && (
          <MobileVendedorTool />
        )}

        {/* VISTA 3: FERRAMENTA DO MECÂNICO */}
        {activeBottomNav === 'mecanico' && canAccessMecanico && (
          <MobileMecanicoTool />
        )}

        {/* VISTA 4: FERRAMENTA DO FINANCEIRO */}
        {activeBottomNav === 'financeiro' && canAccessFinanceiro && (
          <MobileFinanceiroTool onOpenCarlosLaunchModal={() => setIsLaunchModalOpen(true)} />
        )}

        {/* VISTA 5: FERRAMENTA DO GESTOR */}
        {activeBottomNav === 'gestor' && canAccessGestor && (
          <MobileGestorTool />
        )}
      </main>

      {/* BOTTOM NAVIGATION BAR (ESTILO APP NATIVO) */}
      <nav className="sticky bottom-0 z-40 bg-card/95 backdrop-blur-md border-t border-border px-2 py-2 flex items-center justify-around shadow-2xl">
        <button
          onClick={() => setActiveBottomNav('hub')}
          className={`flex flex-col items-center gap-1 py-1 px-2.5 rounded-xl transition-all cursor-pointer ${
            activeBottomNav === 'hub' ? 'text-primary font-black scale-105' : 'text-muted-foreground hover:text-foreground'
          }`}
        >
          <Wrench className="w-4.5 h-4.5" />
          <span className="text-[10px]">Caixa</span>
        </button>

        {canAccessVendedor && (
          <button
            onClick={() => setActiveBottomNav('vendedor')}
            className={`flex flex-col items-center gap-1 py-1 px-2.5 rounded-xl transition-all cursor-pointer ${
              activeBottomNav === 'vendedor' ? 'text-primary font-black scale-105' : 'text-muted-foreground hover:text-foreground'
            }`}
          >
            <FileSpreadsheet className="w-4.5 h-4.5" />
            <span className="text-[10px]">Cotações</span>
          </button>
        )}

        {canAccessMecanico && (
          <button
            onClick={() => setActiveBottomNav('mecanico')}
            className={`flex flex-col items-center gap-1 py-1 px-2.5 rounded-xl transition-all cursor-pointer ${
              activeBottomNav === 'mecanico' ? 'text-amber-500 font-black scale-105' : 'text-muted-foreground hover:text-foreground'
            }`}
          >
            <Flag className="w-4.5 h-4.5" />
            <span className="text-[10px]">Pista</span>
          </button>
        )}

        {canAccessFinanceiro && (
          <button
            onClick={() => setActiveBottomNav('financeiro')}
            className={`flex flex-col items-center gap-1 py-1 px-2.5 rounded-xl transition-all cursor-pointer ${
              activeBottomNav === 'financeiro' ? 'text-emerald-500 font-black scale-105' : 'text-muted-foreground hover:text-foreground'
            }`}
          >
            <DollarSign className="w-4.5 h-4.5" />
            <span className="text-[10px]">Financeiro</span>
          </button>
        )}

        {canAccessGestor && (
          <button
            onClick={() => setActiveBottomNav('gestor')}
            className={`flex flex-col items-center gap-1 py-1 px-2.5 rounded-xl transition-all cursor-pointer ${
              activeBottomNav === 'gestor' ? 'text-purple-500 font-black scale-105' : 'text-muted-foreground hover:text-foreground'
            }`}
          >
            <Activity className="w-4.5 h-4.5" />
            <span className="text-[10px]">Radar</span>
          </button>
        )}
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

      {/* MODAL DE ASSINATURA DIGITAL */}
      <DigitalSignatureModal
        isOpen={isSignatureModalOpen}
        initialType="termo"
        onClose={() => setIsSignatureModalOpen(false)}
      />
    </div>
  );
}
