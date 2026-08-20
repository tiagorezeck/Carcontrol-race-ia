"use client";

import { useMemo, useState } from 'react';
import { useApp } from '@/contexts/AppContext';
import { 
  Plus, Search, Calendar, CheckCircle2, AlertTriangle, Trash2, Pencil,
  ArrowLeftRight, Tag, Wallet, CreditCard,
  TrendingDown, TrendingUp, Sparkles, Mic, Receipt
} from 'lucide-react';
import { toast } from 'sonner';
import type { Despesa, TipoMovimentacao, MovimentacaoCaixa } from '@/types/mecanicaflow';
import { CarlosLaunchModal } from '@/components/carlos/CarlosLaunchModal';
import { EditTransactionModal } from '@/components/financeiro/EditTransactionModal';
import type { CashFlowRecord } from '@/types/cashflow';

export function AccountsPayableTab() {
  const { data, setData } = useApp();
  const [activeSubTab, setActiveSubTab] = useState<'pagar' | 'receber' | 'transferencias'>('pagar');
  const [busca, setBusca] = useState('');
  const [filtroStatus, setFiltroStatus] = useState<'todos' | 'pendente' | 'pago' | 'atrasado'>('todos');
  
  // Controle do Card FIN unificado para todos os lançamentos fora do caixa
  const [finModalOpen, setFinModalOpen] = useState(false);
  const [finModalStep, setFinModalStep] = useState<'input' | 'review'>('review');
  const [finModalType, setFinModalType] = useState<'saida' | 'entrada' | 'transferencia'>('saida');
  const [finInitialText, setFinInitialText] = useState('');

  // Modal de edição de lançamentos
  const [editingRecord, setEditingRecord] = useState<CashFlowRecord | null>(null);

  const hoje = new Date().toISOString().split('T')[0];

  const openFinModal = (type: 'saida' | 'entrada' | 'transferencia', step: 'input' | 'review' = 'review', initialText = '') => {
    setFinModalType(type);
    setFinModalStep(step);
    setFinInitialText(initialText);
    setFinModalOpen(true);
  };

  const handleEditarDespesa = (d: Despesa) => {
    const plano = (data.planoContas || []).find(p => p.codigo === d.categoria);
    const record: CashFlowRecord = {
      id: d.id,
      sourceType: 'despesa',
      DataParsed: d.dataVencimento ? new Date(d.dataVencimento + 'T12:00:00') : new Date(),
      Valor: -d.valor,
      Status: d.pago ? 'Realizado' : 'Previsto',
      Situação: d.pago ? 'Quitado' : 'Pendente',
      Descrição: d.descricao,
      Cliente: d.fornecedorId || (d as unknown as { fornecedor?: string }).fornecedor || '',
      Categoria: plano ? plano.nome : d.categoria || 'Geral',
      FormaPagamento: d.formaPagamento || 'pix',
      Conta: data.contasBancarias?.find(c => c.id === d.contaId)?.nome || ''
    };
    setEditingRecord(record);
  };

  const handleEditarReceita = (m: MovimentacaoCaixa) => {
    const record: CashFlowRecord = {
      id: m.id,
      sourceType: 'movimentacao',
      DataParsed: m.data ? new Date(m.data + 'T12:00:00') : new Date(),
      Valor: m.valor,
      Status: m.status === 'realizado' ? 'Realizado' : 'Previsto',
      Situação: m.status === 'realizado' ? 'Quitado' : 'Pendente',
      Descrição: m.descricao,
      Cliente: m.responsavel || '',
      Categoria: m.categoria || '',
      FormaPagamento: m.formaPagamento || 'pix',
      Conta: m.banco || data.contasBancarias?.find(c => c.id === m.contaId)?.nome || ''
    };
    setEditingRecord(record);
  };

  const handleEditarTransferencia = (m: MovimentacaoCaixa) => {
    const record: CashFlowRecord = {
      id: m.id,
      sourceType: 'movimentacao',
      DataParsed: m.data ? new Date(m.data + 'T12:00:00') : new Date(),
      Valor: -m.valor,
      Status: 'Realizado',
      Situação: 'Quitado',
      Descrição: m.descricao,
      Cliente: m.responsavel || '',
      Categoria: m.categoria || 'Transferência',
      FormaPagamento: m.formaPagamento || 'pix',
      Conta: m.banco || data.contasBancarias?.find(c => c.id === m.contaId)?.nome || ''
    };
    setEditingRecord(record);
  };

  // Contas a Pagar (Despesas) - Ordenado em ordem DECRESCENTE (mais recente primeiro)
  const despesasProcessadas = useMemo(() => {
    return (data.despesas || []).map(d => {
      const isCancelled = (d as unknown as { status?: string }).status === 'cancelado';
      const isAtrasado = !d.pago && !isCancelled && d.dataVencimento && d.dataVencimento < hoje;
      const plano = (data.planoContas || []).find(p => p.codigo === d.categoria);
      return { 
        ...d, 
        status: isCancelled ? 'cancelado' : d.pago ? 'pago' : isAtrasado ? 'atrasado' : 'pendente',
        categoriaNome: plano ? plano.nome : d.categoria || 'Geral'
      };
    }).filter(d => {
      const matchesSearch = (d.descricao || '').toLowerCase().includes(busca.toLowerCase()) || 
                            (d.categoriaNome || '').toLowerCase().includes(busca.toLowerCase()) ||
                            (d.fornecedorId || '').toLowerCase().includes(busca.toLowerCase());
      const matchesStatus = filtroStatus === 'todos' || d.status === filtroStatus;
      return matchesSearch && matchesStatus;
    }).sort((a, b) => (b.dataVencimento || '').localeCompare(a.dataVencimento || ''));
  }, [data.despesas, data.planoContas, busca, filtroStatus, hoje]);

  // Contas a Receber Avulsas (não originadas de vendas ou OSs - evita duplicidade)
  const contasReceberAvulsas = useMemo(() => {
    const vendaIds = new Set((data.vendas || []).map(v => v.id));
    const osIds = new Set((data.ordensServico || []).map(o => o.id));

    return (data.movimentacoesCaixa || [])
      .filter(m => {
        if (m.tipo !== 'entrada') return false;
        if (m.referencia && (vendaIds.has(m.referencia) || osIds.has(m.referencia) || m.referencia.startsWith('venda_'))) return false;
        if (m.id && (vendaIds.has(m.id) || m.id.startsWith('venda_'))) return false;
        return true;
      })
      .filter(m => {
        const matchesSearch = (m.descricao || '').toLowerCase().includes(busca.toLowerCase()) || (m.categoria || '').toLowerCase().includes(busca.toLowerCase());
        return matchesSearch;
      })
      .sort((a, b) => (b.data || '').localeCompare(a.data || ''));
  }, [data.movimentacoesCaixa, data.vendas, data.ordensServico, busca]);

  // Transferências entre Contas
  const transferenciasProcessadas = useMemo(() => {
    return (data.movimentacoesCaixa || [])
      .filter(m => m.tipo === 'transferencia')
      .filter(m => (m.descricao || '').toLowerCase().includes(busca.toLowerCase()))
      .sort((a, b) => (b.data || '').localeCompare(a.data || ''));
  }, [data.movimentacoesCaixa, busca]);

  const totaisPagar = useMemo(() => {
    const pendente = (data.despesas || []).filter(d => !d.pago).reduce((s, d) => s + (d.valor || 0), 0);
    const pago = (data.despesas || []).filter(d => d.pago).reduce((s, d) => s + (d.valor || 0), 0);
    const atrasado = (data.despesas || []).filter(d => !d.pago && d.dataVencimento && d.dataVencimento < hoje).reduce((s, d) => s + (d.valor || 0), 0);
    return { pendente, pago, atrasado };
  }, [data.despesas, hoje]);

  const totalReceberAvulso = useMemo(() => {
    return (data.movimentacoesCaixa || []).filter(m => m.tipo === 'entrada').reduce((s, m) => s + (m.valor || 0), 0);
  }, [data.movimentacoesCaixa]);

  const totalTransferencias = useMemo(() => {
    return (data.movimentacoesCaixa || []).filter(m => m.tipo === 'transferencia').reduce((s, m) => s + (m.valor || 0), 0);
  }, [data.movimentacoesCaixa]);

  const handlePagar = (despesa: Despesa) => {
    const dataPagamento = new Date().toISOString().split('T')[0];
    const conta = data.contasBancarias?.find(c => c.id === despesa.contaId);
    const plano = data.planoContas.find(p => p.codigo === despesa.categoria);
    
    setData(prev => {
      const novasContas = (prev.contasBancarias || []).map(c => {
        if (c.id === despesa.contaId) {
          return { ...c, saldo: Math.max(0, (c.saldo || 0) - despesa.valor) };
        }
        return c;
      });

      return {
        ...prev,
        contasBancarias: novasContas,
        despesas: prev.despesas.map(d => d.id === despesa.id ? { ...d, pago: true, dataPagamento } : d),
        movimentacoesCaixa: [...prev.movimentacoesCaixa, {
          id: crypto.randomUUID(),
          tipo: 'saida',
          status: 'realizado',
          descricao: `Pagamento: ${despesa.descricao}`,
          valor: despesa.valor,
          data: dataPagamento,
          formaPagamento: despesa.formaPagamento,
          banco: conta?.nome,
          categoria: plano?.nome || despesa.categoria,
          referencia: despesa.id
        }]
      };
    });
    
    toast.success(`Pagamento de R$ ${despesa.valor.toFixed(2)} registrado e saldo atualizado!`);
  };

  const handleExcluir = (id: string) => {
    setData(prev => ({
      ...prev,
      despesas: prev.despesas.filter(d => d.id !== id),
      movimentacoesCaixa: prev.movimentacoesCaixa.filter(m => m.referencia !== id)
    }));
    toast.success('Conta removida.');
  };

  const handleExcluirMovimentacao = (id: string) => {
    setData(prev => ({
      ...prev,
      movimentacoesCaixa: prev.movimentacoesCaixa.filter(m => m.id !== id)
    }));
    toast.success('Lançamento removido.');
  };

  return (
    <div className="space-y-4">
      
      {/* Modal FIN Unificado */}
      <CarlosLaunchModal
        isOpen={finModalOpen}
        onClose={() => setFinModalOpen(false)}
        initialStep={finModalStep}
        defaultType={finModalType}
        initialText={finInitialText}
        title="Lançar Conta (FIN)"
      />

      {/* Banner Superior de Ação Rápida FIN */}
      <div className="bg-gradient-to-r from-card via-card to-primary/5 border border-border p-4 rounded-2xl shadow-sm flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="p-2.5 bg-primary/10 text-primary rounded-xl shrink-0">
            <Receipt className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-sm font-black text-foreground uppercase tracking-wide">
              Lançar Conta & Movimentações Fora do Caixa
            </h3>
            <p className="text-xs text-muted-foreground">
              Utilize o Card FIN para classificar despesas (Água SAAE, Luz, etc), entradas avulsas e transferências.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 w-full md:w-auto">
          <button
            type="button"
            onClick={() => openFinModal('saida', 'input')}
            className="flex-1 sm:flex-none flex items-center justify-center gap-1.5 px-3.5 py-2 bg-secondary hover:bg-secondary/80 text-foreground rounded-xl text-xs font-bold transition-all border border-border"
          >
            <Mic className="w-3.5 h-3.5 text-primary" />
            <span>Ditar / IA</span>
          </button>

          <button
            type="button"
            onClick={() => openFinModal('saida', 'review')}
            className="flex-1 sm:flex-none flex items-center justify-center gap-1.5 px-4 py-2 bg-primary text-primary-foreground hover:bg-primary/90 rounded-xl text-xs font-black uppercase tracking-wider transition-all shadow-md"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Lançar Conta</span>
          </button>
        </div>
      </div>

      {/* Resumo de Contas Unificado */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="bg-card border border-border rounded-xl p-4 shadow-sm">
          <div className="flex items-center justify-between mb-1">
            <p className="text-[10px] font-black text-muted-foreground uppercase">Total a Pagar</p>
            <TrendingDown className="w-3.5 h-3.5 text-status-danger" />
          </div>
          <p className="text-xl font-black font-mono text-foreground">R$ {totaisPagar.pendente.toFixed(2)}</p>
          <p className="text-[10px] text-muted-foreground mt-0.5">{data.despesas?.filter(d => !d.pago).length || 0} contas pendentes</p>
        </div>

        <div className="bg-card border border-border rounded-xl p-4 shadow-sm">
          <div className="flex items-center justify-between mb-1">
            <p className="text-[10px] font-black text-muted-foreground uppercase">Em Atraso</p>
            <AlertTriangle className="w-3.5 h-3.5 text-status-danger" />
          </div>
          <p className="text-xl font-black font-mono text-status-danger">R$ {totaisPagar.atrasado.toFixed(2)}</p>
          <p className="text-[10px] text-status-danger font-bold mt-0.5">Atenção ao vencimento</p>
        </div>

        <div className="bg-card border border-border rounded-xl p-4 shadow-sm">
          <div className="flex items-center justify-between mb-1">
            <p className="text-[10px] font-black text-muted-foreground uppercase">Receber (Avulsos / Aportes)</p>
            <TrendingUp className="w-3.5 h-3.5 text-status-success" />
          </div>
          <p className="text-xl font-black font-mono text-status-success">R$ {totalReceberAvulso.toFixed(2)}</p>
          <p className="text-[10px] text-muted-foreground mt-0.5">Entradas fora de vendas</p>
        </div>

        <div className="bg-card border border-border rounded-xl p-4 shadow-sm">
          <div className="flex items-center justify-between mb-1">
            <p className="text-[10px] font-black text-muted-foreground uppercase">Transferências / Saldo</p>
            <ArrowLeftRight className="w-3.5 h-3.5 text-primary" />
          </div>
          <p className="text-xl font-black font-mono text-primary">R$ {totalTransferencias.toFixed(2)}</p>
          <p className="text-[10px] text-muted-foreground mt-0.5">Movimentações entre contas</p>
        </div>
      </div>

      {/* Sub-navegação e Ações Rápidas */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 bg-card border border-border p-2 rounded-2xl shadow-sm">
        <div className="flex bg-secondary/80 p-1 rounded-xl border border-border gap-1 overflow-x-auto">
          <button
            onClick={() => setActiveSubTab('pagar')}
            className={`px-3 py-1.5 rounded-lg text-xs font-black transition-all flex items-center gap-1.5 whitespace-nowrap ${
              activeSubTab === 'pagar'
                ? 'bg-primary text-white shadow-sm'
                : 'text-muted-foreground hover:text-foreground'
            }`}
          >
            <TrendingDown className="w-3.5 h-3.5" />
            <span>Contas a Pagar</span>
          </button>

          <button
            onClick={() => setActiveSubTab('receber')}
            className={`px-3 py-1.5 rounded-lg text-xs font-black transition-all flex items-center gap-1.5 whitespace-nowrap ${
              activeSubTab === 'receber'
                ? 'bg-emerald-600 text-white shadow-sm'
                : 'text-muted-foreground hover:text-foreground'
            }`}
          >
            <TrendingUp className="w-3.5 h-3.5" />
            <span>Receitas Avulsas</span>
          </button>

          <button
            onClick={() => setActiveSubTab('transferencias')}
            className={`px-3 py-1.5 rounded-lg text-xs font-black transition-all flex items-center gap-1.5 whitespace-nowrap ${
              activeSubTab === 'transferencias'
                ? 'bg-blue-600 text-white shadow-sm'
                : 'text-muted-foreground hover:text-foreground'
            }`}
          >
            <ArrowLeftRight className="w-3.5 h-3.5" />
            <span>Transferências</span>
          </button>
        </div>

        <div className="flex items-center gap-2">
          <div className="relative flex-1 sm:w-64">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-muted-foreground" />
            <input 
              type="text" 
              placeholder="Pesquisar contas..." 
              value={busca} 
              onChange={e => setBusca(e.target.value)}
              className="w-full pl-8 pr-3 py-1.5 bg-secondary text-foreground rounded-xl border border-border text-xs focus:outline-none focus:ring-1 focus:ring-primary/50 font-medium" 
            />
          </div>

          {activeSubTab === 'pagar' && (
            <>
              <select 
                value={filtroStatus} 
                onChange={e => setFiltroStatus(e.target.value as 'todos' | 'pendente' | 'atrasado' | 'pago')}
                className="px-3 py-1.5 bg-secondary text-foreground rounded-xl border border-border text-xs font-bold outline-none"
              >
                <option value="todos">Status: Todos</option>
                <option value="pendente">Pendentes</option>
                <option value="atrasado">Atrasados</option>
                <option value="pago">Pagos</option>
              </select>

              <button 
                onClick={() => openFinModal('saida', 'review')}
                className="flex items-center gap-1.5 px-4 py-1.5 bg-primary text-primary-foreground rounded-xl font-black text-xs uppercase tracking-wider hover:opacity-90 transition-all shadow-sm shrink-0"
              >
                <Plus className="w-3.5 h-3.5" /> Lançar Conta
              </button>
            </>
          )}

          {activeSubTab === 'receber' && (
            <button 
              onClick={() => openFinModal('entrada', 'review')}
              className="flex items-center gap-1.5 px-4 py-1.5 bg-emerald-600 text-white rounded-xl font-black text-xs uppercase tracking-wider hover:opacity-90 transition-all shadow-sm shrink-0"
            >
              <Plus className="w-3.5 h-3.5" /> Receita Avulsa
            </button>
          )}

          {activeSubTab === 'transferencias' && (
            <button 
              onClick={() => openFinModal('transferencia', 'review')}
              className="flex items-center gap-1.5 px-4 py-1.5 bg-blue-600 text-white rounded-xl font-black text-xs uppercase tracking-wider hover:opacity-90 transition-all shadow-sm shrink-0"
            >
              <Plus className="w-3.5 h-3.5" /> Transferência
            </button>
          )}
        </div>
      </div>

      {/* Visualização: Contas a Pagar */}
      {activeSubTab === 'pagar' && (
        <div className="bg-card border border-border rounded-2xl overflow-x-auto shadow-sm">
          <table className="w-full text-xs">
            <thead>
              <tr className="bg-secondary/50 text-muted-foreground text-left">
                <th className="p-3.5 font-black uppercase tracking-widest text-[10px]">Vencimento</th>
                <th className="p-3.5 font-black uppercase tracking-widest text-[10px]">Descrição / Favorecido</th>
                <th className="p-3.5 font-black uppercase tracking-widest text-[10px]">Pagamento / Conta</th>
                <th className="p-3.5 font-black uppercase tracking-widest text-[10px] text-right">Valor</th>
                <th className="p-3.5 font-black uppercase tracking-widest text-[10px] text-center">Status</th>
                <th className="p-3.5 text-right font-black uppercase tracking-widest text-[10px]">Ações</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {despesasProcessadas.map(d => (
                <tr key={d.id} className={`hover:bg-secondary/20 transition-colors ${d.pago ? 'opacity-60' : ''}`}>
                  <td className="p-3.5">
                    <div className="flex items-center gap-2">
                      <Calendar className="w-3.5 h-3.5 text-muted-foreground" />
                      <span className={`font-mono font-bold ${d.status === 'atrasado' ? 'text-status-danger' : 'text-foreground'}`}>
                        {d.dataVencimento ? new Date(d.dataVencimento + 'T12:00:00').toLocaleDateString('pt-BR') : '—'}
                      </span>
                    </div>
                  </td>
                  <td className="p-3.5">
                    <p className="font-bold text-foreground">{d.descricao}</p>
                    <div className="flex items-center gap-2 mt-0.5 flex-wrap">
                      {d.fornecedorId && (
                        <span className="text-[10px] font-bold text-indigo-500 bg-indigo-500/10 px-1.5 py-0.5 rounded">
                          {d.fornecedorId}
                        </span>
                      )}
                      {d.isRecurring && (
                        <span className="text-[10px] font-bold text-purple-600 dark:text-purple-400 bg-purple-500/10 px-1.5 py-0.5 rounded flex items-center gap-1">
                          🔄 Recorrente
                        </span>
                      )}
                      {d.totalParcelas && d.totalParcelas > 1 && (
                        <span className="text-[10px] font-bold text-amber-600 dark:text-amber-400 bg-amber-500/10 px-1.5 py-0.5 rounded">
                          Parcela {d.parcelaAtual || 1}/{d.totalParcelas}
                        </span>
                      )}
                      <div className="flex items-center gap-1 text-[10px] text-muted-foreground uppercase font-bold">
                        <Tag className="w-3 h-3 text-primary" />
                        <span>{d.categoriaNome}</span>
                      </div>
                    </div>
                  </td>
                  <td className="p-3.5">
                    <div className="space-y-0.5">
                      <div className="flex items-center gap-1.5 text-[10px] font-bold text-muted-foreground uppercase">
                        <CreditCard className="w-3 h-3" /> {d.formaPagamento || '—'}
                      </div>
                      <div className="flex items-center gap-1.5 text-[10px] font-bold text-primary uppercase">
                        <Wallet className="w-3 h-3" /> {data.contasBancarias?.find(c => c.id === d.contaId)?.nome || '—'}
                      </div>
                    </div>
                  </td>
                  <td className="p-3.5 text-right font-black font-mono text-sm">
                    <span className={
                      d.status === 'cancelado' ? 'text-muted-foreground/50 opacity-50 line-through' :
                      d.status === 'pago' ? 'text-emerald-600 dark:text-emerald-400' :
                      d.status === 'atrasado' ? 'text-rose-600 dark:text-rose-400' :
                      'text-amber-500 dark:text-amber-400'
                    }>
                      R$ {d.valor.toFixed(2)}
                    </span>
                  </td>
                  <td className="p-3.5 text-center">
                    <span className={`status-badge text-[9px] ${
                      d.status === 'cancelado' ? 'bg-muted/40 text-muted-foreground line-through border border-border' :
                      d.status === 'pago' ? 'bg-emerald-500/20 text-emerald-600 dark:text-emerald-400 border border-emerald-500/30' :
                      d.status === 'atrasado' ? 'bg-rose-500/20 text-rose-600 dark:text-rose-400 border border-rose-500/30' :
                      'bg-amber-500/20 text-amber-500 border border-amber-500/30'
                    }`}>
                      {d.status.toUpperCase()}
                    </span>
                  </td>
                  <td className="p-3.5 text-right">
                    <div className="flex justify-end gap-1.5">
                      {!d.pago && (
                        <button 
                          onClick={() => handlePagar(d)}
                          className="p-1.5 bg-status-success/10 text-status-success rounded-lg hover:bg-status-success/20 transition-colors"
                          title="Marcar como Pago"
                        >
                          <CheckCircle2 className="w-4 h-4" />
                        </button>
                      )}
                      <button 
                        onClick={() => handleEditarDespesa(d)}
                        className="p-1.5 hover:bg-primary/10 text-muted-foreground hover:text-primary rounded-lg transition-colors"
                        title="Editar Conta"
                      >
                        <Pencil className="w-4 h-4" />
                      </button>
                      <button 
                        onClick={() => handleExcluir(d.id)}
                        className="p-1.5 hover:bg-status-danger/10 text-muted-foreground hover:text-status-danger rounded-lg transition-colors"
                        title="Remover"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
              {despesasProcessadas.length === 0 && (
                <tr>
                  <td colSpan={6} className="p-10 text-center text-muted-foreground italic">
                    Nenhuma conta encontrada. Clique em <strong>+ Lançar Conta</strong> para cadastrar.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      )}

      {/* Visualização: Contas a Receber Avulsas */}
      {activeSubTab === 'receber' && (
        <div className="bg-card border border-border rounded-2xl overflow-x-auto shadow-sm">
          <table className="w-full text-xs">
            <thead>
              <tr className="bg-secondary/50 text-muted-foreground text-left">
                <th className="p-3.5 font-black uppercase tracking-widest text-[10px]">Data</th>
                <th className="p-3.5 font-black uppercase tracking-widest text-[10px]">Descrição / Origem</th>
                <th className="p-3.5 font-black uppercase tracking-widest text-[10px]">Conta Bancária</th>
                <th className="p-3.5 font-black uppercase tracking-widest text-[10px]">Forma</th>
                <th className="p-3.5 font-black uppercase tracking-widest text-[10px] text-right">Valor</th>
                <th className="p-3.5 text-right font-black uppercase tracking-widest text-[10px]">Ações</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {contasReceberAvulsas.map(m => (
                <tr key={m.id} className="hover:bg-secondary/20 transition-colors">
                  <td className="p-3.5 font-mono font-bold text-foreground">
                    {m.data ? new Date(m.data + 'T12:00:00').toLocaleDateString('pt-BR') : '—'}
                  </td>
                  <td className="p-3.5">
                    <p className="font-bold text-foreground">{m.descricao}</p>
                    {m.categoria && (
                      <span className="text-[10px] text-muted-foreground uppercase font-bold">{m.categoria}</span>
                    )}
                  </td>
                  <td className="p-3.5 font-bold text-primary">
                    {m.banco || data.contasBancarias?.find(c => c.id === m.contaId)?.nome || 'Conta'}
                  </td>
                  <td className="p-3.5 capitalize text-muted-foreground font-semibold">
                    {m.formaPagamento || 'Pix'}
                  </td>
                  <td className="p-3.5 text-right font-black font-mono text-status-success text-sm">
                    + R$ {m.valor.toFixed(2)}
                  </td>
                  <td className="p-3.5 text-right">
                    <div className="flex justify-end gap-1.5">
                      <button 
                        onClick={() => handleEditarReceita(m)}
                        className="p-1.5 hover:bg-primary/10 text-muted-foreground hover:text-primary rounded-lg transition-colors"
                        title="Editar Receita"
                      >
                        <Pencil className="w-4 h-4" />
                      </button>
                      <button 
                        onClick={() => handleExcluirMovimentacao(m.id)}
                        className="p-1.5 hover:bg-status-danger/10 text-muted-foreground hover:text-status-danger rounded-lg transition-colors"
                        title="Excluir Lançamento"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
              {contasReceberAvulsas.length === 0 && (
                <tr>
                  <td colSpan={6} className="p-10 text-center text-muted-foreground italic">
                    Nenhuma receita avulsa registrada.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      )}

      {/* Visualização: Transferências entre Contas */}
      {activeSubTab === 'transferencias' && (
        <div className="bg-card border border-border rounded-2xl overflow-x-auto shadow-sm">
          <table className="w-full text-xs">
            <thead>
              <tr className="bg-secondary/50 text-muted-foreground text-left">
                <th className="p-3.5 font-black uppercase tracking-widest text-[10px]">Data</th>
                <th className="p-3.5 font-black uppercase tracking-widest text-[10px]">Descrição</th>
                <th className="p-3.5 font-black uppercase tracking-widest text-[10px]">Conta Origem / Destino</th>
                <th className="p-3.5 font-black uppercase tracking-widest text-[10px] text-right">Valor</th>
                <th className="p-3.5 text-right font-black uppercase tracking-widest text-[10px]">Ações</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {transferenciasProcessadas.map(m => (
                <tr key={m.id} className="hover:bg-secondary/20 transition-colors">
                  <td className="p-3.5 font-mono font-bold text-foreground">
                    {m.data ? new Date(m.data + 'T12:00:00').toLocaleDateString('pt-BR') : '—'}
                  </td>
                  <td className="p-3.5">
                    <p className="font-bold text-foreground">{m.descricao}</p>
                    <span className="text-[10px] text-muted-foreground font-semibold">Responsável: {m.responsavel || 'Administrador'}</span>
                  </td>
                  <td className="p-3.5 font-bold text-primary">
                    {m.banco || data.contasBancarias?.find(c => c.id === m.contaId)?.nome || 'Conta'}
                  </td>
                  <td className="p-3.5 text-right font-black font-mono text-slate-400 dark:text-slate-500 text-sm">
                    R$ {m.valor.toFixed(2)}
                  </td>
                  <td className="p-3.5 text-right">
                    <div className="flex justify-end gap-1.5">
                      <button 
                        onClick={() => handleEditarTransferencia(m)}
                        className="p-1.5 hover:bg-primary/10 text-muted-foreground hover:text-primary rounded-lg transition-colors"
                        title="Editar Transferência"
                      >
                        <Pencil className="w-4 h-4" />
                      </button>
                      <button 
                        onClick={() => handleExcluirMovimentacao(m.id)}
                        className="p-1.5 hover:bg-status-danger/10 text-muted-foreground hover:text-status-danger rounded-lg transition-colors"
                        title="Excluir Transferência"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
              {transferenciasProcessadas.length === 0 && (
                <tr>
                  <td colSpan={5} className="p-10 text-center text-muted-foreground italic">
                    Nenhuma transferência entre contas registrada.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      )}

      {/* Modal de Edição de Lançamento */}
      {editingRecord && (
        <EditTransactionModal
          record={editingRecord}
          onClose={() => setEditingRecord(null)}
        />
      )}

    </div>
  );
}
