"use client";

import { useMemo } from 'react';
import { useApp } from '@/contexts/AppContext';
import { Target, TrendingUp, Calendar, ArrowUpRight, ArrowDownRight, Info } from 'lucide-react';
import { format, startOfMonth, endOfMonth, eachDayOfInterval, isPast, isToday } from 'date-fns';

export function GoalTracker() {
  const { data } = useApp();
  const config = data.oficinaConfig;
  
  const metaMensal = config?.metaMensal || 0;
  const diasTrabalhadosSemana = config?.diasTrabalhadosSemana || [1, 2, 3, 4, 5]; // Default Seg-Sex
  const datasExcluidas = config?.datasExcluidas || [];

  // 1. Calcular Vendas do Mês Atual
  const faturamentoMes = useMemo(() => {
    const agora = new Date();
    const inicioMes = format(startOfMonth(agora), 'yyyy-MM-dd');
    return data.vendas
      .filter(v => v.status === 'paga' && v.dataVenda >= inicioMes)
      .reduce((s, v) => s + v.valorTotal, 0);
  }, [data.vendas]);

  // 2. Lógica de Dias Úteis Dinâmica
  const statsDias = useMemo(() => {
    const agora = new Date();
    const intervaloMes = eachDayOfInterval({
      start: startOfMonth(agora),
      end: endOfMonth(agora)
    });

    // Filtra dias que são trabalhados na semana E não são feriados/datas excluídas
    const diasUteisNoMes = intervaloMes.filter(dia => {
      const diaSemana = dia.getDay();
      const formatada = format(dia, 'yyyy-MM-dd');
      return diasTrabalhadosSemana.includes(diaSemana) && !datasExcluidas.includes(formatada);
    });

    const totalUteis = diasUteisNoMes.length;
    const uteisPassados = diasUteisNoMes.filter(d => isPast(d) || isToday(d)).length;
    const uteisRestantes = totalUteis - uteisPassados;

    return { totalUteis, uteisPassados, uteisRestantes };
  }, [diasTrabalhadosSemana, datasExcluidas]);

  // 3. Cálculos Dinâmicos
  const faltante = Math.max(0, metaMensal - faturamentoMes);
  const metaDiariaOriginal = statsDias.totalUteis > 0 ? metaMensal / statsDias.totalUteis : 0;
  
  const metaDiariaReajustada = statsDias.uteisRestantes > 0 
    ? faltante / statsDias.uteisRestantes 
    : 0;

  const tendenciaValor = statsDias.uteisPassados > 0 
    ? (faturamentoMes / statsDias.uteisPassados) * statsDias.totalUteis 
    : 0;
  
  const tendenciaPercent = metaMensal > 0 ? (tendenciaValor / metaMensal) * 100 : 0;
  const atingimentoAtual = metaMensal > 0 ? (faturamentoMes / metaMensal) * 100 : 0;

  const isPositiva = tendenciaValor >= metaMensal;

  if (metaMensal === 0) {
    return (
      <div className="bg-card border border-border rounded-[2rem] p-8 text-center">
        <Target className="w-12 h-12 text-muted-foreground/20 mx-auto mb-4" />
        <p className="text-sm text-muted-foreground font-bold">Meta mensal não configurada.</p>
        <p className="text-[10px] text-muted-foreground mt-1">Vá em Configurações para definir sua meta e dias de trabalho.</p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Target className="w-5 h-5 text-primary" />
          <h3 className="text-sm font-black text-foreground uppercase tracking-widest">Acompanhamento de Meta</h3>
        </div>
        <div className="flex items-center gap-2 px-3 py-1 bg-secondary rounded-full border border-border">
          <Calendar className="w-3 h-3 text-muted-foreground" />
          <span className="text-[10px] font-black text-muted-foreground uppercase">Dia {statsDias.uteisPassados} de {statsDias.totalUteis} Úteis</span>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="bg-card border border-border rounded-[2rem] p-6 shadow-sm relative overflow-hidden">
          <div className="absolute -right-4 -top-4 w-24 h-24 bg-primary/5 rounded-full blur-2xl" />
          <p className="text-[10px] font-black text-muted-foreground uppercase tracking-widest mb-4">Progresso Real</p>
          <div className="flex items-end justify-between mb-2">
            <span className="text-3xl font-black font-mono text-foreground">R$ {faturamentoMes.toLocaleString()}</span>
            <span className="text-sm font-black text-primary">{atingimentoAtual.toFixed(1)}%</span>
          </div>
          <div className="w-full h-3 bg-secondary rounded-full overflow-hidden">
            <div className="h-full bg-primary transition-all duration-1000" style={{ width: `${Math.min(atingimentoAtual, 100)}%` }} />
          </div>
          <p className="text-[10px] text-muted-foreground mt-3 font-bold">Meta: R$ {metaMensal.toLocaleString()}</p>
        </div>

        <div className="bg-card border border-border rounded-[2rem] p-6 shadow-sm">
          <p className="text-[10px] font-black text-muted-foreground uppercase tracking-widest mb-4">Meta Diária (Reajustada)</p>
          <div className="flex items-center gap-3 mb-1">
            <span className="text-2xl font-black font-mono text-foreground">R$ {metaDiariaReajustada.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
            {metaDiariaReajustada > metaDiariaOriginal ? (
              <div className="p-1 bg-status-danger/10 text-status-danger rounded-md"><ArrowUpRight className="w-4 h-4" /></div>
            ) : (
              <div className="p-1 bg-status-success/10 text-status-success rounded-md"><ArrowDownRight className="w-4 h-4" /></div>
            )}
          </div>
          <p className="text-[10px] text-muted-foreground font-bold">{statsDias.uteisRestantes} dias restantes</p>
          <div className="mt-4 pt-4 border-t border-border flex justify-between items-center">
            <span className="text-[9px] font-black text-muted-foreground uppercase">Meta Base Diária:</span>
            <span className="text-[10px] font-mono font-bold text-muted-foreground">R$ {metaDiariaOriginal.toFixed(0)}</span>
          </div>
        </div>

        <div className={`bg-card border-2 rounded-[2rem] p-6 shadow-sm transition-colors ${isPositiva ? 'border-status-success/20' : 'border-status-warning/20'}`}>
          <div className="flex items-center justify-between mb-4">
            <p className="text-[10px] font-black text-muted-foreground uppercase tracking-widest">Tendência de Fechamento</p>
            <TrendingUp className={`w-4 h-4 ${isPositiva ? 'text-status-success' : 'text-status-warning'}`} />
          </div>
          <div className="flex items-end justify-between mb-1">
            <span className={`text-2xl font-black font-mono ${isPositiva ? 'text-status-success' : 'text-status-warning'}`}>
              R$ {tendenciaValor.toLocaleString(undefined, { maximumFractionDigits: 0 })}
            </span>
          </div>
          <p className={`text-[10px] font-bold ${isPositiva ? 'text-status-success' : 'text-status-warning'}`}>
            Projeção: {tendenciaPercent.toFixed(1)}% da meta
          </p>
          <div className="mt-4 p-2 bg-secondary/50 rounded-xl flex items-start gap-2">
            <Info className="w-3 h-3 text-muted-foreground shrink-0 mt-0.5" />
            <p className="text-[9px] text-muted-foreground leading-tight">Cálculo dinâmico considerando feriados e dias de folga configurados.</p>
          </div>
        </div>
      </div>
    </div>
  );
}