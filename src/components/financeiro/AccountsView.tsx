"use client";

import React, { useState, useMemo } from 'react';
import type { FinancialAccount, Transaction, BankAccountType } from '@/types/mecanicaflow';
import { useApp } from '@/contexts/AppContext';
import { BANK_PRESETS, type BankPreset } from '@/data/bankPresets';
import { motion, AnimatePresence } from 'motion/react';
import { 
  Plus, Trash2, Edit3, AlertTriangle, CreditCard, Calendar, ChevronDown, ChevronUp,
  Landmark, PiggyBank, Layers, TrendingUp, X, Check,
  Vault, Banknote, QrCode, Copy, CheckCircle2, ShieldCheck, Zap,
  ArrowUpRight, ArrowDownRight, Wallet, Sliders, BookOpen, Truck, Building2, Target
} from 'lucide-react';
import { toast } from 'sonner';

interface AccountsViewProps {
  accounts: FinancialAccount[];
  onSaveAccount: (account: FinancialAccount) => void;
  onRemoveAccount: (id: string) => void;
  transactions?: Transaction[];
  accountBalances?: Record<string, number>;
  onOpenPlanoContas?: () => void;
  onOpenMetasFinanceiras?: () => void;
  onOpenInvoice?: (account: FinancialAccount) => void;
  onOpenReconciliation?: () => void;
}

