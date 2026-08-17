"use client";

import type { MecanicaflowData, Despesa, Venda, MovimentacaoCaixa } from '@/types/mecanicaflow';
import type { MetaFinanceira, ResultadoApuracaoMeta, FechamentoMesFinanceiro, StatusCumprimentoMeta } from '@/types/metasFinanceiras';

/**
 * Retorna as datas de início e fim no formato YYYY-MM-DD para um mêsAno (YYYY-MM)
 */
export function getMonthDateRange(mesAno: string): { inicio: string; fim: string; mesAnterior: string } {
  const [yearStr, monthStr] = mesAno.split('-');
  const year = parseInt(yearStr, 10);
  const month = parseInt(monthStr, 10); // 1-12

  const firstDay = new Date(year, month - 1, 1);
  const lastDay = new Date(year, month, 0);

  const prevMonthDate = new Date(year, month - 2, 1);
  const prevYearStr = prevMonthDate.getFullYear();
  const prevMonthStr = String(prevMonthDate.getMonth() + 1).padStart(2, '0');
  const mesAnterior = `${prevYearStr}-${prevMonthStr}`;

  const pad = (n: number) => String(n).padStart(2, '0');
  const inicio = `${year}-${pad(month)}-01`;
  const fim = `${year}-${pad(month)}-${pad(lastDay.getDate())}`;

  return { inicio, fim, mesAnterior };
}

/**
 * Calcula os totais de receitas, despesas e categorias contábeis de um período
 */
export function calcularMetricasPeriodo(data: MecanicaflowData, mesAno: string) {
  const { inicio, fim } = getMonthDateRange(mesAno);

  // Vendas / Receitas no período
  const vendasMes = (data.vendas || []).filter(v => {
    const d = v.dataVenda || (v as unknown as { data?: string }).data || '';
    return d >= inicio && d <= fim && v.status !== 'cancelada';
  });

  const receitaTotal = vendasMes.reduce((sum, v) => sum + (v.valorTotal || 0), 0);
  
  const receitaServicos = vendasMes.reduce((sum, v) => {
    const servicosVal = (v.servicos || []).reduce((s, it) => s + (it.valorTotal || (it.quantidade * it.valorUnitario) || 0), 0);
    return sum + servicosVal;
  }, 0);

  const receitaPecas = Math.max(0, receitaTotal - receitaServicos);

  // Despesas no período
  const despesasMes = (data.despesas || []).filter(d => {
    const dt = d.dataPagamento || d.dataVencimento || '';
    return dt >= inicio && dt <= fim;
  });

  const despesaTotal = despesasMes.reduce((sum, d) => sum + (d.valor || 0), 0);
  const lucroLiquido = receitaTotal - despesaTotal;
  const margemLucro = receitaTotal > 0 ? (lucroLiquido / receitaTotal) * 100 : 0;

  // Mapeamento de despesas por categoria/conta
  const despesasPorConta: Record<string, number> = {};
  let totalPerdasEDesperdicios = 0;

  despesasMes.forEach(d => {
    const cat = (d.categoria || '').trim().toLowerCase();
    const val = Number(d.valor || 0);

    // Identifica perdas, avarias, garantias, desperdícios, sucatas, retrabalho ou contas 5.2 / 9.2
    const isPerda = 
      cat.includes('perda') ||
      cat.includes('desperdicio') ||
      cat.includes('desperdício') ||
      cat.includes('avaria') ||
      cat.includes('sucata') ||
      cat.includes('retrabalho') ||
      cat.includes('devolu') ||
      cat.includes('garantia') ||
      cat.startsWith('5.2') ||
      cat.startsWith('9.2') ||
      (d.descricao && (
        d.descricao.toLowerCase().includes('perda') ||
        d.descricao.toLowerCase().includes('desperdício') ||
        d.descricao.toLowerCase().includes('avaria') ||
        d.descricao.toLowerCase().includes('sucata') ||
        d.descricao.toLowerCase().includes('retrabalho')
      ));

    if (isPerda) {
      totalPerdasEDesperdicios += val;
    }

    // Registra pelo nome exato e normalizado
    despesasPorConta[cat] = (despesasPorConta[cat] || 0) + val;
  });

  return {
    mesAno,
    inicio,
    fim,
    receitaTotal,
    receitaServicos,
    receitaPecas,
    despesaTotal,
    lucroLiquido,
    margemLucro,
    totalPerdasEDesperdicios,
    despesasMes,
    despesasPorConta
  };
}

