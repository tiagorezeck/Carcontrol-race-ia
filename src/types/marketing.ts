export type CanalMarketing = 'meta_ads' | 'google_ads' | 'whatsapp' | 'panfleto' | 'indicacao' | 'outro';

export type StatusCampanha = 'planejada' | 'ativa' | 'pausada' | 'finalizada';

export interface CampanhaMarketing {
  id: string;
  nome: string;
  canal: CanalMarketing;
  status: StatusCampanha;
  dataInicio: string; // YYYY-MM-DD
  dataFim?: string;   // YYYY-MM-DD
  orcamentoInvestido: number; // R$ investido
  servicoFoco?: string; // ex: 'Suspensão e Amortecedores', 'Alinhamento 3D', 'Revisão de Freios'
  publicoAlvo?: string;
  descricao?: string;
  codigoCupom?: string;
  tagRastreamento?: string; // ex: 'insta-suspensao', 'google-freios'
  cliques?: number;
  leadsGerados?: number;
  orcamentosGerados?: number;
  vendasFechadas?: number;
  receitaGerada?: number; // Calculada ou sincronizada com as OSs/vendas
  notas?: string;
}

export interface SugestaoIAMarketing {
  id: string;
  titulo: string;
  tipo: 'ponto_forte' | 'sazonalidade' | 'reativacao' | 'otimizacao' | 'copy_anuncio';
  impactoEstimado: 'alto' | 'medio' | 'baixo';
  servicoSugerido: string;
  justificativa: string;
  planoAcao: string[];
  sugestaoCopy: {
    tituloAnuncio: string;
    textoCorpo: string;
    chamadaAcao: string;
    scriptWhatsApp: string;
  };
  mesRecomendado?: string;
  dataGeracao?: string;
}

export interface AcaoCalendarioMarketing {
  id: string;
  mes: number; // 1 a 12
  titulo: string;
  descricao: string;
  servicosFoco: string[];
  publico: string;
  dicaEstrategica: string;
  status: 'sugerido' | 'em_andamento' | 'concluido';
}

export interface LinkWhatsAppRastreavel {
  id: string;
  campanhaId?: string;
  campanhaAssociada?: string;
  nome: string;
  origem?: string;
  telefone: string;
  telefoneDestino?: string;
  mensagemPrevia: string;
  mensagemPredefinida?: string;
  cupom?: string;
  urlGerada: string;
  cliques: number;
  ativo?: boolean;
  dataCriacao: string;
  criadoEm?: string;
}
