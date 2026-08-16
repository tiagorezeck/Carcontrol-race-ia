"use client";

import { useState, useMemo } from 'react';
import { useApp } from '@/contexts/AppContext';
import { X, Save, CheckCircle2, AlertTriangle, Plus, Package, DollarSign, CreditCard, Wallet } from 'lucide-react';
import { toast } from 'sonner';
import { ProdutoModal } from './ProdutoModal';
import type { PedidoCompra, ItemPedidoCompra, FormaPagamento, Produto } from '@/types/mecanicaflow';

interface Props {
  pedido: PedidoCompra;
  onClose: () => void;
}

export function ConferenciaEntradaModal({ pedido, onClose }: Props) {
  const { data, setData } = useApp();
  const [itens, setItens] = useState<ItemPedidoCompra[]>(pedido.itens.map(i => ({ ...i, quantidadeRecebida: i.quantidadePedida })));
  const [formaPagamento, setFormaPagamento] = useState<FormaPagamento>('boleto');
  const [pago, setPago] = useState(false);
  const [showNovoProduto, setShowNovoProduto] = useState<{ itemIdx: number; descricao: string } | null>(null);

  const totalRecebido = useMemo(() => 
    itens.reduce((s, i) => s + (i.quantidadeRecebida * i.valorCusto), 0), 
  [itens]);

  const updateItem = (id: string, field: keyof ItemPedidoCompra, value: unknown) => {
    setItens(itens.map(i => i.id === id ? { ...i, [field]: value } : i));
  };

  const handleSaveNovoProduto = (produtoData: Partial<Produto>) => {
    if (!showNovoProduto) return;
    
    const newId = crypto.randomUUID();
    const novoProduto: Produto = { id: newId, ...produtoData };

    setData(prev => ({
      ...prev,
      produtos: [...prev.produtos, novoProduto]
    }));

    // Vincula o item do pedido ao novo produto cadastrado
    setItens(itens.map((item, idx) => 
      idx === showNovoProduto.itemIdx 
        ? { ...item, produtoId: newId, sku: novoProduto.sku, valorCusto: novoProduto.precoCusto } 
        : item
    ));

    toast.success(`Produto "${novoProduto.nome}" cadastrado e vinculado!`);
    setShowNovoProduto(null);
  };

  const finalizarConferencia = () => {
    const itensPendentes = itens.filter(i => !i.produtoId);
    if (itensPendentes.length > 0) {
      toast.error(`Cadastre os produtos novos (${itensPendentes.length}) antes de finalizar.`);
      return;
    }

    const recebidoTotal = itens.every(i => i.quantidadeRecebida >= i.quantidadePedida);
    const status: PedidoCompra['status'] = recebidoTotal ? 'recebido_total' : 'recebido_parcial';

    setData(prev => {
      // 1. Atualiza Estoque
      const novosProdutos = prev.produtos.map(p => {
        const itemRecebido = itens.find(i => i.produtoId === p.id);
        if (itemRecebido && itemRecebido.quantidadeRecebida > 0) {
          return { 
            ...p, 
            estoque: p.estoque + itemRecebido.quantidadeRecebida,
            precoCusto: itemRecebido.valorCusto 
          };
        }
        return p;
      });

      // 2. Financeiro
      const novasMovimentacoes = [...prev.movimentacoesCaixa];
      const novasDespesas = [...prev.despesas];
      const fornecedorNome = prev.fornecedores.find(f => f.id === pedido.fornecedorId)?.nome;

      if (pago) {
        novasMovimentacoes.push({
          id: crypto.randomUUID(),
          tipo: 'saida',
          status: 'realizado',
          descricao: `Entrada Mercadoria: Pedido #${pedido.numero} (${fornecedorNome})`,
          valor: totalRecebido,
          data: new Date().toISOString().split('T')[0],
          formaPagamento,
          categoria: 'Fornecedores',
          referencia: pedido.id
        });
      } else {
        novasDespesas.push({
          id: crypto.randomUUID(),
          descricao: `Conta a Pagar: Pedido #${pedido.numero} (${fornecedorNome})`,
          valor: totalRecebido,
          categoria: '2.1',
          fornecedorId: pedido.fornecedorId,
          dataVencimento: new Date().toISOString().split('T')[0],
          pago: false,
          formaPagamento,
        });
      }

      return {
        ...prev,
        produtos: novosProdutos,
        movimentacoesCaixa: novasMovimentacoes,
        despesas: novasDespesas,
        pedidosCompra: prev.pedidosCompra.map(p => p.id === pedido.id ? { ...p, status, itens } : p)
      };
    });

    toast.success("Conferência finalizada! Estoque e financeiro atualizados.");
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-background/80 backdrop-blur-sm" onClick={onClose} />
      
      {showNovoProduto && (
        <ProdutoModal 
          produto={{ nome: showNovoProduto.descricao } as Produto}
          onSave={handleSaveNovoProduto}
          onClose={() => setShowNovoProduto(null)}
        />
      )}

      <div className="relative bg-card border border-border rounded-2xl shadow-2xl w-full max-w-4xl max-h-[90vh] flex flex-col overflow-hidden">
        <div className="flex items-center justify-between p-5 border-b border-border bg-status-success/5">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-status-success/10 flex items-center justify-center">
              <CheckCircle2 className="w-5 h-5 text-status-success" />
            </div>
            <div>
              <h2 className="text-lg font-black text-foreground">Conferência de Entrada: Pedido #{pedido.numero}</h2>
              <p className="text-[10px] text-muted-foreground uppercase font-bold tracking-widest">Confirme as quantidades e valores que chegaram</p>
            </div>
          </div>
          <button onClick={onClose} className="p-2 rounded-lg hover:bg-secondary text-muted-foreground transition-colors"><X className="w-5 h-5" /></button>
        </div>

        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          <div className="bg-status-warning/5 border border-status-warning/20 p-4 rounded-xl flex gap-3">
            <AlertTriangle className="w-5 h-5 text-status-warning flex-shrink-0" />
            <p className="text-xs text-status-warning leading-relaxed">
              Verifique se a quantidade recebida bate com a nota fiscal. Se houver produtos novos, clique em <strong>"Cadastrar"</strong> para integrá-los ao sistema.
            </p>
          </div>

          <div className="border border-border rounded-xl overflow-hidden">
            <table className="w-full text-sm">
              <thead className="bg-secondary/50 text-muted-foreground">
                <tr>
                  <th className="text-left p-3 font-bold">Item / SKU</th>
                  <th className="text-center p-3 font-bold w-24">Pedida</th>
                  <th className="text-center p-3 font-bold w-32">Recebida</th>
                  <th className="text-right p-3 font-bold w-32">Custo Real</th>
                  <th className="text-right p-3 font-bold w-32">Subtotal</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {itens.map((item, idx) => (
                  <tr key={item.id} className={!item.produtoId ? 'bg-status-warning/5' : ''}>
                    <td className="p-3">
                      <div className="flex items-center gap-2">
                        {!item.produtoId && (
                          <button 
                            onClick={() => setShowNovoProduto({ itemIdx: idx, descricao: item.descricao })}
                            className="px-2 py-1 bg-primary text-white text-[9px] font-black rounded uppercase hover:opacity-90"
                          >
                            Cadastrar
                          </button>
                        )}
                        <div>
                          <p className="font-medium text-foreground">{item.descricao}</p>
                          <p className="text-[10px] font-mono text-muted-foreground">{item.sku || 'S/ SKU'}</p>
                        </div>
                      </div>
                    </td>
                    <td className="p-3 text-center font-mono text-muted-foreground">{item.quantidadePedida}</td>
                    <td className="p-3">
                      <input 
                        type="number" 
                        value={item.quantidadeRecebida} 
                        onChange={e => updateItem(item.id, 'quantidadeRecebida', Number(e.target.value))} 
                        className="w-full bg-secondary border border-border rounded-lg px-2 py-1 text-center font-mono font-bold text-primary" 
                      />
                    </td>
                    <td className="p-3">
                      <div className="relative">
                        <span className="absolute left-2 top-1/2 -translate-y-1/2 text-[10px] text-muted-foreground">R$</span>
                        <input 
                          type="number" 
                          step="0.01" 
                          value={item.valorCusto} 
                          onChange={e => updateItem(item.id, 'valorCusto', Number(e.target.value))} 
                          className="w-full bg-secondary border border-border rounded-lg pl-7 pr-2 py-1 text-right font-mono" 
                        />
                      </div>
                    </td>
                    <td className="p-3 text-right font-mono font-bold">R$ {(item.quantidadeRecebida * item.valorCusto).toFixed(2)}</td>
                  </tr>
                ))}
              </tbody>
              <tfoot className="bg-secondary/30">
                <tr>
                  <td colSpan={4} className="p-3 text-right font-black uppercase text-[10px]">Total da Nota / Recebido</td>
                  <td className="p-3 text-right font-black font-mono text-status-success text-lg">R$ {totalRecebido.toFixed(2)}</td>
                </tr>
              </tfoot>
            </table>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 p-4 bg-secondary/30 rounded-2xl border border-border">
            <div className="space-y-3">
              <label className="text-[10px] font-black text-muted-foreground uppercase">Pagamento da Compra</label>
              <div className="grid grid-cols-2 gap-2">
                {['boleto', 'pix', 'dinheiro', 'credito'].map(f => (
                  <button key={f} onClick={() => setFormaPagamento(f as 'boleto' | 'pix' | 'dinheiro' | 'credito')} className={`px-4 py-2 rounded-xl border-2 text-xs font-bold transition-all uppercase ${formaPagamento === f ? 'border-primary bg-primary/5 text-primary' : 'border-border bg-card text-muted-foreground'}`}>
                    {f}
                  </button>
                ))}
              </div>
            </div>
            <div className="flex flex-col justify-center space-y-3">
              <label className="flex items-center gap-3 cursor-pointer group">
                <div className={`w-6 h-6 rounded-lg border-2 flex items-center justify-center transition-all ${pago ? 'bg-status-success border-status-success' : 'border-border group-hover:border-primary/50'}`}>
                  {pago && <Save className="w-4 h-4 text-white" />}
                </div>
                <input type="checkbox" className="hidden" checked={pago} onChange={e => setPago(e.target.checked)} />
                <div>
                  <p className="text-sm font-bold text-foreground">Pagamento já realizado?</p>
                  <p className="text-[10px] text-muted-foreground">Se marcado, gera saída imediata no fluxo de caixa.</p>
                </div>
              </label>
            </div>
          </div>
        </div>

        <div className="p-5 border-t border-border bg-secondary/10 flex gap-3">
          <button type="button" onClick={onClose} className="flex-1 px-4 py-3 bg-secondary text-secondary-foreground rounded-xl font-bold text-sm">Cancelar</button>
          <button onClick={finalizarConferencia} className="flex-1 flex items-center justify-center gap-2 px-4 py-3 bg-status-success text-white rounded-xl font-black text-sm hover:opacity-90 shadow-lg shadow-status-success/20">
            <Save className="w-5 h-5" /> Finalizar Conferência
          </button>
        </div>
      </div>
    </div>
  );
}