import type { MecanicaflowData } from '@/types/mecanicaflow';
import type { SugestaoIAMarketing } from '@/types/marketing';

export class MarketingAIService {
  /**
   * Analisa a base real de dados da oficina (serviços mais faturados, tickets, clientes inativos)
   * e gera insights de marketing, sugestões de campanhas para pontos fortes e oportunidades sazonais.
   */
  async gerarSugestaoCampanhas(data: MecanicaflowData): Promise<SugestaoIAMarketing[]> {
    // 1. Extrair métricas reais dos serviços e OSs
    const servicosPerformance: Record<string, { faturamento: number; contagem: number }> = {};
    
    // Ler itens de vendas
    (data.vendas || []).forEach(v => {
      (v.itens || []).forEach(item => {
        const desc = item.descricao.trim();
        if (!servicosPerformance[desc]) servicosPerformance[desc] = { faturamento: 0, contagem: 0 };
        servicosPerformance[desc].faturamento += (item.quantidade || 1) * (item.valorUnitario || 0);
        servicosPerformance[desc].contagem += item.quantidade || 1;
      });
    });

    // Ler serviços de Ordens de Serviço faturadas
    (data.ordensServico || []).forEach(os => {
      if (os.statusId === 'wf_finalizado' || os.statusId === 'st6') {
        (os.servicos || []).forEach(s => {
          const desc = s.nome?.trim() || 'Serviço Mecânico Geral';
          if (!servicosPerformance[desc]) servicosPerformance[desc] = { faturamento: 0, contagem: 0 };
          servicosPerformance[desc].faturamento += s.valor || 0;
          servicosPerformance[desc].contagem += 1;
        });
      }
    });

    const rankingServicos = Object.entries(servicosPerformance)
      .map(([nome, info]) => ({ nome, ...info }))
      .sort((a, b) => b.faturamento - a.faturamento);

    const topServico1 = rankingServicos[0]?.nome || 'Suspensão, Amortecedores e Alinhamento 3D';
    const topServico2 = rankingServicos[1]?.nome || 'Freios, Discos e Pastilhas';
    const topServico3 = rankingServicos[2]?.nome || 'Revisão Preventiva & Troca de Óleo';

    // 2. Verificar clientes inativos (+90 dias)
    const agora = new Date().getTime();
    const clientesInativos = (data.clientes || []).filter(c => {
      const dataUltima = c.ultimaVisita || c.dataCadastro;
      if (!dataUltima) return false;
      const diffDias = (agora - new Date(dataUltima).getTime()) / (1000 * 60 * 60 * 24);
      return diffDias > 90;
    });

    // 3. Tentar gerar com Gemini se API Key disponível
    const config = data.oficinaConfig || {};
    const activeModel = config.aiModels?.find(m => m.isActive) || { provider: 'google', modelId: 'gemini-3.8-flash', name: 'Google Gemini 3.8 Flash' };
    const envObj = (typeof process !== 'undefined' && process.env) ? (process.env as Record<string, string | undefined>) : {};
    const apiKey = (activeModel.provider === 'google' ? config.geminiApiKey : config.openRouterApiKey)
      ?.trim() || import.meta.env.VITE_GEMINI_API_KEY || envObj.GEMINI_API_KEY || envObj.VITE_GEMINI_API_KEY || "";

    if (apiKey) {
      try {
        const prompt = `Você é um diretor de marketing e crescimento especializado no setor automotivo e oficinas mecânicas de alta performance.
Analise os dados reais da oficina mecânica e retorne APENAS um array JSON de 3 sugestões de campanhas de marketing estruturadas.

DADOS REAIS DA OFICINA:
- Serviços mais lucrativos/faturados: 1. ${topServico1}, 2. ${topServico2}, 3. ${topServico3}
- Total de clientes cadastrados: ${data.clientes?.length || 0}
- Clientes sem retorno há mais de 90 dias (base inativa): ${clientesInativos.length}
- Mês atual: ${new Date().toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' })}

Formato de saída estritamente JSON:
[
  {
    "id": "sug-1",
    "titulo": "Título atrativo da campanha",
    "tipo": "ponto_forte",
    "impactoEstimado": "alto",
    "servicoSugerido": "${topServico1}",
    "justificativa": "Explicação baseada nos dados",
    "planoAcao": ["passo 1", "passo 2", "passo 3"],
    "sugestaoCopy": {
      "tituloAnuncio": "Headline forte para Instagram/Facebook",
      "textoCorpo": "Texto persuasivo com dor/solução",
      "chamadaAcao": "CTA claro",
      "scriptWhatsApp": "Mensagem para disparo ou atendimento no WhatsApp"
    },
    "mesRecomendado": "Nome do Mês"
  }
]`;

        const modelClean = (activeModel.modelId || 'gemini-3.7-flash').replace(/^models\//, '');
        const url = `https://generativelanguage.googleapis.com/v1beta/models/${modelClean}:generateContent?key=${apiKey}`;
        
        const res = await fetch(url, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ 
            contents: [{ parts: [{ text: prompt }] }],
            generationConfig: { temperature: 0.7, responseMimeType: "application/json" }
          })
        });

        if (res.ok) {
          const resData = await res.json();
          const text = resData.candidates?.[0]?.content?.parts?.[0]?.text;
          if (text) {
            const parsed = JSON.parse(text);
            if (Array.isArray(parsed) && parsed.length > 0) {
              return parsed.map((item, idx) => ({
                id: item.id || `sug-ai-${Date.now()}-${idx}`,
                titulo: item.titulo || 'Oportunidade Comercial',
                tipo: item.tipo || 'ponto_forte',
                impactoEstimado: item.impactoEstimado || 'alto',
                servicoSugerido: item.servicoSugerido || topServico1,
                justificativa: item.justificativa || 'Identificado alto potencial de retorno.',
                planoAcao: Array.isArray(item.planoAcao) ? item.planoAcao : ['Divulgar no Instagram', 'Enviar para base de clientes'],
                sugestaoCopy: item.sugestaoCopy || {
                  tituloAnuncio: 'Revisão Especializada para seu Carro',
                  textoCorpo: 'Garanta a segurança da sua viagem.',
                  chamadaAcao: 'Agende agora pelo WhatsApp',
                  scriptWhatsApp: 'Olá! Temos horários especiais para seu veículo.'
                },
                mesRecomendado: item.mesRecomendado || 'Imediato',
                dataGeracao: new Date().toISOString()
              }));
            }
          }
        }
      } catch (err) {
        console.warn("[MarketingAIService] Fallback para heurística local:", err);
      }
    }

    // Heurística local de inteligência de negócios se Gemini não responder
    return [
      {
        id: `sug-ponto-forte-${Date.now()}`,
        titulo: `Potencializar ${topServico1} (Ponto Forte da Oficina)`,
        tipo: 'ponto_forte',
        impactoEstimado: 'alto',
        servicoSugerido: topServico1,
        justificativa: `O histórico de vendas aponta ${topServico1} como um dos serviços de maior giro e maior margem da sua oficina. Anunciar o que você já é referência gera conversão até 3x mais rápida.`,
        planoAcao: [
          `Publicar vídeos curtos gravando testes reais de ${topServico1} no elevador do pátio`,
          'Oferecer diagnóstico preliminar sem custo para atrair o cliente para o orçamento presencial',
          'Criar link de WhatsApp com mensagem personalizada para este serviço'
        ],
        sugestaoCopy: {
          tituloAnuncio: `Barulhos ou instabilidade ao dirigir? Cuidado com ${topServico1}! 🚗💨`,
          textoCorpo: 'Folgas e desgastes comprometem a segurança da sua família e estragam os pneus rapidamente. Nossa equipe é especialista em diagnóstico com equipamentos de última geração.',
          chamadaAcao: 'Clique aqui e agende um diagnóstico gratuito!',
          scriptWhatsApp: `Olá! Vi o anúncio de ${topServico1} e gostaria de agendar uma avaliação para meu carro.`
        },
        mesRecomendado: 'Foco Contínuo',
        dataGeracao: new Date().toISOString()
      },
      {
        id: `sug-reativacao-${Date.now()}`,
        titulo: `Campanha de Reativação: ${clientesInativos.length || 'Dezenas de'} Clientes Inativos`,
        tipo: 'reativacao',
        impactoEstimado: 'alto',
        servicoSugerido: 'Check-up Preventivo + Troca de Óleo e Filtros',
        justificativa: `Identificamos ${clientesInativos.length} clientes na sua base cadastrada que não passam pela oficina há mais de 3 meses. Recuperar um cliente antigo tem custo próximo de zero e gera faturamento imediato.`,
        planoAcao: [
          'Enviar mensagem de lembrete personalizada no WhatsApp com cupom exclusivo de retorno',
          'Oferecer cortesia simples (ex: higienização de ar condicionado ou checagem de bateria) na execução do serviço',
          'Disparar em lotes de 15 a 20 clientes por dia para não sobrecarregar a equipe de atendimento'
        ],
        sugestaoCopy: {
          tituloAnuncio: 'Seu carro merece voltar para as mãos de quem você confia 🔧✨',
          textoCorpo: 'Clientes especiais da nossa oficina: agende sua revisão preventiva neste mês e ganhe um check-up de 25 itens sem nenhum custo!',
          chamadaAcao: 'Quero garantir minha condição especial de retorno!',
          scriptWhatsApp: 'Olá! Notamos que faz algum tempo desde a última visita do seu carro. Preparamos uma condição VIP para sua próxima revisão nesta semana. Vamos agendar?'
        },
        mesRecomendado: 'Imediato',
        dataGeracao: new Date().toISOString()
      },
      {
        id: `sug-sazonal-${Date.now()}`,
        titulo: `Aceleração Comercial Sazonal: ${topServico2}`,
        tipo: 'sazonalidade',
        impactoEstimado: 'medio',
        servicoSugerido: topServico2,
        justificativa: `Alta demanda projetada para o período. A combinação de ${topServico2} em pacote com serviços complementares eleva o ticket médio em mais de 25%.`,
        planoAcao: [
          'Montar combo fechado com mão de obra + peças inclusas',
          'Divulgar no Instagram e status do WhatsApp com imagens de peças novas vs desgastadas',
          'Estabelecer meta de vendas de combos para os consultores técnicos'
        ],
        sugestaoCopy: {
          tituloAnuncio: `Promoção Especial: Combo ${topServico2} com garantia estendida 🛡️`,
          textoCorpo: 'Não deixe o problema piorar. Agende hoje mesmo com condições facilitadas de pagamento em até 6x sem juros.',
          chamadaAcao: 'Consultar disponibilidade de horário!',
          scriptWhatsApp: `Olá! Gostaria de consultar os valores do Combo promocional de ${topServico2}.`
        },
        mesRecomendado: 'Próximos 30 dias',
        dataGeracao: new Date().toISOString()
      }
    ];
  }

  /**
   * Gera textos persuasivos de anúncios (Instagram/Facebook, Google, WhatsApp) para um serviço específico
   */
  async gerarCopyPersonalizada(servico: string, objetivo: string, data?: MecanicaflowData): Promise<{
    anuncioInstagram: { titulo: string; legenda: string; hashtags: string };
    anuncioGoogle: { titulos: string[]; descricoes: string[] };
    scriptWhatsApp: string;
  }> {
    const nomeOficina = data?.oficinaConfig?.nomeOficina || 'Nossa Oficina';
    
    return {
      anuncioInstagram: {
        titulo: `Problemas com ${servico}? Não espere o carro parar! ⚠️`,
        legenda: `Se você está sentindo barulhos estranhos, vibrações ou perda de rendimento, o seu veículo está te avisando.\n\nNa ${nomeOficina}, realizamos o diagnóstico completo de ${servico} com tecnologia de ponta e peças de 1ª linha com garantia.\n\n✅ Atendimento rápido e transparente\n✅ Parcelamento facilitado\n✅ Diagnóstico computadorizado\n\n👉 Toque no link da bio ou envie uma mensagem agora mesmo para garantir seu agendamento!`,
        hashtags: '#oficinamecanica #mecanica #revisaoautomotiva #' + servico.toLowerCase().replace(/[^a-z0-9]/g, '') + ' #carroseguro #manutencaopreventiva'
      },
      anuncioGoogle: {
        titulos: [
          `${servico} Especializada | ${nomeOficina}`,
          `Troca de ${servico} em Promoção`,
          `Orçamento Rápido de ${servico}`,
          `Oficina Mecânica com Garantia`
        ],
        descricoes: [
          `Especialistas em ${servico}. Diagnóstico rápido, peças originais e parcelamento facilitado. Agende hoje!`,
          `Não arrisque sua segurança na estrada. Faça a revisão de ${servico} na ${nomeOficina}. Clique e fale conosco.`
        ]
      },
      scriptWhatsApp: `Olá! Aqui é da equipe da ${nomeOficina}. Vi que você tem interesse em fazer a revisão de *${servico}*. Temos uma condição especial para atendimentos nesta semana com check-up de segurança incluso. Qual o modelo e ano do seu carro para eu verificar o melhor horário?`
    };
  }
}
