import { useState } from 'react';
import { Calendar, Search, ArrowUpRight, ArrowDownRight, Printer, MoreVertical, X, RotateCcw, Trash2, Pencil } from 'lucide-react';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { toast } from 'sonner';
import type { Venda, StatusVenda, MecanicaflowData } from '@/types/mecanicaflow';
import type { Dispatch, SetStateAction } from 'react';
import { EditTransactionModal } from '@/components/financeiro/EditTransactionModal';
import { CashFlowRecord } from '@/types/cashflow';

export interface MovimentacaoDiaItem {
  id: string;
  tipo: 'receita' | 'despesa';
  hora: string;
  descricao: string;
  cliente: string;
  valor: number;
  forma: string;
  status: string;
  sourceType?: 'venda' | 'despesa' | 'movimentacao' | 'ordem_servico';
}

interface FluxoCaixaTabProps {
  dataFiltro: string;
  setDataFiltro: (val: string) => void;
  buscaFluxo: string;
  setBuscaFluxo: (val: string) => void;
  filtroTipoFluxo: 'receitas' | 'despesas' | null;
  setFiltroTipoFluxo: Dispatch<SetStateAction<'receitas' | 'despesas' | null>>;
  movimentacoesDia: MovimentacaoDiaItem[];
  totaisDia: { entradas: number; saidas: number; saldo: number };
  vendas: Venda[];
  setLastVenda: (venda: Venda | null) => void;
  setShowReceipt: (show: boolean) => void;
  alterarStatusVenda: (vendaId: string, novoStatus: StatusVenda) => void;
  setData: Dispatch<SetStateAction<MecanicaflowData>>;
}