export const AccountsView: React.FC<AccountsViewProps> = ({ 
  accounts, 
  onSaveAccount, 
  onRemoveAccount, 
  transactions = [], 
  accountBalances: externalBalances,
  onOpenPlanoContas,
  onOpenMetasFinanceiras,
  onOpenInvoice,
  onOpenReconciliation
}) => {
  const { data } = useApp();
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingAccount, setEditingAccount] = useState<FinancialAccount | null>(null);
  const [expandedCardId, setExpandedCardId] = useState<string | null>(null);
  const [imageErrorMap, setImageErrorMap] = useState<Record<string, boolean>>({});
  const [copiedPixId, setCopiedPixId] = useState<string | null>(null);
  const [showCrediarioList, setShowCrediarioList] = useState(false);

  const [formAccount, setFormAccount] = useState<Partial<FinancialAccount>>({
    label: '', 
    institution: '', 
    type: 'integrated', 
    color: 'bg-indigo-600',
    logoUrl: '', 
    initialBalance: 0,
    hasPix: true,
    chavePix: '',
    tipoChavePix: 'cpf',
    hasDebitCard: true,
    hasCreditCard: true,
    limit: 5000, 
    closingDay: 25, 
    dueDay: 5,
    creditCardBrand: 'Mastercard',
    hasSavings: false,
    savingsBalance: 0
  });

  // --- CÁLCULO DE SALDOS E FATURAS (MEMOIZADO) ---
  const calculatedBalances = useMemo(() => {
    const balances: Record<string, number> = {};
    const creditInvoices: Record<string, number> = {};

    (accounts || []).forEach(acc => { 
      balances[acc.id] = externalBalances?.[acc.id] ?? (acc.initialBalance ?? acc.saldo ?? 0); 
      creditInvoices[acc.id] = 0;
    });

    if (!externalBalances && Array.isArray(transactions)) {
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
              if (isPureCard) {
                creditInvoices[targetAccId] = Math.max(0, (creditInvoices[targetAccId] || 0) - val);
              } else {
                balances[targetAccId] = (balances[targetAccId] || 0) + val;
              }
            } else if (t.type === 'saida') {
              if (isCreditPayment || isPureCard) {
                // Compra no Cartão de Crédito
                creditInvoices[targetAccId] = (creditInvoices[targetAccId] || 0) + val;
              } else {
                // Débito, Pix, Dinheiro, Boleto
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

    return (accounts || []).map(acc => {
      const isCard = acc.type === 'credit_card' || acc.hasCreditCard || Boolean(acc.limit && acc.limit > 0);
      const usedCredit = creditInvoices[acc.id] ?? 0;
      const cardLimit = acc.limit ?? 0;
      const totalBalance = balances[acc.id] ?? (acc.initialBalance ?? acc.saldo ?? 0);

      const isCashAccount = acc.type === 'cash' || acc.type === 'reserve' || acc.tipo === 'caixa' || 
                            acc.institution === 'Dinheiro' || acc.institution === 'Reserva' || acc.institution === 'Caixa Interno' ||
                            (acc.label && (acc.label.toLowerCase().includes('dinheiro') || acc.label.toLowerCase().includes('espécie') || acc.label.toLowerCase().includes('caixa') || acc.label.toLowerCase().includes('cofre')));

      let carteiraVal = acc.carteiraBalance;
      let cofreVal = acc.cofreBalance;

      if (isCashAccount) {
        if (carteiraVal === undefined && cofreVal === undefined) {
          if (acc.type === 'reserve' || acc.label?.toLowerCase().includes('cofre')) {
            carteiraVal = 0;
            cofreVal = totalBalance;
          } else {
            carteiraVal = Math.round(totalBalance * 0.4);
            cofreVal = totalBalance - carteiraVal;
          }
        } else if (carteiraVal === undefined) {
          carteiraVal = totalBalance - (cofreVal || 0);
        } else if (cofreVal === undefined) {
          cofreVal = totalBalance - (carteiraVal || 0);
        }
      }

      return { 
        ...acc, 
        balance: totalBalance,
        saldo: totalBalance,
        carteiraBalance: carteiraVal,
        cofreBalance: cofreVal,
        creditUsed: usedCredit,
        creditAvailable: Math.max(0, cardLimit - usedCredit),
        hasPix: acc.hasPix ?? (Boolean(acc.chavePix) || acc.type === 'checking' || acc.type === 'integrated'),
        hasDebitCard: acc.hasDebitCard ?? (acc.type === 'checking' || acc.type === 'integrated'),
        hasCreditCard: acc.hasCreditCard ?? (acc.type === 'credit_card' || Boolean(acc.limit && acc.limit > 0))
      };
    });
  }, [accounts, transactions, externalBalances]);

  // Totais globais
  const globalMetrics = useMemo(() => {
    let totalSaldoDisponivel = 0;
    let totalFaturasCartao = 0;
    let totalLimiteCredito = 0;
    let totalLimiteDisponivel = 0;

    calculatedBalances.forEach(acc => {
      if (acc.type !== 'credit_card') {
        totalSaldoDisponivel += acc.balance || 0;
      }
      if (acc.hasCreditCard || acc.type === 'credit_card' || (acc.limit && acc.limit > 0)) {
        totalFaturasCartao += acc.creditUsed || 0;
        totalLimiteCredito += acc.limit || 0;
        totalLimiteDisponivel += acc.creditAvailable || 0;
      }
    });

    return {
      totalSaldoDisponivel,
      totalFaturasCartao,
      totalLimiteCredito,
      totalLimiteDisponivel
    };
  }, [calculatedBalances]);

  // Cálculo memoizado de limites de crediário de fornecedores e contas em aberto
  const crediarioFornecedoresMetrics = useMemo(() => {
    const fornecedores = data?.fornecedores || [];
    const despesas = data?.despesas || [];
    const movimentacoes = data?.movimentacoesCaixa || [];

    const lista = fornecedores.map(f => {
      const limite = f.limiteCrediario || 0;
      
      const despesasPagar = despesas.filter(d => {
        if (d.pago) return false;
        const isCrediario = d.formaPagamento === 'crediario' || (d.observacoes && d.observacoes.toLowerCase().includes('crediario'));
        const matchesForn = d.fornecedorId === f.id || (d.descricao && d.descricao.toLowerCase().includes(f.nome.toLowerCase()));
        return isCrediario && matchesForn;
      }).reduce((sum, d) => sum + (d.valor || 0), 0);

      const movsPagar = movimentacoes.filter(m => {
        if (m.status !== 'previsto' || m.tipo !== 'saida') return false;
        const isCrediario = m.formaPagamento === 'crediario' || (m.descricao && m.descricao.toLowerCase().includes('crediario'));
        const matchesForn = m.referencia === f.id || (m.descricao && m.descricao.toLowerCase().includes(f.nome.toLowerCase()));
        return isCrediario && matchesForn;
      }).reduce((sum, m) => sum + (m.valor || 0), 0);

      const totalEmUso = despesasPagar + movsPagar;
      const totalLivre = Math.max(0, limite - totalEmUso);
      const usoPorcentagem = limite > 0 ? Math.min(100, (totalEmUso / limite) * 100) : 0;

      return {
        ...f,
        limite,
        emUso: totalEmUso,
        disponivel: totalLivre,
        usoPorcentagem
      };
    });

    const totalLimite = lista.reduce((sum, item) => sum + item.limite, 0);
    const totalEmUso = lista.reduce((sum, item) => sum + item.emUso, 0);
    const totalDisponivel = Math.max(0, totalLimite - totalEmUso);

    return {
      lista,
      totalLimite,
      totalEmUso,
      totalDisponivel
    };
  }, [data?.fornecedores, data?.despesas, data?.movimentacoesCaixa]);

  // --- HANDLERS ---
  const openNewModal = () => {
    setEditingAccount(null);
    setFormAccount({ 
      label: '', 
      institution: '', 
      type: 'integrated', 
      color: 'bg-indigo-600', 
      logoUrl: '', 
      initialBalance: 0, 
      carteiraBalance: 0,
      cofreBalance: 0,
      hasPix: true,
      chavePix: '',
      tipoChavePix: 'cpf',
      hasDebitCard: true,
      hasCreditCard: true,
      limit: 5000, 
      closingDay: 25, 
      dueDay: 5,
      creditCardBrand: 'Mastercard',
      hasSavings: false,
      savingsBalance: 0
    });
    setIsModalOpen(true);
  };

  const openEditModal = (acc: FinancialAccount) => {
    setEditingAccount(acc);
    const isCashAcc = acc.type === 'cash' || acc.type === 'reserve' || acc.institution === 'Dinheiro' || acc.institution === 'Caixa Interno' || (acc.label && (acc.label.toLowerCase().includes('dinheiro') || acc.label.toLowerCase().includes('espécie') || acc.label.toLowerCase().includes('caixa') || acc.label.toLowerCase().includes('cofre')));
    const curBal = acc.initialBalance ?? acc.saldo ?? acc.balance ?? 0;
    const defaultCart = acc.carteiraBalance ?? (isCashAcc ? (acc.type === 'reserve' || acc.label?.toLowerCase().includes('cofre') ? 0 : Math.round(curBal * 0.4)) : 0);
    const defaultCof = acc.cofreBalance ?? (isCashAcc ? (curBal - defaultCart) : 0);

    setFormAccount({ 
      ...acc, 
      label: acc.label || acc.name || acc.nome || '',
      institution: acc.institution || acc.banco || '',
      initialBalance: curBal,
      carteiraBalance: defaultCart,
      cofreBalance: defaultCof,
      hasPix: acc.hasPix ?? Boolean(acc.chavePix),
      chavePix: acc.chavePix || '',
      tipoChavePix: acc.tipoChavePix || 'cpf',
      hasDebitCard: acc.hasDebitCard ?? true,
      hasCreditCard: acc.hasCreditCard ?? (acc.type === 'credit_card' || Boolean(acc.limit && acc.limit > 0)),
      limit: acc.limit ?? 5000,
      closingDay: acc.closingDay ?? 25,
      dueDay: acc.dueDay ?? 5,
      creditCardBrand: acc.creditCardBrand || 'Mastercard',
      hasSavings: acc.hasSavings ?? false,
      savingsBalance: acc.savingsBalance ?? 0
    });
    setIsModalOpen(true);
  };

  const selectBankPreset = (preset: BankPreset) => {
    setFormAccount(prev => {
      const isAlready = preset.isSpecial ? prev.type === preset.type : prev.institution === preset.name;
      if (isAlready) {
        return { 
          ...prev, 
          institution: '', 
          logoUrl: '', 
          color: 'bg-indigo-600', 
          label: (prev.label === preset.name || prev.label === 'Dinheiro em Espécie' || prev.label === 'Cofre de Reserva') ? '' : prev.label 
        };
      }
      
      if (preset.type === 'cash') {
        return { 
          ...prev, 
          type: 'cash', 
          institution: 'Dinheiro', 
          logoUrl: '', 
          color: 'bg-emerald-600', 
          label: prev.label || 'Dinheiro em Espécie (Caixa)',
          carteiraBalance: prev.carteiraBalance ?? 0,
          cofreBalance: prev.cofreBalance ?? 0,
          hasPix: false,
          hasDebitCard: false,
          hasCreditCard: false
        };
      }
      if (preset.type === 'reserve') {
        return { 
          ...prev, 
          type: 'reserve', 
          institution: 'Reserva', 
          logoUrl: '', 
          color: 'bg-amber-500', 
          label: prev.label || 'Cofre de Reserva',
          carteiraBalance: prev.carteiraBalance ?? 0,
          cofreBalance: prev.cofreBalance ?? 0,
          hasPix: false,
          hasDebitCard: false,
          hasCreditCard: false
        };
      }
      
      return { 
        ...prev, 
        type: preset.type || 'integrated', 
        institution: preset.name, 
        logoUrl: preset.logoUrl || '', 
        color: preset.color, 
        label: prev.label || `${preset.name} Conta Mista`,
        hasPix: preset.hasPix ?? true,
        hasDebitCard: preset.hasDebitCard ?? true,
        hasCreditCard: preset.hasCreditCard ?? true,
        limit: preset.defaultLimit ?? prev.limit ?? 5000,
        closingDay: preset.closingDay ?? prev.closingDay ?? 25,
        dueDay: preset.dueDay ?? prev.dueDay ?? 5
      };
    });
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formAccount.label) {
      toast.error('Informe o nome da conta');
      return;
    }
    const finalLabel = formAccount.label.trim();
    const finalInstitution = formAccount.institution?.trim() || 'Instituição';
    const isCreditEnabled = Boolean(formAccount.hasCreditCard || formAccount.type === 'credit_card');
    const isCashAcc = formAccount.type === 'cash' || formAccount.type === 'reserve' || formAccount.institution === 'Dinheiro' || formAccount.institution === 'Caixa Interno';
    const carteiraFinal = isCashAcc ? (Number(formAccount.carteiraBalance) || 0) : undefined;
    const cofreFinal = isCashAcc ? (Number(formAccount.cofreBalance) || 0) : undefined;
    const totalInitialBalance = isCashAcc ? ((carteiraFinal || 0) + (cofreFinal || 0)) : (Number(formAccount.initialBalance) || 0);

    const dataToSave: FinancialAccount = {
      id: editingAccount?.id || 'acc_' + Math.random().toString(36).substring(2, 11),
      label: finalLabel,
      name: finalLabel,
      nome: finalLabel,
      institution: finalInstitution,
      banco: finalInstitution,
      type: (formAccount.type || 'integrated') as BankAccountType,
      tipo: (formAccount.type || 'integrated') as BankAccountType,
      color: formAccount.color || 'bg-emerald-600',
      logoUrl: formAccount.logoUrl?.trim(),
      hasPix: formAccount.hasPix,
      chavePix: formAccount.hasPix ? formAccount.chavePix?.trim() : undefined,
      tipoChavePix: formAccount.hasPix ? formAccount.tipoChavePix : undefined,
      hasDebitCard: formAccount.hasDebitCard,
      hasCreditCard: isCreditEnabled,
      limit: isCreditEnabled ? Number(formAccount.limit) || 0 : undefined,
      closingDay: isCreditEnabled ? Number(formAccount.closingDay) || 1 : undefined,
      dueDay: isCreditEnabled ? Number(formAccount.dueDay) || 10 : undefined,
      creditCardBrand: isCreditEnabled ? formAccount.creditCardBrand : undefined,
      hasSavings: formAccount.hasSavings,
      savingsBalance: formAccount.hasSavings ? Number(formAccount.savingsBalance) || 0 : undefined,
      carteiraBalance: carteiraFinal,
      cofreBalance: cofreFinal,
      initialBalance: totalInitialBalance,
      saldo: totalInitialBalance,
      ativo: true
    };

    onSaveAccount(dataToSave);
    toast.success(`Conta "${finalLabel}" salva com sucesso!`);
    setIsModalOpen(false); 
    setEditingAccount(null);
  };

  const copyPix = (text: string, id: string) => {
    navigator.clipboard.writeText(text);
    setCopiedPixId(id);
    toast.success('Chave Pix copiada com sucesso!');
    setTimeout(() => setCopiedPixId(null), 2500);
  };

  const toggleExpand = (id: string) => setExpandedCardId(expandedCardId === id ? null : id);

  const fmt = (v: number) => new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(v);
  
  const getTypeBadge = (acc: FinancialAccount) => {
    if (acc.type === 'cash' || acc.tipo === 'caixa') return 'Caixa / Espécie';
    if (acc.type === 'reserve') return 'Cofre Reserva';
    if (acc.type === 'savings' || acc.tipo === 'poupanca') return 'Poupança';
    if (acc.type === 'credit_card') return 'Cartão de Crédito';
    if (acc.hasCreditCard && acc.hasPix) return 'Conta Mista Completa';
    return 'Conta Corrente';
  };
  
  const renderIcon = (acc: FinancialAccount) => {
    const type = acc.type;
    if (type === 'cash' || type === 'caixa') return <Banknote size={20} />;
    if (type === 'reserve') return <Vault size={20} />;
    if (type === 'credit_card') return <CreditCard size={18} />;
    if (type === 'savings' || type === 'poupanca') return <PiggyBank size={18} />;
    if (type === 'investment' || type === 'investimento') return <TrendingUp size={18} />;
    if (acc.hasCreditCard && acc.hasPix) return <Layers size={18} />;
    return <Landmark size={18} />;
  };

  return (
    <div className="space-y-6">
      {/* Header & Global KPIs */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-xl sm:text-2xl font-black tracking-tight text-slate-800 dark:text-white flex items-center gap-2">
            <span>Contas & Cartões</span>
            <span className="text-xs bg-indigo-100 text-indigo-700 dark:bg-indigo-950 dark:text-indigo-300 font-bold px-2 py-0.5 rounded-full">
              Suporta Contas Mistas
            </span>
          </h2>
        </div>
        <div className="flex items-center gap-2 overflow-x-auto py-1">
          <button 
            onClick={openNewModal} 
            className="flex items-center justify-center gap-2 bg-indigo-600 text-white px-4 py-2.5 rounded-xl font-black text-xs sm:text-sm hover:bg-indigo-700 transition-all shadow-md active:scale-95 whitespace-nowrap shrink-0"
          >
            <Plus size={16} /> Nova Conta / Cartão
          </button>
          {onOpenReconciliation && (
            <button 
              onClick={onOpenReconciliation}
              className="flex items-center justify-center gap-1.5 bg-indigo-50 dark:bg-indigo-950/60 border border-indigo-200 dark:border-indigo-800 text-indigo-700 dark:text-indigo-300 px-3.5 py-2.5 rounded-xl font-bold text-xs sm:text-sm hover:bg-indigo-100 transition-all shadow-xs whitespace-nowrap shrink-0"
            >
              <Landmark size={15} className="text-indigo-600 dark:text-indigo-400" />
              <span>Conciliação (OFX)</span>
            </button>
          )}
          {onOpenPlanoContas && (
            <button 
              onClick={onOpenPlanoContas}
              className="flex items-center justify-center gap-2 bg-secondary border border-border text-foreground px-4 py-2.5 rounded-xl font-bold text-xs sm:text-sm hover:bg-secondary/80 transition-all whitespace-nowrap shrink-0"
            >
              <BookOpen size={16} />
              <span>Plano de Contas</span>
            </button>
          )}
          {onOpenMetasFinanceiras && (
            <button 
              onClick={onOpenMetasFinanceiras}
              className="flex items-center justify-center gap-2 bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300 px-4 py-2.5 rounded-xl font-bold text-xs sm:text-sm hover:bg-emerald-100 dark:hover:bg-emerald-900/60 transition-all shadow-xs whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Target size={16} className="text-emerald-600 dark:text-emerald-400" />
              <span>Metas Financeiras</span>
            </button>
          )}
        </div>
      </div>

      {/* Cards de Resumo Global */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <div className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl p-4 shadow-sm flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 mb-1">
              <span className="text-xs font-bold uppercase tracking-wider">Saldo Total Disponível</span>
              <Wallet size={16} className="text-emerald-500" />
            </div>
            <p className={`text-xl sm:text-2xl font-black ${globalMetrics.totalSaldoDisponivel >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'}`}>
              {fmt(globalMetrics.totalSaldoDisponivel)}
            </p>
          </div>
          <span className="text-[11px] text-slate-400 mt-2">Contas bancárias, caixas e reservas</span>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl p-4 shadow-sm flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 mb-1">
              <span className="text-xs font-bold uppercase tracking-wider">Faturas em Aberto (Cartões)</span>
              <CreditCard size={16} className="text-rose-500" />
            </div>
            <p className="text-xl sm:text-2xl font-black text-rose-600 dark:text-rose-400">
              {fmt(globalMetrics.totalFaturasCartao)}
            </p>
          </div>
          <span className="text-[11px] text-slate-400 mt-2">Gastos no crédito a vencer</span>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl p-4 shadow-sm flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 mb-1">
              <span className="text-xs font-bold uppercase tracking-wider">Limite Total de Crédito</span>
              <ShieldCheck size={16} className="text-indigo-500" />
            </div>
            <div className="flex items-baseline justify-between">
              <p className="text-xl sm:text-2xl font-black text-indigo-600 dark:text-indigo-400">
                {fmt(globalMetrics.totalLimiteCredito)}
              </p>
              <span className="text-xs font-bold text-emerald-600">
                {fmt(globalMetrics.totalLimiteDisponivel)} livre
              </span>
            </div>
          </div>
          <span className="text-[11px] text-slate-400 mt-2">Poder de compra bancário disponível</span>
        </div>

        {/* Card 4: Limite de Crediário (Fornecedores) */}
        <div className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl p-4 shadow-sm flex flex-col justify-between border-l-4 border-l-amber-500">
          <div>
            <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 mb-1">
              <span className="text-xs font-bold uppercase tracking-wider">Limite Crediário (Fornecedores)</span>
              <Truck size={16} className="text-amber-500" />
            </div>
            <div className="flex items-baseline justify-between">
              <p className="text-xl sm:text-2xl font-black text-amber-600 dark:text-amber-400">
                {fmt(crediarioFornecedoresMetrics.totalLimite)}
              </p>
              <span className="text-xs font-bold text-emerald-600">
                {fmt(crediarioFornecedoresMetrics.totalDisponivel)} livre
              </span>
            </div>
          </div>
          
          <div className="mt-2 pt-2 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-[11px]">
            <span className="text-slate-400">
              {crediarioFornecedoresMetrics.totalEmUso > 0 ? (
                <strong className="text-rose-500 font-bold">{fmt(crediarioFornecedoresMetrics.totalEmUso)} em uso</strong>
              ) : (
                'Nenhum uso em aberto'
              )}
            </span>
            <button
              onClick={() => setShowCrediarioList(!showCrediarioList)}
              className="inline-flex items-center gap-1 font-bold text-amber-600 hover:text-amber-700 dark:text-amber-400 hover:underline cursor-pointer"
            >
              <span>{showCrediarioList ? 'Ocultar' : 'Ver Fornecedores'}</span>
              {showCrediarioList ? <ChevronUp size={13} /> : <ChevronDown size={13} />}
            </button>
          </div>
        </div>
      </div>

      {/* Lista Recolhida de Limite de Crediário por Fornecedor */}
      <AnimatePresence>
        {showCrediarioList && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            className="bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 rounded-2xl p-5 shadow-md overflow-hidden"
          >
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4 pb-3 border-b border-slate-100 dark:border-slate-800">
              <div>
                <h3 className="text-sm font-black text-slate-800 dark:text-white flex items-center gap-2">
                  <Truck className="w-4 h-4 text-amber-500" />
                  <span>Controle de Créditos & Crediários por Fornecedor</span>
                </h3>
                <p className="text-xs text-slate-400">
                  Limites concedidos e abatimentos por compras diretas faturadas. Ao quitar a conta a pagar, o limite é liberado automaticamente.
                </p>
              </div>
              <div className="flex items-center gap-2">
                <span className="text-xs font-bold px-3 py-1 bg-amber-50 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300 rounded-full border border-amber-200/60 dark:border-amber-800">
                  {crediarioFornecedoresMetrics.lista.filter(f => f.limite > 0).length} Fornecedor(es) com Limite
                </span>
                <button
                  onClick={() => setShowCrediarioList(false)}
                  className="p-1 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-400 hover:text-slate-600"
                >
                  <X size={16} />
                </button>
              </div>
            </div>

            {crediarioFornecedoresMetrics.lista.length === 0 ? (
              <p className="text-xs text-slate-400 italic py-4 text-center">Nenhum fornecedor cadastrado com limite de crediário.</p>
            ) : (
              <div className="space-y-3">
                {crediarioFornecedoresMetrics.lista.map(f => (
                  <div 
                    key={f.id}
                    className="p-3.5 bg-slate-50/70 dark:bg-slate-800/40 border border-slate-200/60 dark:border-slate-800 rounded-xl flex flex-col md:flex-row md:items-center justify-between gap-3 transition-all hover:border-slate-300 dark:hover:border-slate-700"
                  >
                    <div className="flex items-center gap-3 min-w-[200px]">
                      <div className="w-9 h-9 rounded-xl bg-amber-100 dark:bg-amber-950/60 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0">
                        <Building2 size={18} />
                      </div>
                      <div>
                        <p className="text-xs font-black text-slate-800 dark:text-white">{f.nome}</p>
                        <p className="text-[10px] text-slate-400 font-bold uppercase">
                          {f.segmento || 'Fornecedor'} {f.telefone ? `• Tel: ${f.telefone}` : ''}
                        </p>
                      </div>
                    </div>

                    <div className="flex-1 max-w-xs space-y-1">
                      <div className="flex justify-between text-[10px] font-bold">
                        <span className="text-slate-400">Uso do Crediário</span>
                        <span className={f.usoPorcentagem > 80 ? 'text-rose-500 font-bold' : 'text-slate-600 dark:text-slate-300'}>
                          {f.usoPorcentagem.toFixed(0)}% usado
                        </span>
                      </div>
                      <div className="w-full bg-slate-200 dark:bg-slate-700 rounded-full h-2 overflow-hidden">
                        <div 
                          className={`h-full transition-all duration-300 ${
                            f.usoPorcentagem > 80 ? 'bg-rose-500' : f.usoPorcentagem > 50 ? 'bg-amber-500' : 'bg-emerald-500'
                          }`}
                          style={{ width: `${Math.min(100, f.usoPorcentagem)}%` }}
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-3 gap-2 text-center md:text-right shrink-0">
                      <div>
                        <span className="text-[9px] font-bold text-slate-400 uppercase block">Limite Concedido</span>
                        <span className="text-xs font-black text-slate-700 dark:text-slate-300 font-mono">
                          {fmt(f.limite)}
                        </span>
                      </div>
                      <div>
                        <span className="text-[9px] font-bold text-slate-400 uppercase block">Em Uso (Pendente)</span>
                        <span className={`text-xs font-black font-mono ${f.emUso > 0 ? 'text-rose-600 dark:text-rose-400' : 'text-slate-400'}`}>
                          {fmt(f.emUso)}
                        </span>
                      </div>
                      <div>
                        <span className="text-[9px] font-bold text-slate-400 uppercase block">Saldo Livre</span>
                        <span className="text-xs font-black text-emerald-600 dark:text-emerald-400 font-mono">
                          {fmt(f.disponivel)}
                        </span>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </motion.div>
        )}
      </AnimatePresence>

      {/* Grid Cards de Contas */}
      {calculatedBalances.length === 0 ? (
        <div className="text-center py-12 border-2 border-dashed border-border rounded-3xl p-8 bg-card/50">
          <Landmark className="w-12 h-12 text-muted-foreground mx-auto mb-3 opacity-40" />
          <h3 className="text-base font-bold text-foreground mb-1">Nenhuma conta ou cartão cadastrado</h3>
          <p className="text-xs text-muted-foreground mb-4">Cadastre sua primeira conta mista (ex: Nubank, Itaú com Pix, Débito e Crédito) para começar.</p>
          <button 
            onClick={openNewModal}
            className="inline-flex items-center gap-2 bg-indigo-600 text-white px-4 py-2 rounded-xl text-xs font-black hover:bg-indigo-700"
          >
            <Plus size={14} /> Adicionar Conta Mista
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 items-start">
          {calculatedBalances.map(acc => {
            const isPureCreditCard = acc.type === 'credit_card';
            const isCashAccount = acc.type === 'cash' || acc.type === 'reserve' || acc.tipo === 'caixa' || 
                                  acc.institution === 'Dinheiro' || acc.institution === 'Reserva' || acc.institution === 'Caixa Interno' ||
                                  (acc.label && (acc.label.toLowerCase().includes('dinheiro') || acc.label.toLowerCase().includes('espécie') || acc.label.toLowerCase().includes('caixa') || acc.label.toLowerCase().includes('cofre')));
            const hasCredit = !isCashAccount && (acc.hasCreditCard || isPureCreditCard || Boolean(acc.limit && acc.limit > 0));
            const isExpanded = expandedCardId === acc.id;
            const currentBalance = acc.balance ?? acc.initialBalance ?? 0;
            const usedCredit = acc.creditUsed ?? 0;
            const cardLimit = acc.limit || 0;
            const usagePercent = hasCredit && cardLimit > 0 ? Math.min(100, (usedCredit / cardLimit) * 100) : 0;
            const isCritical = usagePercent > 90;
            const hasValidLogo = acc.logoUrl && !imageErrorMap[acc.id];
            const accountColor = acc.color || (isCashAccount ? 'bg-emerald-600' : 'bg-indigo-600');

            const carteiraVal = acc.carteiraBalance ?? (isCashAccount ? Math.round(currentBalance * 0.4) : 0);
            const cofreVal = acc.cofreBalance ?? (isCashAccount ? (currentBalance - carteiraVal) : 0);

            return (
              <div 
                key={acc.id} 
                className="p-5 rounded-2xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-sm relative group transition-all hover:shadow-md flex flex-col justify-between h-full"
              >
                <div>
                  {/* Faixa superior de cor */}
                  <div className={`absolute top-0 left-0 right-0 h-2.5 rounded-t-2xl ${accountColor}`}></div>
                  
                  {/* Cabeçalho do Card */}
                  <div className="flex justify-between items-start mb-3 pt-1">
                    <div className="flex items-center gap-3 min-w-0">
                      <div className={`w-11 h-11 rounded-2xl flex items-center justify-center overflow-hidden shrink-0 shadow-sm ${hasValidLogo ? 'bg-white border border-slate-100 p-1' : accountColor + ' text-white'}`}>
                        {hasValidLogo ? (
                          <img 
                            src={acc.logoUrl} 
                            alt={acc.institution || acc.label || 'Banco'} 
                            className="w-full h-full object-contain rounded-xl" 
                            onError={() => setImageErrorMap(p => ({ ...p, [acc.id]: true }))} 
                          />
                        ) : (
                          renderIcon(acc)
                        )}
                      </div>
                      <div className="min-w-0">
                        <h3 className="font-black text-sm text-slate-800 dark:text-white truncate">
                          {acc.label || acc.name || acc.nome}
                        </h3>
                        <p className="text-[10px] text-slate-400 font-bold uppercase tracking-wider truncate">
                          {acc.institution || acc.banco || 'Instituição'}
                        </p>
                      </div>
                    </div>
                    
                    <div className="flex gap-1 ml-1 shrink-0">
                      <button 
                        onClick={() => openEditModal(acc)} 
                        className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-400 hover:text-indigo-600 transition-colors" 
                        title="Editar Conta e Serviços"
                      >
                        <Edit3 size={15} />
                      </button>
                      <button 
                        onClick={() => { 
                          if (window.confirm(`Remover conta "${acc.label || acc.nome}"?`)) {
                            onRemoveAccount(acc.id);
                          }
                        }} 
                        className="p-1.5 rounded-lg hover:bg-rose-50 dark:hover:bg-rose-950/40 text-slate-400 hover:text-rose-600 transition-colors" 
                        title="Remover"
                      >
                        <Trash2 size={15} />
                      </button>
                    </div>
                  </div>

                  {/* Badges de Recursos / Serviços Ativos */}
                  <div className="flex flex-wrap items-center gap-1.5 mb-3">
                    <span className="text-[9px] text-indigo-700 dark:text-indigo-300 font-bold bg-indigo-50 dark:bg-indigo-950/60 px-2 py-0.5 rounded-md border border-indigo-100/50 dark:border-indigo-900/30">
                      {getTypeBadge(acc)}
                    </span>
                    {isCashAccount ? (
                      <>
                        <span className="text-[9px] text-emerald-700 dark:text-emerald-300 font-bold bg-emerald-50 dark:bg-emerald-950/60 px-2 py-0.5 rounded-md border border-emerald-100/50 dark:border-emerald-900/30 flex items-center gap-1">
                          <Wallet size={10} /> Carteira
                        </span>
                        <span className="text-[9px] text-amber-700 dark:text-amber-300 font-bold bg-amber-50 dark:bg-amber-950/60 px-2 py-0.5 rounded-md border border-amber-100/50 dark:border-amber-900/30 flex items-center gap-1">
                          <Vault size={10} /> Cofre
                        </span>
                      </>
                    ) : (
                      <>
                        {acc.hasDebitCard && !isPureCreditCard && (
                          <span className="text-[9px] text-emerald-700 dark:text-emerald-300 font-bold bg-emerald-50 dark:bg-emerald-950/60 px-2 py-0.5 rounded-md border border-emerald-100/50 dark:border-emerald-900/30 flex items-center gap-1">
                            <Check size={10} /> Débito
                          </span>
                        )}
                        {acc.hasPix && (
                          <span className="text-[9px] text-teal-700 dark:text-teal-300 font-bold bg-teal-50 dark:bg-teal-950/60 px-2 py-0.5 rounded-md border border-teal-100/50 dark:border-teal-900/30 flex items-center gap-1">
                            <Zap size={10} /> PIX
                          </span>
                        )}
                        {hasCredit && !isPureCreditCard && (
                          <span className="text-[9px] text-purple-700 dark:text-purple-300 font-bold bg-purple-50 dark:bg-purple-950/60 px-2 py-0.5 rounded-md border border-purple-100/50 dark:border-purple-900/30 flex items-center gap-1">
                            <CreditCard size={10} /> Crédito
                          </span>
                        )}
                      </>
                    )}
                  </div>

                  {/* Saldo Principal da Conta Corrente / Dinheiro */}
                  {!isPureCreditCard && (
                    <div className="bg-slate-50 dark:bg-slate-800/60 rounded-xl p-3 mb-3 border border-slate-100 dark:border-slate-800">
                      <div className="flex justify-between items-center mb-1">
                        <span className="text-[10px] font-black text-slate-400 uppercase tracking-wider flex items-center gap-1">
                          {isCashAccount ? <Banknote size={12} className="text-emerald-500" /> : <Wallet size={12} className="text-slate-400" />}
                          {isCashAccount ? 'Saldo Total em Espécie' : 'Saldo em Conta Corrente'}
                        </span>
                        <span className="text-[10px] font-bold text-slate-400">
                          {currentBalance >= 0 ? 'Positivo' : 'Negativo'}
                        </span>
                      </div>
                      <p className={`text-xl font-black ${currentBalance >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'}`}>
                        {fmt(currentBalance)}
                      </p>
                    </div>
                  )}

                  {/* Chave PIX (com cópia em 1 clique) */}
                  {acc.hasPix && acc.chavePix && (
                    <div className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800/80 border border-slate-100 dark:border-slate-800 mb-3 text-xs">
                      <div className="flex items-center gap-2 min-w-0">
                        <QrCode size={14} className="text-emerald-500 shrink-0" />
                        <div className="min-w-0">
                          <span className="text-[9px] text-slate-400 font-bold uppercase block leading-none">Chave PIX</span>
                          <span className="font-mono text-slate-700 dark:text-slate-200 text-xs truncate block font-bold">
                            {acc.chavePix}
                          </span>
                        </div>
                      </div>
                      <button
                        onClick={() => copyPix(acc.chavePix!, acc.id)}
                        className="p-1.5 hover:bg-slate-200 dark:hover:bg-slate-700 rounded-lg text-slate-500 hover:text-indigo-600 transition-all shrink-0"
                        title="Copiar chave PIX"
                      >
                        {copiedPixId === acc.id ? (
                          <CheckCircle2 size={15} className="text-emerald-500" />
                        ) : (
                          <Copy size={15} />
                        )}
                      </button>
                    </div>
                  )}
                </div>

                {/* Módulo Inferior: Cartão de Crédito OU Divisão em Espécie (Carteira & Cofre) */}
                <div>
                  {/* Módulo de Divisão Física (Carteira & Cofre) para Contas em Espécie / Caixa */}
                  {isCashAccount && (
                    <div className="border border-emerald-200/90 dark:border-emerald-950/60 bg-emerald-50/40 dark:bg-emerald-950/20 rounded-xl p-3 space-y-2 mt-auto">
                      <div className="flex justify-between items-center">
                        <div className="flex items-center gap-1.5 text-emerald-800 dark:text-emerald-300">
                          <Vault size={14} className="text-emerald-600 dark:text-emerald-400" />
                          <span className="text-xs font-black uppercase tracking-wider">
                            Caixa Físico (Carteira & Cofre)
                          </span>
                        </div>
                        <button 
                          onClick={() => toggleExpand(acc.id)} 
                          className="text-[11px] font-bold text-emerald-600 dark:text-emerald-400 flex items-center gap-0.5 hover:underline"
                        >
                          {isExpanded ? 'Recolher' : 'Ver Detalhes'}
                          <ChevronDown size={14} className={`transition-transform ${isExpanded ? 'rotate-180' : ''}`} />
                        </button>
                      </div>

                      {/* Resumo da Divisão (Visível Sempre) */}
                      <div className="grid grid-cols-2 gap-2 pt-1">
                        <div className="bg-white/80 dark:bg-slate-900/60 p-2 rounded-xl border border-emerald-100/80 dark:border-emerald-900/40">
                          <span className="text-[9px] font-bold text-slate-400 uppercase block">Carteira (Balcão)</span>
                          <span className="text-sm font-black text-emerald-600 dark:text-emerald-400 font-mono">
                            {fmt(carteiraVal)}
                          </span>
                        </div>
                        <div className="bg-white/80 dark:bg-slate-900/60 p-2 rounded-xl border border-amber-100/80 dark:border-amber-900/40">
                          <span className="text-[9px] font-bold text-slate-400 uppercase block">Cofre (Reserva)</span>
                          <span className="text-sm font-black text-amber-600 dark:text-amber-400 font-mono">
                            {fmt(cofreVal)}
                          </span>
                        </div>
                      </div>

                      {/* Régua de Proporção Carteira x Cofre */}
                      {currentBalance > 0 && (
                        <div className="space-y-1 pt-1">
                          <div className="h-2 w-full bg-slate-200 dark:bg-slate-700 rounded-full overflow-hidden flex">
                            <div 
                              style={{ width: `${Math.min(100, Math.max(0, (carteiraVal / (currentBalance || 1)) * 100))}%` }} 
                              className="h-full bg-emerald-500 transition-all"
                            />
                            <div 
                              style={{ width: `${Math.min(100, Math.max(0, (cofreVal / (currentBalance || 1)) * 100))}%` }} 
                              className="h-full bg-amber-500 transition-all"
                            />
                          </div>
                          <div className="flex justify-between items-center text-[9px] font-bold text-slate-500">
                            <span className="text-emerald-600 dark:text-emerald-400 font-mono">
                              Carteira: {((carteiraVal / (currentBalance || 1)) * 100).toFixed(0)}%
                            </span>
                            <span className="text-amber-600 dark:text-amber-400 font-mono">
                              Cofre: {((cofreVal / (currentBalance || 1)) * 100).toFixed(0)}%
                            </span>
                          </div>
                        </div>
                      )}

                      {/* Detalhes Expansíveis */}
                      <AnimatePresence>
                        {isExpanded && (
                          <motion.div 
                            initial={{ height: 0, opacity: 0 }} 
                            animate={{ height: 'auto', opacity: 1 }} 
                            exit={{ height: 0, opacity: 0 }} 
                            className="overflow-hidden space-y-2.5 pt-2 border-t border-emerald-100/80 dark:border-emerald-900/40 text-xs"
                          >
                            <div className="space-y-1.5 text-slate-600 dark:text-slate-300">
                              <div className="flex items-center justify-between">
                                <span className="text-[10px] font-bold text-slate-400 uppercase flex items-center gap-1">
                                  <Wallet size={12} className="text-emerald-500" /> Fundo de Balcão / Troco:
                                </span>
                                <span className="font-mono font-black text-xs text-emerald-600 dark:text-emerald-400">
                                  {fmt(carteiraVal)}
                                </span>
                              </div>
                              <div className="flex items-center justify-between">
                                <span className="text-[10px] font-bold text-slate-400 uppercase flex items-center gap-1">
                                  <Vault size={12} className="text-amber-500" /> Cofre Forte / Reserva Física:
                                </span>
                                <span className="font-mono font-black text-xs text-amber-600 dark:text-amber-400">
                                  {fmt(cofreVal)}
                                </span>
                              </div>
                            </div>

                            <button
                              onClick={() => openEditModal(acc)}
                              className="w-full flex items-center justify-center gap-1.5 py-2 px-3 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl font-black text-xs shadow-xs active:scale-98 transition-all mt-1"
                            >
                              <Sliders size={14} /> Ajustar Divisão (Carteira / Cofre)
                            </button>
                          </motion.div>
                        )}
                      </AnimatePresence>
                    </div>
                  )}

                  {/* Módulo de Cartão de Crédito Integrado (Recolhido por Padrão) */}
                  {hasCredit && (
                    <div className="border border-purple-100 dark:border-purple-950/60 bg-purple-50/30 dark:bg-purple-950/20 rounded-xl p-3 space-y-2 mt-auto">
                      <div className="flex justify-between items-center">
                        <div className="flex items-center gap-1.5 text-purple-700 dark:text-purple-300">
                          <CreditCard size={14} />
                          <span className="text-xs font-black uppercase tracking-wider">
                            Cartão de Crédito {acc.creditCardBrand ? `(${acc.creditCardBrand})` : ''}
                          </span>
                        </div>
                        <button 
                          onClick={() => toggleExpand(acc.id)} 
                          className="text-[11px] font-bold text-purple-600 dark:text-purple-400 flex items-center gap-0.5 hover:underline"
                        >
                          {isExpanded ? 'Recolher' : 'Ver Fatura'}
                          <ChevronDown size={14} className={`transition-transform ${isExpanded ? 'rotate-180' : ''}`} />
                        </button>
                      </div>

                      {/* Resumo da Fatura Atual (Visível Sempre) */}
                      <div className="flex justify-between items-baseline">
                        <span className="text-[10px] font-bold text-slate-400 uppercase">Fatura Atual</span>
                        <span className="text-sm font-black text-rose-600 dark:text-rose-400 font-mono">
                          {fmt(usedCredit)}
                        </span>
                      </div>

                      {/* Detalhes Expansíveis */}
                      <AnimatePresence>
                        {isExpanded && (
                          <motion.div 
                            initial={{ height: 0, opacity: 0 }} 
                            animate={{ height: 'auto', opacity: 1 }} 
                            exit={{ height: 0, opacity: 0 }} 
                            className="overflow-hidden space-y-2.5 pt-2 border-t border-purple-100/80 dark:border-purple-900/40 text-xs"
                          >
                            <div className="flex justify-between items-center">
                              <span className="text-[10px] font-bold text-slate-400 uppercase">Limite Total</span>
                              <span className="text-xs font-black text-indigo-600 dark:text-indigo-400 font-mono">
                                {fmt(cardLimit)}
                              </span>
                            </div>

                            {/* Régua de Utilização do Limite */}
                            {cardLimit > 0 && (
                              <div className="space-y-1">
                                <div className="h-2 w-full bg-slate-200 dark:bg-slate-700 rounded-full overflow-hidden relative">
                                  <motion.div 
                                    initial={{ width: 0 }} 
                                    animate={{ width: `${usagePercent}%` }} 
                                    className={`h-full rounded-full transition-all ${isCritical ? 'bg-rose-500' : 'bg-purple-600'}`}
                                  />
                                </div>
                                <div className="flex justify-between items-center text-[10px] font-bold">
                                  <span className="text-slate-400">{usagePercent.toFixed(0)}% utilizado</span>
                                  <span className="text-emerald-600 dark:text-emerald-400 font-mono">
                                    {fmt(cardLimit - usedCredit)} livre
                                  </span>
                                </div>
                              </div>
                            )}

                            <div className="grid grid-cols-2 gap-2 text-slate-600 dark:text-slate-300 pt-1">
                              <div className="flex items-center gap-1.5">
                                <Calendar size={13} className="text-slate-400" />
                                <div>
                                  <span className="text-[8px] font-bold text-slate-400 uppercase block">Fecha Dia</span>
                                  <span className="font-black text-xs">Dia {acc.closingDay || 1}</span>
                                </div>
                              </div>
                              <div className="flex items-center gap-1.5 justify-end text-right">
                                <CreditCard size={13} className="text-slate-400" />
                                <div>
                                  <span className="text-[8px] font-bold text-slate-400 uppercase block">Vence Dia</span>
                                  <span className="font-black text-xs text-indigo-600 dark:text-indigo-400">Dia {acc.dueDay || 10}</span>
                                </div>
                              </div>
                            </div>

                            {isCritical && (
                              <div className="flex items-center gap-1.5 text-rose-600 text-[10px] font-bold bg-rose-50 dark:bg-rose-950/40 p-2 rounded-lg">
                                <AlertTriangle size={13} className="shrink-0" />
                                <span>Atenção: Limite do cartão &gt; 90% comprometido!</span>
                              </div>
                            )}

                            {onOpenInvoice && (
                              <button
                                onClick={() => onOpenInvoice(acc)}
                                className="w-full flex items-center justify-center gap-1.5 py-2 px-3 bg-purple-600 hover:bg-purple-700 text-white rounded-xl font-black text-xs shadow-xs active:scale-98 transition-all mt-1"
                              >
                                <CreditCard size={14} /> Conferir / Liquidar Fatura
                              </button>
                            )}
                          </motion.div>
                        )}
                      </AnimatePresence>
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Modal Nova / Editar Conta Mista */}
      <AnimatePresence>
        {isModalOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4">
            <motion.div 
              initial={{ opacity: 0 }} 
              animate={{ opacity: 1 }} 
              exit={{ opacity: 0 }} 
              onClick={() => setIsModalOpen(false)} 
              className="absolute inset-0 bg-slate-900/60 backdrop-blur-sm" 
            />
            <motion.div 
              initial={{ scale: 0.95, opacity: 0, y: 20 }} 
              animate={{ scale: 1, opacity: 1, y: 0 }} 
              exit={{ scale: 0.95, opacity: 0, y: 20 }} 
              className="relative w-full max-w-xl p-5 sm:p-6 bg-white dark:bg-slate-900 text-slate-900 dark:text-white rounded-3xl shadow-2xl border border-slate-100 dark:border-slate-800 z-10 max-h-[92vh] overflow-y-auto"
            >
              <div className="flex items-center justify-between mb-4">
                <div>
                  <h3 className="text-lg sm:text-xl font-black text-slate-800 dark:text-white flex items-center gap-2">
                    <Sliders size={20} className="text-indigo-600" />
                    <span>{editingAccount ? 'Editar Conta Mista / Cartão' : 'Nova Conta Mista / Cartão'}</span>
                  </h3>
                  <p className="text-xs text-slate-400 font-medium">Configure conta corrente, PIX, débito e cartão de crédito em um único lugar.</p>
                </div>
                <button 
                  onClick={() => setIsModalOpen(false)} 
                  className="p-1.5 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl"
                >
                  <X size={18} />
                </button>
              </div>

              <form onSubmit={handleSubmit} className="space-y-4">
                {/* Atalhos Rápidos Bancos Brasileiros */}
                <div>
                  <label className="block text-[10px] font-black uppercase mb-1.5 text-slate-400 tracking-wider">
                    Atalhos Rápidos de Bancos & Caixas
                  </label>
                  <div className="flex gap-2 overflow-x-auto pb-2 scrollbar-thin">
                    {BANK_PRESETS.map(preset => {
                      const isSel = preset.isSpecial 
                        ? formAccount.type === preset.type 
                        : formAccount.institution === preset.name;
                      return (
                        <button 
                          key={preset.name} 
                          type="button" 
                          onClick={() => selectBankPreset(preset)} 
                          className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl border-2 text-xs font-bold shrink-0 transition-all ${
                            isSel 
                              ? 'border-indigo-600 bg-indigo-50 dark:bg-indigo-950/40 text-indigo-800 dark:text-indigo-200 shadow-sm' 
                              : 'border-slate-100 dark:border-slate-800 bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:border-slate-300'
                          }`}
                        >
                          <div className={`w-4 h-4 rounded-md overflow-hidden shrink-0 border border-slate-100 flex items-center justify-center ${preset.isSpecial ? preset.color + ' text-white' : 'bg-white'}`}>
                            {preset.type === 'cash' ? (
                              <Banknote size={12} />
                            ) : preset.type === 'reserve' ? (
                              <Vault size={12} />
                            ) : (
                              <img src={preset.logoUrl} alt={preset.name} className="w-full h-full object-contain" />
                            )}
                          </div>
                          <span>{preset.name}</span>
                          {isSel && <Check size={12} className="text-indigo-600" />}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Dados Principais */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="sm:col-span-2">
                    <label className="block text-[10px] font-black uppercase mb-1 text-slate-400 tracking-wider">
                      Nome da Conta / Identificação
                    </label>
                    <input 
                      required 
                      type="text" 
                      value={formAccount.label || ''} 
                      onChange={e => setFormAccount({...formAccount, label: e.target.value})} 
                      placeholder="Ex: Nubank PJ Principal, Itaú Uniclass, Caixa Oficina" 
                      className="w-full px-3.5 py-2.5 rounded-xl border-2 border-slate-100 dark:border-slate-800 outline-none focus:border-indigo-600 font-bold text-xs sm:text-sm bg-slate-50 dark:bg-slate-800 dark:text-white" 
                    />
                  </div>
                  
                  <div>
                    <label className="block text-[10px] font-black uppercase mb-1 text-slate-400 tracking-wider">
                      Instituição / Banco
                    </label>
                    <input 
                      required 
                      type="text" 
                      value={formAccount.institution || ''} 
                      onChange={e => setFormAccount({...formAccount, institution: e.target.value})} 
                      placeholder="Ex: Nubank, Itaú, Inter" 
                      className="w-full px-3.5 py-2.5 rounded-xl border-2 border-slate-100 dark:border-slate-800 outline-none focus:border-indigo-600 font-bold text-xs sm:text-sm bg-slate-50 dark:bg-slate-800 dark:text-white" 
                    />
                  </div>

                  <div>
                    <label className="block text-[10px] font-black uppercase mb-1 text-slate-400 tracking-wider">
                      Tipo Primário
                    </label>
                    <select 
                      value={formAccount.type || 'integrated'} 
                      onChange={e => { 
                        const t = e.target.value as BankAccountType; 
                        let c = formAccount.color || 'bg-indigo-600'; 
                        if (t === 'cash') c = 'bg-emerald-600'; 
                        if (t === 'reserve') c = 'bg-amber-500'; 
                        if (t === 'credit_card') c = 'bg-purple-600';
                        setFormAccount({...formAccount, type: t, color: c}); 
                      }} 
                      className="w-full px-3.5 py-2.5 rounded-xl border-2 border-slate-100 dark:border-slate-800 outline-none focus:border-indigo-600 font-bold text-xs sm:text-sm bg-slate-50 dark:bg-slate-800 dark:text-white"
                    >
                      <option value="integrated">⚡ Conta Mista (Corrente + Pix + Débito + Crédito)</option>
                      <option value="checking">Conta Corrente Tradicional</option>
                      <option value="credit_card">💳 Apenas Cartão de Crédito</option>
                      <option value="cash">💵 Dinheiro em Espécie (Caixa)</option>
                      <option value="reserve">🔒 Reserva / Cofre</option>
                      <option value="savings">Conta Poupança</option>
                    </select>
                  </div>
                </div>

                {/* Saldo Inicial em Conta / Divisão em Espécie */}
                {formAccount.type !== 'credit_card' && (
                  (formAccount.type === 'cash' || formAccount.type === 'reserve' || formAccount.institution === 'Dinheiro' || formAccount.institution === 'Caixa Interno') ? (
                    <div className="bg-emerald-50/50 dark:bg-emerald-950/20 p-4 rounded-2xl border border-emerald-100 dark:border-emerald-900/40 space-y-3">
                      <h4 className="text-xs font-black text-emerald-800 dark:text-emerald-300 uppercase tracking-wider flex items-center gap-2">
                        <Vault size={14} className="text-emerald-600" />
                        Divisão do Dinheiro em Espécie / Caixa Físico
                      </h4>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div>
                          <label className="block text-[10px] font-black uppercase mb-1 text-slate-500 tracking-wider flex items-center gap-1">
                            <Wallet size={11} className="text-emerald-600" /> Carteira (Troco / Balcão)
                          </label>
                          <div className="relative">
                            <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 text-xs font-bold">R$</span>
                            <input 
                              type="number" 
                              step="0.01" 
                              value={formAccount.carteiraBalance ?? 0} 
                              onChange={e => {
                                const cb = parseFloat(e.target.value) || 0;
                                const cof = formAccount.cofreBalance ?? 0;
                                setFormAccount({ ...formAccount, carteiraBalance: cb, initialBalance: cb + cof });
                              }} 
                              className="w-full pl-9 pr-3.5 py-2.5 rounded-xl border-2 border-emerald-100 dark:border-emerald-800 outline-none focus:border-emerald-600 font-mono font-bold text-xs sm:text-sm bg-white dark:bg-slate-900 dark:text-white" 
                            />
                          </div>
                        </div>

                        <div>
                          <label className="block text-[10px] font-black uppercase mb-1 text-slate-500 tracking-wider flex items-center gap-1">
                            <Vault size={11} className="text-amber-500" /> Cofre (Reserva Física)
                          </label>
                          <div className="relative">
                            <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 text-xs font-bold">R$</span>
                            <input 
                              type="number" 
                              step="0.01" 
                              value={formAccount.cofreBalance ?? 0} 
                              onChange={e => {
                                const cof = parseFloat(e.target.value) || 0;
                                const cb = formAccount.carteiraBalance ?? 0;
                                setFormAccount({ ...formAccount, cofreBalance: cof, initialBalance: cb + cof });
                              }} 
                              className="w-full pl-9 pr-3.5 py-2.5 rounded-xl border-2 border-amber-100 dark:border-amber-800 outline-none focus:border-amber-600 font-mono font-bold text-xs sm:text-sm bg-white dark:bg-slate-900 dark:text-white" 
                            />
                          </div>
                        </div>
                      </div>
                      <div className="flex justify-between items-center text-xs pt-1 border-t border-emerald-200/60 dark:border-emerald-800/60">
                        <span className="font-bold text-slate-500">Saldo Total em Espécie:</span>
                        <span className="font-mono font-black text-emerald-700 dark:text-emerald-300">
                          {fmt((formAccount.carteiraBalance || 0) + (formAccount.cofreBalance || 0))}
                        </span>
                      </div>
                    </div>
                  ) : (
                    <div>
                      <label className="block text-[10px] font-black uppercase mb-1 text-slate-400 tracking-wider">
                        Saldo Inicial Disponível em Conta Corrente (R$)
                      </label>
                      <div className="relative">
                        <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 text-xs font-bold">R$</span>
                        <input 
                          type="number" 
                          step="0.01" 
                          value={formAccount.initialBalance ?? 0} 
                          onChange={e => setFormAccount({...formAccount, initialBalance: parseFloat(e.target.value) || 0})} 
                          className="w-full pl-9 pr-3.5 py-2.5 rounded-xl border-2 border-slate-100 dark:border-slate-800 outline-none focus:border-indigo-600 font-bold text-xs sm:text-sm bg-slate-50 dark:bg-slate-800 dark:text-white" 
                        />
                      </div>
                    </div>
                  )
                )}

                {/* SEÇÃO DE RECURSOS MISTOS (TOGGLES INTELIGENTES) */}
                {formAccount.type !== 'cash' && formAccount.type !== 'reserve' && (
                  <div className="border border-slate-200 dark:border-slate-800 rounded-2xl p-4 bg-slate-50/50 dark:bg-slate-800/40 space-y-4">
                    <h4 className="text-xs font-black text-slate-700 dark:text-slate-200 uppercase tracking-wider flex items-center gap-2">
                      <Sliders size={14} className="text-indigo-600" />
                      Recursos Integrados Nesta Conta
                    </h4>

                    {/* Toggle PIX */}
                    <div className="space-y-2 pt-1 border-t border-slate-200/60 dark:border-slate-700/60">
                      <div className="flex items-center justify-between">
                        <label className="flex items-center gap-2 text-xs font-bold text-slate-700 dark:text-slate-200 cursor-pointer">
                          <input 
                            type="checkbox"
                            checked={formAccount.hasPix ?? true}
                            onChange={e => setFormAccount({...formAccount, hasPix: e.target.checked})}
                            className="w-4 h-4 rounded text-indigo-600 focus:ring-indigo-500"
                          />
                          <Zap size={14} className="text-teal-500" />
                          <span>Habilitar Recebimento via PIX</span>
                        </label>
                      </div>

                      {formAccount.hasPix && (
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pl-6">
                          <div>
                            <select
                              value={formAccount.tipoChavePix || 'cpf'}
                              onChange={e => setFormAccount({...formAccount, tipoChavePix: e.target.value})}
                              className="w-full px-2.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 font-bold text-xs bg-white dark:bg-slate-900"
                            >
                              <option value="cnpj">CNPJ</option>
                              <option value="cpf">CPF</option>
                              <option value="email">E-mail</option>
                              <option value="telefone">Telefone</option>
                              <option value="aleatoria">Chave Aleatória</option>
                            </select>
                          </div>
                          <div className="sm:col-span-2">
                            <input 
                              type="text"
                              value={formAccount.chavePix || ''}
                              onChange={e => setFormAccount({...formAccount, chavePix: e.target.value})}
                              placeholder="Digite sua chave PIX aqui..."
                              className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 font-mono text-xs bg-white dark:bg-slate-900"
                            />
                          </div>
                        </div>
                      )}
                    </div>

                    {/* Toggle Cartão de Débito */}
                    <div className="pt-2 border-t border-slate-200/60 dark:border-slate-700/60">
                      <label className="flex items-center gap-2 text-xs font-bold text-slate-700 dark:text-slate-200 cursor-pointer">
                        <input 
                          type="checkbox"
                          checked={formAccount.hasDebitCard ?? true}
                          onChange={e => setFormAccount({...formAccount, hasDebitCard: e.target.checked})}
                          className="w-4 h-4 rounded text-indigo-600 focus:ring-indigo-500"
                        />
                        <CheckCircle2 size={14} className="text-emerald-500" />
                        <span>Possui Cartão de Débito Vinculado (debita direto do saldo em conta)</span>
                      </label>
                    </div>

                    {/* Toggle Cartão de Crédito Integrado */}
                    <div className="space-y-3 pt-2 border-t border-slate-200/60 dark:border-slate-700/60">
                      <div className="flex items-center justify-between">
                        <label className="flex items-center gap-2 text-xs font-bold text-slate-700 dark:text-slate-200 cursor-pointer">
                          <input 
                            type="checkbox"
                            checked={formAccount.hasCreditCard ?? (formAccount.type === 'credit_card')}
                            onChange={e => setFormAccount({...formAccount, hasCreditCard: e.target.checked})}
                            className="w-4 h-4 rounded text-indigo-600 focus:ring-indigo-500"
                          />
                          <CreditCard size={14} className="text-purple-500" />
                          <span>Possui Cartão de Crédito Integrado</span>
                        </label>
                      </div>

                      {(formAccount.hasCreditCard || formAccount.type === 'credit_card') && (
                        <div className="bg-purple-50/50 dark:bg-purple-950/30 border border-purple-100 dark:border-purple-900/40 rounded-xl p-3 space-y-3 ml-2">
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                            <div>
                              <label className="block text-[10px] font-black uppercase mb-1 text-purple-700 dark:text-purple-300">
                                Limite Total do Cartão (R$)
                              </label>
                              <div className="relative">
                                <span className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 text-xs font-bold">R$</span>
                                <input 
                                  type="number" 
                                  value={formAccount.limit ?? 0} 
                                  onChange={e => setFormAccount({...formAccount, limit: Number(e.target.value)})} 
                                  placeholder="5000"
                                  className="w-full pl-8 pr-3 py-2 rounded-xl border border-purple-200 dark:border-purple-800 outline-none focus:border-purple-600 font-bold text-xs bg-white dark:bg-slate-900" 
                                />
                              </div>
                            </div>

                            <div>
                              <label className="block text-[10px] font-black uppercase mb-1 text-purple-700 dark:text-purple-300">
                                Bandeira do Cartão
                              </label>
                              <select
                                value={formAccount.creditCardBrand || 'Mastercard'}
                                onChange={e => setFormAccount({...formAccount, creditCardBrand: e.target.value})}
                                className="w-full px-3 py-2 rounded-xl border border-purple-200 dark:border-purple-800 font-bold text-xs bg-white dark:bg-slate-900"
                              >
                                <option value="Mastercard">Mastercard</option>
                                <option value="Visa">Visa</option>
                                <option value="Elo">Elo</option>
                                <option value="Amex">American Express</option>
                                <option value="Hipercard">Hipercard</option>
                              </select>
                            </div>
                          </div>

                          <div className="grid grid-cols-2 gap-3">
                            <div>
                              <label className="flex items-center gap-1 text-[9px] font-black uppercase text-slate-500">
                                <Calendar size={11}/> Dia Fechamento (1-31)
                              </label>
                              <input 
                                type="number" 
                                min="1" 
                                max="31" 
                                value={formAccount.closingDay ?? 25} 
                                onChange={e => setFormAccount({...formAccount, closingDay: Number(e.target.value)})} 
                                className="w-full px-3 py-2 rounded-xl border border-purple-200 dark:border-purple-800 outline-none focus:border-purple-600 font-bold text-xs bg-white dark:bg-slate-900" 
                              />
                            </div>
                            <div>
                              <label className="flex items-center gap-1 text-[9px] font-black uppercase text-slate-500">
                                <CreditCard size={11}/> Dia Vencimento (1-31)
                              </label>
                              <input 
                                type="number" 
                                min="1" 
                                max="31" 
                                value={formAccount.dueDay ?? 5} 
                                onChange={e => setFormAccount({...formAccount, dueDay: Number(e.target.value)})} 
                                className="w-full px-3 py-2 rounded-xl border border-purple-200 dark:border-purple-800 outline-none focus:border-purple-600 font-bold text-xs bg-white dark:bg-slate-900" 
                              />
                            </div>
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                )}

                {/* Botões de Ação */}
                <div className="pt-2 flex gap-2.5">
                  <button 
                    type="button" 
                    onClick={() => setIsModalOpen(false)} 
                    className="flex-1 py-3 rounded-xl font-bold text-xs text-slate-600 dark:text-slate-300 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 transition-colors"
                  >
                    Cancelar
                  </button>
                  <button 
                    type="submit" 
                    className="flex-1 bg-indigo-600 text-white py-3 rounded-xl font-black text-xs shadow-md hover:bg-indigo-700 active:scale-95 transition-all"
                  >
                    Salvar Conta Mista
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
};

export default AccountsView;
