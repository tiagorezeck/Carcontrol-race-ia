import { useMemo } from 'react';
import { 
  ShoppingCart, ScanBarcode, Loader2, X, User, UserPlus, 
  Phone, MapPin, Minus, Plus, Trash2, Banknote, QrCode, 
  CreditCard, Percent 
} from 'lucide-react';
import type { FormaPagamento, Cliente } from '@/types/mecanicaflow';
import type { Dispatch, SetStateAction } from 'react';
import { SearchableCombobox, type ComboboxOption } from '@/components/ui/SearchableCombobox';

export interface ItemCarrinho {
  id: string;
  nome: string;
  qtd: number;
  preco: number;
  tipo: string;
}

interface PDVCartPanelProps {
  carrinho: ItemCarrinho[];
  setCarrinho: Dispatch<SetStateAction<ItemCarrinho[]>>;
  updateQtdCarrinho: (id: string, delta: number) => void;
  selectedClienteId: string;
  setSelectedClienteId: (id: string) => void;
  clientes: Cliente[];
  showQuickClient: boolean;
  setShowQuickClient: (show: boolean) => void;
  quickClient: { nome: string; telefone: string; endereco: string };
  setQuickClient: Dispatch<SetStateAction<{ nome: string; telefone: string; endereco: string }>>;
  handleSaveQuickClient: () => void;
  formaPagamento: FormaPagamento;
  setFormaPagamento: (forma: FormaPagamento) => void;
  parcelas: number;
  setParcelas: (p: number) => void;
  taxaCartao: number;
  setTaxaCartao: (t: number) => void;
  valorRecebido: number;
  setValorRecebido: (v: number) => void;
  troco: number;
  tipoDesconto: 'valor' | 'porcentagem';
  setTipoDesconto: (t: 'valor' | 'porcentagem') => void;
  desconto: number;
  setDesconto: (d: number) => void;
  subtotal: number;
  totalBase: number;
  totalFinal: number;
  finalizarVenda: () => void;
  setShowScanner: (show: boolean) => void;
  isSearching: boolean;
}

