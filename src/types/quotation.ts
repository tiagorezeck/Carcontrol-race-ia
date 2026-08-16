import { ItemCotacao, CotacaoFornecedor } from './mecanicaflow';

export type StatusCotacao = 'aberta' | 'finalizada' | 'cancelada';

export interface PrecoCotacao {
  id: string;
  item_id: string;
  preco_unitario: number;
  desconto: number;
  valor_total: number;
}

export interface FornecedorCotacaoItem {
  id: string;
  fornecedorId: string;
  valorTotal: number;
  prazoEntrega?: string;
  condicaoPagamento?: string;
  observacoes?: string;
  respondido_em?: string;
  precos: PrecoCotacao[];
}

export interface Cotacao {
  id: string;
  os_id: string;
  status: StatusCotacao;
  data_criacao: string;
  itensCotacao: ItemCotacao[];
  cotacoesFornecedores: FornecedorCotacaoItem[];
}

export interface CotacaoMetrics {
  melhorPrecoPorItem: Record<string, { fornecedorId: string; valor: number }>;
  melhorFornecedorGeral: string;
  economiaTotal: number;
  participantes: number;
  pecasSemResposta: number;
  melhorPrazo: string;
}