/**
 * Apura os resultados de uma lista de Metas Financeiras para um determinado mês
 */
export function apurarMetasMes(
  mesAno: string,
  metas: MetaFinanceira[],
  data: MecanicaflowData
): {
  mesAno: string;
  metricasMes: ReturnType<typeof calcularMetricasPeriodo>;
  metricasMesAnterior: ReturnType<typeof calcularMetricasPeriodo>;
  resultados: ResultadoApuracaoMeta[];
  totalMetas: number;
  metasAtingidas: number;
  scoreMetasPercentual: number;
} {
  const { mesAnterior } = getMonthDateRange(mesAno);
  const metricasMes = calcularMetricasPeriodo(data, mesAno);
  const metricasMesAnterior = calcularMetricasPeriodo(data, mesAnterior);

  // Filtra metas aplicáveis para o mês (recorrentes ou do mês específico) e ativas
  const metasAplicaveis = metas.filter(m => {
    if (!m.ativo) return false;
    if (!m.mesVigencia || m.mesVigencia === 'recorrente') return true;
    return m.mesVigencia === mesAno;
  });

  const resultados: ResultadoApuracaoMeta[] = metasAplicaveis.map(meta => {
    let valorReal = 0;
    let percentualReal: number | undefined = undefined;
    let valorBaseComparacao: number | undefined = undefined;
    let detalhesCalculo = '';

    // 1. Extração do valor real apurado com base na Categoria Alvo
    switch (meta.categoriaAlvo) {
      case 'receita_total':
        valorReal = metricasMes.receitaTotal;
        detalhesCalculo = `Faturamento bruto total apurado nas vendas do mês: R$ ${valorReal.toFixed(2)}`;
        break;

      case 'receita_servicos':
        valorReal = metricasMes.receitaServicos;
        detalhesCalculo = `Faturamento em Mão de Obra de Serviços: R$ ${valorReal.toFixed(2)}`;
        break;

      case 'receita_pecas':
        valorReal = metricasMes.receitaPecas;
        detalhesCalculo = `Faturamento em Venda de Peças e Insumos: R$ ${valorReal.toFixed(2)}`;
        break;

      case 'despesa_total':
        valorReal = metricasMes.despesaTotal;
        detalhesCalculo = `Total de saídas e despesas operacionais do mês: R$ ${valorReal.toFixed(2)}`;
        break;

      case 'lucro_liquido':
        valorReal = metricasMes.lucroLiquido;
        detalhesCalculo = `Lucro Líquido apurado (Receitas - Despesas): R$ ${valorReal.toFixed(2)}`;
        break;

      case 'margem_lucro':
        valorReal = metricasMes.lucroLiquido;
        percentualReal = metricasMes.margemLucro;
        detalhesCalculo = `Margem Líquida (${percentualReal.toFixed(1)}%) sobre Receita de R$ ${metricasMes.receitaTotal.toFixed(2)}`;
        break;

      case 'perdas_desperdicios':
        valorReal = metricasMes.totalPerdasEDesperdicios;
        if (metricasMes.receitaTotal > 0) {
          percentualReal = (valorReal / metricasMes.receitaTotal) * 100;
        }
        detalhesCalculo = `Perdas, avarias, retrabalho e devoluções: R$ ${valorReal.toFixed(2)}`;
        break;

      case 'plano_contas':
      default: {
        // Busca despesas cuja categoria ou código coincida com o plano de contas
        const cod = (meta.planoContaCodigo || '').toLowerCase();
        const nome = (meta.planoContaNome || '').toLowerCase();

        let soma = 0;
        metricasMes.despesasMes.forEach(d => {
          const cat = (d.categoria || '').toLowerCase();
          const desc = (d.descricao || '').toLowerCase();
          
          if (
            (cod && cat.includes(cod)) ||
            (nome && cat.includes(nome)) ||
            (nome && desc.includes(nome)) ||
            (cod && desc.includes(cod))
          ) {
            soma += Number(d.valor || 0);
          }
        });

        // Caso seja pró-labore e não tenha despesa lançada no mês, mas tenha na configuração da oficina
        if (soma === 0 && (nome.includes('pró-labore') || nome.includes('pro-labore') || cod.includes('7.1.2'))) {
          // Se tiver valor de folha/pró-labore cadastrado nas despesas operacionais da oficina
          soma = metricasMes.despesasPorConta['pró-labore de sócios / diretoria'] || 
                 metricasMes.despesasPorConta['pró-labore'] || 
                 metricasMes.despesasPorConta['7.1.2'] || 
                 0;
        }

        valorReal = soma;
        detalhesCalculo = `Total apurado na conta [${meta.planoContaCodigo || ''} - ${meta.planoContaNome || meta.titulo}]: R$ ${valorReal.toFixed(2)}`;
        break;
      }
    }

    // 2. Análise do Tipo de Alvo (Valor Fixo R$, % da Receita, ou % de Variação)
    let desvioValor = 0;
    let desvioPercentual = 0;
    let progressoPercentual = 0;
    let status: StatusCumprimentoMeta = 'atingida';

    if (meta.tipoAlvo === 'valor_fixo') {
      // Meta em R$ (Ex: Manter pró-labore em R$ 5.000,00 ou Teto de despesas em R$ 12.000)
      valorBaseComparacao = meta.valorAlvo;
      desvioValor = valorReal - meta.valorAlvo;
      desvioPercentual = meta.valorAlvo > 0 ? (desvioValor / meta.valorAlvo) * 100 : 0;

      if (meta.tipoComparacao === 'teto_maximo') {
        // Ex: Despesas/Perdas devem ser menores ou iguais ao teto
        if (valorReal <= meta.valorAlvo) {
          status = 'atingida';
          progressoPercentual = meta.valorAlvo > 0 ? Math.min(100, (valorReal / meta.valorAlvo) * 100) : 100;
        } else if (valorReal <= meta.valorAlvo * 1.1) {
          status = 'em_alerta'; // Estourou em até 10%
          progressoPercentual = 110;
        } else {
          status = 'nao_atingida';
          progressoPercentual = (valorReal / meta.valorAlvo) * 100;
        }
      } else if (meta.tipoComparacao === 'piso_minimo') {
        // Ex: Faturamento ou Lucro deve atingir pelo menos o piso
        progressoPercentual = meta.valorAlvo > 0 ? (valorReal / meta.valorAlvo) * 100 : 100;
        if (valorReal >= meta.valorAlvo) {
          status = 'atingida';
        } else if (valorReal >= meta.valorAlvo * 0.85) {
          status = 'em_alerta';
        } else {
          status = 'nao_atingida';
        }
      } else {
        // 'exato_proximo' (Ex: Manter pró-labore em R$ 5.000,00 com tolerância de 5%)
        const tol = (meta.toleranciaPercentual ?? 5) / 100;
        const minAceitavel = meta.valorAlvo * (1 - tol);
        const maxAceitavel = meta.valorAlvo * (1 + tol);

        progressoPercentual = meta.valorAlvo > 0 ? (valorReal / meta.valorAlvo) * 100 : 100;

        if (valorReal >= minAceitavel && valorReal <= maxAceitavel) {
          status = 'atingida';
        } else if (valorReal < minAceitavel) {
          status = 'em_alerta';
        } else {
          status = 'nao_atingida';
        }
      }

    } else if (meta.tipoAlvo === 'percentual_receita') {
      // Meta como % da receita bruta (Ex: Perdas <= 2% da receita, Margem de Lucro >= 25%)
      valorBaseComparacao = metricasMes.receitaTotal;
      const pctApurado = metricasMes.receitaTotal > 0 ? (valorReal / metricasMes.receitaTotal) * 100 : 0;
      percentualReal = pctApurado;

      desvioPercentual = pctApurado - meta.valorAlvo;
      const valorEsperado = (meta.valorAlvo / 100) * metricasMes.receitaTotal;
      desvioValor = valorReal - valorEsperado;

      if (meta.tipoComparacao === 'teto_maximo') {
        if (pctApurado <= meta.valorAlvo) {
          status = 'atingida';
          progressoPercentual = meta.valorAlvo > 0 ? Math.min(100, (pctApurado / meta.valorAlvo) * 100) : 100;
        } else {
          status = pctApurado <= meta.valorAlvo * 1.15 ? 'em_alerta' : 'nao_atingida';
          progressoPercentual = meta.valorAlvo > 0 ? (pctApurado / meta.valorAlvo) * 100 : 120;
        }
      } else {
        // piso_minimo
        progressoPercentual = meta.valorAlvo > 0 ? (pctApurado / meta.valorAlvo) * 100 : 100;
        if (pctApurado >= meta.valorAlvo) {
          status = 'atingida';
        } else {
          status = pctApurado >= meta.valorAlvo * 0.8 ? 'em_alerta' : 'nao_atingida';
        }
      }

    } else if (meta.tipoAlvo === 'variacao_percentual') {
      // Meta de Variação em relação ao Mês Anterior (Ex: Redução de Perdas em -3%)
      // Obter o valor da mesma métrica no mês anterior
      let valorMesAnterior = 0;
      if (meta.categoriaAlvo === 'perdas_desperdicios') {
        valorMesAnterior = metricasMesAnterior.totalPerdasEDesperdicios;
      } else if (meta.categoriaAlvo === 'receita_total') {
        valorMesAnterior = metricasMesAnterior.receitaTotal;
      } else if (meta.categoriaAlvo === 'despesa_total') {
        valorMesAnterior = metricasMesAnterior.despesaTotal;
      } else if (meta.categoriaAlvo === 'lucro_liquido') {
        valorMesAnterior = metricasMesAnterior.lucroLiquido;
      } else {
        // Conta específica
        const cod = (meta.planoContaCodigo || '').toLowerCase();
        const nome = (meta.planoContaNome || '').toLowerCase();
        metricasMesAnterior.despesasMes.forEach(d => {
          const cat = (d.categoria || '').toLowerCase();
          const desc = (d.descricao || '').toLowerCase();
          if ((cod && cat.includes(cod)) || (nome && cat.includes(nome)) || (nome && desc.includes(nome))) {
            valorMesAnterior += Number(d.valor || 0);
          }
        });
      }

      valorBaseComparacao = valorMesAnterior;

      let variacaoEfetivaPct = 0;
      if (valorMesAnterior > 0) {
        variacaoEfetivaPct = ((valorReal - valorMesAnterior) / valorMesAnterior) * 100;
      } else if (valorReal === 0) {
        variacaoEfetivaPct = 0;
      } else {
        variacaoEfetivaPct = 100;
      }

      percentualReal = variacaoEfetivaPct;
      desvioPercentual = variacaoEfetivaPct - meta.valorAlvo;
      desvioValor = valorReal - (valorMesAnterior * (1 + (meta.valorAlvo / 100)));

      // Se o alvo for negativo (ex: -3%), significa redução de 3%
      if (meta.valorAlvo < 0) {
        // Queremos que a variação seja MENOR ou IGUAL ao alvo negativo (ex: -5% é melhor que -3%)
        if (variacaoEfetivaPct <= meta.valorAlvo) {
          status = 'atingida';
          progressoPercentual = 100;
        } else if (variacaoEfetivaPct <= 0) {
          // Houve redução, mas não atingiu a meta total de -3% (ex: reduziu -1.5%)
          status = 'em_alerta';
          progressoPercentual = Math.abs(variacaoEfetivaPct) / Math.abs(meta.valorAlvo) * 100;
        } else {
          // Aumentou em vez de reduzir
          status = 'nao_atingida';
          progressoPercentual = 0;
        }
      } else {
        // Alvo positivo (ex: Crescimento de +10%)
        if (variacaoEfetivaPct >= meta.valorAlvo) {
          status = 'atingida';
          progressoPercentual = 100;
        } else if (variacaoEfetivaPct > 0) {
          status = 'em_alerta';
          progressoPercentual = (variacaoEfetivaPct / meta.valorAlvo) * 100;
        } else {
          status = 'nao_atingida';
          progressoPercentual = 0;
        }
      }
    }

    return {
      meta,
      valorReal,
      percentualReal,
      valorBaseComparacao,
      desvioValor,
      desvioPercentual,
      progressoPercentual: Math.max(0, Math.min(200, progressoPercentual)),
      status,
      detalhesCalculo
    };
  });

  const totalMetas = resultados.length;
  const metasAtingidas = resultados.filter(r => r.status === 'atingida').length;
  const scoreMetasPercentual = totalMetas > 0 ? Math.round((metasAtingidas / totalMetas) * 100) : 0;

  return {
    mesAno,
    metricasMes,
    metricasMesAnterior,
    resultados,
    totalMetas,
    metasAtingidas,
    scoreMetasPercentual
  };
}

