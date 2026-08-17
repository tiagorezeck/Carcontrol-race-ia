import { useState, useMemo } from 'react';
import { format } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { 
  ChevronDown, ChevronRight, ListPlus, ListMinus, 
  CheckCircle, Clock, ArrowUp, ArrowDown, User, Tag, CreditCard, Pencil 
} from 'lucide-react';
import { CashFlowRecord } from '@/types/cashflow';
import { formatCurrency, isExcludedRecord, isRealizedStatus } from '@/utils/cashFlowEngine';
import { EditTransactionModal } from './EditTransactionModal';

interface Props {
  records: CashFlowRecord[];
}

export function DailyTransactionsList({ records }: Props) {
  const [expandedDays, setExpandedDays] = useState<Set<string>>(new Set());
  const [isAllExpanded, setIsAllExpanded] = useState(false);
  const [editingRecord, setEditingRecord] = useState<CashFlowRecord | null>(null);

  // Agrupa os registros por dia em ordem decrescente
  const dailyGroups = useMemo(() => {
    const map = new Map<string, { date: Date; net: number; items: CashFlowRecord[] }>();

    records.forEach(r => {
      const key = format(r.DataParsed, 'yyyy-MM-dd');
      const group = map.get(key) || { date: r.DataParsed, net: 0, items: [] };

      if (!isExcludedRecord(r)) {
        group.net += r.Valor;
      }
      group.items.push(r);
      map.set(key, group);
    });

    return Array.from(map.values()).sort((a, b) => b.date.getTime() - a.date.getTime());
  }, [records]);

  const toggleDay = (key: string) => {
    const next = new Set(expandedDays);
    if (next.has(key)) next.delete(key);
    else next.add(key);
    setExpandedDays(next);
  };

  const toggleAll = () => {
    if (isAllExpanded) {
      setExpandedDays(new Set());
      setIsAllExpanded(false);
    } else {
      setExpandedDays(new Set(dailyGroups.map(g => format(g.date, 'yyyy-MM-dd'))));
      setIsAllExpanded(true);
    }
  };

  if (dailyGroups.length === 0) {
    return (
      <div className="p-8 text-center border border-border rounded-2xl bg-card text-muted-foreground text-sm">
        Nenhum lançamento no período selecionado.
      </div>
    );
  }

  return (
    <div className="rounded-2xl border border-border bg-card shadow-sm overflow-hidden">
      {editingRecord && (
        <EditTransactionModal
          record={editingRecord}
          onClose={() => setEditingRecord(null)}
        />
      )}

      {/* Header com botão de expandir/recolher tudo */}
      <div className="p-4 border-b border-border flex items-center justify-between bg-card">
        <div>
          <h3 className="font-bold text-sm sm:text-base text-foreground">
            Lançamentos Diários
          </h3>
          <p className="text-[11px] text-muted-foreground">
            Clique em qualquer lançamento para visualizar ou editar os detalhes
          </p>
        </div>
        <button
          onClick={toggleAll}
          className="flex items-center gap-1.5 text-xs px-3 py-1.5 rounded-xl border border-border hover:bg-muted font-bold transition shadow-xs"
        >
          {isAllExpanded ? <ListMinus className="w-3.5 h-3.5" /> : <ListPlus className="w-3.5 h-3.5" />}
          <span>{isAllExpanded ? 'Recolher Todos' : 'Expandir Todos'}</span>
        </button>
      </div>

      {/* Lista de Dias */}
      <div className="divide-y divide-border/60">
        {dailyGroups.map(group => {
          const key = format(group.date, 'yyyy-MM-dd');
          const isExpanded = expandedDays.has(key);
          const isPositive = group.net >= 0;

          return (
            <div key={key} className="transition">
              {/* Linha do Dia (Accordion Header) */}
              <div
                onClick={() => toggleDay(key)}
                className="p-3.5 sm:px-5 flex items-center justify-between cursor-pointer hover:bg-muted/40 transition select-none"
              >
                <div className="flex items-center gap-2.5">
                  {isExpanded ? (
                    <ChevronDown className="w-4 h-4 text-muted-foreground" />
                  ) : (
                    <ChevronRight className="w-4 h-4 text-muted-foreground" />
                  )}
                  <span className="text-sm font-semibold text-foreground capitalize">
                    {format(group.date, "EEEE, dd 'de' MMMM", { locale: ptBR })}
                  </span>
                  <span className="text-[11px] px-2.5 py-0.5 rounded-full bg-secondary text-muted-foreground font-bold">
                    {group.items.length} {group.items.length === 1 ? 'lançamento' : 'lançamentos'}
                  </span>
                </div>

                <div className="text-right">
                  <span
                    className={`font-mono font-bold text-sm ${
                      isPositive ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'
                    }`}
                  >
                    {formatCurrency(group.net)}
                  </span>
                </div>
              </div>

              {/* Detalhes dos Lançamentos do Dia */}
              {isExpanded && (
                <div className="bg-muted/20 divide-y divide-border/30 border-t border-border/40">
                  {group.items.map((item, idx) => {
                    const isIncome = item.Valor >= 0;
                    const realized = isRealizedStatus(item.Status);
                    const situacaoLower = (item.Situação || '').toLowerCase().trim();
                    const statusLower = (item.Status || '').toLowerCase().trim();
                    const descLower = (item.Descrição || '').toLowerCase().trim();

                    const isCancelled = situacaoLower.includes('cancelad') || statusLower.includes('cancelad') || situacaoLower.includes('estornad');
                    const isTransfer = situacaoLower.includes('transfer') || statusLower.includes('transfer') || descLower.includes('transfer') || item.sourceType === 'transferencia';
                    const isPrevisto = !realized && !isCancelled && !isTransfer;

                    // Definição de cores do valor e badges conforme padrão DFC
                    let valorColorClass = 'text-foreground';
                    if (isCancelled) {
                      valorColorClass = 'text-muted-foreground/50 line-through opacity-60';
                    } else if (isTransfer) {
                      valorColorClass = 'text-slate-400 dark:text-slate-500 font-semibold';
                    } else if (isPrevisto) {
                      valorColorClass = 'text-amber-500 dark:text-amber-400 font-bold';
                    } else if (realized) {
                      valorColorClass = isIncome ? 'text-emerald-600 dark:text-emerald-400 font-bold' : 'text-rose-600 dark:text-rose-400 font-bold';
                    }

                    return (
                      <div
                        key={idx}
                        onClick={() => setEditingRecord(item)}
                        className={`p-3 px-5 sm:px-8 flex flex-col gap-1 cursor-pointer hover:bg-muted/50 transition group ${
                          isCancelled ? 'opacity-50 bg-muted/10' : ''
                        }`}
                      >
                        <div className="flex items-center justify-between gap-3">
                          <div className="flex items-center gap-2 min-w-0">
                            {isCancelled ? (
                              <ArrowDown className="w-3.5 h-3.5 text-muted-foreground/50 shrink-0" />
                            ) : isTransfer ? (
                              <ArrowUp className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                            ) : isIncome ? (
                              <ArrowUp className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                            ) : (
                              <ArrowDown className="w-3.5 h-3.5 text-rose-500 shrink-0" />
                            )}
                            <span className={`text-sm font-semibold transition-colors truncate ${
                              isCancelled 
                                ? 'text-muted-foreground/60 line-through' 
                                : 'text-foreground group-hover:text-primary'
                            }`}>
                              {item.Descrição || item.Cliente || 'Sem descrição'}
                            </span>
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                setEditingRecord(item);
                              }}
                              className="p-1 rounded-md text-muted-foreground hover:text-primary hover:bg-primary/10 transition-colors shrink-0 ml-1"
                              title="Editar Lançamento"
                            >
                              <Pencil className="w-3.5 h-3.5" />
                            </button>
                          </div>

                          <div className="flex items-center gap-3 shrink-0">
                            <div className="flex items-center gap-1 text-xs">
                              {isCancelled ? (
                                <span className="flex items-center gap-1 text-muted-foreground/60 line-through font-medium">
                                  Cancelado
                                </span>
                              ) : isTransfer ? (
                                <span className="flex items-center gap-1 text-slate-400 dark:text-slate-500 font-medium">
                                  Transferência
                                </span>
                              ) : realized ? (
                                <span className="flex items-center gap-1 text-emerald-600 dark:text-emerald-400 font-medium">
                                  <CheckCircle className="w-3 h-3" /> Realizado
                                </span>
                              ) : (
                                <span className="flex items-center gap-1 text-amber-500 dark:text-amber-400 font-medium">
                                  <Clock className="w-3 h-3" /> Previsto
                                </span>
                              )}
                            </div>
                            <span className={`font-mono text-sm text-right min-w-[90px] ${valorColorClass}`}>
                              {formatCurrency(item.Valor)}
                            </span>
                          </div>
                        </div>

                        {/* Metadados secundários */}
                        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground ml-5">
                          {item.Cliente && (
                            <span className="flex items-center gap-1">
                              <User className="w-3 h-3 opacity-60" /> {item.Cliente}
                            </span>
                          )}
                          {item.Categoria && (
                            <span className="flex items-center gap-1">
                              <Tag className="w-3 h-3 opacity-60" /> {item.Categoria}
                              {item.SubCategoria ? ` / ${item.SubCategoria}` : ''}
                            </span>
                          )}
                          {item.FormaPagamento && (
                            <span className="flex items-center gap-1 capitalize">
                              <CreditCard className="w-3 h-3 opacity-60" /> {item.FormaPagamento}
                            </span>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
