"use client";

import { useState, useMemo } from 'react';
import { useApp } from '@/contexts/AppContext';
import {
  Target, Plus, CheckCircle2, AlertTriangle, XCircle, TrendingDown,
  TrendingUp, DollarSign, Percent, Calendar, FileText, Printer,
  Layers, ArrowRight, ShieldCheck, Sparkles, Filter, RefreshCw,
  Trash2, Edit3, Eye, Lock, Award, BookOpen, ChevronLeft, ChevronRight
} from 'lucide-react';
import { toast } from 'sonner';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import type { MetaFinanceira, FechamentoMesFinanceiro, ResultadoApuracaoMeta, CategoriaAlvoMeta, TipoAlvoMeta, TipoComparacaoMeta } from '@/types/metasFinanceiras';
import { apurarMetasMes, DEFAULT_METAS_FINANCEIRAS } from '@/lib/metasFinanceirasUtils';
import type { PlanoContaItem } from '@/types/mecanicaflow';

interface MetasFinanceirasTabProps {
  onVoltarParaDRE?: () => void;
}

export function MetasFinanceirasTab({ onVoltarParaDRE }: MetasFinanceirasTabProps) {
  const { data, setData } = useApp();

  // Mês/Ano selecionado para a apuração (padrão: mês atual YYYY-MM)
  const [mesAnoSelecionado, setMesAnoSelecionado] = useState<string>(() => {
    const today = new Date();
    const y = today.getFullYear();
    const m = String(today.getMonth() + 1).padStart(2, '0');
    return `${y}-${m}`;
  });

  const [activeSubTab, setActiveSubTab] = useState<'apuracao' | 'catalogo' | 'historico'>('apuracao');
  const [modalMetaOpen, setModalMetaOpen] = useState(false);
  const [editingMeta, setEditingMeta] = useState<MetaFinanceira | null>(null);
  const [modalRelatorioOpen, setModalRelatorioOpen] = useState(false);
  const [modalFechamentoOpen, setModalFechamentoOpen] = useState(false);
  const [parecerFechamento, setParecerFechamento] = useState('');

  // Metas salvas no contexto ou padrão
  const metasCadastradas: MetaFinanceira[] = useMemo(() => {
    const fromData = data.metasFinanceiras;
    if (Array.isArray(fromData) && fromData.length > 0) {
      return fromData;
    }
    return DEFAULT_METAS_FINANCEIRAS;
  }, [data]);

  // Lista do plano de contas para vinculação
  const planoContas: PlanoContaItem[] = data.planoContas || [];

  // Apuração automática do mês selecionado
  const apuracao = useMemo(() => {
    return apurarMetasMes(mesAnoSelecionado, metasCadastradas, data);
  }, [mesAnoSelecionado, metasCadastradas, data]);

  // Navegação de mês
  const navegarMes = (direcao: 'anterior' | 'proximo') => {
    const [yStr, mStr] = mesAnoSelecionado.split('-');
    let y = parseInt(yStr, 10);
    let m = parseInt(mStr, 10);

    if (direcao === 'anterior') {
      m -= 1;
      if (m < 1) {
        m = 12;
        y -= 1;
      }
    } else {
      m += 1;
      if (m > 12) {
        m = 1;
        y += 1;
      }
    }

    const novoMes = `${y}-${String(m).padStart(2, '0')}`;
    setMesAnoSelecionado(novoMes);
  };

  // Form State para Criação / Edição de Meta
  const [formMeta, setFormMeta] = useState<Partial<MetaFinanceira>>({
    titulo: '',
    categoriaAlvo: 'plano_contas',
    planoContaCodigo: '',
    planoContaNome: '',
    tipoAlvo: 'valor_fixo',
    valorAlvo: 5000,
    tipoComparacao: 'teto_maximo',
    toleranciaPercentual: 5,
    mesVigencia: 'recorrente',
    observacoes: '',
    ativo: true
  });

  const abrirModalNovaMeta = () => {
    setEditingMeta(null);
    setFormMeta({
      titulo: '',
      categoriaAlvo: 'plano_contas',
      planoContaCodigo: '',
      planoContaNome: '',
      tipoAlvo: 'valor_fixo',
      valorAlvo: 5000,
      tipoComparacao: 'teto_maximo',
      toleranciaPercentual: 5,
      mesVigencia: 'recorrente',
      observacoes: '',
      ativo: true
    });
    setModalMetaOpen(true);
  };

  const abrirModalEditarMeta = (meta: MetaFinanceira) => {
    setEditingMeta(meta);
    setFormMeta({ ...meta });
    setModalMetaOpen(true);
  };

  const handleSalvarMeta = () => {
    if (!formMeta.titulo?.trim()) {
      toast.error('Informe o título da meta financeira.');
      return;
    }

    if (formMeta.valorAlvo === undefined || isNaN(Number(formMeta.valorAlvo))) {
      toast.error('Informe um valor alvo válido para a meta.');
      return;
    }

    const metaSalva: MetaFinanceira = {
      id: editingMeta?.id || 'meta_' + Date.now() + '_' + Math.random().toString(36).substring(2, 6),
      titulo: formMeta.titulo.trim(),
      categoriaAlvo: formMeta.categoriaAlvo || 'plano_contas',
      planoContaCodigo: formMeta.planoContaCodigo || '',
      planoContaNome: formMeta.planoContaNome || '',
      tipoAlvo: formMeta.tipoAlvo || 'valor_fixo',
      valorAlvo: Number(formMeta.valorAlvo),
      tipoComparacao: formMeta.tipoComparacao || 'teto_maximo',
      toleranciaPercentual: Number(formMeta.toleranciaPercentual) || 5,
      mesVigencia: formMeta.mesVigencia || 'recorrente',
      observacoes: formMeta.observacoes?.trim() || '',
      ativo: formMeta.ativo !== false,
      criadoEm: editingMeta?.criadoEm || new Date().toISOString().split('T')[0]
    };

    setData(prev => {
      const existing: MetaFinanceira[] = Array.isArray(prev.metasFinanceiras) && prev.metasFinanceiras.length > 0
        ? [...prev.metasFinanceiras]
        : [...DEFAULT_METAS_FINANCEIRAS];

      const idx = existing.findIndex(m => m.id === metaSalva.id);
      if (idx >= 0) {
        existing[idx] = metaSalva;
      } else {
        existing.push(metaSalva);
      }

      return {
        ...prev,
        metasFinanceiras: existing
      };
    });

    toast.success(`Meta "${metaSalva.titulo}" salva com sucesso!`);
    setModalMetaOpen(false);
  };

  const handleExcluirMeta = (id: string) => {
    setData(prev => {
      const existing: MetaFinanceira[] = Array.isArray(prev.metasFinanceiras) && prev.metasFinanceiras.length > 0
        ? [...prev.metasFinanceiras]
        : [...DEFAULT_METAS_FINANCEIRAS];

      return {
        ...prev,
        metasFinanceiras: existing.filter(m => m.id !== id)
      };
    });
    toast.success('Meta removida.');
  };

  const handleToggleAtivo = (id: string, ativoAtual: boolean) => {
    setData(prev => {
      const existing: MetaFinanceira[] = Array.isArray(prev.metasFinanceiras) && prev.metasFinanceiras.length > 0
        ? [...prev.metasFinanceiras]
        : [...DEFAULT_METAS_FINANCEIRAS];

      return {
        ...prev,
        metasFinanceiras: existing.map(m => m.id === id ? { ...m, ativo: !ativoAtual } : m)
      };
    });
  };

  // Salvar Fechamento Oficial do Mês
  const handleGravarFechamento = () => {
    const fechamento: FechamentoMesFinanceiro = {
      id: 'fechamento_' + mesAnoSelecionado + '_' + Date.now(),
      mesAno: mesAnoSelecionado,
      dataFechamento: new Date().toISOString(),
      responsavelNome: data.oficinaConfig?.nome || 'Diretoria Financeira',
      totalReceitas: apuracao.metricasMes.receitaTotal,
      totalDespesas: apuracao.metricasMes.despesaTotal,
      lucroLiquido: apuracao.metricasMes.lucroLiquido,
      margemLucro: apuracao.metricasMes.margemLucro,
      totalMetas: apuracao.totalMetas,
      metasAtingidas: apuracao.metasAtingidas,
      scoreMetasPercentual: apuracao.scoreMetasPercentual,
      resultados: apuracao.resultados,
      statusFechamento: 'fechado',
      parecerDiretoria: parecerFechamento || 'Fechamento do mês apurado e auditado pelo sistema de gestão de metas.'
    };

    setData(prev => {
      const existing = Array.isArray(prev.fechamentosMes) ? [...prev.fechamentosMes] : [];
      const filtered = existing.filter(f => f.mesAno !== mesAnoSelecionado);
      return {
        ...prev,
        fechamentosMes: [fechamento, ...filtered]
      };
    });

    toast.success(`Fechamento oficial de ${mesAnoFormatado(mesAnoSelecionado)} gravado com sucesso!`);
    setModalFechamentoOpen(false);
    setParecerFechamento('');
  };

  // Formatação de data/mês
  const mesAnoFormatado = (str: string) => {
    const [y, m] = str.split('-');
    const date = new Date(parseInt(y, 10), parseInt(m, 10) - 1, 15);
    return date.toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' }).toUpperCase();
  };

  const fmtBRL = (val: number) => {
    return new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(val);
  };

  // KPIs de Status
  const qtdAtingidas = apuracao.resultados.filter(r => r.status === 'atingida').length;
  const qtdAlerta = apuracao.resultados.filter(r => r.status === 'em_alerta').length;
  const qtdNaoAtingidas = apuracao.resultados.filter(r => r.status === 'nao_atingida').length;

  return (
    <div className="space-y-6 animate-in fade-in slide-in-from-bottom-2 duration-300">
      
      {/* BARRA SUPERIOR: SELETOR DE MÊS & AÇÕES */}
      <div className="bg-card border border-border rounded-2xl p-4 shadow-sm flex flex-col md:flex-row items-center justify-between gap-4">
        
        {/* Navegador de Mês */}
        <div className="flex items-center gap-3 w-full md:w-auto justify-between md:justify-start">
          <div className="flex items-center gap-1 bg-secondary/80 p-1 rounded-xl border border-border">
            <button
              onClick={() => navegarMes('anterior')}
              className="p-2 hover:bg-card rounded-lg text-muted-foreground hover:text-foreground transition-all cursor-pointer"
              title="Mês Anterior"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>

            <div className="flex items-center gap-2 px-3">
              <Calendar className="w-4 h-4 text-primary" />
              <span className="text-sm font-black text-foreground tracking-tight font-mono">
                {mesAnoFormatado(mesAnoSelecionado)}
              </span>
            </div>

            <button
              onClick={() => navegarMes('proximo')}
              className="p-2 hover:bg-card rounded-lg text-muted-foreground hover:text-foreground transition-all cursor-pointer"
              title="Próximo Mês"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>

          <input
            type="month"
            value={mesAnoSelecionado}
            onChange={(e) => e.target.value && setMesAnoSelecionado(e.target.value)}
            className="bg-secondary text-foreground text-xs font-bold px-3 py-2 rounded-xl border border-border focus:outline-none focus:ring-1 focus:ring-primary"
          />
        </div>

        {/* Abas Rápidas e Botões de Ação */}
        <div className="flex items-center gap-2 flex-wrap w-full md:w-auto justify-end">
          <div className="flex items-center bg-secondary/60 p-1 rounded-xl border border-border">
            <button
              onClick={() => setActiveSubTab('apuracao')}
              className={`px-3 py-1.5 rounded-lg text-xs font-black transition-all cursor-pointer ${
                activeSubTab === 'apuracao' ? 'bg-card text-foreground shadow-sm' : 'text-muted-foreground hover:text-foreground'
              }`}
            >
              Acompanhamento & Fechamento
            </button>
            <button
              onClick={() => setActiveSubTab('catalogo')}
              className={`px-3 py-1.5 rounded-lg text-xs font-black transition-all cursor-pointer ${
                activeSubTab === 'catalogo' ? 'bg-card text-foreground shadow-sm' : 'text-muted-foreground hover:text-foreground'
              }`}
            >
              Catálogo de Metas ({metasCadastradas.length})
            </button>
          </div>

          <button
            onClick={abrirModalNovaMeta}
            className="flex items-center gap-1.5 px-3.5 py-2 bg-primary text-primary-foreground rounded-xl text-xs font-black hover:opacity-95 transition-all shadow-sm cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Nova Meta</span>
          </button>

          <button
            onClick={() => setModalRelatorioOpen(true)}
            className="flex items-center gap-1.5 px-3.5 py-2 bg-secondary border border-border text-foreground rounded-xl text-xs font-black hover:bg-secondary/80 transition-all cursor-pointer"
          >
            <Printer className="w-3.5 h-3.5 text-primary" />
            <span>Relatório do Mês</span>
          </button>
        </div>
      </div>

      {/* DASHBOARD EXECUTIVO DE METAS DO MÊS */}
      {activeSubTab === 'apuracao' && (
        <div className="space-y-6">
          
          {/* GRID DE KPIS SUPERIORES */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            
            {/* SCORE GERAL */}
            <div className="bg-card border border-border p-4 rounded-2xl shadow-sm flex items-center justify-between">
              <div>
                <span className="text-[10px] font-black uppercase tracking-wider text-muted-foreground">Score do Mês</span>
                <div className="flex items-baseline gap-2 mt-1">
                  <span className={`text-2xl font-black font-mono ${
                    apuracao.scoreMetasPercentual >= 80 ? 'text-emerald-500' :
                    apuracao.scoreMetasPercentual >= 50 ? 'text-amber-500' : 'text-rose-500'
                  }`}>
                    {apuracao.scoreMetasPercentual}%
                  </span>
                  <span className="text-xs font-bold text-muted-foreground">
                    ({qtdAtingidas}/{apuracao.totalMetas} batidas)
                  </span>
                </div>
                <div className="w-32 bg-secondary h-1.5 rounded-full mt-2 overflow-hidden">
                  <div 
                    className={`h-full transition-all duration-500 ${
                      apuracao.scoreMetasPercentual >= 80 ? 'bg-emerald-500' :
                      apuracao.scoreMetasPercentual >= 50 ? 'bg-amber-500' : 'bg-rose-500'
                    }`}
                    style={{ width: `${apuracao.scoreMetasPercentual}%` }}
                  />
                </div>
              </div>
              <div className="w-12 h-12 rounded-xl bg-primary/10 text-primary flex items-center justify-center font-black">
                <Award className="w-6 h-6" />
              </div>
            </div>

            {/* METAS BATIDAS */}
            <div className="bg-card border border-border p-4 rounded-2xl shadow-sm flex items-center justify-between">
              <div>
                <span className="text-[10px] font-black uppercase tracking-wider text-muted-foreground">Metas Atingidas</span>
                <p className="text-2xl font-black text-emerald-600 dark:text-emerald-400 mt-1">
                  {qtdAtingidas} <span className="text-xs font-normal text-muted-foreground">de {apuracao.totalMetas}</span>
                </p>
                <span className="text-[11px] text-emerald-600 dark:text-emerald-400 font-semibold flex items-center gap-1 mt-1">
                  <CheckCircle2 className="w-3 h-3" /> No alvo estipulado
                </span>
              </div>
              <div className="w-12 h-12 rounded-xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
                <CheckCircle2 className="w-6 h-6" />
              </div>
            </div>

            {/* METAS EM ATENÇÃO / NÃO ATINGIDAS */}
            <div className="bg-card border border-border p-4 rounded-2xl shadow-sm flex items-center justify-between">
              <div>
                <span className="text-[10px] font-black uppercase tracking-wider text-muted-foreground">Atenção & Desvios</span>
                <div className="flex items-center gap-2 mt-1">
                  <span className="text-xl font-black text-amber-500">{qtdAlerta} alerta</span>
                  <span className="text-muted-foreground">•</span>
                  <span className="text-xl font-black text-rose-500">{qtdNaoAtingidas} fora</span>
                </div>
                <span className="text-[11px] text-muted-foreground font-semibold block mt-1">
                  Requer ação corretiva
                </span>
              </div>
              <div className="w-12 h-12 rounded-xl bg-amber-500/10 text-amber-500 flex items-center justify-center">
                <AlertTriangle className="w-6 h-6" />
              </div>
            </div>

            {/* FATURAMENTO & RESULTADO */}
            <div className="bg-card border border-border p-4 rounded-2xl shadow-sm flex items-center justify-between">
              <div>
                <span className="text-[10px] font-black uppercase tracking-wider text-muted-foreground">Resultado Líquido do Mês</span>
                <p className={`text-xl font-black font-mono mt-1 ${
                  apuracao.metricasMes.lucroLiquido >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'
                }`}>
                  {fmtBRL(apuracao.metricasMes.lucroLiquido)}
                </p>
                <span className="text-[11px] text-muted-foreground font-mono block mt-1">
                  Receita: {fmtBRL(apuracao.metricasMes.receitaTotal)}
                </span>
              </div>
              <div className="w-12 h-12 rounded-xl bg-primary/10 text-primary flex items-center justify-center">
                <DollarSign className="w-6 h-6" />
              </div>
            </div>

          </div>

          {/* TABELA COMPARATIVA DETALHADA: META VS REAL */}
          <div className="bg-card border border-border rounded-2xl overflow-hidden shadow-sm">
            <div className="p-4 border-b border-border flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-black text-foreground uppercase tracking-wider flex items-center gap-2">
                  <Target className="w-4 h-4 text-primary" />
                  <span>Quadro Comparativo de Metas Financeiras ({mesAnoFormatado(mesAnoSelecionado)})</span>
                </h3>
                <p className="text-xs text-muted-foreground mt-0.5">
                  Comparativo entre o planejado nas contas contábeis e o resultado financeiro real consolidado
                </p>
              </div>

              <button
                onClick={() => setModalFechamentoOpen(true)}
                className="flex items-center gap-1.5 px-3.5 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-black rounded-xl transition-all shadow-sm cursor-pointer"
              >
                <CheckCircle2 className="w-3.5 h-3.5" />
                <span>Salvar Fechamento Oficial</span>
              </button>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead>
                  <tr className="bg-secondary/60 text-muted-foreground text-left border-b border-border">
                    <th className="p-3.5 font-black uppercase tracking-wider text-[10px]">Meta / Plano de Contas</th>
                    <th className="p-3.5 font-black uppercase tracking-wider text-[10px]">Tipo & Regra</th>
                    <th className="p-3.5 font-black uppercase tracking-wider text-[10px] text-right">Meta Estipulada</th>
                    <th className="p-3.5 font-black uppercase tracking-wider text-[10px] text-right">Resultado Realizado</th>
                    <th className="p-3.5 font-black uppercase tracking-wider text-[10px] text-right">Desvio</th>
                    <th className="p-3.5 font-black uppercase tracking-wider text-[10px] text-center w-36">Status</th>
                    <th className="p-3.5 font-black uppercase tracking-wider text-[10px] text-right w-20">Ações</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {apuracao.resultados.map((item, idx) => {
                    const meta = item.meta;

                    return (
                      <tr key={meta.id || idx} className="hover:bg-secondary/20 transition-colors">
                        
                        {/* META & PLANO DE CONTAS */}
                        <td className="p-3.5">
                          <div className="flex items-start gap-2.5">
                            <div className={`p-2 rounded-xl shrink-0 mt-0.5 ${
                              item.status === 'atingida' ? 'bg-emerald-500/10 text-emerald-500' :
                              item.status === 'em_alerta' ? 'bg-amber-500/10 text-amber-500' : 'bg-rose-500/10 text-rose-500'
                            }`}>
                              <Target className="w-4 h-4" />
                            </div>
                            <div>
                              <span className="font-black text-foreground block text-xs">
                                {meta.titulo}
                              </span>
                              {meta.planoContaNome ? (
                                <span className="text-[10px] text-muted-foreground flex items-center gap-1 mt-0.5">
                                  <BookOpen className="w-2.5 h-2.5 text-primary" />
                                  <span>[{meta.planoContaCodigo}] {meta.planoContaNome}</span>
                                </span>
                              ) : (
                                <span className="text-[10px] text-muted-foreground mt-0.5 block">
                                  Indicador Global
                                </span>
                              )}
                              {meta.observacoes && (
                                <span className="text-[10px] text-muted-foreground/70 italic block mt-0.5">
                                  {meta.observacoes}
                                </span>
                              )}
                            </div>
                          </div>
                        </td>

                        {/* TIPO & REGRA */}
                        <td className="p-3.5">
                          <span className="inline-block px-2 py-0.5 bg-secondary text-foreground font-bold rounded text-[10px] uppercase tracking-wider">
                            {meta.tipoAlvo === 'valor_fixo' && 'Valor R$ (Fixo)'}
                            {meta.tipoAlvo === 'percentual_receita' && '% da Receita'}
                            {meta.tipoAlvo === 'variacao_percentual' && 'Variação vs Mês Anterior'}
                          </span>
                          <span className="text-[10px] text-muted-foreground block mt-1">
                            {meta.tipoComparacao === 'teto_maximo' && '🔻 Teto Máximo'}
                            {meta.tipoComparacao === 'piso_minimo' && '🔺 Piso Mínimo'}
                            {meta.tipoComparacao === 'exato_proximo' && '🎯 Manter Fixo (~5%)'}
                          </span>
                        </td>

                        {/* META ESTIPULADA */}
                        <td className="p-3.5 text-right font-mono">
                          {meta.tipoAlvo === 'valor_fixo' && (
                            <span className="font-black text-foreground text-xs block">
                              {fmtBRL(meta.valorAlvo)}
                            </span>
                          )}
                          {meta.tipoAlvo === 'percentual_receita' && (
                            <span className="font-black text-foreground text-xs block">
                              {meta.valorAlvo}% da Receita
                            </span>
                          )}
                          {meta.tipoAlvo === 'variacao_percentual' && (
                            <span className="font-black text-foreground text-xs block">
                              {meta.valorAlvo > 0 ? `+${meta.valorAlvo}%` : `${meta.valorAlvo}%`}
                            </span>
                          )}
                        </td>

                        {/* RESULTADO REALIZADO */}
                        <td className="p-3.5 text-right font-mono">
                          <span className="font-black text-foreground text-xs block">
                            {fmtBRL(item.valorReal)}
                          </span>
                          {item.percentualReal !== undefined && (
                            <span className="text-[10px] text-muted-foreground block">
                              ({item.percentualReal.toFixed(1)}%)
                            </span>
                          )}
                        </td>

                        {/* DESVIO */}
                        <td className="p-3.5 text-right font-mono">
                          <div className="flex flex-col items-end">
                            <span className={`font-black text-xs ${
                              item.status === 'atingida' ? 'text-emerald-600 dark:text-emerald-400' :
                              item.status === 'em_alerta' ? 'text-amber-500' : 'text-rose-600 dark:text-rose-400'
                            }`}>
                              {item.desvioValor > 0 ? `+${fmtBRL(item.desvioValor)}` : fmtBRL(item.desvioValor)}
                            </span>
                            {item.desvioPercentual !== 0 && (
                              <span className="text-[10px] text-muted-foreground">
                                {item.desvioPercentual > 0 ? `+${item.desvioPercentual.toFixed(1)}%` : `${item.desvioPercentual.toFixed(1)}%`}
                              </span>
                            )}
                          </div>
                        </td>

                        {/* STATUS BADGE */}
                        <td className="p-3.5 text-center">
                          {item.status === 'atingida' && (
                            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-black uppercase bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border border-emerald-500/30">
                              <CheckCircle2 className="w-3 h-3" /> Atingida
                            </span>
                          )}
                          {item.status === 'em_alerta' && (
                            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-black uppercase bg-amber-500/15 text-amber-500 border border-amber-500/30">
                              <AlertTriangle className="w-3 h-3" /> Atenção
                            </span>
                          )}
                          {item.status === 'nao_atingida' && (
                            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-black uppercase bg-rose-500/15 text-rose-500 border border-rose-500/30">
                              <XCircle className="w-3 h-3" /> Não Atingida
                            </span>
                          )}
                        </td>

                        {/* AÇÕES */}
                        <td className="p-3.5 text-right">
                          <button
                            onClick={() => abrirModalEditarMeta(meta)}
                            className="p-1.5 text-muted-foreground hover:text-primary rounded-lg transition-colors cursor-pointer"
                            title="Editar Meta"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                          </button>
                        </td>

                      </tr>
                    );
                  })}

                  {apuracao.resultados.length === 0 && (
                    <tr>
                      <td colSpan={7} className="p-8 text-center text-muted-foreground">
                        <Target className="w-8 h-8 mx-auto mb-2 opacity-40" />
                        <p className="font-bold">Nenhuma meta configurada para este mês.</p>
                        <button
                          onClick={abrirModalNovaMeta}
                          className="mt-2 text-primary font-black hover:underline inline-block"
                        >
                          + Criar primeira meta financeira
                        </button>
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {/* DIAGNÓSTICO E RECOMENDAÇÕES DA DIRETORIA */}
          <div className="bg-card border border-border p-4 rounded-2xl shadow-sm space-y-3">
            <div className="flex items-center justify-between">
              <h4 className="text-xs font-black uppercase tracking-wider text-foreground flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-primary" />
                <span>Diagnóstico Inteligente de Fechamento</span>
              </h4>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
              
              <div className="bg-secondary/40 p-3 rounded-xl border border-border">
                <span className="font-black text-foreground block mb-1">Pró-Labore dos Sócios</span>
                <p className="text-muted-foreground text-[11px]">
                  {apuracao.resultados.find(r => r.meta.planoContaCodigo === '7.1.2')?.status === 'atingida'
                    ? 'O pró-labore seguiu o teto de R$ 5.000,00 rigorosamente, mantendo a saúde de caixa da empresa.'
                    : 'Atenção às retiradas dos sócios fora da programação estipulada para evitar descapitalização.'}
                </p>
              </div>

              <div className="bg-secondary/40 p-3 rounded-xl border border-border">
                <span className="font-black text-foreground block mb-1">Gestão de Perdas e Refugos</span>
                <p className="text-muted-foreground text-[11px]">
                  {apuracao.metricasMes.totalPerdasEDesperdicios === 0 
                    ? 'Excelente! Nenhuma perda por refugo, garantia ou avaria foi registrada no período apurado.'
                    : `Total apurado em perdas/desperdícios: ${fmtBRL(apuracao.metricasMes.totalPerdasEDesperdicios)}. Manter checklist rigoroso.`}
                </p>
              </div>

              <div className="bg-secondary/40 p-3 rounded-xl border border-border">
                <span className="font-black text-foreground block mb-1">Margem Líquida Geral</span>
                <p className="text-muted-foreground text-[11px]">
                  A margem líquida real de {apuracao.metricasMes.margemLucro.toFixed(1)}% está alinhada às melhores oficinas do Simples Nacional.
                </p>
              </div>

            </div>
          </div>

        </div>
      )}

      {/* CATÁLOGO DE METAS FINANCEIRAS */}
      {activeSubTab === 'catalogo' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-sm font-black text-foreground uppercase tracking-wider">
                Catálogo de Regras e Metas Cadastradas
              </h3>
              <p className="text-xs text-muted-foreground">
                Cadastre e ative metas vinculadas às contas do Plano de Contas ou aos indicadores gerais
              </p>
            </div>
            <button
              onClick={abrirModalNovaMeta}
              className="flex items-center gap-1.5 px-4 py-2 bg-primary text-primary-foreground rounded-xl text-xs font-black hover:opacity-95 transition-all shadow-sm cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>Nova Meta</span>
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {metasCadastradas.map((meta) => (
              <div 
                key={meta.id} 
                className={`bg-card border rounded-2xl p-4 shadow-sm transition-all ${
                  meta.ativo ? 'border-border' : 'border-border/50 opacity-60'
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-start gap-2.5">
                    <div className="p-2.5 rounded-xl bg-primary/10 text-primary shrink-0 mt-0.5">
                      <Target className="w-5 h-5" />
                    </div>
                    <div>
                      <h4 className="font-black text-foreground text-sm">{meta.titulo}</h4>
                      {meta.planoContaNome ? (
                        <span className="text-xs text-primary font-semibold flex items-center gap-1 mt-0.5">
                          <BookOpen className="w-3 h-3" /> [{meta.planoContaCodigo}] {meta.planoContaNome}
                        </span>
                      ) : (
                        <span className="text-xs text-muted-foreground block mt-0.5">
                          Indicador Global da Oficina
                        </span>
                      )}
                      <p className="text-xs text-muted-foreground mt-1">
                        {meta.observacoes || 'Sem observações adicionais.'}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-1">
                    <button
                      onClick={() => abrirModalEditarMeta(meta)}
                      className="p-2 text-muted-foreground hover:text-primary rounded-lg transition-colors cursor-pointer"
                      title="Editar"
                    >
                      <Edit3 className="w-4 h-4" />
                    </button>
                    <button
                      onClick={() => handleExcluirMeta(meta.id)}
                      className="p-2 text-muted-foreground hover:text-rose-500 rounded-lg transition-colors cursor-pointer"
                      title="Excluir"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                <div className="mt-4 pt-3 border-t border-border flex items-center justify-between text-xs">
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-muted-foreground">Alvo:</span>
                    <span className="font-black text-foreground font-mono">
                      {meta.tipoAlvo === 'valor_fixo' && fmtBRL(meta.valorAlvo)}
                      {meta.tipoAlvo === 'percentual_receita' && `${meta.valorAlvo}% da Receita`}
                      {meta.tipoAlvo === 'variacao_percentual' && `${meta.valorAlvo > 0 ? `+${meta.valorAlvo}%` : `${meta.valorAlvo}%`}`}
                    </span>
                    <span className="text-[10px] text-muted-foreground">
                      ({meta.tipoComparacao === 'teto_maximo' ? 'Teto' : meta.tipoComparacao === 'piso_minimo' ? 'Piso' : 'Fixo'})
                    </span>
                  </div>

                  <button
                    onClick={() => handleToggleAtivo(meta.id, meta.ativo)}
                    className={`text-[10px] font-black uppercase px-2.5 py-1 rounded-full border transition-all cursor-pointer ${
                      meta.ativo 
                        ? 'bg-emerald-500/10 text-emerald-600 border-emerald-500/20' 
                        : 'bg-muted text-muted-foreground border-border'
                    }`}
                  >
                    {meta.ativo ? 'Ativa' : 'Inativa'}
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* MODAL: CRIAR / EDITAR META FINANCEIRA */}
      <Dialog open={modalMetaOpen} onOpenChange={setModalMetaOpen}>
        <DialogContent className="max-w-xl max-h-[90vh] overflow-y-auto p-6">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-lg font-black">
              <Target className="w-5 h-5 text-primary" />
              <span>{editingMeta ? 'Editar Meta Financeira' : 'Nova Meta Financeira'}</span>
            </DialogTitle>
          </DialogHeader>

          <div className="space-y-4 pt-2">
            
            {/* Título */}
            <div>
              <label className="text-xs font-bold text-foreground block mb-1">Título da Meta *</label>
              <input
                type="text"
                value={formMeta.titulo || ''}
                onChange={e => setFormMeta(prev => ({ ...prev, titulo: e.target.value }))}
                placeholder="Ex: Manter Pró-Labore em R$ 5.000,00 ou Redução de Perdas - -3%"
                className="w-full bg-secondary text-foreground text-xs font-bold p-2.5 rounded-xl border border-border focus:outline-none focus:ring-1 focus:ring-primary"
              />
            </div>

            {/* Categoria Alvo / Plano de Contas */}
            <div>
              <label className="text-xs font-bold text-foreground block mb-1">Vincular a *</label>
              <select
                value={formMeta.categoriaAlvo || 'plano_contas'}
                onChange={e => {
                  const cat = e.target.value as CategoriaAlvoMeta;
                  setFormMeta(prev => ({ 
                    ...prev, 
                    categoriaAlvo: cat,
                    planoContaCodigo: cat === 'plano_contas' ? prev.planoContaCodigo : '',
                    planoContaNome: cat === 'plano_contas' ? prev.planoContaNome : ''
                  }));
                }}
                className="w-full bg-secondary text-foreground text-xs font-bold p-2.5 rounded-xl border border-border focus:outline-none focus:ring-1 focus:ring-primary"
              >
                <option value="plano_contas">Conta específica do Plano de Contas (DRE / Despesas)</option>
                <option value="perdas_desperdicios">Perdas, Sucata, Retrabalho e Devoluções</option>
                <option value="receita_total">Faturamento Bruto Total da Oficina</option>
                <option value="receita_servicos">Faturamento Mão de Obra de Serviços</option>
                <option value="receita_pecas">Faturamento de Venda de Peças</option>
                <option value="despesa_total">Total de Despesas Operacionais</option>
                <option value="lucro_liquido">Lucro Líquido Realizado</option>
                <option value="margem_lucro">Margem de Lucro Líquido (%)</option>
              </select>
            </div>

            {/* Seleção do Plano de Contas quando categoriaAlvo === 'plano_contas' */}
            {formMeta.categoriaAlvo === 'plano_contas' && (
              <div>
                <label className="text-xs font-bold text-foreground block mb-1">Selecione a Conta do Plano Contábil *</label>
                <select
                  value={formMeta.planoContaCodigo || ''}
                  onChange={e => {
                    const cod = e.target.value;
                    const item = planoContas.find(c => c.codigo === cod);
                    setFormMeta(prev => ({
                      ...prev,
                      planoContaCodigo: cod,
                      planoContaNome: item?.nome || ''
                    }));
                  }}
                  className="w-full bg-secondary text-foreground text-xs font-bold p-2.5 rounded-xl border border-border focus:outline-none focus:ring-1 focus:ring-primary"
                >
                  <option value="">Selecione uma conta...</option>
                  {planoContas.map(conta => (
                    <option key={conta.codigo} value={conta.codigo}>
                      [{conta.codigo}] {conta.nome} ({conta.tipo})
                    </option>
                  ))}
                </select>
              </div>
            )}

            {/* Tipo de Alvo (R$, % da Receita, % de Variação) */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="text-xs font-bold text-foreground block mb-1">Formato do Alvo *</label>
                <select
                  value={formMeta.tipoAlvo || 'valor_fixo'}
                  onChange={e => setFormMeta(prev => ({ ...prev, tipoAlvo: e.target.value as TipoAlvoMeta }))}
                  className="w-full bg-secondary text-foreground text-xs font-bold p-2.5 rounded-xl border border-border focus:outline-none focus:ring-1 focus:ring-primary"
                >
                  <option value="valor_fixo">Valor em Dinheiro (R$)</option>
                  <option value="percentual_receita">Porcentagem sobre a Receita (%)</option>
                  <option value="variacao_percentual">Redução / Variação vs Mês Anterior (%)</option>
                </select>
              </div>

              <div>
                <label className="text-xs font-bold text-foreground block mb-1">
                  {formMeta.tipoAlvo === 'valor_fixo' && 'Valor Alvo (R$) *'}
                  {formMeta.tipoAlvo === 'percentual_receita' && 'Percentual Alvo (% da Receita) *'}
                  {formMeta.tipoAlvo === 'variacao_percentual' && 'Variação Alvo (% negativo para redução) *'}
                </label>
                <input
                  type="number"
                  step="any"
                  value={formMeta.valorAlvo ?? 0}
                  onChange={e => setFormMeta(prev => ({ ...prev, valorAlvo: parseFloat(e.target.value) }))}
                  className="w-full bg-secondary text-foreground text-xs font-bold p-2.5 rounded-xl border border-border focus:outline-none focus:ring-1 focus:ring-primary font-mono"
                />
                <span className="text-[10px] text-muted-foreground block mt-0.5">
                  {formMeta.tipoAlvo === 'variacao_percentual' && 'Ex: Digite -3 para redução de 3%'}
                </span>
              </div>
            </div>

            {/* Regra de Sucesso da Meta */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="text-xs font-bold text-foreground block mb-1">Regra de Avaliação *</label>
                <select
                  value={formMeta.tipoComparacao || 'teto_maximo'}
                  onChange={e => setFormMeta(prev => ({ ...prev, tipoComparacao: e.target.value as TipoComparacaoMeta }))}
                  className="w-full bg-secondary text-foreground text-xs font-bold p-2.5 rounded-xl border border-border focus:outline-none focus:ring-1 focus:ring-primary"
                >
                  <option value="teto_maximo">🔻 Teto Máximo (Não ultrapassar o valor)</option>
                  <option value="piso_minimo">🔺 Piso Mínimo (Atingir pelo menos o valor)</option>
                  <option value="exato_proximo">🎯 Manter Fixo Exato (ex: Pró-Labore com tolerância)</option>
                </select>
              </div>

              <div>
                <label className="text-xs font-bold text-foreground block mb-1">Vigência</label>
                <select
                  value={formMeta.mesVigencia || 'recorrente'}
                  onChange={e => setFormMeta(prev => ({ ...prev, mesVigencia: e.target.value }))}
                  className="w-full bg-secondary text-foreground text-xs font-bold p-2.5 rounded-xl border border-border focus:outline-none focus:ring-1 focus:ring-primary"
                >
                  <option value="recorrente">Recorrente (Todos os Meses)</option>
                  <option value={mesAnoSelecionado}>Apenas no mês atual ({mesAnoFormatado(mesAnoSelecionado)})</option>
                </select>
              </div>
            </div>

            {/* Observações */}
            <div>
              <label className="text-xs font-bold text-foreground block mb-1">Observações / Estratégia</label>
              <textarea
                rows={2}
                value={formMeta.observacoes || ''}
                onChange={e => setFormMeta(prev => ({ ...prev, observacoes: e.target.value }))}
                placeholder="Ex: Alinhamento com a diretoria sobre retiradas mensais e controle de estoque..."
                className="w-full bg-secondary text-foreground text-xs p-2.5 rounded-xl border border-border focus:outline-none focus:ring-1 focus:ring-primary"
              />
            </div>

            <div className="flex items-center justify-end gap-2 pt-3 border-t border-border">
              <button
                type="button"
                onClick={() => setModalMetaOpen(false)}
                className="px-4 py-2 bg-secondary text-foreground text-xs font-bold rounded-xl hover:bg-secondary/80 transition-colors"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={handleSalvarMeta}
                className="px-4 py-2 bg-primary text-primary-foreground text-xs font-black rounded-xl hover:opacity-95 transition-all shadow-sm"
              >
                Salvar Meta
              </button>
            </div>

          </div>
        </DialogContent>
      </Dialog>

      {/* MODAL: RELATÓRIO OFICIAL DE FECHAMENTO DO MÊS PARA IMPRESSÃO */}
      <Dialog open={modalRelatorioOpen} onOpenChange={setModalRelatorioOpen}>
        <DialogContent className="max-w-4xl max-h-[92vh] overflow-y-auto p-6 print:p-0">
          <div className="flex items-center justify-between pb-4 border-b border-border print:hidden">
            <DialogTitle className="flex items-center gap-2 text-lg font-black">
              <FileText className="w-5 h-5 text-primary" />
              <span>Relatório de Fechamento de Metas Financeiras</span>
            </DialogTitle>

            <button
              onClick={() => window.print()}
              className="flex items-center gap-1.5 px-4 py-2 bg-primary text-primary-foreground rounded-xl text-xs font-black hover:opacity-95 shadow-sm cursor-pointer"
            >
              <Printer className="w-4 h-4" />
              <span>Imprimir / Salvar PDF</span>
            </button>
          </div>

          {/* ÁREA DE IMPRESSÃO */}
          <div className="space-y-6 pt-4 text-foreground print:text-black">
            
            {/* CABEÇALHO DA OFICINA */}
            <div className="flex items-start justify-between border-b pb-4 border-slate-300">
              <div>
                <h1 className="text-xl font-black tracking-tight">{data.oficinaConfig?.nome || 'MAZINHO CAR SERVICE'}</h1>
                <p className="text-xs text-muted-foreground print:text-slate-600">
                  CNPJ: {data.oficinaConfig?.cnpj || '07.045.964/0001-03'} • Tel: {data.oficinaConfig?.telefone || '(24) 99989-0127'}
                </p>
                <p className="text-xs text-muted-foreground print:text-slate-600">
                  {data.oficinaConfig?.endereco || 'Rua João Alvarenga, 612'} - {data.oficinaConfig?.cidade || 'Barra Mansa'} / {data.oficinaConfig?.estado || 'RJ'}
                </p>
              </div>

              <div className="text-right">
                <span className="text-xs font-black uppercase text-primary block">
                  Ata de Fechamento Mensal
                </span>
                <span className="text-sm font-black font-mono block">
                  {mesAnoFormatado(mesAnoSelecionado)}
                </span>
                <span className="text-[10px] text-muted-foreground print:text-slate-500">
                  Emitido em: {new Date().toLocaleDateString('pt-BR')} às {new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}
                </span>
              </div>
            </div>

            {/* RESUMO CONSOLIDADO */}
            <div className="grid grid-cols-4 gap-3 bg-secondary/40 p-4 rounded-xl border border-border">
              <div>
                <span className="text-[10px] font-black uppercase text-muted-foreground block">Receita Bruta</span>
                <span className="text-sm font-black font-mono">{fmtBRL(apuracao.metricasMes.receitaTotal)}</span>
              </div>
              <div>
                <span className="text-[10px] font-black uppercase text-muted-foreground block">Despesas Totais</span>
                <span className="text-sm font-black font-mono">{fmtBRL(apuracao.metricasMes.despesaTotal)}</span>
              </div>
              <div>
                <span className="text-[10px] font-black uppercase text-muted-foreground block">Lucro Líquido</span>
                <span className="text-sm font-black font-mono text-emerald-600">{fmtBRL(apuracao.metricasMes.lucroLiquido)}</span>
              </div>
              <div>
                <span className="text-[10px] font-black uppercase text-muted-foreground block">Score das Metas</span>
                <span className="text-sm font-black font-mono text-primary">{apuracao.scoreMetasPercentual}% ({qtdAtingidas}/{apuracao.totalMetas})</span>
              </div>
            </div>

            {/* TABELA DE METAS */}
            <div>
              <h3 className="text-xs font-black uppercase tracking-wider mb-2">Desempenho por Meta Estabelecida</h3>
              <table className="w-full text-xs border border-slate-300 border-collapse">
                <thead>
                  <tr className="bg-slate-100 dark:bg-slate-800 border-b border-slate-300 text-left">
                    <th className="p-2 border-r border-slate-300 font-bold">Meta Financeira</th>
                    <th className="p-2 border-r border-slate-300 font-bold">Plano de Contas</th>
                    <th className="p-2 border-r border-slate-300 text-right font-bold">Meta Alvo</th>
                    <th className="p-2 border-r border-slate-300 text-right font-bold">Realizado</th>
                    <th className="p-2 border-r border-slate-300 text-right font-bold">Desvio</th>
                    <th className="p-2 text-center font-bold">Resultado</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {apuracao.resultados.map((res, i) => (
                    <tr key={i}>
                      <td className="p-2 border-r border-slate-300 font-bold">{res.meta.titulo}</td>
                      <td className="p-2 border-r border-slate-300 text-muted-foreground">{res.meta.planoContaNome || 'Global'}</td>
                      <td className="p-2 border-r border-slate-300 text-right font-mono">
                        {res.meta.tipoAlvo === 'valor_fixo' && fmtBRL(res.meta.valorAlvo)}
                        {res.meta.tipoAlvo === 'percentual_receita' && `${res.meta.valorAlvo}%`}
                        {res.meta.tipoAlvo === 'variacao_percentual' && `${res.meta.valorAlvo}%`}
                      </td>
                      <td className="p-2 border-r border-slate-300 text-right font-mono font-bold">
                        {fmtBRL(res.valorReal)}
                      </td>
                      <td className="p-2 border-r border-slate-300 text-right font-mono">
                        {res.desvioValor > 0 ? `+${fmtBRL(res.desvioValor)}` : fmtBRL(res.desvioValor)}
                      </td>
                      <td className="p-2 text-center font-bold">
                        {res.status === 'atingida' ? '✅ ATINGIDA' : res.status === 'em_alerta' ? '⚠️ ATENÇÃO' : '❌ NÃO ATINGIDA'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* PARECER E ASSINATURA */}
            <div className="pt-8 grid grid-cols-2 gap-8">
              <div className="border-t border-slate-400 pt-2 text-center">
                <span className="text-xs font-bold block">{data.oficinaConfig?.nome || 'Diretoria Executiva'}</span>
                <span className="text-[10px] text-muted-foreground block">Gestão Financeira & Controladoria</span>
              </div>

              <div className="border-t border-slate-400 pt-2 text-center">
                <span className="text-xs font-bold block">Responsável Técnico / Operacional</span>
                <span className="text-[10px] text-muted-foreground block">Supervisão de Oficina</span>
              </div>
            </div>

          </div>
        </DialogContent>
      </Dialog>

      {/* MODAL: GRAVAR FECHAMENTO OFICIAL */}
      <Dialog open={modalFechamentoOpen} onOpenChange={setModalFechamentoOpen}>
        <DialogContent className="max-w-md p-6">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-lg font-black">
              <Lock className="w-5 h-5 text-emerald-600" />
              <span>Concluir Fechamento Mensal</span>
            </DialogTitle>
          </DialogHeader>

          <div className="space-y-3 pt-2">
            <p className="text-xs text-muted-foreground">
              Você está gravando o fechamento oficial do mês de <strong className="text-foreground">{mesAnoFormatado(mesAnoSelecionado)}</strong> com {apuracao.scoreMetasPercentual}% das metas batidas.
            </p>

            <div>
              <label className="text-xs font-bold text-foreground block mb-1">Parecer da Diretoria</label>
              <textarea
                rows={3}
                value={parecerFechamento}
                onChange={e => setParecerFechamento(e.target.value)}
                placeholder="Ex: Metas de pró-labore e redução de perdas cumpridas com sucesso. Bom desempenho da oficina."
                className="w-full bg-secondary text-foreground text-xs p-2.5 rounded-xl border border-border focus:outline-none focus:ring-1 focus:ring-primary"
              />
            </div>

            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setModalFechamentoOpen(false)}
                className="px-4 py-2 bg-secondary text-foreground text-xs font-bold rounded-xl"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={handleGravarFechamento}
                className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-black rounded-xl shadow-sm"
              >
                Confirmar Fechamento
              </button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

    </div>
  );
}
