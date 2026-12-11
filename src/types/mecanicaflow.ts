"use client";

import type { UserGoal, OperationalGoal } from './goals';

// --- PERFIS E ACESSO ---
export type PerfilUsuario = 'admin' | 'gerente' | 'mecanico' | 'caixa';

export interface Usuario {
  id: string;
  nome: string;
  email: string;
  senha?: string;
  perfil: PerfilUsuario;
  ativo: boolean;
  criadoEm: string;
  telefone?: string;
  dataNascimento?: string; // Data de Nascimento (YYYY-MM-DD)
  especialidade?: string;
  comissaoServico?: number;
  comissaoPeca?: number;
  fotoUrl?: string;       // Foto de perfil (Base64 ou URL HTTP)
  fotoZoom?: number;      // Zoom da foto (ex: 1.0 a 2.5)
  fotoPosX?: number;      // Posição horizontal (ex: -50px a +50px)
  fotoPosY?: number;      // Posição vertical (ex: -50px a +50px)
  modulosAcesso?: string[]; // Módulos com acesso autorizado para este usuário (web & app)
  aguardandoAprovacao?: boolean; // Se foi autocadastrado e aguarda liberação do administrador
  dataAprovacao?: string;  // Data/hora em que o administrador liberou a entrada
  aprovadoPor?: string;    // Nome do administrador que autorizou
  goals?: UserGoal[];      // Metas individuais (vendas, produção, etc.)
  operationalGoals?: OperationalGoal[]; // Metas operacionais / qualitativas
}

// --- CLIENTES E FROTA ---
export interface Cliente {
  id: string;
  nome: string;
  telefone: string;
  email?: string;
  cpfCnpj?: string;
  tipoPessoa?: 'pf' | 'pj';
  responsavel?: string;
  cep?: string;
  rua?: string;
  bairro?: string;
  cidade?: string;
  estado?: string;
  numero?: string;
  complemento?: string;
  endereco?: string;
  criadoEm: string;
  dataNascimento?: string;
  pontosFidelidade?: number;
  observacoes?: string;
  dataUltimaVisita?: string;
}

export interface Carro {
  id: string;
  clienteId: string;
  placa: string;
  marca: string;
  modelo: string;
  ano: number;
  cor: string;
  km: number;
  motor?: string;
  cilindradas?: string;
}

// --- OPERACIONAL (OFICINA) ---
export type PrioridadeOS = 'urgente' | 'alta' | 'normal' | 'baixa';
export type TipoItem = 'peca' | 'mao_de_obra' | 'servico_terceiro';
export type StatusPeca = 'estoque' | 'a_comprar' | 'pedida' | 'disponivel';
export type StatusOS = string;

export type TipoOS = 'normal' | 'garantia' | 'retrabalho';
export type TipoTempoAudit = 'andamento' | 'parado' | 'concluido';

export interface OSTask {
  id: string;
  label: string;
  completed: boolean;
  completedAt?: string; 
  mecanicoId?: string;
  tempoEstimadoMinutos?: number;
}

export type CategoriaBloqueio = 'terceiro' | 'falta_peca' | 'erro_diagnostico' | 'aprovacao_pendente' | 'problema_tecnico' | 'outro';

export interface OSBlock {
  id: string;
  categoria: CategoriaBloqueio;
  descricao: string;
  dataInicio: string;
  dataResolucao?: string;
  resolvido: boolean;
}

export interface ServicoPecaPadrao {
  produtoId: string;
  quantidade: number;
}

export interface Servico {
  id: string;
  nome: string;
  categoria: string;
  precoCusto?: number;
  precoBase: number;
  tempoEstimado: number;
  ativo: boolean;
  descricao?: string;
  pecasPadrao?: ServicoPecaPadrao[];
}

export interface ItemOS {
  id: string;
  descricao: string;
  tipo: TipoItem;
  quantidade: number;
  valorUnitario: number;
  valorCusto?: number;
  produtoId?: string;
  statusPeca?: StatusPeca;
  qualidade?: string;
  tasks?: OSTask[];
  tempoEstimadoMinutos?: number;
  startTime?: string; 
  endTime?: string;
  isGarantia?: boolean;
  motivoGarantia?: string;
  desmarcado?: boolean; // Se foi desmarcado na cotação (ex: cliente já trouxe a peça ou não precisou trocar)
  servicoVinculadoId?: string; // ID do serviço vinculado
  mecanicoId?: string; // Mecânico / Responsável pelo serviço
  desconto?: number; // Desconto individual do item
  tipoDesconto?: 'valor' | 'porcentagem'; // 'valor' (R$) ou 'porcentagem' (%)
  margemLucro?: number; // % de margem de ganho da oficina
}

