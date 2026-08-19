import { useState, useMemo } from 'react';
import { format } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { 
  ChevronDown, ChevronRight, ListPlus, ListMinus, 
  CheckCircle2, Clock, ArrowUpRight, ArrowDownRight, User, Tag, CreditCard, Pencil, XCircle, ArrowLeftRight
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
  const [statusFilter, setStatusFilter] = useState<'todos' | 'realizado' | 'previsto_credito' | 'previsto_debito' | 'cancelado'>('todos');

  // Helper para verificar cancelamento
  const checkIsCancelled = (r: CashFlowRecord) => {
    const sit = (r.Situação || '').toLowerCase().trim();
    const st = (r.Status || '').toLowerCase().trim();
    return sit.includes('cancelad') || st.includes('cancelad') || sit.includes('estornad') || st.includes('estornad');
  };

  // Helper para verificar transferência
  const checkIsTransfer = (r: CashFlowRecord) => {
    const sit = (r.Situação || '').toLowerCase().trim();
    const st = (r.Status || '').toLowerCase().trim();
    const desc = (r.Descrição || '').toLowerCase().trim();
    return r.sourceType === 'transferencia' || sit.includes('transfer') || st.includes('transfer') || desc.includes('transfer');
  };

  // Agrupa os registros por dia separando Realizado, Previsto Crédito (+), Previsto Débito (-) e Cancelados
  const dailyGroups = useMemo(() => {
    const map = new Map<string, { 
      date: Date; 
      netRealized: number; 
      previstoEntradas: number; 
      previstoSaidas: number;
      canceladosCount: number;
      canceladosTotal: number;
      items: CashFlowRecord[] 
    }>();

    records.forEach(r => {
      const isRealized = isRealizedStatus(r.Status);
      const isExcluded = isExcludedRecord(r);
      const isCancelled = checkIsCancelled(r);
      const isIncome = r.Valor >= 0;

      // Aplicar Filtro de Status
      if (statusFilter === 'realizado' && (!isRealized || isCancelled)) return;
      if (statusFilter === 'previsto_credito' && (isRealized || isCancelled || !isIncome)) return;
      if (statusFilter === 'previsto_debito' && (isRealized || isCancelled || isIncome)) return;
      if (statusFilter === 'cancelado' && !isCancelled) return;

      const key = format(r.DataParsed, 'yyyy-MM-dd');
      const group = map.get(key) || { 
        date: r.DataParsed, 
        netRealized: 0, 
        previstoEntradas: 0, 
        previstoSaidas: 0,
        canceladosCount: 0,
        canceladosTotal: 0,
        items: [] 
      };

      if (!isExcluded) {
        if (isCancelled) {
          group.canceladosCount += 1;
          group.canceladosTotal += Math.abs(r.Valor);
        } else if (isRealized) {
          group.netRealized += r.Valor;
        } else {
          // Lançamento Previsto
          if (isIncome) {
            group.previstoEntradas += r.Valor;
          } else {
            group.previstoSaidas += r.Valor; // número negativo
          }
        }
      }

      group.items.push(r);
      map.set(key, group);
    });

    return Array.from(map.values()).sort((a, b) => b.date.getTime() - a.date.getTime());
  }, [records, statusFilter]);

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

  return (
    <div className="rounded-2xl border border-border bg-card shadow-sm overflow-hidden">
      {editingRecord && (
        <EditTransactionModal
          record={editingRecord}
          onClose={() => setEditingRecord(null)}
        />
      )}

      {/* Header com botões de filtro e expandir/recolher tudo */}
      <div className="p-3.5 border-b border-border flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-card">
        <div>
          <h3 className="font-bold text-sm text-foreground flex items-center gap-2">
            Lançamentos Diários DFC
            <span className="text-[10px] px-2 py-0.5 rounded-full bg-primary/10 text-primary font-black uppercase">
              Fluxo Detalhado
            </span>
          </h3>
          <p className="text-[11px] text-muted-foreground">
            Valores Realizados no caixa, Créditos/Débitos Previstos e Cancelamentos visualmente separados.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Tabs de Filtro: Todos, Realizados, Previsto Crédito (+), Previsto Débito (-), Cancelados */}
          <div className="flex bg-muted/60 p-0.5 rounded-xl border border-border/60 text-xs font-bold overflow-x-auto">
            <button
              onClick={() => setStatusFilter('todos')}
              className={`px-2.5 py-1 rounded-lg transition-all whitespace-nowrap ${
                statusFilter === 'todos' 
                  ? 'bg-card text-foreground shadow-2xs font-black' 
                  : 'text-muted-foreground hover:text-foreground'
              }`}
            >
              Todos
            </button>
            <button
              onClick={() => setStatusFilter('realizado')}
              className={`px-2.5 py-1 rounded-lg transition-all flex items-center gap-1 whitespace-nowrap ${
                statusFilter === 'realizado' 
                  ? 'bg-emerald-600 text-white shadow-2xs font-black' 
                  : 'text-muted-foreground hover:text-foreground'
              }`}
            >
              <CheckCircle2 className="w-3 h-3" /> Realizados
            </button>
            <button
              onClick={() => setStatusFilter('previsto_credito')}
              className={`px-2.5 py-1 rounded-lg transition-all flex items-center gap-1 whitespace-nowrap ${
                statusFilter === 'previsto_credito' 
                  ? 'bg-amber-500 text-white shadow-2xs font-black' 
                  : 'text-muted-foreground hover:text-foreground'
              }`}
            >
              <Clock className="w-3 h-3" /> A Receber (+)
            </button>
            <button
              onClick={() => setStatusFilter('previsto_debito')}
              className={`px-2.5 py-1 rounded-lg transition-all flex items-center gap-1 whitespace-nowrap ${
                statusFilter === 'previsto_debito' 
                  ? 'bg-rose-500 text-white shadow-2xs font-black' 
                  : 'text-muted-foreground hover:text-foreground'
              }`}
            >
              <Clock className="w-3 h-3" /> A Pagar (-)
            </button>
            <button
              onClick={() => setStatusFilter('cancelado')}
              className={`px-2.5 py-1 rounded-lg transition-all flex items-center gap-1 whitespace-nowrap ${
                statusFilter === 'cancelado' 
                  ? 'bg-zinc-700 text-white shadow-2xs font-black' 
                  : 'text-muted-foreground hover:text-foreground'
              }`}
            >
              <XCircle className="w-3 h-3" /> Cancelados
            </button>
          </div>

          <button
            onClick={toggleAll}
            className="flex items-center gap-1 text-xs px-2.5 py-1 rounded-xl border border-border hover:bg-muted font-bold transition shadow-2xs"
          >
            {isAllExpanded ? <ListMinus className="w-3.5 h-3.5" /> : <ListPlus className="w-3.5 h-3.5" />}
            <span>{isAllExpanded ? 'Recolher' : 'Expandir'}</span>
          </button>
        </div>
      </div>

      {dailyGroups.length === 0 ? (
        <div className="p-8 text-center text-muted-foreground text-sm">
          Nenhum lançamento no período para o filtro selecionado.
        </div>
      ) : (
        /* Lista de Dias */
        <div className="divide-y divide-border/60">
          {dailyGroups.map(group => {
            const key = format(group.date, 'yyyy-MM-dd');
            const isExpanded = expandedDays.has(key);
            const isRealizedPositive = group.netRealized >= 0;

            return (
              <div key={key} className="transition">
                {/* Linha do Dia (Accordion Header) */}
                <div
                  onClick={() => toggleDay(key)}
                  className="p-3 sm:px-4 flex flex-col md:flex-row md:items-center justify-between gap-2 cursor-pointer hover:bg-muted/40 transition select-none"
                >
                  {/* Esquerda: Ícone Expandir + Data + Contador */}
                  <div className="flex items-center gap-2">
                    {isExpanded ? (
                      <ChevronDown className="w-4 h-4 text-muted-foreground shrink-0" />
                    ) : (
                      <ChevronRight className="w-4 h-4 text-muted-foreground shrink-0" />
                    )}
                    <span className="text-sm font-bold text-foreground capitalize">
                      {format(group.date, "EEEE, dd 'de' MMMM", { locale: ptBR })}
                    </span>
                    <span className="text-[10px] px-2 py-0.5 rounded-full bg-secondary text-muted-foreground font-bold shrink-0">
                      {group.items.length} {group.items.length === 1 ? 'item' : 'itens'}
                    </span>
                  </div>

                  {/* Direita: Quebra clara dos Valores (Realizado vs Previsto Crédito vs Previsto Débito vs Cancelados) */}
                  <div className="flex flex-wrap items-center justify-start md:justify-end gap-2 text-right">
                    {/* Previsto a Receber (Crédito) */}
                    {group.previstoEntradas > 0 && (
                      <div className="flex items-center gap-1 text-[11px] px-2 py-0.5 rounded-lg bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 font-mono font-bold border border-emerald-500/20">
                        <span className="text-[9px] uppercase font-sans font-semibold">A Receber:</span>
                        <span>{formatCurrency(group.previstoEntradas)}</span>
                      </div>
                    )}

                    {/* Previsto a Pagar (Débito) */}
                    {group.previstoSaidas < 0 && (
                      <div className="flex items-center gap-1 text-[11px] px-2 py-0.5 rounded-lg bg-rose-500/10 text-rose-600 dark:text-rose-400 font-mono font-bold border border-rose-500/20">
                        <span className="text-[9px] uppercase font-sans font-semibold">A Pagar:</span>
                        <span>{formatCurrency(Math.abs(group.previstoSaidas))}</span>
                      </div>
                    )}

                    {/* Cancelados no Dia */}
                    {group.canceladosCount > 0 && (
                      <div className="flex items-center gap-1 text-[10px] px-2 py-0.5 rounded-lg bg-muted text-muted-foreground/70 font-mono font-medium border border-border line-through">
                        <span>{group.canceladosCount} cancelado{group.canceladosCount > 1 ? 's' : ''} ({formatCurrency(group.canceladosTotal)})</span>
                      </div>
                    )}

                    {/* Realizado no Caixa (Caixa Principal Liquidado) */}
                    <div className="flex items-center gap-1.5 pl-2 border-l border-border/50">
                      <span className="text-[9px] uppercase font-black tracking-wider text-muted-foreground hidden sm:inline">
                        Caixa Liquidado:
                      </span>
                      <span
                        className={`font-mono font-black text-sm ${
                          isRealizedPositive ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'
                        }`}
                      >
                        {formatCurrency(group.netRealized)}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Detalhes dos Lançamentos do Dia */}
                {isExpanded && (
                  <div className="bg-muted/20 divide-y divide-border/30 border-t border-border/40">
                    {group.items.map((item, idx) => {
                      const isIncome = item.Valor >= 0;
                      const realized = isRealizedStatus(item.Status);
                      const isCancelled = checkIsCancelled(item);
                      const isTransfer = checkIsTransfer(item);
                      const isPrevisto = !realized && !isCancelled && !isTransfer;

                      // Definição visual por status e sinal
                      let valorColorClass = 'text-foreground';
                      let statusBadge = null;

                      if (isCancelled) {
                        valorColorClass = 'text-muted-foreground/50 line-through opacity-60 font-medium';
                        statusBadge = (
                          <span className="text-[10px] px-2 py-0.5 rounded bg-muted text-muted-foreground/70 border border-border line-through flex items-center gap-1 font-medium">
                            <XCircle className="w-3 h-3" /> Cancelado
                          </span>
                        );
                      } else if (isTransfer) {
                        valorColorClass = 'text-slate-400 dark:text-slate-500 font-semibold';
                        statusBadge = (
                          <span className="text-[10px] px-2 py-0.5 rounded bg-slate-500/10 text-slate-400 border border-slate-500/20 flex items-center gap-1 font-medium">
                            <ArrowLeftRight className="w-3 h-3" /> Transferência
                          </span>
                        );
                      } else if (realized) {
                        valorColorClass = isIncome 
                          ? 'text-emerald-600 dark:text-emerald-400 font-bold' 
                          : 'text-rose-600 dark:text-rose-400 font-bold';
                        statusBadge = (
                          <span className={`text-[10px] px-2 py-0.5 rounded border flex items-center gap-1 font-bold ${
                            isIncome 
                              ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/30' 
                              : 'bg-rose-500/10 text-rose-600 dark:text-rose-400 border-rose-500/30'
                          }`}>
                            <CheckCircle2 className="w-3 h-3" /> {isIncome ? 'Realizado (+ Receita)' : 'Realizado (- Despesa)'}
                          </span>
                        );
                      } else if (isPrevisto) {
                        valorColorClass = isIncome 
                          ? 'text-amber-600 dark:text-amber-400 font-bold' 
                          : 'text-rose-500 dark:text-rose-400 font-bold';
                        statusBadge = (
                          <span className={`text-[10px] px-2 py-0.5 rounded border flex items-center gap-1 font-bold ${
                            isIncome 
                              ? 'bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/30' 
                              : 'bg-orange-500/10 text-orange-600 dark:text-orange-400 border-orange-500/30'
                          }`}>
                            <Clock className="w-3 h-3" /> {isIncome ? 'Previsto (+ A Receber)' : 'Previsto (- A Pagar)'}
                          </span>
                        );
                      }

                      return (
                        <div
                          key={idx}
                          onClick={() => setEditingRecord(item)}
                          className={`p-2.5 px-4 sm:px-6 flex flex-col gap-1 cursor-pointer hover:bg-muted/50 transition group ${
                            isCancelled ? 'opacity-50 bg-muted/10' : ''
                          }`}
                        >
                          <div className="flex items-center justify-between gap-3">
                            {/* Descrição + Ícone de Ação */}
                            <div className="flex items-center gap-2 min-w-0">
                              {isCancelled ? (
                                <XCircle className="w-3.5 h-3.5 text-muted-foreground/50 shrink-0" />
                              ) : isTransfer ? (
                                <ArrowLeftRight className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                              ) : isIncome ? (
                                <ArrowUpRight className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                              ) : (
                                <ArrowDownRight className="w-3.5 h-3.5 text-rose-500 shrink-0" />
                              )}
                              <span className={`text-xs font-semibold transition-colors truncate ${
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
                                className="p-1 rounded text-muted-foreground hover:text-primary hover:bg-primary/10 transition-colors shrink-0 ml-0.5"
                                title="Editar Lançamento"
                              >
                                <Pencil className="w-3 h-3" />
                              </button>
                            </div>

                            {/* Status Badge + Valor Formatado */}
                            <div className="flex items-center gap-2 shrink-0">
                              {statusBadge}
                              <span className={`font-mono text-xs text-right min-w-[85px] ${valorColorClass}`}>
                                {formatCurrency(item.Valor)}
                              </span>
                            </div>
                          </div>

                          {/* Metadados secundários (Cliente, Categoria, Forma) */}
                          <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[11px] text-muted-foreground ml-5">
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
                              <span className="flex items-center gap-1 capitalize font-mono text-[10px]">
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
      )}
    </div>
  );
}
