"use client";

import { useMemo } from 'react';
import { useApp } from '@/contexts/AppContext';
import { 
  TrendingDown, DollarSign, Hammer, AlertTriangle
} from 'lucide-react';
import { 
  BarChart, Bar, XAxis, YAxis, Tooltip, 
  ResponsiveContainer, Cell
} from 'recharts';

export function WarrantyInsightTab() {
  const { data } = useApp();

  const stats = useMemo(() => {
    const totalOS = data.ordensServico.filter(o => o.statusId === 'wf_finalizado');
    const osGarantia = data.ordensServico.filter(o => o.tipoOS === 'garantia' || o.tipoOS === 'retrabalho');
    let prejuizoPecas = 0;
    let prejuizoMO = 0;

    osGarantia.forEach(os => {
      os.itens.forEach(item => {
        const valor = item.quantidade * item.valorUnitario;
        if (item.tipo === 'peca') prejuizoPecas += valor;
        else prejuizoMO += valor;
      });
    });

    data.ordensServico.forEach(os => {
      if (os.tipoOS === 'normal') {
        os.itens.forEach(item => {
          if (item.isGarantia) {
            const valor = item.quantidade * item.valorUnitario;
            if (item.tipo === 'peca') prejuizoPecas += valor;
            else prejuizoMO += valor;
          }
        });
      }
    });

    const indiceRetrabalho = totalOS.length > 0 ? (osGarantia.length / totalOS.length) * 100 : 0;
    const rankingMecanicos = data.usuarios.filter(u => u.perfil === 'mecanico').map(mec => ({ name: mec.nome.split(' ')[0], total: osGarantia.filter(o => o.mecanicoId === mec.id).length })).sort((a, b) => b.total - a.total);

    return { prejuizoTotal: prejuizoPecas + prejuizoMO, prejuizoPecas, prejuizoMO, indiceRetrabalho, qtdGarantias: osGarantia.length, rankingMecanicos };
  }, [data]);

  const chartData = [
    { name: 'Peças Defeito', value: stats.prejuizoPecas, color: '#ef4444' },
    { name: 'Mão de Obra', value: stats.prejuizoMO, color: '#f97316' },
  ];

  return (
    <div className="space-y-6 animate-in fade-in duration-500">
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="bg-card border border-border rounded-3xl p-8 shadow-sm flex flex-col items-center text-center">
           <div className={`w-20 h-20 rounded-full border-8 border-secondary flex items-center justify-center mb-4`}><span className={`text-2xl font-black ${stats.indiceRetrabalho > 5 ? 'text-status-danger' : 'text-status-success'}`}>{stats.indiceRetrabalho.toFixed(1)}%</span></div>
           <h3 className="text-sm font-bold text-foreground uppercase tracking-widest">Índice de Retrabalho</h3>
        </div>
        <div className="bg-status-danger text-white rounded-3xl p-8 shadow-lg shadow-status-danger/20 flex flex-col justify-between relative overflow-hidden">
           <div className="flex justify-between items-start"><div><p className="text-[10px] font-black uppercase tracking-widest opacity-80 mb-1">Custo Total de Garantia</p><h3 className="text-3xl font-black font-mono">R$ {stats.prejuizoTotal.toLocaleString()}</h3></div><TrendingDown className="w-8 h-8 opacity-40" /></div>
        </div>
        <div className="bg-card border border-border rounded-3xl p-8 shadow-sm flex flex-col justify-between">
           <h3 className="text-[10px] font-black text-muted-foreground uppercase tracking-widest mb-4">Volume de Ocorrências</h3>
           <span className="text-4xl font-black text-foreground">{stats.qtdGarantias}</span>
           <div className="mt-4 pt-4 border-t border-border flex items-center gap-2 text-status-warning"><AlertTriangle className="w-4 h-4" /><span className="text-[10px] font-black uppercase">Crítico</span></div>
        </div>
      </div>
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-card border border-border rounded-3xl p-8 shadow-sm">
          <h3 className="text-sm font-bold text-foreground mb-8 flex items-center gap-2"><DollarSign className="w-5 h-5 text-primary" /> Origem do Prejuízo</h3>
          <div className="h-[250px]"><ResponsiveContainer width="100%" height="100%"><BarChart data={chartData}><XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fontSize: 12, fontWeight: 'bold' }} /><YAxis hide /><Tooltip cursor={{ fill: 'transparent' }} contentStyle={{ borderRadius: 16, border: 'none', boxShadow: '0 10px 15px -3px rgba(0, 0, 0, 0.1)' }} /><Bar dataKey="value" radius={[8, 8, 0, 0]} barSize={60}>{chartData.map((entry, index) => (<Cell key={`cell-${index}`} fill={entry.color} />))}</Bar></BarChart></ResponsiveContainer></div>
        </div>
        <div className="bg-card border border-border rounded-3xl p-8 shadow-sm">
           <h3 className="text-sm font-bold text-foreground mb-6 flex items-center gap-2"><Hammer className="w-5 h-5 text-primary" /> Retrabalho por Executor</h3>
           <div className="space-y-4">{stats.rankingMecanicos.map((mec, i) => (<div key={i} className="flex items-center justify-between p-4 bg-secondary/30 rounded-2xl border border-border/50"><span>{mec.name}</span><span className={`text-sm font-black ${mec.total > 2 ? 'text-status-danger' : 'text-foreground'}`}>{mec.total} Casos</span></div>))}</div>
        </div>
      </div>
    </div>
  );
}