import { useMemo } from 'react';
import {
  ComposedChart,
  Bar,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
  TooltipProps,
} from 'recharts';
import { CalendarDays } from 'lucide-react';
import { DailyChartPoint } from '@/types/cashflow';
import { formatCurrency } from '@/utils/cashFlowEngine';

interface Props {
  data: DailyChartPoint[];
  title?: string;
}

export function CashFlowChart({ data, title = 'Fluxo de Caixa Diário' }: Props) {
  // Despesas invertidas para o stackOffset="sign" desenhar barras para baixo
  const chartData = useMemo(() => {
    return data.map(item => ({
      ...item,
      expense: -Math.abs(item.expense),
    }));
  }, [data]);

  const formatYAxis = (val: number) =>
    new Intl.NumberFormat('pt-BR', {
      style: 'currency',
      currency: 'BRL',
      minimumFractionDigits: 0,
      maximumFractionDigits: 0,
    }).format(val);

  const CustomTooltip = ({ active, payload, label }: TooltipProps<number, string>) => {
    if (active && payload && payload.length) {
      const p = payload[0].payload as DailyChartPoint;
      return (
        <div className="p-3.5 rounded-2xl shadow-xl border border-border bg-popover/95 backdrop-blur text-xs space-y-1.5 min-w-[200px]">
          <p className="font-bold text-sm text-foreground">{p.fullDate || label}</p>
          <div className="h-px bg-border/60 my-1" />
          <div className="flex justify-between text-emerald-600 dark:text-emerald-400 font-medium">
            <span>Entradas:</span>
            <span className="font-mono font-bold">{formatCurrency(p.income)}</span>
          </div>
          <div className="flex justify-between text-rose-600 dark:text-rose-400 font-medium">
            <span>Saídas:</span>
            <span className="font-mono font-bold">{formatCurrency(Math.abs(p.expense))}</span>
          </div>
          <div className="flex justify-between text-sky-500 font-semibold pt-1 border-t border-border/50">
            <span>Saldo do Dia:</span>
            <span className="font-mono font-bold">{formatCurrency(p.dailyNetFlow)}</span>
          </div>
          <div className="flex justify-between text-blue-600 dark:text-blue-400 font-bold">
            <span>Saldo Acumulado:</span>
            <span className="font-mono font-bold">{formatCurrency(p.balance)}</span>
          </div>
        </div>
      );
    }
    return null;
  };

  if (!data || data.length === 0) {
    return (
      <div className="p-8 text-center border border-border rounded-2xl bg-card text-muted-foreground text-sm">
        Nenhum dado encontrado para o período.
      </div>
    );
  }

  const numDays = data.length;

  return (
    <div className="p-5 rounded-2xl border border-border bg-card shadow-sm space-y-4">
      <div className="flex items-center gap-2 text-sm font-bold text-foreground">
        <CalendarDays className="w-4 h-4 text-blue-500" />
        {title} ({numDays} {numDays === 1 ? 'dia' : 'dias'})
      </div>

      <div className="h-[380px] w-full">
        <ResponsiveContainer width="100%" height="100%">
          <ComposedChart
            data={chartData}
            margin={{ top: 15, right: 20, left: 10, bottom: 5 }}
            stackOffset="sign"
          >
            <CartesianGrid strokeDasharray="3 3" stroke="currentColor" opacity={0.1} vertical={false} />
            <XAxis
              dataKey="day"
              tick={{ fill: 'currentColor', opacity: 0.6, fontSize: 11 }}
              axisLine={false}
              tickLine={false}
            />
            {/* Eixo Esquerdo: Entradas e Saídas */}
            <YAxis
              yAxisId="left"
              tick={{ fill: 'currentColor', opacity: 0.6, fontSize: 11 }}
              axisLine={false}
              tickLine={false}
              tickFormatter={formatYAxis}
            />
            {/* Eixo Direito: Saldo Acumulado */}
            <YAxis
              yAxisId="right"
              orientation="right"
              tick={{ fill: '#3b82f6', fontSize: 11 }}
              axisLine={false}
              tickLine={false}
              tickFormatter={formatYAxis}
            />
            <Tooltip content={<CustomTooltip />} />
            <Legend
              wrapperStyle={{ paddingTop: '15px' }}
              formatter={value => <span className="text-xs text-foreground font-medium">{value}</span>}
            />
            <Bar
              yAxisId="left"
              dataKey="income"
              name="Entradas"
              fill="#10b981"
              radius={[4, 4, 0, 0]}
              maxBarSize={36}
              stackId="flow"
            />
            <Bar
              yAxisId="left"
              dataKey="expense"
              name="Saídas"
              fill="#f43f5e"
              radius={[4, 4, 0, 0]}
              maxBarSize={36}
              stackId="flow"
            />
            <Line
              yAxisId="right"
              type="monotone"
              dataKey="balance"
              name="Saldo Acumulado"
              stroke="#3b82f6"
              strokeWidth={2.5}
              dot={{ fill: '#3b82f6', r: 3 }}
              activeDot={{ r: 5 }}
            />
          </ComposedChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}
