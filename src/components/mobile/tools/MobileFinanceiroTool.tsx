import React, { useState, useMemo } from 'react';
import { 
  DollarSign, Mic, Landmark, ArrowDownRight, ArrowUpRight, 
  CheckCircle2, Clock, Calendar, AlertCircle, Plus, Sparkles, Send, CreditCard, ChevronRight
} from 'lucide-react';
import { useApp } from '@/contexts/AppContext';
import { useAuth } from '@/contexts/AuthContext';
import { Despesa, Venda, ContaBancaria } from '@/types/mecanicaflow';
import { toast } from 'sonner';

interface MobileFinanceiroToolProps {
  initialSubTab?: 'titulos' | 'carlos' | 'saldos';
  onOpenCarlosLaunchModal?: () => void;
}

export function MobileFinanceiroTool({ initialSubTab = 'titulos', onOpenCarlosLaunchModal }: MobileFinanceiroToolProps) {
  const { data, setData } = useApp();
  const { user } = useAuth();
  const [activeTab, setActiveTab] = useState<'titulos' | 'carlos' | 'saldos'>(initialSubTab);
  const [titulosFiltro, setTitulosFiltro] = useState<'pagar' | 'receber' | 'atrasadas'>('pagar');
  const [formaBaixaModal, setFormaBaixaModal] = useState<{ id: string; tipo: 'despesa' | 'venda'; valor: number; desc: string } | null>(null);
  const [selectedContaId, setSelectedContaId] = useState('');
  const [selectedFormaPagto, setSelectedFormaPagto] = useState('pix');

  // Input de ditado rápido no Carlos FIN
  const [carlosInput, setCarlosInput] = useState('');
  const [carlosListening, setCarlosListening] = useState(false);

  const despesas = data.despesas || [];
  const vendas = data.vendas || [];
  const contas = data.contasBancarias || [];

  const todayStr = new Date().toISOString().split('T')[0];

  // Despesas a pagar
  const despesasPagar = useMemo(() => {
    return despesas.filter(d => d.status === 'pendente');
  }, [despesas]);

  // Vendas a receber (se houver parcelamento ou pendentes)
  const vendasReceber = useMemo(() => {
    return vendas.filter(v => (v.valorRecebido || 0) < v.valorTotal);
  }, [vendas]);

  // Contas Atrasadas
  const contasAtrasadas = useMemo(() => {
    return despesas.filter(d => d.status === 'pendente' && d.dataVencimento < todayStr);
  }, [despesas, todayStr]);

  // Saldos Totais
  const saldoConsolidado = useMemo(() => {
    return contas.reduce((acc, c) => acc + (c.saldo || 0), 0);
  }, [contas]);

  const totalAPagar = despesasPagar.reduce((acc, d) => acc + d.valor, 0);
  const totalAReceber = vendasReceber.reduce((acc, v) => acc + (v.valorTotal - (v.valorRecebido || 0)), 0);

  // Baixa Rápida de Despesa/Recebimento
  const handleConfirmarBaixa = () => {
    if (!formaBaixaModal) return;
    const conta = contas.find(c => c.id === selectedContaId) || contas[0];

    if (formaBaixaModal.tipo === 'despesa') {
      setData(prev => {
        const updatedDespesas = (prev.despesas || []).map(d => {
          if (d.id === formaBaixaModal.id) {
            return {
              ...d,
              status: 'pago' as const,
              dataPagamento: todayStr,
              formaPagamento: selectedFormaPagto,
              contaBancariaId: conta?.id
            };
          }
          return d;
        });

        const updatedContas = (prev.contasBancarias || []).map(c => {
          if (c.id === conta?.id) {
            return { ...c, saldo: (c.saldo || 0) - formaBaixaModal.valor };
          }
          return c;
        });

        return {
          ...prev,
          despesas: updatedDespesas,
          contasBancarias: updatedContas
        };
      });
      toast.success(`Pagamento de R$ ${formaBaixaModal.valor.toFixed(2)} baixado com sucesso!`);
    } else {
      setData(prev => {
        const updatedVendas = (prev.vendas || []).map(v => {
          if (v.id === formaBaixaModal.id) {
            return {
              ...v,
              valorRecebido: v.valorTotal
            };
          }
          return v;
        });

        const updatedContas = (prev.contasBancarias || []).map(c => {
          if (c.id === conta?.id) {
            return { ...c, saldo: (c.saldo || 0) + formaBaixaModal.valor };
          }
          return c;
        });

        return {
          ...prev,
          vendas: updatedVendas,
          contasBancarias: updatedContas
        };
      });
      toast.success(`Recebimento de R$ ${formaBaixaModal.valor.toFixed(2)} registrado com sucesso!`);
    }

    setFormaBaixaModal(null);
  };

  const handleVoiceQuickRecord = () => {
    if (onOpenCarlosLaunchModal) {
      onOpenCarlosLaunchModal();
    } else {
      toast.info("Abrindo Carlos FIN Lançador por Voz...");
    }
  };

  return (
    <div className="space-y-4 pb-20">
      {/* Sub-navegação em Pílulas */}
      <div className="grid grid-cols-3 gap-1 p-1 bg-secondary/60 rounded-2xl border border-border">
        <button
          onClick={() => setActiveTab('titulos')}
          className={`py-2 px-1 text-center rounded-xl text-xs font-bold transition-all flex flex-col items-center gap-1 ${
            activeTab === 'titulos' 
              ? 'bg-emerald-500 text-slate-950 font-black shadow-md shadow-emerald-500/20' 
              : 'text-muted-foreground hover:text-foreground'
          }`}
        >
          <DollarSign className="w-4 h-4" />
          <span className="truncate">Contas & Baixas</span>
        </button>

        <button
          onClick={() => setActiveTab('carlos')}
          className={`py-2 px-1 text-center rounded-xl text-xs font-bold transition-all flex flex-col items-center gap-1 ${
            activeTab === 'carlos' 
              ? 'bg-purple-600 text-white font-black shadow-md shadow-purple-600/20' 
              : 'text-muted-foreground hover:text-foreground'
          }`}
        >
          <Mic className="w-4 h-4" />
          <span className="truncate">Carlos FIN (Voz)</span>
        </button>

        <button
          onClick={() => setActiveTab('saldos')}
          className={`py-2 px-1 text-center rounded-xl text-xs font-bold transition-all flex flex-col items-center gap-1 ${
            activeTab === 'saldos' 
              ? 'bg-teal-500 text-slate-950 font-black shadow-md shadow-teal-500/20' 
              : 'text-muted-foreground hover:text-foreground'
          }`}
        >
          <Landmark className="w-4 h-4" />
          <span className="truncate">Saldos & Caixa</span>
        </button>
      </div>

      {/* ABA 1: CONTAS A PAGAR & RECEBER HOJE */}
      {activeTab === 'titulos' && (
        <div className="space-y-3">
          {/* Card Resumo */}
          <div className="grid grid-cols-2 gap-2">
            <div className="p-3 bg-rose-500/10 border border-rose-500/30 rounded-2xl">
              <div className="flex items-center gap-1 text-[10px] font-black uppercase text-rose-600 dark:text-rose-400">
                <ArrowDownRight className="w-3.5 h-3.5" /> A Pagar
              </div>
              <div className="text-base font-black font-mono text-rose-600 dark:text-rose-400 mt-1">
                R$ {totalAPagar.toFixed(2)}
              </div>
              <span className="text-[10px] text-muted-foreground">{despesasPagar.length} pendentes</span>
            </div>

            <div className="p-3 bg-emerald-500/10 border border-emerald-500/30 rounded-2xl">
              <div className="flex items-center gap-1 text-[10px] font-black uppercase text-emerald-600 dark:text-emerald-400">
                <ArrowUpRight className="w-3.5 h-3.5" /> A Receber
              </div>
              <div className="text-base font-black font-mono text-emerald-600 dark:text-emerald-400 mt-1">
                R$ {totalAReceber.toFixed(2)}
              </div>
              <span className="text-[10px] text-muted-foreground">{vendasReceber.length} pendentes</span>
            </div>
          </div>

          {/* Filtros em Pílulas */}
          <div className="flex gap-1 bg-secondary/50 p-1 rounded-xl border border-border">
            <button
              onClick={() => setTitulosFiltro('pagar')}
              className={`flex-1 py-1.5 text-xs font-bold rounded-lg transition-all ${
                titulosFiltro === 'pagar' ? 'bg-card text-foreground shadow-sm' : 'text-muted-foreground'
              }`}
            >
              A Pagar ({despesasPagar.length})
            </button>
            <button
              onClick={() => setTitulosFiltro('receber')}
              className={`flex-1 py-1.5 text-xs font-bold rounded-lg transition-all ${
                titulosFiltro === 'receber' ? 'bg-card text-foreground shadow-sm' : 'text-muted-foreground'
              }`}
            >
              A Receber ({vendasReceber.length})
            </button>
            <button
              onClick={() => setTitulosFiltro('atrasadas')}
              className={`flex-1 py-1.5 text-xs font-bold rounded-lg transition-all ${
                titulosFiltro === 'atrasadas' ? 'bg-rose-500 text-white shadow-sm font-black' : 'text-rose-500'
              }`}
            >
              Atrasadas ({contasAtrasadas.length})
            </button>
          </div>

          {/* Lista de Contas */}
          <div className="space-y-2">
            {titulosFiltro === 'pagar' && (
              despesasPagar.length === 0 ? (
                <div className="p-8 text-center bg-card border border-border rounded-2xl text-muted-foreground text-xs">
                  Nenhuma conta a pagar pendente! 🎉
                </div>
              ) : (
                despesasPagar.map(d => (
                  <div key={d.id} className="p-3 bg-card border border-border rounded-2xl space-y-2 shadow-sm">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <h4 className="text-xs font-bold text-foreground">{d.descricao}</h4>
                        <p className="text-[11px] text-muted-foreground flex items-center gap-1 mt-0.5">
                          <Calendar className="w-3 h-3 text-muted-foreground" />
                          Vence em: <strong className="text-foreground">{d.dataVencimento.split('-').reverse().join('/')}</strong>
                        </p>
                      </div>
                      <span className="text-sm font-black font-mono text-rose-500">
                        R$ {d.valor.toFixed(2)}
                      </span>
                    </div>

                    <div className="flex items-center justify-between pt-1 border-t border-border/50">
                      <span className="text-[10px] text-muted-foreground uppercase font-bold">{d.fornecedor || 'Fornecedor'}</span>
                      <button
                        onClick={() => setFormaBaixaModal({ id: d.id, tipo: 'despesa', valor: d.valor, desc: d.descricao })}
                        className="py-1.5 px-3 bg-emerald-500 hover:bg-emerald-400 text-white font-bold rounded-xl text-xs flex items-center gap-1 shadow-sm active:scale-95 transition-all"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>Dar Baixa (Pagar)</span>
                      </button>
                    </div>
                  </div>
                ))
              )
            )}

            {titulosFiltro === 'receber' && (
              vendasReceber.length === 0 ? (
                <div className="p-8 text-center bg-card border border-border rounded-2xl text-muted-foreground text-xs">
                  Nenhum recebimento em aberto!
                </div>
              ) : (
                vendasReceber.map(v => {
                  const saldoPendente = v.valorTotal - (v.valorRecebido || 0);
                  const cliente = (data.clientes || []).find(c => c.id === v.clienteId);
                  return (
                    <div key={v.id} className="p-3 bg-card border border-border rounded-2xl space-y-2 shadow-sm">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <h4 className="text-xs font-bold text-foreground">Venda #{v.id.slice(0, 8)}</h4>
                          <p className="text-[11px] text-muted-foreground">{cliente?.nome || 'Cliente Balcão'}</p>
                        </div>
                        <div className="text-right">
                          <span className="text-sm font-black font-mono text-emerald-500">
                            R$ {saldoPendente.toFixed(2)}
                          </span>
                        </div>
                      </div>

                      <div className="flex items-center justify-between pt-1 border-t border-border/50">
                        <span className="text-[10px] text-muted-foreground">Total: R$ {v.valorTotal.toFixed(2)}</span>
                        <button
                          onClick={() => setFormaBaixaModal({ id: v.id, tipo: 'venda', valor: saldoPendente, desc: `Recebimento Venda ${cliente?.nome || ''}` })}
                          className="py-1.5 px-3 bg-emerald-600 hover:bg-emerald-500 text-white font-bold rounded-xl text-xs flex items-center gap-1 shadow-sm active:scale-95"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          <span>Receber Agora</span>
                        </button>
                      </div>
                    </div>
                  );
                })
              )
            )}

            {titulosFiltro === 'atrasadas' && (
              contasAtrasadas.length === 0 ? (
                <div className="p-8 text-center bg-card border border-border rounded-2xl text-muted-foreground text-xs">
                  Nenhuma conta atrasada no momento! ✨
                </div>
              ) : (
                contasAtrasadas.map(d => (
                  <div key={d.id} className="p-3 bg-card border border-rose-500/40 rounded-2xl space-y-2 shadow-sm">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <h4 className="text-xs font-bold text-rose-500 flex items-center gap-1">
                          <AlertCircle className="w-3.5 h-3.5" /> {d.descricao}
                        </h4>
                        <p className="text-[11px] text-rose-400 font-semibold">
                          Venceu em: {d.dataVencimento.split('-').reverse().join('/')}
                        </p>
                      </div>
                      <span className="text-sm font-black font-mono text-rose-500">
                        R$ {d.valor.toFixed(2)}
                      </span>
                    </div>

                    <button
                      onClick={() => setFormaBaixaModal({ id: d.id, tipo: 'despesa', valor: d.valor, desc: d.descricao })}
                      className="w-full py-1.5 bg-rose-500 text-white font-bold rounded-xl text-xs flex items-center justify-center gap-1 shadow-sm active:scale-95"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span>Pagar Urgente</span>
                    </button>
                  </div>
                ))
              )
            )}
          </div>
        </div>
      )}

      {/* ABA 2: CARLOS FIN (VOZ E IA) */}
      {activeTab === 'carlos' && (
        <div className="space-y-4">
          <div className="p-4 bg-gradient-to-br from-purple-950 via-slate-950 to-slate-900 border-2 border-purple-500/40 rounded-2xl space-y-3 text-white shadow-xl">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-full bg-purple-500 flex items-center justify-center text-white shadow-md">
                  <Sparkles className="w-4 h-4" />
                </div>
                <div>
                  <h4 className="text-xs font-black uppercase tracking-wider">Carlos FIN IA</h4>
                  <p className="text-[10px] text-purple-300">Lançador Financeiro com Voz</p>
                </div>
              </div>
              <span className="px-2 py-0.5 bg-purple-500/20 border border-purple-500/40 rounded-full text-[9px] font-bold text-purple-300">
                IA Ativa
              </span>
            </div>

            <p className="text-xs text-purple-200 leading-relaxed">
              Dite ou digite o lançamento financeiro como você fala no dia a dia. A inteligência do Carlos extrai fornecedor, valor, data, descontos e forma de pagamento automaticamente.
            </p>

            <button
              onClick={handleVoiceQuickRecord}
              className="w-full py-3.5 bg-gradient-to-r from-orange-500 to-amber-500 hover:brightness-110 text-white font-black text-xs rounded-xl shadow-lg flex items-center justify-center gap-2 active:scale-98 transition-all"
            >
              <Mic className="w-4 h-4 animate-bounce" />
              <span>Abrir Microfone & Gravar Lançamento</span>
            </button>

            {/* Exemplos de Teste Rápido com 1 Toque */}
            <div className="space-y-1.5 pt-2 border-t border-purple-500/20">
              <span className="text-[10px] font-bold uppercase text-purple-300">Exemplos Rápidos:</span>
              <div className="space-y-1">
                {[
                  'Paguei 350 de almoço da equipe no PIX',
                  'Despesa de 1.200 no boleto para Wurth dia 20',
                  'Recebi 450 do Gol placa BRA2E19 no cartão'
                ].map((ex, i) => (
                  <button
                    key={i}
                    onClick={handleVoiceQuickRecord}
                    className="w-full text-left p-2 bg-purple-900/30 hover:bg-purple-900/50 border border-purple-500/20 rounded-xl text-[11px] text-purple-100 flex items-center justify-between group transition-colors"
                  >
                    <span className="truncate">"{ex}"</span>
                    <ChevronRight className="w-3 h-3 text-purple-400 group-hover:translate-x-0.5 transition-transform" />
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ABA 3: SALDOS BANCÁRIOS & CAIXA */}
      {activeTab === 'saldos' && (
        <div className="space-y-3">
          {/* Card Consolidado */}
          <div className="p-4 bg-gradient-to-r from-teal-500 to-emerald-600 rounded-2xl text-slate-950 space-y-1 shadow-lg">
            <span className="text-[10px] font-black uppercase tracking-widest text-teal-950">
              Saldo Líquido Consolidado
            </span>
            <div className="text-3xl font-black font-mono">
              R$ {saldoConsolidado.toFixed(2)}
            </div>
            <p className="text-[11px] font-semibold text-teal-950">
              Disponível em {contas.length} contas e caixas
            </p>
          </div>

          {/* Contas Individuais */}
          <div className="space-y-2">
            {contas.map(conta => (
              <div key={conta.id} className="p-3 bg-card border border-border rounded-2xl flex items-center justify-between shadow-sm">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-teal-500/10 border border-teal-500/20 flex items-center justify-center text-teal-500">
                    <Landmark className="w-5 h-5" />
                  </div>
                  <div>
                    <h4 className="text-xs font-bold text-foreground">{conta.nome}</h4>
                    <span className="text-[10px] uppercase font-bold text-muted-foreground px-1.5 py-0.5 bg-secondary rounded-md">
                      {conta.tipo}
                    </span>
                  </div>
                </div>

                <div className="text-right">
                  <span className={`text-sm font-black font-mono ${conta.saldo >= 0 ? 'text-emerald-500' : 'text-rose-500'}`}>
                    R$ {(conta.saldo || 0).toFixed(2)}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* MODAL DE BAIXA RÁPIDA */}
      {formaBaixaModal && (
        <div className="fixed inset-0 z-50 bg-background/80 backdrop-blur-sm flex items-end sm:items-center justify-center p-4">
          <div className="w-full max-w-sm bg-card border-2 border-primary/40 rounded-3xl p-5 space-y-4 shadow-2xl animate-in slide-in-from-bottom duration-200">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-black uppercase text-foreground">
                Confirmar Baixa Imediata
              </h3>
              <button
                onClick={() => setFormaBaixaModal(null)}
                className="text-xs font-bold text-muted-foreground hover:text-foreground"
              >
                Cancelar
              </button>
            </div>

            <div className="p-3 bg-secondary/50 rounded-2xl text-center space-y-1">
              <p className="text-xs text-muted-foreground font-medium">{formaBaixaModal.desc}</p>
              <div className="text-2xl font-black font-mono text-primary">
                R$ {formaBaixaModal.valor.toFixed(2)}
              </div>
            </div>

            <div>
              <label className="text-[10px] font-bold text-muted-foreground uppercase block mb-1">
                Conta Bancária / Caixa de Origem
              </label>
              <select
                value={selectedContaId}
                onChange={e => setSelectedContaId(e.target.value)}
                className="w-full p-2.5 bg-secondary border border-border rounded-xl text-xs font-bold text-foreground focus:outline-none"
              >
                {contas.map(c => (
                  <option key={c.id} value={c.id}>
                    {c.nome} (Saldo: R$ {(c.saldo || 0).toFixed(2)})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="text-[10px] font-bold text-muted-foreground uppercase block mb-1">
                Forma de Pagamento
              </label>
              <div className="grid grid-cols-3 gap-1.5">
                {[
                  { id: 'pix', label: '⚡ PIX' },
                  { id: 'dinheiro', label: '💵 Dinheiro' },
                  { id: 'cartao_credito', label: '💳 Crédito' },
                  { id: 'cartao_debito', label: '💳 Débito' },
                  { id: 'boleto', label: '📄 Boleto' },
                  { id: 'transferencia', label: '🏦 TED/DOC' }
                ].map(fp => (
                  <button
                    key={fp.id}
                    type="button"
                    onClick={() => setSelectedFormaPagto(fp.id)}
                    className={`py-2 text-[11px] font-bold rounded-xl border transition-all ${
                      selectedFormaPagto === fp.id
                        ? 'bg-primary text-white border-primary shadow-sm font-black'
                        : 'bg-secondary text-muted-foreground border-border'
                    }`}
                  >
                    {fp.label}
                  </button>
                ))}
              </div>
            </div>

            <button
              type="button"
              onClick={handleConfirmarBaixa}
              className="w-full py-3 bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black text-xs rounded-xl shadow-lg active:scale-98 flex items-center justify-center gap-1.5"
            >
              <CheckCircle2 className="w-4 h-4" />
              <span>Concluir e Atualizar Saldo</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
