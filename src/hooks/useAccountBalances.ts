import { useMemo } from 'react';
import type { FinancialAccount, Transaction } from '@/types/mecanicaflow';

export function useAccountBalances(
  accounts: FinancialAccount[], 
  transactions: Transaction[] = [],
  externalBalances?: Record<string, number>
) {
  return useMemo(() => {
    // 1. Inicia com saldo inicial e fatura de cada conta
    const balances: Record<string, number> = {};
    const creditInvoices: Record<string, number> = {};

    (accounts || []).forEach(acc => { 
      balances[acc.id] = externalBalances?.[acc.id] ?? (acc.initialBalance ?? acc.saldo ?? 0); 
      creditInvoices[acc.id] = 0;
    });

    if (!externalBalances && Array.isArray(transactions)) {
      // 2. Processa movimentações
      transactions
        .filter(t => t.status === 'confirmado' || t.status === 'realizado' || !t.status)
        .forEach(t => {
          const val = Number(t.amount ?? t.valor ?? 0);
          const targetAccId = t.toAccountId || t.contaId;
          const isCreditPayment = t.formaPagamento === 'credito' || (t.descricao && t.descricao.toLowerCase().includes('cartão de crédito'));

          if (targetAccId) {
            const accObj = accounts.find(a => a.id === targetAccId);
            const isPureCard = accObj?.type === 'credit_card';

            if (t.type === 'entrada') {
              // Se for estorno ou pagamento de fatura direta
              if (isPureCard) {
                creditInvoices[targetAccId] = Math.max(0, (creditInvoices[targetAccId] || 0) - val);
              } else {
                balances[targetAccId] = (balances[targetAccId] || 0) + val;
              }
            } else if (t.type === 'saida') {
              if (isCreditPayment || isPureCard) {
                // Compra no Cartão de Crédito -> entra na Fatura Aberta
                creditInvoices[targetAccId] = (creditInvoices[targetAccId] || 0) + val;
              } else {
                // Débito / Pix / Boleto / Dinheiro -> sai do saldo em conta
                balances[targetAccId] = (balances[targetAccId] || 0) - val;
              }
            } else if (t.type === 'transferencia') {
              if (t.fromAccountId) {
                balances[t.fromAccountId] = (balances[t.fromAccountId] || 0) - val;
              }
              if (t.toAccountId) {
                balances[t.toAccountId] = (balances[t.toAccountId] || 0) + val;
              }
            }
          }
        });
    }

    // 3. Retorna array enriquecido com saldo disponível e fatura calculada
    return (accounts || []).map(acc => {
      const isCard = acc.type === 'credit_card' || acc.hasCreditCard || (acc.limit && acc.limit > 0);
      const usedCredit = creditInvoices[acc.id] ?? 0;
      const cardLimit = acc.limit ?? 0;

      return { 
        ...acc, 
        balance: balances[acc.id] ?? (acc.initialBalance ?? acc.saldo ?? 0),
        saldo: balances[acc.id] ?? (acc.saldo ?? acc.initialBalance ?? 0),
        creditUsed: usedCredit,
        creditAvailable: Math.max(0, cardLimit - usedCredit),
        hasPix: acc.hasPix ?? (Boolean(acc.chavePix) || acc.type === 'checking' || acc.type === 'integrated'),
        hasDebitCard: acc.hasDebitCard ?? (acc.type === 'checking' || acc.type === 'integrated'),
        hasCreditCard: acc.hasCreditCard ?? (acc.type === 'credit_card' || Boolean(acc.limit && acc.limit > 0))
      };
    });
  }, [accounts, transactions, externalBalances]);
}

export default useAccountBalances;

