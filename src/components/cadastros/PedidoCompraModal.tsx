"use client";

import { useState, useMemo } from 'react';
import { useApp } from '@/contexts/AppContext';
import { X, Save, Plus, Trash2, Truck, Package, Search, Sparkles, Send } from 'lucide-react';
import { toast } from 'sonner';
import type { PedidoCompra, ItemPedidoCompra, Fornecedor, Produto } from '@/types/mecanicaflow';
import { SearchableCombobox, type ComboboxOption } from '@/components/ui/SearchableCombobox';

interface Props {
  pedido?: PedidoCompra;
  onClose: () => void;
}

export function PedidoCompraModal({ pedido, onClose }: Props) {
  const { data, setData } = useApp();
  const [fornecedorId, setFornecedorId] = useState(pedido?.fornecedorId || '');
  const [buscaProduto, setBuscaProduto] = useState('');
  const [itens, setItens] = useState<ItemPedidoCompra[]>(pedido?.itens || []);
  const [observacoes, setObservacoes] = useState(pedido?.observacoes || '');

  const produtosFiltrados = useMemo(() => {
    if (!buscaProduto.trim()) return [];
    return data.produtos.filter(p => 
      p.nome.toLowerCase().includes(buscaProduto.toLowerCase()) || 
      p.sku?.toLowerCase().includes(buscaProduto.toLowerCase())
    ).slice(0, 5);
  }, [data.produtos, buscaProduto]);

  const totalPedido = useMemo(() => 
    itens.reduce((s, i) => s + (i.quantidadePedida * i.valorCusto), 0), 
  [itens]);

  const puxarSugestoes = () => {
    const abaixoDoMinimo = data.produtos.filter(p => p.ativo && p.estoque <= p.estoqueMinimo);
    if (abaixoDoMinimo.length === 0) {
      toast.info("Nenhum produto abaixo do estoque mínimo.");
      return;
    }

    const novosItens: ItemPedidoCompra[] = abaixoDoMinimo.map(p => ({
      id: crypto.randomUUID(),
      produtoId: p.id,
      descricao: p.nome,
      sku: p.sku,
      quantidadePedida: (p.estoqueMaximo || p.estoqueMinimo * 2) - p.estoque,
      quantidadeRecebida: 0,
      valorCusto: p.precoCusto
    }));

    setItens(prev => {
      const filtrados = novosItens.filter(n => !prev.some(p => p.produtoId === n.produtoId));
      return [...prev, ...filtrados];
    });
    toast.success(`${novosItens.length} sugestões adicionadas!`);
  };

  const addItemManual = () => {
    if (!buscaProduto.trim()) return;
    const novo: ItemPedidoCompra = {
      id: crypto.randomUUID(),
      descricao: buscaProduto,
      quantidadePedida: 1,
      quantidadeRecebida: 0,
      valorCusto: 0
    };
    setItens([...itens, novo]);
    setBuscaProduto('');
  };

  const addProdutoExistente = (p: Produto) => {
    if (itens.find(i => i.produtoId === p.id)) {
      toast.error("Produto já está na lista.");
      return;
    }
    setItens([...itens, {
      id: crypto.randomUUID(),
      produtoId: p.id,
      descricao: p.nome,
      sku: p.sku,
      quantidadePedida: 1,
      quantidadeRecebida: 0,
      valorCusto: p.precoCusto
    }]);
    setBuscaProduto('');
  };

  const updateItem = (id: string, field: keyof ItemPedidoCompra, value: unknown) => {
    setItens(itens.map(i => i.id === id ? { ...i, [field]: value } : i));
  };

  const salvar = () => {
    if (!fornecedorId) { toast.error("Selecione um fornecedor."); return; }
    if (itens.length === 0) { toast.error("Adicione itens ao pedido."); return; }

    const isEditing = !!pedido;
    const numero = isEditing ? pedido!.numero : (data.contadorPedidoCompra || 0) + 1;
    
    const novoPedido: PedidoCompra = {
      id: isEditing ? pedido!.id : crypto.randomUUID(),
      numero,
      fornecedorId,
      status: isEditing ? pedido!.status : 'enviado',
      itens,
      dataPedido: isEditing ? pedido!.dataPedido : new Date().toISOString(),
      valorTotal: totalPedido,
      observacoes
    };

    setData(prev => ({
      ...prev,
      contadorPedidoCompra: isEditing ? prev.contadorPedidoCompra : numero,
      pedidosCompra: isEditing 
        ? prev.pedidosCompra.map(p => p.id === novoPedido.id ? novoPedido : p)
        : [...(prev.pedidosCompra || []), novoPedido]
    }));

    toast.success(isEditing ? "Pedido atualizado!" : `Pedido #${numero} enviado ao fornecedor!`);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-background/80 backdrop-blur-sm" onClick={onClose} />
      <div className="relative bg-card border border-border rounded-2xl shadow-2xl w-full max-w-4xl max-h-[90vh] flex flex-col overflow-hidden">
        <div className="flex items-center justify-between p-5 border-b border-border bg-secondary/10">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-primary/10 flex items-center justify-center">
              <Truck className="w-5 h-5 text-primary" />
            </div>
            <div>
              <h2 className="text-lg font-black text-foreground">{pedido ? `Pedido #${pedido.numero}` : 'Novo Pedido de Compra'}</h2>
              <p className="text-[10px] text-muted-foreground uppercase font-bold tracking-widest">Planejamento e Envio ao Fornecedor</p>
            </div>
          </div>
          <button onClick={onClose} className="p-2 rounded-lg hover:bg-secondary text-muted-foreground transition-colors"><X className="w-5 h-5" /></button>
        </div>

        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          <div className="flex flex-col sm:flex-row gap-4 items-end">
            <div className="flex-1 space-y-1.5 w-full">
              <label className="text-[10px] font-black text-muted-foreground uppercase">Fornecedor *</label>
              <SearchableCombobox
                options={data.fornecedores.map(f => ({
                  value: f.id,
                  label: f.nome,
                  sublabel: f.cnpj || f.telefone || undefined,
                  badge: 'Fornecedor'
                }))}
                value={fornecedorId}
                onChange={setFornecedorId}
                placeholder="Digite para buscar fornecedor..."
                allowCustom={true}
                customBadgeText="Novo Fornecedor"
              />
            </div>
            <button 
              onClick={puxarSugestoes}
              className="touch-button flex items-center gap-2 px-4 py-2.5 bg-primary/10 text-primary rounded-xl font-bold text-xs hover:bg-primary/20 shrink-0"
            >
              <Sparkles className="w-4 h-4" /> Sugestões de Reposição
            </button>
          </div>

          <div className="space-y-3">
            <label className="text-[10px] font-black text-muted-foreground uppercase flex items-center gap-1"><Package className="w-3 h-3" /> Itens do Pedido</label>
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
              <input 
                type="text" 
                placeholder="Buscar produto ou digitar novo item..." 
                value={buscaProduto}
                onChange={e => setBuscaProduto(e.target.value)}
                onKeyDown={e => e.key === 'Enter' && addItemManual()}
                className="w-full pl-10 pr-4 py-2.5 bg-secondary border border-border rounded-xl text-sm focus:ring-2 focus:ring-primary/50 outline-none"
              />
              {produtosFiltrados.length > 0 && (
                <div className="absolute z-10 top-full mt-1 w-full bg-card border border-border rounded-xl shadow-xl overflow-hidden">
                  {produtosFiltrados.map(p => (
                    <button key={p.id} onClick={() => addProdutoExistente(p)} className="w-full text-left px-4 py-2.5 text-sm hover:bg-primary/10 transition-colors flex items-center justify-between">
                      <span>{p.nome}</span>
                      <span className="text-[10px] font-mono text-muted-foreground">Estoque: {p.estoque}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>

            <div className="border border-border rounded-xl overflow-hidden">
              <table className="w-full text-sm">
                <thead className="bg-secondary/50 text-muted-foreground">
                  <tr>
                    <th className="text-left p-3 font-bold">Descrição / SKU</th>
                    <th className="text-center p-3 font-bold w-24">Qtd Pedida</th>
                    <th className="text-right p-3 font-bold w-32">Custo Est.</th>
                    <th className="text-right p-3 font-bold w-32">Subtotal</th>
                    <th className="p-3 w-10"></th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {itens.map((item, idx) => (
                    <tr key={item.id}>
                      <td className="p-3">
                        <p className="font-medium text-foreground">{item.descricao}</p>
                        <p className="text-[10px] font-mono text-muted-foreground">{item.sku || 'Novo Produto'}</p>
                      </td>
                      <td className="p-3">
                        <input type="number" min="1" value={item.quantidadePedida} onChange={e => updateItem(item.id, 'quantidadePedida', Number(e.target.value))} className="w-full bg-secondary border border-border rounded-lg px-2 py-1 text-center font-mono" />
                      </td>
                      <td className="p-3">
                        <div className="relative">
                          <span className="absolute left-2 top-1/2 -translate-y-1/2 text-[10px] text-muted-foreground">R$</span>
                          <input type="number" step="0.01" value={item.valorCusto} onChange={e => updateItem(item.id, 'valorCusto', Number(e.target.value))} className="w-full bg-secondary border border-border rounded-lg pl-7 pr-2 py-1 text-right font-mono" />
                        </div>
                      </td>
                      <td className="p-3 text-right font-mono font-bold">R$ {(item.quantidadePedida * item.valorCusto).toFixed(2)}</td>
                      <td className="p-3">
                        <button onClick={() => setItens(itens.filter(i => i.id !== item.id))} className="p-1.5 text-muted-foreground hover:text-destructive transition-colors"><Trash2 className="w-4 h-4" /></button>
                      </td>
                    </tr>
                  ))}
                  {itens.length === 0 && (
                    <tr><td colSpan={5} className="p-8 text-center text-muted-foreground italic">Nenhum item no pedido. Use as sugestões ou busque produtos.</td></tr>
                  )}
                </tbody>
                {itens.length > 0 && (
                  <tfoot className="bg-secondary/30">
                    <tr>
                      <td colSpan={3} className="p-3 text-right font-black uppercase text-[10px]">Total Estimado</td>
                      <td className="p-3 text-right font-black font-mono text-primary text-lg">R$ {totalPedido.toFixed(2)}</td>
                      <td></td>
                    </tr>
                  </tfoot>
                )}
              </table>
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="text-[10px] font-black text-muted-foreground uppercase">Observações para o Fornecedor</label>
            <textarea value={observacoes} onChange={e => setObservacoes(e.target.value)} rows={2} className="w-full px-4 py-2.5 bg-secondary border border-border rounded-xl text-sm resize-none" placeholder="Ex: Entregar no período da manhã, faturar para 30 dias..." />
          </div>
        </div>

        <div className="p-5 border-t border-border bg-secondary/10 flex gap-3">
          <button type="button" onClick={onClose} className="flex-1 px-4 py-3 bg-secondary text-secondary-foreground rounded-xl font-bold text-sm">Cancelar</button>
          <button onClick={salvar} className="flex-1 flex items-center justify-center gap-2 px-4 py-3 bg-primary text-primary-foreground rounded-xl font-black text-sm hover:opacity-90 shadow-lg shadow-primary/20">
            <Send className="w-5 h-5" /> {pedido ? 'Atualizar Pedido' : 'Enviar Pedido'}
          </button>
        </div>
      </div>
    </div>
  );
}