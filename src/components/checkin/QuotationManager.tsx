"use client";

import { useState, useMemo, useEffect, useRef } from 'react';
import { useApp } from '@/contexts/AppContext';
import { 
  TrendingUp, Plus, Trash2, CheckCircle2, 
  Download, Upload, FileText, History, 
  Award, BadgePercent, ChevronRight, Search, 
  Table as TableIcon, FileSpreadsheet, Tag,
  Truck, Calculator, Zap, ShieldCheck
} from 'lucide-react';
import { toast } from 'sonner';
import { useQuotationStore } from '@/store/useQuotationStore';
import type { OrdemServico, ItemCotacao, HistoricoPrecoPeca } from '@/types/mecanicaflow';

interface Props {
  os: OrdemServico;
}

export function QuotationManager({ os }: Props) {
  const { data, setData } = useApp();
  const fileInputRef = useRef<HTMLInputElement>(null);
  
  // Zustand store
  const {
    currentCotacao,
    setCurrentCotacao,
    createCotacao,
    addFornecedor,
    updatePrecoFornecedor,
    removeFornecedor,
    calcularMelhorPrecoPorItem,
    calcularMelhorFornecedorGeral,
    calcularEconomiaTotal,
  } = useQuotationStore();

  // Local state for adding supplier
  const [fornecedorId, setFornecedorId] = useState('');
  
  // Initialize/sync cotacao with OS items
  const cotacao = useMemo(() => {
    if (currentCotacao && currentCotacao.os_id === os.id) {
      return currentCotacao;
    }

    const itensPecas: ItemCotacao[] = os.itens
      .filter(i => i.tipo === 'peca')
      .map(i => ({
        id: i.id,
        descricao: i.descricao,
        qualidade: i.qualidade || 'primeira_linha',
        quantidade: i.quantidade
      }));

    if (itensPecas.length === 0) {
      return null;
    }

    const novaCotacao = createCotacao(os.id, itensPecas);
    return novaCotacao;
  }, [currentCotacao, os, createCotacao]);

  // Sync currentCotacao if null
  useEffect(() => {
    if (!currentCotacao && cotacao) {
      setCurrentCotacao(cotacao);
    }
  }, [currentCotacao, cotacao, setCurrentCotacao]);

  const addFornecedorHandler = () => {
    if (!fornecedorId) return;
    if (cotacao.cotacoesFornecedores.find(f => f.fornecedorId === fornecedorId)) {
      toast.error("Fornecedor já está na lista.");
      return;
    }

    const fornecedor = data.fornecedores.find(f => f.id === fornecedorId);
    if (!fornecedor) return;

    addFornecedor({
      fornecedorId: fornecedor.id,
      valorTotal: 0,
      prazoEntrega: '',
      condicaoPagamento: '',
      observacoes: ''
    });
    
    setFornecedorId('');
    toast.success(`Fornecedor "${fornecedor.nome}" adicionado à cotação!`);
  };

  const updatePreco = (fornId: string, itemId: string, precoUnitario: number) => {
    updatePrecoFornecedor(fornId, itemId, precoUnitario);
    
    if (precoUnitario > 0) {
      const itemOrig = cotacao.itensCotacao.find(i => i.id === itemId);
      const historyEntry: HistoricoPrecoPeca = {
        id: crypto.randomUUID(),
        descricao: itemOrig?.descricao || 'Peça',
        qualidade: itemOrig?.qualidade || '---',
        valorCusto: precoUnitario,
        fornecedorId: fornId,
        data: new Date().toISOString(),
        osId: os.id
      };
      
      setData(prev => ({
        ...prev,
        historicoPrecosPecas: [historyEntry, ...(prev.historicoPrecosPecas || [])].slice(0, 1000)
      }));
    }
  };

  const exportarCSV = () => {
    let csv = "ID_ITEM;DESCRICAO;QUALIDADE;QUANTIDADE;PRECO_UNITARIO\n";
    cotacao.itensCotacao.forEach(i => {
      csv += `${i.id};${i.descricao};${i.qualidade};${i.quantidade};0\n`;
    });
    
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement("a");
    link.href = URL.createObjectURL(blob);
    link.download = `COTACAO_OS_${os.numero}_${new Date().toLocaleDateString()}.csv`;
    link.click();
    toast.success("Arquivo de cotação gerado para o Excel!");
  };

  const importarCSV = (e: React.ChangeEvent<HTMLInputElement>, fornId: string) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      const text = event.target?.result as string;
      const lines = text.split('\n');
      lines.slice(1).forEach(line => {
        const parts = line.split(';');
        if (parts.length >= 5) {
          const itemId = parts[0];
          const valor = parseFloat(parts[4].replace(',', '.'));
          if (!isNaN(valor)) updatePreco(fornId, itemId, valor);
        }
      });
      toast.success("Preços importados com sucesso!");
    };
    reader.readAsText(file);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  // Analytics
  const analytics = useMemo(() => {
    if (!cotacao) {
      return { melhorPorItem: {}, melhorFornecedorGeralId: null, economiaTotal: 0, individualSum: 0, globalWinner: undefined };
    }
    const melhorPorItem = calcularMelhorPrecoPorItem();
    const melhorFornecedorGeralId = calcularMelhorFornecedorGeral();
    const economiaTotal = calcularEconomiaTotal();

    const individualSum = Object.values(melhorPorItem).reduce((s, res) => s + res.valor, 0);

    const globalWinner = cotacao.cotacoesFornecedores
      .filter(f => f.valorTotal > 0)
      .sort((a, b) => a.valorTotal - b.valorTotal)[0];

    return { 
      melhorPorItem, 
      melhorFornecedorGeralId, 
      economiaTotal, 
      individualSum, 
      globalWinner 
    };
  }, [cotacao, calcularMelhorPrecoPorItem, calcularMelhorFornecedorGeral, calcularEconomiaTotal]);

  if (!cotacao || cotacao.itensCotacao.length === 0) {
    return (
      <div className="bg-card border border-border rounded-[2.5rem] p-12 text-center">
        <TrendingUp className="w-16 h-16 text-muted-foreground/20 mx-auto mb-4" />
        <h3 className="text-lg font-black text-foreground mb-2">Nenhuma peça para cotar</h3>
        <p className="text-muted-foreground">Adicione itens do tipo "Peça" na aba de Cotação para iniciar a negociação.</p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* HEADER MESA DE NEGOCIAÇÃO */}
      <div className="bg-card border border-border rounded-3xl p-6 shadow-sm flex flex-col md:flex-row items-center justify-between gap-6">
        <div className="flex items-center gap-4">
          <div className="w-12 h-12 rounded-2xl bg-orange-500/10 flex items-center justify-center text-orange-600">
            <TrendingUp className="w-6 h-6" />
          </div>
          <div>
            <h2 className="text-lg font-black text-foreground uppercase tracking-tight">Mesa de Negociação de Peças</h2>
            <p className="text-[10px] text-muted-foreground font-black uppercase tracking-widest">Compare e escolha a melhor estratégia de compra</p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button onClick={exportarCSV} className="flex items-center gap-2 px-4 py-2 bg-secondary text-foreground rounded-xl text-[10px] font-black uppercase hover:bg-orange-500 hover:text-white transition-all">
             <FileSpreadsheet className="w-4 h-4" /> Exportar Planilha
          </button>
          <div className="flex items-center gap-2 bg-secondary/50 p-1 rounded-xl border border-border">
            <select 
              value={fornecedorId}
              onChange={e => setFornecedorId(e.target.value)}
              className="bg-transparent border-none text-xs font-bold focus:ring-0 outline-none min-w-[150px]"
            >
              <option value="">Adicionar Fornecedor...</option>
              {data.fornecedores.map(f => <option key={f.id} value={f.id}>{f.nome}</option>)}
            </select>
            <button onClick={addFornecedorHandler} className="p-2 bg-orange-500 text-white rounded-lg shadow-md hover:scale-105 transition-all"><Plus className="w-4 h-4" /></button>
          </div>
        </div>
      </div>

      {/* TABELA DE COTAÇÃO */}
      <div className="bg-card border border-border rounded-[2.5rem] overflow-hidden shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="bg-secondary/30 border-b border-border">
                <th className="p-6 text-left font-black uppercase tracking-widest text-[10px] text-muted-foreground w-64">Item / Peça</th>
                <th className="p-6 text-center font-black uppercase tracking-widest text-[10px] text-muted-foreground">Qtd</th>
                {cotacao.cotacoesFornecedores.map(f => {
                  const fornecedor = data.fornecedores.find(forn => forn.id === f.fornecedorId);
                  return (
                    <th key={f.id} className="p-6 text-center border-l border-border/50 bg-secondary/10">
                      <div className="flex flex-col items-center gap-1">
                        <span className="text-[10px] font-black text-foreground uppercase truncate w-32">
                          {fornecedor?.nome}
                        </span>
                        <div className="mt-1 flex items-center gap-2">
                           <label className="cursor-pointer p-1 bg-white border border-border rounded hover:bg-secondary transition-all" title="Importar preços deste fornecedor">
                              <Upload className="w-3 h-3 text-primary" />
                              <input type="file" className="hidden" accept=".csv" onChange={(e) => importarCSV(e, f.id)} />
                           </label>
                           <button onClick={() => removeFornecedor(f.id)} className="p-1 hover:text-status-danger transition-colors"><Trash2 className="w-3 h-3" /></button>
                        </div>
                      </div>
                    </th>
                  );
                })}
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {cotacao.itensCotacao.map(item => (
                <tr key={item.id} className="hover:bg-secondary/10 transition-colors">
                  <td className="p-6">
                    <p className="font-bold text-foreground">{item.descricao}</p>
                    <p className="text-[9px] text-muted-foreground uppercase font-black">{item.qualidade}</p>
                  </td>
                  <td className="p-6 text-center font-black font-mono text-muted-foreground">{item.quantidade}</td>
                  {cotacao.cotacoesFornecedores.map(f => {
                    const precoObj = f.precos.find(p => p.item_id === item.id);
                    const precoUnit = precoObj?.preco_unitario || 0;
                    const valorTotalItem = precoObj?.valor_total || 0;
                    const isMin = analytics.melhorPorItem[item.id]?.fornecedorId === f.id && valorTotalItem > 0;
                    
                    return (
                      <td key={f.id} className={`p-6 border-l border-border/30 ${isMin ? 'bg-emerald-500/5' : ''}`}>
                        <div className="flex items-center justify-center gap-2">
                          <span className="text-[10px] font-bold text-muted-foreground">R$</span>
                          <input 
                            type="number"
                            value={precoUnit || ''}
                            onChange={e => updatePreco(f.id, item.id, Number(e.target.value))}
                            className={`w-24 bg-card border-2 rounded-xl p-2 text-center text-xs font-black font-mono focus:ring-2 ring-primary/20 outline-none transition-all ${isMin ? 'border-emerald-500 text-emerald-600' : 'border-border text-foreground'}`}
                          />
                        </div>
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* CARDS DE ESTRATÉGIA */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
         <div className="bg-orange-500/5 border-2 border-orange-500/20 rounded-3xl p-8 flex items-center justify-between shadow-sm">
            <div>
               <p className="text-[10px] font-black text-orange-600 uppercase tracking-widest mb-1">Estratégia: Compra Rateada</p>
               <h3 className="text-xl font-black text-foreground">Economia Máxima Individual</h3>
               <p className="text-xs text-muted-foreground mt-2 max-w-xs">Comprando cada item no fornecedor mais barato.</p>
            </div>
            <div className="text-right">
               <p className="text-3xl font-black font-mono text-orange-600">R$ {analytics.individualSum.toFixed(2)}</p>
               <span className="text-[10px] font-bold text-emerald-600 uppercase tracking-tighter">MELHOR MARGEM P/ OFICINA</span>
            </div>
         </div>

         <div className="bg-secondary/30 border border-border rounded-3xl p-8 flex items-center justify-between">
            <div>
               <p className="text-[10px] font-black text-muted-foreground uppercase tracking-widest mb-1">Estratégia: Compra Centralizada</p>
               <h3 className="text-xl font-black text-foreground">Vencedor Global</h3>
               <p className="text-xs text-muted-foreground mt-2 max-w-xs">Ideal para reduzir fretes e faturamentos.</p>
            </div>
            <div className="text-right">
               <p className="text-3xl font-black font-mono text-foreground">{analytics.globalWinner ? `R$ ${analytics.globalWinner.valorTotal.toFixed(2)}` : '---'}</p>
               <span className="text-[10px] font-bold text-muted-foreground uppercase tracking-tighter">{analytics.globalWinner ? data.fornecedores.find(forn => forn.id === analytics.globalWinner?.fornecedorId)?.nome : 'AGUARDANDO PREÇOS'}</span>
            </div>
         </div>
      </div>
    </div>
  );
}