export interface StatusHistoryEntry {
  statusId: string;
  data: string;
  dataFim?: string;
  usuarioId?: string;
  relato?: string; // Ocorrência digitada pelo mecânico
  tipoTempo: TipoTempoAudit;
  tempoPermanenciaMinutos?: number;
}

export interface AvaliacaoSatisfacao {
  atendimento: number;
  profissionais: number;
  qualidade: number;
  preco: number;
  prazo: number;
  mediaGeral?: number;
  dataAvaliacao?: string;
  origemLink?: boolean;
}

export interface OrdemServico {
  id: string;
  numero: number;
  checkInId: string;
  carroId: string;
  clienteId: string;
  mecanicoId?: string;
  vendedorId?: string;
  statusId: StatusOS;
  itens: ItemOS[];
  bloqueios?: OSBlock[];
  aprovadoPeloCliente: boolean;
  dataCriacao: string;
  dataFinalizacao?: string;
  dataAgendamento?: string;
  dataPrevistaInicio?: string;
  dataPrevistaFim?: string;
  
  dataInicioReal?: string; 
  dataFimReal?: string;    
  entregueAoCliente?: boolean;
  dataEntrega?: string;
  
  tempoDecorrido: number; 
  timerAtivo: boolean;
  notificado70?: boolean;
  notificado100?: boolean;
  prioridade?: PrioridadeOS;
  observacoes?: string;
  observacoesSaida?: string;
  descricaoDiagnostico?: string;
  historicoStatus?: StatusHistoryEntry[];
  boxSlot?: string;
  
  tipoOS?: TipoOS;
  nps?: number; 
  avaliacaoSatisfacao?: AvaliacaoSatisfacao;
  feedbackCliente?: string;
  origemLead?: string;
  origemGarantiaOSId?: string; 
  fornecedorGarantiaId?: string;
  
  // Campos da Cotação/Orçamento
  descontoServicos?: number;
  descontoPecas?: number;
  descontoAdicionalServicos?: number;
  tipoDescontoAdicionalServicos?: 'valor' | 'porcentagem';
  descontoAdicionalPecas?: number;
  tipoDescontoAdicionalPecas?: 'valor' | 'porcentagem';
  descontoAdicionalGeral?: number;
  tipoDescontoAdicionalGeral?: 'valor' | 'porcentagem';
  previsaoEntrega?: string;
  validadeDias?: number; // Prazo de vigência da proposta em dias (ex: 15, 30)
  dataValidade?: string; // Data limite de vigência calculada (YYYY-MM-DD ou ISO)
  comentariosCotacao?: string;
  ocultarImpressaoComentarios?: boolean;
  formaPagamento?: string;
  parcelas?: number;
  entrada?: number;
  numeroNF?: string;
  valorNotaFiscal?: number;
  cotacoesFornecedores?: CotacaoItemFornecedor[];
  diagnosticoChecklist?: DiagnosticoChecklist;
  assinaturaClienteUrl?: string;
  assinaturaClienteData?: string;
  assinaturaResponsavelUrl?: string;
  assinaturaResponsavelData?: string;
  responsavelComercialNome?: string;
  responsavelComercialId?: string;
  assinaturaEntregaClienteUrl?: string;
  assinaturaEntregaClienteData?: string;
  assinaturaEntregaResponsavelUrl?: string;
  assinaturaEntregaResponsavelData?: string;
  responsavelEntregaNome?: string;
  cancelada?: boolean;
  motivoCancelamento?: string;
  dataCancelamento?: string;
  excluida?: boolean;
  motivoExclusao?: string;
  dataExclusao?: string;
}

export type ClassificacaoChecklist = 'ok' | 'atencao' | 'recomendar' | 'critico' | 'na' | 'nao_verificado';

export interface ItemChecklistExecutado {
  itemId: string;
  itemNome: string;
  grupoNome: string;
  classificacao: ClassificacaoChecklist;
  observacao?: string;
  servicoAssociadoId?: string;
  servicoNome?: string;
  pecaAssociadaNome?: string;
  tempoEstimado?: number;
}

export interface RecomendacaoTecnica {
  id: string;
  itemId: string;
  itemNome: string;
  grupoNome: string;
  classificacao: ClassificacaoChecklist;
  prioridade: 'fazer_agora' | 'programar' | 'acompanhar';
  tipoRecomendacao: 'corretiva' | 'preventiva' | 'acompanhamento';
  servicoNome: string;
  pecaNome?: string;
  tempoEstimadoHoras: number;
  observacao?: string;
}

