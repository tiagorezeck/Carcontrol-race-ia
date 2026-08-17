"use client";

import type { PlanoContaItem } from './mecanicaflow';

export type TipoAlvoMeta = 'valor_fixo' | 'percentual_receita' | 'variacao_percentual';
export type TipoComparacaoMeta = 'teto_maximo' | 'piso_minimo' | 'exato_proximo';

export type CategoriaAlvoMeta = 
  | 'plano_contas'        // Conta contábil específica (ex: 7.1.2 Pró-Labore, 7.2.1 Aluguel, 6.2.1 Peças, etc.)
  | 'receita_total'       // Faturamento Bruto Total
  | 'receita_servicos'    // Mão de Obra
  | 'receita_pecas'       // Peças & Acessórios
  | 'despesa_total'       // Total de Despesas / Saídas Operacionais
  | 'lucro_liquido'       // Lucro Líquido Operacional
  | 'margem_lucro'        // Margem de Lucro Líquido (%)
  | 'perdas_desperdicios'; // Perdas, Sucatas, Retrabalho, Garantias e Devoluções

export type StatusCumprimentoMeta = 'atingida' | 'nao_atingida' | 'em_alerta' | 'em_progresso';

export interface MetaFinanceira {
  id: string;
  titulo: string;               // Ex: "Manter Pró-Labore em R$ 5.000", "Redução de Perdas e Desperdício"
  categoriaAlvo: CategoriaAlvoMeta;
  planoContaCodigo?: string;    // Código da conta contábil vinculada (ex: "7.1.2", "9.2", "6.1.4", "5.2")
  planoContaNome?: string;      // Nome da conta contábil vinculada
  tipoAlvo: TipoAlvoMeta;       // 'valor_fixo' (R$), 'percentual_receita' (% da receita bruta), 'variacao_percentual' (% vs mês anterior)
  valorAlvo: number;            // Ex: 5000 (R$), 20 (20% da receita), -3 (-3% de redução vs mês anterior)
  tipoComparacao: TipoComparacaoMeta; // 'teto_maximo' (<= alvo), 'piso_minimo' (>= alvo), 'exato_proximo' (~ alvo com tolerância)
  toleranciaPercentual?: number;// Para 'exato_proximo', margem aceitável (padrão 5%)
  mesVigencia?: string;         // 'recorrente' ou mês específico 'YYYY-MM'
  observacoes?: string;
  ativo: boolean;
  criadoEm: string;
  criadoPor?: string;
}

export interface ResultadoApuracaoMeta {
  meta: MetaFinanceira;
  valorReal: number;            // Valor real em R$ apurado no período
  percentualReal?: number;      // % apurado (se for meta de % ou % sobre receita)
  valorBaseComparacao?: number; // Base comparativa (ex: valor do mês anterior ou receita bruta do mês)
  desvioValor: number;          // Diferença em R$ (Real - Alvo)
  desvioPercentual: number;     // Diferença em %
  progressoPercentual: number;  // 0 a 100%+
  status: StatusCumprimentoMeta;
  justificativa?: string;
  detalhesCalculo: string;
}

export interface FechamentoMesFinanceiro {
  id: string;
  mesAno: string;               // "2026-08"
  dataFechamento: string;
  responsavelNome: string;
  totalReceitas: number;
  totalDespesas: number;
  lucroLiquido: number;
  margemLucro: number;
  totalMetas: number;
  metasAtingidas: number;
  scoreMetasPercentual: number; // ex: 80%
  resultados: ResultadoApuracaoMeta[];
  statusFechamento: 'aberto' | 'fechado' | 'auditado';
  parecerDiretoria?: string;
  acoesCorretivas?: string;
}
