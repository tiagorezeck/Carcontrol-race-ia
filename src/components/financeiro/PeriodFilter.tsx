import { useState, useMemo } from 'react';
import { 
  ChevronLeft, 
  ChevronRight, 
  Calendar as CalendarIcon, 
  ChevronDown, 
  ArrowLeft,
  Check
} from 'lucide-react';
import { format, addMonths, subMonths, startOfMonth, endOfMonth, startOfDay, endOfDay, startOfWeek, endOfWeek, subDays, startOfYear, endOfYear } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Calendar } from '@/components/ui/calendar';
import { cn } from '@/lib/utils';
import { DateRange } from 'react-day-picker';

export type PeriodoPreset = 'hoje' | 'semana' | 'mes_atual' | 'mes_anterior' | 'tres_meses' | 'ano' | 'personalizado';

interface Props {
  periodo: PeriodoPreset;
  setPeriodo: (p: PeriodoPreset) => void;
  dataInicio: string;
  dataFim: string;
  setDataInicio: (d: string) => void;
  setDataFim: (d: string) => void;
}

const PRESETS: { key: PeriodoPreset; label: string }[] = [
  { key: 'hoje', label: 'Hoje' },
  { key: 'semana', label: 'Esta Semana' },
  { key: 'mes_atual', label: 'Mês Atual' },
  { key: 'mes_anterior', label: 'Mês Anterior' },
  { key: 'tres_meses', label: 'Últimos 3 meses' },
  { key: 'ano', label: 'Este Ano' },
];

export function getDateRange(periodo: PeriodoPreset, customInicio?: string, customFim?: string): { inicio: string; fim: string } {
  const now = new Date();
  const fmt = (d: Date) => format(d, 'yyyy-MM-dd');
  
  switch (periodo) {
    case 'hoje':
      return { inicio: fmt(startOfDay(now)), fim: fmt(endOfDay(now)) };
    case 'semana':
      return { inicio: fmt(startOfWeek(now, { weekStartsOn: 0 })), fim: fmt(endOfWeek(now, { weekStartsOn: 0 })) };
    case 'mes_atual':
      return { inicio: fmt(startOfMonth(now)), fim: fmt(endOfMonth(now)) };
    case 'mes_anterior': {
      const prev = subMonths(now, 1);
      return { inicio: fmt(startOfMonth(prev)), fim: fmt(endOfMonth(prev)) };
    }
    case 'tres_meses':
      return { inicio: fmt(subMonths(now, 3)), fim: fmt(now) };
    case 'ano':
      return { inicio: fmt(startOfYear(now)), fim: fmt(endOfYear(now)) };
    case 'personalizado':
      return { inicio: customInicio || fmt(now), fim: customFim || fmt(now) };
    default:
      return { inicio: fmt(startOfMonth(now)), fim: fmt(endOfMonth(now)) };
  }
}