export interface DiagnosticoChecklist {
  id: string;
  templateId: string;
  templateNome: string;
  dataCriacao: string;
  dataFinalizacao?: string;
  finalizado: boolean;
  mecanicoId?: string;
  mecanicoNome?: string;
  itens: ItemChecklistExecutado[];
  recomendacoes?: RecomendacaoTecnica[];
}

export interface ItemTemplateChecklist {
  id: string;
  nome: string;
  grupo: string;
  ordem: number;
  obrigatorio?: boolean;
  servicoAssociadoId?: string;
  servicoNome?: string;
  pecaAssociadaNome?: string;
  tempoPadrao?: number;
}

export interface TemplateChecklist {
  id: string;
  nome: string;
  descricao?: string;
  ativo: boolean;
  grupos: string[];
  itens: ItemTemplateChecklist[];
}

export interface CotacaoItemFornecedor {
  id: string;
  itemOSId: string;
  fornecedorId: string;
  fornecedorNome: string;
  precoCusto: number;
  prazoEntregaDias?: number;
  emEstoque?: boolean;
  observacao?: string;
}

export interface CheckIn {
  id: string;
  carroId: string;
  clienteId: string;
  dataEntrada: string;
  kmEntrada: number;
  nivelCombustivel: number;
  danosExistentes: DanoExistente[];
  sintomasRelatados: CategoriaProblema[];
  descricaoProblema?: string;
  pertencesNoVeiculo?: string;
  fotos?: string[];
}

export type AreaVeiculo = 'frontal' | 'traseira' | 'lateral_esquerda' | 'lateral_direita' | 'teto' | 'capô' | 'porta_malas' | 'outro';
export type TipoDano = 'arranhao' | 'amassado' | 'trinca' | 'faltante' | 'quebrado' | 'outro';

export interface DanoExistente {
  area: AreaVeiculo;
  tipo: TipoDano;
  descricao?: string;
}

export type CategoriaProblema = 'motor' | 'suspensao' | 'freios' | 'eletrica' | 'transmissao' | 'ar_condicionado' | 'direcao' | 'pneus' | 'funilaria' | 'outro';

// --- AGENDA ---
export type StatusCompromisso = 'agendado' | 'atendido' | 'cancelado' | 'atrasado';

export interface Compromisso {
  id: string;
  titulo: string;
  descricao?: string;
  dataHora: string;
  tipo: string;
  status: StatusCompromisso;
  clienteId?: string;
  carroId?: string;
  osId?: string;
  responsavel?: string;
  origem?: string;
  ehTarefa?: boolean;
}

// --- COMERCIAL (CRM) ---
export type StatusLead = 'novo' | 'cliente' | 'recorrente' | 'excluido';

export interface Lead {
  id: string;
  nome: string;
  telefone: string;
  email?: string;
  origem: string;
  veiculoInteresse?: string;
  statusId: string;
  noFunil: boolean;
  statusLead?: StatusLead;
  dataCriacao: string;
  ultimaInteracao: string;
  vendedorResponsavel?: string;
  valorEstimado?: number;
  clienteId?: string;
  observacoes?: string;
  categoria?: string;
  timeline?: Array<{
    id: string;
    tipo: 'status' | 'nota' | 'agendamento' | 'proposta';
    titulo: string;
    descricao?: string;
    data: string;
    usuario?: string;
  }>;
}

export interface Oportunidade {
  id: string;
  cliente: string;
  clienteId?: string;
  carroId?: string;
  osId?: string;
  leadId?: string;
  titulo: string;
  valor: number;
  vendedor: string;
  status: string;
  dataCriacao: string;
  motivoPerda?: string;
  origem?: string;
  ultimaInteracao?: string;
  timeline?: Lead['timeline'];
  dataGanho?: string;
  dataPerda?: string;
}

// --- FINANCEIRO E VENDAS ---
export type FormaPagamento = 'dinheiro' | 'pix' | 'debito' | 'credito' | 'boleto' | 'crediario';
export type StatusVenda = 'paga' | 'pendente' | 'cancelada' | 'devolvida';
export type TipoMovimentacao = 'entrada' | 'saida' | 'transferencia';
export type StatusMovimentacao = 'realizado' | 'previsto' | 'atrasado' | 'cancelado';

export interface Venda {
  id: string;
  tipo: 'balcao' | 'ordem_servico';
  status: StatusVenda;
  ordemServicoId?: string;
  clienteId?: string;
  vendedorId?: string;
  itens: Array<{
    id: string;
    descricao: string;
    quantidade: number;
    valorUnitario: number;
    tipo: TipoItem;
    produtoId?: string;
  }>;
  valorTotal: number;
  desconto: number;
  formaPagamento: FormaPagamento;
  dataVenda: string;
  valorRecebido?: number;
  troco?: number;
  parcelas?: number;
}

