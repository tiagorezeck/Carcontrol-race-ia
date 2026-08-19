import { TrendingUp, TrendingDown, ArrowLeftRight, Wallet, CheckCircle2, Clock } from 'lucide-react';
import { CashFlowKPIsData } from '@/types/cashflow';
import { formatCurrency } from '@/utils/cashFlowEngine';

interface Props {
  kpis: CashFlowKPIsData;
}

export function CashFlowKPIs({ kpis }: Props) {
  // Cálculos do Saldo do Período
  const saldoPeriodoRealizado = kpis.entradaRealizada - kpis.saidaRealizada;
  const saldoPeriodoPrevisto = kpis.entradaPrevista - kpis.saidaPrevista;
  const saldoPeriodoTotal = kpis.entradaTotal - kpis.saidaTotal;

  // Lista estruturada dos 4 cards com Realizado em Destaque, Previsto e Soma Total
  const cards = [
    {
      title: 'ENTRADA TOTAL',
      icon: TrendingUp,
      colorClass: 'text-emerald-600 dark:text-emerald-400',
      bgClass: 'bg-emerald-500/10',
      borderClass: 'border-emerald-500/20',
      
      // Realizado (Destaque principal)
      realizadoLabel: 'Realizado',
      realizadoValue: formatCurrency(kpis.entradaRealizada),
      realizadoBadge: `${kpis.entradaRealizadaCount} liq.`,
      
      // Previsto
      previstoLabel: 'Previsto',
      previstoValue: formatCurrency(kpis.entradaPrevista),
      
      // Soma Total
      somaLabel: 'Soma Total',
      somaValue: formatCurrency(kpis.entradaTotal),
    },
    {
      title: 'SAÍDA TOTAL',
      icon: TrendingDown,
      colorClass: 'text-rose-600 dark:text-rose-400',
      bgClass: 'bg-rose-500/10',
      borderClass: 'border-rose-500/20',
      
      // Realizado (Destaque principal)
      realizadoLabel: 'Realizado',
      realizadoValue: formatCurrency(kpis.saidaRealizada),
      realizadoBadge: `${kpis.saidaRealizadaCount} pag.`,
      
      // Previsto
      previstoLabel: 'Previsto',
      previstoValue: formatCurrency(kpis.saidaPrevista),
      
      // Soma Total
      somaLabel: 'Soma Total',
      somaValue: formatCurrency(kpis.saidaTotal),
    },
    {
      title: 'SALDO DO PERÍODO',
      icon: ArrowLeftRight,
      colorClass: saldoPeriodoRealizado >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400',
      bgClass: saldoPeriodoRealizado >= 0 ? 'bg-emerald-500/10' : 'bg-rose-500/10',
      borderClass: 'border-primary/20',
      
      // Realizado (Destaque principal)
      realizadoLabel: 'Realizado',
      realizadoValue: formatCurrency(saldoPeriodoRealizado),
      realizadoBadge: 'Liquidado',
      
      // Previsto
      previstoLabel: 'Previsto',
      previstoValue: formatCurrency(saldoPeriodoPrevisto),
      
      // Soma Total
      somaLabel: 'Soma Total',
      somaValue: formatCurrency(saldoPeriodoTotal),
    },
    {
      title: 'SALDO ACUMULADO',
      icon: Wallet,
      colorClass: kpis.saldoRealizado >= 0 ? 'text-blue-600 dark:text-blue-400' : 'text-rose-600 dark:text-rose-400',
      bgClass: kpis.saldoRealizado >= 0 ? 'bg-blue-500/10' : 'bg-rose-500/10',
      borderClass: 'border-blue-500/30',
      highlight: true,
      
      // Realizado (Destaque principal)
      realizadoLabel: 'Saldo Realizado',
      realizadoValue: formatCurrency(kpis.saldoRealizado),
      realizadoBadge: `Ant: ${formatCurrency(kpis.saldoAnterior)}`,
      
      // Previsto
      previstoLabel: 'Previsto Mês',
      previstoValue: formatCurrency(saldoPeriodoPrevisto),
      
      // Soma Total
      somaLabel: 'Projetado',
      somaValue: formatCurrency(kpis.saldoAtual),
    },
  ];

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3">
      {cards.map((card, idx) => {
        const Icon = card.icon;
        return (
          <div
            key={idx}
            className={`p-3 rounded-xl border bg-card shadow-2xs flex flex-col justify-between space-y-2 transition-all hover:shadow-xs ${
              card.highlight ? 'ring-1 ring-blue-500/30 border-blue-500/40' : 'border-border'
            }`}
          >
            {/* Topo Compacto: Título + Badge + Ícone */}
            <div className="flex items-center justify-between gap-1.5 border-b border-border/40 pb-1.5">
              <div className="flex items-center gap-1.5 truncate">
                <span className="text-[10px] font-black uppercase text-muted-foreground tracking-wider truncate">
                  {card.title}
                </span>
                <span className="text-[9px] font-mono text-muted-foreground bg-muted px-1.2 py-0.2 rounded font-medium shrink-0">
                  {card.realizadoBadge}
                </span>
              </div>
              <div className={`p-1 rounded-lg shrink-0 ${card.bgClass}`}>
                <Icon className={`w-3.5 h-3.5 ${card.colorClass}`} />
              </div>
            </div>

            {/* Valor Realizado (Principal) */}
            <div>
              <div className="flex items-center gap-1 text-[10px] font-bold text-muted-foreground">
                <CheckCircle2 className="w-3 h-3 text-emerald-500 shrink-0" />
                <span>{card.realizadoLabel}:</span>
              </div>
              <p className={`text-lg font-black font-mono tracking-tight leading-tight ${card.colorClass}`}>
                {card.realizadoValue}
              </p>
            </div>

            {/* Valor Previsto (Compacto) */}
            <div className="flex items-center justify-between bg-muted/30 border border-border/30 px-2 py-1 rounded-lg text-[11px]">
              <span className="text-muted-foreground font-medium flex items-center gap-1">
                <Clock className="w-3 h-3 text-amber-500 shrink-0" />
                {card.previstoLabel}:
              </span>
              <span className="font-mono font-bold text-foreground">
                {card.previstoValue}
              </span>
            </div>

            {/* Soma Total Discreta mantida no rodapé do card */}
            <div className="flex items-center justify-between text-[10px] px-1 pt-1 border-t border-border/30">
              <span className="font-semibold text-[9px] uppercase tracking-wider text-muted-foreground">
                {card.somaLabel}:
              </span>
              <span className="font-mono font-bold text-foreground text-[10px]">
                {card.somaValue}
              </span>
            </div>
          </div>
        );
      })}
    </div>
  );
}
