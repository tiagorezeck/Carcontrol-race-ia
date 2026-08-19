"use client";

import { useMemo, useState, useEffect } from 'react';
import { Sparkles, ArrowRight, BrainCircuit, RefreshCw, X, CheckCircle2, AlertTriangle, AlertCircle, HelpCircle } from 'lucide-react';

export interface SelectedIndicatorInfo {
  id: string;
  label: string;
  value: string | number;
  status?: 'good' | 'warning' | 'danger' | 'neutral';
  category?: string;
  diagnostico?: string;
  recomendacaoAcao?: string;
  possibilidadeDecisao?: string;
}

interface AIInsightCardProps {
  activeTab: string;
  tabLabel: string;
  dataToAnalyze?: Record<string, number>;
  selectedIndicator?: SelectedIndicatorInfo | null;
  onClearSelection?: () => void;
}

export function AIInsightCard({ 
  activeTab, 
  tabLabel, 
  dataToAnalyze = {}, 
  selectedIndicator, 
  onClearSelection 
}: AIInsightCardProps) {
  const [isAnalyzing, setIsAnalyzing] = useState(false);

  // Efeito visual ao trocar de aba ou de indicador selecionado
  useEffect(() => {
    setIsAnalyzing(true);
    const timer = setTimeout(() => setIsAnalyzing(false), 500);
    return () => clearTimeout(timer);
  }, [activeTab, selectedIndicator?.id]);

  const insight = useMemo(() => {
    if (isAnalyzing) return null;

    // Se houver um indicador selecionado pelo usuário, foco total na análise dele
    if (selectedIndicator) {
      const statusColor = selectedIndicator.status === 'good' ? 'text-emerald-500' 
        : selectedIndicator.status === 'danger' ? 'text-rose-500' 
        : selectedIndicator.status === 'warning' ? 'text-amber-500' 
        : 'text-primary';

      return {
        title: `Análise do Indicador: ${selectedIndicator.label}`,
        badge: "CARD SELECIONADO",
        statusColor,
        isCustomCard: true,
        value: selectedIndicator.value,
        text: selectedIndicator.diagnostico || `Análise gerencial detalhada para ${selectedIndicator.label}. O valor atual é de ${selectedIndicator.value}.`,
        possibilidades: selectedIndicator.possibilidadeDecisao || (
          selectedIndicator.status === 'good' 
            ? "Mantenha a estratégia atual e monitore a retenção. Considere usar essa alta performance para alavancar metas de novos serviços."
            : selectedIndicator.status === 'danger'
            ? "Ação corretiva necessária: revise os custos operacionais e refaça a prospecção de vendas imediata para equilibrar o indicador."
            : "Ajuste preventivo recomendado: alinhar fluxo com a equipe e monitorar variações nos próximos 7 dias."
        ),
        action: selectedIndicator.recomendacaoAcao || "Explorar Detalhes"
      };
    }

    // Valores seguros com fallback para zero
    const faturamento = dataToAnalyze?.faturamento || 0;
    const despesas = dataToAnalyze?.despesas || 0;
    const conversao = dataToAnalyze?.conversao || 0;
    const leadsNovos = dataToAnalyze?.leadsNovos || 0;
    const bloqueios = dataToAnalyze?.bloqueios || 0;
    const npsMedio = dataToAnalyze?.npsMedio || 5.0;
    const qtdGarantias = dataToAnalyze?.qtdGarantias || 0;
    const prejuizoEstimado = dataToAnalyze?.prejuizoEstimado || 0;

    switch (activeTab) {
      case 'executive': {
        const lucro = faturamento - despesas;
        return {
          title: "Visão Geral do Negócio",
          badge: "VISÃO GERAL",
          text: lucro > 0 
            ? `Seu lucro operacional está em R$ ${lucro.toLocaleString()}. O volume de novos leads (${leadsNovos}) sugere crescimento para o próximo mês.`
            : "Toque em qualquer card de indicador abaixo para obter uma análise individual e sugestões de tomada de decisão da IA.",
          action: "Ver fluxo de caixa"
        };
      }
      case 'commercial':
        return {
          title: "Performance de Vendas",
          badge: "COMERCIAL",
          text: conversao > 70 
            ? `Taxa de conversão excelente (${conversao.toFixed(1)}%). Foco agora em aumentar o ticket médio dos serviços aprovados.`
            : `Sua conversão está em ${conversao.toFixed(1)}%. Identificamos que muitos orçamentos estão pendentes. Toque num indicador para analisar.`,
          action: "Abrir Funil CRM"
        };
      case 'operational':
        return {
          title: "Eficiência da Oficina",
          badge: "OPERACIONAL",
          text: bloqueios > 0 
            ? `Existem ${bloqueios} ordens de serviço travadas por falta de peças ou autorização. Isso está afetando sua vazão diária.`
            : "O pátio está fluindo bem. Capacidade técnica operando em nível ideal. Selecione um card para ver decisões recomendadas.",
          action: "Ver Gestão à Vista"
        };
      case 'metas':
        return {
          title: "Acompanhamento de Metas Diárias",
          badge: "METAS",
          text: "Acompanhe o ritmo diário de faturamento e produção necessário para bater a meta mensal da oficina e do time.",
          action: "Ver Detalhes do Time"
        };
      case 'marketing':
        return {
          title: "Aquisição & Tráfego Pago",
          badge: "MARKETING",
          text: "Monitore o retorno sobre anúncios (ROAS) e o custo de aquisição (CAC). Aumente investimento nos canais com menor custo por OS fechada.",
          action: "Ajustar Campanhas"
        };
      case 'posvenda':
        return {
          title: "Qualidade e Satisfação",
          badge: "PÓS-VENDA",
          text: npsMedio >= 4.5 
            ? "Seu NPS está altíssimo! Clientes promotores são sua melhor propaganda. Considere criar um programa de indicação."
            : "Notei uma queda nos feedbacks recentes. Verifique se o tempo de entrega está excedendo o prometido.",
          action: "Gerenciar Feedbacks"
        };
      case 'garantias':
        return {
          title: "Análise de Riscos Técnicos",
          badge: "GARANTIAS",
          text: qtdGarantias > 2 
            ? `O prejuízo com retrabalho (R$ ${prejuizoEstimado.toLocaleString()}) está acima da média. Recomendo revisão nos processos de conferência final.`
            : "Índice de garantia sob controle. A qualidade técnica está preservando sua margem de lucro.",
          action: "Relatório de Falhas"
        };
      default:
        return {
          title: "Análise Disponível",
          badge: "DADOS",
          text: "Selecione um card de indicador abaixo para analisar seu estado e opções de decisão gerencial.",
          action: "Explorar Dados"
        };
    }
  }, [activeTab, dataToAnalyze, isAnalyzing, selectedIndicator]);

  return (
    <div className="relative group">
      {/* Background Glow decorativo */}
      <div className={`absolute -inset-0.5 ${selectedIndicator ? 'bg-gradient-to-r from-primary to-amber-500' : 'bg-gradient-to-r from-primary/20 to-purple-500/20'} rounded-[2.5rem] blur opacity-75 group-hover:opacity-100 transition duration-1000`} />
      
      <div className="relative bg-card border border-border/50 rounded-[2rem] p-6 shadow-xl">
        <div className="flex flex-col md:flex-row items-start md:items-center gap-6">
          
          <div className="flex-shrink-0 w-16 h-16 bg-primary/10 rounded-2xl flex items-center justify-center relative overflow-hidden">
            {isAnalyzing ? (
              <RefreshCw className="w-8 h-8 text-primary animate-spin" />
            ) : selectedIndicator?.status === 'good' ? (
              <CheckCircle2 className="w-8 h-8 text-emerald-500" />
            ) : selectedIndicator?.status === 'danger' ? (
              <AlertCircle className="w-8 h-8 text-rose-500" />
            ) : selectedIndicator?.status === 'warning' ? (
              <AlertTriangle className="w-8 h-8 text-amber-500" />
            ) : (
              <BrainCircuit className="w-8 h-8 text-primary" />
            )}
            <div className="absolute inset-0 bg-gradient-to-tr from-transparent via-white/5 to-transparent animate-pulse" />
          </div>

          <div className="flex-1 space-y-2">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <div className="flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-amber-500" />
                <span className="text-[10px] font-black text-primary uppercase tracking-[0.2em]">
                  {insight?.badge || `Insight ${tabLabel}`}
                </span>
                {selectedIndicator && (
                  <span className="px-2 py-0.5 bg-primary/10 text-primary text-[9px] font-mono font-bold rounded-full">
                    Valor: {selectedIndicator.value}
                  </span>
                )}
              </div>

              {selectedIndicator && onClearSelection && (
                <button 
                  onClick={onClearSelection}
                  className="flex items-center gap-1 text-[10px] font-bold text-muted-foreground hover:text-foreground bg-muted/50 px-2.5 py-1 rounded-lg transition-colors"
                  title="Voltar à visão geral"
                >
                  <X className="w-3.5 h-3.5" />
                  <span>Limpar Seleção</span>
                </button>
              )}
            </div>

            <h4 className="text-lg font-bold text-foreground flex items-center gap-2">
              {isAnalyzing ? "Analisando indicador selecionado..." : insight?.title}
            </h4>

            <p className="text-sm text-muted-foreground leading-relaxed">
              {isAnalyzing 
                ? "Aguarde enquanto avalio o indicador e trago as melhores opções de decisão gerencial..." 
                : insight?.text}
            </p>

            {/* Possibilidades de Decisão para o Indicador Selecionado */}
            {!isAnalyzing && selectedIndicator && insight?.possibilidades && (
              <div className="mt-3 p-3.5 bg-secondary/40 border border-border/80 rounded-2xl text-xs space-y-1">
                <p className="font-black text-foreground text-[10px] uppercase tracking-wider flex items-center gap-1.5">
                  <HelpCircle className="w-3.5 h-3.5 text-primary" />
                  Possibilidades de Decisão para o Gestor:
                </p>
                <p className="text-muted-foreground font-medium leading-relaxed">
                  {insight.possibilidades}
                </p>
              </div>
            )}
          </div>

          {!isAnalyzing && insight?.action && (
            <div className="self-end md:self-center">
              <span className="inline-flex items-center gap-2 px-5 py-2.5 bg-primary/10 text-primary border border-primary/20 rounded-2xl text-[10px] font-black uppercase tracking-widest shadow-sm">
                <span>{insight.action}</span>
              </span>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