export interface Despesa {
  id: string;
  descricao: string;
  valor: number;
  categoria: string;
  dataVencimento: string;
  dataPagamento?: string;
  pago: boolean;
  formaPagamento?: FormaPagamento;
  contaId?: string;
  fornecedorId?: string;
  parcelaAtual?: number;
  totalParcelas?: number;
  isRecurring?: boolean;
  recurrentPeriod?: 'mensal' | 'semanal' | 'anual';
  recurrentGroupId?: string;
}

export interface MovimentacaoCaixa {
  id: string;
  tipo: TipoMovimentacao;
  status: StatusMovimentacao;
  descricao: string;
  valor: number;
  data: string;
  formaPagamento?: FormaPagamento;
  banco?: string;
  responsavel?: string;
  categoria?: string;
  referencia?: string;
  contaId?: string;
  parcelaAtual?: number;
  totalParcelas?: number;
  isRecurring?: boolean;
  recurrentPeriod?: 'mensal' | 'semanal' | 'anual';
  recurrentGroupId?: string;
}

export type BankAccountType = 
  | 'checking'   // Conta Corrente
  | 'savings'    // Conta Poupança
  | 'integrated' // Conta Integrada (Corrente + Poupança)
  | 'investment' // Investimentos
  | 'credit_card'// Cartão de Crédito
  | 'cash'       // Dinheiro em Espécie / Caixa
  | 'reserve'    // Reserva / Cofre
  | 'corrente'   // alias legacy
  | 'poupanca'   // alias legacy
  | 'caixa'      // alias legacy
  | 'investimento'; // alias legacy

export interface FinancialAccount {
  id: string;                    // ex: 'acc_abc123'
  label: string;                 // Nome amigável: "Nubank Principal"
  name?: string;                 // Nome interno (legacy)
  nome?: string;                 // Alias legado
  institution?: string;          // Banco/Instituição: "Nubank", "Itaú"
  banco?: string;                // Alias legado
  type: BankAccountType;         // Tipo da conta
  tipo?: BankAccountType;        // Alias legado
  initialBalance: number;        // Saldo inicial da Conta Corrente (R$)
  saldo?: number;                // Alias legado / Saldo atual
  balance?: number;              // Saldo calculado disponível em conta
  color: string;                 // Classe Tailwind: 'bg-indigo-600'
  corCard?: 'black' | 'purple' | 'blue' | 'green' | 'red' | 'slate' | string;
  icon?: string;                 // Nome do ícone Lucide (opcional)
  logoUrl?: string;              // URL do logo do banco (opcional)
  ativo?: boolean;
  
  // Serviços Integrados da Conta Mista
  hasPix?: boolean;              // Possui PIX ativo
  chavePix?: string;             // Chave Pix
  tipoChavePix?: 'cpf' | 'cnpj' | 'email' | 'telefone' | 'aleatoria' | string;
  
  hasDebitCard?: boolean;        // Possui Cartão de Débito ativo
  
  hasCreditCard?: boolean;       // Possui Cartão de Crédito ativo
  limit?: number;                // Limite total do cartão
  closingDay?: number;           // Dia do fechamento da fatura (1-31)
  dueDay?: number;               // Dia do vencimento (1-31)
  creditCardBrand?: string;      // Ex: Mastercard, Visa, Elo
  creditUsed?: number;           // Fatura / valor utilizado do cartão
  
  hasSavings?: boolean;          // Possui Caixinha / Poupança integrada
  savingsBalance?: number;       // Saldo na caixinha / reserva

  // Divisão do Dinheiro em Espécie / Caixa
  carteiraBalance?: number;      // Dinheiro em Carteira / Caixa Físico Operacional
  cofreBalance?: number;         // Dinheiro em Cofre / Reserva Física
}

export type ContaBancaria = FinancialAccount;

