"use client";

import { useMemo } from 'react';
import { useApp } from '@/contexts/AppContext';
import { 
  Users, ShoppingCart, Percent, ArrowUpRight, 
  MessageSquare, FileText, CheckCircle2, XCircle, TrendingDown,
  ExternalLink, TrendingUp
} from 'lucide-react';
import { PieChart, Pie, Cell, ResponsiveContainer, Tooltip } from 'recharts';
import { useNavigate } from 'react-router-dom';

export function CommercialRadarTab() {
  const { data } = useApp();
  const navigate = useNavigate();

  // 1. Taxa de Conversão de Orçamentos
  const statsConversao = useMemo(() => {
    const total = data.ordensServico.length;
    const aprovadas = data.ordensServico.filter(os => os.aprovadoPeloCliente).length;
    const taxa = total > 0 ? (aprovadas / total) * 100 : 0;
    return { total, aprovadas, taxa };
  }, [data.ordensServico]);

  // 2. Dinheiro na Mesa (Orçamentos pendentes)
  const orçamentosPendentes = useMemo(() => {
    return data.ordensServico
      .filter(os => os.statusId === 'wf_orcamento' && !os.aprovadoPeloCliente)
      .reduce((s, os) => s + os.itens.reduce((sum, i) => sum + (i.quantidade * i.valorUnitario), 0), 0);
  }, [data.ordensServico]);

  // 3. Motivos de Perda
  const perdasData = useMemo(() => {
    const perdas = data.oportunidades.filter(o => o.status === 'crm_perdido');
    const contagem: Record<string, number> = {};
    perdas.forEach(p => {
      const m = p.motivoPerda || 'Não informado';
      contagem[m] = (contagem[m] || 0) + 1;
    });
    return Object.entries(contagem).map(([name, value]) => ({ name, value }));
  }, [data.oportunidades]);

  const COLORS = ['#ef4444', '#f97316', '#6366f1', '#8b5cf6'];

  return (
    <div className="space-y-6 animate-in fade-in duration-500">
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {/* Taxa de Conversão */}
        <div className="bg-card border border-border rounded-3xl p-8 shadow-sm flex flex-col items-center text-center">
          <div className="w-16 h-16 rounded-full border-4 border-primary/20 flex items-center justify-center mb-4">
            <span className="text-xl font-black text-primary">{Math.round(statsConversao.taxa)}%</span>
          </div>
          <h4 className="text-sm font-black text-foreground uppercase tracking-widest">Conversão Geral</h4>
          <p className="text-xs text-muted-foreground mt-1">Orçamentos que viraram serviço</p>
          <div className="mt-4 flex gap-4 text-[10px] font-bold">
            <span className="text-status-success">{statsConversao.aprovadas} Aprovados</span>
            <span className="text-muted-foreground">{statsConversao.total} Criados</span>
          </div>
        </div>

        {/* Valor em Aberto */}
        <div className="bg-primary text-white rounded-3xl p-8 shadow-lg shadow-primary/20 flex flex-col justify-center">
          <p className="text-[10px] font-black uppercase tracking-[0.2em] opacity-80 mb-2">Dinheiro na Mesa</p>
          <h4 className="text-3xl font-black font-mono">R$ {orçamentosPendentes.toLocaleString()}</h4>
          <p className="text-xs mt-4 opacity-90 leading-tight">Valor total de orçamentos enviados que ainda não foram aprovados ou recusados.</p>
        </div>

        {/* Origem de Leads */}
        <div className="bg-card border border-border rounded-3xl p-6 shadow-sm">
           <h4 className="text-[10px] font-black text-muted-foreground uppercase tracking-widest mb-4">Canal de Entrada</h4>
           <div className="space-y-3">
              {['WhatsApp', 'Instagram', 'Google'].map(origem => {
                const count = data.leads.filter(l => l.origem === origem).length;
                const total = data.leads.length || 1;
                const perc = (count/total)*100;
                return (
                  <div key={origem} className="space-y-1">
                    <div className="flex justify-between text-[10px] font-bold">
                      <span className="text-foreground">{origem}</span>
                      <span className="text-muted-foreground">{count} ({perc.toFixed(0)}%)</span>
                    </div>
                    <div className="h-1.5 bg-secondary rounded-full overflow-hidden">
                       <div className="h-full bg-primary" style={{ width: `${perc}%` }} />
                    </div>
                  </div>
                );
              })}
           </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Funil Visual */}
        <div className="bg-card border border-border rounded-3xl p-8 shadow-sm">
          <h3 className="text-sm font-bold text-foreground mb-8 flex items-center gap-2">
            <TrendingDown className="w-5 h-5 text-primary rotate-[-90deg]" /> Pipeline de Vendas
          </h3>
          <div className="space-y-2">
            {[
              { label: 'Leads / Inbox', val: data.leads.length, color: 'bg-slate-200' },
              { label: 'Orçamentos', val: data.ordensServico.length, color: 'bg-primary/20' },
              { label: 'Aprovações', val: data.ordensServico.filter(o => o.aprovadoPeloCliente).length, color: 'bg-primary/50' },
              { label: 'Faturamento', val: data.vendas.length, color: 'bg-primary' },
            ].map((step, i) => (
              <div key={i} className="relative group">
                <div 
                  className={`h-12 ${step.color} rounded-xl border border-border/30 flex items-center px-6 transition-all group-hover:scale-[1.02] shadow-sm`}
                  style={{ width: `${100 - (i * 10)}%`, margin: '0 auto' }}
                >
                  <span className="text-[10px] font-black uppercase text-foreground">{step.label}</span>
                  <span className="ml-auto font-black text-sm">{step.val}</span>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Motivos de Perda */}
        <div className="bg-card border border-border rounded-3xl p-8 shadow-sm">
          <h3 className="text-sm font-bold text-foreground mb-6">Por que perdemos orçamentos?</h3>
          {perdasData.length > 0 ? (
            <div className="flex items-center gap-4">
              <div className="h-[200px] w-1/2">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie data={perdasData} cx="50%" cy="50%" innerRadius={50} outerRadius={70} dataKey="value">
                      {perdasData.map((_, i) => <Cell key={i} fill={COLORS[i % COLORS.length]} />)}
                    </Pie>
                    <Tooltip contentStyle={{ borderRadius: 12 }} />
                  </PieChart>
                </ResponsiveContainer>
              </div>
              <div className="space-y-3 flex-1">
                {perdasData.map((d, i) => (
                  <div key={i} className="flex items-center justify-between text-xs">
                    <div className="flex items-center gap-2">
                      <div className="w-2.5 h-2.5 rounded-full" style={{ background: COLORS[i % COLORS.length] }} />
                      <span className="text-muted-foreground font-bold">{d.name}</span>
                    </div>
                    <span className="font-black text-foreground">{d.value}</span>
                  </div>
                ))}
              </div>
            </div>
          ) : (
            <div className="py-12 text-center text-muted-foreground italic">Nenhuma perda registrada no CRM.</div>
          )}
        </div>
      </div>
    </div>
  );
}