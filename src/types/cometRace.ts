export type VehicleStage = 
  | 'wf_agendamento'
  | 'wf_checkin'
  | 'wf_diagnostico'
  | 'wf_orcamento'
  | 'wf_liberado'
  | 'wf_execucao'
  | 'wf_testes'
  | 'wf_finalizado'
  | 'entrada'
  | 'diagnostico'
  | 'orcamento'
  | 'execucao'
  | 'standby'
  | 'finalizacao'
  | 'podio'
  | string;

export interface CometVehicle {
  id: string;
  osNumber: string;
  placa: string;
  modelo: string;
  categoria: 'GT3' | 'RALLY' | 'SEDAN' | 'SUV' | 'SUPERCAR' | string;
  cliente: string;
  mecanicoId?: string;
  mecanicoNome?: string;
  stage: VehicleStage;
  boxSlot?: 'box-01' | 'box-02' | 'box-03';
  progress: number; // 0 to 100%
  tempoMinutos: number;
  statusTexto: string;
  corCarro: string; // Hex color for car sprite
  hasGarantia?: boolean;
  hasRetrabalho?: boolean;
  entrandoTimestamp: string;
  dataHora?: string;
  dataAgendamentoFormatada?: string;
  isLiberado?: boolean;
  semaphoro?: 'red' | 'green';
}

export interface CometBox {
  id: 'box-01' | 'box-02' | 'box-03';
  nome: string;
  especialidade: string;
  mecanicoPadrao: string;
  mecanicoNivel: string;
  mecanicoFoto?: string;
  veiculoAtualId?: string;
}

export interface CometMechanic {
  id: string;
  nome: string;
  cargo: string; // Ex: 'Especialista', 'Mecânico', 'Auxiliar'
  nivel: number;
  pontos: number;
  pontosGanhosHoje: number;
  xpAtual: number;
  xpProximoNivel: number;
  posicaoRanking: number;
  medalha: 'ouro' | 'prata' | 'bronze';
  badgeTexto: string;
  avatarUrl: string;
}

export type MissionEscopo = 'geral' | 'individual';

export type MissionCategoria = 
  | 'faturamento_dia'
  | 'entregas_podio'
  | 'orcamentos_aprovados'
  | 'checkins_dia'
  | 'tempo_box'
  | 'entrega_especifica'
  | 'personalizada';

export interface CometMission {
  id: string;
  titulo: string;
  descricao?: string;
  tipo: 'Daily' | 'Weekly';
  escopo: MissionEscopo; // 'geral' (oficina) ou 'individual' (colaborador)
  categoria: MissionCategoria;
  recompensaXp: number;
  recompensaPts: number;
  progressoAtual: number;
  progressoTotal: number;
  unidade?: string; // Ex: 'R$', 'carros', 'OSs', '%'
  concluida: boolean;
  modoApuracao?: 'automatico' | 'manual'; // Define se é calculada pelo sistema ou atualizada manualmente
  
  // Atribuição individual
  colaboradorId?: string;
  colaboradorNome?: string;
  colaboradorAvatar?: string;
  
  // Detalhes de entrega pontual
  veiculoPlaca?: string;
  osNumero?: number | string;
  horarioLimite?: string; // Ex: '15:00'
  dataMeta?: string; // YYYY-MM-DD
  
  // Auditoria
  dataConclusao?: string;
  atingidaNoPrazo?: boolean;
}

export interface HistoricoMetasDia {
  data: string; // YYYY-MM-DD
  faturamentoReal: number;
  faturamentoMeta: number;
  entregasReal: number;
  entregasMeta: number;
  aprovacoesReal: number;
  aprovacoesMeta: number;
  checkinsReal: number;
  taxaAtingimentoGeral: number; // Porcentagem de metas atingidas
  missoes: CometMission[];
}

export interface TelemetryEvent {
  id: string;
  hora: string;
  tipo: 'checkin' | 'box' | 'orcamento' | 'standby' | 'podio' | 'radio';
  titulo: string;
  descricao: string;
  veiculoPlaca?: string;
}

export type WeatherMode = 'day' | 'rain' | 'night';
export type RaceTheme = 'race-theme' | 'neon-circuit' | 'dark-pitwall' | 'cyberpunk';
export type ActiveTab = 'race-control' | 'kanban' | 'flow-platform';
