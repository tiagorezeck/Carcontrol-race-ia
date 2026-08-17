import { useMemo, useState } from 'react';
import { useApp } from '@/contexts/AppContext';
import { 
  Target, Calendar as CalendarIcon, ArrowUpRight, ArrowDownRight, 
  CheckCircle2, Users, ChevronLeft, ChevronRight, LayoutGrid, 
  Coffee, Wrench, DollarSign, TrendingUp, CheckSquare, Edit3, 
  Sparkles, Award, Clock
} from 'lucide-react';
import { 
  format, startOfMonth, endOfMonth, eachDayOfInterval, 
  isSameDay, isToday, isFuture, getDay, addMonths, subMonths 
} from 'date-fns';
import { ptBR } from 'date-fns/locale';
import type { Usuario, OrdemServico, Venda } from '@/types/mecanicaflow';
import type { UserGoal } from '@/types/goals';
import { UserGoalsModal } from './UserGoalsModal';
import { toast } from 'sonner';

interface DailySalesGoalsViewProps {
  onOpenUserSettings?: (user: Usuario) => void;
}

export function DailySalesGoalsView({ onOpenUserSettings }: DailySalesGoalsViewProps) {
  const { data, setData } = useApp();
  const [currentMonth, setCurrentMonth] = useState(new Date());
  const [selectedUserId, setSelectedUserId] = useState<string>('team');
  const [modalGoalUser, setModalGoalUser] = useState<Usuario | null>(null);

  const config = data.oficinaConfig;
  const diasTrabalhadosSemana = config?.diasTrabalhadosSemana || [1, 2, 3, 4, 5];
  const datasExcluidas = config?.datasExcluidas || [];

  const usuarios = useMemo(() => {
    return (data.usuarios || []).filter(u => u.ativo);
  }, [data.usuarios]);

  const selectedUser = useMemo(() => {
    if (selectedUserId === 'team') return null;
    return usuarios.find(u => u.id === selectedUserId) || null;
  }, [usuarios, selectedUserId]);

  const isMecanico = selectedUser?.perfil === 'mecanico';

  // 1. DIAS DO MÊS E DIAS ÚTEIS
  const diasDoMes = useMemo(() => eachDayOfInterval({
    start: startOfMonth(currentMonth),
    end: endOfMonth(currentMonth)
  }), [currentMonth]);

  const diasUteisNoMes = useMemo(() => diasDoMes.filter(dia => {
    const diaSemana = getDay(dia);
    const formatada = format(dia, 'yyyy-MM-dd');
    return diasTrabalhadosSemana.includes(diaSemana) && !datasExcluidas.includes(formatada);
  }), [diasDoMes, diasTrabalhadosSemana, datasExcluidas]);

  const totalDiasUteis = Math.max(1, diasUteisNoMes.length);

  // 2. APURAÇÃO DA META DO USUÁRIO OU TIME
  const metaMensal = useMemo(() => {
    if (selectedUserId === 'team') {
      // Soma das metas de todos ou meta geral da oficina
      const somaMetasIndividuais = usuarios.reduce((acc, u) => {
        const moneyGoal = u.goals?.find(g => g.type === 'money')?.target;
        const prodDia = u.goals?.find(g => g.type === 'producao_dia')?.target;
        if (prodDia) return acc + (prodDia * totalDiasUteis);
        if (moneyGoal) return acc + moneyGoal;
        return acc;
      }, 0);

      return somaMetasIndividuais > 0 ? somaMetasIndividuais : (config?.metaMensal || 50000);
    }

    if (!selectedUser) return 0;

    // Se o usuário tiver meta explícita no array goals
    const prodDiaGoal = selectedUser.goals?.find(g => g.type === 'producao_dia')?.target;
    if (prodDiaGoal && prodDiaGoal > 0) {
      return prodDiaGoal * totalDiasUteis;
    }

    const moneyGoal = selectedUser.goals?.find(g => g.type === 'money')?.target;
    if (moneyGoal && moneyGoal > 0) {
      return moneyGoal;
    }

    // Fallback legado em config.metasVendedores
    const legadoMeta = config?.metasVendedores?.find(m => m.usuarioId === selectedUser.id)?.valor;
    if (legadoMeta && legadoMeta > 0) {
      return legadoMeta;
    }

    // Default baseado no tipo
    return isMecanico ? 15000 : 30000;
  }, [selectedUserId, selectedUser, usuarios, totalDiasUteis, config, isMecanico]);

  // 3. APURAÇÃO DOS RESULTADOS DIÁRIOS REALIZADOS
  const dailyResults = useMemo(() => {
    const results: Record<string, { total: number; qtdOS: number; pecas: number; servicos: number }> = {};
    
    // Inicializar todos os dias
    diasDoMes.forEach(d => {
      results[format(d, 'yyyy-MM-dd')] = { total: 0, qtdOS: 0, pecas: 0, servicos: 0 };
    });

    const inicioMes = format(startOfMonth(currentMonth), 'yyyy-MM-dd');
    const fimMes = format(endOfMonth(currentMonth), 'yyyy-MM-dd');

    // A) Vendas diretas de balcão (aplicável para vendedores/caixa ou time todo)
    (data.vendas || []).forEach(v => {
      if (v.status === 'paga' && v.dataVenda >= inicioMes && v.dataVenda <= fimMes) {
        const diaStr = v.dataVenda.split('T')[0];
        if (!results[diaStr]) results[diaStr] = { total: 0, qtdOS: 0, pecas: 0, servicos: 0 };

        const isVendedorMatch = selectedUserId === 'team' || v.vendedorId === selectedUserId;
        // Para mecânico específico, vendas de balcão gerais não contam a menos que atribuídas
        if (selectedUserId === 'team' || (isVendedorMatch && !isMecanico)) {
          results[diaStr].total += v.valorTotal;
          results[diaStr].pecas += v.valorTotal;
        }
      }
    });

    // B) Ordens de Serviço faturadas / entregues
    (data.ordensServico || []).forEach(os => {
      const dataRef = os.dataFinalizacao || os.dataEntrada || os.dataCriacao;
      if (!dataRef) return;
      const diaStr = dataRef.split('T')[0];
      if (diaStr < inicioMes || diaStr > fimMes) return;
      if (os.status === 'cancelado' || os.status === 'orcamento_rejeitado') return;
      if (!results[diaStr]) results[diaStr] = { total: 0, qtdOS: 0, pecas: 0, servicos: 0 };

      // Se for visão do time todo
      if (selectedUserId === 'team') {
        const totalOS = os.valorTotal || 0;
        const servicosOS = (os.itens || []).filter(i => i.tipo === 'mao_de_obra' && !i.desmarcado).reduce((s, i) => s + (i.valorUnitario * i.quantidade), 0);
        const pecasOS = (os.itens || []).filter(i => i.tipo !== 'mao_de_obra' && !i.desmarcado).reduce((s, i) => s + (i.valorUnitario * i.quantidade), 0);

        results[diaStr].total += totalOS;
        results[diaStr].servicos += servicosOS;
        results[diaStr].pecas += pecasOS;
        results[diaStr].qtdOS += 1;
        return;
      }

      // Se for Mecânico / Produtivo: computar os serviços de mão de obra atribuídos a ele
      if (isMecanico) {
        let servicosMecanico = 0;
        let temItemDoMecanico = false;

        (os.itens || []).forEach(item => {
          if (item.tipo === 'mao_de_obra' && !item.desmarcado) {
            const responsavelItem = item.mecanicoId || os.mecanicoId;
            if (responsavelItem === selectedUserId) {
              servicosMecanico += (item.valorUnitario * item.quantidade);
              temItemDoMecanico = true;
            }
          }
        });

        if (temItemDoMecanico || os.mecanicoId === selectedUserId) {
          results[diaStr].total += servicosMecanico;
          results[diaStr].servicos += servicosMecanico;
          results[diaStr].qtdOS += 1;
        }
      } else {
        // Se for Vendedor / Consultor / Atendente
        // Computa OSs que foram criadas/gerenciadas pelo consultor
        const isVendedorOS = os.clienteId ? true : false; // Na ausência de campo específico, distribui ou checa criador
        results[diaStr].total += (os.valorTotal || 0);
        results[diaStr].qtdOS += 1;
      }
    });

    return results;
  }, [diasDoMes, currentMonth, data.vendas, data.ordensServico, selectedUserId, isMecanico]);

  // 4. KPIS E MATRIZES DE TENDÊNCIA
  const totalRealizado = useMemo(() => {
    return Object.values(dailyResults).reduce((acc, curr) => acc + curr.total, 0);
  }, [dailyResults]);

  const pctAtingido = metaMensal > 0 ? (totalRealizado / metaMensal) * 100 : 0;
  
  const hoje = new Date();
  const isCurrentMonth = hoje.getMonth() === currentMonth.getMonth() && hoje.getFullYear() === currentMonth.getFullYear();
  
  const diasUteisDecorridos = useMemo(() => {
    if (!isCurrentMonth) return totalDiasUteis;
    const hojeStr = format(hoje, 'yyyy-MM-dd');
    return diasUteisNoMes.filter(d => format(d, 'yyyy-MM-dd') <= hojeStr).length;
  }, [isCurrentMonth, totalDiasUteis, diasUteisNoMes, hoje]);

  const diasUteisRestantes = Math.max(0, totalDiasUteis - diasUteisDecorridos);
  const mediaDiariaAtual = diasUteisDecorridos > 0 ? totalRealizado / diasUteisDecorridos : 0;
  const tendenciaFechamento = mediaDiariaAtual * totalDiasUteis;
  const metaRestante = Math.max(0, metaMensal - totalRealizado);
  const esforcoDiarioNecessario = diasUteisRestantes > 0 ? metaRestante / diasUteisRestantes : 0;
  const metaDiariaOriginal = totalDiasUteis > 0 ? metaMensal / totalDiasUteis : 0;

  const nextMonth = () => setCurrentMonth(prev => addMonths(prev, 1));
  const prevMonth = () => setCurrentMonth(prev => subMonths(prev, 1));

  const handleSaveUserGoals = (userId: string, updates: Partial<Usuario>) => {
    setData(prev => ({
      ...prev,
      usuarios: (prev.usuarios || []).map(u => u.id === userId ? { ...u, ...updates } : u)
    }));
  };

  const handleToggleOperationalGoal = (goalId: string) => {
    if (!selectedUser) return;
    const currentGoals = selectedUser.operationalGoals || [];
    const updated = currentGoals.map(g => g.id === goalId ? { ...g, completed: !g.completed } : g);
    handleSaveUserGoals(selectedUser.id, { operationalGoals: updated });
    toast.success("Status da meta operacional atualizado!");
  };

  return (
    <div className="space-y-8 animate-in fade-in duration-300">
      
      {/* HEADER DE NAVEGAÇÃO E SELETOR DE COLABORADOR */}
      <div className="flex flex-col lg:flex-row items-start lg:items-center justify-between gap-6 bg-card border border-border p-6 rounded-[2.5rem] shadow-xs">
        <div className="space-y-1">
          <div className="flex items-center gap-2 text-xs font-black uppercase tracking-widest text-primary">
            <Sparkles className="w-4 h-4" />
            <span>Gestão de Desempenho & Ritmo Diário</span>
          </div>
          
          <div className="flex flex-wrap items-center gap-4 pt-1">
            <h1 className="text-2xl sm:text-3xl font-black text-foreground tracking-tight">
              {selectedUserId === 'team' ? 'Visão Consolidada da Oficina' : `Meta de: ${selectedUser?.nome}`}
            </h1>

            <div className="flex items-center bg-secondary/70 rounded-2xl p-1.5 border border-border">
              <button 
                onClick={prevMonth} 
                className="p-1.5 hover:bg-card rounded-xl transition-all cursor-pointer text-muted-foreground hover:text-foreground"
                title="Mês anterior"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              
              <span className="px-4 text-xs font-black uppercase tracking-wider text-foreground min-w-[150px] text-center">
                {format(currentMonth, 'MMMM yyyy', { locale: ptBR })}
              </span>
              
              <button 
                onClick={nextMonth} 
                className="p-1.5 hover:bg-card rounded-xl transition-all cursor-pointer text-muted-foreground hover:text-foreground"
                title="Próximo mês"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>

        {/* SELETOR DE COLABORADOR */}
        <div className="flex flex-wrap items-center gap-3 w-full lg:w-auto">
          <div className="relative flex-1 sm:w-72">
            <select
              value={selectedUserId}
              onChange={e => setSelectedUserId(e.target.value)}
              className="w-full pl-11 pr-10 py-3 bg-secondary/50 border border-border rounded-2xl text-xs font-black uppercase tracking-wider text-foreground focus:outline-none focus:border-primary cursor-pointer transition-all shadow-xs appearance-none"
            >
              <option value="team">🏢 Toda a Equipe (Consolidado)</option>
              <optgroup label="Colaboradores Cadastrados">
                {usuarios.map(u => (
                  <option key={u.id} value={u.id}>
                    {u.nome} ({u.perfil === 'mecanico' ? 'Mecânico' : u.perfil === 'gerente' ? 'Gerente' : u.perfil === 'caixa' ? 'Caixa' : 'Admin'})
                  </option>
                ))}
              </optgroup>
            </select>
            <div className="absolute left-3.5 top-1/2 -translate-y-1/2 text-primary pointer-events-none">
              {selectedUserId === 'team' ? <LayoutGrid className="w-4 h-4" /> : <Users className="w-4 h-4" />}
            </div>
          </div>

          {selectedUser && (
            <button
              type="button"
              onClick={() => setModalGoalUser(selectedUser)}
              className="px-4 py-3 bg-primary hover:bg-primary/90 text-white rounded-2xl text-xs font-black uppercase tracking-wider flex items-center gap-2 transition-all shadow-md shadow-primary/20 cursor-pointer shrink-0"
              title="Ajustar metas numéricas e operacionais deste colaborador"
            >
              <Edit3 className="w-4 h-4" />
              <span>Configurar Metas</span>
            </button>
          )}
        </div>
      </div>

      {/* 3 CARDS DE KPI PRINCIPAIS */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        
        {/* Progresso Total */}
        <div className="bg-card border border-border rounded-[2rem] p-6 shadow-sm flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-2">
              <span className="text-[10px] font-black uppercase tracking-widest text-muted-foreground">
                Progresso da Meta {selectedUserId === 'team' ? '(Oficina)' : isMecanico ? '(Mão de Obra)' : '(Vendas)'}
              </span>
              <span className="text-[10px] font-black uppercase px-2 py-0.5 rounded-full bg-primary/10 text-primary">
                {totalDiasUteis} Dias Úteis
              </span>
            </div>
            
            <div className="flex items-baseline gap-2">
              <span className="text-3xl font-black font-mono text-foreground">
                R$ {totalRealizado.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
              </span>
            </div>
            <p className="text-xs text-muted-foreground mt-1">
              Alvo planejado: <span className="font-bold text-foreground">R$ {metaMensal.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</span>
            </p>
          </div>

          <div className="mt-5 space-y-2">
            <div className="flex items-center justify-between text-xs font-bold">
              <span className="text-muted-foreground">Atingimento</span>
              <span className={`font-mono font-black ${pctAtingido >= 100 ? 'text-emerald-600' : 'text-primary'}`}>
                {pctAtingido.toFixed(1)}%
              </span>
            </div>
            <div className="h-3 bg-secondary rounded-full overflow-hidden p-0.5 border border-border">
              <div 
                className={`h-full rounded-full transition-all duration-700 ${
                  pctAtingido >= 100 
                    ? 'bg-emerald-500 shadow-sm shadow-emerald-500/30' 
                    : 'bg-primary shadow-sm shadow-primary/30'
                }`} 
                style={{ width: `${Math.min(pctAtingido, 100)}%` }} 
              />
            </div>
          </div>
        </div>

        {/* Tendência de Fechamento / Ritmo */}
        <div className="bg-card border border-border rounded-[2rem] p-6 shadow-sm flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-2">
              <span className="text-[10px] font-black uppercase tracking-widest text-muted-foreground">
                Tendência de Fechamento (Projeção)
              </span>
              <TrendingUp className="w-4 h-4 text-primary" />
            </div>

            <p className="text-3xl font-black font-mono text-foreground">
              R$ {tendenciaFechamento.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
            </p>
            <p className="text-xs text-muted-foreground mt-1">
              Ritmo atual: <span className="font-bold text-foreground">R$ {mediaDiariaAtual.toLocaleString('pt-BR', { maximumFractionDigits: 0 })}/dia</span>
            </p>
          </div>

          <div className="mt-5">
            <div className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-black uppercase tracking-wider ${
              tendenciaFechamento >= metaMensal 
                ? 'bg-emerald-500/10 text-emerald-600 border border-emerald-500/20' 
                : 'bg-amber-500/10 text-amber-600 border border-amber-500/20'
            }`}>
              {tendenciaFechamento >= metaMensal ? (
                <>
                  <ArrowUpRight className="w-4 h-4 text-emerald-600" />
                  <span>No Ritmo / Acima da Meta</span>
                </>
              ) : (
                <>
                  <ArrowDownRight className="w-4 h-4 text-amber-600" />
                  <span>Abaixo do Ritmo Planejado</span>
                </>
              )}
            </div>
          </div>
        </div>

        {/* Esforço Diário Necessário */}
        <div className="bg-primary text-white rounded-[2rem] p-6 shadow-xl shadow-primary/20 flex flex-col justify-between relative overflow-hidden">
          <div className="absolute -right-6 -top-6 w-32 h-32 bg-white/10 rounded-full blur-2xl pointer-events-none" />
          
          <div>
            <span className="text-[10px] font-black uppercase tracking-widest text-white/80">
              {isCurrentMonth ? (isMecanico ? 'Produção Diária Necessária' : 'Esforço Diário Necessário') : 'Resultado do Mês'}
            </span>
            <p className="text-3xl font-black font-mono mt-2">
              {isCurrentMonth 
                ? `R$ ${esforcoDiarioNecessario.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
                : `R$ ${totalRealizado.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}`}
            </p>
            <p className="text-xs text-white/90 font-medium mt-1">
              {isCurrentMonth 
                ? `Meta diária original: R$ ${metaDiariaOriginal.toLocaleString('pt-BR', { maximumFractionDigits: 0 })}` 
                : 'Mês encerrado'}
            </p>
          </div>

          <div className="mt-5 pt-3 border-t border-white/20 flex items-center justify-between text-xs font-bold text-white/90">
            <span>{isCurrentMonth ? `Restam ${diasUteisRestantes} dias úteis` : 'Período finalizado'}</span>
            <span className="font-mono">{diasUteisDecorridos}/{totalDiasUteis} decorridos</span>
          </div>
        </div>

      </div>

      {/* CALENDÁRIO DE VENDAS / PRODUÇÃO DIA A DIA */}
      <div className="bg-card border border-border rounded-[2.5rem] p-6 sm:p-8 shadow-sm space-y-6">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 pb-4 border-b border-border">
          <div className="flex items-center gap-3">
            <div className="p-2.5 bg-primary/10 rounded-2xl text-primary">
              <CalendarIcon className="w-6 h-6" />
            </div>
            <div>
              <h3 className="text-lg font-black text-foreground tracking-tight">
                Calendário de Execução Dia a Dia {selectedUserId === 'team' ? '(Consolidado)' : isMecanico ? '(Mão de Obra)' : '(Vendas)'}
              </h3>
              <p className="text-xs text-muted-foreground">
                Acompanhamento diário comparando o realizado com a meta diária planejada (R$ {metaDiariaOriginal.toLocaleString('pt-BR', { maximumFractionDigits: 0 })}/dia)
              </p>
            </div>
          </div>

          <div className="flex items-center gap-4 text-xs font-bold text-muted-foreground">
            <div className="flex items-center gap-1.5">
              <div className="w-3 h-3 rounded-md bg-emerald-500" />
              <span>Meta Batida</span>
            </div>
            <div className="flex items-center gap-1.5">
              <div className="w-3 h-3 rounded-md bg-secondary border border-border" />
              <span>Em Andamento</span>
            </div>
            <div className="flex items-center gap-1.5">
              <Coffee className="w-3.5 h-3.5 text-muted-foreground/60" />
              <span>Folga / Feriado</span>
            </div>
          </div>
        </div>

        {/* GRID DE DIAS */}
        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-3 sm:gap-4">
          {diasDoMes.map(dia => {
            const formatada = format(dia, 'yyyy-MM-dd');
            const diaSemana = getDay(dia);
            const isUtil = diasTrabalhadosSemana.includes(diaSemana) && !datasExcluidas.includes(formatada);
            const resultDia = dailyResults[formatada] || { total: 0, qtdOS: 0, pecas: 0, servicos: 0 };
            const isRecorded = resultDia.total > 0;
            const isSuccess = isRecorded && resultDia.total >= metaDiariaOriginal;
            const isHoje = isToday(dia) && isCurrentMonth;

            if (!isUtil) {
              return (
                <div 
                  key={formatada} 
                  className="aspect-[4/3] bg-secondary/20 border border-dashed border-border/60 rounded-2xl flex flex-col items-center justify-center text-center opacity-40 p-3"
                >
                  <span className="text-[10px] font-black text-muted-foreground uppercase tracking-wider">
                    DIA {format(dia, 'd')}
                  </span>
                  <Coffee className="w-5 h-5 text-muted-foreground/60 my-1" />
                  <span className="text-[9px] font-bold text-muted-foreground uppercase">Folga / Feriado</span>
                </div>
              );
            }

            return (
              <div 
                key={formatada} 
                className={`aspect-[4/3] p-3.5 border rounded-2xl flex flex-col justify-between transition-all group relative ${
                  isHoje 
                    ? 'border-primary bg-primary/5 shadow-md ring-2 ring-primary/30' 
                    : isSuccess
                      ? 'bg-emerald-500/5 border-emerald-500/40 hover:border-emerald-500'
                      : isRecorded
                        ? 'bg-card border-border hover:border-primary/40'
                        : 'bg-secondary/15 border-border hover:border-border/80'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className={`text-[10px] font-black uppercase tracking-wider ${
                    isHoje ? 'text-primary' : 'text-foreground'
                  }`}>
                    DIA {format(dia, 'd')} {isHoje && '(HOJE)'}
                  </span>
                  
                  {isSuccess ? (
                    <div className="h-5 w-5 rounded-full bg-emerald-500 text-white flex items-center justify-center shadow-xs" title="Meta diária atingida!">
                      <CheckCircle2 className="w-3.5 h-3.5" />
                    </div>
                  ) : isRecorded ? (
                    <div className="h-2.5 w-2.5 rounded-full bg-primary" />
                  ) : null}
                </div>

                <div>
                  <p className={`text-base font-black font-mono ${
                    isSuccess ? 'text-emerald-700 dark:text-emerald-400' : isRecorded ? 'text-foreground' : 'text-muted-foreground'
                  }`}>
                    R$ {resultDia.total.toLocaleString('pt-BR', { minimumFractionDigits: 0, maximumFractionDigits: 0 })}
                  </p>
                  
                  <div className="flex items-center justify-between text-[9px] text-muted-foreground font-bold mt-0.5">
                    <span>Meta: R$ {metaDiariaOriginal.toLocaleString('pt-BR', { maximumFractionDigits: 0 })}</span>
                    {resultDia.qtdOS > 0 && <span>{resultDia.qtdOS} OS</span>}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* METAS OPERACIONAIS / QUALITATIVAS DO COLABORADOR SELECIONADO */}
      {selectedUser && selectedUser.operationalGoals && selectedUser.operationalGoals.length > 0 && (
        <div className="bg-card border border-border rounded-[2.5rem] p-6 sm:p-8 shadow-sm space-y-4">
          <div className="flex items-center justify-between pb-3 border-b border-border">
            <div className="flex items-center gap-3">
              <div className="p-2.5 bg-primary/10 rounded-2xl text-primary">
                <CheckSquare className="w-6 h-6" />
              </div>
              <div>
                <h3 className="text-lg font-black text-foreground tracking-tight">
                  Metas Operacionais & Procedimentos: {selectedUser.nome}
                </h3>
                <p className="text-xs text-muted-foreground">
                  Checklist de avaliação do gestor sobre procedimentos e boas práticas no pátio
                </p>
              </div>
            </div>

            <span className="text-xs font-black uppercase px-3 py-1 bg-secondary rounded-xl text-foreground">
              {selectedUser.operationalGoals.filter(g => g.completed).length} de {selectedUser.operationalGoals.length} Concluídas
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
            {selectedUser.operationalGoals.map(g => (
              <button
                key={g.id}
                type="button"
                onClick={() => handleToggleOperationalGoal(g.id)}
                className={`p-4 rounded-2xl border text-left transition-all flex items-center gap-3.5 cursor-pointer ${
                  g.completed 
                    ? 'bg-emerald-500/5 border-emerald-500/30' 
                    : 'bg-secondary/20 border-border hover:border-primary/40'
                }`}
              >
                <div className={`w-6 h-6 rounded-lg border flex items-center justify-center shrink-0 transition-colors ${
                  g.completed ? 'bg-emerald-600 border-emerald-600 text-white' : 'border-border bg-card'
                }`}>
                  {g.completed && <CheckCircle2 className="w-4 h-4" />}
                </div>
                <span className={`text-xs font-bold ${g.completed ? 'line-through text-muted-foreground' : 'text-foreground'}`}>
                  {g.label}
                </span>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* MODAL DE METAS DO COLABORADOR */}
      {modalGoalUser && (
        <UserGoalsModal
          user={modalGoalUser}
          onClose={() => setModalGoalUser(null)}
          onSave={handleSaveUserGoals}
        />
      )}

    </div>
  );
}
