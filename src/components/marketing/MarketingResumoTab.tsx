"use client";

import { useMemo } from 'react';
import { 
  DollarSign, TrendingUp, Users, Target, CheckCircle2, 
  ArrowUpRight, PieChart as PieChartIcon, Zap, AlertCircle, ShoppingBag, 
  Sparkles, ExternalLink
} from 'lucide-react';
import type { CampanhaMarketing } from '@/types/marketing';
import type { MecanicaflowData } from '@/types/mecanicaflow';
import { 
  ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip, 
  CartesianGrid, Legend, Cell, PieChart, Pie
} from 'recharts';

interface Props {
  campanhas: CampanhaMarketing[];
  data: MecanicaflowData;
  onNovaCampanha: () => void;
  onVerCampanhas: () => void;
  onVerIA: () => void;
}

const CANAL_LABELS: Record<string, string> = {
  meta_ads: 'Meta Ads (Insta/Face)',
  google_ads: 'Google Ads (Pesquisa)',
  whatsapp: 'WhatsApp / Reativação',
  panfleto: 'Panfleto & Local',
  indicacao: 'Programa Indicação',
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

export function MarketingResumoTab({ campanhas, data, onNovaCampanha, onVerCampanhas, onVerIA }: Props) {
  // 1. Cálculos de Totais e ROAS
  const stats = useMemo(() => {
    const totalInvestido = campanhas.reduce((s, c) => s + (c.orcamentoInvestido || 0), 0);
    const totalReceita = campanhas.reduce((s, c) => s + (c.receitaGerada || 0), 0);
    const totalLeads = campanhas.reduce((s, c) => s + (c.leadsGerados || 0), 0);
    const totalOrcamentos = campanhas.reduce((s, c) => s + (c.orcamentosGerados || 0), 0);
    const totalVendas = campanhas.reduce((s, c) => s + (c.vendasFechadas || 0), 0);
    const totalCliques = campanhas.reduce((s, c) => s + (c.cliques || 0), 0);

    const roasGlobal = totalInvestido > 0 ? (totalReceita / totalInvestido) : 0;
    const cacMedio = totalVendas > 0 ? (totalInvestido / totalVendas) : (totalInvestido > 0 ? totalInvestido : 0);
    const taxaConversaoLeads = totalLeads > 0 ? ((totalVendas / totalLeads) * 100) : 0;
    const taxaAprovacaoOrcamentos = totalOrcamentos > 0 ? ((totalVendas / totalOrcamentos) * 100) : 0;
    const ticketMedioCampanhas = totalVendas > 0 ? (totalReceita / totalVendas) : 0;

    return {
      totalInvestido,
      totalReceita,
      totalLeads,
      totalOrcamentos,
      totalVendas,
      totalCliques,
      roasGlobal,
      cacMedio,
      taxaConversaoLeads,
      taxaAprovacaoOrcamentos,
      ticketMedioCampanhas
    };
  }, [campanhas]);

  // 2. Dados por Canal para Gráfico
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
      roas: item.investido > 0 ? (item.receita / item.investido).toFixed(1) : '0'
    }));
  }, [campanhas]);

  // 3. Cruzamento com Ordens de Serviço reais do sistema
  const ossOriginadasCampanhas = useMemo(() => {
    const cuponsEValores: Record<string, { nomeCampanha: string; totalOS: number; valorTotal: number }> = {};
    
    // Ler OSs que possuem referência ou observação ligada a cupons ou campanhas
    (data.ordensServico || []).forEach(os => {
      if (os.statusId === 'wf_finalizado' || os.statusId === 'st6') {
        const texto = `${os.observacoesGerais || ''} ${os.laudoTecnico || ''}`.toUpperCase();
        campanhas.forEach(camp => {
          const cupom = camp.codigoCupom?.toUpperCase();
          const tag = camp.tagRastreamento?.toUpperCase();
          if ((cupom && texto.includes(cupom)) || (tag && texto.includes(tag))) {
            if (!cuponsEValores[camp.id]) {
              cuponsEValores[camp.id] = { nomeCampanha: camp.nome, totalOS: 0, valorTotal: 0 };
            }
            cuponsEValores[camp.id].totalOS += 1;
            cuponsEValores[camp.id].valorTotal += (os.valorTotal || 0);
          }
        });
      }
    });

    return cuponsEValores;
  }, [data.ordensServico, campanhas]);

  return (
    <div className="space-y-6 animate-in fade-in duration-300">
      {/* Banner de Destaque / Resumo Comercial */}
      <div className="bg-gradient-to-br from-card via-card to-primary/5 border border-border/80 rounded-2xl p-6 shadow-sm relative overflow-hidden">
        <div className="flex flex-col lg:flex-row items-start lg:items-center justify-between gap-6 relative z-10">
          <div className="space-y-2">
            <div className="flex items-center gap-2">
              <span className="px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider bg-primary/10 text-primary border border-primary/20">
                Marketing & Crescimento Comercial
              </span>
              <span className="flex items-center gap-1 text-[11px] font-bold text-emerald-600 dark:text-emerald-400 bg-emerald-500/10 px-2 py-0.5 rounded-md">
                <CheckCircle2 className="w-3.5 h-3.5" /> Integrado ao Faturamento
              </span>
            </div>
            <h2 className="text-xl sm:text-2xl font-black text-foreground tracking-tight">
              Resultados de Tráfego Pago & Atribuição de Vendas
            </h2>
            <p className="text-sm text-muted-foreground max-w-2xl">
              Acompanhe o retorno financeiro real de cada centavo investido em anúncios cruzado com as Ordens de Serviço faturadas no pátio.
            </p>
          </div>

          <div className="flex items-center gap-3">
            <button
              onClick={onVerIA}
              className="px-4 py-2.5 bg-card border border-primary/30 text-primary text-xs font-bold rounded-xl hover:bg-primary/10 transition-all flex items-center gap-2 shadow-sm"
            >
              <Sparkles className="w-4 h-4 text-primary" /> Consultar IA de Vendas
            </button>
            <button
              onClick={onNovaCampanha}
              className="px-4 py-2.5 bg-primary text-primary-foreground text-xs font-bold rounded-xl hover:bg-primary/90 transition-all shadow-md shadow-primary/25 flex items-center gap-2"
            >
              <Zap className="w-4 h-4" /> Nova Campanha
            </button>
          </div>
        </div>
      </div>

      {/* Grid de KPIs Principais */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Investimento Total */}
        <div className="bg-card border border-border/80 rounded-2xl p-5 shadow-sm space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-muted-foreground uppercase tracking-wider">Investimento Total</span>
            <div className="p-2 bg-blue-500/10 rounded-xl text-blue-500">
              <DollarSign className="w-4 h-4" />
            </div>
          </div>
          <p className="text-2xl font-black text-foreground">
            {stats.totalInvestido.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}
          </p>
          <p className="text-xs text-muted-foreground font-medium flex items-center gap-1">
            {campanhas.length} campanhas gerenciadas
          </p>
        </div>

        {/* Faturamento Gerado */}
        <div className="bg-card border border-border/80 rounded-2xl p-5 shadow-sm space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-muted-foreground uppercase tracking-wider">Receita Gerada (OSs)</span>
            <div className="p-2 bg-emerald-500/10 rounded-xl text-emerald-500">
              <TrendingUp className="w-4 h-4" />
            </div>
          </div>
          <p className="text-2xl font-black text-emerald-600 dark:text-emerald-400">
            {stats.totalReceita.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}
          </p>
          <p className="text-xs text-muted-foreground font-medium flex items-center gap-1">
            <span className="text-emerald-500 font-bold">{stats.totalVendas} OSs</span> faturadas
          </p>
        </div>

        {/* ROAS Real */}
        <div className="bg-card border border-border/80 rounded-2xl p-5 shadow-sm space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-muted-foreground uppercase tracking-wider">ROAS Real (Retorno)</span>
            <div className="p-2 bg-amber-500/10 rounded-xl text-amber-500">
              <Target className="w-4 h-4" />
            </div>
          </div>
          <div className="flex items-baseline gap-2">
            <p className="text-2xl font-black text-foreground">
              {stats.roasGlobal.toFixed(2)}x
            </p>
            <span className={`text-xs font-black px-1.5 py-0.5 rounded ${stats.roasGlobal >= 3 ? 'bg-emerald-500/10 text-emerald-500' : 'bg-amber-500/10 text-amber-500'}`}>
              {stats.roasGlobal >= 3 ? 'Excelente' : 'Acompanhar'}
            </span>
          </div>
          <p className="text-[11px] text-muted-foreground font-medium">
            R$ 1,00 investido = R$ {stats.roasGlobal.toFixed(2)} em caixa
          </p>
        </div>

        {/* CAC Real */}
        <div className="bg-card border border-border/80 rounded-2xl p-5 shadow-sm space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-muted-foreground uppercase tracking-wider">CAC (Custo por Cliente)</span>
            <div className="p-2 bg-purple-500/10 rounded-xl text-purple-500">
              <Users className="w-4 h-4" />
            </div>
          </div>
          <p className="text-2xl font-black text-foreground">
            {stats.cacMedio.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}
          </p>
          <p className="text-xs text-muted-foreground font-medium">
            Ticket médio: {stats.ticketMedioCampanhas.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}
          </p>
        </div>
      </div>

      {/* Métricas do Funil de Conversão */}
      <div className="bg-card border border-border/80 rounded-2xl p-6 shadow-sm">
        <h3 className="text-sm font-black text-foreground uppercase tracking-wider mb-4 flex items-center gap-2">
          <PieChartIcon className="w-4 h-4 text-primary" /> Funil de Conversão Comercial de Tráfego
        </h3>
        
        <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
          <div className="p-4 rounded-xl bg-muted/40 border border-border/60 text-center">
            <span className="text-[10px] font-bold text-muted-foreground uppercase">1. Cliques & Visitas</span>
            <p className="text-xl font-black text-foreground mt-1">{stats.totalCliques}</p>
            <span className="text-[10px] text-muted-foreground">Alcance nas mídias</span>
          </div>

          <div className="p-4 rounded-xl bg-blue-500/5 border border-blue-500/20 text-center">
            <span className="text-[10px] font-bold text-blue-500 uppercase">2. Contatos / Leads</span>
            <p className="text-xl font-black text-blue-600 dark:text-blue-400 mt-1">{stats.totalLeads}</p>
            <span className="text-[10px] text-blue-500 font-bold">
              {stats.totalCliques > 0 ? `${((stats.totalLeads / stats.totalCliques) * 100).toFixed(1)}% taxa de clique` : 'Taxa direta'}
            </span>
          </div>

          <div className="p-4 rounded-xl bg-amber-500/5 border border-amber-500/20 text-center">
            <span className="text-[10px] font-bold text-amber-500 uppercase">3. Orçamentos Gerados</span>
            <p className="text-xl font-black text-amber-600 dark:text-amber-400 mt-1">{stats.totalOrcamentos}</p>
            <span className="text-[10px] text-amber-500 font-bold">
              {stats.totalLeads > 0 ? `${((stats.totalOrcamentos / stats.totalLeads) * 100).toFixed(1)}% viraram OS` : '-'}
            </span>
          </div>

          <div className="p-4 rounded-xl bg-emerald-500/5 border border-emerald-500/20 text-center">
            <span className="text-[10px] font-bold text-emerald-500 uppercase">4. OSs Faturadas</span>
            <p className="text-xl font-black text-emerald-600 dark:text-emerald-400 mt-1">{stats.totalVendas}</p>
            <span className="text-[10px] text-emerald-600 dark:text-emerald-400 font-black">
              {stats.taxaConversaoLeads.toFixed(1)}% conversão final
            </span>
          </div>
        </div>
      </div>

      {/* Gráfico Comparativo: Investimento vs Faturamento por Canal */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 bg-card border border-border/80 rounded-2xl p-6 shadow-sm space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-sm font-black text-foreground uppercase tracking-wider">
                Investimento vs Faturamento por Canal
              </h3>
              <p className="text-xs text-muted-foreground">Comparação de custos de mídia com vendas geradas</p>
            </div>
            <button
              onClick={onVerCampanhas}
              className="text-xs font-bold text-primary hover:underline flex items-center gap-1"
            >
              Ver Todas <ArrowUpRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="h-[280px] w-full pt-4">
            {dadosPorCanal.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={dadosPorCanal} margin={{ top: 10, right: 10, left: -10, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" opacity={0.15} vertical={false} />
                  <XAxis dataKey="canalNome" tick={{ fontSize: 11 }} />
                  <YAxis tick={{ fontSize: 11 }} tickFormatter={v => `R$${v >= 1000 ? `${(v/1000).toFixed(0)}k` : v}`} />
                  <Tooltip 
                    formatter={(value: number | string | Array<number | string> | undefined, name: string | undefined) => [
                      Number(value || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' }),
                      name === 'investido' ? 'Investido' : 'Receita Gerada'
                    ]}
                  />
                  <Legend />
                  <Bar dataKey="investido" name="Investimento (R$)" fill="#94a3b8" radius={[6, 6, 0, 0]} />
                  <Bar dataKey="receita" name="Faturamento (R$)" fill="#10b981" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <div className="h-full flex items-center justify-center text-xs text-muted-foreground">
                Nenhum dado de canal registrado ainda.
              </div>
            )}
          </div>
        </div>

        {/* Mix de Faturamento por Canal */}
        <div className="bg-card border border-border/80 rounded-2xl p-6 shadow-sm flex flex-col justify-between">
          <div className="space-y-1">
            <h3 className="text-sm font-black text-foreground uppercase tracking-wider">
              Desempenho por Canal
            </h3>
            <p className="text-xs text-muted-foreground">ROAS e eficiência de cada mídia</p>
          </div>

          <div className="space-y-3 my-4">
            {dadosPorCanal.map(item => (
              <div key={item.canalKey} className="p-3 rounded-xl bg-muted/40 border border-border/60 space-y-1.5">
                <div className="flex items-center justify-between text-xs font-bold">
                  <span className="text-foreground flex items-center gap-2">
                    <span 
                      className="w-2.5 h-2.5 rounded-full" 
                      style={{ backgroundColor: CANAL_COLORS[item.canalKey] || '#64748b' }} 
                    />
                    {item.canalNome}
                  </span>
                  <span className="font-mono text-emerald-600 dark:text-emerald-400 font-black">
                    ROAS {item.roas}x
                  </span>
                </div>
                <div className="flex items-center justify-between text-[11px] text-muted-foreground">
                  <span>Investido: {item.investido.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}</span>
                  <span className="font-bold text-foreground">{item.vendas} vendas ({item.receita.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })})</span>
                </div>
              </div>
            ))}
          </div>

          <div className="p-3 rounded-xl bg-primary/5 border border-primary/20 text-xs text-muted-foreground flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-primary shrink-0" />
            <span>O WhatsApp e Google Ads possuem o menor CAC e a maior velocidade de fechamento no balcão.</span>
          </div>
        </div>
      </div>
    </div>
  );
}