// Contas iniciais padrão do sistema
export const INITIAL_ACCOUNTS: FinancialAccount[] = [
  { 
    id: 'acc_cash', 
    label: 'Dinheiro (Caixa)', 
    name: 'Dinheiro (Caixa)', 
    nome: 'Dinheiro (Caixa)',
    institution: 'Caixa Interno', 
    banco: 'Caixa Interno',
    type: 'cash', 
    tipo: 'cash',
    initialBalance: 0, 
    saldo: 0,
    color: 'bg-emerald-600', 
    icon: 'banknote',
    ativo: true,
    hasPix: false,
    hasDebitCard: false,
    hasCreditCard: false,
    carteiraBalance: 0,
    cofreBalance: 0
  },
  { 
    id: 'acc_bank', 
    label: 'Nubank (Conta Mista)', 
    name: 'Nubank (Conta Mista)', 
    nome: 'Nubank (Conta Mista)',
    institution: 'Nubank', 
    banco: 'Nubank',
    type: 'integrated', 
    tipo: 'integrated',
    initialBalance: 0, 
    saldo: 0,
    color: 'bg-purple-600', 
    logoUrl: 'https://img.logo.dev/nubank.com.br?token=live_6a1a28fd-6420-4492-aeb0-b297461d9de2&size=512&retina=true&format=png',
    icon: 'landmark',
    hasPix: true,
    chavePix: 'financeiro@oficina.com.br',
    tipoChavePix: 'email',
    hasDebitCard: true,
    hasCreditCard: true,
    limit: 5000,
    closingDay: 25,
    dueDay: 5,
    creditCardBrand: 'Mastercard',
    ativo: true
  },
];

export interface Transaction {
  id: string;
  type: 'entrada' | 'saida' | 'transferencia';
  status?: 'confirmado' | 'realizado' | 'pendente' | 'planejado' | 'previsto' | 'atrasado' | 'cancelado' | string;
  amount: number;
  valor?: number;
  date?: string;
  data?: string;
  fromAccountId?: string;
  toAccountId?: string;
  contaId?: string;
  description?: string;
  descricao?: string;
  paymentMethod?: string;
  formaPagamento?: string;
  category?: string;
  categoria?: string;
}

export type TipoGrupoContabil = 
  | 'ativo' 
  | 'passivo' 
  | 'patrimonio' 
  | 'receita' 
  | 'deducao' 
  | 'custo' 
  | 'despesa' 
  | 'financeiro' 
  | 'nao_operacional';

export interface PlanoContaItem {
  codigo: string;
  nome: string;
  tipo: TipoGrupoContabil;
  grupo: string;
}

// --- SUPRIMENTOS / FINANCEIRO ---
export interface FavorecidoPagamentoHistorico {
  id: string;
  data: string;
  descricao: string;
  valor: number;
  categoriaId?: string;
  categoriaNome?: string;
  formaPagamento?: string;
  contaId?: string;
}

export interface Favorecido {
  id: string;
  nome: string;
  telefone?: string;
  categoria?: string;
  documento?: string;
  observacoes?: string;
  criadoEm?: string;
  // Produtos e serviços frequentemente fornecidos por este favorecido (ex: "Água", "Energia", "Internet", "Peças")
  produtosServicos?: string[];
  categoriaPadraoId?: string;
  categoriaPadraoNome?: string;
  formaPagamentoPadrao?: string;
  contaBancariaPadraoId?: string;
  ultimoValor?: number;
  historicoPagamentos?: FavorecidoPagamentoHistorico[];
}

export type Destinatario = Favorecido;

export interface Produto {
  id: string;
  sku?: string;
  codigo?: string;
  oem?: string;
  nome: string;
  imageUrl?: string;
  grupo?: string;
  categoria: string;
  unidade: string;
  estoque: number;
  estoqueMinimo: number;
  estoqueMaximo?: number;
  precoCusto: number;
  precoVenda: number;
  temVencimento?: boolean;
  dataVencimento?: string;
  fornecedorId?: string;
  ativo: boolean;
}

export interface Fornecedor {
  id: string;
  nome: string;
  cnpj?: string;
  telefone?: string;
  email?: string;
  segmento?: string;
  endereco?: string;
  observacoes?: string;
  limiteCrediario?: number;
  contatos?: ContatoFornecedor[];
}

export interface ContatoFornecedor {
  id: string;
  nome: string;
  cargo: string;
  telefone: string;
  email?: string;
  mostrarAtalho?: boolean;
}

export interface PedidoCompra {
  id: string;
  numero: number;
  fornecedorId: string;
  status: 'enviado' | 'recebido_parcial' | 'recebido_total' | 'cancelado';
  itens: ItemPedidoCompra[];
  dataPedido: string;
  valorTotal: number;
  observacoes?: string;
}

export interface ItemPedidoCompra {
  id: string;
  produtoId?: string;
  descricao: string;
  sku?: string;
  quantidadePedida: number;
  quantidadeRecebida: number;
  valorCusto: number;
}

export interface Compra {
  id: string;
  fornecedorId: string;
  itens: Array<{ produtoId: string; qtd: number; custo: number }>;
  valorTotal: number;
  dataCompra: string;
  formaPagamento: FormaPagamento;
  pago: boolean;
}

// --- COTAÇÕES E PROPOSTAS ---
export interface ItemCotacao {
  id: string;
  descricao: string;
  quantidade: number;
  qualidade?: string;
}

