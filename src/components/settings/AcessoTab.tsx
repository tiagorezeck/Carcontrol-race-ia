"use client";

import { ShieldCheck, Check, Wrench, Calendar, ClipboardCheck, DollarSign, Package, Users, TrendingUp, CalendarClock, BarChart3, LayoutDashboard, Database, Settings, Radio, Layers, Smartphone, RotateCcw, Sparkles, Monitor, ShoppingCart, Megaphone } from 'lucide-react';
import { useApp } from '@/contexts/AppContext';
import { useAuth } from '@/contexts/AuthContext';
import type { PerfilUsuario } from '@/types/mecanicaflow';
import { toast } from 'sonner';

export const ATALHOS_CABECALHO_CONFIG = [
  { key: 'caixa', label: 'Venda / Caixa (PDV)', desc: 'Caixa e Vendas Rápidas', icon: ShoppingCart, path: '/caixa' },
  { key: 'agenda', label: 'Agenda de Serviços', desc: 'Calendário de Agendamentos', icon: Calendar, path: '/agenda' },
  { key: 'checkin', label: 'Ordem de Serviço (OS)', desc: 'Check-in e Orçamentos de Veículos', icon: ClipboardCheck, path: '/checkin' },
  { key: 'estoque', label: 'Estoque de Peças', desc: 'Consulta e controle de Peças', icon: Package, path: '/estoque' },
  { key: 'gestao-a-vista', label: 'TV / Gestão à Vista', desc: 'Painel para TV do Pátio', icon: Monitor, path: '/gestao-a-vista' },
  { key: 'painel', label: 'Kanban do Pátio', desc: 'Quadro Kanban Operacional do Pátio', icon: Wrench, path: '/' },
  { key: 'crm', label: 'CRM / Funil Comercial', desc: 'Leads, WhatsApp e Funil de Vendas', icon: Users, path: '/crm' },
  { key: 'marketing', label: 'Marketing & Tráfego', desc: 'Campanhas, IA e ROAS de anúncios', icon: Megaphone, path: '/marketing' },
  { key: 'dashboard', label: 'Intelligence Hub / BI', desc: 'Dashboard e Indicadores de Gestão', icon: LayoutDashboard, path: '/dashboard' },
  { key: 'satelite', label: 'Race Control', desc: 'Circuito tático da pista e boxes', icon: Radio, path: '/satelite' },
  { key: 'comercial', label: 'Comercial & Metas', desc: 'Metas e Comissões da Equipe', icon: TrendingUp, path: '/comercial' },
  { key: 'pos-venda', label: 'Pós-Venda & Retenção', desc: 'Pesquisa e avisos de revisão', icon: CalendarClock, path: '/pos-venda' },
  { key: 'financeiro', label: 'Financeiro & DRE', desc: 'Contas, Fluxo e DRE da Oficina', icon: BarChart3, path: '/financeiro' },
  { key: 'cadastros', label: 'Cadastros Gerais', desc: 'Clientes, Veículos e Produtos', icon: Database, path: '/cadastros' },
  { key: 'configuracoes', label: 'Configurações', desc: 'Parâmetros Gerais do Sistema', icon: Settings, path: '/configuracoes' },
];

