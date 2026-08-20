"use client";

import { useState, useMemo } from 'react';
import { useApp } from '@/contexts/AppContext';
import { X, Save, Plus, Trash2, Truck, Package, Search, DollarSign, Calendar } from 'lucide-react';
import { toast } from 'sonner';
import type { Compra, Fornecedor, Produto, FormaPagamento } from '@/types/mecanicaflow';
import { SearchableCombobox, type ComboboxOption } from '@/components/ui/SearchableCombobox';
import { addMonthsToDate } from '@/utils/financialDates';

interface Props {
  onClose: () => void;
}

export function NewCompraModal({ onClose }: Props) {
  const { data, setData } = useApp();
  const [fornecedorId, setFornecedorId] = useState('');
  const [buscaProduto, setBuscaProduto] = useState('');
  const [itens, setItens] = useState<{ produtoId: string; qtd: number; custo: number }[]>([]);
  const [formaPagamento, setFormaPagamento] = useState<FormaPagamento>('boleto');
  const [dataCompra, setDataCompra] = useState(new Date().toISOString().split('T')[0]);
  const [pago, setPago] = useState(false);
  const [parcelas, setParcelas] = useState(1);

  const produtosFiltrados = useMemo(() => {
    if (!buscaProduto.trim()) return [];
    return data.produtos.filter(p => 
      p.nome.toLowerCase().includes(buscaProduto.toLowerCase()) || 
      p.sku?.toLowerCase().includes(buscaProduto.toLowerCase())
    ).slice(0, 5);
  }, [data.produtos, buscaProduto]);

  const totalCompra = useMemo(() => 
    itens.reduce((s, i) => s + (i.qtd * i.custo), 0), 
  [itens]);

  const addItem = (p: Produto) => {
    if (itens.find(i => i.produtoId === p.id)) {
      toast.error("Produto já está na lista.");
      return;
    }
    setItens([...itens, { produtoId: p.id, qtd: 1, custo: p.precoCusto }]);
    setBuscaProduto('');
  };

  const updateItem = (index: number, field: 'qtd' | 'custo', value: number) => {
    const newItens = [...itens];
    newItens[index] = { ...newItens[index], [field]: value };
    setItens(newItens);
  };

  const removeItem = (index: number) => {
    setItens(itens.filter((_, i) => i !== index));
  };

  const salvar = () => {
    if (!fornecedorId) { toast.error("Selecione um fornecedor."); return; }
    if (itens.length === 0) { toast.error("Adicione pelo menos um item."); return; }

    const novaCompra: Compra = {
      id: crypto.randomUUID(),
      fornecedorId,
      itens,
      valorTotal: totalCompra,
      dataCompra,
      formaPagamento,
      pago
    };

    setData(prev => {
      // 1. Atualiza o estoque e o preço de custo dos produtos
      const novosProdutos = prev.produtos.map(p => {
        const itemCompra = itens.find(i => i.produtoId === p.id);
        if (itemCompra) {
          return { 
            ...p, 
            estoque: p.estoque + itemCompra.qtd,
            precoCusto: itemCompra.custo // Atualiza para o último custo pago
          };
        }
        return p;
      });

      // 2. Se estiver pago, gera movimentação de saída. Se não, gera despesa (conta a pagar)
      const novasMovimentacoes = [...prev.movimentacoesCaixa];
      const novasDespesas = [...prev.despesas];

      if (pago) {
        novasMovimentacoes.push({
          id: crypto.randomUUID(),
          tipo: 'saida',
          status: 'realizado',
          descricao: `Compra: ${prev.fornecedores.find(f => f.id === fornecedorId)?.nome || 'Fornecedor'}`,
          valor: totalCompra,
          data: dataCompra,
          formaPagamento,
          categoria: 'Fornecedores',
          referencia: novaCompra.id
        });
      } else {
        const fornecedorNome = prev.fornecedores.find(f => f.id === fornecedorId)?.nome || 'Fornecedor';
        if (parcelas > 1) {
          const baseAmount = totalCompra;
          const instAmount = Math.floor((baseAmount / parcelas) * 100) / 100;
          const remainder = Number((baseAmount - (instAmount * parcelas)).toFixed(2));

          for (let i = 0; i < parcelas; i++) {
            const value = i === parcelas - 1 ? Number((instAmount + remainder).toFixed(2)) : instAmount;
            const instDateStr = addMonthsToDate(dataCompra, i);

            novasDespesas.push({
              id: crypto.randomUUID(),
              descricao: `Compra: ${fornecedorNome} (${i + 1}/${parcelas})`,
              valor: value,
              categoria: '2.1',
              fornecedorId,
              dataVencimento: instDateStr,
              pago: i === 0 ? pago : false,
              formaPagamento,
              parcelaAtual: i + 1,
              totalParcelas: parcelas
            });
          }
        } else {
          novasDespesas.push({
            id: crypto.randomUUID(),
            descricao: `Compra: ${fornecedorNome}`,
            valor: totalCompra,
            categoria: '2.1',
            fornecedorId,
            dataVencimento: dataCompra,
            pago: false,
            formaPagamento,
          });
        }
      }

      return {
        ...prev,
        compras: [...prev.compras, novaCompra],
        produtos: novosProdutos,
        movimentacoesCaixa: novasMovimentacoes,
        despesas: novasDespesas
      };
    });

    toast.success("Compra registrada e estoque atualizado!");
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-background/80 backdrop-blur-sm" onClick={onClose} />
      <div className="relative bg-card border border-border rounded-2xl shadow-2xl w-full max-w-3xl max-h-[90vh] flex flex-col overflow-hidden">
        <div className="flex items-center justify-between p-5 border-b border-border bg-secondary/10">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-primary/10 flex items-center justify-center">
              <Truck className="w-5 h-5 text-primary" />
            </div>
            <div>
              <h2 className="text-lg font-black text-foreground">Nova Compra de Suprimentos</h2>
              <p className="text-[10px] text-muted-foreground uppercase font-bold tracking-widest">Entrada de Mercadoria e Atualização de Estoque</p>
            </div>
          </div>
          <button onClick={onClose} className="p-2 rounded-lg hover:bg-secondary text-muted-foreground transition-colors"><X className="w-5 h-5" /></button>
        </div>

        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-1.5">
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
            <div className="space-y-1.5">
              <label className="text-[10px] font-black text-muted-foreground uppercase">Data da Compra</label>
              <input type="date" value={dataCompra} onChange={e => setDataCompra(e.target.value)} className="w-full px-4 py-2.5 bg-secondary border border-border rounded-xl text-sm" />
            </div>
          </div>

          <div className="space-y-3">
            <label className="text-[10px] font-black text-muted-foreground uppercase flex items-center gap-1"><Package className="w-3 h-3" /> Adicionar Produtos</label>
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
              <input 
                type="text" 
                placeholder="Buscar produto por nome ou SKU..." 
                value={buscaProduto}
                onChange={e => setBuscaProduto(e.target.value)}
                className="w-full pl-10 pr-4 py-2.5 bg-secondary border border-border rounded-xl text-sm focus:ring-2 focus:ring-primary/50 outline-none"
              />
              {produtosFiltrados.length > 0 && (
                <div className="absolute z-10 top-full mt-1 w-full bg-card border border-border rounded-xl shadow-xl overflow-hidden">
                  {produtosFiltrados.map(p => (
                    <button key={p.id} onClick={() => addItem(p)} className="w-full text-left px-4 py-2.5 text-sm hover:bg-primary/10 transition-colors flex items-center justify-between">
                      <span>{p.nome}</span>
                      <span className="text-[10px] font-mono text-muted-foreground">SKU: {p.sku}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>

            <div className="border border-border rounded-xl overflow-hidden">
              <table className="w-full text-sm">
                <thead className="bg-secondary/50 text-muted-foreground">
                  <tr>
                    <th className="text-left p-3 font-bold">Produto</th>
                    <th className="text-center p-3 font-bold w-24">Qtd</th>
                    <th className="text-right p-3 font-bold w-32">Custo Unit.</th>
                    <th className="text-right p-3 font-bold w-32">Subtotal</th>
                    <th className="p-3 w-10"></th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {itens.map((item, idx) => {
                    const p = data.produtos.find(prod => prod.id === item.produtoId);
                    return (
                      <tr key={item.produtoId}>
                        <td className="p-3 font-medium">{p?.nome}</td>
                        <td className="p-3">
                          <input type="number" min="1" value={item.qtd} onChange={e => updateItem(idx, 'qtd', Number(e.target.value))} className="w-full bg-secondary border border-border rounded-lg px-2 py-1 text-center font-mono" />
                        </td>
                        <td className="p-3">
                          <div className="relative">
                            <span className="absolute left-2 top-1/2 -translate-y-1/2 text-[10px] text-muted-foreground">R$</span>
                            <input type="number" step="0.01" value={item.custo} onChange={e => updateItem(idx, 'custo', Number(e.target.value))} className="w-full bg-secondary border border-border rounded-lg pl-7 pr-2 py-1 text-right font-mono" />
                          </div>
                        </td>
                        <td className="p-3 text-right font-mono font-bold">R$ {(item.qtd * item.custo).toFixed(2)}</td>
                        <td className="p-3">
                          <button onClick={() => removeItem(idx)} className="p-1.5 text-muted-foreground hover:text-destructive transition-colors"><Trash2 className="w-4 h-4" /></button>
                        </td>
                      </tr>
                    );
                  })}
                  {itens.length === 0 && (
                    <tr><td colSpan={5} className="p-8 text-center text-muted-foreground italic">Nenhum produto adicionado à compra.</td></tr>
                  )}
                </tbody>
                {itens.length > 0 && (
                  <tfoot className="bg-secondary/30">
                    <tr>
                      <td colSpan={3} className="p-3 text-right font-black uppercase text-[10px]">Total da Compra</td>
                      <td className="p-3 text-right font-black font-mono text-primary text-lg">R$ {totalCompra.toFixed(2)}</td>
                      <td></td>
                    </tr>
                  </tfoot>
                )}
              </table>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 p-4 bg-secondary/30 rounded-2xl border border-border">
            <div className="space-y-3">
              <label className="text-[10px] font-black text-muted-foreground uppercase">Pagamento</label>
              <div className="grid grid-cols-2 gap-2">
                {['boleto', 'crediario', 'pix', 'dinheiro', 'credito'].map(f => (
                  <button key={f} onClick={() => setFormaPagamento(f as FormaPagamento)} className={`px-4 py-2 rounded-xl border-2 text-xs font-bold transition-all uppercase ${formaPagamento === f ? 'border-primary bg-primary/5 text-primary' : 'border-border bg-card text-muted-foreground'}`}>
                    {f === 'crediario' ? 'Crediário' : f}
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
                  <p className="text-sm font-bold text-foreground">Já foi pago?</p>
                  <p className="text-[10px] text-muted-foreground">Se marcado, gera saída imediata no caixa.</p>
                </div>
              </label>
            </div>
          </div>
        </div>

        <div className="p-5 border-t border-border bg-secondary/10 flex gap-3">
          <button type="button" onClick={onClose} className="flex-1 px-4 py-3 bg-secondary text-secondary-foreground rounded-xl font-bold text-sm">Cancelar</button>
          <button onClick={salvar} className="flex-1 flex items-center justify-center gap-2 px-4 py-3 bg-primary text-primary-foreground rounded-xl font-black text-sm hover:opacity-90 shadow-lg shadow-primary/20"><Save className="w-5 h-5" /> Finalizar Compra</button>
        </div>
      </div>
    </div>
  );
}