export interface CotacaoFornecedor {
  id: string;
  fornecedorId: string;
  valorTotal: number;
  previsaoEntrega?: string;
  itens: Array<{ itemId: string; valor: number }>;
}

export interface Cotacao {
  id: string;
  ordemServicoId: string;
  itensCotacao: ItemCotacao[];
  cotacoesFornecedores: CotacaoFornecedor[];
  dataCriacao: string;
}

export interface Proposta {
  id: string;
  ordemServicoId: string;
  itensPecas: Array<ItemOS & { valorFinal: number }>;
  itensServicos: Array<ItemOS & { valorFinal: number }>;
  valorTotal: number;
  dataCriacao: string;
}

export interface HistoricoPrecoPeca {
  id: string;
  descricao: string;
  qualidade: string;
  valorCusto: number;
  fornecedorId: string;
  data: string;
  osId?: string;
}

// --- CONFIGURAÇÕES E AUTOMACAÇÃO ---
export interface CheckpointItem {
  id: string;
  label: string;
  required: boolean;
}

export interface AutomationRule {
  id: string;
  name: string;
  trigger: 'workflow_stage_changed' | 'crm_stage_changed';
  triggerValue: string;
  action: 'move_crm_card' | 'move_workflow_card';
  targetValue: string;
  active: boolean;
  isLocked?: boolean;
  checkpoints?: CheckpointItem[];
}

export interface ChecklistTemplate {
  id: string;
  title: string;
  category: string;
  items: string[];
}

export interface CustomAIModel {
  id: string;
  modelId: string;
  name: string;
  provider: 'google' | 'openrouter';
  isActive: boolean;
  description?: string;
  maxOutputTokens?: number;
  contextWindow?: number;
}

export const DEFAULT_AI_MODELS: CustomAIModel[] = [
  {
    id: 'gemini-3.8-flash-native',
    modelId: 'gemini-3.8-flash',
    name: 'Google Gemini 3.8 Flash (Padrão)',
    provider: 'google',
    isActive: true,
    description: 'Modelo de última geração ultrarrápido do Google para diagnósticos, peças, orçamentos e inteligência operacional.',
    maxOutputTokens: 8192,
    contextWindow: 1000000,
  },
  {
    id: 'gemini-3.8-pro-native',
    modelId: 'gemini-3.8-pro',
    name: 'Google Gemini 3.8 Pro',
    provider: 'google',
    isActive: false,
    description: 'Modelo avançado do Google com raciocínio profundo para consultoria de gestão e análises complexas.',
    maxOutputTokens: 8192,
    contextWindow: 2000000,
  },
  {
    id: 'gemini-3.7-flash-native',
    modelId: 'gemini-3.7-flash',
    name: 'Google Gemini 3.7 Flash',
    provider: 'google',
    isActive: false,
    description: 'Modelo de alta velocidade e resposta ágil.',
    maxOutputTokens: 8192,
    contextWindow: 1000000,
  },
  {
    id: 'gemini-2.5-flash-native',
    modelId: 'gemini-2.5-flash',
    name: 'Google Gemini 2.5 Flash',
    provider: 'google',
    isActive: false,
    description: 'Modelo de geração anterior para diagnósticos e fluxo financeiro.',
    maxOutputTokens: 8192,
    contextWindow: 1000000,
  },
  {
    id: 'gemini-2.5-pro-native',
    modelId: 'gemini-2.5-pro',
    name: 'Google Gemini 2.5 Pro',
    provider: 'google',
    isActive: false,
    description: 'Modelo avançado da série 2.5 do Google.',
    maxOutputTokens: 8192,
    contextWindow: 2000000,
  }
];