export const MODULOS_SISTEMA = [
  { key: 'dashboard', label: 'Intelligence Hub / Dashboard', desc: 'Análises e indicadores de gestão da oficina', icon: LayoutDashboard, categoria: 'gestao' },
  { key: 'satelite', label: 'Race Control (Circuito & Pódio)', desc: 'Visão gamificada e monitoramento de frota no circuito', icon: Radio, categoria: 'operacional' },
  { key: 'painel', label: 'Painel do Pátio / Operacional', desc: 'Controle de OSs em execução e tarefas do dia', icon: Wrench, categoria: 'operacional' },
  { key: 'agenda', label: 'Agenda de Agendamentos', desc: 'Calendário de agendamentos e compromissos', icon: Calendar, categoria: 'operacional' },
  { key: 'checkin', label: 'Check-in & Ordem de Serviço', desc: 'Triagem, checklist e orçamentação de veículos', icon: ClipboardCheck, categoria: 'operacional' },
  { key: 'caixa', label: 'Caixa e Vendas Rápidas', desc: 'Recebimentos, faturamento e vendas diretas', icon: DollarSign, categoria: 'comercial' },
  { key: 'estoque', label: 'Estoque de Peças', desc: 'Peças, movimentações e alerta de estoque mínimo', icon: Package, categoria: 'operacional' },
  { key: 'crm', label: 'CRM / Funil Comercial', desc: 'Gestão de leads e negociações de clientes', icon: Users, categoria: 'comercial' },
  { key: 'marketing', label: 'Marketing & Tráfego Pago', desc: 'Gestão de campanhas, IA de oportunidades, ROAS e links de WhatsApp', icon: Megaphone, categoria: 'comercial' },
  { key: 'comercial', label: 'Comercial & Metas', desc: 'Acompanhamento de metas e comissões da equipe', icon: TrendingUp, categoria: 'comercial' },
  { key: 'pos-venda', label: 'Pós-Venda & Retenção', desc: 'Pesquisa de satisfação e avisos de revisão', icon: CalendarClock, categoria: 'comercial' },
  { key: 'financeiro', label: 'Financeiro & DRE', desc: 'Contas a pagar/receber, fluxo de caixa e DRE', icon: BarChart3, categoria: 'financeiro' },
  { key: 'cadastros', label: 'Cadastros Gerais', desc: 'Clientes, veículos, fornecedores e produtos', icon: Database, categoria: 'gestao' },
  { key: 'configuracoes', label: 'Configurações do Sistema', desc: 'Preferências da oficina, backups e integrações', icon: Settings, categoria: 'gestao' },
];

export const MODULOS_MOBILE = [
  { key: 'checkin', label: 'Ordem de Serviço & Check-in', desc: 'OS Completa, laudos com fotos, checklist técnico e orçamentos', icon: ClipboardCheck, categoria: 'Operacional' },
  { key: 'satelite', label: 'Race Control / Pista', desc: 'Controle tático da pista, boxes e avanço de carros por toque', icon: Radio, categoria: 'Operacional' },
  { key: 'crm', label: 'CRM & Funil Comercial', desc: 'Leads, conversas WhatsApp, funil de vendas e oportunidades', icon: Users, categoria: 'Comercial' },
  { key: 'marketing', label: 'Marketing & Campanhas', desc: 'Resultados de anúncios, links de WhatsApp e IA de vendas', icon: Megaphone, categoria: 'Comercial' },
  { key: 'caixa', label: 'Caixa & Vendas Rápidas', desc: 'Recebimento de OS, Pix imediato e PDV balcão', icon: DollarSign, categoria: 'Comercial' },
  { key: 'agenda', label: 'Agenda de Serviços', desc: 'Agendamentos do dia por mecânico e horário', icon: Calendar, categoria: 'Operacional' },
  { key: 'comercial', label: 'Comercial & Metas', desc: 'Metas diárias, ranking de vendas e comissões', icon: TrendingUp, categoria: 'Comercial' },
  { key: 'pos-venda', label: 'Pós-Venda Automático', desc: 'Avisos de revisão preventiva e satisfação de clientes', icon: CalendarClock, categoria: 'Comercial' },
  { key: 'estoque', label: 'Estoque & Peças', desc: 'Consulta de peças, requisições de OS e inventário', icon: Package, categoria: 'Operacional' },
  { key: 'financeiro', label: 'Financeiro & Fluxo', desc: 'Contas a pagar/receber, conciliação e fluxo de caixa', icon: BarChart3, categoria: 'Financeiro' },
  { key: 'dashboard', label: 'Radar do Gestor / Dashboard', desc: 'Visão executiva com KPIs em tempo real da oficina', icon: LayoutDashboard, categoria: 'Gestão' },
  { key: 'cadastros', label: 'Cadastros Móveis', desc: 'Consulta e cadastro rápido de clientes e veículos', icon: Database, categoria: 'Gestão' },
];

const CARGOS: { key: PerfilUsuario; label: string; desc: string }[] = [
  { key: 'admin', label: 'Dono / Administrador', desc: 'Acesso total irrestrito' },
  { key: 'gerente', label: 'Gestor / Gerente', desc: 'Acesso a todos os módulos' },
  { key: 'caixa', label: 'Vendedor / Caixa', desc: 'Comercial & Operacional' },
  { key: 'mecanico', label: 'Mecânico', desc: 'Operacional' },
];

