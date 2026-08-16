/**
 * Cálculo de Vencimento do Cartão de Crédito
 * Lógica brasileira padrão: Se a compra foi feita no dia ou APÓS o fechamento,
 * cai na fatura do mês seguinte. Se o vencimento é menor/igual ao fechamento
 * (ex: fecha 25, vence 5), o vencimento pula para o mês seguinte ao fechamento.
 */
export function calculateCreditCardDueDate(
  dateStr: string,        // Data da compra: "YYYY-MM-DD"
  closingDay: number = 1, // Dia do fechamento
  dueDay: number = 10     // Dia do vencimento
): string {
  if (!dateStr) return dateStr;
  
  const [y, m, d] = dateStr.split('-').map(Number);
  let dueYear = y;
  let dueMonth = m;

  // 1. Se compra >= fechamento -> fatura do mês seguinte
  if (d >= closingDay) {
    dueMonth += 1;
  }

  // 2. Se vencimento <= fechamento (ex: fecha 25, vence 5) -> vencimento no mês seguinte ao fechamento
  if (dueDay <= closingDay) {
    dueMonth += 1;
  }

  // 3. Ajuste de virada de ano
  while (dueMonth > 12) {
    dueMonth -= 12;
    dueYear += 1;
  }

  // 4. Respeita dias do mês destino (ex: Fevereiro)
  const daysInTargetMonth = new Date(dueYear, dueMonth, 0).getDate();
  const targetDay = Math.min(dueDay, daysInTargetMonth);

  return `${dueYear}-${String(dueMonth).padStart(2, '0')}-${String(targetDay).padStart(2, '0')}`;
}
