"use client";

import { useMemo } from 'react';
import { useApp } from '@/contexts/AppContext';
import { useNavigate } from 'react-router-dom';
import { 
  Megaphone, Target, DollarSign, TrendingUp, Users, 
  ArrowUpRight, Zap, ExternalLink, MousePointerClick, 
  CheckCircle2, ShoppingCart, MessageSquare, Flame
} from 'lucide-react';
import { 
  ResponsiveContainer, BarChart, Bar, XAxis, YAxis, 
  Tooltip, CartesianGrid, Cell, PieChart, Pie 
} from 'recharts';
import type { CampanhaMarketing } from '@/types/marketing';

const CANAL_LABELS: Record<string, string> = {
  meta_ads: 'Meta Ads (Insta/Face)',
  google_ads: 'Google Ads (Pesquisa)',
  whatsapp: 'WhatsApp / Reativação',
  panfleto: 'Panfletagem & Local',
  indicacao: 'Programa de Indicação',
  outro: 'Outro'
};

const CANAL_COLORS: Record<string, string> = {
  meta_ads: '#3b82f6',
  google_ads: '#ea4335',
  whatsapp: '#22c55e',
  panfleto: '#f59e0b',
  indicacao: '#8b5cf6',
  outro: '#64748b'
};

export function MarketingRadarTab() {
  const { data } = useApp();
  const navigate = useNavigate();

  const campanhas: CampanhaMarketing[] = useMemo(() => {
    return Array.isArray(data.campanhasMarketing) ? data.campanhasMarketing : [];
  }, [data.campanhasMarketing]);

  // Métricas Consolidadas de Marketing
  const stats = useMemo(() => {
    const totalInvestido = campanhas.reduce((s, c) => s + (c.orcamentoInvestido || 0), 0);
    const totalReceita = campanhas.reduce((s, c) => s + (c.receitaGerada || 0), 0);
    const totalLeads = campanhas.reduce((s, c) => s + (c.leadsGerados || 0), 0);
    const totalOrcamentos = campanhas.reduce((s, c) => s + (c.orcamentosGerados || 0), 0);
    const totalVendas = campanhas.reduce((s, c) => s + (c.vendasFechadas || 0), 0);
    const totalCliques = campanhas.reduce((s, c) => s + (c.cliques || 0), 0);

    const roasGlobal = totalInvestido > 0 ? (totalReceita / totalInvestido) : 0;
    const cacMedio = totalVendas > 0 ? (totalInvestido / totalVendas) : 0;
    const cpl = totalLeads > 0 ? (totalInvestido / totalLeads) : 0;
    const taxaConversaoLeadVenda = totalLeads > 0 ? ((totalVendas / totalLeads) * 100) : 0;
    const taxaAprovacaoOrcamentos = totalOrcamentos > 0 ? ((totalVendas / totalOrcamentos) * 100) : 0;
    const lucroBrutoCampanhas = totalReceita - totalInvestido;

    const campanhasAtivas = campanhas.filter(c => c.status === 'ativa');

    return {
      totalInvestido,
      totalReceita,
      totalLeads,
      totalOrcamentos,
      totalVendas,
      totalCliques,
      roasGlobal,
      cacMedio,
      cpl,
      taxaConversaoLeadVenda,
      taxaAprovacaoOrcamentos,
      lucroBrutoCampanhas,
      campanhasAtivasCount: campanhasAtivas.length,
      campanhasAtivas
    };
  }, [campanhas]);

  // Dados por Canal
  const dadosPorCanal = useMemo(() => {
    const porCanal: Record<string, { canalKey: string; canalNome: string; investido: number; receita: number; vendas: number; leads: number }> = {};
    
    campanhas.forEach(c => {
      const k = c.canal || 'outro';
      if (!porCanal[k]) {
        porCanal[k] = {
          canalKey: k,
          canalNome: CANAL_LABELS[k] || k,
          investido: 0,
          receita: 0,
          vendas: 0,
          leads: 0
        };
      }
      porCanal[k].investido += c.orcamentoInvestido || 0;
      porCanal[k].receita += c.receitaGerada || 0;
      porCanal[k].vendas += c.vendasFechadas || 0;
      porCanal[k].leads += c.leadsGerados || 0;
    });

    return Object.values(porCanal).map(item => ({
      ...item,
      roas: item.investido > 0 ? Number((item.receita / item.investido).toFixed(1)) : 0
    }));
  }, [campanhas]);

  // Funil de Conversão
  const funilEtapas = [
    { label: 'Cliques / Visitas', valor: stats.totalCliques, cor: 'bg-blue-500' },
    { label: 'Leads / Contatos WhatsApp', valor: stats.totalLeads, cor: 'bg-emerald-500' },
    { label: 'Orçamentos Criados', valor: stats.totalOrcamentos, cor: 'bg-amber-500' },
    { label: 'Vendas / OSs Faturadas', valor: stats.totalVendas, cor: 'bg-primary' },
  ];

  return (
    <div className="space-y-6 animate-in fade-in duration-500">
      
      {/* 1. CARDS DE KPIS PRINCIPAIS */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* ROAS Global */}
        <div className="bg-card border border-border rounded-3xl p-6 shadow-sm flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-black uppercase tracking-wider text-muted-foreground">ROAS Global (Retorno)</span>
            <div className="w-8 h-8 rounded-xl bg-emerald-500/10 text-emerald-500 flex items-center justify-center">
              <TrendingUp className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-4">
            <div className="text-3xl font-black text-foreground font-mono">
              {stats.roasGlobal > 0 ? `${stats.roasGlobal.toFixed(1)}x` : '—'}
            </div>
            <p className="text-[11px] text-muted-foreground mt-1">
              {stats.roasGlobal > 0 
                ? `Para cada R$ 1 investido, voltam R$ ${stats.roasGlobal.toFixed(2)}`
                : 'Acompanhe o retorno sobre anúncios'
              }
            </p>
          </div>
        </div>

        {/* CAC Médio */}
        <div className="bg-card border border-border rounded-3xl p-6 shadow-sm flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-black uppercase tracking-wider text-muted-foreground">CAC Médio (Custo Aquisição)</span>
            <div className="w-8 h-8 rounded-xl bg-blue-500/10 text-blue-500 flex items-center justify-center">
              <Users className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-4">
            <div className="text-3xl font-black text-foreground font-mono">
              {stats.cacMedio > 0 ? `R$ ${stats.cacMedio.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}` : '—'}
            </div>
            <p className="text-[11px] text-muted-foreground mt-1">
              {stats.totalVendas > 0 ? `Com base em ${stats.totalVendas} clientes adquiridos` : 'Custo médio por venda fechada'}
            </p>
          </div>
        </div>

        {/* Total Investido */}
        <div className="bg-card border border-border rounded-3xl p-6 shadow-sm flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-black uppercase tracking-wider text-muted-foreground">Investimento em Tráfego</span>
            <div className="w-8 h-8 rounded-xl bg-amber-500/10 text-amber-500 flex items-center justify-center">
              <DollarSign className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-4">
            <div className="text-3xl font-black text-foreground font-mono">
              R$ {stats.totalInvestido.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
            </div>
            <p className="text-[11px] text-muted-foreground mt-1">
              {stats.campanhasAtivasCount} {stats.campanhasAtivasCount === 1 ? 'campanha ativa' : 'campanhas ativas'}
            </p>
          </div>
        </div>

        {/* Receita Gerada */}
        <div className="bg-card border border-border rounded-3xl p-6 shadow-sm flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-black uppercase tracking-wider text-muted-foreground">Receita Atraída</span>
            <div className="w-8 h-8 rounded-xl bg-primary/10 text-primary flex items-center justify-center">
              <ShoppingCart className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-4">
            <div className="text-3xl font-black text-primary font-mono">
              R$ {stats.totalReceita.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
            </div>
            <p className="text-[11px] text-emerald-600 dark:text-emerald-400 font-bold mt-1">
              {stats.lucroBrutoCampanhas > 0 
                ? `+ R$ ${stats.lucroBrutoCampanhas.toLocaleString('pt-BR', { minimumFractionDigits: 2 })} de lucro bruto`
                : 'Faturamento direto das campanhas'
              }
            </p>
          </div>
        </div>
      </div>

      {/* 2. GRÁFICOS: COMPARATIVO POR CANAL E FUNIL */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        
        {/* Desempenho por Canal */}
        <div className="bg-card border border-border rounded-3xl p-6 shadow-sm flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-4">
              <div>
                <h3 className="text-sm font-bold text-foreground flex items-center gap-2">
                  <Megaphone className="w-4 h-4 text-primary" /> Eficiência por Canal de Aquisição
                </h3>
                <p className="text-xs text-muted-foreground">Comparação entre investimento e receita gerada</p>
              </div>
            </div>

            {dadosPorCanal.length > 0 ? (
              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={dadosPorCanal} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" opacity={0.15} vertical={false} />
                    <XAxis dataKey="canalNome" tick={{ fontSize: 11 }} tickLine={false} />
                    <YAxis tick={{ fontSize: 11 }} tickLine={false} tickFormatter={(val) => `R$ ${val}`} />
                    <Tooltip 
                      formatter={(val: number, name: string) => [
                        `R$ ${Number(val).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}`,
                        name === 'investido' ? 'Investido' : 'Receita Gerada'
                      ]}
                      contentStyle={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)', borderRadius: '12px' }}
                    />
                    <Bar dataKey="investido" fill="#94a3b8" name="investido" radius={[4, 4, 0, 0]} />
                    <Bar dataKey="receita" fill="#f97316" name="receita" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            ) : (
              <div className="h-64 flex flex-col items-center justify-center text-center p-6 border border-dashed border-border rounded-2xl">
                <Megaphone className="w-8 h-8 text-muted-foreground/40 mb-2" />
                <p className="text-xs font-bold text-muted-foreground">Nenhuma campanha cadastrada ainda</p>
                <p className="text-[11px] text-muted-foreground/70 mt-1 max-w-xs">
                  Cadastre suas primeiras ações no módulo de Marketing para visualizar os gráficos de ROI por canal.
                </p>
              </div>
            )}
          </div>

          <div className="mt-4 pt-4 border-t border-border flex items-center justify-between">
            <span className="text-xs text-muted-foreground">Deseja gerenciar canais e anúncios?</span>
            <button
              onClick={() => navigate('/marketing')}
              className="text-xs font-bold text-primary hover:underline inline-flex items-center gap-1"
            >
              Abrir Gestão de Marketing <ArrowUpRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* Funil de Aquisição de Clientes */}
        <div className="bg-card border border-border rounded-3xl p-6 shadow-sm flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-4">
              <div>
                <h3 className="text-sm font-bold text-foreground flex items-center gap-2">
                  <Target className="w-4 h-4 text-primary" /> Funil de Conversão de Tráfego
                </h3>
                <p className="text-xs text-muted-foreground">Do primeiro clique até o faturamento no pátio</p>
              </div>
              <span className="text-xs font-black px-2.5 py-1 rounded-full bg-primary/10 text-primary">
                Conversão: {stats.taxaConversaoLeadVenda.toFixed(1)}%
              </span>
            </div>

            <div className="space-y-3 my-2">
              {funilEtapas.map((etapa, idx) => {
                const maxVal = Math.max(...funilEtapas.map(e => e.valor), 1);
                const percent = Math.max(8, (etapa.valor / maxVal) * 100);

                return (
                  <div key={idx} className="space-y-1">
                    <div className="flex justify-between text-xs font-bold">
                      <span className="text-muted-foreground">{etapa.label}</span>
                      <span className="text-foreground font-mono">{etapa.valor.toLocaleString()}</span>
                    </div>
                    <div className="h-3 bg-muted rounded-full overflow-hidden">
                      <div 
                        className={`h-full ${etapa.cor} rounded-full transition-all duration-500`}
                        style={{ width: `${percent}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="mt-4 pt-4 border-t border-border grid grid-cols-2 gap-2 text-center text-xs">
            <div className="p-2.5 rounded-xl bg-muted/40 border border-border/50">
              <span className="text-[10px] uppercase font-bold text-muted-foreground block">Custo por Lead (CPL)</span>
              <span className="text-sm font-black text-foreground font-mono">
                {stats.cpl > 0 ? `R$ ${stats.cpl.toFixed(2)}` : 'R$ 0,00'}
              </span>
            </div>
            <div className="p-2.5 rounded-xl bg-muted/40 border border-border/50">
              <span className="text-[10px] uppercase font-bold text-muted-foreground block">Aprovação de Orçamentos</span>
              <span className="text-sm font-black text-foreground font-mono">
                {stats.taxaAprovacaoOrcamentos.toFixed(1)}%
              </span>
            </div>
          </div>
        </div>

      </div>

      {/* 3. CAMPANHAS EM ANDAMENTO & ATALHO DE AÇÃO */}
      <div className="bg-card border border-border rounded-3xl p-6 shadow-sm space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-sm font-bold text-foreground flex items-center gap-2">
              <Flame className="w-4 h-4 text-orange-500" /> Acompanhamento de Campanhas
            </h3>
            <p className="text-xs text-muted-foreground">Monitoramento em tempo real das ações de tráfego e captação</p>
          </div>
          <button
            onClick={() => navigate('/marketing')}
            className="px-4 py-2 bg-primary text-primary-foreground text-xs font-bold rounded-xl hover:bg-primary/90 transition-all shadow-md shadow-primary/20 flex items-center gap-1.5"
          >
            <Zap className="w-3.5 h-3.5" /> Criar / Gerenciar Campanhas
          </button>
        </div>

        {campanhas.length > 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {campanhas.slice(0, 6).map(camp => {
              const roas = camp.orcamentoInvestido && camp.orcamentoInvestido > 0 
                ? ((camp.receitaGerada || 0) / camp.orcamentoInvestido).toFixed(1) 
                : '0';

              return (
                <div key={camp.id} className="p-4 rounded-2xl bg-muted/30 border border-border/70 space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <span className="text-[9px] font-black uppercase tracking-wider px-2 py-0.5 rounded bg-muted text-muted-foreground">
                        {CANAL_LABELS[camp.canal] || camp.canal}
                      </span>
                      <h4 className="text-xs font-bold text-foreground mt-1 line-clamp-1">
                        {camp.nome}
                      </h4>
                    </div>
                    <span className={`text-[9px] font-bold px-2 py-0.5 rounded-full ${
                      camp.status === 'ativa' ? 'bg-emerald-500/10 text-emerald-500' : 'bg-muted text-muted-foreground'
                    }`}>
                      {camp.status.toUpperCase()}
                    </span>
                  </div>

                  <div className="grid grid-cols-3 gap-1 text-center py-1 bg-background/50 rounded-xl border border-border/40">
                    <div>
                      <span className="text-[9px] text-muted-foreground block font-bold">Investido</span>
                      <span className="text-xs font-mono font-bold text-foreground">R$ {camp.orcamentoInvestido || 0}</span>
                    </div>
                    <div>
                      <span className="text-[9px] text-muted-foreground block font-bold">Receita</span>
                      <span className="text-xs font-mono font-bold text-primary">R$ {camp.receitaGerada || 0}</span>
                    </div>
                    <div>
                      <span className="text-[9px] text-muted-foreground block font-bold">ROAS</span>
                      <span className="text-xs font-mono font-bold text-emerald-600 dark:text-emerald-400">{roas}x</span>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="p-6 text-center border border-dashed border-border rounded-2xl text-xs text-muted-foreground">
            Nenhuma campanha configurada. Acesse o módulo de Marketing para iniciar sua primeira campanha com o apoio da IA.
          </div>
        )}
      </div>

    </div>
  );
}
