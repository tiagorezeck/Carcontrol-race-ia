"use client";

import React, { useState, useMemo } from 'react';
import type { FinancialAccount, MovimentacaoCaixa } from '@/types/mecanicaflow';
import { motion } from 'motion/react';
import { 
  CreditCard, Calendar, CheckCircle2, AlertTriangle, Plus, 
  X, Check, Wallet, ChevronLeft, ChevronRight,
  TrendingDown, FileText, DollarSign, Sparkles
} from 'lucide-react';
import { toast } from 'sonner';
import { calculateCreditCardDueDate } from '@/utils/creditCard';

interface CreditCardInvoiceModalProps {
  isOpen: boolean;
  onClose: () => void;
  account: FinancialAccount;
  movimentacoes: MovimentacaoCaixa[];
  onAddTransaction: (transaction: Partial<MovimentacaoCaixa>) => void;
  onPayInvoice: (invoiceData: {
    accountId: string;
    debitAccountId: string;
    amount: number;
    paymentDate: string;
    cycleLabel: string;
  }) => void;
  allAccounts: FinancialAccount[];
}

export const CreditCardInvoiceModal: React.FC<CreditCardInvoiceModalProps> = ({
  isOpen,
  onClose,
  account,
  movimentacoes = [],
  onAddTransaction,
  onPayInvoice,
  allAccounts = []
}) => {
  // Controle do Ciclo / Mês da Fatura
  const [selectedCycleOffset, setSelectedCycleOffset] = useState<number>(0); // 0 = Atual, -1 = Anterior, 1 = Próxima
  const [bankInvoiceValue, setBankInvoiceValue] = useState<string>('');
  const [isQuickAddOpen, setIsQuickAddOpen] = useState(false);
  const [isPayModalOpen, setIsPayModalOpen] = useState(false);
  const [selectedDebitAccountId, setSelectedDebitAccountId] = useState<string>(account.id);
  const [paymentDate, setPaymentDate] = useState<string>(new Date().toISOString().split('T')[0]);

  // Form de Lançamento Rápido na Fatura
  const [quickForm, setQuickForm] = useState({
    descricao: '',
    valor: '',
    data: new Date().toISOString().split('T')[0],
    categoria: 'Compra de Peças e Insumos'
  });

  // Lista de Categorias Comuns
  const commonCategories = [
    'Compra de Peças e Insumos',
    'Combustível e Transporte',
    'Equipamentos e Ferramental',
    'Alimentação e Refeições',
    'Assinaturas e Softwares',
    'Manutenção e Reparos',
    'Despesas Operacionais',
    'Outros'
  ];

  // Cálculo das datas do ciclo da fatura
  const cycleInfo = useMemo(() => {
    const today = new Date();
    const targetDate = new Date(today.getFullYear(), today.getMonth() + selectedCycleOffset, today.getDate());
    const closingDay = account.closingDay || 25;
    const dueDay = account.dueDay || 5;

    // Data de vencimento base deste ciclo
    const targetMonth = targetDate.getMonth();
    const targetYear = targetDate.getFullYear();

    // Data de vencimento estimada
    const dueDateStr = `${targetYear}-${String(targetMonth + 1).padStart(2, '0')}-${String(dueDay).padStart(2, '0')}`;
    
    // Período de compras: do dia (closingDay + 1) do mês anterior até closingDay deste mês
    const prevMonthDate = new Date(targetYear, targetMonth - 1, closingDay + 1);
    const currMonthClosingDate = new Date(targetYear, targetMonth, closingDay);

    const startDateStr = prevMonthDate.toISOString().split('T')[0];
    const endDateStr = currMonthClosingDate.toISOString().split('T')[0];

    const monthNames = [
      'Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho',
      'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'
    ];

    const cycleLabel = `Fatura ${monthNames[targetMonth]} / ${targetYear}`;

    return {
      cycleLabel,
      dueDateStr,
      startDateStr,
      endDateStr,
      closingDay,
      dueDay
    };
  }, [account, selectedCycleOffset]);

  // Filtra lançamentos do cartão pertencentes a esta fatura
  const invoiceTransactions = useMemo(() => {
    return movimentacoes.filter(m => {
      const isAccountMatch = m.contaId === account.id || m.toAccountId === account.id;
      if (!isAccountMatch) return false;

      // Despesa no crédito
      const isCredit = m.formaPagamento === 'credito' || 
                       account.type === 'credit_card' || 
                       (m.descricao && m.descricao.toLowerCase().includes('cartão de crédito'));

      if (!isCredit) return false;

      const txDate = m.data || '';
      
      // Checa se a transação cai no período de corte ou no vencimento calculado
      const matchesDueDate = calculateCreditCardDueDate(txDate, cycleInfo.closingDay, cycleInfo.dueDay) === cycleInfo.dueDateStr;
      const isWithinDateRange = txDate >= cycleInfo.startDateStr && txDate <= cycleInfo.endDateStr;

      return matchesDueDate || isWithinDateRange;
    });
  }, [movimentacoes, account, cycleInfo]);

  // Soma calculada no sistema
  const totalCalculado = useMemo(() => {
    return invoiceTransactions.reduce((acc, t) => acc + (Number(t.valor) || 0), 0);
  }, [invoiceTransactions]);

  // Comparação com valor digitado do banco
  const valorBancoNum = parseFloat(bankInvoiceValue.replace(',', '.')) || (bankInvoiceValue === '' ? totalCalculado : 0);
  const diferenca = valorBancoNum - totalCalculado;
  const isMatch = Math.abs(diferenca) < 0.01;
  const isMissingExpenses = diferenca > 0.01; // Valor no banco é maior do que no app -> falta lançar despesa!
  const isExtraExpenses = diferenca < -0.01;   // Valor no app é maior -> lançou a mais ou tem estorno

  const fmt = (v: number) => new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(v);

  const handleQuickAdd = (e: React.FormEvent) => {
    e.preventDefault();
    if (!quickForm.descricao || !quickForm.valor) {
      toast.error('Preencha a descrição e o valor');
      return;
    }

    const valorNum = parseFloat(quickForm.valor.replace(',', '.')) || 0;
    if (valorNum <= 0) {
      toast.error('Informe um valor válido');
      return;
    }

    onAddTransaction({
      tipo: 'saida',
      descricao: quickForm.descricao,
      valor: valorNum,
      data: quickForm.data,
      categoria: quickForm.categoria,
      formaPagamento: 'credito',
      contaId: account.id,
      toAccountId: account.id,
      status: 'confirmado'
    });

    toast.success(`Lançamento de ${fmt(valorNum)} adicionado à fatura!`);
    setQuickForm({
      descricao: '',
      valor: '',
      data: new Date().toISOString().split('T')[0],
      categoria: 'Compra de Peças e Insumos'
    });
    setIsQuickAddOpen(false);
  };

  const handleConfirmPayment = () => {
    if (totalCalculado <= 0 && valorBancoNum <= 0) {
      toast.error('Não há valor de fatura para liquidar.');
      return;
    }

    const amountToPay = valorBancoNum > 0 ? valorBancoNum : totalCalculado;

    onPayInvoice({
      accountId: account.id,
      debitAccountId: selectedDebitAccountId,
      amount: amountToPay,
      paymentDate,
      cycleLabel: cycleInfo.cycleLabel
    });

    toast.success(`Fatura de ${fmt(amountToPay)} liquidada com sucesso!`);
    setIsPayModalOpen(false);
    onClose();
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4">
      <motion.div 
        initial={{ opacity: 0 }} 
        animate={{ opacity: 1 }} 
        exit={{ opacity: 0 }} 
        onClick={onClose} 
        className="absolute inset-0 bg-slate-900/70 backdrop-blur-sm" 
      />

      <motion.div 
        initial={{ scale: 0.95, opacity: 0, y: 20 }} 
        animate={{ scale: 1, opacity: 1, y: 0 }} 
        exit={{ scale: 0.95, opacity: 0, y: 20 }} 
        className="relative w-full max-w-3xl bg-white dark:bg-slate-900 text-slate-900 dark:text-white rounded-3xl shadow-2xl border border-slate-100 dark:border-slate-800 z-10 max-h-[92vh] flex flex-col overflow-hidden"
      >
        {/* Cabeçalho */}
        <div className="p-5 sm:p-6 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between bg-slate-50/50 dark:bg-slate-800/40">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-2xl bg-purple-600 text-white flex items-center justify-center shadow-md">
              <CreditCard size={24} />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-lg sm:text-xl font-black text-slate-800 dark:text-white">
                  Conferência de Fatura: {account.label || account.name || account.nome}
                </h3>
                <span className="text-[10px] font-bold bg-purple-100 dark:bg-purple-950 text-purple-700 dark:text-purple-300 px-2.5 py-0.5 rounded-full uppercase">
                  {account.creditCardBrand || 'Crédito'}
                </span>
              </div>
              <p className="text-xs text-slate-400 font-medium flex items-center gap-2 mt-0.5">
                <span>Fecha dia {cycleInfo.closingDay}</span>
                <span>•</span>
                <span className="text-purple-600 dark:text-purple-400 font-bold">Vence dia {cycleInfo.dueDay}</span>
              </p>
            </div>
          </div>
          <button 
            onClick={onClose}
            className="p-2 text-slate-400 hover:bg-slate-200 dark:hover:bg-slate-800 rounded-xl transition-all"
          >
            <X size={20} />
          </button>
        </div>

        {/* Navegador de Ciclo / Mês */}
        <div className="px-5 py-3 bg-purple-50/40 dark:bg-purple-950/20 border-b border-purple-100/60 dark:border-purple-900/30 flex items-center justify-between">
          <button
            onClick={() => setSelectedCycleOffset(prev => prev - 1)}
            className="flex items-center gap-1 text-xs font-bold text-slate-600 dark:text-slate-300 hover:text-purple-600 px-2.5 py-1.5 rounded-lg hover:bg-white dark:hover:bg-slate-800 transition-all"
          >
            <ChevronLeft size={16} /> Mês Anterior
          </button>

          <div className="text-center">
            <span className="text-sm font-black text-purple-700 dark:text-purple-300 block">
              {cycleInfo.cycleLabel}
            </span>
            <span className="text-[10px] text-slate-400 font-medium">
              Vencimento: {new Date(cycleInfo.dueDateStr + 'T12:00:00').toLocaleDateString('pt-BR')} (Compras de {new Date(cycleInfo.startDateStr + 'T12:00:00').toLocaleDateString('pt-BR')} a {new Date(cycleInfo.endDateStr + 'T12:00:00').toLocaleDateString('pt-BR')})
            </span>
          </div>

          <button
            onClick={() => setSelectedCycleOffset(prev => prev + 1)}
            className="flex items-center gap-1 text-xs font-bold text-slate-600 dark:text-slate-300 hover:text-purple-600 px-2.5 py-1.5 rounded-lg hover:bg-white dark:hover:bg-slate-800 transition-all"
          >
            Próximo Mês <ChevronRight size={16} />
          </button>
        </div>

        {/* Comparador Visual Inteligente (App vs Banco) */}
        <div className="p-5 sm:p-6 border-b border-slate-100 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            {/* 1. Calculado pelo App */}
            <div className="p-4 rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/60">
              <span className="text-[10px] font-black uppercase text-slate-400 tracking-wider block mb-1">
                Total Lançado no App
              </span>
              <p className="text-xl font-black text-slate-800 dark:text-white">
                {fmt(totalCalculado)}
              </p>
              <span className="text-[10px] text-slate-400">
                {invoiceTransactions.length} despesa(s) registradas
              </span>
            </div>

            {/* 2. Valor Real do App do Banco */}
            <div className="p-4 rounded-2xl border border-indigo-200 dark:border-indigo-900/60 bg-indigo-50/40 dark:bg-indigo-950/20">
              <label className="text-[10px] font-black uppercase text-indigo-700 dark:text-indigo-300 tracking-wider block mb-1">
                Valor Real da Fatura (App do Banco)
              </label>
              <div className="relative">
                <span className="absolute left-2.5 top-1/2 -translate-y-1/2 text-xs font-bold text-slate-400">R$</span>
                <input 
                  type="number"
                  step="0.01"
                  value={bankInvoiceValue}
                  onChange={e => setBankInvoiceValue(e.target.value)}
                  placeholder={totalCalculado.toFixed(2)}
                  className="w-full pl-8 pr-3 py-1.5 rounded-xl border border-indigo-200 dark:border-indigo-800 font-black text-sm bg-white dark:bg-slate-900 text-slate-800 dark:text-white outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>
              <span className="text-[10px] text-indigo-500 font-medium mt-1 block">
                Digite o valor da fatura do banco para comparar
              </span>
            </div>

            {/* 3. Status da Divergência */}
            <div className={`p-4 rounded-2xl border ${
              isMatch 
                ? 'border-emerald-200 dark:border-emerald-900 bg-emerald-50/50 dark:bg-emerald-950/30' 
                : isMissingExpenses 
                ? 'border-rose-200 dark:border-rose-900 bg-rose-50/50 dark:bg-rose-950/30'
                : 'border-amber-200 dark:border-amber-900 bg-amber-50/50 dark:bg-amber-950/30'
            }`}>
              <div className="flex items-center justify-between mb-1">
                <span className="text-[10px] font-black uppercase tracking-wider text-slate-500">
                  Divergência / Status
                </span>
                {isMatch ? (
                  <CheckCircle2 size={16} className="text-emerald-500" />
                ) : (
                  <AlertTriangle size={16} className={isMissingExpenses ? 'text-rose-500' : 'text-amber-500'} />
                )}
              </div>
              <p className={`text-xl font-black ${
                isMatch ? 'text-emerald-600 dark:text-emerald-400' 
                : isMissingExpenses ? 'text-rose-600 dark:text-rose-400' 
                : 'text-amber-600 dark:text-amber-400'
              }`}>
                {isMatch ? 'R$ 0,00' : fmt(Math.abs(diferenca))}
              </p>
              <span className="text-[10px] font-bold block">
                {isMatch ? '🎉 Fatura 100% Batida!' 
                 : isMissingExpenses ? '⚠️ Faltam despesas a lançar no app' 
                 : 'ℹ️ Lançamentos a mais ou estornos'}
              </span>
            </div>
          </div>

          {/* Sugestão de Ação do Carlos IA */}
          {isMissingExpenses && (
            <div className="p-3 bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900/60 rounded-xl flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-rose-800 dark:text-rose-200 text-xs">
                <Sparkles size={16} className="text-rose-500 shrink-0" />
                <span>
                  O valor no app do banco está <strong>{fmt(diferenca)}</strong> maior. Deseja lançar a despesa que faltou?
                </span>
              </div>
              <button
                onClick={() => {
                  setQuickForm(prev => ({ ...prev, valor: diferenca.toFixed(2), descricao: 'Compra Cartão (Conferência Fatura)' }));
                  setIsQuickAddOpen(true);
                }}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white font-bold text-xs shrink-0 shadow-sm transition-all"
              >
                <Plus size={14} /> Lançar Diferença de {fmt(diferenca)}
              </button>
            </div>
          )}
        </div>

        {/* Lista de Transações da Fatura & Ações */}
        <div className="flex-1 overflow-y-auto p-5 sm:p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h4 className="text-xs font-black uppercase text-slate-400 tracking-wider flex items-center gap-1.5">
              <FileText size={14} />
              Extrato de Compras Desta Fatura ({invoiceTransactions.length})
            </h4>
            <button
              onClick={() => setIsQuickAddOpen(!isQuickAddOpen)}
              className="inline-flex items-center gap-1 text-xs font-bold text-purple-600 dark:text-purple-400 hover:underline"
            >
              <Plus size={14} /> Lançar Compra Avulsa
            </button>
          </div>

          {/* Mini-Form de Lançamento Rápido */}
          {isQuickAddOpen && (
            <motion.form 
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: 'auto', opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              onSubmit={handleQuickAdd}
              className="p-4 rounded-2xl border-2 border-purple-200 dark:border-purple-900 bg-purple-50/50 dark:bg-purple-950/30 space-y-3"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-black text-purple-800 dark:text-purple-200 uppercase">
                  Lançamento Rápido na Fatura
                </span>
                <button 
                  type="button" 
                  onClick={() => setIsQuickAddOpen(false)}
                  className="text-slate-400 hover:text-slate-600"
                >
                  <X size={16} />
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[10px] font-bold text-slate-500 uppercase mb-1">Descrição</label>
                  <input 
                    type="text"
                    required
                    value={quickForm.descricao}
                    onChange={e => setQuickForm({ ...quickForm, descricao: e.target.value })}
                    placeholder="Ex: Autopeças Distribuidora, Combustível, Almoço"
                    className="w-full px-3 py-2 text-xs font-bold rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-slate-500 uppercase mb-1">Valor (R$)</label>
                  <input 
                    type="number"
                    step="0.01"
                    required
                    value={quickForm.valor}
                    onChange={e => setQuickForm({ ...quickForm, valor: e.target.value })}
                    placeholder="0,00"
                    className="w-full px-3 py-2 text-xs font-black rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-rose-600"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-slate-500 uppercase mb-1">Data da Compra</label>
                  <input 
                    type="date"
                    value={quickForm.data}
                    onChange={e => setQuickForm({ ...quickForm, data: e.target.value })}
                    className="w-full px-3 py-2 text-xs font-bold rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-slate-500 uppercase mb-1">Categoria</label>
                  <select
                    value={quickForm.categoria}
                    onChange={e => setQuickForm({ ...quickForm, categoria: e.target.value })}
                    className="w-full px-3 py-2 text-xs font-bold rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
                  >
                    {commonCategories.map(cat => (
                      <option key={cat} value={cat}>{cat}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setIsQuickAddOpen(false)}
                  className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-bold"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="px-4 py-1.5 rounded-lg bg-purple-600 hover:bg-purple-700 text-white text-xs font-black shadow-sm"
                >
                  Salvar Despesa na Fatura
                </button>
              </div>
            </motion.form>
          )}

          {/* Tabela de Itens da Fatura */}
          {invoiceTransactions.length === 0 ? (
            <div className="text-center py-10 border border-dashed border-slate-200 dark:border-slate-800 rounded-2xl p-6 bg-slate-50/50 dark:bg-slate-800/20">
              <CreditCard className="w-10 h-10 text-slate-300 dark:text-slate-600 mx-auto mb-2 opacity-50" />
              <p className="text-xs font-bold text-slate-600 dark:text-slate-300">
                Nenhum lançamento no cartão neste ciclo de fatura.
              </p>
              <p className="text-[11px] text-slate-400 mt-0.5">
                As compras cadastradas como "Cartão de Crédito" para esta conta aparecerão aqui.
              </p>
            </div>
          ) : (
            <div className="space-y-2">
              {invoiceTransactions.map((tx, idx) => (
                <div 
                  key={tx.id || idx}
                  className="flex items-center justify-between p-3 rounded-xl border border-slate-100 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 hover:bg-slate-100/70 dark:hover:bg-slate-800/70 transition-all text-xs"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-8 h-8 rounded-lg bg-purple-100 dark:bg-purple-950 text-purple-600 dark:text-purple-400 flex items-center justify-center shrink-0 font-bold">
                      <TrendingDown size={14} />
                    </div>
                    <div className="min-w-0">
                      <p className="font-bold text-slate-800 dark:text-slate-200 truncate">
                        {tx.descricao || 'Compra sem descrição'}
                      </p>
                      <p className="text-[10px] text-slate-400 flex items-center gap-1.5">
                        <span>{tx.data ? new Date(tx.data + 'T12:00:00').toLocaleDateString('pt-BR') : 'Data não inf.'}</span>
                        <span>•</span>
                        <span className="text-purple-600 dark:text-purple-400 font-semibold">{tx.categoria || 'Geral'}</span>
                      </p>
                    </div>
                  </div>

                  <span className="font-black text-rose-600 dark:text-rose-400 text-sm font-mono shrink-0">
                    {fmt(Number(tx.valor) || 0)}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Rodapé com Liquidação / Pagamento da Fatura */}
        <div className="p-5 sm:p-6 border-t border-slate-100 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-800/40 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <span className="text-[10px] font-black uppercase text-slate-400 block">Total a Pagar</span>
            <span className="text-xl font-black text-purple-700 dark:text-purple-300">
              {fmt(valorBancoNum > 0 ? valorBancoNum : totalCalculado)}
            </span>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={onClose}
              className="px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-bold text-slate-600 dark:text-slate-300 hover:bg-white dark:hover:bg-slate-800"
            >
              Fechar
            </button>
            <button
              onClick={() => setIsPayModalOpen(true)}
              disabled={totalCalculado <= 0 && valorBancoNum <= 0}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-purple-600 hover:bg-purple-700 disabled:opacity-50 text-white font-black text-xs shadow-md active:scale-95 transition-all"
            >
              <Check size={16} /> Liquidar / Pagar Fatura
            </button>
          </div>
        </div>

        {/* Modal de Confirmação de Pagamento de Fatura */}
        {isPayModalOpen && (
          <div className="fixed inset-0 z-60 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs">
            <div className="w-full max-w-md p-6 bg-white dark:bg-slate-900 rounded-3xl shadow-2xl border border-slate-100 dark:border-slate-800 space-y-4">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-emerald-500 text-white flex items-center justify-center">
                  <Wallet size={20} />
                </div>
                <div>
                  <h4 className="font-black text-base text-slate-800 dark:text-white">
                    Pagar {cycleInfo.cycleLabel}
                  </h4>
                  <p className="text-xs text-slate-400">
                    O valor será debitado do saldo da conta bancária selecionada.
                  </p>
                </div>
              </div>

              <div className="space-y-3 pt-2">
                <div>
                  <label className="block text-[10px] font-black uppercase text-slate-400 mb-1">
                    Valor do Pagamento
                  </label>
                  <p className="text-2xl font-black text-purple-600 dark:text-purple-400">
                    {fmt(valorBancoNum > 0 ? valorBancoNum : totalCalculado)}
                  </p>
                </div>

                <div>
                  <label className="block text-[10px] font-black uppercase text-slate-400 mb-1">
                    Debitar de Qual Conta Bancária?
                  </label>
                  <select
                    value={selectedDebitAccountId}
                    onChange={e => setSelectedDebitAccountId(e.target.value)}
                    className="w-full px-3 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 font-bold text-xs bg-slate-50 dark:bg-slate-800"
                  >
                    {allAccounts.filter(a => a.type !== 'credit_card').map(a => (
                      <option key={a.id} value={a.id}>
                        {a.label || a.nome} (Saldo atual: {fmt(a.balance ?? a.saldo ?? 0)})
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-[10px] font-black uppercase text-slate-400 mb-1">
                    Data do Pagamento
                  </label>
                  <input 
                    type="date"
                    value={paymentDate}
                    onChange={e => setPaymentDate(e.target.value)}
                    className="w-full px-3 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 font-bold text-xs bg-slate-50 dark:bg-slate-800"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-slate-100 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setIsPayModalOpen(false)}
                  className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-bold"
                >
                  Voltar
                </button>
                <button
                  type="button"
                  onClick={handleConfirmPayment}
                  className="px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-black text-xs shadow-md"
                >
                  Confirmar Baixa da Fatura
                </button>
              </div>
            </div>
          </div>
        )}
      </motion.div>
    </div>
  );
};
