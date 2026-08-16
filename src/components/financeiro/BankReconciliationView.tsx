"use client";

import React, { useState, useMemo, useRef } from 'react';
import type { FinancialAccount, MovimentacaoCaixa } from '@/types/mecanicaflow';
import { motion, AnimatePresence } from 'motion/react';
import { 
  UploadCloud, FileText, CheckCircle2, AlertTriangle, 
  Sparkles, Plus, ArrowUpRight, ArrowDownRight,
  RefreshCw, Check, X, Search, ShieldCheck,
  Zap, HelpCircle, ChevronRight, Landmark
} from 'lucide-react';
import { toast } from 'sonner';
import { parseOFX, parseCSV, type BankStatementTransaction, type BankStatement } from '@/utils/ofxParser';

interface BankReconciliationViewProps {
  accounts: FinancialAccount[];
  transactions: MovimentacaoCaixa[];
  onAddTransaction: (transaction: Partial<MovimentacaoCaixa>) => void;
  onUpdateTransaction?: (id: string, updates: Partial<MovimentacaoCaixa>) => void;
}

type ReconciliationStatus = 'matched' | 'suggested' | 'missing_in_app' | 'missing_in_bank';

interface ReconciledItem {
  statementTx: BankStatementTransaction;
  status: ReconciliationStatus;
  matchedTx?: MovimentacaoCaixa;
  confidence: number; // 0 a 100
  aiNote?: string;
  isConfirmed?: boolean;
}

