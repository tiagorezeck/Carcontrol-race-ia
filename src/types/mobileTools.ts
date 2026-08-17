export type MobileToolId = 
  | 'crm_leads'
  | 'pos_venda'
  | 'cotacao_proposta'
  | 'checkin_rapido'
  | 'race_control_pista'
  | 'timer_execucao'
  | 'laudo_fotos'
  | 'requisicao_pecas'
  | 'contas_pagar_receber'
  | 'carlos_fin_lancador'
  | 'saldos_bancarios'
  | 'radar_gerencial'
  | 'chaveiro_modulos';

export type MobileRoleCategory = 'todos' | 'vendedor' | 'mecanico' | 'financeiro' | 'gestor';

export interface MobileToolDef {
  id: MobileToolId;
  name: string;
  shortDesc: string;
  category: MobileRoleCategory;
  iconName: string;
  color: string;
  bgColor: string;
  borderColor: string;
  targetRole: string[];
}

export const MOBILE_TOOLS_CONFIG: MobileToolDef[] = [
  // VENDEDOR / CONSULTOR
  {
    id: 'crm_leads',
    name: 'CRM & Funil de Leads',
    shortDesc: 'Contatos quentes, WhatsApp direto e avanço de funil',
    category: 'vendedor',
    iconName: 'Users',
    color: 'text-blue-500',
    bgColor: 'bg-blue-500/10',
    borderColor: 'border-blue-500/30',
    targetRole: ['admin', 'gerente', 'vendedor', 'caixa']
  },
  {
    id: 'pos_venda',
    name: 'Pós-Venda Automático',
    shortDesc: 'Revisões de óleo, pastilhas e KM com lembrete em 1 clique',
    category: 'vendedor',
    iconName: 'MessageSquareShare',
    color: 'text-indigo-500',
    bgColor: 'bg-indigo-500/10',
    borderColor: 'border-indigo-500/30',
    targetRole: ['admin', 'gerente', 'vendedor']
  },
  {
    id: 'cotacao_proposta',
    name: 'Cotação & Proposta de OS',
    shortDesc: 'Montar orçamento rápido, calcular margem e enviar PDF/Zap',
    category: 'vendedor',
    iconName: 'FileSpreadsheet',
    color: 'text-emerald-500',
    bgColor: 'bg-emerald-500/10',
    borderColor: 'border-emerald-500/30',
    targetRole: ['admin', 'gerente', 'vendedor', 'caixa']
  },
  {
    id: 'checkin_rapido',
    name: 'Check-in de Pátio Rápido',
    shortDesc: 'Abrir O.S com fotos do veículo e motivo de entrada',
    category: 'vendedor',
    iconName: 'ClipboardCheck',
    color: 'text-amber-500',
    bgColor: 'bg-amber-500/10',
    borderColor: 'border-amber-500/30',
    targetRole: ['admin', 'gerente', 'vendedor', 'mecanico']
  },

  // MECÂNICO / CHÃO DE OFICINA
  {
    id: 'race_control_pista',
    name: 'Pista Race Control (Sem TV)',
    shortDesc: 'Visualizar meu Box, carros da fila e arrastar status com 1 toque',
    category: 'mecanico',
    iconName: 'Flag',
    color: 'text-amber-400',
    bgColor: 'bg-amber-500/10',
    borderColor: 'border-amber-500/40',
    targetRole: ['admin', 'gerente', 'mecanico']
  },
  {
    id: 'timer_execucao',
    name: 'Apontamento & Timer de Mão de Obra',
    shortDesc: 'Iniciar e pausar cronômetro de execução na OS',
    category: 'mecanico',
    iconName: 'Timer',
    color: 'text-cyan-500',
    bgColor: 'bg-cyan-500/10',
    borderColor: 'border-cyan-500/30',
    targetRole: ['admin', 'gerente', 'mecanico']
  },
  {
    id: 'laudo_fotos',
    name: 'Laudo Fotográfico da Peça',
    shortDesc: 'Registrar foto da peça gasta/quebrada para aprovação do cliente',
    category: 'mecanico',
    iconName: 'Camera',
    color: 'text-rose-500',
    bgColor: 'bg-rose-500/10',
    borderColor: 'border-rose-500/30',
    targetRole: ['admin', 'gerente', 'mecanico']
  },
  {
    id: 'requisicao_pecas',
    name: 'Requisição ao Almoxarifado',
    shortDesc: 'Pedir óleo, filtros e pastilhas para sua bancada',
    category: 'mecanico',
    iconName: 'PackageOpen',
    color: 'text-orange-500',
    bgColor: 'bg-orange-500/10',
    borderColor: 'border-orange-500/30',
    targetRole: ['admin', 'gerente', 'mecanico']
  },

  // FINANCEIRO
  {
    id: 'contas_pagar_receber',
    name: 'Contas a Pagar & Receber Hoje',
    shortDesc: 'Baixa rápida de títulos por PIX, dinheiro ou cartão',
    category: 'financeiro',
    iconName: 'DollarSign',
    color: 'text-emerald-400',
    bgColor: 'bg-emerald-500/10',
    borderColor: 'border-emerald-500/30',
    targetRole: ['admin', 'gerente', 'caixa']
  },
  {
    id: 'carlos_fin_lancador',
    name: 'Carlos FIN (Voz e IA)',
    shortDesc: 'Lançar contas e despesas ditando por voz no balcão',
    category: 'financeiro',
    iconName: 'Mic',
    color: 'text-purple-500',
    bgColor: 'bg-purple-500/10',
    borderColor: 'border-purple-500/30',
    targetRole: ['admin', 'gerente', 'caixa', 'vendedor']
  },
  {
    id: 'saldos_bancarios',
    name: 'Saldos Bancários & Caixa',
    shortDesc: 'Posição financeira consolidada e por banco em tempo real',
    category: 'financeiro',
    iconName: 'Landmark',
    color: 'text-teal-500',
    bgColor: 'bg-teal-500/10',
    borderColor: 'border-teal-500/30',
    targetRole: ['admin', 'gerente', 'caixa']
  },

  // GESTÃO & CONTROLE
  {
    id: 'radar_gerencial',
    name: 'Radar Executivo de Bolso',
    shortDesc: 'Faturamento de hoje, carros no pátio e estoque crítico',
    category: 'gestor',
    iconName: 'Activity',
    color: 'text-yellow-500',
    bgColor: 'bg-yellow-500/10',
    borderColor: 'border-yellow-500/30',
    targetRole: ['admin', 'gerente']
  },
  {
    id: 'chaveiro_modulos',
    name: 'Chaveiro de Ferramentas Mobile',
    shortDesc: 'Liberar ou ocultar ferramentas para cada colaborador',
    category: 'gestor',
    iconName: 'KeyRound',
    color: 'text-rose-400',
    bgColor: 'bg-rose-500/10',
    borderColor: 'border-rose-500/30',
    targetRole: ['admin']
  }
];
