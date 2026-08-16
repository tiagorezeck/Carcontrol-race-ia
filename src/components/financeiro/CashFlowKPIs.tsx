import { TrendingUp, TrendingDown, ArrowLeftRight, Wallet } from 'lucide-react';
import { CashFlowKPIsData } from '@/types/cashflow';
import { formatCurrency } from '@/utils/cashFlowEngine';

interface Props {
  kpis: CashFlowKPIsData;
}

export function CashFlowKPIs({ kpis }: Props) {
  const saldoDoDia = kpis.entradaTotal - kpis.saidaTotal;

  const cards = [
    {
      title: 'ENTRADA TOTAL (REALIZADO + PREVISTO)',
      value: formatCurrency(kpis.entradaTotal),
      subValue: `Realizado: ${formatCurrency(kpis.entradaRealizada)} (${kpis.entradaRealizadaCount}) | Previsto: ${formatCurrency(kpis.entradaPrevista)} (${kpis.entradaPrevistaCount})`,
      icon: TrendingUp,
      colorClass: 'text-emerald-600 dark:text-emerald-400',
      bgClass: 'bg-emerald-500/10',
    },
    {
      title: 'SAÍDA TOTAL (REALIZADO + PREVISTO)',
      value: formatCurrency(kpis.saidaTotal),
      subValue: `Realizado: ${formatCurrency(kpis.saidaRealizada)} (${kpis.saidaRealizadaCount}) | Previsto: ${formatCurrency(kpis.saidaPrevista)} (${kpis.saidaPrevistaCount})`,
      icon: TrendingDown,
      colorClass: 'text-rose-600 dark:text-rose-400',
      bgClass: 'bg-rose-500/10',
    },
    {
      title: 'SALDO DO DIA (REALIZADO + PREVISTO)',
      value: formatCurrency(saldoDoDia),
      subValue: `Previsto: ${formatCurrency(kpis.entradaPrevista - kpis.saidaPrevista)}`,
      icon: ArrowLeftRight,
      colorClass: saldoDoDia >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400',
      bgClass: saldoDoDia >= 0 ? 'bg-emerald-500/10' : 'bg-rose-500/10',
    },
    {
      title: 'SALDO ACUMULADO',
      value: formatCurrency(kpis.saldoAtual),
      subValue: `Saldo Dia Anterior: ${formatCurrency(kpis.saldoAnterior)}`,
      icon: Wallet,
      colorClass: kpis.saldoAtual >= 0 ? 'text-blue-600 dark:text-blue-400' : 'text-rose-600 dark:text-rose-400',
      bgClass: kpis.saldoAtual >= 0 ? 'bg-blue-500/10' : 'bg-rose-500/10',
      highlight: true,
    },
  ];

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
      {cards.map((card, idx) => {
        const Icon = card.icon;
        return (
          <div
            key={idx}
            className={`p-4 rounded-2xl border border-border bg-card shadow-sm flex flex-col justify-between ${
              card.highlight ? 'ring-2 ring-blue-500/30' : ''
            }`}
          >
            <div className="flex items-start justify-between gap-2">
              <div className="space-y-1 min-w-0">
                <p className="text-[10px] font-extrabold text-muted-foreground uppercase tracking-wider truncate">
                  {card.title}
                </p>
                <p className={`text-xl font-black font-mono tracking-tight ${card.colorClass}`}>
                  {card.value}
                </p>
              </div>
              <div className={`p-2.5 rounded-xl shrink-0 ${card.bgClass}`}>
                <Icon className={`w-5 h-5 ${card.colorClass}`} />
              </div>
            </div>
            <p className="text-[11px] text-muted-foreground mt-3 pt-2 border-t border-border/50 font-medium truncate">
              {card.subValue}
            </p>
          </div>
        );
      })}
    </div>
  );
}
