import { useState, type ComponentType } from 'react';
import { Outlet, useNavigate } from 'react-router-dom';
import { AppSidebar } from './AppSidebar';
import { NotificationBell } from './NotificationBell';
import { CloudSyncIndicator } from './CloudSyncIndicator';
import { CarlosWidget } from '@/components/carlos/CarlosWidget';
import { CarlosLaunchModal } from '@/components/carlos/CarlosLaunchModal';
import { GoogleDriveModal } from '@/components/settings/GoogleDriveModal';
import { CheckpointsModal } from '@/components/settings/CheckpointsModal';
import { 
  Menu, ShoppingCart, Calendar, ClipboardCheck, Package, 
  BarChart3, TrendingUp, Database, Monitor, User, LogOut, ChevronDown, Sun, Moon, Mic, Sparkles, Radio, Maximize2, Smartphone, LayoutDashboard, Wrench, Users, Settings, CalendarClock
} from 'lucide-react';
import { useApp } from '@/contexts/AppContext';
import { useAuth } from '@/contexts/AuthContext';
import { useTheme } from '@/contexts/ThemeContext';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

const ATALHO_MAP: Record<string, { icon: ComponentType<{ className?: string }>; path: string; label: string }> = {
  caixa: { icon: ShoppingCart, path: '/caixa', label: 'Venda / Caixa (PDV)' },
  agenda: { icon: Calendar, path: '/agenda', label: 'Agenda de Serviços' },
  checkin: { icon: ClipboardCheck, path: '/checkin', label: 'Ordem de Serviço (OS)' },
  estoque: { icon: Package, path: '/estoque', label: 'Estoque de Peças' },
  'gestao-a-vista': { icon: Monitor, path: '/gestao-a-vista', label: 'Modo TV / Gestão à Vista' },
  painel: { icon: Wrench, path: '/', label: 'Kanban do Pátio' },
  crm: { icon: Users, path: '/crm', label: 'CRM / Funil Comercial' },
  dashboard: { icon: LayoutDashboard, path: '/dashboard', label: 'Intelligence Hub' },
  satelite: { icon: Radio, path: '/satelite', label: 'Race Control' },
  comercial: { icon: TrendingUp, path: '/comercial', label: 'Comercial & Metas' },
  'pos-venda': { icon: CalendarClock, path: '/pos-venda', label: 'Pós-Venda & Retenção' },
  financeiro: { icon: BarChart3, path: '/financeiro', label: 'Financeiro & DRE' },
  cadastros: { icon: Database, path: '/cadastros', label: 'Cadastros Gerais' },
  configuracoes: { icon: Settings, path: '/configuracoes', label: 'Configurações' },
};

