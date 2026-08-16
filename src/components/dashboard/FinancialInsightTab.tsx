"use client";

import { useMemo } from 'react';
import { useApp } from '@/contexts/AppContext';
import { 
  TrendingUp, DollarSign, PieChart, ArrowUpRight, 
  ArrowDownRight, Scale, Calculator, Target,
  ExternalLink, BarChart3, CreditCard, Truck, ShieldCheck
} from 'lucide-react';
import { 
  BarChart, Bar, XAxis, YAxis, Tooltip, 
  ResponsiveContainer, Cell, PieChart as RePie, Pie 
} from 'recharts';
import { useNavigate } from 'react-router-dom';

export function FinancialInsightTab() {
  const { data } = useApp();
  const navigate = useNavigate();

  const stats = useMemo(() => {
    // 1. Receita por Categoria (M.O vs Peças)
    let revServicos = 0;
    let revPecas = 0;
    let custoPecas = 0;

    (data.vendas || []).filter(v => v.status === 'paga').forEach(v => {
      (v.itens || []).forEach(item => {
        const totalItem = (item.quantidade || 0) * (item.valorUnitario || 0);
        if (item.tipo === 'peca') {
          revPecas += totalItem;
          // Busca o custo médio ou real da peça no cadastro
          const prod = (data.produtos || []).find(p => p.id === item.produtoId);
          custoPecas += (prod?.precoCusto || (item.valorUnitario || 0) * 0.6) * (item.quantidade || 0);
        } else {
          revServicos += totalItem;
        }
      });
    });

    const faturamentoTotal = revServicos + revPecas;
    const margemContribuicao = faturamentoTotal - custoPecas;
    const despesasFixas = (data.despesas || []).filter(d => d.pago && (d.categoria?.startsWith('2.3') || d.categoria?.startsWith('2.4') || d.categoria?.startsWith('2.2'))).reduce((s, d) => s + (d.valor || 0), 0);
    
    // Ponto de Equilíbrio (Estimado)
    const margemPercentual = faturamentoTotal > 0 ? (margemContribuicao / faturamentoTotal) : 0.6; // fallback 60%
    const pontoEquilibrio = margemPercentual > 0 ? despesasFixas / margemPercentual : 0;

    return {
      revServicos,
      revPecas,
      faturamentoTotal,
      custoPecas,
      margemContribuicao,
      despesasFixas,
      pontoEquilibrio,
      lucroLiquido: margemContribuicao - despesasFixas
    };
  }, [data]);

  const radarCreditos = useMemo(() => {
    // 1. Cartões de Crédito
    let totalFaturasCartoes = 0;
    let totalLimiteCartoes = 0;
    (data.contasBancarias || []).forEach(acc => {
      if (acc.type === 'credit_card' || acc.hasCreditCard || (acc.limit && acc.limit > 0)) {
        totalFaturasCartoes += (acc.creditUsed || 0);
        totalLimiteCartoes += (acc.limit || 0);
      }
    });

    // 2. Crediários de Fornecedores
    const totalLimiteCrediario = (data.fornecedores || []).reduce((sum, f) => sum + (f.limiteCrediario || 0), 0);
    const despesasCrediarioPendente = (data.despesas || [])
      .filter(d => !d.pago && (d.formaPagamento === 'crediario' || d.observacoes?.toLowerCase().includes('crediario')))
      .reduce((sum, d) => sum + (d.valor || 0), 0);
    const movsCrediarioPendente = (data.movimentacoesCaixa || [])
      .filter(m => m.status === 'previsto' && m.tipo === 'saida' && m.formaPagamento === 'crediario')
      .reduce((sum, m) => sum + (m.valor || 0), 0);
    const totalEmUsoCrediario = despesasCrediarioPendente + movsCrediarioPendente;

    return {
      faturasCartoes: totalFaturasCartoes,
      limiteCartoes: totalLimiteCartoes,
      livreCartoes: Math.max(0, totalLimiteCartoes - totalFaturasCartoes),
      usoCrediario: totalEmUsoCrediario,
      limiteCrediario: totalLimiteCrediario,
      livreCrediario: Math.max(0, totalLimiteCrediario - totalEmUsoCrediario),
    };
  }, [data.contasBancarias, data.fornecedores, data.despesas, data.movimentacoesCaixa]);

  const chartData = [
    { name: 'Mão de Obra', value: stats.revServicos, color: '#f97316' },
    { name: 'Peças', value: stats.revPecas, color: '#3b82f6' },
  ];

  return (
    <div className="space-y-6 animate-in fade-in duration-500">
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {/* Card Ponto de Equilíbrio */}
        <div className="bg-card border border-border rounded-3xl p-8 shadow-sm flex flex-col justify-between">
           <div>
              <p className="text-[10px] font-black text-muted-foreground uppercase tracking-widest mb-1">Meta de Sobrevivência</p>
              <h3 className="text-sm font-bold text-foreground">Ponto de Equilíbrio</h3>
              <p className="text-2xl font-black font-mono mt-4">R$ {stats.pontoEquilibrio.toLocaleString()}</p>
              <p className="text-[10px] text-muted-foreground mt-1 leading-relaxed">Valor que você precisa faturar para empatar os custos fixos.</p>
           </div>
           <div className="mt-6 pt-6 border-t border-border">
              <div className="flex justify-between text-[10px] font-black uppercase mb-2">
                 <span>Progresso</span>
                 <span>{Math.min(100, Math.round((stats.faturamentoTotal / (stats.pontoEquilibrio || 1)) * 100))}%</span>
              </div>
              <div className="h-2 bg-secondary rounded-full overflow-hidden">
                 <div className="h-full bg-status-success" style={{ width: `${Math.min(100, (stats.faturamentoTotal / (stats.pontoEquilibrio || 1)) * 100)}%` }} />
              </div>
           </div>
        </div>

        {/* Card Margem Real */}
        <div className="bg-primary text-white rounded-3xl p-8 shadow-lg shadow-primary/20 flex flex-col justify-between">
           <div className="flex justify-between items-start">
              <div>
                <p className="text-[10px] font-black uppercase tracking-widest opacity-80 mb-1">Margem de Contribuição</p>
                <h3 className="text-3xl font-black font-mono">R$ {stats.margemContribuicao.toLocaleString()}</h3>
              </div>
              <Scale className="w-8 h-8 opacity-40" />
           </div>
           <p className="text-xs mt-4 opacity-90 leading-tight">Sobra após pagar os fornecedores de peças. É o que sobra para pagar a equipe e ter lucro.</p>
        </div>

        {/* Card Lucro Líquido */}
        <div className={`bg-card border-2 rounded-3xl p-8 shadow-sm flex flex-col justify-between ${stats.lucroLiquido >= 0 ? 'border-status-success/20' : 'border-status-danger/20'}`}>
           <div className="flex justify-between items-start">
              <div>
                <p className="text-[10px] font-black text-muted-foreground uppercase tracking-widest mb-1">Resultado Final</p>
                <h3 className={`text-2xl font-black font-mono ${stats.lucroLiquido >= 0 ? 'text-status-success' : 'text-status-danger'}`}>
                  R$ {stats.lucroLiquido.toLocaleString()}
                </h3>
              </div>
              {stats.lucroLiquido >= 0 ? <ArrowUpRight className="text-status-success" /> : <ArrowDownRight className="text-status-danger" />}
           </div>
           <div className="mt-4 p-3 bg-secondary/50 rounded-xl">
              <p className="text-[9px] font-bold text-muted-foreground uppercase">Retorno Líquido:</p>
              <p className="text-sm font-black text-foreground">{stats.faturamentoTotal > 0 ? ((stats.lucroLiquido / stats.faturamentoTotal)*100).toFixed(1) : 0}%</p>
           </div>
        </div>
      </div>

      {/* Radar de Indicadores: Cartões de Crédito e Crediários de Fornecedores */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* Radar de Cartões de Crédito */}
        <div className="bg-card border border-border rounded-3xl p-6 shadow-sm space-y-4">
          <div className="flex items-center justify-between border-b border-border/60 pb-3">
            <div className="flex items-center gap-2.5">
              <div className="w-10 h-10 rounded-2xl bg-purple-500/10 text-purple-600 dark:text-purple-400 flex items-center justify-center">
                <CreditCard className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-sm font-bold text-foreground">Cartões de Crédito Empresariais</h3>
                <p className="text-[10px] text-muted-foreground font-semibold">Radar de Utilização & Limite Total</p>
              </div>
            </div>
            <button 
              onClick={() => navigate('/financeiro')}
              className="text-[10px] font-black text-purple-600 dark:text-purple-400 hover:underline uppercase flex items-center gap-1"
            >
              Ver Faturas <ExternalLink className="w-3 h-3" />
            </button>
          </div>

          <div className="grid grid-cols-3 gap-2 text-center">
            <div className="bg-secondary/40 p-3 rounded-2xl border border-border/40">
              <span className="text-[9px] font-black text-muted-foreground uppercase block">Faturas em Aberto</span>
              <span className="text-sm font-black font-mono text-rose-600 dark:text-rose-400">
                R$ {radarCreditos.faturasCartoes.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
              </span>
            </div>
            <div className="bg-secondary/40 p-3 rounded-2xl border border-border/40">
              <span className="text-[9px] font-black text-muted-foreground uppercase block">Limite Concedido</span>
              <span className="text-sm font-black font-mono text-indigo-600 dark:text-indigo-400">
                R$ {radarCreditos.limiteCartoes.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
              </span>
            </div>
            <div className="bg-secondary/40 p-3 rounded-2xl border border-border/40">
              <span className="text-[9px] font-black text-muted-foreground uppercase block">Limite Livre</span>
              <span className="text-sm font-black font-mono text-emerald-600 dark:text-emerald-400">
                R$ {radarCreditos.livreCartoes.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
              </span>
            </div>
          </div>

          {/* Barra de Progresso Cartões */}
          {radarCreditos.limiteCartoes > 0 && (
            <div className="space-y-1 pt-1">
              <div className="flex justify-between text-[10px] font-bold">
                <span className="text-muted-foreground">Uso do Limite de Crédito</span>
                <span className="text-purple-600 dark:text-purple-400">
                  {((radarCreditos.faturasCartoes / radarCreditos.limiteCartoes) * 100).toFixed(0)}% comprometido
                </span>
              </div>
              <div className="h-2 w-full bg-secondary rounded-full overflow-hidden">
                <div 
                  className="h-full bg-purple-600 rounded-full transition-all" 
                  style={{ width: `${Math.min(100, (radarCreditos.faturasCartoes / radarCreditos.limiteCartoes) * 100)}%` }}
                />
              </div>
            </div>
          )}
        </div>

        {/* Radar de Crediário em Fornecedores */}
        <div className="bg-card border border-border rounded-3xl p-6 shadow-sm space-y-4">
          <div className="flex items-center justify-between border-b border-border/60 pb-3">
            <div className="flex items-center gap-2.5">
              <div className="w-10 h-10 rounded-2xl bg-amber-500/10 text-amber-600 dark:text-amber-400 flex items-center justify-center">
                <Truck className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-sm font-bold text-foreground">Crediário de Fornecedores</h3>
                <p className="text-[10px] text-muted-foreground font-semibold">Crédito Direto de Peças & Insumos</p>
              </div>
            </div>
            <button 
              onClick={() => navigate('/cadastros?tab=fornecedores')}
              className="text-[10px] font-black text-amber-600 dark:text-amber-400 hover:underline uppercase flex items-center gap-1"
            >
              Fornecedores <ExternalLink className="w-3 h-3" />
            </button>
          </div>

          <div className="grid grid-cols-3 gap-2 text-center">
            <div className="bg-secondary/40 p-3 rounded-2xl border border-border/40">
              <span className="text-[9px] font-black text-muted-foreground uppercase block">Crediário em Uso</span>
              <span className="text-sm font-black font-mono text-amber-600 dark:text-amber-400">
                R$ {radarCreditos.usoCrediario.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
              </span>
            </div>
            <div className="bg-secondary/40 p-3 rounded-2xl border border-border/40">
              <span className="text-[9px] font-black text-muted-foreground uppercase block">Limite Concedido</span>
              <span className="text-sm font-black font-mono text-slate-700 dark:text-slate-300">
                R$ {radarCreditos.limiteCrediario.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
              </span>
            </div>
            <div className="bg-secondary/40 p-3 rounded-2xl border border-border/40">
              <span className="text-[9px] font-black text-muted-foreground uppercase block">Saldo Livre</span>
              <span className="text-sm font-black font-mono text-emerald-600 dark:text-emerald-400">
                R$ {radarCreditos.livreCrediario.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
              </span>
            </div>
          </div>

          {/* Barra de Progresso Crediário */}
          {radarCreditos.limiteCrediario > 0 && (
            <div className="space-y-1 pt-1">
              <div className="flex justify-between text-[10px] font-bold">
                <span className="text-muted-foreground">Uso do Crediário Concedido</span>
                <span className="text-amber-600 dark:text-amber-400">
                  {((radarCreditos.usoCrediario / radarCreditos.limiteCrediario) * 100).toFixed(0)}% comprometido
                </span>
              </div>
              <div className="h-2 w-full bg-secondary rounded-full overflow-hidden">
                <div 
                  className="h-full bg-amber-500 rounded-full transition-all" 
                  style={{ width: `${Math.min(100, (radarCreditos.usoCrediario / radarCreditos.limiteCrediario) * 100)}%` }}
                />
              </div>
            </div>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Mix de Faturamento */}
        <div className="bg-card border border-border rounded-3xl p-8 shadow-sm">
          <h3 className="text-sm font-bold text-foreground mb-8">Mix de Faturamento</h3>
          <div className="flex items-center gap-8">
            <div className="h-[200px] w-1/2">
              <ResponsiveContainer width="100%" height="100%">
                <RePie>
                  <Pie data={chartData} cx="50%" cy="50%" innerRadius={60} outerRadius={80} paddingAngle={5} dataKey="value">
                    {chartData.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={entry.color} />
                    ))}
                  </Pie>
                  <Tooltip />
                </RePie>
              </ResponsiveContainer>
            </div>
            <div className="flex-1 space-y-4">
               {chartData.map(c => (
                 <div key={c.name}>
                    <div className="flex justify-between text-xs font-bold mb-1">
                       <span className="text-muted-foreground">{c.name}</span>
                       <span className="text-foreground">R$ {c.value.toLocaleString()}</span>
                    </div>
                    <div className="h-1.5 bg-secondary rounded-full overflow-hidden">
                       <div className="h-full" style={{ background: c.color, width: `${(c.value / (stats.faturamentoTotal || 1)) * 100}%` }} />
                    </div>
                 </div>
               ))}
            </div>
          </div>
        </div>

        {/* Eficiência Financeira */}
        <div className="bg-card border border-border rounded-3xl p-8 shadow-sm">
           <h3 className="text-sm font-bold text-foreground mb-6">Eficiência Financeira</h3>
           <div className="space-y-6">
              <div className="flex items-center justify-between">
                 <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-xl bg-orange-500/10 flex items-center justify-center text-orange-600"><DollarSign className="w-5 h-5" /></div>
                    <div>
                       <p className="text-xs font-bold text-foreground">Custo de Mercadoria (CMV)</p>
                       <p className="text-[10px] text-muted-foreground">Impacto das peças na receita</p>
                    </div>
                 </div>
                 <span className="text-sm font-black text-foreground">{stats.faturamentoTotal > 0 ? ((stats.custoPecas / stats.faturamentoTotal) * 100).toFixed(1) : 0}%</span>
              </div>

              <div className="flex items-center justify-between">
                 <div className="flex items-center gap-3">
                   <div className="w-10 h-10 rounded-xl bg-blue-500/10 flex items-center justify-center text-blue-600"><Calculator className="w-5 h-5" /></div>
                   <div>
                      <p className="text-xs font-bold text-foreground">Impacto Custo Fixo</p>
                      <p className="text-[10px] text-muted-foreground">Peso da estrutura</p>
                   </div>
                 </div>
                 <span className="text-sm font-black text-foreground">{stats.faturamentoTotal > 0 ? ((stats.despesasFixas / stats.faturamentoTotal) * 100).toFixed(1) : 0}%</span>
              </div>
           </div>
        </div>
      </div>

      {/* Gráfico Cascata DRE Gerencial no Intelligence Hub */}
      <div className="bg-card border border-border rounded-3xl p-8 shadow-sm">
        <div className="flex items-center justify-between mb-6">
          <div>
            <span className="px-2.5 py-0.5 bg-primary/10 text-primary text-[10px] font-black uppercase rounded-full">Intelligence Hub</span>
            <h3 className="text-base font-black text-foreground mt-1 flex items-center gap-2">
              <BarChart3 className="w-4 h-4 text-primary" /> Cascatas do DRE Gerencial
            </h3>
          </div>
          <button 
            onClick={() => navigate('/financeiro')} 
            className="text-xs font-black text-primary hover:underline uppercase flex items-center gap-1"
          >
            Abrir DRE Completa <ExternalLink className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="h-[220px]">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={[
              { name: '1. Receita Bruta', valor: stats.faturamentoTotal, fill: '#10b981' },
              { name: '2. CMV Peças', valor: -stats.custoPecas, fill: '#f43f5e' },
              { name: '3. Margem Contrib.', valor: stats.margemContribuicao, fill: '#3b82f6' },
              { name: '4. Despesas Fixas', valor: -stats.despesasFixas, fill: '#f59e0b' },
              { name: '5. Lucro Líquido', valor: stats.lucroLiquido, fill: stats.lucroLiquido >= 0 ? '#10b981' : '#ef4444' }
            ]}>
              <XAxis dataKey="name" tick={{ fontSize: 10, fill: 'hsl(var(--muted-foreground))' }} axisLine={false} tickLine={false} />
              <YAxis hide />
              <Tooltip 
                formatter={(val: number) => [`R$ ${Math.abs(val).toLocaleString()}`, 'Valor']}
                contentStyle={{ background: 'hsl(var(--card))', border: '1px solid hsl(var(--border))', borderRadius: 12 }} 
              />
              <Bar dataKey="valor" radius={[8, 8, 0, 0]}>
                {[
                  { fill: '#10b981' },
                  { fill: '#f43f5e' },
                  { fill: '#3b82f6' },
                  { fill: '#f59e0b' },
                  { fill: stats.lucroLiquido >= 0 ? '#10b981' : '#ef4444' }
                ].map((entry, index) => (
                  <Cell key={`cell-${index}`} fill={entry.fill} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>
    </div>
  );
}