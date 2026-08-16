"use client";

import { useMemo, useState } from 'react';
import { useApp } from '@/contexts/AppContext';
import { 
  ChevronLeft, ChevronRight, Target, TrendingUp, 
  ArrowUpRight, Coffee, Info, User, Calendar as CalendarIcon 
} from 'lucide-react';
import { 
  format, startOfMonth, endOfMonth, eachDayOfInterval, 
  isSameDay, isToday, isFuture, getDay, addMonths, subMonths 
} from 'date-fns';
import { ptBR } from 'date-fns/locale';

export function DailyGoalsView() {
  const { data } = useApp();
  const [currentMonth, setCurrentMonth] = useState(new Date());
  const [selectedVendedorId, setSelectedVendedorId] = useState<string>('geral');

  const config = data.oficinaConfig;
  const diasTrabalhadosSemana = config?.diasTrabalhadosSemana || [1, 2, 3, 4, 5];
  const datasExcluidas = config?.datasExcluidas || [];

  // Meta do Vendedor ou Geral
  const metaMensal = useMemo(() => {
    if (selectedVendedorId === 'geral') return config?.metaMensal || 0;
    const userMeta = config?.metasVendedores?.find(m => m.usuarioId === selectedVendedorId);
    return userMeta?.valor || 0;
  }, [selectedVendedorId, config]);

  // Intervalo do mês selecionado
  const diasDoMes = useMemo(() => eachDayOfInterval({
    start: startOfMonth(currentMonth),
    end: endOfMonth(currentMonth)
  }), [currentMonth]);

  // Filtrar apenas dias úteis do mês
  const diasUteisNoMes = useMemo(() => diasDoMes.filter(dia => {
    const diaSemana = getDay(dia);
    const formatada = format(dia, 'yyyy-MM-dd');
    return diasTrabalhadosSemana.includes(diaSemana) && !datasExcluidas.includes(formatada);
  }), [diasDoMes, diasTrabalhadosSemana, datasExcluidas]);

  const metaDiaria = metaMensal > 0 && diasUteisNoMes.length > 0 
    ? metaMensal / diasUteisNoMes.length 
    : 0;

  // Cálculos de Performance
  const vendasNoMes = useMemo(() => {
    const inicio = format(startOfMonth(currentMonth), 'yyyy-MM-dd');
    const fim = format(endOfMonth(currentMonth), 'yyyy-MM-dd');
    
    return data.vendas.filter(v => 
      v.status === 'paga' && 
      v.dataVenda >= inicio && 
      v.dataVenda <= fim &&
      (selectedVendedorId === 'geral' || v.vendedorId === selectedVendedorId)
    );
  }, [data.vendas, currentMonth, selectedVendedorId]);

  const totalVendido = vendasNoMes.reduce((s, v) => s + v.valorTotal, 0);
  const atingimentoPercent = metaMensal > 0 ? (totalVendido / metaMensal) * 100 : 0;

  const uteisPassados = diasUteisNoMes.filter(d => !isFuture(d) || isToday(d)).length;
  const uteisRestantes = diasUteisNoMes.length - uteisPassados;

  const tendenciaValor = uteisPassados > 0 
    ? (totalVendido / uteisPassados) * diasUteisNoMes.length 
    : 0;

  const esforcoDiario = uteisRestantes > 0 
    ? Math.max(0, (metaMensal - totalVendido) / uteisRestantes) 
    : 0;

  const nextMonth = () => setCurrentMonth(prev => addMonths(prev, 1));
  const prevMonth = () => setCurrentMonth(prev => subMonths(prev, 1));

  return (
    <div className="space-y-6">
      {/* Header Performance */}
      <div className="flex flex-col sm:flex-row items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <div className="flex flex-col">
            <p className="text-[10px] font-black uppercase tracking-[0.2em] text-muted-foreground">Performance Comercial</p>
            <h2 className="text-3xl font-black text-foreground tracking-tight">
              Meta de: 
              <select 
                value={selectedVendedorId}
                onChange={e => setSelectedVendedorId(e.target.value)}
                className="ml-2 bg-transparent border-none font-black text-primary p-0 focus:ring-0 cursor-pointer hover:opacity-80 transition-all outline-none"
              >
                <option value="geral">Oficina (Geral)</option>
                {data.usuarios.filter(u => u.ativo).map(u => (
                  <option key={u.id} value={u.id}>{u.nome}</option>
                ))}
              </select>
            </h2>
          </div>
          
          <div className="flex items-center bg-secondary/50 rounded-xl p-1 border border-border ml-4">
             <button onClick={prevMonth} className="p-1 hover:bg-card rounded-lg transition-colors"><ChevronLeft className="w-4 h-4" /></button>
             <span className="px-4 text-[11px] font-black uppercase tracking-widest text-foreground">
               {format(currentMonth, 'MMMM yyyy', { locale: ptBR })}
             </span>
             <button onClick={nextMonth} className="p-1 hover:bg-card rounded-lg transition-colors"><ChevronRight className="w-4 h-4" /></button>
          </div>
        </div>
      </div>

      {/* Cards de KPIs Principais */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="bg-card border border-border rounded-[2rem] p-6 shadow-sm">
           <p className="text-[10px] font-black uppercase tracking-widest text-muted-foreground mb-4">Progresso da Meta</p>
           <div className="space-y-1">
             <p className="text-2xl font-black font-mono">R$ {totalVendido.toLocaleString()} <span className="text-xs text-muted-foreground font-normal">de R$ {metaMensal.toLocaleString()}</span></p>
             <div className="flex items-center gap-2">
                <div className="flex-1 h-2 bg-secondary rounded-full overflow-hidden">
                   <div className="h-full bg-primary" style={{ width: `${Math.min(atingimentoPercent, 100)}%` }} />
                </div>
                <span className="text-[10px] font-black text-primary">{atingimentoPercent.toFixed(1)}%</span>
             </div>
           </div>
        </div>

        <div className="bg-card border border-border rounded-[2rem] p-6 shadow-sm">
           <p className="text-[10px] font-black uppercase tracking-widest text-muted-foreground mb-4">Tendência de Fechamento</p>
           <p className="text-2xl font-black font-mono mb-2">R$ {tendenciaValor.toLocaleString(undefined, { maximumFractionDigits: 0 })}</p>
           <span className={`status-badge text-[9px] ${tendenciaValor >= metaMensal ? 'bg-status-success/10 text-status-success' : 'bg-status-warning/10 text-status-warning'}`}>
             <TrendingUp className="w-3 h-3 mr-1" />
             {tendenciaValor >= metaMensal ? 'Acima da Meta' : 'Abaixo da Meta'}
           </span>
        </div>

        <div className="bg-primary text-white rounded-[2rem] p-6 shadow-lg shadow-primary/20 relative overflow-hidden">
           <div className="absolute -right-4 -top-4 w-24 h-24 bg-white/10 rounded-full blur-2xl" />
           <p className="text-[10px] font-black uppercase tracking-widest text-white/70 mb-4">Esforço Diário Necessário</p>
           <p className="text-3xl font-black font-mono">R$ {esforcoDiario.toLocaleString(undefined, { minimumFractionDigits: 2 })}</p>
           <p className="text-[10px] mt-2 text-white/80 font-bold uppercase tracking-wider">Faltam {uteisRestantes} dias úteis</p>
        </div>
      </div>

      {/* Grid de Calendário de Vendas */}
      <div className="bg-card border border-border rounded-[2.5rem] p-8 shadow-sm">
         <div className="flex items-center justify-between mb-8">
            <div className="flex items-center gap-2">
               <CalendarIcon className="w-5 h-5 text-primary" />
               <h3 className="text-lg font-black text-foreground">Calendário de Vendas</h3>
            </div>
            <span className="text-[10px] font-black uppercase text-muted-foreground tracking-widest">{diasUteisNoMes.length} Dias Úteis Configurados</span>
         </div>

         <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-4">
            {diasDoMes.map(dia => {
              const formatada = format(dia, 'yyyy-MM-dd');
              const isUtil = diasTrabalhadosSemana.includes(getDay(dia)) && !datasExcluidas.includes(formatada);
              const totalDia = vendasNoMes
                .filter(v => v.dataVenda.startsWith(formatada))
                .reduce((s, v) => s + v.valorTotal, 0);

              if (!isUtil) {
                return (
                  <div key={formatada} className="aspect-[4/3] bg-secondary/30 border border-border/50 rounded-2xl flex flex-col items-center justify-center text-center opacity-40">
                     <p className="text-[10px] font-black text-muted-foreground mb-1 uppercase tracking-tighter">DIA {format(dia, 'd')}</p>
                     <Coffee className="w-4 h-4 text-muted-foreground/50 mb-1" />
                     <p className="text-[8px] font-bold text-muted-foreground uppercase">Folga / Feriado</p>
                  </div>
                );
              }

              const isHoje = isToday(dia);

              return (
                <div key={formatada} className={`aspect-[4/3] p-4 border rounded-2xl flex flex-col transition-all group ${
                  isHoje 
                    ? 'border-primary bg-primary/5 shadow-lg ring-2 ring-primary/20' 
                    : 'border-border bg-card hover:border-primary/50'
                }`}>
                   <p className={`text-[10px] font-black mb-auto uppercase tracking-tighter ${isHoje ? 'text-primary' : 'text-muted-foreground'}`}>
                     DIA {format(dia, 'd')} {isHoje && '(HOJE)'}
                   </p>
                   <div className="mt-2">
                      <p className="text-sm font-black text-foreground font-mono">R$ {totalDia.toLocaleString()}</p>
                      <p className="text-[9px] font-bold text-muted-foreground uppercase mt-0.5">Meta: R$ {metaDiaria.toLocaleString(undefined, { maximumFractionDigits: 0 })}</p>
                   </div>
                </div>
              );
            })}
         </div>
      </div>
    </div>
  );
}