export function AppLayout() {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [isLaunchModalOpen, setIsLaunchModalOpen] = useState(false);
  const [isDriveModalOpen, setIsDriveModalOpen] = useState(false);
  const [isCheckpointsModalOpen, setIsCheckpointsModalOpen] = useState(false);
  const navigate = useNavigate();
  const { data } = useApp();
  const { user, logout } = useAuth();
  const { theme, toggleTheme } = useTheme();

  const toggleFullscreen = () => {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen().catch(() => {});
    } else if (document.exitFullscreen) {
      document.exitFullscreen().catch(() => {});
    }
  };

  const atalhosAtivos = (data.configuracoesInterface?.atalhosCabecalho && data.configuracoesInterface.atalhosCabecalho.length > 0)
    ? data.configuracoesInterface.atalhosCabecalho
    : ['caixa', 'agenda', 'checkin', 'estoque', 'gestao-a-vista'];

  return (
    <div className="flex h-screen bg-background overflow-hidden print:block print:h-auto">
      {/* Desktop sidebar container */}
      <div className="hidden lg:block w-[72px] flex-shrink-0 print:hidden">
        <AppSidebar />
      </div>

      {/* Mobile overlay */}
      {mobileOpen && (
        <div className="fixed inset-0 z-[60] lg:hidden print:hidden">
          <div className="absolute inset-0 bg-background/80 backdrop-blur-sm" onClick={() => setMobileOpen(false)} />
          <div className="relative z-[70] w-72 h-full animate-in slide-in-from-left duration-200">
            <AppSidebar onNavigate={() => setMobileOpen(false)} isMobileDrawer={true} />
          </div>
        </div>
      )}

      <main className="flex-1 flex flex-col min-w-0 overflow-hidden">
        {/* Header (Fixo no topo) */}
        <header className="flex items-center justify-between gap-2 px-3 sm:px-4 py-2 border-b border-border bg-card z-30 print:hidden flex-shrink-0 min-h-[52px]">
          {/* LADO ESQUERDO: Menu Mobile + Logo + Ícones Dinâmicos do Menu Superior */}
          <div className="flex items-center gap-1.5 sm:gap-2 min-w-0">
            <button
              onClick={() => setMobileOpen(true)}
              className="lg:hidden p-1.5 rounded-xl hover:bg-secondary text-foreground active:scale-95 transition-all flex-shrink-0"
              title="Abrir Menu de Navegação"
            >
              <Menu className="w-5 h-5" />
            </button>
            
            <h1 
              onClick={() => navigate('/')}
              className="text-sm font-black text-foreground tracking-tighter italic cursor-pointer mr-1 sm:mr-2 select-none flex-shrink-0"
            >
              CAR<span className="text-primary">CONTROL</span>
            </h1>

            {/* Ícones de Navegação Rápida Personalizáveis */}
            <div className="flex items-center gap-0.5 sm:gap-1 overflow-x-auto scrollbar-none py-0.5 max-w-[280px] sm:max-w-[480px] md:max-w-none">
              {atalhosAtivos.map(key => {
                const atalho = ATALHO_MAP[key];
                if (!atalho) return null;
                const IconComponent = atalho.icon;
                return (
                  <button
                    key={key}
                    onClick={() => navigate(atalho.path)}
                    className="p-1.5 sm:p-2 rounded-lg hover:bg-secondary text-muted-foreground hover:text-primary transition-colors flex-shrink-0"
                    title={atalho.label}
                  >
                    <IconComponent className="w-4 h-4 sm:w-5 sm:h-5" />
                  </button>
                );
              })}
            </div>
          </div>

          {/* AO MEIO: Race Control e FIN */}
          <div className="flex items-center justify-center gap-1.5 sm:gap-2">
            {/* Botão Race Control */}
            <button
              onClick={() => navigate('/satelite')}
              className="flex items-center gap-1 sm:gap-1.5 px-2.5 sm:px-3.5 py-1 sm:py-1.5 bg-slate-950 border border-amber-500/50 text-amber-400 font-extrabold text-[11px] sm:text-xs rounded-full shadow-md hover:bg-slate-900 active:scale-95 transition-all whitespace-nowrap"
              title="Abrir Race Control"
            >
              <Radio className="w-3.5 h-3.5 animate-pulse text-amber-400" />
              <span>Race Control</span>
            </button>

            {/* Botão FIN */}
            <button
              onClick={() => setIsLaunchModalOpen(true)}
              className="flex items-center gap-1 sm:gap-1.5 px-2.5 sm:px-3.5 py-1 sm:py-1.5 bg-gradient-to-r from-orange-500 to-amber-500 text-white font-black text-[11px] sm:text-xs rounded-full shadow-md hover:brightness-110 active:scale-95 transition-all whitespace-nowrap"
              title="Abrir FIN para ditar lançamento"
            >
              <Mic className="w-3.5 h-3.5" />
              <span>FIN</span>
            </button>
          </div>

          {/* LADO DIREITO: Sincronização, Notificação, Tema, Fullscreen e Usuário */}
          <div className="flex items-center gap-1 sm:gap-2">
            {/* Indicador Discreto de Nuvem / Sincronização Google Drive */}
            <CloudSyncIndicator onOpenDriveModal={() => setIsDriveModalOpen(true)} />

            <NotificationBell />
            
            {/* Alternador de Tema */}
            <button
              onClick={toggleTheme}
              className="p-1.5 sm:p-2 rounded-lg hover:bg-secondary text-muted-foreground transition-colors"
              title={theme === 'dark' ? 'Mudar para Modo Claro' : 'Mudar para Modo Escuro'}
            >
              {theme === 'dark' ? <Sun className="w-4 h-4 sm:w-5 sm:h-5" /> : <Moon className="w-4 h-4 sm:w-5 sm:h-5" />}
            </button>

            {/* Tela Inteira */}
            <button
              onClick={toggleFullscreen}
              className="p-1.5 sm:p-2 rounded-lg hover:bg-secondary text-muted-foreground transition-colors hidden sm:inline-flex"
              title="Tela Cheia / Maximizar"
            >
              <Maximize2 className="w-4 h-4 sm:w-5 sm:h-5" />
            </button>

            {/* Menu de Usuário */}
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <button className="flex items-center gap-2 pl-1.5 py-1 pr-1 rounded-full border border-border bg-secondary/30 hover:bg-secondary transition-all outline-none">
                  <div className="w-7 h-7 sm:w-8 sm:h-8 rounded-full bg-primary flex items-center justify-center text-white">
                    <User className="w-4 h-4" />
                  </div>
                  <div className="hidden md:block text-left mr-1">
                    <p className="text-[10px] font-black text-foreground leading-none">{user?.nome}</p>
                    <p className="text-[8px] font-bold text-muted-foreground uppercase tracking-widest mt-0.5">{user?.perfil}</p>
                  </div>
                  <ChevronDown className="w-3.5 h-3.5 text-muted-foreground mr-1" />
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-56 rounded-2xl border-border shadow-2xl p-2">
                <DropdownMenuLabel className="px-3 py-2 text-xs font-black uppercase tracking-widest text-muted-foreground">Sessão Ativa</DropdownMenuLabel>
                <DropdownMenuSeparator />
                <DropdownMenuItem onClick={() => navigate('/configuracoes')} className="rounded-xl p-3 cursor-pointer group">
                  <div className="flex items-center gap-3">
                    <div className="p-2 bg-secondary rounded-lg group-hover:bg-primary/10 group-hover:text-primary transition-colors">
                      <User className="w-4 h-4" />
                    </div>
                    <div>
                      <p className="text-sm font-bold text-foreground">Meu Perfil</p>
                      <p className="text-[10px] text-muted-foreground">Configurações de acesso</p>
                    </div>
                  </div>
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem onClick={logout} className="rounded-xl p-3 cursor-pointer group text-status-danger hover:bg-status-danger/10">
                  <div className="flex items-center gap-3">
                    <div className="p-2 bg-status-danger/10 rounded-lg group-hover:bg-status-danger group-hover:text-white transition-colors">
                      <LogOut className="w-4 h-4" />
                    </div>
                    <span className="text-sm font-bold">Sair do Sistema</span>
                  </div>
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </header>

        {/* ÁREA DE CONTEÚDO */}
        <div className="flex-1 overflow-x-auto overflow-y-auto scrollbar-thin p-4 lg:p-6 print:p-0">
          <Outlet />
        </div>
        <CarlosWidget />
        <CarlosLaunchModal 
          isOpen={isLaunchModalOpen} 
          onClose={() => setIsLaunchModalOpen(false)} 
        />
        <GoogleDriveModal 
          isOpen={isDriveModalOpen} 
          onClose={() => setIsDriveModalOpen(false)} 
          onOpenCheckpoints={() => {
            setIsDriveModalOpen(false);
            setIsCheckpointsModalOpen(true);
          }}
        />
        <CheckpointsModal 
          isOpen={isCheckpointsModalOpen} 
          onClose={() => setIsCheckpointsModalOpen(false)} 
        />
      </main>
    </div>
  );
}