import type { ItemChecklistExecutado, RecomendacaoTecnica } from '@/types/mecanicaflow';

export function gerarRecomendacoesDoChecklist(itens: ItemChecklistExecutado[]): RecomendacaoTecnica[] {
  const recomendacoes: RecomendacaoTecnica[] = [];

  itens.forEach(item => {
    // REGRA 24: Se OK, N/A ou não verificado, NÃO gera serviço/recomendação
    if (item.classificacao === 'ok' || item.classificacao === 'na' || item.classificacao === 'nao_verificado') {
      return;
    }

    let prioridade: 'fazer_agora' | 'programar' | 'acompanhar' = 'programar';
    let tipoRecomendacao: 'corretiva' | 'preventiva' | 'acompanhamento' = 'preventiva';

    if (item.classificacao === 'critico') {
      prioridade = 'fazer_agora';
      tipoRecomendacao = 'corretiva';
    } else if (item.classificacao === 'recomendar') {
      prioridade = 'programar';
      tipoRecomendacao = 'preventiva';
    } else if (item.classificacao === 'atencao') {
      prioridade = 'acompanhar';
      tipoRecomendacao = 'acompanhamento';
    }

    const servicoNome = item.servicoNome || `Serviço de Manutenção (${item.itemNome})`;
    const pecaNome = item.pecaAssociadaNome || `Peça/Reparo para ${item.itemNome}`;
    const tempoEstimadoHoras = item.tempoEstimado || 1.0;

    recomendacoes.push({
      id: crypto.randomUUID(),
      itemId: item.itemId,
      itemNome: item.itemNome,
      grupoNome: item.grupoNome,
      classificacao: item.classificacao,
      prioridade,
      tipoRecomendacao,
      servicoNome,
      pecaNome,
      tempoEstimadoHoras,
      observacao: item.observacao
    });
  });

  return recomendacoes;
}