/**
 * Metas pré-configuradas de exemplo recomendadas para oficinas automotivas de excelência
 */
export const DEFAULT_METAS_FINANCEIRAS: MetaFinanceira[] = [
  {
    id: 'meta_prolabore_fixo',
    titulo: 'Manter Pró-Labore em R$ 5.000,00',
    categoriaAlvo: 'plano_contas',
    planoContaCodigo: '7.1.2',
    planoContaNome: 'Pró-Labore de Sócios / Diretoria',
    tipoAlvo: 'valor_fixo',
    valorAlvo: 5000,
    tipoComparacao: 'exato_proximo',
    toleranciaPercentual: 5,
    mesVigencia: 'recorrente',
    observacoes: 'Garantir a disciplina financeira de manter o pró-labore fixado sem retiradas descontroladas.',
    ativo: true,
    criadoEm: '2026-01-01'
  },
  {
    id: 'meta_reducao_perdas',
    titulo: 'Redução de Perdas & Retrabalho (-3%)',
    categoriaAlvo: 'perdas_desperdicios',
    planoContaCodigo: '9.2',
    planoContaNome: 'Despesas Não Operacionais / Perdas e Devoluções',
    tipoAlvo: 'variacao_percentual',
    valorAlvo: -3,
    tipoComparacao: 'teto_maximo',
    mesVigencia: 'recorrente',
    observacoes: 'Meta de melhoria contínua na qualidade técnica para diminuir refugo, quebras e retrabalho.',
    ativo: true,
    criadoEm: '2026-01-01'
  },
  {
    id: 'meta_faturamento_servicos',
    titulo: 'Faturamento Mão de Obra >= R$ 35.000',
    categoriaAlvo: 'receita_servicos',
    planoContaCodigo: '4.2',
    planoContaNome: 'Receita de Prestação de Serviços',
    tipoAlvo: 'valor_fixo',
    valorAlvo: 35000,
    tipoComparacao: 'piso_minimo',
    mesVigencia: 'recorrente',
    observacoes: 'Piso mínimo de vendas de mão de obra para cobrir custos fixos e comissões da equipe.',
    ativo: true,
    criadoEm: '2026-01-01'
  },
  {
    id: 'meta_margem_lucro',
    titulo: 'Margem de Lucro Líquido >= 20%',
    categoriaAlvo: 'margem_lucro',
    tipoAlvo: 'percentual_receita',
    valorAlvo: 20,
    tipoComparacao: 'piso_minimo',
    mesVigencia: 'recorrente',
    observacoes: 'Sustentabilidade financeira do negócio com margem líquida saudável no fechamento.',
    ativo: true,
    criadoEm: '2026-01-01'
  },
  {
    id: 'meta_teto_custos_adm',
    titulo: 'Teto de Despesas Administrativas Gerais (R$ 8.000)',
    categoriaAlvo: 'plano_contas',
    planoContaCodigo: '7.7',
    planoContaNome: 'Despesas Administrativas Gerais',
    tipoAlvo: 'valor_fixo',
    valorAlvo: 8000,
    tipoComparacao: 'teto_maximo',
    mesVigencia: 'recorrente',
    observacoes: 'Controle rigoroso de gastos administrativos, insumos de escritório e taxas.',
    ativo: true,
    criadoEm: '2026-01-01'
  }
];
