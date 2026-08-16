"use client";

import { useState, useMemo, type ComponentType } from 'react';
import { 
  Search, Maximize2, ChevronDown, ChevronRight, 
  Package, Users, LayoutGrid 
} from 'lucide-react';

interface ABCItem {
  id: string;
  nome: string;
  valor: number;
  percentual: number;
  frequencia: number;
}

interface ABCWidgetProps {
  title: string;
  icon: ComponentType<{ className?: string }>;
  items: ABCItem[];
  totalGeral: number;
}

export function ABCWidget({ title, icon: Icon, items, totalGeral }: ABCWidgetProps) {
  const [expandedClass, setExpandedClass] = useState<'A' | 'B' | 'C' | null>('A');

  const stats = useMemo(() => {
    let acumulado = 0;
    const a: ABCItem[] = [];
    const b: ABCItem[] = [];
    const c: ABCItem[] = [];

    items.forEach(item => {
      acumulado += item.valor;
      const percAcumulado = totalGeral > 0 ? (acumulado / totalGeral) * 100 : 0;
      
      if (percAcumulado <= 80) a.push(item);
      else if (percAcumulado <= 95) b.push(item);
      else c.push(item);
    });

    return {
      A: { items: a, valor: a.reduce((s, i) => s + i.valor, 0), pct: 80 },
      B: { items: b, valor: b.reduce((s, i) => s + i.valor, 0), pct: 15 },
      C: { items: c, valor: c.reduce((s, i) => s + i.valor, 0), pct: 5 }
    };
  }, [items, totalGeral]);

  const renderClassRow = (type: 'A' | 'B' | 'C', label: string, color: string, targetPct: string) => {
    const data = stats[type];
    const isExpanded = expandedClass === type;
    const valorRealPct = totalGeral > 0 ? (data.valor / totalGeral) * 100 : 0;

    return (
      <div className={`border border-border rounded-2xl overflow-hidden mb-3 transition-all ${isExpanded ? 'ring-2 ring-offset-0 ' + color.replace('bg-', 'ring-').replace('/20', '/30') : ''}`}>
        <button 
          onClick={() => setExpandedClass(isExpanded ? null : type)}
          className={`w-full flex items-center justify-between p-4 text-left transition-colors ${isExpanded ? color : 'bg-card hover:bg-secondary/50'}`}
        >
          <div className="flex items-center gap-4">
            {isExpanded ? <ChevronDown className="w-4 h-4 text-muted-foreground" /> : <ChevronRight className="w-4 h-4 text-muted-foreground" />}
            <span className={`px-2.5 py-0.5 rounded-md text-[10px] font-black uppercase tracking-wider ${
              type === 'A' ? 'bg-orange-500 text-white' : 
              type === 'B' ? 'bg-blue-600 text-white' : 'bg-slate-400 text-white'
            }`}>
              CLASSE {type}
            </span>
            <span className="text-[10px] font-bold text-muted-foreground uppercase">{targetPct} da receita</span>
          </div>
          <div className="text-right">
            <p className="text-sm font-black text-foreground">R$ {data.valor.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</p>
            <p className="text-[9px] font-bold text-muted-foreground">{valorRealPct.toFixed(1)}%</p>
          </div>
        </button>

        {isExpanded && (
          <div className="bg-card px-4 pb-4 animate-in slide-in-from-top-2 duration-200">
            <table className="w-full text-[10px]">
              <thead>
                <tr className="text-muted-foreground border-b border-border uppercase font-black tracking-widest">
                  <th className="text-left py-3 w-10">#</th>
                  <th className="text-left py-3">ITEM</th>
                  <th className="text-right py-3">VALOR</th>
                  <th className="text-right py-3 w-12">%</th>
                  <th className="text-right py-3 w-16">MESES</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/50">
                {data.items.map((item, idx) => (
                  <tr key={item.id} className="hover:bg-secondary/30 transition-colors">
                    <td className="py-2.5 font-bold text-muted-foreground">{idx + 1}</td>
                    <td className="py-2.5 font-bold text-foreground">{item.nome}</td>
                    <td className="py-2.5 text-right font-mono font-bold">R$ {item.valor.toFixed(2)}</td>
                    <td className="py-2.5 text-right font-medium text-muted-foreground">{(totalGeral > 0 ? (item.valor / totalGeral) * 100 : 0).toFixed(1)}%</td>
                    <td className="py-2.5 text-right font-bold text-foreground">{item.frequencia}</td>
                  </tr>
                ))}
                {data.items.length === 0 && (
                  <tr><td colSpan={5} className="py-8 text-center text-muted-foreground italic">Nenhum item nesta categoria</td></tr>
                )}
              </tbody>
            </table>
          </div>
        )}
      </div>
    );
  };

  const pctA = totalGeral > 0 ? (stats.A.valor / totalGeral) * 100 : 0;
  const pctB = totalGeral > 0 ? (stats.B.valor / totalGeral) * 100 : 0;
  const pctC = totalGeral > 0 ? (stats.C.valor / totalGeral) * 100 : 0;

  return (
    <div className="bg-card border border-border rounded-[2.5rem] p-8 shadow-sm flex flex-col h-full">
      {/* Header */}
      <div className="flex items-center justify-between mb-8">
        <div className="flex items-center gap-3">
          <Icon className="w-5 h-5 text-muted-foreground" />
          <h2 className="text-sm font-black text-foreground uppercase tracking-tight">{title}</h2>
        </div>
        <div className="flex items-center gap-4">
          <button className="p-2 text-muted-foreground hover:text-primary"><Search className="w-4 h-4" /></button>
          <button className="flex items-center gap-2 px-3 py-1.5 border border-border rounded-full text-[9px] font-black uppercase tracking-widest hover:bg-secondary transition-all">
            <Maximize2 className="w-3 h-3" /> EXPANDIR
          </button>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-3 gap-4 mb-8">
        {[
          { label: 'CLASSE A', count: stats.A.items.length, color: 'text-orange-500' },
          { label: 'CLASSE B', count: stats.B.items.length, color: 'text-blue-600' },
          { label: 'CLASSE C', count: stats.C.items.length, color: 'text-slate-400' },
        ].map((c) => (
          <div key={c.label} className="bg-secondary/30 rounded-2xl p-4 text-center border border-border/50">
            <p className={`text-2xl font-black ${c.color}`}>{c.count}</p>
            <p className="text-[9px] font-black text-muted-foreground uppercase tracking-tighter">{c.label}</p>
          </div>
        ))}
      </div>

      {/* Accordion Sections */}
      <div className="flex-1">
        {renderClassRow('A', 'Classe A', 'bg-orange-500/5', '80%')}
        {renderClassRow('B', 'Classe B', 'bg-blue-600/5', '15%')}
        {renderClassRow('C', 'Classe C', 'bg-slate-400/5', '5%')}
      </div>

      {/* Footer Distribution */}
      <div className="mt-8 pt-6 border-t border-border">
        <h3 className="text-[10px] font-black text-muted-foreground uppercase tracking-widest mb-4">Distribuição de Receita</h3>
        <div className="w-full h-4 bg-secondary rounded-full overflow-hidden flex shadow-inner">
          <div className="h-full bg-orange-500 transition-all duration-1000" style={{ width: `${pctA}%` }} />
          <div className="h-full bg-blue-600 transition-all duration-1000" style={{ width: `${pctB}%` }} />
          <div className="h-full bg-slate-400 transition-all duration-1000" style={{ width: `${pctC}%` }} />
        </div>
        <div className="flex justify-between mt-3">
          <span className="text-[8px] font-black text-muted-foreground uppercase">CLASSE A: {stats.A.items.length} ITENS</span>
          <span className="text-[8px] font-black text-muted-foreground uppercase">CLASSE B: {stats.B.items.length} ITENS</span>
          <span className="text-[8px] font-black text-muted-foreground uppercase">CLASSE C: {stats.C.items.length} ITENS</span>
        </div>
      </div>
    </div>
  );
}