export function ensureLatestAIModels(existingModels?: CustomAIModel[]): CustomAIModel[] {
  if (!existingModels || existingModels.length === 0) {
    return DEFAULT_AI_MODELS;
  }

  const has38Flash = existingModels.some(m => m.modelId === 'gemini-3.8-flash');
  const has38Pro = existingModels.some(m => m.modelId === 'gemini-3.8-pro');

  if (has38Flash && has38Pro) {
    const hasAnyActive = existingModels.some(m => m.isActive);
    if (!hasAnyActive) {
      return existingModels.map(m => ({
        ...m,
        isActive: m.modelId === 'gemini-3.8-flash'
      }));
    }
    return existingModels;
  }

  let updated = [...existingModels];

  if (!has38Flash) {
    updated = updated.map(m => ({ ...m, isActive: false }));
    updated.unshift({
      id: 'gemini-3.8-flash-native',
      modelId: 'gemini-3.8-flash',
      name: 'Google Gemini 3.8 Flash (Padrão)',
      provider: 'google',
      isActive: true,
      description: 'Modelo de última geração ultrarrápido do Google para diagnósticos, peças, orçamentos e inteligência operacional.',
      maxOutputTokens: 8192,
      contextWindow: 1000000,
    });
  }

  if (!has38Pro) {
    const flashIndex = updated.findIndex(m => m.modelId === 'gemini-3.8-flash');
    updated.splice(flashIndex >= 0 ? flashIndex + 1 : 1, 0, {
      id: 'gemini-3.8-pro-native',
      modelId: 'gemini-3.8-pro',
      name: 'Google Gemini 3.8 Pro',
      provider: 'google',
      isActive: false,
      description: 'Modelo avançado do Google com raciocínio profundo para consultoria de gestão e análises complexas.',
      maxOutputTokens: 8192,
      contextWindow: 2000000,
    });
  }

  return updated;
}

export interface OficinaConfig {
  nome: string;
  logoUrl?: string;
  cnpj?: string;
  telefone?: string;
  ddd?: string;
  celular?: string;
  whatsapp?: string;
  email?: string;
  endereco?: string;
  numero?: string;
  complemento?: string;
  bairro?: string;
  cidade?: string;
  estado?: string;
  cep?: string;
  codigoIbge?: string;
  regimeFiscal?: string;
  regimeEspecial?: string;
  naturezaLegal?: string;
  naturezaTributacao?: string;
  inscMunicipal?: string;
  inscEstadual?: string;
  dataAbertura?: string;
  percentualGanhoPeca?: number;
  valorHomemHora?: number;
  custoHoraProdutiva?: number;
  tipoCalculoPadrao?: 'margem' | 'markup';
  margemObjetivoServico?: number;
  descontoMaximoPermitido?: number;
  numeroMecanicos?: number;
  horasMensaisMecanico?: number;
  eficienciaProdutivaPercentual?: number;
  despesasMaoDeObra?: number;
  despesasOperacionais?: number;
  horarioFuncionamento?: string;
  observacoesProposta?: string;
  pixChave?: string;
  pixNome?: string;
  pixCidade?: string;
  plateApiKey?: string;
  rapidApiKey?: string;
  geminiApiKey?: string;
  openRouterApiKey?: string;
  metodoEstoque?: 'fifo' | 'lifo' | 'custo_medio';
  diasTrabalhadosSemana?: number[];
  datasExcluidas?: string[];
  metaMensal?: number;
  metasVendedores?: Array<{ usuarioId: string; valor: number }>;
  aiModels?: CustomAIModel[];
  alertaEstoqueMinimo?: boolean;
  bloquearVendaSemEstoque?: boolean;
  atualizarPrecoNaCompra?: boolean;
}

// --- DATA STRUCTURE CENTRAL ---
export interface PedidoVenda {
  id: string;
  clienteId?: string;
  valorTotal: number;
  status: string;
  dataCriacao: string;
  itens?: ItemOS[];
}

export interface InteracaoCRM {
  id: string;
  leadId?: string;
  oportunidadeId?: string;
  tipo: string;
  descricao: string;
  data: string;
  usuarioId?: string;
}

export interface MecanicaFlowData {
  versao: string;
  ultimoBackup: string;
  contadorOS: number;
  contadorPedidoCompra: number;
  workflowStages: Array<{ id: string; label: string; color: string; order: number }>;
  crmStages: Array<{ id: string; label: string; color: string; order: number }>;
  planoContas: PlanoContaItem[];
  origensLead: string[];
  automationRules: AutomationRule[];
  checklistTemplates: ChecklistTemplate[];
  templatesChecklist?: TemplateChecklist[];
  configuracoesInterface: {
    atalhosCabecalho: string[];
    modulosAtivos: string[];
  };
  permissoesPorCargo?: Array<{ role: PerfilUsuario; modulosPermitidos: string[] }>;
  clientes: Cliente[];
  carros: Carro[];
  leads: Lead[];
  oportunidades: Oportunidade[];
  ordensServico: OrdemServico[];
  checkIns: CheckIn[];
  fornecedores: Fornecedor[];
  favorecidos?: Favorecido[];
  destinatarios?: Favorecido[];
  produtos: Produto[];
  servicos: Servico[];
  usuarios: Usuario[];
  contasBancarias: ContaBancaria[];
  compromissos: Compromisso[];
  vendas: Venda[];
  compras: Compra[];
  pedidosCompra: PedidoCompra[];
  pedidosVenda?: PedidoVenda[];
  despesas: Despesa[];
  interacoesCRM: InteracaoCRM[];
  cotacoes: Cotacao[];
  propostas: Proposta[];
  movimentacoesCaixa: MovimentacaoCaixa[];
  oficinaConfig: OficinaConfig;
  historicoPrecosPecas: HistoricoPrecoPeca[];
  missoesDiarias?: import('./cometRace').CometMission[];
  historicoMetas?: import('./cometRace').HistoricoMetasDia[];
  metasFinanceiras?: import('./metasFinanceiras').MetaFinanceira[];
  fechamentosMes?: import('./metasFinanceiras').FechamentoMesFinanceiro[];
  campanhasMarketing?: import('./marketing').CampanhaMarketing[];
  linksMarketing?: import('./marketing').LinkWhatsAppRastreavel[];
  sugestoesIAMarketing?: import('./marketing').SugestaoIAMarketing[];
  rhOcorrencias?: RHOcorrencia[];
  cotacoesAvulsas?: CotacaoAvulsa[];
  contadorCotacaoAvulsa?: number;
}

