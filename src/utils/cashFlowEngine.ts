import { 
  format, startOfDay, endOfDay, differenceInCalendarDays, 
  addDays, isSameDay 
} from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { CashFlowRecord, CashFlowKPIsData, DailyChartPoint } from '../types/cashflow';

// Classifica se a transação já foi realizada ou é apenas previsão
export function isRealizedStatus(status?: string): boolean {
  if (!status) return false;
  const s = status.toLowerCase().trim();
  return ['conciliado', 'quitado', 'pago', 'recebido', 'realizado', 'confirmado'].some(term => s.includes(term));
}

// Verifica se a transação deve ser excluída das somas de fluxo (cancelados / transferências internas)
export function isExcludedRecord(record: CashFlowRecord): boolean {
  const sit = (record.Situação || '').toLowerCase().trim();
  const desc = (record.Descrição || '').toLowerCase().trim();
  const status = (record.Status || '').toLowerCase().trim();
  return (
    sit.includes('cancelad') || 
    status.includes('cancelad') || 
    sit.includes('estornad') ||
    sit.includes('transfer') || 
    status.includes('transfer') ||
    desc.includes('transfer') ||
    record.sourceType === 'transferencia'
  );
}

// Formatação Monetária
export function formatCurrency(value: number): string {
  return new Intl.NumberFormat('pt-BR', {
    style: 'currency',
    currency: 'BRL',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(value);
}

/**
 * Calcula os KPIs do Fluxo de Caixa para o período selecionado
 */
export function calculateKPIs(
  recordsInPeriod: CashFlowRecord[],
  allRecords: CashFlowRecord[],
  startDate: Date | null
): CashFlowKPIsData {
  if (!startDate) {
    return {
      saldoAnterior: 0, entradaTotal: 0, saidaTotal: 0,
      entradaRealizada: 0, saidaRealizada: 0, entradaPrevista: 0, saidaPrevista: 0,
      saldoAtual: 0, saldoRealizado: 0, entradaRealizadaCount: 0,
      saidaRealizadaCount: 0, entradaPrevistaCount: 0, saidaPrevistaCount: 0
    };
  }

  const startOfPeriod = startOfDay(startDate);

  // 1. Saldo Anterior: busca saldo base ou soma tudo anterior à data de início
  let saldoAnterior = 0;
  const initialBalanceRecord = allRecords
    .filter(r => (r.SaldoEmConta || 0) !== 0)
    .sort((a, b) => a.DataParsed.getTime() - b.DataParsed.getTime())[0];

  if (initialBalanceRecord) {
    saldoAnterior = initialBalanceRecord.SaldoEmConta || 0;
    const startCountDate = initialBalanceRecord.DataParsed;

    allRecords.forEach(r => {
      if (isExcludedRecord(r)) return;
      if (isSameDay(r.DataParsed, startCountDate) && r.SaldoEmConta === initialBalanceRecord.SaldoEmConta) return;

      if (r.DataParsed >= startCountDate && r.DataParsed < startOfPeriod) {
        saldoAnterior += r.Valor;
      }
    });
  } else {
    allRecords.forEach(r => {
      if (isExcludedRecord(r)) return;
      if (r.DataParsed < startOfPeriod) {
        saldoAnterior += r.Valor;
      }
    });
  }

  // 2. Movimentações no Período Selecionado
  let entradaTotal = 0, saidaTotal = 0;
  let entradaRealizada = 0, saidaRealizada = 0;
  let entradaPrevista = 0, saidaPrevista = 0;
  let entradaRealizadaCount = 0, saidaRealizadaCount = 0;
  let entradaPrevistaCount = 0, saidaPrevistaCount = 0;

  recordsInPeriod.forEach(r => {
    if (isExcludedRecord(r)) return;
    const val = Math.abs(r.Valor);
    const realized = isRealizedStatus(r.Status);

    if (r.Valor > 0) {
      entradaTotal += val;
      if (realized) {
        entradaRealizada += val;
        entradaRealizadaCount++;
      } else {
        entradaPrevista += val;
        entradaPrevistaCount++;
      }
    } else if (r.Valor < 0) {
      saidaTotal += val;
      if (realized) {
        saidaRealizada += val;
        saidaRealizadaCount++;
      } else {
        saidaPrevista += val;
        saidaPrevistaCount++;
      }
    }
  });

  return {
    saldoAnterior,
    entradaTotal,
    saidaTotal,
    entradaRealizada,
    saidaRealizada,
    entradaPrevista,
    saidaPrevista,
    saldoAtual: saldoAnterior + entradaTotal - saidaTotal,
    saldoRealizado: saldoAnterior + entradaRealizada - saidaRealizada,
    entradaRealizadaCount,
    saidaRealizadaCount,
    entradaPrevistaCount,
    saidaPrevistaCount,
  };
}

/**
 * Prepara a série temporal contínua para o Gráfico Diário (sem buracos nos dias sem vendas)
 */
export function prepareChartData(
  records: CashFlowRecord[],
  startDate: Date,
  endDate: Date,
  initialBalance: number
): DailyChartPoint[] {
  const dailyMovements = new Map<string, { income: number; expense: number }>();
  const start = startOfDay(startDate);
  const end = endOfDay(endDate);

  records.forEach(r => {
    if (isExcludedRecord(r)) return;
    const dateKey = format(r.DataParsed, 'yyyy-MM-dd');
    const val = Math.abs(r.Valor);
    const item = dailyMovements.get(dateKey) || { income: 0, expense: 0 };

    if (r.Valor > 0) item.income += val;
    else if (r.Valor < 0) item.expense += val;

    dailyMovements.set(dateKey, item);
  });

  const points: DailyChartPoint[] = [];
  let runningBalance = initialBalance;
  let current = start;
  const numDays = Math.max(1, differenceInCalendarDays(end, start) + 1);

  for (let i = 0; i < numDays; i++) {
    const key = format(current, 'yyyy-MM-dd');
    const mov = dailyMovements.get(key) || { income: 0, expense: 0 };
    const net = mov.income - mov.expense;
    runningBalance += net;

    points.push({
      day: format(current, 'dd/MM', { locale: ptBR }),
      fullDate: format(current, 'dd/MM/yyyy', { locale: ptBR }),
      income: mov.income,
      expense: mov.expense,
      dailyNetFlow: net,
      balance: runningBalance,
    });

    current = addDays(current, 1);
  }

  return points;
}
