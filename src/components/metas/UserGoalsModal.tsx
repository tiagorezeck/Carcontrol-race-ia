import { useState, type ComponentType } from "react";
import { 
  X, Target, CheckSquare, Plus, Trash2, Save, TrendingUp, 
  DollarSign, Clock, Percent, Hash, Wrench, Shield, Sparkles, Check
} from "lucide-react";
import type { Usuario } from "@/types/mecanicaflow";
import type { UserGoal, GoalType, OperationalGoal } from "@/types/goals";
import { toast } from "sonner";

interface UserGoalsModalProps {
  user: Usuario;
  onClose: () => void;
  onSave: (userId: string, updates: Partial<Usuario>) => void;
}

interface GoalConfig {
  type: GoalType;
  label: string;
  desc: string;
  icon: ComponentType<{ className?: string }>;
  unit: string;
  defaultTarget: number;
  categoria: 'vendas' | 'producao' | 'qualidade' | 'geral';
  suggestedRoles?: string[];
}

const GOAL_TYPES: GoalConfig[] = [
  { 
    type: 'money', 
    label: 'Meta de Vendas (R$)', 
    desc: 'Volume total faturado no mês (Vendas e OSs)',
    icon: DollarSign, 
    unit: 'currency', 
    defaultTarget: 50000,
    categoria: 'vendas',
    suggestedRoles: ['admin', 'gerente', 'caixa']
  },
  { 
    type: 'producao_dia', 
    label: 'Produção Diária M.O. (R$)', 
    desc: 'Meta diária de mão de obra executada pelo mecânico',
    icon: Wrench, 
    unit: 'currency', 
    defaultTarget: 1200,
    categoria: 'producao',
    suggestedRoles: ['mecanico']
  },
  { 
    type: 'avg_ticket', 
    label: 'Ticket Médio (R$)', 
    desc: 'Valor médio por veículo atendido',
    icon: Target, 
    unit: 'currency', 
    defaultTarget: 1500,
    categoria: 'vendas',
    suggestedRoles: ['admin', 'gerente', 'caixa']
  },
  { 
    type: 'conversion', 
    label: 'Taxa de Conversão (%)', 
    desc: 'Percentual de orçamentos aprovados pelo cliente',
    icon: Percent, 
    unit: 'percent', 
    defaultTarget: 75,
    categoria: 'vendas',
    suggestedRoles: ['admin', 'gerente', 'caixa']
  },
  { 
    type: 'ticket_count', 
    label: 'Volume de OSs / Mês (Qtd)', 
    desc: 'Quantidade de veículos finalizados no período',
    icon: Hash, 
    unit: 'count', 
    defaultTarget: 40,
    categoria: 'producao',
    suggestedRoles: ['mecanico', 'gerente']
  },
  { 
    type: 'horas_produzidas', 
    label: 'Horas Produtivas (Horas)', 
    desc: 'Horas trabalhadas em serviços cobrados',
    icon: Clock, 
    unit: 'hours', 
    defaultTarget: 160,
    categoria: 'producao',
    suggestedRoles: ['mecanico']
  },
  { 
    type: 'loss', 
    label: 'Teto de Retrabalho / Perda (%)', 
    desc: 'Limite máximo tolerado de garantia ou retrabalho',
    icon: TrendingUp, 
    unit: 'percent', 
    defaultTarget: 2,
    categoria: 'qualidade',
    suggestedRoles: ['mecanico', 'gerente']
  },
  { 
    type: 'sla_min', 
    label: 'SLA Médio de Execução (Min)', 
    desc: 'Tempo médio de permanência em serviço',
    icon: Clock, 
    unit: 'minutes', 
    defaultTarget: 120,
    categoria: 'qualidade',
    suggestedRoles: ['mecanico']
  },
];

const DEFAULT_OPERATIONAL_SUGGESTIONS = [
  "Preenchimento de checklist de entrada em 100% dos veículos",
  "Uso obrigatório de capas nos bancos, volante e manopla",
  "Posto de trabalho e ferramentas limpos e organizados ao final do dia",
  "Avisar cliente ou recepção com antecedência sobre acréscimo de serviços",
  "Pontualidade e cumprimento de horários da escala"
];