// --- COTAÇÃO AVULSA (ORÇAMENTO RÁPIDO & CRM DE FECHAMENTO) ---
export type StatusCotacaoAvulsa = 'novo' | 'em_negociacao' | 'aprovado' | 'convertido_os' | 'recusado' | 'expirado';

export interface CotacaoAvulsaItem {
  id: string;
  descricao: string;
  tipo: TipoItem;
  quantidade: number;
  valorUnitario: number;
  valorCusto?: number;
  produtoId?: string;
  servicoId?: string;
  qualidade?: string;
  desconto?: number;
  tipoDesconto?: 'valor' | 'porcentagem';
}

export interface InteracaoCotacaoAvulsa {
  id: string;
  data: string;
  usuario: string;
  tipo: 'criacao' | 'whatsapp' | 'ligacao' | 'negociacao' | 'aprovacao' | 'conversao_os' | 'perda';
  descricao: string;
}

export interface CotacaoAvulsa {
  id: string;
  codigo: string; // Ex: "CA20260001"
  numero: number; // Sequencial ex: 20260001
  ano: number;
  dataCriacao: string; // ISO
  validadeDias: number; // Ex: 15
  dataValidade: string; // YYYY-MM-DD
  
  // Identificação do Cliente & Veículo (Rápido ou Existente)
  isClienteExistente: boolean;
  clienteId?: string;
  carroId?: string;
  clienteNome: string;
  clienteTelefone: string;
  clienteEmail?: string;
  veiculoModelo: string;
  veiculoPlaca: string;
  veiculoMarca?: string;
  veiculoAno?: number;
  veiculoKm?: number;

  // Itens e Valores
  itens: CotacaoAvulsaItem[];
  descontoAdicionalServicos?: number;
  tipoDescontoAdicionalServicos?: 'valor' | 'porcentagem';
  descontoAdicionalPecas?: number;
  tipoDescontoAdicionalPecas?: 'valor' | 'porcentagem';
  descontoAdicionalGeral?: number;
  tipoDescontoAdicionalGeral?: 'valor' | 'porcentagem';
  formaPagamento?: string;
  previsaoEntrega?: string;
  observacoes?: string;
  
  // CRM e Follow-up
  status: StatusCotacaoAvulsa;
  vendedorResponsavel?: string;
  vendedorId?: string;
  ultimaInteracao?: string;
  historicoInteracoes?: InteracaoCotacaoAvulsa[];
  
  // Assinatura e Proposta Digital
  assinaturaClienteUrl?: string;
  assinaturaClienteData?: string;
  assinaturaResponsavelUrl?: string;
  assinaturaResponsavelData?: string;
  responsavelComercialNome?: string;
  
  // Conversão em O.S.
  osGeradaId?: string;
  osGeradaNumero?: number;
  dataConversaoOS?: string;
}

export type TipoRHOcorrencia = 'falta_injustificada' | 'falta_justificada' | 'atraso' | 'ferias' | 'atestado' | 'hora_extra';

export interface RHOcorrencia {
  id: string;
  colaboradorId: string;
  colaboradorNome: string;
  tipo: TipoRHOcorrencia;
  dataInicio: string; // YYYY-MM-DD
  dataFim?: string; // YYYY-MM-DD para ferias/licença
  minutosAtraso?: number;
  horasExtras?: number;
  motivo?: string;
  observacao?: string;
  status?: 'pendente' | 'confirmado' | 'abonado';
  dataRegistro: string;
}

export type MecanicaflowData = MecanicaFlowData;

// --- PROPS INTERFACES ---
export interface KanbanBoardProps {
  isGestaoAVista?: boolean;
}