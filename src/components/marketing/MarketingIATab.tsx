"use client";

import { useState, useMemo } from 'react';
import { 
  Sparkles, Zap, Target, TrendingUp, RefreshCw, Copy, 
  Check, MessageSquare, Instagram, Globe, CheckCircle2, 
  HelpCircle, ArrowRight, Layers, Award, Users
} from 'lucide-react';
import type { SugestaoIAMarketing } from '@/types/marketing';
import type { MecanicaflowData } from '@/types/mecanicaflow';
import { MarketingAIService } from '@/services/MarketingAIService';
import { toast } from 'sonner';

interface Props {
  data: MecanicaflowData;
  sugestoes: SugestaoIAMarketing[];
  onSalvarSugestoes: (sugestoes: SugestaoIAMarketing[]) => void;
  onCriarCampanhaFromSugestao: (sugestao: SugestaoIAMarketing) => void;
}

const aiService = new MarketingAIService();

export function MarketingIATab({
  data,
  sugestoes,
  onSalvarSugestoes,
  onCriarCampanhaFromSugestao
}: Props) {
  const [loading, setLoading] = useState(false);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [selectedServicoCustom, setSelectedServicoCustom] = useState('');
  const [customCopy, setCustomCopy] = useState<{
    anuncioInstagram: { titulo: string; legenda: string; hashtags: string };
    anuncioGoogle: { titulos: string[]; descricoes: string[] };
    scriptWhatsApp: string;
  } | null>(null);
  const [loadingCustomCopy, setLoadingCustomCopy] = useState(false);

  // 1. Diagnóstico Real de Pontos Fortes da Oficina
  const pontosFortesOficina = useMemo(() => {
    const servicosPerformance: Record<string, { faturamento: number; contagem: number }> = {};
    
    (data.vendas || []).forEach(v => {
      (v.itens || []).forEach(item => {
        const desc = item.descricao.trim();
        if (!servicosPerformance[desc]) servicosPerformance[desc] = { faturamento: 0, contagem: 0 };
        servicosPerformance[desc].faturamento += (item.quantidade || 1) * (item.valorUnitario || 0);
        servicosPerformance[desc].contagem += item.quantidade || 1;
      });
    });

    (data.ordensServico || []).forEach(os => {
      if (os.statusId === 'wf_finalizado' || os.statusId === 'st6') {
        (os.servicos || []).forEach(s => {
          const desc = s.nome?.trim() || 'Mão de Obra Geral';
          if (!servicosPerformance[desc]) servicosPerformance[desc] = { faturamento: 0, contagem: 0 };
          servicosPerformance[desc].faturamento += s.valor || 0;
          servicosPerformance[desc].contagem += 1;
        });
      }
    });

    const ranking = Object.entries(servicosPerformance)
      .map(([nome, info]) => ({ nome, ...info }))
      .sort((a, b) => b.faturamento - a.faturamento);

    const totalFaturado = ranking.reduce((s, r) => s + r.faturamento, 0);

    return ranking.slice(0, 4).map(item => ({
      ...item,
      participacao: totalFaturado > 0 ? ((item.faturamento / totalFaturado) * 100).toFixed(1) : '0'
    }));
  }, [data.vendas, data.ordensServico]);

  // 2. Base de Clientes Inativos (+90 dias)
  const baseInativa = useMemo(() => {
    const agora = new Date().getTime();
    return (data.clientes || []).filter(c => {
      const dataUltima = c.ultimaVisita || c.dataCadastro;
      if (!dataUltima) return false;
      const diffDias = (agora - new Date(dataUltima).getTime()) / (1000 * 60 * 60 * 24);
      return diffDias > 90;
    });
  }, [data.clientes]);

  const handleGerarNovasSugestoes = async () => {
    setLoading(true);
    try {
      const novasSugestoes = await aiService.gerarSugestaoCampanhas(data);
      onSalvarSugestoes(novasSugestoes);
      toast.success('Novas análises e sugestões geradas com sucesso!');
    } catch (err) {
      console.error(err);
      toast.error('Erro ao processar análise de marketing da IA.');
    } finally {
      setLoading(false);
    }
  };

  const handleGerarCopyPersonalizada = async (servico: string) => {
    if (!servico) return;
    setLoadingCustomCopy(true);
    try {
      const res = await aiService.gerarCopyPersonalizada(servico, 'captação de novos clientes', data);
      setCustomCopy(res);
      toast.success(`Textos para "${servico}" gerados com sucesso!`);
    } catch (e) {
      toast.error('Erro ao gerar copies.');
    } finally {
      setLoadingCustomCopy(false);
    }
  };

  const copyToClipboard = (text: string, key: string) => {
    navigator.clipboard.writeText(text);
    setCopiedKey(key);
    toast.success('Texto copiado para a área de transferência!');
    setTimeout(() => setCopiedKey(null), 2000);
  };

  return (
    <div className="space-y-8 animate-in fade-in duration-300">
      {/* Banner Principal da IA Consultora */}
      <div className="bg-gradient-to-r from-primary/10 via-primary/5 to-card border border-primary/20 rounded-2xl p-6 shadow-sm flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
        <div className="space-y-1.5 max-w-2xl">
          <div className="flex items-center gap-2">
            <span className="px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider bg-primary text-primary-foreground">
              Inteligência Artificial Comercial
            </span>
            <span className="text-xs font-bold text-muted-foreground flex items-center gap-1">
              <Sparkles className="w-3.5 h-3.5 text-primary" /> Análise de Dados Reais
            </span>
          </div>
          <h2 className="text-xl font-black text-foreground">
            Consultora de Marketing & Campanhas de Alto Retorno
          </h2>
          <p className="text-xs text-muted-foreground leading-relaxed">
            A IA avalia o histórico de serviços mais lucrativos da sua oficina (Curva ABC), prazos sazonais e o perfil da sua base de clientes inativos para indicar as melhores ações de tráfego pago e reativação.
          </p>
        </div>

        <button
          onClick={handleGerarNovasSugestoes}
          disabled={loading}
          className="px-5 py-2.5 bg-primary text-primary-foreground text-xs font-bold rounded-xl hover:bg-primary/90 transition-all shadow-md shadow-primary/25 flex items-center gap-2 shrink-0 disabled:opacity-50"
        >
          <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          {loading ? 'Analisando Oficina...' : 'Atualizar Análise com IA'}
        </button>
      </div>

      {/* Seção 1: Pontos Fortes da Oficina (Diagnóstico Baseado em Faturamento Real) */}
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-sm font-black text-foreground uppercase tracking-wider flex items-center gap-2">
              <Award className="w-4 h-4 text-amber-500" /> Pontos Fortes da Sua Oficina (Carros-Chefe)
            </h3>
            <p className="text-xs text-muted-foreground">
              Serviços com maior faturamento histórico recomendados para potencializar com tráfego pago
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {pontosFortesOficina.length > 0 ? (
            pontosFortesOficina.map((pf, idx) => (
              <div 
                key={pf.nome}
                className="bg-card border border-border/80 rounded-2xl p-4 shadow-sm space-y-2 relative overflow-hidden"
              >
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-black px-2 py-0.5 rounded bg-primary/10 text-primary uppercase">
                    Top #{idx + 1}
                  </span>
                  <span className="text-xs font-mono font-black text-emerald-600 dark:text-emerald-400">
                    {pf.participacao}% da receita
                  </span>
                </div>
                <h4 className="text-sm font-bold text-foreground line-clamp-1" title={pf.nome}>
                  {pf.nome}
                </h4>
                <div className="flex items-center justify-between text-xs text-muted-foreground pt-1 border-t border-border/40">
                  <span>{pf.contagem} atendimentos</span>
                  <span className="font-bold text-foreground">
                    {pf.faturamento.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}
                  </span>
                </div>
                <button
                  onClick={() => {
                    setSelectedServicoCustom(pf.nome);
                    handleGerarCopyPersonalizada(pf.nome);
                  }}
                  className="w-full mt-2 py-1.5 text-[11px] font-bold text-primary bg-primary/5 hover:bg-primary/10 rounded-lg transition-colors flex items-center justify-center gap-1.5"
                >
                  <Sparkles className="w-3.5 h-3.5" /> Gerar Anúncios
                </button>
              </div>
            ))
          ) : (
            <div className="col-span-full p-4 bg-muted/40 rounded-xl text-center text-xs text-muted-foreground">
              Fature Ordens de Serviço para a IA calcular automaticamente seus pontos fortes.
            </div>
          )}
        </div>
      </div>

      {/* Seção 2: Sugestões Estratégicas de Campanhas Geradas pela IA */}
      <div className="space-y-4">
        <h3 className="text-sm font-black text-foreground uppercase tracking-wider flex items-center gap-2">
          <Target className="w-4 h-4 text-primary" /> Oportunidades & Campanhas Recomendadas
        </h3>

        {sugestoes.length === 0 ? (
          <div className="bg-card border border-dashed border-border rounded-2xl p-8 text-center space-y-3">
            <div className="w-12 h-12 rounded-2xl bg-primary/10 text-primary flex items-center justify-center mx-auto">
              <Sparkles className="w-6 h-6" />
            </div>
            <div className="space-y-1">
              <h4 className="text-sm font-bold text-foreground">Nenhuma sugestão gerada ainda</h4>
              <p className="text-xs text-muted-foreground max-w-md mx-auto">
                Clique no botão acima ou abaixo para o Carlos IA analisar suas OSs e histórico real e sugerir campanhas de alto retorno.
              </p>
            </div>
            <button
              onClick={handleGerarSugestoes}
              disabled={loading}
              className="px-5 py-2.5 bg-primary text-primary-foreground text-xs font-bold rounded-xl hover:bg-primary/90 transition-all shadow-md shadow-primary/20 inline-flex items-center gap-2"
            >
              {loading ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Zap className="w-4 h-4" />}
              Gerar Sugestões com IA Agora
            </button>
          </div>
        ) : (
          <div className="space-y-4">
            {sugestoes.map((sug, idx) => (
            <div 
              key={sug.id || idx}
              className="bg-card border border-border/80 rounded-2xl p-6 shadow-sm space-y-5 hover:border-primary/40 transition-all"
            >
              {/* Top info */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <span className="px-2 py-0.5 rounded text-[10px] font-black uppercase tracking-wider bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20">
                      Impacto {sug.impactoEstimado.toUpperCase()}
                    </span>
                    <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-muted text-muted-foreground">
                      📅 {sug.mesRecomendado || 'Imediato'}
                    </span>
                  </div>
                  <h4 className="text-base font-black text-foreground">
                    {sug.titulo}
                  </h4>
                  <p className="text-xs font-semibold text-primary">
                    🎯 Oferta Foco: {sug.servicoSugerido}
                  </p>
                </div>

                <button
                  onClick={() => onCriarCampanhaFromSugestao(sug)}
                  className="px-4 py-2 bg-primary text-primary-foreground text-xs font-bold rounded-xl hover:bg-primary/90 transition-all shadow-md shadow-primary/20 flex items-center gap-2 shrink-0 self-start sm:self-auto"
                >
                  <Zap className="w-3.5 h-3.5" /> Criar Campanha Desta Ideia
                </button>
              </div>

              {/* Justificativa baseada em dados */}
              <div className="p-3.5 rounded-xl bg-muted/40 border border-border/60 text-xs text-muted-foreground leading-relaxed">
                <span className="font-bold text-foreground block mb-1">💡 Por que investir nesta ação agora:</span>
                {sug.justificativa}
              </div>

              {/* Plano de Ação */}
              {sug.planoAcao && sug.planoAcao.length > 0 && (
                <div className="space-y-2">
                  <span className="text-xs font-black text-foreground uppercase tracking-wider">
                    📋 Passo a Passo Recomendado:
                  </span>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                    {sug.planoAcao.map((passo, pIdx) => (
                      <div key={pIdx} className="p-3 rounded-xl bg-card border border-border/80 text-xs font-medium text-foreground flex items-start gap-2">
                        <span className="w-5 h-5 rounded-full bg-primary/10 text-primary text-[10px] font-black flex items-center justify-center shrink-0 mt-0.5">
                          {pIdx + 1}
                        </span>
                        <span>{passo}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Roteiro e Copies Prontas */}
              {sug.sugestaoCopy && (
                <div className="p-4 rounded-xl bg-primary/5 border border-primary/20 space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-black text-primary uppercase tracking-wider flex items-center gap-1.5">
                      <Sparkles className="w-3.5 h-3.5" /> Textos Prontos para Anúncio & WhatsApp
                    </span>
                    <button
                      onClick={() => copyToClipboard(
                        `*${sug.sugestaoCopy.tituloAnuncio}*\n\n${sug.sugestaoCopy.textoCorpo}\n\n👉 ${sug.sugestaoCopy.chamadaAcao}`,
                        `sug-copy-${idx}`
                      )}
                      className="text-[11px] font-bold text-primary hover:underline flex items-center gap-1"
                    >
                      {copiedKey === `sug-copy-${idx}` ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
                      Copiar Anúncio
                    </button>
                  </div>

                  <div className="space-y-1.5 text-xs text-foreground">
                    <p className="font-bold">{sug.sugestaoCopy.tituloAnuncio}</p>
                    <p className="text-muted-foreground">{sug.sugestaoCopy.textoCorpo}</p>
                  </div>

                  {sug.sugestaoCopy.scriptWhatsApp && (
                    <div className="pt-2 border-t border-primary/20 flex items-center justify-between text-xs">
                      <span className="text-muted-foreground">
                        <span className="font-bold text-emerald-600 dark:text-emerald-400">Mensagem WhatsApp: </span>
                        "{sug.sugestaoCopy.scriptWhatsApp}"
                      </span>
                      <button
                        onClick={() => copyToClipboard(sug.sugestaoCopy.scriptWhatsApp, `wpp-copy-${idx}`)}
                        className="p-1 rounded text-primary hover:bg-primary/10 ml-2"
                        title="Copiar mensagem WhatsApp"
                      >
                        {copiedKey === `wpp-copy-${idx}` ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
                      </button>
                    </div>
                  )}
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>

      {/* Seção 3: Gerador Interativo de Textos & Criativos para Qualquer Serviço */}
      <div className="bg-card border border-border/80 rounded-2xl p-6 shadow-sm space-y-5">
        <div>
          <h3 className="text-sm font-black text-foreground uppercase tracking-wider flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-primary" /> Gerador Instantâneo de Anúncios para Qualquer Serviço
          </h3>
          <p className="text-xs text-muted-foreground">
            Digite o serviço que quer promover e a IA cria na hora os textos para Instagram, Google Ads e script de WhatsApp
          </p>
        </div>

        <div className="flex flex-col sm:flex-row gap-3">
          <input
            type="text"
            value={selectedServicoCustom}
            onChange={e => setSelectedServicoCustom(e.target.value)}
            placeholder="Ex: Troca de Correia Dentada, Higienização de Ar Condicionado, Alinhamento 3D..."
            className="flex-1 px-4 py-2.5 bg-background border border-input rounded-xl text-sm font-medium focus:outline-none focus:ring-2 focus:ring-primary/30"
          />
          <button
            onClick={() => handleGerarCopyPersonalizada(selectedServicoCustom)}
            disabled={!selectedServicoCustom.trim() || loadingCustomCopy}
            className="px-5 py-2.5 bg-primary text-primary-foreground text-xs font-bold rounded-xl hover:bg-primary/90 transition-all shadow-md shadow-primary/20 flex items-center justify-center gap-2 shrink-0 disabled:opacity-50"
          >
            <Sparkles className="w-4 h-4" />
            {loadingCustomCopy ? 'Gerando Anúncios...' : 'Criar Textos com IA'}
          </button>
        </div>

        {customCopy && (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 pt-3 border-t border-border/60 animate-in fade-in duration-300">
            {/* Instagram / Facebook */}
            <div className="p-4 rounded-xl bg-muted/40 border border-border/60 space-y-2 flex flex-col justify-between">
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-blue-500 flex items-center gap-1.5">
                    <Instagram className="w-4 h-4" /> Instagram / Facebook
                  </span>
                  <button
                    onClick={() => copyToClipboard(
                      `${customCopy.anuncioInstagram.titulo}\n\n${customCopy.anuncioInstagram.legenda}\n\n${customCopy.anuncioInstagram.hashtags}`,
                      'copy-insta'
                    )}
                    className="text-[10px] font-bold text-primary hover:underline flex items-center gap-1"
                  >
                    {copiedKey === 'copy-insta' ? <Check className="w-3 h-3 text-emerald-500" /> : <Copy className="w-3 h-3" />}
                    Copiar
                  </button>
                </div>
                <p className="text-xs font-bold text-foreground">{customCopy.anuncioInstagram.titulo}</p>
                <p className="text-xs text-muted-foreground whitespace-pre-line">{customCopy.anuncioInstagram.legenda}</p>
              </div>
              <p className="text-[10px] text-primary/80 font-mono pt-2">{customCopy.anuncioInstagram.hashtags}</p>
            </div>

            {/* Google Ads */}
            <div className="p-4 rounded-xl bg-muted/40 border border-border/60 space-y-3 flex flex-col justify-between">
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-red-500 flex items-center gap-1.5">
                    <Globe className="w-4 h-4" /> Google Ads (Pesquisa)
                  </span>
                  <button
                    onClick={() => copyToClipboard(
                      `Títulos:\n${customCopy.anuncioGoogle.titulos.join('\n')}\n\nDescrições:\n${customCopy.anuncioGoogle.descricoes.join('\n')}`,
                      'copy-google'
                    )}
                    className="text-[10px] font-bold text-primary hover:underline flex items-center gap-1"
                  >
                    {copiedKey === 'copy-google' ? <Check className="w-3 h-3 text-emerald-500" /> : <Copy className="w-3 h-3" />}
                    Copiar
                  </button>
                </div>
                <div>
                  <span className="text-[10px] font-bold text-muted-foreground uppercase">Títulos sugeridos:</span>
                  <ul className="text-xs text-foreground space-y-1 mt-1 font-medium list-disc list-inside">
                    {customCopy.anuncioGoogle.titulos.map((t, idx) => (
                      <li key={idx}>{t}</li>
                    ))}
                  </ul>
                </div>
                <div className="pt-2">
                  <span className="text-[10px] font-bold text-muted-foreground uppercase">Descrições:</span>
                  <ul className="text-xs text-muted-foreground space-y-1 mt-1">
                    {customCopy.anuncioGoogle.descricoes.map((d, idx) => (
                      <li key={idx}>"{d}"</li>
                    ))}
                  </ul>
                </div>
              </div>
            </div>

            {/* Script WhatsApp */}
            <div className="p-4 rounded-xl bg-emerald-500/5 border border-emerald-500/20 space-y-2 flex flex-col justify-between">
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-emerald-600 dark:text-emerald-400 flex items-center gap-1.5">
                    <MessageSquare className="w-4 h-4" /> Script WhatsApp / Atendimento
                  </span>
                  <button
                    onClick={() => copyToClipboard(customCopy.scriptWhatsApp, 'copy-wpp-custom')}
                    className="text-[10px] font-bold text-emerald-600 dark:text-emerald-400 hover:underline flex items-center gap-1"
                  >
                    {copiedKey === 'copy-wpp-custom' ? <Check className="w-3 h-3 text-emerald-500" /> : <Copy className="w-3 h-3" />}
                    Copiar
                  </button>
                </div>
                <p className="text-xs text-foreground leading-relaxed italic bg-card p-3 rounded-lg border border-emerald-500/20">
                  "{customCopy.scriptWhatsApp}"
                </p>
              </div>
              <span className="text-[10px] text-muted-foreground">
                Pronto para envio direto ou para configurar na mensagem de saudação.
              </span>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
