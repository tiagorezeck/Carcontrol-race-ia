"use client";

import { useState, useMemo, type ComponentType } from 'react';
import { useApp } from '@/contexts/AppContext';
import {
  BarChart3, TrendingUp, TrendingDown, Wallet,
  PieChart, FileText, ArrowLeftRight,
  LayoutDashboard, Layers, Scale, Wrench,
  Target, DollarSign, Activity, Users, Clock
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { CashFlowTab } from '@/components/financeiro/CashFlowTab';
import { BalancoPatrimonialTab } from '@/components/financeiro/BalancoPatrimonialTab';
import { DRETab } from '@/components/financeiro/DRETab';
import { ManagementDRE } from '@/components/financeiro/ManagementDRE';
import { MetasFinanceirasTab } from '@/components/financeiro/MetasFinanceirasTab';
import { PeriodFilter, getDateRange, type PeriodoPreset } from '@/components/financeiro/PeriodFilter';
import { PieChart as RechartsPie, Pie, Cell, ResponsiveContainer, Tooltip } from 'recharts';

interface Props {
  externalDates?: { inicio: string; fim: string };
}

type Tab = 'resumo' | 'fluxo_caixa' | 'metas' | 'dre' | 'dre_gerencial' | 'balanco';

const FinanceiroPage = ({ externalDates }: Props) => {
  const { data } = useApp();
  const navigate = useNavigate();
  const [tab, setTab] = useState<Tab>('resumo');

  // Estado local para quando acessado diretamente via rota
  const [periodo, setPeriodo] = useState<PeriodoPreset>('mes_atual');
  const [customInicio, setCustomInicio] = useState('');
  const [customFim, setCustomFim] = useState('');
  
  const dateRange = useMemo(() => {
    if (externalDates) return externalDates;
    return getDateRange(periodo, customInicio, customFim);
  }, [externalDates, periodo, customInicio, customFim]);

  const { inicio, fim } = dateRange;

  // --- INDICADORES FINANCEIROS DE PRODUTIVIDADE ---
  const produtividadeMetrics = useMemo(() => {
    const vendasNoPeriodo = (data.vendas || []).filter(v => {
      const d = v.dataVenda || (v as unknown as { data?: string }).data || '';
      return d >= inicio && d <= fim;
    });

    const totalFaturado = vendasNoPeriodo.reduce((s, v) => s + (v.valorTotal || 0), 0);
    const totalMaoDeObra = vendasNoPeriodo.reduce((s, v) => {
      const servicos = (v.servicos || []).reduce((sum, item) => sum + (item.valorTotal || (item.quantidade * item.valorUnitario) || 0), 0);
      return s + servicos;
    }, 0);
    const totalPecas = Math.max(0, totalFaturado - totalMaoDeObra);

    const qtdVendas = vendasNoPeriodo.length;
    const ticketMedioOS = qtdVendas > 0 ? totalFaturado / qtdVendas : 0;
    const valorMedioMaoDeObraOS = qtdVendas > 0 ? totalMaoDeObra / qtdVendas : 0;

    // Dias com faturamento no período
    const diasComVenda = new Set(vendasNoPeriodo.map(v => v.dataVenda || (v as unknown as { data?: string }).data)).size;
    const mediaDiariaFaturamento = diasComVenda > 0 ? totalFaturado / diasComVenda : 0;

    const despesasNoPeriodo = (data.despesas || []).filter(d => {
      const dt = d.dataPagamento || d.dataVencimento || '';
      return dt >= inicio && dt <= fim;
    });
    const totalDespesas = despesasNoPeriodo.reduce((s, d) => s + (d.valor || 0), 0);
    const resultadoOperacional = totalFaturado - totalDespesas;
    const margemOperacional = totalFaturado > 0 ? (resultadoOperacional / totalFaturado) * 100 : 0;

    return {
      totalFaturado,
      totalMaoDeObra,
      totalPecas,
      qtdVendas,
      ticketMedioOS,
      valorMedioMaoDeObraOS,
      diasComVenda,
      mediaDiariaFaturamento,
      totalDespesas,
      resultadoOperacional,
      margemOperacional,
      pctMaoDeObra: totalFaturado > 0 ? (totalMaoDeObra / totalFaturado) * 100 : 0,
      pctPecas: totalFaturado > 0 ? (totalPecas / totalFaturado) * 100 : 0,
    };
  }, [data.vendas, data.despesas, inicio, fim]);

  const mixProdutividade = [
    { name: 'Mão de Obra', value: produtividadeMetrics.totalMaoDeObra, color: '#f97316' },
    { name: 'Peças & Insumos', value: produtividadeMetrics.totalPecas, color: '#3b82f6' },
  ].filter(item => item.value > 0);

  const tabs: { key: Tab; label: string; icon: ComponentType<{ className?: string }> }[] = [
    { key: 'resumo', label: 'Resumo de Produtividade', icon: PieChart },
    { key: 'fluxo_caixa', label: 'FDC - Fluxo de Caixa', icon: ArrowLeftRight },
    { key: 'metas', label: '🎯 Metas & Fechamento', icon: Target },
    { key: 'dre', label: 'DRE Contábil', icon: FileText },
    { key: 'dre_gerencial', label: 'DRE Gerencial', icon: Layers },
    { key: 'balanco', label: 'Balanço Patrimonial', icon: Scale },
  ];

  return (
    <div className="max-w-6xl mx-auto space-y-6">
      {/* Header e Filtro */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="p-2.5 bg-primary/10 rounded-xl glow-orange">
            <BarChart3 className="w-6 h-6 text-primary" />
          </div>
          <div>
            <h1 className="text-xl font-black text-foreground">Gestão Financeira & Operacional</h1>
            {!externalDates && (
              <button 
                onClick={() => navigate('/dashboard?tab=financial')}
                className="text-[10px] font-black text-primary hover:underline uppercase flex items-center gap-1 mt-1"
              >
                <LayoutDashboard className="w-3 h-3" /> Voltar ao Dashboard BI
              </button>
            )}
          </div>
        </div>
        
        {!externalDates && (
          <PeriodFilter 
            periodo={periodo} 
            setPeriodo={setPeriodo} 
            dataInicio={inicio} 
            dataFim={fim} 
            setDataInicio={setCustomInicio} 
            setDataFim={setCustomFim} 
          />
        )}
      </div>

      {/* Abas Mantidas (Resumo, Fluxo de Caixa, DRE Contábil, DRE Gerencial, Balanço) */}
      <div className="flex gap-1 bg-muted rounded-2xl p-1 overflow-x-auto border border-border/50">
        {tabs.map(t => (
          <button 
            key={t.key} 
            onClick={() => setTab(t.key)}
            className={`touch-button flex-1 flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold transition-all whitespace-nowrap ${
              tab === t.key 
                ? 'bg-card text-primary shadow-sm font-black' 
                : 'text-muted-foreground hover:text-foreground'
            }`}
          >
            <t.icon className="w-4 h-4" />
            <span>{t.label}</span>
          </button>
        ))}
      </div>

      {/* ABA: RESUMO DE PRODUTIVIDADE FINANCEIRA */}
      {tab === 'resumo' && (
        <div className="space-y-6 animate-in fade-in duration-300">
          {/* Card Banner Topo */}
          <div className="bg-gradient-to-r from-primary/10 via-card to-card border border-primary/20 rounded-2xl p-5 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="p-3 bg-primary/20 text-primary rounded-xl shrink-0">
                <Activity className="w-6 h-6" />
              </div>
              <div>
                <h2 className="text-base font-bold text-foreground">Indicadores de Produtividade Financeira</h2>
                <p className="text-xs text-muted-foreground">
                  Métricas de desempenho diretamente atreladas à capacidade de faturamento da oficina
                </p>
              </div>
            </div>
            <div className="flex items-center gap-3 bg-secondary/60 px-4 py-2 rounded-xl border border-border text-xs font-mono font-bold">
              <span className="text-muted-foreground">Margem Operacional:</span>
              <span className={produtividadeMetrics.margemOperacional >= 0 ? 'text-emerald-600 dark:text-emerald-400 font-extrabold' : 'text-rose-600 dark:text-rose-400 font-extrabold'}>
                {produtividadeMetrics.margemOperacional.toFixed(1)}%
              </span>
            </div>
          </div>

          {/* Cards Principais de Produtividade */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-card border border-border rounded-2xl p-4 shadow-sm space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-extrabold uppercase tracking-wider text-muted-foreground">Receita Bruta Total</span>
                <div className="p-2 rounded-xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
                  <TrendingUp className="w-4 h-4" />
                </div>
              </div>
              <p className="text-xl font-black font-mono text-emerald-600 dark:text-emerald-400">
                R$ {produtividadeMetrics.totalFaturado.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
              </p>
              <p className="text-[11px] text-muted-foreground border-t border-border/50 pt-2 font-medium">
                {produtividadeMetrics.qtdVendas} {produtividadeMetrics.qtdVendas === 1 ? 'OS / Venda concluída' : 'OSs / Vendas concluídas'}
              </p>
            </div>

            <div className="bg-card border border-border rounded-2xl p-4 shadow-sm space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-extrabold uppercase tracking-wider text-muted-foreground">Ticket Médio por OS</span>
                <div className="p-2 rounded-xl bg-blue-500/10 text-blue-600 dark:text-blue-400">
                  <Target className="w-4 h-4" />
                </div>
              </div>
              <p className="text-xl font-black font-mono text-blue-600 dark:text-blue-400">
                R$ {produtividadeMetrics.ticketMedioOS.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
              </p>
              <p className="text-[11px] text-muted-foreground border-t border-border/50 pt-2 font-medium">
                Faturamento médio por veículo atendido
              </p>
            </div>

            <div className="bg-card border border-border rounded-2xl p-4 shadow-sm space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-extrabold uppercase tracking-wider text-muted-foreground">Mão de Obra por OS</span>
                <div className="p-2 rounded-xl bg-orange-500/10 text-orange-600 dark:text-orange-400">
                  <Wrench className="w-4 h-4" />
                </div>
              </div>
              <p className="text-xl font-black font-mono text-orange-600 dark:text-orange-400">
                R$ {produtividadeMetrics.valorMedioMaoDeObraOS.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
              </p>
              <p className="text-[11px] text-muted-foreground border-t border-border/50 pt-2 font-medium">
                Eficiência da equipe técnica por serviço
              </p>
            </div>

            <div className="bg-card border border-border rounded-2xl p-4 shadow-sm space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-extrabold uppercase tracking-wider text-muted-foreground">Produtividade Diária</span>
                <div className="p-2 rounded-xl bg-purple-500/10 text-purple-600 dark:text-purple-400">
                  <Clock className="w-4 h-4" />
                </div>
              </div>
              <p className="text-xl font-black font-mono text-purple-600 dark:text-purple-400">
                R$ {produtividadeMetrics.mediaDiariaFaturamento.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
              </p>
              <p className="text-[11px] text-muted-foreground border-t border-border/50 pt-2 font-medium">
                Média em {produtividadeMetrics.diasComVenda} {produtividadeMetrics.diasComVenda === 1 ? 'dia faturado' : 'dias faturados'}
              </p>
            </div>
          </div>

          {/* Gráfico Mix de Produtividade + Detalhamento */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Composição do Faturamento: Mão de Obra vs. Peças */}
            <div className="bg-card border border-border rounded-2xl p-6 shadow-sm space-y-4">
              <div className="flex items-center justify-between border-b border-border/60 pb-3">
                <div className="flex items-center gap-2">
                  <Wrench className="w-4 h-4 text-primary" />
                  <h3 className="text-sm font-bold text-foreground">Mix de Produtividade (Mão de Obra vs. Peças)</h3>
                </div>
                <span className="text-[10px] font-black uppercase text-muted-foreground">Composição da OS</span>
              </div>

              {mixProdutividade.length > 0 ? (
                <div className="flex items-center gap-6">
                  <ResponsiveContainer width="45%" height={170}>
                    <RechartsPie>
                      <Pie 
                        data={mixProdutividade} 
                        cx="50%" 
                        cy="50%" 
                        innerRadius={45} 
                        outerRadius={70} 
                        dataKey="value"
                      >
                        {mixProdutividade.map((entry, i) => (
                          <Cell key={i} fill={entry.color} />
                        ))}
                      </Pie>
                      <Tooltip />
                    </RechartsPie>
                  </ResponsiveContainer>

                  <div className="space-y-3 flex-1">
                    <div className="bg-orange-500/10 p-3 rounded-xl border border-orange-500/20">
                      <div className="flex justify-between text-xs font-bold text-orange-600 dark:text-orange-400">
                        <span>Mão de Obra Própria</span>
                        <span className="font-mono">{produtividadeMetrics.pctMaoDeObra.toFixed(1)}%</span>
                      </div>
                      <p className="text-sm font-black font-mono text-foreground mt-0.5">
                        R$ {produtividadeMetrics.totalMaoDeObra.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                      </p>
                    </div>

                    <div className="bg-blue-500/10 p-3 rounded-xl border border-blue-500/20">
                      <div className="flex justify-between text-xs font-bold text-blue-600 dark:text-blue-400">
                        <span>Peças & Insumos</span>
                        <span className="font-mono">{produtividadeMetrics.pctPecas.toFixed(1)}%</span>
                      </div>
                      <p className="text-sm font-black font-mono text-foreground mt-0.5">
                        R$ {produtividadeMetrics.totalPecas.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                      </p>
                    </div>
                  </div>
                </div>
              ) : (
                <p className="text-xs text-muted-foreground text-center py-12">Nenhuma venda registrada no período.</p>
              )}
            </div>

            {/* Resultado Operacional e Eficiência de Custos */}
            <div className="bg-card border border-border rounded-2xl p-6 shadow-sm space-y-4">
              <div className="flex items-center justify-between border-b border-border/60 pb-3">
                <div className="flex items-center gap-2">
                  <DollarSign className="w-4 h-4 text-emerald-500" />
                  <h3 className="text-sm font-bold text-foreground">Eficiência Financeira Operacional</h3>
                </div>
                <span className="text-[10px] font-black uppercase text-muted-foreground">Resultado Líquido</span>
              </div>

              <div className="space-y-3">
                <div className="flex justify-between items-center p-3 bg-secondary/50 rounded-xl border border-border">
                  <div className="flex items-center gap-2">
                    <TrendingUp className="w-4 h-4 text-emerald-500" />
                    <span className="text-xs font-bold text-foreground">Receita Operacional Bruta</span>
                  </div>
                  <span className="text-sm font-black font-mono text-emerald-600 dark:text-emerald-400">
                    R$ {produtividadeMetrics.totalFaturado.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                  </span>
                </div>

                <div className="flex justify-between items-center p-3 bg-secondary/50 rounded-xl border border-border">
                  <div className="flex items-center gap-2">
                    <TrendingDown className="w-4 h-4 text-rose-500" />
                    <span className="text-xs font-bold text-foreground">Despesas & Custos do Período</span>
                  </div>
                  <span className="text-sm font-black font-mono text-rose-600 dark:text-rose-400">
                    - R$ {produtividadeMetrics.totalDespesas.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                  </span>
                </div>

                <div className="flex justify-between items-center p-3.5 bg-primary/10 rounded-xl border border-primary/20">
                  <div className="flex items-center gap-2">
                    <Wallet className="w-4 h-4 text-primary" />
                    <span className="text-xs font-black text-foreground uppercase tracking-wider">Resultado Operacional</span>
                  </div>
                  <span className={`text-base font-black font-mono ${produtividadeMetrics.resultadoOperacional >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'}`}>
                    R$ {produtividadeMetrics.resultadoOperacional.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* OUTRAS ABAS MANTIDAS */}
      {tab === 'fluxo_caixa' && <CashFlowTab periodoInicio={inicio} periodoFim={fim} />}
      {tab === 'metas' && <MetasFinanceirasTab />}
      {tab === 'dre' && <DRETab />}
      {tab === 'dre_gerencial' && <ManagementDRE />}
      {tab === 'balanco' && <BalancoPatrimonialTab />}
    </div>
  );
};

export default FinanceiroPage;
