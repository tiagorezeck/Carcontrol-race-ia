"use client";

import { ShieldCheck, Check, Wrench, Calendar, ClipboardCheck, DollarSign, Package, Users, TrendingUp, CalendarClock, BarChart3, LayoutDashboard, Database, Settings, Radio, Layers, ToggleLeft, ToggleRight } from 'lucide-react';
import { useApp } from '@/contexts/AppContext';
import { useAuth } from '@/contexts/AuthContext';
import type { PerfilUsuario } from '@/types/mecanicaflow';

export const MODULOS_SISTEMA = [
  { key: 'dashboard', label: 'Intelligence Hub / Dashboard', desc: 'Análises e indicadores de gestão da oficina', icon: LayoutDashboard },
  { key: 'satelite', label: 'Race Control (Circuito & Pódio)', desc: 'Visão gamificada e monitoramento de frota no circuito', icon: Radio },
  { key: 'painel', label: 'Painel do Pátio / Operacional', desc: 'Controle de OSs em execução e tarefas do dia', icon: Wrench },
  { key: 'agenda', label: 'Agenda de Agendamentos', desc: 'Calendário de agendamentos e compromissos', icon: Calendar },
  { key: 'checkin', label: 'Check-in & Ordem de Serviço', desc: 'Triagem, checklist e orçamentação de veículos', icon: ClipboardCheck },
  { key: 'caixa', label: 'Caixa e Vendas Rápidas', desc: 'Recebimentos, faturamento e vendas diretas', icon: DollarSign },
  { key: 'estoque', label: 'Estoque de Peças', desc: 'Peças, movimentações e alerta de estoque mínimo', icon: Package },
  { key: 'crm', label: 'CRM / Funil Comercial', desc: 'Gestão de leads e negociações de clientes', icon: Users },
  { key: 'comercial', label: 'Comercial & Metas', desc: 'Acompanhamento de metas e comissões da equipe', icon: TrendingUp },
  { key: 'pos-venda', label: 'Pós-Venda & Retenção', desc: 'Pesquisa de satisfação e avisos de revisão', icon: CalendarClock },
  { key: 'financeiro', label: 'Financeiro & DRE', desc: 'Contas a pagar/receber, fluxo de caixa e DRE', icon: BarChart3 },
  { key: 'cadastros', label: 'Cadastros Gerais', desc: 'Clientes, veículos, fornecedores e produtos', icon: Database },
  { key: 'configuracoes', label: 'Configurações do Sistema', desc: 'Preferências da oficina, backups e integrações', icon: Settings },
];

const CARGOS: { key: PerfilUsuario; label: string }[] = [
  { key: 'admin', label: 'Administrador' },
  { key: 'gerente', label: 'Gestor / Gerente' },
  { key: 'mecanico', label: 'Mecânico' },
  { key: 'caixa', label: 'Caixa / Recepção' },
];

export function AcessoTab() {
  const { data, setData } = useApp();
  const { isAdmin, isGerente } = useAuth();

  const modulosAtivos = data.configuracoesInterface?.modulosAtivos || [
    'dashboard', 'satelite', 'painel', 'agenda', 'checkin', 'caixa', 'estoque', 'crm', 'comercial', 'pos-venda', 'financeiro', 'cadastros', 'configuracoes'
  ];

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

  return (
    <div className="space-y-8 animate-in fade-in duration-500">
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

      {/* SEÇÃO 2: MATRIZ DE PERMISSÕES POR CARGO */}
      <div className="space-y-4">
        <div className="flex items-center gap-3">
          <div className="p-2.5 bg-primary/10 rounded-2xl text-primary">
            <ShieldCheck className="w-6 h-6" />
          </div>
          <div>
            <h2 className="text-lg font-black text-foreground tracking-tight">Matriz de Permissões por Cargo</h2>
            <p className="text-xs text-muted-foreground">Controle o acesso padrão para Administradores, Gerentes, Mecânicos e Caixa</p>
          </div>
        </div>

        <div className="bg-card border border-border rounded-[2rem] overflow-hidden shadow-sm">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-secondary/30 border-b border-border">
                  <th className="text-left p-6 font-black uppercase tracking-widest text-[10px] text-muted-foreground">Módulo / Funcionalidade</th>
                  {CARGOS.map(c => (
                    <th key={c.key} className="p-6 text-center font-black uppercase tracking-widest text-[10px] text-muted-foreground">{c.label}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {MODULOS_SISTEMA.map(modulo => (
                  <tr key={modulo.key} className="hover:bg-secondary/20 transition-colors group">
                    <td className="p-6">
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
                        <td key={cargo.key} className="p-6 text-center">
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