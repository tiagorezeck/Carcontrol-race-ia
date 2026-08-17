import React, { useState } from 'react';
import { 
  Activity, KeyRound, TrendingUp, Users, Car, AlertTriangle, 
  CheckCircle2, Shield, Wrench, DollarSign, Package, Lock, Unlock, UserCheck
} from 'lucide-react';
import { useApp } from '@/contexts/AppContext';
import { useAuth } from '@/contexts/AuthContext';
import { MOBILE_TOOLS_CONFIG, MobileToolId } from '@/types/mobileTools';
import { toast } from 'sonner';

interface MobileGestorToolProps {
  initialSubTab?: 'radar' | 'chaveiro';
}

export function MobileGestorTool({ initialSubTab = 'radar' }: MobileGestorToolProps) {
  const { data, setData } = useApp();
  const { user } = useAuth();
  const [activeTab, setActiveTab] = useState<'radar' | 'chaveiro'>(initialSubTab);

  // Chaveiro State
  const usuarios = data.usuarios || [];
  const [selectedUserId, setSelectedUserId] = useState<string>(usuarios[0]?.id || '');

  const selectedUser = usuarios.find(u => u.id === selectedUserId) || usuarios[0];

  // Radar Metrics
  const vendasHoje = (data.vendas || []).reduce((acc, v) => acc + v.valorTotal, 0);
  const ordens = data.ordensServico || [];
  const carrosNoPatio = ordens.filter(o => o.statusId !== 'wf_finalizado').length;
  const produtosCriticos = (data.produtosEstoque || []).filter(p => (p.estoqueAtual || 0) <= (p.estoqueMinimo || 0));

  // Toggle Permissão de Ferramenta
  const handleToggleToolPermission = (toolId: MobileToolId) => {
    if (!selectedUser) return;

    const currentAccess = selectedUser.modulosAcesso || [
      'crm_leads', 'pos_venda', 'cotacao_proposta', 'checkin_rapido',
      'race_control_pista', 'timer_execucao', 'laudo_fotos', 'requisicao_pecas',
      'contas_pagar_receber', 'carlos_fin_lancador', 'saldos_bancarios', 'radar_gerencial'
    ];

    const hasAccess = currentAccess.includes(toolId);
    const updatedAccess = hasAccess 
      ? currentAccess.filter(id => id !== toolId)
      : [...currentAccess, toolId];

    const updatedUsuarios = usuarios.map(u => {
      if (u.id === selectedUser.id) {
        return {
          ...u,
          modulosAcesso: updatedAccess
        };
      }
      return u;
    });

    setData(prev => ({
      ...prev,
      usuarios: updatedUsuarios
    }));

    toast.success(`Permissão de "${toolId}" ${hasAccess ? 'bloqueada' : 'liberada'} para ${selectedUser.nome}!`);
  };

  // Liberar Tudo ou Bloquear Tudo
  const handleSetAllPermissions = (grant: boolean) => {
    if (!selectedUser) return;
    const allToolIds = MOBILE_TOOLS_CONFIG.map(t => t.id);
    const updatedAccess = grant ? allToolIds : [];

    const updatedUsuarios = usuarios.map(u => {
      if (u.id === selectedUser.id) {
        return { ...u, modulosAcesso: updatedAccess };
      }
      return u;
    });

    setData(prev => ({
      ...prev,
      usuarios: updatedUsuarios
    }));

    toast.success(`${grant ? 'Todas as ferramentas liberadas' : 'Todas as ferramentas bloqueadas'} para ${selectedUser.nome}!`);
  };

  return (
    <div className="space-y-4 pb-20">
      {/* Sub-navegação em Pílulas */}
      <div className="grid grid-cols-2 gap-1 p-1 bg-secondary/60 rounded-2xl border border-border">
        <button
          onClick={() => setActiveTab('radar')}
          className={`py-2 px-1 text-center rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-1.5 ${
            activeTab === 'radar' 
              ? 'bg-yellow-500 text-slate-950 font-black shadow-md shadow-yellow-500/20' 
              : 'text-muted-foreground hover:text-foreground'
          }`}
        >
          <Activity className="w-4 h-4" />
          <span>Radar Executivo</span>
        </button>

        <button
          onClick={() => setActiveTab('chaveiro')}
          className={`py-2 px-1 text-center rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-1.5 ${
            activeTab === 'chaveiro' 
              ? 'bg-rose-500 text-white font-black shadow-md shadow-rose-500/20' 
              : 'text-muted-foreground hover:text-foreground'
          }`}
        >
          <KeyRound className="w-4 h-4" />
          <span>Chaveiro de Módulos</span>
        </button>
      </div>

      {/* ABA 1: RADAR EXECUTIVO DE BOLSO */}
      {activeTab === 'radar' && (
        <div className="space-y-3">
          <div className="grid grid-cols-2 gap-2">
            <div className="p-4 bg-gradient-to-br from-emerald-500/10 to-teal-500/10 border border-emerald-500/30 rounded-2xl space-y-1">
              <div className="flex items-center gap-1 text-[10px] font-black uppercase text-emerald-600 dark:text-emerald-400">
                <TrendingUp className="w-3.5 h-3.5" /> Faturamento Mês
              </div>
              <div className="text-xl font-black font-mono text-emerald-600 dark:text-emerald-400">
                R$ {vendasHoje.toFixed(2)}
              </div>
              <p className="text-[10px] text-muted-foreground">Meta: R$ 80.000,00</p>
            </div>

            <div className="p-4 bg-gradient-to-br from-amber-500/10 to-orange-500/10 border border-amber-500/30 rounded-2xl space-y-1">
              <div className="flex items-center gap-1 text-[10px] font-black uppercase text-amber-600 dark:text-amber-400">
                <Car className="w-3.5 h-3.5" /> Carros no Pátio
              </div>
              <div className="text-xl font-black font-mono text-amber-600 dark:text-amber-400">
                {carrosNoPatio} Ativos
              </div>
              <p className="text-[10px] text-muted-foreground">{ordens.length} OSs abertas</p>
            </div>
          </div>

          {/* Alertas Críticos */}
          <div className="p-3 bg-card border border-border rounded-2xl space-y-2">
            <h4 className="text-xs font-black uppercase text-rose-500 tracking-wider flex items-center gap-1.5">
              <AlertTriangle className="w-4 h-4" /> Alertas de Estoque Mínimo ({produtosCriticos.length})
            </h4>

            {produtosCriticos.length === 0 ? (
              <p className="text-xs text-muted-foreground p-3 bg-secondary/40 rounded-xl text-center">
                Estoque 100% abastecido sem rupturas! 📦
              </p>
            ) : (
              <div className="space-y-1.5">
                {produtosCriticos.slice(0, 4).map(p => (
                  <div key={p.id} className="p-2 bg-rose-500/5 border border-rose-500/20 rounded-xl flex items-center justify-between text-xs">
                    <div>
                      <p className="font-bold text-foreground">{p.nome}</p>
                      <p className="text-[10px] text-muted-foreground">Mínimo: {p.estoqueMinimo} un</p>
                    </div>
                    <span className="px-2 py-0.5 bg-rose-500/10 text-rose-500 rounded-full font-black text-[10px] border border-rose-500/20">
                      Estoque: {p.estoqueAtual}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Produtividade da Equipe */}
          <div className="p-3 bg-card border border-border rounded-2xl space-y-2">
            <h4 className="text-xs font-black uppercase text-primary tracking-wider flex items-center gap-1.5">
              <Users className="w-4 h-4" /> Equipe & Boxes Ativos
            </h4>
            <div className="space-y-1.5">
              {usuarios.map(u => (
                <div key={u.id} className="p-2.5 bg-secondary/50 border border-border rounded-xl flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <div className="w-7 h-7 rounded-full bg-primary/20 text-primary font-black text-xs flex items-center justify-center">
                      {u.nome[0]}
                    </div>
                    <div>
                      <p className="text-xs font-bold text-foreground">{u.nome}</p>
                      <p className="text-[10px] uppercase font-bold text-muted-foreground">{u.perfil}</p>
                    </div>
                  </div>
                  <span className="text-[10px] font-black px-2 py-0.5 bg-emerald-500/10 text-emerald-500 rounded-full border border-emerald-500/20">
                    Ativo
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* ABA 2: CHAVEIRO DE MÓDULOS MOBILE (LIBERAR/BLOQUEAR FERRAMENTAS) */}
      {activeTab === 'chaveiro' && (
        <div className="space-y-4">
          <div className="p-4 bg-card border border-border rounded-2xl space-y-3">
            <div className="flex items-center justify-between">
              <h4 className="text-xs font-black uppercase text-rose-500 tracking-wider flex items-center gap-1.5">
                <KeyRound className="w-4 h-4" /> Caixa de Ferramentas por Colaborador
              </h4>
            </div>

            <div>
              <label className="text-[10px] font-bold text-muted-foreground uppercase block mb-1">
                Selecione o Colaborador para Gerenciar Acesso:
              </label>
              <select
                value={selectedUserId}
                onChange={e => setSelectedUserId(e.target.value)}
                className="w-full p-2.5 bg-secondary border border-border rounded-xl text-xs font-bold text-foreground focus:outline-none"
              >
                {usuarios.map(u => (
                  <option key={u.id} value={u.id}>
                    {u.nome} ({u.perfil.toUpperCase()})
                  </option>
                ))}
              </select>
            </div>

            {/* Ações Rápidas de Permissão */}
            <div className="grid grid-cols-2 gap-2 pt-1">
              <button
                type="button"
                onClick={() => handleSetAllPermissions(true)}
                className="py-1.5 px-2.5 bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-600 dark:text-emerald-400 border border-emerald-500/30 rounded-xl text-xs font-bold flex items-center justify-center gap-1 active:scale-95"
              >
                <Unlock className="w-3.5 h-3.5" />
                <span>Liberar Todas</span>
              </button>
              <button
                type="button"
                onClick={() => handleSetAllPermissions(false)}
                className="py-1.5 px-2.5 bg-rose-500/10 hover:bg-rose-500/20 text-rose-600 dark:text-rose-400 border border-rose-500/30 rounded-xl text-xs font-bold flex items-center justify-center gap-1 active:scale-95"
              >
                <Lock className="w-3.5 h-3.5" />
                <span>Bloquear Todas</span>
              </button>
            </div>
          </div>

          {/* Lista de Ferramentas com Toggle Switch */}
          <div className="space-y-2">
            <h5 className="text-[10px] font-black uppercase text-muted-foreground tracking-wider px-1">
              Ferramentas Disponíveis no App Mobile:
            </h5>

            {MOBILE_TOOLS_CONFIG.map(tool => {
              const currentAccess = selectedUser?.modulosAcesso || [
                'crm_leads', 'pos_venda', 'cotacao_proposta', 'checkin_rapido',
                'race_control_pista', 'timer_execucao', 'laudo_fotos', 'requisicao_pecas',
                'contas_pagar_receber', 'carlos_fin_lancador', 'saldos_bancarios', 'radar_gerencial'
              ];
              const isAllowed = currentAccess.includes(tool.id);

              return (
                <div
                  key={tool.id}
                  onClick={() => handleToggleToolPermission(tool.id)}
                  className={`p-3 bg-card border rounded-2xl flex items-center justify-between cursor-pointer transition-all ${
                    isAllowed ? 'border-primary/50 shadow-sm' : 'border-border opacity-60'
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <div className={`w-9 h-9 rounded-xl flex items-center justify-center ${tool.bgColor} ${tool.color} border ${tool.borderColor}`}>
                      {tool.category === 'vendedor' && <Users className="w-4 h-4" />}
                      {tool.category === 'mecanico' && <Wrench className="w-4 h-4" />}
                      {tool.category === 'financeiro' && <DollarSign className="w-4 h-4" />}
                      {tool.category === 'gestor' && <Activity className="w-4 h-4" />}
                    </div>
                    <div>
                      <h4 className="text-xs font-bold text-foreground">{tool.name}</h4>
                      <p className="text-[10px] text-muted-foreground">{tool.shortDesc}</p>
                    </div>
                  </div>

                  {/* Toggle Switch */}
                  <div className={`w-11 h-6 rounded-full p-1 transition-colors ${isAllowed ? 'bg-primary' : 'bg-secondary border border-border'}`}>
                    <div className={`w-4 h-4 rounded-full bg-white transition-transform ${isAllowed ? 'translate-x-5' : 'translate-x-0'}`} />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