export function PeriodFilter({ periodo, setPeriodo, dataInicio, dataFim, setDataInicio, setDataFim }: Props) {
  const [isOpen, setIsOpen] = useState(false);
  const [view, setView] = useState<'menu' | 'calendar'>('menu');
  const [range, setRange] = useState<DateRange | undefined>({
    from: new Date(dataInicio + 'T12:00:00'),
    to: new Date(dataFim + 'T12:00:00')
  });

  const labelPrincipal = useMemo(() => {
    const startDate = new Date(dataInicio + 'T12:00:00');
    const endDate = new Date(dataFim + 'T12:00:00');

    if (periodo === 'hoje') return 'Hoje';
    if (periodo === 'semana') return 'Esta Semana';
    if (periodo === 'tres_meses') return 'Últimos 3 Meses';
    if (periodo === 'ano') return `Ano ${format(startDate, 'yyyy')}`;
    if (periodo === 'personalizado') {
      return `${format(startDate, 'dd/MM')} - ${format(endDate, 'dd/MM')}`;
    }

    const monthFormatted = format(startDate, "MMMM 'de' yy", { locale: ptBR });
    return monthFormatted.replace(/^\w/, (c) => c.toUpperCase());
  }, [periodo, dataInicio, dataFim]);

  const handlePrevMonth = () => {
    const current = new Date(dataInicio + 'T12:00:00');
    const prev = subMonths(current, 1);
    setPeriodo('personalizado');
    setDataInicio(format(startOfMonth(prev), 'yyyy-MM-dd'));
    setDataFim(format(endOfMonth(prev), 'yyyy-MM-dd'));
  };

  const handleNextMonth = () => {
    const current = new Date(dataInicio + 'T12:00:00');
    const next = addMonths(current, 1);
    setPeriodo('personalizado');
    setDataInicio(format(startOfMonth(next), 'yyyy-MM-dd'));
    setDataFim(format(endOfMonth(next), 'yyyy-MM-dd'));
  };

  const selectPreset = (key: PeriodoPreset) => {
    setPeriodo(key);
    const { inicio, fim } = getDateRange(key);
    setDataInicio(inicio);
    setDataFim(fim);
    setIsOpen(false);
  };

  const applyCustom = () => {
    if (range?.from && range?.to) {
      setPeriodo('personalizado');
      setDataInicio(format(range.from, 'yyyy-MM-dd'));
      setDataFim(format(range.to, 'yyyy-MM-dd'));
      setIsOpen(false);
      setView('menu');
    }
  };

  return (
    <div className="flex items-center justify-center shrink-0">
      <div className="inline-flex items-center bg-secondary/80 hover:bg-secondary border border-border rounded-full p-0.5 shadow-xs whitespace-nowrap shrink-0 transition-colors">
        <button 
          onClick={handlePrevMonth}
          className="p-1 hover:bg-background rounded-full transition-colors text-muted-foreground hover:text-foreground shrink-0"
          title="Mês Anterior"
        >
          <ChevronLeft className="w-3.5 h-3.5" />
        </button>

        <Popover open={isOpen} onOpenChange={(open) => { setIsOpen(open); if(!open) setView('menu'); }}>
          <PopoverTrigger asChild>
            <button className="flex items-center gap-1.5 px-2.5 py-1 hover:bg-background rounded-full transition-colors group whitespace-nowrap outline-none">
              <CalendarIcon className="w-3.5 h-3.5 text-primary shrink-0" />
              <span className="text-xs font-bold text-foreground tracking-tight whitespace-nowrap leading-none">
                {labelPrincipal}
              </span>
              <ChevronDown className={cn("w-3 h-3 text-muted-foreground transition-transform duration-200 shrink-0", isOpen && "rotate-180")} />
            </button>
          </PopoverTrigger>
          <PopoverContent className="w-72 p-0 bg-popover border-border shadow-2xl rounded-2xl overflow-hidden" align="center">
            {view === 'menu' ? (
              <div className="p-2">
                <div className="px-4 py-3">
                  <span className="text-[10px] font-black text-muted-foreground uppercase tracking-widest">Períodos</span>
                </div>
                <div className="space-y-0.5">
                  {PRESETS.map((p) => (
                    <button
                      key={p.key}
                      onClick={() => selectPreset(p.key)}
                      className={cn(
                        "w-full flex items-center justify-between px-4 py-2.5 text-sm font-medium rounded-xl transition-all",
                        periodo === p.key ? "bg-primary/10 text-primary" : "text-muted-foreground hover:bg-secondary hover:text-foreground"
                      )}
                    >
                      {p.label}
                      {periodo === p.key && <Check className="w-4 h-4" />}
                    </button>
                  ))}
                </div>
                <div className="mt-2 pt-2 border-t border-border">
                  <button
                    onClick={() => setView('calendar')}
                    className="w-full flex items-center gap-3 px-4 py-3 text-sm font-bold text-primary hover:bg-primary/5 rounded-xl transition-all"
                  >
                    <CalendarIcon className="w-4 h-4" />
                    Período Personalizado
                  </button>
                </div>
              </div>
            ) : (
              <div className="p-0">
                <div className="flex items-center gap-2 p-4 border-b border-border">
                  <button onClick={() => setView('menu')} className="p-1 hover:bg-secondary rounded-lg text-muted-foreground">
                    <ArrowLeft className="w-4 h-4" />
                  </button>
                  <span className="text-sm font-bold text-foreground">Personalizado</span>
                </div>
                <div className="p-2">
                  <Calendar
                    initialFocus
                    mode="range"
                    defaultMonth={range?.from}
                    selected={range}
                    onSelect={setRange}
                    numberOfMonths={1}
                    locale={ptBR}
                    className="bg-transparent"
                  />
                </div>
                <div className="p-4 border-t border-border flex items-center justify-between gap-3">
                  <button 
                    onClick={() => { setRange(undefined); }}
                    className="text-xs font-bold text-muted-foreground hover:text-foreground transition-colors"
                  >
                    LIMPAR
                  </button>
                  <button 
                    onClick={applyCustom}
                    disabled={!range?.from || !range?.to}
                    className="flex-1 bg-primary text-primary-foreground py-2 rounded-xl text-sm font-bold hover:opacity-90 disabled:opacity-50 transition-all"
                  >
                    Aplicar
                  </button>
                </div>
              </div>
            )}
          </PopoverContent>
        </Popover>

        <button 
          onClick={handleNextMonth}
          className="p-1 hover:bg-background rounded-full transition-colors text-muted-foreground hover:text-foreground shrink-0"
          title="Próximo Mês"
        >
          <ChevronRight className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
}