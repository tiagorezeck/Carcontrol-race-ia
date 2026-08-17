import { useState } from 'react';
import { useApp } from '@/contexts/AppContext';
import { 
  Building2, Users, Wallet, 
  CalendarDays, Plus, Edit3, 
  DollarSign, Wrench
} from 'lucide-react';
import { MetasFinanceirasTab } from '@/components/financeiro/MetasFinanceirasTab';
import { UserGoalsModal } from './UserGoalsModal';
import type { Usuario, OficinaConfig } from '@/types/mecanicaflow';
import { toast } from 'sonner';

interface MetasHubTabProps {
  initialSubTab?: 'global' | 'equipe' | 'financeiras';
  onNavigateToTab?: (tabKey: string) => void;
}

const DIAS_SEMANA = [
  { id: 0, label: 'Dom' },
  { id: 1, label: 'Seg' },
  { id: 2, label: 'Ter' },
  { id: 3, label: 'Qua' },
  { id: 4, label: 'Qui' },
  { id: 5, label: 'Sex' },
  { id: 6, label: 'Sáb' },
];

export function MetasHubTab({ initialSubTab = 'global' }: MetasHubTabProps) {
  const { data, setData } = useApp();
  const [activeSubTab, setActiveSubTab] = useState<'global' | 'equipe' | 'financeiras'>(initialSubTab);
  const [selectedUserForGoals, setSelectedUserForGoals] = useState<Usuario | null>(null);
  const [dataExcluir, setDataExcluir] = useState('');

  const config = data.oficinaConfig || {};
  const usuarios = (data.usuarios || []).filter(u => u.ativo);

  const handleUpdateConfig = (updates: Partial<OficinaConfig>) => {
    setData(prev => ({
      ...prev,
      oficinaConfig: {
        ...prev.oficinaConfig,
        ...updates
      }
    }));
    toast.success("Parâmetros de metas da oficina atualizados!");
  };

  const toggleDia = (id: number) => {
    const atual = config.diasTrabalhadosSemana || [1, 2, 3, 4, 5];
    const novo = atual.includes(id) 
      ? atual.filter(d => d !== id) 
      : [...atual, id].sort();
    handleUpdateConfig({ diasTrabalhadosSemana: novo });
  };

  const addDataExcluida = () => {
    if (!dataExcluir) return;
    const atual = config.datasExcluidas || [];
    if (atual.includes(dataExcluir)) {
      toast.error("Esta data já está na lista de feriados.");
      return;
    }
    handleUpdateConfig({ datasExcluidas: [...atual, dataExcluir].sort() });
    setDataExcluir('');
  };

  const removeDataExcluida = (date: string) => {
    handleUpdateConfig({ 
      datasExcluidas: (config.datasExcluidas || []).filter(d => d !== date) 
    });
  };

  const handleSaveUserGoals = (userId: string, updates: Partial<Usuario>) => {
    setData(prev => ({
      ...prev,
      usuarios: (prev.usuarios || []).map(u => u.id === userId ? { ...u, ...updates } : u)
    }));
  };

  return (
    <div className="space-y-6 animate-in fade-in duration-300">
      
      {/* SELETOR DE SUB-ABAS DA CENTRAL DE METAS */}
      <div className="flex flex-wrap items-center gap-2 p-1.5 bg-card border border-border rounded-2xl w-fit shadow-2xs">
        
        <button
          type="button"
          onClick={() => setActiveSubTab('global')}
          className={`px-4 py-2.5 rounded-xl text-xs font-black uppercase tracking-wider transition-all flex items-center gap-2 cursor-pointer ${
            activeSubTab === 'global'
              ? 'bg-primary text-white shadow-md shadow-primary/20'
              : 'text-muted-foreground hover:bg-secondary hover:text-foreground'
          }`}
        >
          <Building2 className="w-4 h-4" />
          <span>Meta Global da Oficina</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveSubTab('equipe')}
          className={`px-4 py-2.5 rounded-xl text-xs font-black uppercase tracking-wider transition-all flex items-center gap-2 cursor-pointer ${
            activeSubTab === 'equipe'
              ? 'bg-primary text-white shadow-md shadow-primary/20'
              : 'text-muted-foreground hover:bg-secondary hover:text-foreground'
          }`}
        >
          <Users className="w-4 h-4" />
          <span>Metas Individuais do Time</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveSubTab('financeiras')}
          className={`px-4 py-2.5 rounded-xl text-xs font-black uppercase tracking-wider transition-all flex items-center gap-2 cursor-pointer ${
            activeSubTab === 'financeiras'
              ? 'bg-primary text-white shadow-md shadow-primary/20'
              : 'text-muted-foreground hover:bg-secondary hover:text-foreground'
          }`}
        >
          <Wallet className="w-4 h-4" />
          <span>Metas Financeiras e Fechamento</span>
        </button>

      </div>

      {/* 1. SUB-ABA: META GLOBAL DA OFICINA */}
      {activeSubTab === 'global' && (
        <div className="space-y-8 animate-in slide-in-from-right-2 duration-300">
          <div className="p-6 sm:p-8 bg-card border border-border rounded-[2.5rem] space-y-6 shadow-xs">
            
            <div className="flex items-center gap-3 pb-4 border-b border-border">
              <div className="p-2.5 bg-primary/10 rounded-2xl text-primary">
                <Building2 className="w-6 h-6" />
              </div>
              <div>
                <h3 className="text-lg font-black text-foreground tracking-tight">
                  Meta Geral & Parâmetros de Produtividade da Oficina
                </h3>
                <p className="text-xs text-muted-foreground">
                  Defina o objetivo global de faturamento, margem em peças, custo homem/hora e a escala de dias úteis da empresa
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              
              <div className="space-y-2">
                <label className="text-[10px] font-black uppercase tracking-widest text-muted-foreground ml-1">
                  Meta Mensal Global da Oficina (R$)
                </label>
                <div className="relative">
                  <span className="absolute left-4 top-1/2 -translate-y-1/2 text-sm font-bold text-primary">R$</span>
                  <input 
                    type="number" 
                    value={config.metaMensal || ''} 
                    onChange={e => handleUpdateConfig({ metaMensal: Number(e.target.value) })} 
                    className="w-full pl-11 pr-4 py-3 bg-secondary/30 border border-border rounded-2xl text-sm font-mono font-black text-foreground focus:outline-none focus:border-primary" 
                    placeholder="100000" 
                  />
                </div>
                <p className="text-[10px] text-muted-foreground ml-1">
                  Alvo total de faturamento mensal somando todas as frentes (OSs e Balcão).
                </p>
              </div>

              <div className="space-y-2">
                <label className="text-[10px] font-black uppercase tracking-widest text-muted-foreground ml-1">
                  Percentual de Ganho Alvo em Peças (%)
                </label>
                <div className="relative">
                  <input 
                    type="number" 
                    value={config.percentualGanhoPeca !== undefined ? config.percentualGanhoPeca : 20} 
                    onChange={e => handleUpdateConfig({ percentualGanhoPeca: Number(e.target.value) })} 
                    className="w-full bg-secondary/30 border border-border rounded-2xl pl-4 pr-9 py-3 text-sm font-mono font-black text-foreground focus:outline-none focus:border-primary" 
                    placeholder="20"
                  />
                  <span className="absolute right-4 top-1/2 -translate-y-1/2 text-sm font-bold text-muted-foreground">%</span>
                </div>
                <p className="text-[10px] text-muted-foreground ml-1">
                  Margem/mark-up padrão aplicada sobre o custo de aquisição das peças.
                </p>
              </div>

              <div className="space-y-2">
                <label className="text-[10px] font-black uppercase tracking-widest text-muted-foreground ml-1">
                  Valor do Homem/Hora Técnico (R$/h)
                </label>
                <div className="relative">
                  <span className="absolute left-4 top-1/2 -translate-y-1/2 text-sm font-bold text-primary">R$</span>
                  <input 
                    type="number" 
                    step="0.01"
                    value={config.valorHomemHora !== undefined ? config.valorHomemHora : 120} 
                    onChange={e => handleUpdateConfig({ valorHomemHora: Number(e.target.value) })} 
                    className="w-full pl-11 pr-4 py-3 bg-secondary/30 border border-border rounded-2xl text-sm font-mono font-black text-foreground focus:outline-none focus:border-primary" 
                    placeholder="120,00" 
                  />
                </div>
                <p className="text-[10px] text-muted-foreground ml-1">
                  Valor base cobrado por hora de serviço executada na oficina.
                </p>
              </div>

            </div>

            {/* DIAS DA SEMANA TRABALHADOS */}
            <div className="space-y-3 pt-6 border-t border-border">
              <div>
                <label className="text-[10px] font-black uppercase tracking-widest text-primary flex items-center gap-1.5">
                  <CalendarDays className="w-4 h-4" /> Dias da Semana Trabalhados (Escala Oficial)
                </label>
                <p className="text-xs text-muted-foreground mt-0.5">
                  Os dias selecionados serão considerados no cálculo automático de dias úteis e meta diária
                </p>
              </div>

              <div className="flex flex-wrap gap-2">
                {DIAS_SEMANA.map(dia => {
                  const isSelected = (config.diasTrabalhadosSemana || [1, 2, 3, 4, 5]).includes(dia.id);
                  return (
                    <button 
                      key={dia.id} 
                      type="button" 
                      onClick={() => toggleDia(dia.id)} 
                      className={`px-4 py-2.5 rounded-xl text-xs font-black uppercase tracking-wider border transition-all cursor-pointer ${
                        isSelected 
                          ? 'bg-primary border-primary text-white shadow-md shadow-primary/20' 
                          : 'bg-secondary/40 border-border text-muted-foreground hover:border-primary/40'
                      }`}
                    >
                      {dia.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* FERIADOS E DIAS DE FOLGA EXCLUÍDOS */}
            <div className="space-y-3 pt-6 border-t border-border">
              <div>
                <label className="text-[10px] font-black uppercase tracking-widest text-primary flex items-center gap-1.5">
                  <CalendarDays className="w-4 h-4" /> Feriados & Datas Excluídas do Cálculo de Metas
                </label>
                <p className="text-xs text-muted-foreground mt-0.5">
                  Adicione datas que não devem ser contabilizadas como dias úteis (feriados, emendas, etc.)
                </p>
              </div>

              <div className="flex items-center gap-2 max-w-md">
                <input 
                  type="date" 
                  value={dataExcluir} 
                  onChange={e => setDataExcluir(e.target.value)} 
                  className="flex-1 px-4 py-2.5 bg-secondary/30 border border-border rounded-xl text-xs font-bold text-foreground focus:outline-none focus:border-primary" 
                />
                <button 
                  type="button" 
                  onClick={addDataExcluida} 
                  className="px-4 py-2.5 bg-primary hover:bg-primary/90 text-white rounded-xl text-xs font-black uppercase tracking-wider flex items-center gap-1 transition-all cursor-pointer shadow-xs"
                >
                  <Plus className="w-4 h-4" /> Adicionar
                </button>
              </div>

              <div className="flex flex-wrap gap-2 pt-2">
                {(config.datasExcluidas || []).map(dt => (
                  <span 
                    key={dt} 
                    className="inline-flex items-center gap-2 px-3 py-1.5 bg-secondary border border-border rounded-xl text-xs font-mono font-bold text-foreground"
                  >
                    <span>{dt.split('-').reverse().join('/')}</span>
                    <button 
                      type="button" 
                      onClick={() => removeDataExcluida(dt)} 
                      className="text-muted-foreground hover:text-destructive transition-colors cursor-pointer"
                      title="Remover data"
                    >
                      ×
                    </button>
                  </span>
                ))}
                {(!config.datasExcluidas || config.datasExcluidas.length === 0) && (
                  <span className="text-xs text-muted-foreground">Nenhum feriado específico cadastrado.</span>
                )}
              </div>
            </div>

          </div>
        </div>
      )}

      {/* 2. SUB-ABA: METAS INDIVIDUAIS DO TIME */}
      {activeSubTab === 'equipe' && (
        <div className="space-y-6">
          <div className="bg-card border border-border p-6 rounded-[2.5rem] shadow-xs flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
            <div>
              <div className="flex items-center gap-2 text-xs font-black uppercase tracking-widest text-primary">
                <Users className="w-4 h-4" />
                <span>Gestão de Metas por Colaborador</span>
              </div>
              <h2 className="text-xl sm:text-2xl font-black text-foreground tracking-tight mt-1">
                Colaboradores e Metas Individuais
              </h2>
              <p className="text-xs text-muted-foreground">
                Configure metas personalizadas para cada perfil: vendas para consultores/atendentes e produção diária para mecânicos.
              </p>
            </div>

            <div className="text-xs font-bold text-muted-foreground bg-secondary px-3 py-1.5 rounded-xl">
              {usuarios.length} Colaboradores Ativos
            </div>
          </div>

          {/* GRID DE CARDS DOS COLABORADORES */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {usuarios.map(user => {
              const isMecanico = user.perfil === 'mecanico';
              const goalsCount = user.goals?.length || 0;
              const opGoalsCount = user.operationalGoals?.length || 0;
              const moneyGoal = user.goals?.find(g => g.type === 'money')?.target;
              const prodDiaGoal = user.goals?.find(g => g.type === 'producao_dia')?.target;

              return (
                <div 
                  key={user.id}
                  className="bg-card border border-border rounded-[2rem] p-5 shadow-xs hover:border-primary/40 transition-all flex flex-col justify-between gap-4"
                >
                  <div className="space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="h-11 w-11 rounded-2xl bg-primary/10 text-primary border border-primary/20 grid place-items-center font-black text-sm shrink-0 overflow-hidden">
                          {user.fotoUrl ? (
                            <img src={user.fotoUrl} alt={user.nome} className="w-full h-full object-cover" />
                          ) : (
                            user.nome.slice(0, 2).toUpperCase()
                          )}
                        </div>
                        <div className="min-w-0">
                          <h3 className="text-sm font-black text-foreground truncate">{user.nome}</h3>
                          <span className="text-[10px] font-black uppercase text-muted-foreground">
                            {isMecanico ? 'Mecânico / Produtivo' : user.perfil === 'gerente' ? 'Gerente / Gestor' : user.perfil === 'caixa' ? 'Caixa / Recepção' : 'Administrador'}
                          </span>
                        </div>
                      </div>

                      <span className={`text-[10px] font-black uppercase px-2 py-0.5 rounded-full shrink-0 ${
                        goalsCount > 0 
                          ? 'bg-emerald-500/10 text-emerald-600 border border-emerald-500/20' 
                          : 'bg-amber-500/10 text-amber-600 border border-amber-500/20'
                      }`}>
                        {goalsCount > 0 ? `${goalsCount} Metas` : 'Sem Metas'}
                      </span>
                    </div>

                    {/* Resumo das Metas Configuradas */}
                    <div className="p-3 bg-secondary/30 rounded-xl space-y-2 border border-border/50 text-xs">
                      {isMecanico ? (
                        <div className="flex items-center justify-between">
                          <span className="text-muted-foreground font-bold flex items-center gap-1.5">
                            <Wrench className="w-3.5 h-3.5 text-primary" /> Produção Dia:
                          </span>
                          <span className="font-mono font-black text-foreground">
                            {prodDiaGoal ? `R$ ${prodDiaGoal.toLocaleString('pt-BR')}/dia` : 'Não definida'}
                          </span>
                        </div>
                      ) : (
                        <div className="flex items-center justify-between">
                          <span className="text-muted-foreground font-bold flex items-center gap-1.5">
                            <DollarSign className="w-3.5 h-3.5 text-primary" /> Meta Vendas:
                          </span>
                          <span className="font-mono font-black text-foreground">
                            {moneyGoal ? `R$ ${moneyGoal.toLocaleString('pt-BR')}` : 'Não definida'}
                          </span>
                        </div>
                      )}

                      <div className="flex items-center justify-between text-[11px] text-muted-foreground">
                        <span>Checklists Operacionais:</span>
                        <span className="font-bold">{opGoalsCount} critérios</span>
                      </div>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => setSelectedUserForGoals(user)}
                    className="w-full py-2.5 px-4 bg-primary hover:bg-primary/90 text-white rounded-xl text-xs font-black uppercase tracking-wider flex items-center justify-center gap-2 transition-all shadow-xs cursor-pointer"
                  >
                    <Edit3 className="w-4 h-4" />
                    <span>Configurar Metas</span>
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* 3. SUB-ABA: METAS FINANCEIRAS & FECHAMENTO */}
      {activeSubTab === 'financeiras' && (
        <MetasFinanceirasTab />
      )}

      {/* MODAL DE METAS INDIVIDUAIS */}
      {selectedUserForGoals && (
        <UserGoalsModal
          user={selectedUserForGoals}
          onClose={() => setSelectedUserForGoals(null)}
          onSave={handleSaveUserGoals}
        />
      )}

    </div>
  );
}
