import { LayoutGrid, List, Search, Package, Plus, Minus } from 'lucide-react';
import type { Produto } from '@/types/mecanicaflow';

interface PDVProductsCatalogProps {
  produtosFiltrados: Produto[];
  buscaProduto: string;
  setBuscaProduto: (value: string) => void;
  viewMode: 'grid' | 'list';
  setViewMode: (mode: 'grid' | 'list') => void;
  quantidadesCards: Record<string, number>;
  updateQtdCard: (id: string, delta: number) => void;
  adicionarAoCarrinho: (p: { id: string; nome: string; precoVenda?: number; valorUnitario?: number; tipo?: string }, qtdManual?: number) => void;
}

export function PDVProductsCatalog({
  produtosFiltrados,
  buscaProduto,
  setBuscaProduto,
  viewMode,
  setViewMode,
  quantidadesCards,
  updateQtdCard,
  adicionarAoCarrinho,
}: PDVProductsCatalogProps) {
  return (
    <div className="lg:col-span-9 flex flex-col gap-3 h-full overflow-hidden">
      <div className="flex gap-2 shrink-0">
        <div className="relative flex-1">
          <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-muted-foreground" />
          <input 
            type="text" 
            placeholder="Buscar produto..." 
            value={buscaProduto} 
            onChange={e => setBuscaProduto(e.target.value)} 
            className="w-full pl-8 pr-4 py-2 bg-secondary/50 text-foreground rounded-lg border border-border text-xs focus:outline-none focus:ring-1 focus:ring-primary/50 transition-all" 
          />
        </div>
        <div className="flex bg-secondary/50 p-0.5 rounded-lg border border-border">
          <button 
            onClick={() => setViewMode('grid')} 
            className={`p-1 rounded-md ${viewMode === 'grid' ? 'bg-card text-primary shadow-sm' : 'text-muted-foreground'}`}
          >
            <LayoutGrid className="w-3.5 h-3.5" />
          </button>
          <button 
            onClick={() => setViewMode('list')} 
            className={`p-1 rounded-md ${viewMode === 'list' ? 'bg-card text-primary shadow-sm' : 'text-muted-foreground'}`}
          >
            <List className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto scrollbar-thin pb-4">
        {viewMode === 'grid' ? (
          <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-4 gap-2">
            {produtosFiltrados.map(p => {
              const qtd = quantidadesCards[p.id] || 1;
              return (
                <div key={p.id} className="bg-card border border-border rounded-xl p-2 flex flex-col shadow-sm hover:shadow-md hover:border-primary/20 transition-all group">
                  <div className="w-6 h-6 bg-primary/10 rounded-md flex items-center justify-center mb-1.5">
                    <Package className="w-3 h-3 text-primary" />
                  </div>
                  
                  <h3 className="text-[10px] font-black text-foreground mb-0.5 truncate leading-tight">{p.nome}</h3>
                  <p className="text-[8px] text-muted-foreground mb-1.5">Estoque: {p.estoque}</p>
                  
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-[11px] font-black text-primary">R$ {p.precoVenda.toFixed(2)}</span>
                    
                    <div className="flex items-center bg-secondary/50 rounded-md p-0.5 border border-border">
                      <button onClick={() => updateQtdCard(p.id, -1)} className="p-0.5 hover:bg-card rounded text-muted-foreground">
                        <Minus className="w-2 h-2" />
                      </button>
                      <span className="w-4 text-center text-[9px] font-black text-foreground">{qtd}</span>
                      <button onClick={() => updateQtdCard(p.id, 1)} className="p-0.5 hover:bg-card rounded text-muted-foreground">
                        <Plus className="w-2 h-2" />
                      </button>
                    </div>
                  </div>

                  <button 
                    onClick={() => adicionarAoCarrinho(p)}
                    className="w-full py-1.5 bg-primary text-primary-foreground rounded-lg font-black text-[8px] uppercase tracking-wider hover:opacity-90 active:scale-95 transition-all"
                  >
                    ADICIONAR
                  </button>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="bg-card border border-border rounded-xl overflow-hidden shadow-sm">
            <table className="w-full text-[11px]">
              <thead>
                <tr className="bg-secondary/50 text-muted-foreground text-left">
                  <th className="p-2.5 font-black uppercase tracking-widest">Produto</th>
                  <th className="p-2.5 font-black uppercase tracking-widest text-center">Estoque</th>
                  <th className="p-2.5 font-black uppercase tracking-widest text-right">Preço</th>
                  <th className="p-2.5 font-black uppercase tracking-widest text-center">Qtd</th>
                  <th className="p-2.5 text-right"></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {produtosFiltrados.map(p => {
                  const qtd = quantidadesCards[p.id] || 1;
                  return (
                    <tr key={p.id} className="hover:bg-secondary/20 transition-colors">
                      <td className="p-2.5">
                        <p className="font-bold text-foreground">{p.nome}</p>
                        <p className="text-[9px] text-muted-foreground">{p.codigo || 'S/ COD'}</p>
                      </td>
                      <td className="p-2.5 text-center font-medium">{p.estoque}</td>
                      <td className="p-2.5 text-right font-black text-primary">R$ {p.precoVenda.toFixed(2)}</td>
                      <td className="p-2.5">
                        <div className="flex items-center justify-center bg-secondary/50 rounded-md p-0.5 border border-border w-fit mx-auto">
                          <button onClick={() => updateQtdCard(p.id, -1)} className="p-0.5 hover:bg-card rounded text-muted-foreground">
                            <Minus className="w-2.5 h-2.5" />
                          </button>
                          <span className="w-5 text-center text-[10px] font-black text-foreground">{qtd}</span>
                          <button onClick={() => updateQtdCard(p.id, 1)} className="p-0.5 hover:bg-card rounded text-muted-foreground">
                            <Plus className="w-2.5 h-2.5" />
                          </button>
                        </div>
                      </td>
                      <td className="p-2.5 text-right">
                        <button onClick={() => adicionarAoCarrinho(p)} className="p-1.5 bg-primary text-primary-foreground rounded-md hover:opacity-90">
                          <Plus className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
