import { NavLink, useLocation } from 'react-router-dom';
import {
  Wrench, ClipboardCheck, DollarSign, Database,
  Settings, CalendarClock, Calendar, Package, Users,
  PieChart, ListChecks, Radio, Megaphone
} from 'lucide-react';
import { useState, useMemo } from 'react';
import { useApp } from '@/contexts/AppContext';
import { useAuth } from '@/contexts/AuthContext';
import { Brand } from './Brand';

const navGroups = [
  {
    label: '📊 Inteligência',
    items: [
      { key: 'dashboard', path: '/dashboard', label: 'Intelligence Hub', icon: PieChart },
      { key: 'satelite', path: '/satelite', label: 'Race Control', icon: Radio },
    ]
  },
  {
    label: '🏭 Operação',
    items: [
      { key: 'painel', path: '/', label: 'Painel do Pátio', icon: Wrench },
      { key: 'performance', path: '/performance', label: 'Tarefas Diárias', icon: ListChecks },
      { key: 'agenda', path: '/agenda', label: 'Agenda', icon: Calendar },
      { key: 'checkin', path: '/checkin', label: 'Ordem de Serviço', icon: ClipboardCheck },
    ]
  },
  {
    label: '💰 Financeiro',
    items: [
      { key: 'caixa', path: '/caixa', label: 'Caixa e Vendas', icon: DollarSign },
      { key: 'estoque', path: '/estoque', label: 'Estoque de Peças', icon: Package },
    ]
  },
  {
    label: '🤝 Comercial',
    items: [
      { key: 'crm', path: '/crm', label: 'Gestão & Operação', icon: Users },
      { key: 'pos-venda', path: '/pos-venda', label: 'Pós-Venda', icon: CalendarClock },
      { key: 'marketing', path: '/marketing', label: 'Marketing & Tráfego', icon: Megaphone },
    ]
  },
  {
    label: '⚙️ Sistema',
    items: [
      { key: 'cadastros', path: '/cadastros', label: 'Cadastros', icon: Database },
      { key: 'configuracoes', path: '/configuracoes', label: 'Configurações', icon: Settings },
    ]
  }
];

interface AppSidebarProps {
  onNavigate?: () => void;
  isMobileDrawer?: boolean;
}

export function AppSidebar({ onNavigate, isMobileDrawer = false }: AppSidebarProps) {
  const location = useLocation();
  const { data } = useApp();
  const { hasPermission } = useAuth();
  const [isHovered, setIsHovered] = useState(false);

  const isExpanded = isMobileDrawer || isHovered;
  const modulosAtivos = data.configuracoesInterface?.modulosAtivos || [];

  const filteredGroups = useMemo(() => {
    return navGroups.map(group => ({
      ...group,
      items: group.items.filter(item => {
        // Mapeamento de chaves de permissão
        const permKey = item.key === 'performance' ? 'painel' : item.key;
        return modulosAtivos.includes(permKey) && hasPermission(permKey);
      })
    })).filter(group => group.items.length > 0);
  }, [modulosAtivos, hasPermission]);

  const handleNav = () => {
    onNavigate?.();
  };

  return (
    <aside 
      onMouseEnter={() => !isMobileDrawer && setIsHovered(true)}
      onMouseLeave={() => !isMobileDrawer && setIsHovered(false)}
      className={`bg-sidebar flex flex-col border-r border-sidebar-border h-screen sticky top-0 z-50 transition-all duration-300 ease-in-out ${
        isExpanded ? 'w-64' : 'w-[72px]'
      }`}
    >
      <div className="p-4 border-b border-sidebar-border overflow-hidden h-[64px] flex items-center shrink-0 justify-between">
        {isExpanded ? (
          <Brand className="scale-90 origin-left animate-in fade-in duration-300" />
        ) : (
          <div className="w-9 h-9 bg-primary rounded-lg flex items-center justify-center flex-shrink-0 glow-orange mx-auto">
            <Wrench className="w-4 h-4 text-primary-foreground" />
          </div>
        )}
      </div>

      <nav className="flex-1 p-2 space-y-3 overflow-y-auto overflow-x-hidden scrollbar-thin">
        {filteredGroups.map(group => (
          <div key={group.label} className="space-y-0.5">
            {isExpanded && (
              <p className="px-3 text-[10px] font-black text-muted-foreground/60 uppercase tracking-widest mb-1 animate-in fade-in slide-in-from-left-1">
                {group.label}
              </p>
            )}
            {!isExpanded && <div className="h-px bg-sidebar-border/50 mx-2 mb-1" />}
            
            {group.items.map(item => {
              const isActive = (location.pathname + location.search) === item.path;
              return (
                <NavLink
                  key={item.path}
                  to={item.path}
                  onClick={handleNav}
                  className={`flex items-center gap-3 px-3 py-2 rounded-xl text-[13px] font-medium transition-all group/item ${
                    isActive
                      ? 'bg-primary text-white shadow-md shadow-primary/20 font-bold'
                      : 'text-sidebar-foreground hover:bg-sidebar-accent hover:text-sidebar-accent-foreground'
                  }`}
                >
                  <item.icon size={18} className={`flex-shrink-0 transition-transform ${isActive ? 'scale-110' : 'group-hover/item:scale-110'}`} />
                  <span className={`transition-opacity duration-300 whitespace-nowrap font-bold ${isExpanded ? 'opacity-100' : 'opacity-0 hidden'}`}>
                    {item.label}
                  </span>
                </NavLink>
              );
            })}
          </div>
        ))}
      </nav>

      <div className="p-3 border-t border-sidebar-border overflow-hidden shrink-0">
        <div className={`text-[9px] text-sidebar-foreground/60 text-center transition-opacity duration-300 ${isExpanded ? 'opacity-100' : 'opacity-0'} font-black tracking-widest whitespace-nowrap`}>
          CARCONTROL v2.0
        </div>
        {!isExpanded && <div className="text-[7px] font-black text-primary text-center">v2.0</div>}
      </div>
    </aside>
  );
}