export const BankReconciliationView: React.FC<BankReconciliationViewProps> = ({
  accounts = [],
  transactions = [],
  onAddTransaction,
}) => {
  const [selectedAccountId, setSelectedAccountId] = useState<string>(accounts[0]?.id || '');
  const [statement, setStatement] = useState<BankStatement | null>(null);
  const [fileName, setFileName] = useState<string>('');
  const [isDragging, setIsDragging] = useState<boolean>(false);
  const [filterStatus, setFilterStatus] = useState<string>('all');
  const [searchTerm, setSearchTerm] = useState<string>('');
  
  // Modal de Lançamento Rápido
  const [quickAddTx, setQuickAddTx] = useState<BankStatementTransaction | null>(null);
  const [quickForm, setQuickForm] = useState({
    descricao: '',
    valor: 0,
    data: '',
    categoria: 'Compra de Peças e Insumos',
    tipo: 'saida' as 'entrada' | 'saida',
    formaPagamento: 'pix'
  });

  // Confirmações manuais em memória
  const [confirmedIds, setConfirmedIds] = useState<Set<string>>(new Set());

  const fileInputRef = useRef<HTMLInputElement>(null);

  const selectedAccount = useMemo(() => {
    return accounts.find(a => a.id === selectedAccountId) || accounts[0];
  }, [accounts, selectedAccountId]);

  const fmt = (v: number) => new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(v);

  // Lê o arquivo enviado
  const handleFileUpload = (file: File) => {
    const reader = new FileReader();
    const isOfx = file.name.toLowerCase().endsWith('.ofx');
    const isCsv = file.name.toLowerCase().endsWith('.csv');

    if (!isOfx && !isCsv) {
      toast.error('Formato inválido. Por favor envie um arquivo .OFX ou .CSV de extrato bancário.');
      return;
    }

    reader.onload = (e) => {
      try {
        const content = e.target?.result as string;
        let parsed: BankStatement;

        if (isOfx) {
          parsed = parseOFX(content);
        } else {
          parsed = parseCSV(content);
        }

        if (parsed.transactions.length === 0) {
          toast.error('Nenhuma transação encontrada no arquivo.');
          return;
        }

        setStatement(parsed);
        setFileName(file.name);
        setConfirmedIds(new Set());
        toast.success(`Extrato carregado com sucesso! ${parsed.transactions.length} transações identificadas.`);
      } catch (err) {
        console.error(err);
        toast.error('Erro ao processar arquivo do extrato bancário.');
      }
    };

    reader.readAsText(file);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      handleFileUpload(e.dataTransfer.files[0]);
    }
  };

  // Carrega extrato de demonstração
  const loadDemoStatement = (type: 'nubank' | 'itau' | 'inter') => {
    const today = new Date();
    const dStr = (daysAgo: number) => {
      const d = new Date(today);
      d.setDate(d.getDate() - daysAgo);
      return d.toISOString().split('T')[0];
    };

    let demoTx: BankStatementTransaction[] = [];

    if (type === 'nubank') {
      demoTx = [
        { id: 'nu_1', date: dStr(1), amount: -450.00, description: 'DISTRIBUIDORA DE AUTO PECAS LTDA', type: 'DEBIT', suggestedCategory: 'Compra de Peças e Insumos' },
        { id: 'nu_2', date: dStr(2), amount: 1850.00, description: 'PIX RECEBIDO - CARLOS SILVA (OS 1042)', type: 'CREDIT', suggestedCategory: 'Recebimento de Serviços e Vendas' },
        { id: 'nu_3', date: dStr(3), amount: -19.90, description: 'TARIFA MENSALIDADE CONTA PJ', type: 'DEBIT', suggestedCategory: 'Tarifas Bancárias e Juros' },
        { id: 'nu_4', date: dStr(4), amount: -120.00, description: 'POSTO IPIRANGA - COMBUSTIVEL', type: 'DEBIT', suggestedCategory: 'Combustível e Transporte' },
        { id: 'nu_5', date: dStr(5), amount: 920.00, description: 'RECEBIMENTO CARTAO CIELO', type: 'CREDIT', suggestedCategory: 'Recebimento de Serviços e Vendas' },
        { id: 'nu_6', date: dStr(6), amount: -85.50, description: 'PADARIA CENTRAL REFEICOES', type: 'DEBIT', suggestedCategory: 'Alimentação e Refeições' },
        { id: 'nu_7', date: dStr(7), amount: -1500.00, description: 'PAGAMENTO ALUGUEL GALPAO', type: 'DEBIT', suggestedCategory: 'Aluguel do Imóvel' },
      ];
    } else if (type === 'itau') {
      demoTx = [
        { id: 'it_1', date: dStr(1), amount: 3400.00, description: 'TED RECEBIDA - FROTA TRANSPORTES LTDA', type: 'CREDIT', suggestedCategory: 'Recebimento de Serviços e Vendas' },
        { id: 'it_2', date: dStr(2), amount: -680.00, description: 'DISTRIBUIDORA NAKATA PECAS', type: 'DEBIT', suggestedCategory: 'Compra de Peças e Insumos' },
        { id: 'it_3', date: dStr(3), amount: -54.00, description: 'TAXA MANUTENCAO CONTA EMPRESARIAL', type: 'DEBIT', suggestedCategory: 'Tarifas Bancárias e Juros' },
        { id: 'it_4', date: dStr(4), amount: -320.00, description: 'ENEL ENERGIA ELETRICA', type: 'DEBIT', suggestedCategory: 'Energia Elétrica' },
        { id: 'it_5', date: dStr(5), amount: 1250.00, description: 'PIX RECEBIDO - MARCOS OLIVEIRA', type: 'CREDIT', suggestedCategory: 'Recebimento de Serviços e Vendas' },
      ];
    } else {
      demoTx = [
        { id: 'int_1', date: dStr(1), amount: 2100.00, description: 'LIQUIDACAO BOLETO OS 1039', type: 'CREDIT', suggestedCategory: 'Recebimento de Serviços e Vendas' },
        { id: 'int_2', date: dStr(2), amount: -180.00, description: 'INTERNET FIBRA CLARO EMPRESAS', type: 'DEBIT', suggestedCategory: 'Telefonia e Internet' },
        { id: 'int_3', date: dStr(3), amount: -890.00, description: 'BOSCH SERVICE AUTOPECAS', type: 'DEBIT', suggestedCategory: 'Compra de Peças e Insumos' },
        { id: 'int_4', date: dStr(4), amount: -2500.00, description: 'RETIRADA PRO-LABORE SOCIO', type: 'DEBIT', suggestedCategory: 'Pró-Labore dos Sócios' },
      ];
    }

    const totalCredits = demoTx.filter(t => t.amount > 0).reduce((s, t) => s + t.amount, 0);
    const totalDebits = demoTx.filter(t => t.amount < 0).reduce((s, t) => s + Math.abs(t.amount), 0);

    setStatement({
      transactions: demoTx,
      totalCredits,
      totalDebits,
      netTotal: totalCredits - totalDebits
    });
    setFileName(`Extrato_${type.toUpperCase()}_Demo.ofx`);
    setConfirmedIds(new Set());
    toast.success(`Extrato de teste (${type.toUpperCase()}) carregado!`);
  };

  // Motor de Inteligência Artificial do Carlos IA: Compara Extrato vs Sistema
  const reconciliationResults = useMemo<ReconciledItem[]>(() => {
    if (!statement || statement.transactions.length === 0) return [];

    // Transações da conta selecionada no sistema
    const accountTx = transactions.filter(t => t.contaId === selectedAccountId || t.toAccountId === selectedAccountId);

    return statement.transactions.map(stmtTx => {
      const stmtAmt = Math.abs(stmtTx.amount);
      const stmtDate = stmtTx.date;
      const stmtType = stmtTx.amount >= 0 ? 'entrada' : 'saida';
      const isManualConfirmed = confirmedIds.has(stmtTx.id);

      if (isManualConfirmed) {
        return {
          statementTx: stmtTx,
          status: 'matched',
          confidence: 100,
          aiNote: 'Conciliado manualmente pelo operador.',
          isConfirmed: true
        };
      }

      // Procura match exato: mesmo valor e mesma data
      const exactMatch = accountTx.find(appTx => {
        const appAmt = Math.abs(Number(appTx.valor) || 0);
        const appType = appTx.tipo === 'entrada' ? 'entrada' : 'saida';
        const isSameAmount = Math.abs(appAmt - stmtAmt) < 0.05;
        const isSameType = appType === stmtType;
        const isSameDate = appTx.data === stmtDate;
        return isSameAmount && isSameType && isSameDate;
      });

      if (exactMatch) {
        return {
          statementTx: stmtTx,
          status: 'matched',
          matchedTx: exactMatch,
          confidence: 98,
          aiNote: `Match exato! Valor de ${fmt(stmtAmt)} em ${new Date(stmtDate + 'T12:00:00').toLocaleDateString('pt-BR')} bate perfeitamente com "${exactMatch.descricao}".`,
          isConfirmed: true
        };
      }

      // Procura match aproximado: mesmo valor em data próxima (± 3 dias)
      const nearbyMatch = accountTx.find(appTx => {
        const appAmt = Math.abs(Number(appTx.valor) || 0);
        const appType = appTx.tipo === 'entrada' ? 'entrada' : 'saida';
        const isSameAmount = Math.abs(appAmt - stmtAmt) < 0.05;
        const isSameType = appType === stmtType;
        if (!isSameAmount || !isSameType) return false;

        const d1 = new Date(stmtDate).getTime();
        const d2 = new Date(appTx.data || '').getTime();
        const diffDays = Math.abs(d1 - d2) / (1000 * 3600 * 24);
        return diffDays <= 4;
      });

      if (nearbyMatch) {
        return {
          statementTx: stmtTx,
          status: 'suggested',
          matchedTx: nearbyMatch,
          confidence: 78,
          aiNote: `Possível correspondência! Valor de ${fmt(stmtAmt)} coincide com o lançamento "${nearbyMatch.descricao}" do dia ${new Date((nearbyMatch.data || '') + 'T12:00:00').toLocaleDateString('pt-BR')}.`,
          isConfirmed: false
        };
      }

      // Se não encontrou nenhuma correspondência -> Faltando Lançar no App
      return {
        statementTx: stmtTx,
        status: 'missing_in_app',
        confidence: 0,
        aiNote: `Não encontrado no sistema. Sugiro classificar como "${stmtTx.suggestedCategory || 'Despesas'}".`,
        isConfirmed: false
      };
    });
  }, [statement, transactions, selectedAccountId, confirmedIds]);

  // Estatísticas da Conciliação
  const stats = useMemo(() => {
    const total = reconciliationResults.length;
    const matchedCount = reconciliationResults.filter(r => r.status === 'matched' || r.isConfirmed).length;
    const suggestedCount = reconciliationResults.filter(r => r.status === 'suggested' && !r.isConfirmed).length;
    const missingCount = reconciliationResults.filter(r => r.status === 'missing_in_app' && !r.isConfirmed).length;

    const matchedPercent = total > 0 ? Math.round((matchedCount / total) * 100) : 0;

    return {
      total,
      matchedCount,
      suggestedCount,
      missingCount,
      matchedPercent
    };
  }, [reconciliationResults]);

  // Itens filtrados para a listagem
  const filteredItems = useMemo(() => {
    return reconciliationResults.filter(item => {
      // Filtro de status
      if (filterStatus === 'matched' && !(item.status === 'matched' || item.isConfirmed)) return false;
      if (filterStatus === 'suggested' && (item.status !== 'suggested' || item.isConfirmed)) return false;
      if (filterStatus === 'missing' && (item.status !== 'missing_in_app' || item.isConfirmed)) return false;

      // Filtro de busca
      if (searchTerm) {
        const q = searchTerm.toLowerCase();
        const desc = (item.statementTx.description || '').toLowerCase();
        const memo = (item.statementTx.memo || '').toLowerCase();
        const cat = (item.statementTx.suggestedCategory || '').toLowerCase();
        const appDesc = (item.matchedTx?.descricao || '').toLowerCase();
        return desc.includes(q) || memo.includes(q) || cat.includes(q) || appDesc.includes(q);
      }

      return true;
    });
  }, [reconciliationResults, filterStatus, searchTerm]);

  // Abre modal de Lançamento Rápido com dados sugeridos pelo Carlos IA
  const handleOpenQuickAdd = (stmtTx: BankStatementTransaction) => {
    const isCredit = stmtTx.amount >= 0;
    const cleanDesc = stmtTx.description
      .replace(/PIX RECEBIDO - /i, 'Pix: ')
      .replace(/TED RECEBIDA - /i, 'TED: ')
      .replace(/PAGAMENTO /i, '')
      .trim();

    setQuickAddTx(stmtTx);
    setQuickForm({
      descricao: cleanDesc || stmtTx.description,
      valor: Math.abs(stmtTx.amount),
      data: stmtTx.date,
      categoria: stmtTx.suggestedCategory || (isCredit ? 'Recebimento de Serviços e Vendas' : 'Despesas Operacionais'),
      tipo: isCredit ? 'entrada' : 'saida',
      formaPagamento: stmtTx.description.toLowerCase().includes('pix') ? 'pix' : 'debito'
    });
  };

  // Salva Lançamento Rápido e concilia na hora
  const handleSaveQuickAdd = (e: React.FormEvent) => {
    e.preventDefault();
    if (!quickAddTx) return;

    onAddTransaction({
      descricao: quickForm.descricao,
      valor: quickForm.valor,
      data: quickForm.data,
      categoria: quickForm.categoria,
      tipo: quickForm.tipo,
      formaPagamento: quickForm.formaPagamento,
      contaId: selectedAccountId,
      toAccountId: selectedAccountId,
      status: 'confirmado'
    });

    setConfirmedIds(prev => new Set(prev).add(quickAddTx.id));
    toast.success(`Lançamento de ${fmt(quickForm.valor)} adicionado e conciliado com sucesso!`);
    setQuickAddTx(null);
  };

  // Aceita sugestão de vínculo com 1 clique
  const handleAcceptSuggestion = (stmtId: string) => {
    setConfirmedIds(prev => new Set(prev).add(stmtId));
    toast.success('Correspondência confirmada e conciliada!');
  };

  // Conciliar tudo que for Match ou Sugestão
  const handleReconcileAllMatches = () => {
    const newConfirmed = new Set(confirmedIds);
    reconciliationResults.forEach(r => {
      if (r.status === 'matched' || r.status === 'suggested') {
        newConfirmed.add(r.statementTx.id);
      }
    });
    setConfirmedIds(newConfirmed);
    toast.success('Todas as correspondências foram conciliadas com sucesso!');
  };

  return (
    <div className="space-y-6">
      {/* Cabeçalho da Seção */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-5 sm:p-6 shadow-sm">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-2xl bg-indigo-600 text-white flex items-center justify-center shadow-md">
              <Landmark size={24} />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-xl font-black text-slate-800 dark:text-white">
                  Conciliação Bancária Assistida (OFX / CSV)
                </h2>
                <span className="text-[10px] font-bold bg-indigo-100 dark:bg-indigo-950 text-indigo-700 dark:text-indigo-300 px-2.5 py-0.5 rounded-full uppercase flex items-center gap-1">
                  <Sparkles size={10} /> Carlos IA
                </span>
              </div>
              <p className="text-xs text-slate-400 font-medium mt-0.5">
                Importe o extrato do seu banco para cruzar os lançamentos e conferir centavo por centavo com 1 clique.
              </p>
            </div>
          </div>

          {/* Seletor de Conta Bancária */}
          <div className="flex items-center gap-2">
            <span className="text-xs font-bold text-slate-500 whitespace-nowrap">Conta Alvo:</span>
            <select
              value={selectedAccountId}
              onChange={e => setSelectedAccountId(e.target.value)}
              className="px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-bold text-slate-800 dark:text-white outline-none focus:ring-2 focus:ring-indigo-500"
            >
              {accounts.map(a => (
                <option key={a.id} value={a.id}>
                  {a.label || a.nome} ({a.institution || a.banco || 'Conta'})
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {/* Área de Upload de Extrato ou Demonstração */}
      {!statement ? (
        <div className="space-y-4">
          <div
            onDragOver={e => { e.preventDefault(); setIsDragging(true); }}
            onDragLeave={() => setIsDragging(false)}
            onDrop={handleDrop}
            onClick={() => fileInputRef.current?.click()}
            className={`border-2 border-dashed rounded-3xl p-8 sm:p-12 text-center cursor-pointer transition-all ${
              isDragging 
                ? 'border-indigo-500 bg-indigo-50/60 dark:bg-indigo-950/40 scale-[1.01]' 
                : 'border-slate-200 dark:border-slate-800 hover:border-indigo-400 bg-white dark:bg-slate-900 shadow-sm'
            }`}
          >
            <input 
              ref={fileInputRef} 
              type="file" 
              accept=".ofx,.csv" 
              className="hidden" 
              onChange={e => e.target.files?.[0] && handleFileUpload(e.target.files[0])}
            />

            <div className="w-16 h-16 rounded-3xl bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400 flex items-center justify-center mx-auto mb-4 shadow-inner">
              <UploadCloud size={32} />
            </div>

            <h3 className="text-base sm:text-lg font-black text-slate-800 dark:text-white mb-1">
              Arraste seu arquivo de Extrato Bancário (.OFX ou .CSV)
            </h3>
            <p className="text-xs text-slate-400 max-w-md mx-auto mb-4">
              Exportado diretamente do Internet Banking ou App do seu banco (Nubank, Itaú, Inter, Bradesco, Santander, Stone, etc.).
            </p>

            <button 
              type="button"
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs shadow-md transition-all"
            >
              <FileText size={16} /> Selecionar Arquivo do Computador
            </button>
          </div>

          {/* Atalho de Demonstração Rápida */}
          <div className="p-4 rounded-2xl bg-slate-100 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-2 text-xs text-slate-600 dark:text-slate-300 font-medium">
              <HelpCircle size={16} className="text-indigo-500 shrink-0" />
              <span>Sem arquivo em mãos agora? Teste o assistente com um extrato de exemplo:</span>
            </div>
            <div className="flex items-center gap-2">
              <button
                onClick={() => loadDemoStatement('nubank')}
                className="px-3 py-1.5 rounded-lg bg-white dark:bg-slate-900 border border-purple-200 dark:border-purple-900 text-purple-600 dark:text-purple-300 hover:bg-purple-50 text-xs font-bold transition-all shadow-xs"
              >
                Demo Nubank
              </button>
              <button
                onClick={() => loadDemoStatement('itau')}
                className="px-3 py-1.5 rounded-lg bg-white dark:bg-slate-900 border border-orange-200 dark:border-orange-900 text-orange-600 dark:text-orange-300 hover:bg-orange-50 text-xs font-bold transition-all shadow-xs"
              >
                Demo Itaú
              </button>
              <button
                onClick={() => loadDemoStatement('inter')}
                className="px-3 py-1.5 rounded-lg bg-white dark:bg-slate-900 border border-amber-200 dark:border-amber-900 text-amber-600 dark:text-amber-300 hover:bg-amber-50 text-xs font-bold transition-all shadow-xs"
              >
                Demo Inter
              </button>
            </div>
          </div>
        </div>
      ) : (
        /* Tela de Análise e Conciliação Ativa */
        <div className="space-y-5">
          {/* Banner do Carlos IA com Diagnóstico Inteligente */}
          <div className="p-5 sm:p-6 rounded-3xl bg-linear-to-r from-indigo-900 via-indigo-800 to-purple-900 text-white shadow-xl relative overflow-hidden">
            <div className="relative z-10 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex items-start gap-3.5">
                <div className="w-12 h-12 rounded-2xl bg-white/10 backdrop-blur-md flex items-center justify-center text-amber-300 shrink-0 shadow-inner">
                  <Sparkles size={24} />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="text-base sm:text-lg font-black">
                      Análise do Carlos IA para {fileName}
                    </h3>
                    <span className="text-[10px] font-bold bg-white/20 px-2 py-0.5 rounded-full">
                      {selectedAccount?.label || selectedAccount?.nome}
                    </span>
                  </div>
                  <p className="text-xs text-indigo-100 mt-1 max-w-2xl leading-relaxed">
                    Identifiquei <strong>{stats.total} transações</strong> no extrato bancário.
                    {stats.matchedCount > 0 && ` ${stats.matchedCount} já batem 100% com os registros.`}
                    {stats.suggestedCount > 0 && ` Encontrei ${stats.suggestedCount} sugestões de vínculo.`}
                    {stats.missingCount > 0 && ` Restam ${stats.missingCount} transações não lançadas no MecânicaFlow.`}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                {stats.suggestedCount > 0 && (
                  <button
                    onClick={handleReconcileAllMatches}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-white text-indigo-900 font-black text-xs hover:bg-indigo-50 shadow-md active:scale-95 transition-all"
                  >
                    <CheckCircle2 size={14} /> Aceitar Sugestões em Lote
                  </button>
                )}
                <button
                  onClick={() => { setStatement(null); setFileName(''); }}
                  className="px-3 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-white text-xs font-bold transition-all"
                >
                  Trocar Extrato
                </button>
              </div>
            </div>

            {/* Barra de Progresso da Conciliação */}
            <div className="mt-4 pt-4 border-t border-white/10 flex items-center justify-between text-xs">
              <span className="font-bold text-indigo-200">
                Progresso da Conciliação: {stats.matchedPercent}% ({stats.matchedCount}/{stats.total})
              </span>
              <div className="w-48 bg-white/20 rounded-full h-2 overflow-hidden">
                <div 
                  className="bg-emerald-400 h-full rounded-full transition-all duration-500" 
                  style={{ width: `${stats.matchedPercent}%` }}
                />
              </div>
            </div>
          </div>

          {/* Cards de Resumo do Extrato */}
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
            <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs">
              <span className="text-[10px] font-black uppercase text-slate-400 block mb-1">
                Entradas (Créditos Extrato)
              </span>
              <p className="text-lg font-black text-emerald-600 font-mono">
                +{fmt(statement.totalCredits)}
              </p>
            </div>

            <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs">
              <span className="text-[10px] font-black uppercase text-slate-400 block mb-1">
                Saídas (Débitos Extrato)
              </span>
              <p className="text-lg font-black text-rose-600 font-mono">
                -{fmt(statement.totalDebits)}
              </p>
            </div>

            <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs">
              <span className="text-[10px] font-black uppercase text-slate-400 block mb-1">
                Resultado Líquido do Período
              </span>
              <p className={`text-lg font-black font-mono ${statement.netTotal >= 0 ? 'text-emerald-600' : 'text-rose-600'}`}>
                {fmt(statement.netTotal)}
              </p>
            </div>

            <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs">
              <span className="text-[10px] font-black uppercase text-slate-400 block mb-1">
                Pendências a Resolver
              </span>
              <p className="text-lg font-black text-amber-500 font-mono">
                {stats.missingCount} pendente(s)
              </p>
            </div>
          </div>

          {/* Filtros e Busca */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white dark:bg-slate-900 p-4 rounded-2xl border border-slate-200 dark:border-slate-800">
            <div className="flex items-center gap-1 overflow-x-auto">
              {[
                { id: 'all', label: `Todos (${stats.total})` },
                { id: 'missing', label: `Falta Lançar (${stats.missingCount})` },
                { id: 'suggested', label: `Sugestões (${stats.suggestedCount})` },
                { id: 'matched', label: `Conciliados (${stats.matchedCount})` },
              ].map(f => (
                <button
                  key={f.id}
                  onClick={() => setFilterStatus(f.id)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all whitespace-nowrap ${
                    filterStatus === f.id
                      ? 'bg-indigo-600 text-white shadow-xs'
                      : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>

            <div className="relative w-full sm:w-64">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchTerm}
                onChange={e => setSearchTerm(e.target.value)}
                placeholder="Buscar no extrato..."
                className="w-full pl-9 pr-3 py-1.5 rounded-xl text-xs border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 outline-none"
              />
            </div>
          </div>

          {/* Lista de Transações com Comparação Lado a Lado */}
          <div className="space-y-3">
            {filteredItems.length === 0 ? (
              <div className="text-center py-12 bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800">
                <ShieldCheck className="w-12 h-12 text-emerald-500 mx-auto mb-2 opacity-60" />
                <p className="text-sm font-bold text-slate-800 dark:text-white">
                  Nenhum item com o filtro selecionado.
                </p>
                <p className="text-xs text-slate-400 mt-1">
                  Todos os itens deste grupo estão devidamente conciliados ou ajustados.
                </p>
              </div>
            ) : (
              filteredItems.map(item => {
                const tx = item.statementTx;
                const isCredit = tx.amount >= 0;
                const isConfirmed = item.status === 'matched' || item.isConfirmed;
                const isMissing = item.status === 'missing_in_app' && !item.isConfirmed;
                const isSuggested = item.status === 'suggested' && !item.isConfirmed;

                return (
                  <motion.div
                    key={tx.id}
                    layout
                    className={`p-4 rounded-2xl border transition-all ${
                      isConfirmed
                        ? 'bg-white dark:bg-slate-900 border-emerald-200 dark:border-emerald-950/60'
                        : isSuggested
                        ? 'bg-amber-50/40 dark:bg-amber-950/20 border-amber-200 dark:border-amber-900'
                        : 'bg-rose-50/40 dark:bg-rose-950/20 border-rose-200 dark:border-rose-900'
                    }`}
                  >
                    <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
                      {/* Lado Esquerdo: Extrato Bancário */}
                      <div className="flex items-start gap-3 flex-1 min-w-0">
                        <div className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 font-bold ${
                          isCredit 
                            ? 'bg-emerald-100 dark:bg-emerald-950 text-emerald-600' 
                            : 'bg-rose-100 dark:bg-rose-950 text-rose-600'
                        }`}>
                          {isCredit ? <ArrowUpRight size={18} /> : <ArrowDownRight size={18} />}
                        </div>

                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="font-black text-xs text-slate-800 dark:text-white">
                              {tx.description}
                            </span>
                            <span className="text-[10px] font-bold text-slate-400 bg-slate-100 dark:bg-slate-800 px-2 py-0.5 rounded-md">
                              {new Date(tx.date + 'T12:00:00').toLocaleDateString('pt-BR')}
                            </span>
                            {tx.suggestedCategory && (
                              <span className="text-[10px] font-semibold text-indigo-600 dark:text-indigo-400 bg-indigo-50 dark:bg-indigo-950/50 px-2 py-0.5 rounded-md">
                                Sugestão: {tx.suggestedCategory}
                              </span>
                            )}
                          </div>

                          {/* Mensagem Explicativa do Carlos IA */}
                          <div className="mt-1 flex items-center gap-1.5 text-[11px]">
                            {isConfirmed ? (
                              <span className="text-emerald-600 dark:text-emerald-400 font-bold flex items-center gap-1">
                                <CheckCircle2 size={13} /> {item.aiNote}
                              </span>
                            ) : isSuggested ? (
                              <span className="text-amber-700 dark:text-amber-300 font-medium flex items-center gap-1">
                                <Sparkles size={13} className="text-amber-500" /> {item.aiNote}
                              </span>
                            ) : (
                              <span className="text-rose-600 dark:text-rose-400 font-medium flex items-center gap-1">
                                <AlertTriangle size={13} className="text-rose-500" /> {item.aiNote}
                              </span>
                            )}
                          </div>
                        </div>
                      </div>

                      {/* Lado Direito: Valor e Botão de Ação Rápida */}
                      <div className="flex items-center justify-between md:justify-end gap-3 shrink-0 pt-2 md:pt-0 border-t md:border-t-0 border-slate-200 dark:border-slate-800">
                        <div className="text-right">
                          <span className={`text-base font-black font-mono block ${
                            isCredit ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'
                          }`}>
                            {isCredit ? '+' : ''}{fmt(tx.amount)}
                          </span>
                          <span className="text-[9px] font-bold text-slate-400 uppercase tracking-wider">
                            Valor no Banco
                          </span>
                        </div>

                        {/* Botões de Ação */}
                        {isConfirmed ? (
                          <div className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-emerald-100 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300 text-xs font-black">
                            <Check size={14} /> Conciliado
                          </div>
                        ) : isSuggested ? (
                          <button
                            onClick={() => handleAcceptSuggestion(tx.id)}
                            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-amber-500 hover:bg-amber-600 text-white font-black text-xs shadow-xs active:scale-95 transition-all"
                          >
                            <Check size={14} /> Vincular
                          </button>
                        ) : (
                          <button
                            onClick={() => handleOpenQuickAdd(tx)}
                            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-black text-xs shadow-md active:scale-95 transition-all"
                          >
                            <Zap size={14} /> Lançar Rápido
                          </button>
                        )}
                      </div>
                    </div>
                  </motion.div>
                );
              })
            )}
          </div>
        </div>
      )}

      {/* Modal de Lançamento Rápido do Carlos IA */}
      <AnimatePresence>
        {quickAddTx && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <motion.div 
              initial={{ opacity: 0 }} 
              animate={{ opacity: 1 }} 
              exit={{ opacity: 0 }} 
              onClick={() => setQuickAddTx(null)} 
              className="absolute inset-0 bg-slate-900/70 backdrop-blur-sm" 
            />

            <motion.div 
              initial={{ scale: 0.95, opacity: 0, y: 20 }} 
              animate={{ scale: 1, opacity: 1, y: 0 }} 
              exit={{ scale: 0.95, opacity: 0, y: 20 }} 
              className="relative w-full max-w-lg bg-white dark:bg-slate-900 text-slate-900 dark:text-white rounded-3xl shadow-2xl border border-slate-100 dark:border-slate-800 z-10 p-6 space-y-4"
            >
              <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
                <div className="flex items-center gap-2.5">
                  <div className="w-10 h-10 rounded-xl bg-indigo-600 text-white flex items-center justify-center">
                    <Sparkles size={20} />
                  </div>
                  <div>
                    <h3 className="font-black text-base">Lançamento Rápido Assistido</h3>
                    <p className="text-xs text-slate-400">Preenchido automaticamente pelo Carlos IA com base no extrato.</p>
                  </div>
                </div>
                <button 
                  onClick={() => setQuickAddTx(null)}
                  className="p-1.5 text-slate-400 hover:text-slate-600 rounded-lg"
                >
                  <X size={18} />
                </button>
              </div>

              <form onSubmit={handleSaveQuickAdd} className="space-y-3 pt-1">
                <div>
                  <label className="block text-[10px] font-black uppercase text-slate-400 mb-1">Descrição</label>
                  <input 
                    type="text"
                    required
                    value={quickForm.descricao}
                    onChange={e => setQuickForm({ ...quickForm, descricao: e.target.value })}
                    className="w-full px-3.5 py-2 text-xs font-bold rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[10px] font-black uppercase text-slate-400 mb-1">Valor (R$)</label>
                    <input 
                      type="number"
                      step="0.01"
                      required
                      value={quickForm.valor}
                      onChange={e => setQuickForm({ ...quickForm, valor: parseFloat(e.target.value) || 0 })}
                      className="w-full px-3.5 py-2 text-xs font-black rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 font-mono text-indigo-600"
                    />
                  </div>

                  <div>
                    <label className="block text-[10px] font-black uppercase text-slate-400 mb-1">Data</label>
                    <input 
                      type="date"
                      required
                      value={quickForm.data}
                      onChange={e => setQuickForm({ ...quickForm, data: e.target.value })}
                      className="w-full px-3.5 py-2 text-xs font-bold rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[10px] font-black uppercase text-slate-400 mb-1">Tipo</label>
                    <select
                      value={quickForm.tipo}
                      onChange={e => setQuickForm({ ...quickForm, tipo: e.target.value as 'entrada' | 'saida' })}
                      className="w-full px-3.5 py-2 text-xs font-bold rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                    >
                      <option value="saida">Saída (Despesa)</option>
                      <option value="entrada">Entrada (Receita)</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-[10px] font-black uppercase text-slate-400 mb-1">Forma de Pagamento</label>
                    <select
                      value={quickForm.formaPagamento}
                      onChange={e => setQuickForm({ ...quickForm, formaPagamento: e.target.value })}
                      className="w-full px-3.5 py-2 text-xs font-bold rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                    >
                      <option value="pix">PIX</option>
                      <option value="debito">Cartão de Débito</option>
                      <option value="dinheiro">Dinheiro / Caixa</option>
                      <option value="ted">TED / Transferência</option>
                      <option value="boleto">Boleto Bancário</option>
                    </select>
                  </div>
                </div>

                <div>
                  <label className="block text-[10px] font-black uppercase text-slate-400 mb-1">
                    Categoria Sugerida (Plano de Contas)
                  </label>
                  <input 
                    type="text"
                    required
                    value={quickForm.categoria}
                    onChange={e => setQuickForm({ ...quickForm, categoria: e.target.value })}
                    className="w-full px-3.5 py-2 text-xs font-bold rounded-xl border border-indigo-200 dark:border-indigo-800 bg-indigo-50/40 dark:bg-indigo-950/30 text-indigo-700 dark:text-indigo-300"
                  />
                </div>

                <div className="flex justify-end gap-2 pt-3 border-t border-slate-100 dark:border-slate-800">
                  <button
                    type="button"
                    onClick={() => setQuickAddTx(null)}
                    className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-bold"
                  >
                    Cancelar
                  </button>
                  <button
                    type="submit"
                    className="px-5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-black shadow-md"
                  >
                    Salvar e Conciliar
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