export function UserGoalsModal({ user, onClose, onSave }: UserGoalsModalProps) {
  const [goals, setGoals] = useState<UserGoal[]>(user.goals || []);
  const [opGoals, setOpGoals] = useState<OperationalGoal[]>(user.operationalGoals || []);
  const [novaMetaOpTexto, setNovaMetaOpTexto] = useState('');

  const addGoal = (type: GoalType) => {
    const config = GOAL_TYPES.find(g => g.type === type);
    if (!config) return;
    const newGoal: UserGoal = {
      id: `g-${Date.now()}-${Math.random().toString(36).substr(2, 5)}`,
      type,
      label: config.label,
      target: config.defaultTarget,
      unit: config.unit,
      categoria: config.categoria
    };
    setGoals([...goals, newGoal]);
    toast.success(`Meta "${config.label}" ativada!`);
  };

  const removeGoal = (type: GoalType) => {
    setGoals(goals.filter(g => g.type !== type));
  };

  const updateGoal = (id: string, target: number) => {
    setGoals(goals.map(g => g.id === id ? { ...g, target } : g));
  };

  const addOpGoal = (label?: string) => {
    const texto = label || novaMetaOpTexto.trim();
    if (!texto) return;
    setOpGoals([...opGoals, { 
      id: `og-${Date.now()}-${Math.random().toString(36).substr(2, 5)}`, 
      label: texto, 
      completed: false 
    }]);
    setNovaMetaOpTexto('');
  };

  const toggleOpGoal = (id: string) => {
    setOpGoals(opGoals.map(g => g.id === id ? { ...g, completed: !g.completed } : g));
  };

  const updateOpGoalLabel = (id: string, label: string) => {
    setOpGoals(opGoals.map(g => g.id === id ? { ...g, label } : g));
  };

  const removeOpGoal = (id: string) => {
    setOpGoals(opGoals.filter(x => x.id !== id));
  };

  const handleSalvar = () => {
    onSave(user.id, { 
      goals, 
      operationalGoals: opGoals 
    });
    toast.success(`Metas de ${user.nome} salvas com sucesso!`);
    onClose();
  };

  const isMecanico = user.perfil === 'mecanico';
  const roleLabel = isMecanico ? 'Mecânico / Produtivo' : user.perfil === 'gerente' ? 'Gerente / Gestor' : user.perfil === 'caixa' ? 'Caixa / Recepção' : 'Administrador';

  return (
    <div className="fixed inset-0 bg-black/70 z-[80] flex items-center justify-center p-3 sm:p-4 backdrop-blur-md animate-in fade-in duration-200">
      <div className="bg-card border border-border rounded-[2.5rem] w-full max-w-4xl shadow-2xl overflow-hidden flex flex-col max-h-[92vh] my-auto">
        
        {/* HEADER */}
        <div className="p-6 border-b border-border flex items-center justify-between bg-secondary/30">
          <div className="flex items-center gap-3.5">
            <div className="h-12 w-12 rounded-2xl bg-primary/10 text-primary border border-primary/20 grid place-items-center shrink-0">
              <Target className="h-6 w-6" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-xl font-black text-foreground tracking-tight">
                  Metas Individuais: <span className="text-primary">{user.nome}</span>
                </h2>
                <span className="text-[10px] font-black uppercase px-2.5 py-0.5 rounded-full bg-primary/10 text-primary border border-primary/20">
                  {roleLabel}
                </span>
              </div>
              <p className="text-xs text-muted-foreground mt-0.5">
                Defina objetivos numéricos de vendas ou produção diária e critérios operacionais
              </p>
            </div>
          </div>
          
          <button 
            onClick={onClose} 
            className="p-2.5 rounded-2xl bg-secondary hover:bg-secondary/80 text-muted-foreground hover:text-foreground transition-all cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* CORPO */}
        <div className="flex-1 overflow-y-auto p-6 sm:p-8 space-y-8 custom-scrollbar">
          
          {/* SEÇÃO 1: METAS NUMÉRICAS DE PERFORMANCE */}
          <section className="space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-xs font-black uppercase tracking-widest text-primary flex items-center gap-2">
                  <TrendingUp className="h-4 w-4" /> 1. Metas Numéricas de Performance (Automáticas)
                </h3>
                <p className="text-xs text-muted-foreground">
                  Ative as métricas relevantes para a função deste colaborador e informe o alvo planejado
                </p>
              </div>
              <span className="text-[10px] font-bold text-muted-foreground uppercase bg-secondary px-2.5 py-1 rounded-lg">
                {goals.length} ativas
              </span>
            </div>
            
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              {GOAL_TYPES.map(gt => {
                const existing = goals.find(g => g.type === gt.type);
                const Icon = gt.icon;
                const isSuggested = gt.suggestedRoles?.includes(user.perfil);

                return (
                  <div 
                    key={gt.type} 
                    className={`p-4 rounded-2xl border transition-all flex flex-col justify-between gap-3 ${
                      existing 
                        ? "bg-primary/5 border-primary/40 shadow-xs" 
                        : "bg-secondary/15 border-border hover:border-border/80"
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <div className={`h-9 w-9 rounded-xl grid place-items-center shrink-0 ${
                          existing ? "bg-primary text-white shadow-xs" : "bg-secondary text-muted-foreground"
                        }`}>
                          <Icon className="h-4 w-4" />
                        </div>
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <span className="text-xs font-black text-foreground truncate">{gt.label}</span>
                            {isSuggested && !existing && (
                              <span className="text-[9px] font-black uppercase bg-emerald-500/10 text-emerald-600 px-1.5 py-0.5 rounded">
                                Recomendado
                              </span>
                            )}
                          </div>
                          <p className="text-[10px] text-muted-foreground truncate">{gt.desc}</p>
                        </div>
                      </div>

                      {!existing ? (
                        <button 
                          type="button"
                          onClick={() => addGoal(gt.type)} 
                          className="text-[10px] font-black uppercase tracking-wider bg-secondary hover:bg-primary hover:text-white text-foreground px-3 py-1.5 rounded-xl border border-border transition-all shrink-0 cursor-pointer shadow-2xs"
                        >
                          + Ativar
                        </button>
                      ) : (
                        <button 
                          type="button"
                          onClick={() => removeGoal(gt.type)} 
                          className="text-muted-foreground hover:text-destructive p-1.5 rounded-lg hover:bg-destructive/10 transition-colors shrink-0 cursor-pointer"
                          title="Remover meta"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      )}
                    </div>

                    {existing && (
                      <div className="flex items-center gap-2 bg-card border border-border rounded-xl px-3.5 py-2.5">
                        <span className="text-[10px] font-black text-muted-foreground uppercase">Valor Alvo:</span>
                        <input 
                          type="number" 
                          value={existing.target || ''} 
                          onChange={e => updateGoal(existing.id, Number(e.target.value))}
                          placeholder="0"
                          className="flex-1 bg-transparent border-none text-sm font-mono font-black text-foreground focus:outline-none p-0"
                        />
                        <span className="text-[11px] font-black text-primary px-2 py-0.5 rounded-md bg-primary/10">
                          {gt.unit === 'currency' ? 'R$' : gt.unit === 'percent' ? '%' : gt.unit === 'minutes' ? 'min' : gt.unit === 'hours' ? 'horas' : 'un'}
                        </span>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </section>

          {/* SEÇÃO 2: METAS OPERACIONAIS / QUALITATIVAS */}
          <section className="space-y-4 pt-4 border-t border-border">
            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2">
              <div>
                <h3 className="text-xs font-black uppercase tracking-widest text-primary flex items-center gap-2">
                  <CheckSquare className="h-4 w-4" /> 2. Metas Operacionais & Procedimentos (Avaliação do Gestor)
                </h3>
                <p className="text-xs text-muted-foreground">
                  Critérios de conduta, processos e boas práticas avaliados periodicamente
                </p>
              </div>
              
              <div className="flex items-center gap-2">
                <span className="text-[10px] font-bold text-muted-foreground uppercase bg-secondary px-2.5 py-1 rounded-lg">
                  {opGoals.filter(g => g.completed).length} de {opGoals.length} cumpridas
                </span>
              </div>
            </div>

            {/* Input de Adição Rápida */}
            <div className="flex items-center gap-2">
              <input
                type="text"
                value={novaMetaOpTexto}
                onChange={e => setNovaMetaOpTexto(e.target.value)}
                onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); addOpGoal(); } }}
                placeholder="Digite uma nova meta operacional ou checklist de avaliação..."
                className="flex-1 px-4 py-2.5 bg-secondary/30 border border-border rounded-xl text-sm font-medium focus:outline-none focus:border-primary text-foreground"
              />
              <button
                type="button"
                onClick={() => addOpGoal()}
                className="px-4 py-2.5 bg-primary hover:bg-primary/90 text-white rounded-xl text-xs font-black uppercase tracking-wider flex items-center gap-1.5 transition-all cursor-pointer shrink-0 shadow-xs"
              >
                <Plus className="h-4 w-4" /> Adicionar
              </button>
            </div>

            {/* Sugestões Rápidas */}
            {opGoals.length === 0 && (
              <div className="space-y-2 pt-1">
                <p className="text-[11px] font-bold text-muted-foreground">Sugestões rápidas para adicionar:</p>
                <div className="flex flex-wrap gap-2">
                  {DEFAULT_OPERATIONAL_SUGGESTIONS.map((sug, idx) => (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => addOpGoal(sug)}
                      className="text-[11px] bg-secondary/60 hover:bg-primary/10 hover:text-primary hover:border-primary/40 text-muted-foreground px-3 py-1.5 rounded-xl border border-border transition-colors text-left flex items-center gap-1.5 cursor-pointer"
                    >
                      <Plus className="h-3 w-3" /> {sug}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Lista de Metas Operacionais */}
            <div className="grid gap-2.5 pt-1">
              {opGoals.map(g => (
                <div 
                  key={g.id} 
                  className={`flex items-center gap-3 p-3.5 rounded-2xl border transition-all group ${
                    g.completed 
                      ? 'bg-emerald-500/5 border-emerald-500/30' 
                      : 'bg-card border-border hover:border-primary/30'
                  }`}
                >
                  <button 
                    type="button"
                    onClick={() => toggleOpGoal(g.id)}
                    className={`h-7 w-7 rounded-xl border-2 flex items-center justify-center transition-all cursor-pointer shrink-0 ${
                      g.completed 
                        ? "bg-emerald-600 border-emerald-600 text-white shadow-xs" 
                        : "border-border bg-secondary/30 hover:border-primary"
                    }`}
                    title={g.completed ? "Marcar como pendente" : "Marcar como concluída"}
                  >
                    {g.completed && <Check className="h-4 w-4 stroke-[3]" />}
                  </button>

                  <input 
                    type="text"
                    value={g.label} 
                    onChange={e => updateOpGoalLabel(g.id, e.target.value)}
                    className={`flex-1 bg-transparent border-none text-sm font-bold focus:outline-none p-0 ${
                      g.completed ? "line-through text-muted-foreground" : "text-foreground"
                    }`}
                  />

                  <button 
                    type="button"
                    onClick={() => removeOpGoal(g.id)} 
                    className="p-1.5 text-muted-foreground hover:text-destructive opacity-0 group-hover:opacity-100 transition-all rounded-lg hover:bg-destructive/10 cursor-pointer"
                    title="Excluir"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              ))}
            </div>
          </section>
        </div>

        {/* RODAPÉ */}
        <div className="p-6 border-t border-border bg-secondary/30 flex items-center justify-between gap-3">
          <button 
            type="button"
            onClick={onClose} 
            className="px-5 py-2.5 rounded-xl border border-border text-xs font-bold text-muted-foreground hover:bg-secondary hover:text-foreground transition-all cursor-pointer"
          >
            Cancelar
          </button>

          <button 
            type="button"
            onClick={handleSalvar}
            className="px-6 py-2.5 rounded-xl bg-primary hover:bg-primary/90 text-white font-black text-xs uppercase tracking-wider shadow-lg shadow-primary/20 flex items-center gap-2 transition-all hover:scale-[1.02] active:scale-95 cursor-pointer"
          >
            <Save className="h-4 w-4" /> Salvar Metas do Colaborador
          </button>
        </div>

      </div>
    </div>
  );
}