export function FluxoCaixaTab({
  dataFiltro,
  setDataFiltro,
  buscaFluxo,
  setBuscaFluxo,
  filtroTipoFluxo,
  setFiltroTipoFluxo,
  movimentacoesDia,
  totaisDia,
  vendas,
  setLastVenda,
  setShowReceipt,
  alterarStatusVenda,
  setData
}: FluxoCaixaTabProps) {
  const [editingRecord, setEditingRecord] = useState<CashFlowRecord | null>(null);

  const handleEditClick = (m: MovimentacaoDiaItem) => {
    if (m.tipo === 'receita') {
      const v = vendas.find(vend => vend.id === m.id);
      if (v) {
        setLastVenda(v);
        setShowReceipt(true);
        return;
      }
    }

    // Modal de lançamento/edição
    const record: CashFlowRecord = {
      id: m.id,
      sourceType: m.sourceType || (m.tipo === 'receita' ? 'venda' : 'despesa'),
      DataParsed: new Date(dataFiltro + 'T12:00:00'),
      Valor: m.tipo === 'receita' ? m.valor : -m.valor,
      Status: m.status === 'paga' || m.status === 'realizado' ? 'Realizado' : 'Previsto',
      Situação: m.status === 'paga' || m.status === 'realizado' ? 'Quitado' : 'Pendente',
      Descrição: m.descricao,
      Cliente: m.cliente,
      FormaPagamento: m.forma,
      Conta: 'Caixa Geral'
    };

    setEditingRecord(record);
  };

  return (
    <div className="space-y-4 animate-in fade-in slide-in-from-bottom-2 h-full overflow-hidden flex flex-col pb-4">
      {editingRecord && (
        <EditTransactionModal
          record={editingRecord}
          onClose={() => setEditingRecord(null)}
        />
      )}
      <div className="flex flex-col sm:flex-row items-center justify-between gap-4 bg-card border border-border p-4 rounded-2xl shadow-sm shrink-0">
        <div className="flex items-center gap-3 flex-1">
          <div className="flex items-center gap-2">
            <Calendar className="w-4 h-4 text-primary" />
            <input 
              type="date" 
              value={dataFiltro} 
              onChange={e => setDataFiltro(e.target.value)}
              className="bg-secondary border border-border rounded-lg px-3 py-1.5 text-xs font-bold focus:ring-1 focus:ring-primary/50 outline-none"
            />
          </div>
          <div className="relative flex-1 max-w-[200px]">
            <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-muted-foreground" />
            <input 
              type="text" 
              placeholder="Pesquisar..." 
              value={buscaFluxo}
              onChange={e => setBuscaFluxo(e.target.value)}
              className="w-full pl-8 pr-4 py-1.5 bg-secondary border border-border rounded-lg text-xs focus:outline-none focus:ring-1 focus:ring-primary/50"
            />
          </div>
          <div className="flex-1 flex justify-center">
            <div className="flex bg-muted p-1 rounded-xl border border-border">
              <button 
                onClick={() => setFiltroTipoFluxo(prev => prev === 'receitas' ? null : 'receitas')} 
                className={`px-4 py-1.5 rounded-lg text-[10px] font-black uppercase tracking-widest transition-all ${
                  filtroTipoFluxo === 'receitas' ? 'bg-card text-status-success shadow-sm' : 'text-muted-foreground hover:text-foreground'
                }`}
              >
                Receitas
              </button>
              <button 
                onClick={() => setFiltroTipoFluxo(prev => prev === 'despesas' ? null : 'despesas')} 
                className={`px-4 py-1.5 rounded-lg text-[10px] font-black uppercase tracking-widest transition-all ${
                  filtroTipoFluxo === 'despesas' ? 'bg-card text-status-danger shadow-sm' : 'text-muted-foreground hover:text-foreground'
                }`}
              >
                Despesas
              </button>
            </div>
          </div>
        </div>
        <div className="flex gap-6">
          <div className="text-right">
            <p className="text-[10px] text-muted-foreground font-black uppercase">Entradas</p>
            <p className="text-sm font-black text-status-success">+ R$ {totaisDia.entradas.toFixed(2)}</p>
          </div>
          <div className="text-right">
            <p className="text-[10px] text-muted-foreground font-black uppercase">Saídas</p>
            <p className="text-sm font-black text-status-danger">- R$ {totaisDia.saidas.toFixed(2)}</p>
          </div>
          <div className="text-right border-l border-border pl-6">
            <p className="text-[10px] text-muted-foreground font-black uppercase">Saldo Dia</p>
            <p className={`text-sm font-black ${totaisDia.saldo >= 0 ? 'text-status-success' : 'text-status-danger'}`}>
              R$ {totaisDia.saldo.toFixed(2)}
            </p>
          </div>
        </div>
      </div>

      <div className="flex-1 bg-card border border-border rounded-2xl overflow-y-auto shadow-sm scrollbar-thin">
        <table className="w-full text-[11px]">
          <thead>
            <tr className="bg-secondary/50 text-muted-foreground text-left sticky top-0 z-10 bg-card">
              <th className="p-4 font-black uppercase tracking-widest">Hora</th>
              <th className="p-4 font-black uppercase tracking-widest">Descrição / Categoria</th>
              <th className="p-4 font-black uppercase tracking-widest">Cliente / Origem</th>
              <th className="p-4 font-black uppercase tracking-widest text-right">Valor</th>
              <th className="p-4 font-black uppercase tracking-widest text-center">Status</th>
              <th className="p-4 text-right">Ações</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {movimentacoesDia.map(m => (
              <tr key={m.id} className={`hover:bg-secondary/20 transition-colors ${m.status !== 'paga' && m.status !== 'realizado' ? 'opacity-60 grayscale' : ''}`}>
                <td className="p-4 font-mono text-muted-foreground">{m.hora}</td>
                <td className="p-4">
                  <div className="flex items-center gap-2">
                    {m.tipo === 'receita' ? <ArrowUpRight className="w-3.5 h-3.5 text-status-success" /> : <ArrowDownRight className="w-3.5 h-3.5 text-status-danger" />}
                    <p className="font-bold text-foreground">{m.descricao}</p>
                  </div>
                </td>
                <td className="p-4">
                  <p className="text-foreground font-medium">{m.cliente}</p>
                  <p className="text-[9px] text-muted-foreground uppercase">{m.forma}</p>
                </td>
                <td className={`p-4 text-right font-black font-mono ${m.tipo === 'receita' ? 'text-status-success' : 'text-status-danger'}`}>
                  {m.tipo === 'receita' ? '+' : '-'} R$ {m.valor.toFixed(2)}
                </td>
                <td className="p-4 text-center">
                  <span className={`status-badge text-[9px] ${
                    m.status === 'paga' || m.status === 'realizado' 
                      ? 'bg-status-success/20 text-status-success' 
                      : m.status === 'cancelada' 
                      ? 'bg-status-danger/20 text-status-danger' 
                      : 'bg-status-warning/20 text-status-warning'
                  }`}>
                    {m.status.toUpperCase()}
                  </span>
                </td>
                <td className="p-4 text-right">
                  <div className="flex justify-end gap-1">
                    <button
                      onClick={() => handleEditClick(m)}
                      className="p-2 hover:bg-primary/10 text-primary rounded-lg transition-colors"
                      title={m.tipo === 'receita' ? "Abrir Card da Venda / Cupom" : "Editar Lançamento"}
                    >
                      <Pencil className="w-4 h-4" />
                    </button>
                    {m.tipo === 'receita' && (
                      <button 
                        onClick={() => {
                          const v = vendas.find(vend => vend.id === m.id);
                          if (v) {
                            setLastVenda(v);
                            setShowReceipt(true);
                          }
                        }} 
                        className="p-2 hover:bg-primary/10 text-primary rounded-lg transition-colors" 
                        title="Reimprimir Cupom"
                      >
                        <Printer className="w-4 h-4" />
                      </button>
                    )}
                    <Popover>
                      <PopoverTrigger asChild>
                        <button className="p-2 hover:bg-secondary rounded-lg text-muted-foreground">
                          <MoreVertical className="w-4 h-4" />
                        </button>
                      </PopoverTrigger>
                      <PopoverContent className="w-48 p-1" align="end">
                        <div className="space-y-1">
                          {m.tipo === 'receita' ? (
                            <>
                              <button 
                                onClick={() => alterarStatusVenda(m.id, 'cancelada')} 
                                className="w-full flex items-center gap-2 px-3 py-2 text-xs font-bold text-status-danger hover:bg-status-danger/10 rounded-md transition-colors"
                              >
                                <X className="w-3.5 h-3.5" /> Cancelar Venda
                              </button>
                              <button 
                                onClick={() => alterarStatusVenda(m.id, 'devolvida')} 
                                className="w-full flex items-center gap-2 px-3 py-2 text-xs font-bold text-status-warning hover:bg-status-warning/10 rounded-md transition-colors"
                              >
                                <RotateCcw className="w-3.5 h-3.5" /> Devolução / Troca
                              </button>
                            </>
                          ) : (
                            <button 
                              onClick={() => {
                                setData(prev => ({
                                  ...prev,
                                  despesas: prev.despesas.filter(item => item.id !== m.id),
                                  movimentacoesCaixa: prev.movimentacoesCaixa.filter(mov => mov.referencia !== m.id)
                                }));
                                toast.success('Despesa removida.');
                              }} 
                              className="w-full flex items-center gap-2 px-3 py-2 text-xs font-bold text-status-danger hover:bg-status-danger/10 rounded-md transition-colors"
                            >
                              <Trash2 className="w-3.5 h-3.5" /> Excluir Despesa
                            </button>
                          )}
                        </div>
                      </PopoverContent>
                    </Popover>
                  </div>
                </td>
              </tr>
            ))}
            {movimentacoesDia.length === 0 && (
              <tr>
                <td colSpan={6} className="p-12 text-center text-muted-foreground italic">
                  Nenhuma movimentação registrada nesta data.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