export function AcessoTab() {
  const { data, setData } = useApp();
  const { isAdmin, isGerente } = useAuth();

  const atalhosAtivosCabecalho = data.configuracoesInterface?.atalhosCabecalho || [
    'caixa', 'agenda', 'checkin', 'estoque', 'gestao-a-vista'
  ];

  const modulosAtivos = data.configuracoesInterface?.modulosAtivos || [
    'dashboard', 'satelite', 'painel', 'agenda', 'checkin', 'caixa', 'estoque', 'crm', 'comercial', 'pos-venda', 'financeiro', 'cadastros', 'configuracoes'
  ];

  const toggleAtalhoCabecalho = (key: string) => {
    if (!isAdmin && !isGerente) return;
    setData(prev => {
      const atuais = prev.configuracoesInterface?.atalhosCabecalho || [
        'caixa', 'agenda', 'checkin', 'estoque', 'gestao-a-vista'
      ];
      const novos = atuais.includes(key)
        ? atuais.filter(a => a !== key)
        : [...atuais, key];

      return {
        ...prev,
        configuracoesInterface: {
          ...prev.configuracoesInterface,
          atalhosCabecalho: novos
        }
      };
    });
  };

  const handleSelectAllAtalhos = () => {
    if (!isAdmin && !isGerente) return;
    setData(prev => ({
      ...prev,
      configuracoesInterface: {
        ...prev.configuracoesInterface,
        atalhosCabecalho: ATALHOS_CABECALHO_CONFIG.map(a => a.key)
      }
    }));
    toast.success("Todos os atalhos foram ativados no menu superior!");
  };

  const handleResetDefaultAtalhos = () => {
    if (!isAdmin && !isGerente) return;
    setData(prev => ({
      ...prev,
      configuracoesInterface: {
        ...prev.configuracoesInterface,
        atalhosCabecalho: ['caixa', 'agenda', 'checkin', 'estoque', 'gestao-a-vista']
      }
    }));
    toast.success("Atalhos padrão do cabeçalho restaurados!");
  };

  const toggleGlobalModulo = (moduloKey: string) => {
    if (!isAdmin && !isGerente) return;
    setData(prev => {
      const atuais = prev.configuracoesInterface?.modulosAtivos || [];
      const novos = atuais.includes(moduloKey)
        ? atuais.filter(m => m !== moduloKey)
        : [...atuais, moduloKey];

      return {
        ...prev,
        configuracoesInterface: {
          ...prev.configuracoesInterface,
          modulosAtivos: novos
        }
      };
    });
  };

  const handleSelectAllGlobal = () => {
    if (!isAdmin && !isGerente) return;
    setData(prev => ({
      ...prev,
      configuracoesInterface: {
        ...prev.configuracoesInterface,
        modulosAtivos: MODULOS_SISTEMA.map(m => m.key)
      }
    }));
  };

  const toggleModuloCargo = (role: PerfilUsuario, moduloKey: string) => {
    if (!isAdmin && role === 'admin') return;
    if (!isAdmin && !isGerente) return;

    setData(prev => {
      const permissoes = [...(prev.permissoesPorCargo || [])];
      let cargoPerm = permissoes.find(p => p.role === role);
      
      if (!cargoPerm) {
        cargoPerm = { role, modulosPermitidos: [] };
        permissoes.push(cargoPerm);
      }

      const novosModulos = cargoPerm.modulosPermitidos.includes(moduloKey)
        ? cargoPerm.modulosPermitidos.filter(m => m !== moduloKey)
        : [...cargoPerm.modulosPermitidos, moduloKey];

      return {
        ...prev,
        permissoesPorCargo: permissoes.map(p => p.role === role ? { ...p, modulosPermitidos: novosModulos } : p)
      };
    });
  };

  const toggleMobileModuloCargo = (role: PerfilUsuario, moduloKey: string) => {
    if (!isAdmin && role === 'admin') return;
    if (!isAdmin && !isGerente) return;

    setData(prev => {
      const permissoesMobile = [...(prev.permissoesMobilePorCargo || [
        { role: 'admin', modulosPermitidos: MODULOS_MOBILE.map(m => m.key) },
        { role: 'gerente', modulosPermitidos: MODULOS_MOBILE.map(m => m.key) },
        { role: 'caixa', modulosPermitidos: ['crm', 'checkin', 'caixa', 'agenda', 'comercial', 'pos-venda'] },
        { role: 'mecanico', modulosPermitidos: ['satelite', 'checkin', 'agenda'] },
      ])];

      let cargoPerm = permissoesMobile.find(p => p.role === role);
      if (!cargoPerm) {
        cargoPerm = { role, modulosPermitidos: [] };
        permissoesMobile.push(cargoPerm);
      }

      const novosModulos = cargoPerm.modulosPermitidos.includes(moduloKey)
        ? cargoPerm.modulosPermitidos.filter(m => m !== moduloKey)
        : [...cargoPerm.modulosPermitidos, moduloKey];

      return {
        ...prev,
        permissoesMobilePorCargo: permissoesMobile.map(p => p.role === role ? { ...p, modulosPermitidos: novosModulos } : p)
      };
    });
  };

  const handleApplyRecommendedMobilePreset = () => {
    if (!isAdmin && !isGerente) return;
    setData(prev => ({
      ...prev,
      permissoesMobilePorCargo: [
        { role: 'admin', modulosPermitidos: MODULOS_MOBILE.map(m => m.key) },
        { role: 'gerente', modulosPermitidos: MODULOS_MOBILE.map(m => m.key) },
        { role: 'caixa', modulosPermitidos: ['crm', 'checkin', 'caixa', 'agenda', 'comercial', 'pos-venda'] },
        { role: 'mecanico', modulosPermitidos: ['satelite', 'checkin', 'agenda'] },
      ]
    }));
    toast.success("Regras recomendadas de acesso Mobile aplicadas com sucesso!", {
      description: "Vendedor: Comercial & Operacional | Mecânico: Operacional | Gestor: Acesso Total."
    });
  };

  return (
    <div className="space-y-8 animate-in fade-in duration-500">
      {/* SEÇÃO 0: ATALHOS DO MENU SUPERIOR (CABEÇALHO) */}
      <div className="bg-card border border-border rounded-[2rem] p-6 shadow-sm space-y-4">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 pb-4 border-b border-border">
          <div className="flex items-center gap-3">
            <div className="p-2.5 bg-emerald-500/10 rounded-2xl text-emerald-500 shadow-xs">
              <Sparkles className="w-6 h-6" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-lg font-black text-foreground tracking-tight">Atalhos do Menu Superior (Cabeçalho)</h2>
                <span className="px-2 py-0.5 bg-emerald-500/10 text-emerald-500 border border-emerald-500/20 rounded-full text-[10px] font-black uppercase tracking-wider">
                  Header Shortcuts
                </span>
              </div>
              <p className="text-xs text-muted-foreground">
                Escolha quais ícones de atalho rápido aparecerão no menu do topo. Clique sobre o botão para selecionar (fica <span className="text-emerald-500 font-bold">VERDE</span> e vai para o menu superior). Ícones desativados ficam <span className="text-slate-400 font-bold">CINZAS</span>.
              </p>
            </div>
          </div>

          {(isAdmin || isGerente) && (
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleResetDefaultAtalhos}
                className="px-3 py-1.5 bg-secondary hover:bg-secondary/80 text-muted-foreground hover:text-foreground rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer"
                title="Restaurar padrão inicial do topo"
              >
                <RotateCcw className="w-3.5 h-3.5" /> Padrão
              </button>
              <button
                type="button"
                onClick={handleSelectAllAtalhos}
                className="px-3.5 py-1.5 bg-emerald-500/10 hover:bg-emerald-500/20 border border-emerald-500/30 text-emerald-500 rounded-xl text-xs font-extrabold transition-all flex items-center gap-1.5 cursor-pointer"
              >
                <Check className="w-4 h-4" /> Ativar Todos
              </button>
            </div>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3 pt-2">
          {ATALHOS_CABECALHO_CONFIG.map(item => {
            const isAtivo = atalhosAtivosCabecalho.includes(item.key);
            const IconComp = item.icon;
            return (
              <button
                key={item.key}
                type="button"
                onClick={() => toggleAtalhoCabecalho(item.key)}
                className={`p-3.5 rounded-2xl border text-left transition-all flex items-start gap-3 cursor-pointer group relative ${
                  isAtivo
                    ? 'bg-emerald-500/10 border-emerald-500/60 shadow-md shadow-emerald-500/10 ring-1 ring-emerald-500/30'
                    : 'bg-secondary/20 border-border opacity-60 hover:opacity-100 hover:border-slate-400/50'
                }`}
              >
                {/* ÍCONE: Cinza se inativo, Verde se ativo */}
                <div className={`p-2.5 rounded-xl transition-all ${
                  isAtivo 
                    ? 'bg-emerald-500 text-white shadow-md shadow-emerald-500/30 scale-105' 
                    : 'bg-slate-700/30 text-slate-400 group-hover:bg-slate-700/50'
                }`}>
                  <IconComp className="w-5 h-5" />
                </div>

                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between gap-1">
                    <span className={`font-bold text-xs truncate ${isAtivo ? 'text-emerald-500 font-extrabold' : 'text-foreground'}`}>
                      {item.label}
                    </span>
                  </div>
                  <p className="text-[10px] text-muted-foreground truncate mt-1">
                    {item.desc}
                  </p>
                  <div className="mt-2">
                    <span className={`text-[9px] font-black uppercase px-2 py-0.5 rounded-full inline-flex items-center gap-1 transition-all ${
                      isAtivo 
                        ? 'bg-emerald-500 text-white shadow-xs' 
                        : 'bg-slate-800/60 text-slate-400 border border-slate-700'
                    }`}>
                      {isAtivo ? (
                        <>
                          <Check className="w-3 h-3" /> NO MENU (VERDE)
                        </>
                      ) : (
                        'DESATIVADO (CINZA)'
                      )}
                    </span>
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* SEÇÃO 1: MÓDULOS ATIVOS NO SISTEMA */}
      <div className="bg-card border border-border rounded-[2rem] p-6 shadow-sm space-y-4">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 pb-4 border-b border-border">
          <div className="flex items-center gap-3">
            <div className="p-2.5 bg-primary/10 rounded-2xl text-primary glow-orange">
              <Layers className="w-6 h-6" />
            </div>
            <div>
              <h2 className="text-lg font-black text-foreground tracking-tight">Módulos Ativos no Sistema (Definição Global)</h2>
              <p className="text-xs text-muted-foreground">Defina quais ferramentas estarão habilitadas para uso no menu da oficina</p>
            </div>
          </div>

          {(isAdmin || isGerente) && (
            <button
              onClick={handleSelectAllGlobal}
              className="px-4 py-2 bg-secondary hover:bg-secondary/80 text-foreground rounded-xl text-xs font-bold transition-all flex items-center gap-2 cursor-pointer shadow-xs"
            >
              <Check className="w-4 h-4 text-primary" /> Ativar Todos os Módulos
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3 pt-2">
          {MODULOS_SISTEMA.map(m => {
            const isAtivo = modulosAtivos.includes(m.key);
            return (
              <button
                key={m.key}
                type="button"
                onClick={() => toggleGlobalModulo(m.key)}
                className={`p-3.5 rounded-2xl border text-left transition-all flex items-start gap-3 cursor-pointer group ${
                  isAtivo
                    ? 'bg-primary/5 border-primary/40 shadow-xs'
                    : 'bg-secondary/20 border-border opacity-60 hover:opacity-100'
                }`}
              >
                <div className={`p-2 rounded-xl transition-colors ${isAtivo ? 'bg-primary text-white' : 'bg-secondary text-muted-foreground'}`}>
                  <m.icon className="w-4 h-4" />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-xs text-foreground truncate">{m.label}</span>
                    <span className={`text-[10px] font-black uppercase px-1.5 py-0.5 rounded ${isAtivo ? 'bg-emerald-500/10 text-emerald-500' : 'bg-muted text-muted-foreground'}`}>
                      {isAtivo ? 'ON' : 'OFF'}
                    </span>
                  </div>
                  <p className="text-[10px] text-muted-foreground truncate mt-0.5">{m.desc}</p>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* SEÇÃO 2: MATRIZ DE PERMISSÕES MOBILE (APP POCKET & TABLET) */}
      <div className="space-y-4">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="p-2.5 bg-gradient-to-br from-primary to-amber-500 rounded-2xl text-white shadow-md">
              <Smartphone className="w-6 h-6" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-lg font-black text-foreground tracking-tight">Permissões de Acesso Mobile (App Pocket & Tablet)</h2>
                <span className="px-2 py-0.5 bg-primary/10 text-primary border border-primary/20 rounded-full text-[10px] font-black uppercase tracking-wider">
                  Mobile Rules
                </span>
              </div>
              <p className="text-xs text-muted-foreground">
                Controle quais módulos e ferramentas cada cargo acessa no aplicativo móvel.
              </p>
            </div>
          </div>

          {(isAdmin || isGerente) && (
            <button
              onClick={handleApplyRecommendedMobilePreset}
              className="px-4 py-2 bg-gradient-to-r from-primary/10 to-amber-500/10 hover:from-primary/20 hover:to-amber-500/20 border border-primary/30 text-primary rounded-xl text-xs font-extrabold transition-all flex items-center gap-2 shadow-xs cursor-pointer active:scale-95"
              title="Aplica Vendedor (Comercial/Operacional), Mecânico (Operacional) e Gestor (Tudo)"
            >
              <Sparkles className="w-4 h-4 text-primary" />
              Aplicar Padrão Recomendado (Vendedor / Mecânico / Gestor)
            </button>
          )}
        </div>

        {/* Resumo das Regras Mobile */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="p-3.5 bg-card border border-blue-500/30 rounded-2xl space-y-1">
            <div className="flex items-center justify-between">
              <span className="text-xs font-black text-blue-500">💼 Vendedor / Consultor</span>
              <span className="text-[10px] font-bold px-2 py-0.5 bg-blue-500/10 text-blue-500 rounded-md">Comercial & Operacional</span>
            </div>
            <p className="text-[11px] text-muted-foreground">
              Acesso a CRM, Orçamentos/OS, Vendas Rápidas, Check-in e Agenda de atendimento.
            </p>
          </div>

          <div className="p-3.5 bg-card border border-amber-500/30 rounded-2xl space-y-1">
            <div className="flex items-center justify-between">
              <span className="text-xs font-black text-amber-500">🔧 Mecânico / Chão</span>
              <span className="text-[10px] font-bold px-2 py-0.5 bg-amber-500/10 text-amber-500 rounded-md">Operacional Puro</span>
            </div>
            <p className="text-[11px] text-muted-foreground">
              Acesso à Pista Race Control (Horizontal), Checklists técnicos, Diagnósticos e Agenda.
            </p>
          </div>

          <div className="p-3.5 bg-card border border-emerald-500/30 rounded-2xl space-y-1">
            <div className="flex items-center justify-between">
              <span className="text-xs font-black text-emerald-500">👑 Gestor & Dono</span>
              <span className="text-[10px] font-bold px-2 py-0.5 bg-emerald-500/10 text-emerald-500 rounded-md">Acesso Total</span>
            </div>
            <p className="text-[11px] text-muted-foreground">
              Acesso irrestrito a todos os módulos, Race Control completo, Financeiro, DRE e Configurações.
            </p>
          </div>
        </div>

        {/* Tabela de Matriz Mobile */}
        <div className="bg-card border border-border rounded-[2rem] overflow-hidden shadow-sm">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-secondary/40 border-b border-border">
                  <th className="text-left p-4 sm:p-5 font-black uppercase tracking-widest text-[10px] text-muted-foreground">Módulo no App Mobile</th>
                  {CARGOS.map(c => (
                    <th key={c.key} className="p-4 sm:p-5 text-center font-black uppercase tracking-widest text-[10px] text-muted-foreground">
                      <div>{c.label}</div>
                      <div className="text-[9px] font-normal text-muted-foreground opacity-80">{c.desc}</div>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {MODULOS_MOBILE.map(modulo => (
                  <tr key={modulo.key} className="hover:bg-secondary/20 transition-colors group">
                    <td className="p-4 sm:p-5">
                      <div className="flex items-center gap-3">
                        <div className="p-2 bg-secondary rounded-xl group-hover:bg-card transition-colors">
                          <modulo.icon className="w-4 h-4 text-primary" />
                        </div>
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="font-bold text-foreground block text-xs sm:text-sm">{modulo.label}</span>
                            <span className="text-[9px] font-black uppercase px-1.5 py-0.2 rounded bg-secondary text-muted-foreground">
                              {modulo.categoria}
                            </span>
                          </div>
                          <span className="text-[11px] text-muted-foreground">{modulo.desc}</span>
                        </div>
                      </div>
                    </td>
                    {CARGOS.map(cargo => {
                      // Se já houver configuração customizada gravada
                      const currentMobilePerms = data.permissoesMobilePorCargo?.find(p => p.role === cargo.key);
                      let isPermitted = false;
                      if (cargo.key === 'admin') {
                        isPermitted = true;
                      } else if (currentMobilePerms) {
                        isPermitted = currentMobilePerms.modulosPermitidos.includes(modulo.key);
                      } else {
                        // Fallback de padrão recomendado
                        if (cargo.key === 'gerente') isPermitted = true;
                        if (cargo.key === 'caixa') isPermitted = ['crm', 'checkin', 'caixa', 'agenda', 'comercial', 'pos-venda'].includes(modulo.key);
                        if (cargo.key === 'mecanico') isPermitted = ['satelite', 'checkin', 'agenda'].includes(modulo.key);
                      }

                      const canEdit = isAdmin || (isGerente && cargo.key !== 'admin');
                      
                      return (
                        <td key={cargo.key} className="p-4 sm:p-5 text-center">
                          <button 
                            disabled={!canEdit || cargo.key === 'admin'}
                            onClick={() => toggleMobileModuloCargo(cargo.key, modulo.key)}
                            className={`w-9 h-9 rounded-xl border-2 flex items-center justify-center mx-auto transition-all cursor-pointer ${
                              isPermitted 
                                ? 'bg-primary border-primary text-white shadow-md shadow-primary/20 scale-105' 
                                : 'border-border hover:border-primary/50 bg-secondary/30 text-transparent'
                            } ${(!canEdit || cargo.key === 'admin') && 'opacity-60 cursor-not-allowed'}`}
                          >
                            {isPermitted && <Check className="w-5 h-5" />}
                          </button>
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* SEÇÃO 3: MATRIZ DE PERMISSÕES WEB GERAIS */}
      <div className="space-y-4 pt-4 border-t border-border">
        <div className="flex items-center gap-3">
          <div className="p-2.5 bg-secondary rounded-2xl text-foreground">
            <ShieldCheck className="w-6 h-6 text-primary" />
          </div>
          <div>
            <h2 className="text-lg font-black text-foreground tracking-tight">Matriz de Permissões Web Desktop</h2>
            <p className="text-xs text-muted-foreground">Controle de visualização para o menu desktop tradicional</p>
          </div>
        </div>

        <div className="bg-card border border-border rounded-[2rem] overflow-hidden shadow-sm">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-secondary/30 border-b border-border">
                  <th className="text-left p-4 sm:p-6 font-black uppercase tracking-widest text-[10px] text-muted-foreground">Módulo / Funcionalidade</th>
                  {CARGOS.map(c => (
                    <th key={c.key} className="p-4 sm:p-6 text-center font-black uppercase tracking-widest text-[10px] text-muted-foreground">{c.label}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {MODULOS_SISTEMA.map(modulo => (
                  <tr key={modulo.key} className="hover:bg-secondary/20 transition-colors group">
                    <td className="p-4 sm:p-6">
                      <div className="flex items-center gap-3">
                        <div className="p-2 bg-secondary rounded-xl group-hover:bg-card transition-colors">
                          <modulo.icon className="w-4 h-4 text-primary" />
                        </div>
                        <div>
                          <span className="font-bold text-foreground block">{modulo.label}</span>
                          <span className="text-[11px] text-muted-foreground">{modulo.desc}</span>
                        </div>
                      </div>
                    </td>
                    {CARGOS.map(cargo => {
                      const isPermitted = cargo.key === 'admin' || (data.permissoesPorCargo?.find(p => p.role === cargo.key)?.modulosPermitidos.includes(modulo.key));
                      const canEdit = isAdmin || (isGerente && cargo.key !== 'admin');
                      
                      return (
                        <td key={cargo.key} className="p-4 sm:p-6 text-center">
                          <button 
                            disabled={!canEdit || cargo.key === 'admin'}
                            onClick={() => toggleModuloCargo(cargo.key, modulo.key)}
                            className={`w-9 h-9 rounded-xl border-2 flex items-center justify-center mx-auto transition-all cursor-pointer ${
                              isPermitted 
                                ? 'bg-status-success border-status-success text-white shadow-lg shadow-status-success/20' 
                                : 'border-border hover:border-primary/50 bg-secondary/30'
                            } ${(!canEdit || cargo.key === 'admin') && 'opacity-50 cursor-not-allowed'}`}
                          >
                            {isPermitted && <Check className="w-5 h-5" />}
                          </button>
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}