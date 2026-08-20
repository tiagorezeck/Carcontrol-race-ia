import type { MecanicaflowData, Despesa, MovimentacaoCaixa } from '@/types/mecanicaflow';

/**
 * Adiciona M meses a uma data no formato YYYY-MM-DD preservando o dia do mês
 * (respeitando o limite do número de dias de cada mês, ex: 31 de janeiro -> 28 de fevereiro)
 */
export function addMonthsToDate(dateStr: string, monthsToAdd: number): string {
  if (!dateStr || !dateStr.includes('-')) {
    const today = new Date().toISOString().split('T')[0];
    dateStr = today;
  }
  const parts = dateStr.split('-');
  const year = parseInt(parts[0], 10) || new Date().getFullYear();
  const month = parseInt(parts[1], 10) || 1; // 1-12
  const day = parseInt(parts[2], 10) || 1;   // 1-31

  let targetYear = year;
  let targetMonth = month + monthsToAdd;

  while (targetMonth > 12) {
    targetMonth -= 12;
    targetYear += 1;
  }
  while (targetMonth < 1) {
    targetMonth += 12;
    targetYear -= 1;
  }

  // Pega o número máximo de dias do mês de destino
  const maxDays = new Date(targetYear, targetMonth, 0).getDate();
  const targetDay = Math.min(day, maxDays);

  const mm = String(targetMonth).padStart(2, '0');
  const dd = String(targetDay).padStart(2, '0');
  return `${targetYear}-${mm}-${dd}`;
}

/**
 * Calcula a quantidade de meses até dezembro do mesmo ano a partir de uma data inicial.
 * Exemplo: Se a data for 20/08/2026 (Mês 8), retorna 5 (Agosto, Setembro, Outubro, Novembro, Dezembro).
 */
export function getMonthsUntilYearEnd(startDateStr: string): number {
  if (!startDateStr || !startDateStr.includes('-')) return 12;
  const month = parseInt(startDateStr.split('-')[1], 10) || 1;
  return Math.max(1, 12 - month + 1);
}

/**
 * Varre e assegura que todas as contas/despesas marcadas como RECORRENTES
 * estejam com seus lançamentos provisionados de Janeiro a Dezembro do ano atual.
 * Se virou o ano (ex: 2027), provisiona automaticamente de Jan a Dez para o novo ano.
 */
export function ensureYearlyRecurrences(data: MecanicaflowData): MecanicaflowData {
  const currentYear = new Date().getFullYear();
  const updatedDespesas = [...(data.despesas || [])];
  const updatedMovs = [...(data.movimentacoesCaixa || [])];
  let hasChanges = false;

  // 1. Identificar grupos recorrentes em despesas
  const recurringDespesasMap = new Map<string, Despesa>();
  updatedDespesas.forEach(d => {
    if (d.isRecurring || d.recurrentGroupId) {
      const key = d.recurrentGroupId || `${d.descricao}_${d.categoria}_${d.valor}`;
      if (!recurringDespesasMap.has(key)) {
        recurringDespesasMap.set(key, d);
      }
    }
  });

  recurringDespesasMap.forEach((template, groupId) => {
    const templateDay = template.dataVencimento ? parseInt(template.dataVencimento.split('-')[2], 10) : 10;
    
    for (let month = 1; month <= 12; month++) {
      const targetMonthStr = String(month).padStart(2, '0');
      const targetYearStr = String(currentYear);
      const maxDays = new Date(currentYear, month, 0).getDate();
      const actualDay = Math.min(templateDay, maxDays);
      const targetDateStr = `${targetYearStr}-${targetMonthStr}-${String(actualDay).padStart(2, '0')}`;

      // Verifica se já existe um lançamento desse grupo/descrição neste mês do ano atual
      const exists = updatedDespesas.some(d => {
        const dYearMonth = d.dataVencimento?.substring(0, 7);
        const matchesGroup = d.recurrentGroupId === groupId || 
                             (d.descricao === template.descricao && d.categoria === template.categoria && Math.abs(d.valor - template.valor) < 0.01);
        return matchesGroup && dYearMonth === `${targetYearStr}-${targetMonthStr}`;
      });

      if (!exists) {
        const newRecurringDespesa: Despesa = {
          id: crypto.randomUUID(),
          descricao: template.descricao.includes('[Recorrente]') ? template.descricao : `${template.descricao} [Recorrente]`,
          valor: template.valor,
          categoria: template.categoria,
          dataVencimento: targetDateStr,
          pago: false,
          formaPagamento: template.formaPagamento,
          contaId: template.contaId,
          fornecedorId: template.fornecedorId,
          isRecurring: true,
          recurrentPeriod: 'mensal',
          recurrentGroupId: groupId
        };
        updatedDespesas.push(newRecurringDespesa);
        hasChanges = true;
      }
    }
  });

  if (!hasChanges) {
    return data;
  }

  return {
    ...data,
    despesas: updatedDespesas,
    movimentacoesCaixa: updatedMovs
  };
}