export function PDVCartPanel({
  carrinho,
  setCarrinho,
  updateQtdCarrinho,
  selectedClienteId,
  setSelectedClienteId,
  clientes,
  showQuickClient,
  setShowQuickClient,
  quickClient,
  setQuickClient,
  handleSaveQuickClient,
  formaPagamento,
  setFormaPagamento,
  parcelas,
  setParcelas,
  taxaCartao,
  setTaxaCartao,
  valorRecebido,
  setValorRecebido,
  troco,
  tipoDesconto,
  setTipoDesconto,
  desconto,
  setDesconto,
  subtotal,
  totalBase,
  totalFinal,
  finalizarVenda,
  setShowScanner,
  isSearching,
}: PDVCartPanelProps) {
  const clienteOptions = useMemo<ComboboxOption[]>(() => {
    const list: ComboboxOption[] = [
      { value: '', label: 'Consumidor Final', badge: 'Padrão' },
      ...clientes.map(c => ({
        value: c.id,
        label: c.nome,
        sublabel: c.telefone || c.cpfCnpj || undefined,
        badge: `${c.pontosFidelidade || 0} pts`
      }))
    ];
    return list;
  }, [clientes]);

  return (
    <div className="lg:col-span-3 h-full overflow-hidden">
      <div className="bg-card border border-border rounded-2xl shadow-xl overflow-hidden flex flex-col h-full">
        <div className="p-2.5 border-b border-border flex items-center justify-between bg-secondary/10 shrink-0">
          <div className="flex items-center gap-2">
            <ShoppingCart className="w-3.5 h-3.5 text-primary" />
            <h2 className="text-xs font-black text-foreground">Carrinho</h2>
          </div>
          <div className="flex items-center gap-1">
            <button 
              onClick={() => setShowScanner(true)} 
              className="p-1.5 bg-primary/10 text-primary rounded-md hover:bg-primary/20 transition-colors"
              title="Escanear Produto"
            >
              {isSearching ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <ScanBarcode className="w-3.5 h-3.5" />}
            </button>
            <button onClick={() => setCarrinho([])} className="p-1 hover:bg-secondary rounded-md text-muted-foreground">
              <X className="w-3 h-3" />
            </button>
          </div>
        </div>

        <div className="p-2 border-b border-border space-y-2 shrink-0">
          <div className="flex gap-1 items-center">
            <div className="flex-1">
              <SearchableCombobox
                options={clienteOptions}
                value={selectedClienteId}
                onChange={setSelectedClienteId}
                placeholder="Buscar cliente..."
                allowCustom={true}
                customBadgeText="Novo / Lead"
              />
            </div>
            <button 
              onClick={() => setShowQuickClient(!showQuickClient)}
              className={`p-2 rounded-xl border transition-all shrink-0 ${
                showQuickClient ? 'bg-primary text-white border-primary' : 'bg-secondary/50 text-muted-foreground border-border hover:bg-secondary'
              }`}
              title="Cadastro Rápido"
            >
              <UserPlus className="w-3.5 h-3.5" />
            </button>
          </div>

          {showQuickClient && (
            <div className="bg-secondary/30 border border-border rounded-xl p-2 space-y-2 animate-in slide-in-from-top-2 duration-200">
              <div className="grid grid-cols-1 gap-2">
                <div className="relative">
                  <User className="absolute left-2 top-1/2 -translate-y-1/2 w-3 h-3 text-muted-foreground" />
                  <input 
                    type="text" 
                    placeholder="Nome do Cliente" 
                    value={quickClient.nome}
                    onChange={e => setQuickClient({...quickClient, nome: e.target.value})}
                    className="w-full pl-7 pr-2 py-1.5 bg-card border border-border rounded-lg text-[10px] focus:ring-1 focus:ring-primary/50 outline-none"
                  />
                </div>
                <div className="relative">
                  <Phone className="absolute left-2 top-1/2 -translate-y-1/2 w-3 h-3 text-muted-foreground" />
                  <input 
                    type="text" 
                    placeholder="Contato / WhatsApp" 
                    value={quickClient.telefone}
                    onChange={e => setQuickClient({...quickClient, telefone: e.target.value})}
                    className="w-full pl-7 pr-2 py-1.5 bg-card border border-border rounded-lg text-[10px] focus:ring-1 focus:ring-primary/50 outline-none"
                  />
                </div>
                <div className="relative">
                  <MapPin className="absolute left-2 top-1/2 -translate-y-1/2 w-3 h-3 text-muted-foreground" />
                  <input 
                    type="text" 
                    placeholder="Endereço (Opcional)" 
                    value={quickClient.endereco}
                    onChange={e => setQuickClient({...quickClient, endereco: e.target.value})}
                    className="w-full pl-7 pr-2 py-1.5 bg-card border border-border rounded-lg text-[10px] focus:ring-1 focus:ring-primary/50 outline-none"
                  />
                </div>
              </div>
              <button 
                onClick={handleSaveQuickClient}
                className="w-full py-1.5 bg-primary text-white rounded-lg font-black text-[9px] uppercase tracking-widest hover:opacity-90"
              >
                SALVAR E SELECIONAR
              </button>
            </div>
          )}
        </div>

        <div className="flex-1 overflow-y-auto p-2 space-y-1 bg-card scrollbar-thin">
          {carrinho.map(item => (
            <div key={item.id} className="flex items-center gap-2 text-[10px] border-b border-dashed border-border/50 pb-1 group animate-in fade-in slide-in-from-right-1">
              <div className="flex items-center bg-secondary/50 rounded border border-border p-0.5">
                <button onClick={() => updateQtdCarrinho(item.id, -1)} className="p-0.5 hover:bg-card rounded text-muted-foreground">
                  <Minus className="w-2 h-2" />
                </button>
                <span className="w-4 text-center font-mono font-bold text-foreground">{item.qtd}</span>
                <button onClick={() => updateQtdCarrinho(item.id, 1)} className="p-0.5 hover:bg-card rounded text-muted-foreground">
                  <Plus className="w-2 h-2" />
                </button>
              </div>
              <span className="flex-1 truncate font-medium text-foreground">{item.nome}</span>
              <span className="font-mono font-bold text-foreground whitespace-nowrap">R$ {(item.qtd * item.preco).toFixed(2)}</span>
              <button 
                onClick={() => setCarrinho(prev => prev.filter(i => i.id !== item.id))} 
                className="p-1 text-status-danger hover:bg-status-danger/10 rounded opacity-0 group-hover:opacity-100 transition-all"
              >
                <Trash2 className="w-2.5 h-2.5" />
              </button>
            </div>
          ))}
          {carrinho.length === 0 && (
            <div className="flex flex-col items-center justify-center h-full text-muted-foreground italic text-[9px]">
              Carrinho vazio
            </div>
          )}
        </div>

        <div className="p-2.5 space-y-2 border-t border-border bg-secondary/10 shrink-0">
          <div className="grid grid-cols-4 gap-1">
            {[
              { key: 'dinheiro', icon: Banknote, label: 'Dinheiro' },
              { key: 'pix', icon: QrCode, label: 'PIX' },
              { key: 'debito', icon: CreditCard, label: 'Débito' },
              { key: 'credito', icon: CreditCard, label: 'Crédito' },
            ].map(f => (
              <button 
                key={f.key} 
                onClick={() => setFormaPagamento(f.key as FormaPagamento)}
                className={`flex flex-col items-center gap-1 p-1 rounded-lg border transition-all ${
                  formaPagamento === f.key 
                    ? 'border-primary bg-card text-primary shadow-sm' 
                    : 'border-transparent bg-secondary/50 text-muted-foreground hover:bg-secondary'
                }`}
              >
                <f.icon className="w-3 h-3" />
                <span className="text-[7px] font-black uppercase tracking-tighter">{f.label}</span>
              </button>
            ))}
          </div>

          {formaPagamento === 'credito' && (
            <div className="bg-primary/5 border border-primary/20 rounded-xl p-2 space-y-1 animate-in slide-in-from-top-2 duration-200">
              <div className="flex items-center justify-between gap-2">
                <div className="flex-1">
                  <label className="text-[7px] font-black text-muted-foreground uppercase mb-0.5 block">Parcelas</label>
                  <select 
                    value={parcelas} 
                    onChange={e => setParcelas(Number(e.target.value))}
                    className="w-full px-1.5 py-0.5 bg-card border border-border rounded-md text-[9px] font-bold focus:ring-1 focus:ring-primary/50 outline-none"
                  >
                    {[1,2,3,4,5,6,7,8,9,10,11,12].map(n => (
                      <option key={n} value={n}>{n}x {n > 1 ? `de R$ ${(totalFinal / n).toFixed(2)}` : ''}</option>
                    ))}
                  </select>
                </div>
                <div className="w-16">
                  <label className="text-[7px] font-black text-muted-foreground uppercase mb-0.5 block">Taxa (%)</label>
                  <div className="flex items-center bg-card border border-border rounded-md px-1.5 py-0.5 focus-within:ring-1 focus-within:ring-primary/50">
                    <input 
                      type="number" 
                      value={taxaCartao || ''} 
                      onChange={e => setTaxaCartao(Number(e.target.value))}
                      placeholder="0.00"
                      className="w-full bg-transparent text-[9px] font-mono outline-none"
                    />
                    <Percent className="w-2 h-2 text-muted-foreground ml-0.5" />
                  </div>
                </div>
              </div>
            </div>
          )}

          {formaPagamento === 'dinheiro' && (
            <div className="bg-primary/5 border border-primary/20 rounded-xl p-2 space-y-1 animate-in slide-in-from-top-2 duration-200">
              <div className="flex items-center justify-between gap-2">
                <div className="flex-1">
                  <label className="text-[7px] font-black text-muted-foreground uppercase mb-0.5 block">Valor Recebido</label>
                  <div className="flex items-center bg-card border border-border rounded-md px-1.5 py-0.5 focus-within:ring-1 focus-within:ring-primary/50">
                    <span className="text-[9px] font-bold text-muted-foreground mr-1">R$</span>
                    <input 
                      type="number" 
                      value={valorRecebido || ''} 
                      onChange={e => setValorRecebido(Number(e.target.value))}
                      placeholder="0.00"
                      className="w-full bg-transparent text-[9px] font-mono outline-none"
                    />
                  </div>
                </div>
                <div className="flex-1 text-right">
                  <label className="text-[7px] font-black text-muted-foreground uppercase mb-0.5 block">Troco</label>
                  <p className={`text-[11px] font-black font-mono ${troco > 0 ? 'text-status-success' : 'text-muted-foreground'}`}>
                    R$ {troco.toFixed(2)}
                  </p>
                </div>
              </div>
            </div>
          )}

          <div className="bg-secondary/40 border border-border rounded-xl p-2 space-y-1.5">
            <div className="flex items-center gap-2">
              <div className="flex bg-card p-0.5 rounded-full border border-border shadow-inner">
                <button 
                  onClick={() => setTipoDesconto('valor')} 
                  className={`px-2 py-0.5 rounded-full text-[7px] font-black transition-all ${
                    tipoDesconto === 'valor' ? 'bg-primary text-white shadow-sm' : 'text-muted-foreground hover:text-foreground'
                  }`}
                >
                  R$
                </button>
                <button 
                  onClick={() => setTipoDesconto('porcentagem')} 
                  className={`px-2 py-0.5 rounded-full text-[7px] font-black transition-all ${
                    tipoDesconto === 'porcentagem' ? 'bg-primary text-white shadow-sm' : 'text-muted-foreground hover:text-foreground'
                  }`}
                >
                  %
                </button>
              </div>
              <input 
                type="number" 
                placeholder="Desc." 
                value={desconto || ''} 
                onChange={e => setDesconto(Number(e.target.value))}
                className="flex-1 px-1.5 py-0.5 bg-card border border-border rounded-md text-[9px] font-mono focus:ring-1 focus:ring-primary/50 outline-none"
              />
              <div className="text-right min-w-[50px]">
                <p className="text-[7px] font-black text-muted-foreground uppercase">SUBTOTAL</p>
                <p className="text-[9px] font-black font-mono text-foreground">R$ {subtotal.toFixed(2)}</p>
              </div>
            </div>

            <div className="flex justify-between items-end pt-1 border-t border-border/50">
              <div className="flex flex-col">
                <span className="text-[9px] font-black text-foreground uppercase tracking-widest">TOTAL</span>
                {taxaCartao > 0 && formaPagamento === 'credito' && (
                  <span className="text-[7px] text-status-danger font-bold">+ R$ {(totalFinal - totalBase).toFixed(2)} taxa</span>
                )}
              </div>
              <span className="text-base font-black font-mono text-primary">R$ {totalFinal.toFixed(2)}</span>
            </div>
          </div>

          <button 
            disabled={carrinho.length === 0} 
            onClick={finalizarVenda} 
            className="w-full py-2 bg-[#a8d5ba] text-white rounded-xl font-black text-[10px] uppercase tracking-widest shadow-lg shadow-black/5 hover:opacity-90 disabled:opacity-40 transition-all"
          >
            CONCLUIR VENDA
          </button>
        </div>
      </div>
    </div>
  );
}
