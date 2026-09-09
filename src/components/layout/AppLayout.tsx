import { useState, type ComponentType } from 'react';
import { Outlet, useNavigate, useLocation } from 'react-router-dom';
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

interface ShortcutItem {
  key: string;
  label: string;
  fullLabel: string;
  path: string;
  icon: ComponentType<{ className?: string }>;
}

const SHORTCUT_GROUPS: ShortcutItem[][] = [
  // Área 1: Comercial
  [
    { key: 'agenda', label: 'AGENDA', fullLabel: 'Agenda de Serviços', path: '/agenda', icon: Calendar },
    { key: 'crm', label: 'CRM', fullLabel: 'CRM / Funil Comercial', path: '/crm', icon: Users },
    { key: 'caixa', label: 'VENDA', fullLabel: 'Venda / Caixa (PDV)', path: '/caixa', icon: ShoppingCart },
    { key: 'pos-venda', label: 'POS VENDAS', fullLabel: 'Pós-Venda & Retenção', path: '/pos-venda', icon: CalendarClock },
  ],
  // Área 2: Operacional
  [
    { key: 'painel', label: 'Painel do Pátio', fullLabel: 'Painel do Pátio (Kanban)', path: '/', icon: Wrench },
    { key: 'checkin', label: 'OS', fullLabel: 'Ordem de Serviço (OS)', path: '/checkin', icon: ClipboardCheck },
    { key: 'estoque', label: 'Estoque', fullLabel: 'Estoque de Peças', path: '/estoque', icon: Package },
  ],
  // Área 3: BI
  [
    { key: 'gestao-a-vista', label: 'Modo TV Gestão', fullLabel: 'Modo TV Gestão à Vista', path: '/gestao-a-vista', icon: Monitor },
    { key: 'dashboard', label: 'Intelligence Hub', fullLabel: 'Intelligence Hub', path: '/dashboard', icon: LayoutDashboard },
    { key: 'financeiro', label: 'Financeiro e DRE', fullLabel: 'Financeiro e DRE', path: '/financeiro', icon: BarChart3 },
    { key: 'comercial', label: 'Comercial e Metas', fullLabel: 'Comercial e Metas', path: '/comercial', icon: TrendingUp },
  ],
  // Área 4: Ferramentas
  [
    { key: 'configuracoes', label: 'Configuração', fullLabel: 'Configuração', path: '/configuracoes', icon: Settings },
    { key: 'cadastros', label: 'Dados Cadastrais', fullLabel: 'Dados Cadastrais', path: '/cadastros', icon: Database },
  ]
];

export function AppLayout() {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [isLaunchModalOpen, setIsLaunchModalOpen] = useState(false);
  const [isDriveModalOpen, setIsDriveModalOpen] = useState(false);
  const [isCheckpointsModalOpen, setIsCheckpointsModalOpen] = useState(false);
  const navigate = useNavigate();
  const location = useLocation();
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
          {/* LADO ESQUERDO: Menu Mobile + Logo + Atalhos Categorizados por Área */}
          <div className="flex items-center gap-1.5 sm:gap-2.5 min-w-0 overflow-x-auto scrollbar-none py-0.5">
            <button
              onClick={() => setMobileOpen(true)}
              className="lg:hidden p-1.5 rounded-xl hover:bg-secondary text-foreground active:scale-95 transition-all flex-shrink-0"
              title="Abrir Menu de Navegação"
            >
              <Menu className="w-5 h-5" />
            </button>
            
            <h1 
              onClick={() => navigate('/')}
              className="text-sm font-black text-foreground tracking-tighter italic cursor-pointer mr-1 select-none flex-shrink-0"
            >
              CAR<span className="text-primary">CONTROL</span>
            </h1>

            {/* Ícones de Navegação Rápida Soltos Separados por '|' */}
            <div className="flex items-center gap-0.5 sm:gap-1 overflow-x-auto scrollbar-none py-0.5">
              {SHORTCUT_GROUPS.map((group, groupIdx) => (
                <div key={groupIdx} className="flex items-center gap-0.5 sm:gap-1 shrink-0">
                  {groupIdx > 0 && (
                    <span className="text-muted-foreground/40 font-bold px-1 select-none text-xs sm:text-sm">
                      |
                    </span>
                  )}
                  {group.map((item) => {
                    const IconComponent = item.icon;
                    const isActive = location.pathname === item.path;
                    return (
                      <button
                        key={item.key}
                        onClick={() => navigate(item.path)}
                        className={`p-1.5 sm:p-2 rounded-lg transition-colors flex-shrink-0 flex items-center gap-1.5 ${
                          isActive
                            ? 'bg-primary/15 text-primary font-bold'
                            : 'text-muted-foreground hover:bg-secondary hover:text-foreground'
                        }`}
                        title={item.fullLabel}
                      >
                        <IconComponent className="w-4 h-4 sm:w-5 sm:h-5" />
                      </button>
                    );
                  })}
                </div>
              ))}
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
        <div className="print:hidden">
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
        </div>
      </main>
    </div>
  );
}