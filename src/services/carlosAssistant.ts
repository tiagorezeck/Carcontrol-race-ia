import type { 
  PlanoContaItem, 
  ContaBancaria, 
  OrdemServico, 
  Cliente, 
  Carro, 
  Produto, 
  Despesa, 
  Venda, 
  MovimentacaoCaixa,
  Compromisso,
  Lead,
  Servico,
  MecanicaflowData
} from "@/types/mecanicaflow";
import { findHistoricalPrice, estimateMarketPriceWithCarlos } from "@/utils/pricingEngine";
import { getKitPecasParaServico } from "@/utils/serviceKitEngine";

export interface AIConfig {
  activeProvider: 'google' | 'openrouter';
  googleKey?: string;
  openRouterKey?: string;
  modelId?: string;
}

export type CarlosIntentType = 
  | 'agendamento' 
  | 'ordem_servico' 
  | 'cotacao'
  | 'financeiro_despesa' 
  | 'financeiro_receita' 
  | 'cadastro_cliente' 
  | 'cadastro_produto' 
  | 'lead_crm'
  | 'race_control_avanco'
  | 'consulta'
  | 'confirmacao_acao'
  | 'cancelamento_acao';

export interface AgendamentoDraft {
  tipo: 'agendamento';
  clienteNome: string;
  clienteTelefone?: string;
  veiculoModelo?: string;
  placa?: string;
  dataHora: string; // YYYY-MM-DDTHH:mm
  dataHoraFormatada?: string;
  servico: string;
  responsavel?: string;
  origem?: string; // Ex: 'WhatsApp', 'Instagram', 'Google / Site', 'Indicação', 'Passante / Fachada'
  tipoCompromisso?: 'Serviço' | 'Diagnóstico' | 'Reunião' | 'Evento' | 'Visita' | 'Outro';
  missingFields: string[];
  isComplete: boolean;
}

export interface OrdemServicoDraft {
  tipo: 'ordem_servico';
  clienteNome: string;
  clienteTelefone?: string;
  veiculoModelo: string;
  placa: string;
  km?: number;
  defeitoRelatado: string;
  mecanicoResponsavel?: string;
  prioridade?: 'normal' | 'alta' | 'urgente';
  missingFields: string[];
  isComplete: boolean;
}

export interface FinanceiroDraft {
  tipo: 'financeiro_despesa' | 'financeiro_receita';
  financialType: 'entrada' | 'saida' | 'transferencia';
  description: string;
  contact?: string;
  person?: string;
  amount: number;
  discount?: number;
  interest?: number;
  recurrent?: boolean;
  recurrenceFrequency?: 'mensal' | 'semanal' | 'anual';
  extractedChips?: Array<{ label: string; value: string; icon?: string }>;
  type?: 'entrada' | 'saida' | 'transferencia';
  categoryId?: string;
  categoryLabel?: string;
  toAccountId?: string;
  accountLabel?: string;
  status: 'confirmado' | 'planejado';
  date: string;
  paymentMethod?: string;
  installments?: number;
  osMatch?: {
    osId: string;
    numero: number;
    clienteNome: string;
    placa: string;
    valorOS: number;
    baixaOS: boolean;
  };
  missingFields: string[];
  isComplete: boolean;
}

export interface CadastroClienteDraft {
  tipo: 'cadastro_cliente';
  clienteNome: string;
  clienteTelefone: string;
  cpfCnpj?: string;
  veiculoModelo?: string;
  placa?: string;
  ano?: number;
  cor?: string;
  missingFields: string[];
  isComplete: boolean;
}

export interface CadastroProdutoDraft {
  tipo: 'cadastro_produto';
  nome: string;
  codigo?: string;
  quantidade: number;
  precoCusto: number;
  precoVenda?: number;
  fornecedor?: string;
  categoria?: string;
  missingFields: string[];
  isComplete: boolean;
}

export interface LeadCrmDraft {
  tipo: 'lead_crm';
  nome: string;
  telefone: string;
  veiculoInteresse?: string;
  valorEstimado?: number;
  origem?: string;
  missingFields: string[];
  isComplete: boolean;
}

export interface RaceControlAvancoDraft {
  tipo: 'race_control_avanco';
  osId: string;
  osNumero: number;
  clienteNome: string;
  veiculoModelo: string;
  placa: string;
  stageOrigem: string;
  stageOrigemNome: string;
  stageDestino: string;
  stageDestinoNome: string;
  proximaAcaoSugerida: string;
  missingFields: string[];
  isComplete: boolean;
}

export interface CotacaoDraft {
  tipo: 'cotacao';
  clienteNome: string;
  clienteTelefone?: string;
  veiculoModelo: string;
  placa: string;
  servicos: Array<{ nome: string; preco: number; mecanico?: string }>;
  pecas: Array<{ nome: string; quantidade: number; precoCusto?: number; precoVenda: number; qualidade?: string; temEstoque?: boolean }>;
  valorTotalServicos: number;
  valorTotalPecas: number;
  valorTotalGeral: number;
  observacoes?: string;
  origemLead?: string;
  missingFields: string[];
  isComplete: boolean;
}

export type CarlosUniversalDraft = 
  | AgendamentoDraft 
  | OrdemServicoDraft 
  | CotacaoDraft
  | FinanceiroDraft 
  | CadastroClienteDraft 
  | CadastroProdutoDraft 
  | LeadCrmDraft
  | RaceControlAvancoDraft;

// Compatibilidade retroativa com FIN Modal
export type FinancialDraftExt = FinanceiroDraft;
export type FinancialDraft = FinancialDraftExt;

export interface CarlosResponse {
  action: 'answer' | 'ask_slot' | 'draft' | 'executed' | 'cancelled';
  intent?: CarlosIntentType;
  reply: string;
  draft?: CarlosUniversalDraft;
  missingFields?: string[];
  isComplete?: boolean;
}

/**
 * Utilitário para formatar datas e horas naturais (ex: "amanhã às 8:00h", "segunda às 14:30")
 */
export function parseDateTimeNatural(text: string, baseDate = new Date()): { date: string; time: string; iso: string; formatted: string } {
  const lower = text.toLowerCase();
  const targetDate = new Date(baseDate);

  // 1. Extração da Data
  if (lower.includes('depois de amanhã') || lower.includes('depois de amanha')) {
    targetDate.setDate(targetDate.getDate() + 2);
  } else if (lower.includes('amanhã') || lower.includes('amanha')) {
    targetDate.setDate(targetDate.getDate() + 1);
  } else if (lower.includes('ontem')) {
    targetDate.setDate(targetDate.getDate() - 1);
  } else if (lower.includes('hoje')) {
    // Mantém a data de hoje
  } else if (lower.includes('segunda')) {
    const day = targetDate.getDay();
    const diff = (1 - day + 7) % 7 || 7;
    targetDate.setDate(targetDate.getDate() + diff);
  } else if (lower.includes('terça') || lower.includes('terca')) {
    const day = targetDate.getDay();
    const diff = (2 - day + 7) % 7 || 7;
    targetDate.setDate(targetDate.getDate() + diff);
  } else if (lower.includes('quarta')) {
    const day = targetDate.getDay();
    const diff = (3 - day + 7) % 7 || 7;
    targetDate.setDate(targetDate.getDate() + diff);
  } else if (lower.includes('quinta')) {
    const day = targetDate.getDay();
    const diff = (4 - day + 7) % 7 || 7;
    targetDate.setDate(targetDate.getDate() + diff);
  } else if (lower.includes('sexta')) {
    const day = targetDate.getDay();
    const diff = (5 - day + 7) % 7 || 7;
    targetDate.setDate(targetDate.getDate() + diff);
  } else if (lower.includes('sábado') || lower.includes('sabado')) {
    const day = targetDate.getDay();
    const diff = (6 - day + 7) % 7 || 7;
    targetDate.setDate(targetDate.getDate() + diff);
  } else {
    // Procura por meses por extenso em português (ex: "dia 1 de agosto", "15 de julho")
    const monthMap: Record<string, number> = {
      'janeiro': 0, 'jan': 0,
      'fevereiro': 1, 'fev': 1,
      'março': 2, 'marco': 2, 'mar': 2,
      'abril': 3, 'abr': 3,
      'maio': 4, 'mai': 4,
      'junho': 5, 'jun': 5,
      'julho': 6, 'jul': 6,
      'agosto': 7, 'ago': 7,
      'setembro': 8, 'set': 8,
      'outubro': 9, 'out': 9,
      'novembro': 10, 'nov': 10,
      'dezembro': 11, 'dez': 11
    };

    const writtenMonthRegex = /(?:dia|data)?\s*[:/-]?\s*(primeiro|1º|1o|\d{1,2})\s+(?:de\s+)?(janeiro|fevereiro|março|marco|abril|maio|junho|julho|agosto|setembro|outubro|novembro|dezembro|jan|fev|mar|abr|mai|jun|jul|ago|set|out|nov|dez)(?:\s+(?:de\s+)?(\d{2,4}))?\b/i;
    const writtenMatch = lower.match(writtenMonthRegex);

    if (writtenMatch) {
      const dayStr = writtenMatch[1];
      const monthStr = writtenMatch[2];
      const yearStr = writtenMatch[3];
      const day = (dayStr === 'primeiro' || dayStr === '1º' || dayStr === '1o') ? 1 : parseInt(dayStr, 10);
      const month = monthMap[monthStr];
      if (month !== undefined) {
        const year = yearStr ? (yearStr.length === 2 ? 2000 + parseInt(yearStr, 10) : parseInt(yearStr, 10)) : targetDate.getFullYear();
        targetDate.setDate(1); // Evita overflow do dia do mês atual
        targetDate.setFullYear(year, month, day);
      }
    } else {
      // 1. Procura formato ISO "2026-08-01" ou "2026/08/01"
      const isoMatch = text.match(/\b(\d{4})[-/](\d{1,2})[-/](\d{1,2})\b/);
      if (isoMatch) {
        const y = parseInt(isoMatch[1], 10);
        const m = parseInt(isoMatch[2], 10) - 1;
        const d = parseInt(isoMatch[3], 10);
        targetDate.setDate(1);
        targetDate.setFullYear(y, m, d);
      } else {
        // 2. Procura datas expressas "dia / 01/08", "dia: 01/08", "dia 01/08", "01/08/2026", "01/08", "01-08-2026", "01.08.2026", "dia 01/08/2026", "em 01/08"
        const fullDateMatch = text.match(/(?:dia|data|em)?\s*[:/-]?\s*(\d{1,2})[/.-](\d{1,2})(?:[/.-](\d{2,4}))?/i);
        if (fullDateMatch && fullDateMatch[1] && fullDateMatch[2]) {
          const day = parseInt(fullDateMatch[1], 10);
          const month = parseInt(fullDateMatch[2], 10) - 1;
          const year = fullDateMatch[3] ? (fullDateMatch[3].length === 2 ? 2000 + parseInt(fullDateMatch[3], 10) : parseInt(fullDateMatch[3], 10)) : targetDate.getFullYear();
          if (day >= 1 && day <= 31 && month >= 0 && month <= 11) {
            targetDate.setDate(1); // Evita overflow do dia do mês atual antes de mudar ano e mês
            targetDate.setFullYear(year, month, day);
          }
        } else {
          // 3. Procura apenas dia "dia 15", "dia 01", "no dia 5"
          const onlyDayMatch = text.match(/(?:dia|no dia)\s*[:/-]?\s*(\d{1,2})\b/i);
          if (onlyDayMatch) {
            const day = parseInt(onlyDayMatch[1], 10);
            if (day >= 1 && day <= 31) {
              targetDate.setDate(day);
            }
          }
        }
      }
    }
  }

  // 2. Extração de Horário (ex: "8:00h", "às 8h", "as 08:00", "14h30", "15:00")
  let hours = 8;
  let minutes = 0;

  const timeMatch = text.match(/(?:às|as|para\s*as|ás)?\s*(\d{1,2})(?::(\d{2})|h(\d{2})?|:00)?\s*(?:h|horas|hrs)?/i);
  if (timeMatch) {
    const h = parseInt(timeMatch[1], 10);
    if (!isNaN(h) && h >= 0 && h <= 23) {
      hours = h;
      minutes = parseInt(timeMatch[2] || timeMatch[3] || '0', 10) || 0;
    }
  }

  const yyyy = targetDate.getFullYear();
  const mm = String(targetDate.getMonth() + 1).padStart(2, '0');
  const dd = String(targetDate.getDate()).padStart(2, '0');
  const dateStr = `${yyyy}-${mm}-${dd}`;

  const hhStr = String(hours).padStart(2, '0');
  const minStr = String(minutes).padStart(2, '0');
  const timeStr = `${hhStr}:${minStr}`;
  const isoStr = `${dateStr}T${timeStr}:00`;

  const formattedStr = `${dd}/${mm}/${yyyy} às ${timeStr}h`;

  return {
    date: dateStr,
    time: timeStr,
    iso: isoStr,
    formatted: formattedStr
  };
}

/**
 * Utilitário para extrair placas de veículos (padrão antigo ABC-1234 ou Mercosul ABC1D23)
 */
export function extractVehiclePlate(text: string): string | null {
  // Padrão Mercosul (ABC1D23) ou Tradicional (ABC-1234) com ou sem traço/espaço
  const plateMatch = text.match(/\b([a-zA-Z]{3})[-\s]?([0-9][a-zA-Z0-9][0-9]{2}|[0-9]{4})\b/);
  if (plateMatch && plateMatch[1] && plateMatch[2]) {
    const letters = plateMatch[1].toUpperCase();
    const numbers = plateMatch[2].toUpperCase();
    return `${letters}-${numbers}`;
  }
  return null;
}

/**
 * Utilitário para extrair números de telefone / WhatsApp
 */
export function extractPhoneNumber(text: string): string | null {
  const phoneMatch = text.match(/(?:\(?(\d{2})\)?\s*)?(?:9\s*)?(\d{4,5})[-\s]?(\d{4})/);
  if (phoneMatch) {
    const ddd = phoneMatch[1] || '24';
    const firstPart = phoneMatch[2];
    const secondPart = phoneMatch[3];
    return `(${ddd}) ${firstPart.length === 4 && !phoneMatch[0].includes('9') ? '9' + firstPart : firstPart}-${secondPart}`;
  }
  return null;
}

/**
 * Utilitário para extrair a Origem do Lead (de onde veio o cliente)
 */
export function extractLeadOrigin(text: string): string {
  const lower = text.toLowerCase();
  if (lower.includes('instagram') || lower.includes('insta') || lower.includes('direct') || lower.includes('ig')) return 'Instagram';
  if (lower.includes('whatsapp') || lower.includes('whats') || lower.includes('zap') || lower.includes('wa')) return 'WhatsApp';
  if (lower.includes('google') || lower.includes('site') || lower.includes('web') || lower.includes('busca') || lower.includes('pesquisa')) return 'Google / Site';
  if (lower.includes('indicação') || lower.includes('indicacao') || lower.includes('indicou') || lower.includes('amigo') || lower.includes('parente')) return 'Indicação';
  if (lower.includes('passante') || lower.includes('fachada') || lower.includes('passando') || lower.includes('rua') || lower.includes('porta')) return 'Passante / Fachada';
  if (lower.includes('telefone') || lower.includes('ligação') || lower.includes('ligou') || lower.includes('ligacao') || lower.includes('fone')) return 'Telefone Direto';
  if (lower.includes('recorrente') || lower.includes('antigo') || lower.includes('já é cliente') || lower.includes('ja e cliente') || lower.includes('fidelidade')) return 'Cliente Recorrente';
  return 'WhatsApp';
}

/**
 * Extrai JSON de respostas textuais (com suporte a markdown blocks ```json ... ```)
 */
function extractJson(text: string): Record<string, unknown> {
  try {
    let clean = text.trim();
    if (clean.includes('```')) {
      clean = clean.replace(/```(?:json)?([\s\S]*?)```/g, '$1').trim();
    }
    const start = clean.indexOf('{');
    const end = clean.lastIndexOf('}');
    if (start === -1 || end === -1) throw new Error("Formato JSON não encontrado.");
    const jsonStr = clean.substring(start, end + 1);
    return JSON.parse(jsonStr);
  } catch (e) {
    console.warn("[Carlos AI] Falha ao extrair JSON da resposta:", text);
    throw new Error("A IA respondeu, mas não retornou um formato JSON válido.");
  }
}

/**
 * Chamada à API Google Gemini com fallback automático de modelos
 */
async function callGoogleGeminiRaw(prompt: string, modelId: string, apiKey?: string): Promise<string> {
  const envObj = (typeof process !== 'undefined' && process.env) ? (process.env as Record<string, string | undefined>) : {};
  const effectiveKey = apiKey?.trim() || import.meta.env.VITE_GEMINI_API_KEY || envObj.GEMINI_API_KEY || envObj.VITE_GEMINI_API_KEY || "";
  
  if (!effectiveKey) {
    throw new Error("Chave do Google Gemini não configurada.");
  }

  const primaryModel = (modelId ? modelId.replace(/^models\//, '') : 'gemini-2.5-flash');
  const candidateModels = [primaryModel, 'gemini-2.5-flash', 'gemini-2.0-flash', 'gemini-1.5-flash'].filter((v, i, a) => a.indexOf(v) === i);

  let lastError: Error | null = null;
  for (const model of candidateModels) {
    try {
      const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${effectiveKey}`;
      const response = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }],
          generationConfig: { temperature: 0.1 }
        })
      });

      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error?.message || `Erro HTTP ${response.status} no Gemini (${model})`);
      }

      const textResponse = data.candidates?.[0]?.content?.parts?.[0]?.text;
      if (textResponse) {
        return textResponse;
      }
    } catch (err: unknown) {
      lastError = err instanceof Error ? err : new Error(String(err));
      // Tenta o próximo modelo
    }
  }

  throw lastError || new Error("Não foi possível obter resposta do Google Gemini.");
}

/**
 * Chamada à API OpenRouter
 */
async function callOpenRouterRaw(prompt: string, modelId: string, apiKey: string): Promise<string> {
  const validModel = modelId || "openai/gpt-4o-mini";

  const response = await fetch("https://openrouter.ai/api/v1/chat/completions", {
    method: "POST",
    headers: {
      "Authorization": `Bearer ${apiKey}`,
      "Content-Type": "application/json",
      "HTTP-Referer": typeof window !== 'undefined' ? window.location.origin : "https://carcontrol.app",
      "X-Title": "Carlos AI - CarControl"
    },
    body: JSON.stringify({
      model: validModel,
      messages: [{ role: "user", content: prompt }],
      temperature: 0.1
    })
  });

  const data = await response.json();
  if (!response.ok) throw new Error(data.error?.message || `Erro HTTP ${response.status} no OpenRouter`);

  const textResponse = data.choices?.[0]?.message?.content;
  if (!textResponse) throw new Error("Resposta vazia da API do OpenRouter");

  return textResponse;
}

/**
 * Utilitário para converter números por extenso e valores em português para números reais
 */
function parsePortugueseNumberWords(text: string): number | null {
  const lower = text.toLowerCase();
  
  // Mapeamento de termos comuns em oficinas
  const map: Record<string, number> = {
    'cem': 100, 'cento': 100, 'duzentos': 200, 'trezentos': 300, 'quatrocentos': 400,
    'quinhentos': 500, 'seiscentos': 600, 'setecentos': 700, 'oitocentos': 800, 'novecentos': 900,
    'mil': 1000, 'dois mil': 2000, 'tres mil': 3000, 'três mil': 3000, 'quatro mil': 4000,
    'cinco mil': 5000, 'dez mil': 10000,
    'dez': 10, 'vinte': 20, 'trinta': 30, 'quarenta': 40, 'cinquenta': 50,
    'sessenta': 60, 'setenta': 70, 'oitenta': 80, 'noventa': 90,
    'um': 1, 'dois': 2, 'tres': 3, 'três': 3, 'quatro': 4, 'cinco': 5,
    'seis': 6, 'sete': 7, 'oito': 8, 'nove': 9
  };

  for (const [phrase, val] of Object.entries(map)) {
    if (lower.includes(phrase + ' reais') || lower.includes(phrase + ' conto') || lower.includes(phrase + ' pila')) {
      return val;
    }
  }

  if (lower.includes('mil e quinhentos') || lower.includes('um e meio')) return 1500;
  if (lower.includes('dois e meio') || lower.includes('dois mil e quinhentos')) return 2500;
  if (lower.includes('mil e duzentos')) return 1200;
  if (lower.includes('mil e trezentos')) return 1300;
  if (lower.includes('mil e oitocentos')) return 1800;

  return null;
}

/**
 * Motor local inteligente de Interpretação e NLP para Lançamentos Financeiros (FIN & Carlos)
 * Separa com precisão: Tipo (Entrada/Saída/Transferência), Valor, Cliente/Fornecedor, Forma de Pagamento, Categoria e Conta Bancária
 */
export function parseFinancialTextLocally(
  text: string,
  planoContas: PlanoContaItem[] = [],
  contasBancarias: ContaBancaria[] = [],
  ordensServico: OrdemServico[] = [],
  clientes: Cliente[] = [],
  carros: Carro[] = [],
  favorecidos: Array<{ nome: string; categoria?: string; produtosServicos?: string[]; categoriaPadraoId?: string; formaPagamentoPadrao?: string }> = [],
  usuarios: Array<{ id?: string; nome?: string; perfil?: string; especialidade?: string }> = []
): FinancialDraftExt {
  const lower = text.toLowerCase();
  const today = new Date().toISOString().split('T')[0];
  const parsedDateObj = parseDateTimeNatural(text);
  const extractedDate = parsedDateObj.date;

  // 1. Pre-processamento inteligente de valores por extenso ou abreviações de milhar ("mil", "k")
  let processedText = text;
  
  // Substitui "X,Y mil" ou "X.Y mil" por seu valor numérico real (ex: "3,5 mil" -> "3500", "1.25 mil" -> "1250")
  processedText = processedText.replace(/(\d+)[.,](\d+)\s*(?:mil|k)\b/gi, (match, p1, p2) => {
    const integerPart = parseInt(p1, 10);
    let decimalStr = p2;
    while (decimalStr.length < 3) {
      decimalStr += '0';
    }
    decimalStr = decimalStr.slice(0, 3);
    const decimalPart = parseInt(decimalStr, 10);
    return String(integerPart * 1000 + decimalPart);
  });

  // Substitui "X mil" ou "X k" por X * 1000 (ex: "3 mil" -> "3000", "25k" -> "25000")
  processedText = processedText.replace(/(\d+)\s*(?:mil|k)\b/gi, (match, p1) => {
    return String(parseInt(p1, 10) * 1000);
  });

  // 1. Extração Inteligente de Valor Numérico
  let amount = 0;

  // Primeiro tenta extrair padrões explícitos de moeda: "R$ 1.500,00", "1500,00", "350 reais", "valor de 450"
  const explicitCurrencyMatch = 
    processedText.match(/(?:r\$\s*|valor\s*(?:de)?\s*(?:r\$\s*)?|total\s*(?:de)?\s*(?:r\$\s*)?)\s*(\d+(?:[.,]\d{1,2})?)/i) ||
    processedText.match(/(\d+(?:\.\d{3})*(?:,\d{1,2})?)\s*(?:reais|pila|conto|mangos)/i) ||
    processedText.match(/(?:paguei|recebi|gastei|cobrou|deu|ficou)\s*(?:em\s*)?(?:r\$\s*)?(\d+(?:[.,]\d{1,2})?)/i);

  if (explicitCurrencyMatch && explicitCurrencyMatch[1]) {
    const raw = explicitCurrencyMatch[1].replace(/\./g, '').replace(',', '.');
    const parsed = parseFloat(raw);
    if (!isNaN(parsed) && parsed > 0) {
      amount = parsed;
    }
  }

  // Se ainda não encontrou, tenta palavras por extenso ("mil e quinhentos", "trezentos reais")
  if (amount === 0) {
    const wordNum = parsePortugueseNumberWords(processedText);
    if (wordNum) amount = wordNum;
  }

  // Se ainda não achou, faz uma busca numérica cuidadosa ignorando anos (2024, 2025, 2026), horários (14h, 15:30) e placas
  if (amount === 0) {
    const tokens = processedText.split(/\s+/);
    for (const token of tokens) {
      // Ignora anos comuns
      if (token === '2024' || token === '2025' || token === '2026' || token === '2027') continue;
      // Ignora tokens de horário como 14h, 15h30, 08:00
      if (/^\d{1,2}h(?:\d{2})?$/i.test(token) || /^\d{1,2}:\d{2}$/.test(token)) continue;
      // Ignora números de dias como "dia 15"
      if (/^\d{1,2}\/\d{1,2}/.test(token)) continue;

      const cleanNum = token.replace(/[^0-9.,]/g, '');
      if (cleanNum && !isNaN(Number(cleanNum.replace(',', '.')))) {
        const val = parseFloat(cleanNum.replace(/\./g, '').replace(',', '.'));
        if (val > 0 && val < 1000000) {
          amount = val;
          break;
        }
      }
    }
  }

  // 2. Detecção de Tipo de Transação
  let type: 'entrada' | 'saida' | 'transferencia' = 'saida';
  if (
    lower.includes('recebi') ||
    lower.includes('recebimento') ||
    lower.includes('cliente pagou') ||
    lower.includes('receber de') ||
    lower.includes('entrou') ||
    lower.includes('entrada') ||
    lower.includes('faturei') ||
    lower.includes('faturamento') ||
    lower.includes('vendi') ||
    lower.includes('venda') ||
    lower.includes('acerto da os') ||
    lower.includes('acerto de conta') ||
    lower.includes('aporte')
  ) {
    type = 'entrada';
  } else if (
    lower.includes('transferi') ||
    lower.includes('transferência') ||
    lower.includes('transferencia') ||
    lower.includes('transf') ||
    lower.includes('passei do caixa') ||
    lower.includes('mandei pro banco')
  ) {
    type = 'transferencia';
  } else {
    type = 'saida';
  }

  // 3. Forma de Pagamento com Sinônimos e Parcelas
  let paymentMethod = 'À vista (Dinheiro)';
  let installments = 1;

  if (lower.includes('pix') || lower.includes('chave pix') || lower.includes('pelo pix') || lower.includes('no pix')) {
    paymentMethod = 'Pix';
  } else if (lower.includes('boleto') || lower.includes('no boleto')) {
    paymentMethod = 'Boleto';
  } else if (
    lower.includes('cartao de credito') || lower.includes('cartão de crédito') ||
    lower.includes('credito') || lower.includes('crédito') || lower.includes('no cartao') || lower.includes('no cartão')
  ) {
    paymentMethod = 'Cartão de Crédito';
    // Verifica parcelamento (ex: "em 3x", "3 vezes", "4 parcelas")
    const parcelasMatch = text.match(/(?:em\s*|dividido\s*em\s*)?(\d+)\s*(?:x|vezes|parcelas)/i);
    if (parcelasMatch && parcelasMatch[1]) {
      const p = parseInt(parcelasMatch[1], 10);
      if (p >= 1 && p <= 24) installments = p;
    }
  } else if (
    lower.includes('cartao de debito') || lower.includes('cartão de débito') ||
    lower.includes('debito') || lower.includes('débito')
  ) {
    paymentMethod = 'Cartão de Débito';
  } else if (
    lower.includes('transferencia') || lower.includes('transferência') || lower.includes('ted') || lower.includes('doc')
  ) {
    paymentMethod = 'Transferência Bancária';
  } else if (
    lower.includes('dinheiro') || lower.includes('em maos') || lower.includes('em mãos') ||
    lower.includes('especie') || lower.includes('espécie') || lower.includes('a vista') || lower.includes('à vista')
  ) {
    paymentMethod = 'À vista (Dinheiro)';
  }

  // 4. Detecção de Descontos e Juros/Acréscimos
  let discount = 0;
  let interest = 0;

  // Desconto em R$ ou %
  const pctDiscountMatch = text.match(/(\d+(?:[.,]\d{1,2})?)\s*%\s*de\s*desconto/i);
  if (pctDiscountMatch && pctDiscountMatch[1]) {
    const pct = parseFloat(pctDiscountMatch[1].replace(',', '.'));
    if (!isNaN(pct) && pct > 0 && amount > 0) {
      discount = (amount * pct) / 100;
    }
  } else {
    const descMatch = 
      text.match(/(?:com\s*)?(?:desconto\s*(?:de)?|desc\s*(?:de)?)\s*(?:r\$\s*)?(\d+(?:[.,]\d{1,2})?)/i) || 
      text.match(/(\d+(?:[.,]\d{1,2})?)\s*(?:reais)?\s*de\s*desconto/i);
    if (descMatch && descMatch[1]) {
      const parsedDesc = parseFloat(descMatch[1].replace(/\./g, '').replace(',', '.'));
      if (!isNaN(parsedDesc) && parsedDesc > 0 && parsedDesc < amount) {
        discount = parsedDesc;
      }
    }
  }

  // Juros / Multas / Acréscimos
  const jurosMatch = 
    text.match(/(?:com\s*)?(?:juros\s*(?:de)?|multa\s*(?:de)?|acréscimo\s*(?:de)?|acrescimo\s*(?:de)?|taxa\s*(?:de)?)\s*(?:r\$\s*)?(\d+(?:[.,]\d{1,2})?)/i) ||
    text.match(/(\d+(?:[.,]\d{1,2})?)\s*(?:reais)?\s*de\s*(?:juros|multa|acréscimo|acrescimo)/i);
  if (jurosMatch && jurosMatch[1]) {
    const parsedJuros = parseFloat(jurosMatch[1].replace(/\./g, '').replace(',', '.'));
    if (!isNaN(parsedJuros) && parsedJuros > 0) {
      interest = parsedJuros;
    }
  }

  // Recorrência Inteligente
  const isRecurrent = 
    lower.includes('todo dia') || 
    lower.includes('mensalmente') || 
    lower.includes('todo mês') || 
    lower.includes('todo mes') ||
    lower.includes('toda semana') || 
    lower.includes('assinatura mensal') || 
    lower.includes('recorrente') || 
    lower.includes('anualmente') || 
    lower.includes('todo ano');

  let recurrenceFrequency: 'mensal' | 'semanal' | 'anual' = 'mensal';
  if (lower.includes('semana') || lower.includes('semanal')) recurrenceFrequency = 'semanal';
  else if (lower.includes('ano') || lower.includes('anual')) recurrenceFrequency = 'anual';

  // 5. Status (Confirmado / Planejado)
  let status: 'confirmado' | 'planejado' = 'confirmado';
  if (
    isRecurrent ||
    lower.includes('vai pagar') ||
    lower.includes('a pagar') ||
    lower.includes('a receber') ||
    lower.includes('amanhã') ||
    lower.includes('amanha') ||
    lower.includes('semana que vem') ||
    lower.includes('agendado') ||
    lower.includes('planejado') ||
    lower.includes('vencimento') ||
    lower.includes('boleto para o dia')
  ) {
    status = 'planejado';
  }

  // 5. Conta Bancária Inteligente
  let toAccountId = contasBancarias[0]?.id || 'acc_1';
  let accountLabel = contasBancarias[0]?.nome || contasBancarias[0]?.label || 'Caixa Principal';

  for (const acc of contasBancarias) {
    const accNomeLower = (acc.nome || acc.label || acc.name || '').toLowerCase();
    const accBancoLower = (acc.banco || acc.institution || '').toLowerCase();
    if (
      (accNomeLower && lower.includes(accNomeLower)) ||
      (accBancoLower && lower.includes(accBancoLower)) ||
      (lower.includes('cora') && (accNomeLower.includes('cora') || accBancoLower.includes('cora'))) ||
      (lower.includes('itau') && (accNomeLower.includes('itau') || accBancoLower.includes('itau'))) ||
      (lower.includes('bradesco') && (accNomeLower.includes('bradesco') || accBancoLower.includes('bradesco'))) ||
      (lower.includes('santander') && (accNomeLower.includes('santander') || accBancoLower.includes('santander'))) ||
      (lower.includes('nubank') && (accNomeLower.includes('nubank') || accBancoLower.includes('nubank') || accBancoLower.includes('nu'))) ||
      (lower.includes('inter') && (accNomeLower.includes('inter') || accBancoLower.includes('inter'))) ||
      (lower.includes('c6') && (accNomeLower.includes('c6') || accBancoLower.includes('c6'))) ||
      (lower.includes('sicredi') && (accNomeLower.includes('sicredi') || accBancoLower.includes('sicredi'))) ||
      (lower.includes('sicoob') && (accNomeLower.includes('sicoob') || accBancoLower.includes('sicoob'))) ||
      (lower.includes('caixa') && (accNomeLower.includes('caixa') || accBancoLower.includes('caixa') || accBancoLower.includes('cef'))) ||
      ((lower.includes('banco do brasil') || lower.includes(' bb ')) && (accNomeLower.includes('brasil') || accNomeLower.includes('bb') || accBancoLower.includes('brasil') || accBancoLower.includes('bb'))) ||
      ((lower.includes('mercado pago') || lower.includes('mercadopago')) && (accNomeLower.includes('mercado') || accBancoLower.includes('mercado'))) ||
      (lower.includes('stone') && (accNomeLower.includes('stone') || accBancoLower.includes('stone'))) ||
      (lower.includes('pagseguro') && (accNomeLower.includes('pagseguro') || accBancoLower.includes('pagseguro'))) ||
      ((lower.includes('gaveta') || lower.includes('balcão') || lower.includes('balcao') || lower.includes('loja') || lower.includes('dinheiro') || lower.includes('em mãos') || lower.includes('em maos')) && (accNomeLower.includes('caixa') || accNomeLower.includes('loja') || accNomeLower.includes('dinheiro')))
    ) {
      toAccountId = acc.id;
      accountLabel = acc.nome || acc.label || acc.name || 'Conta Bancária';
      break;
    }
  }

  // 6. Vínculo Automático com Ordem de Serviço ou Placa
  let osMatch: FinancialDraftExt['osMatch'] = undefined;
  const osNumMatch = text.match(/(?:os|ordem|serviço|servico)\s*#?\s*(\d+)/i);
  if (osNumMatch && osNumMatch[1]) {
    const num = parseInt(osNumMatch[1], 10);
    const foundOS = ordensServico.find(o => o.numero === num);
    if (foundOS) {
      const cli = clientes.find(c => c.id === foundOS.clienteId);
      const car = carros.find(c => c.id === foundOS.carroId);
      const totalOS = foundOS.itens?.reduce((s, i) => s + (i.quantidade * i.valorUnitario), 0) || 0;
      osMatch = {
        osId: foundOS.id,
        numero: foundOS.numero,
        clienteNome: cli?.nome || 'Cliente',
        placa: car?.placa || 'Sem placa',
        valorOS: totalOS,
        baixaOS: true
      };
      if (amount === 0) amount = totalOS;
      type = 'entrada';
    }
  }

  if (!osMatch) {
    const plate = extractVehiclePlate(text);
    if (plate) {
      const cleanPlate = plate.replace('-', '').toUpperCase();
      const car = carros.find(c => c.placa.replace('-', '').toUpperCase() === cleanPlate);
      if (car) {
        const foundOS = ordensServico.find(o => o.carroId === car.id && o.statusId !== 'wf_finalizado' && o.statusId !== 'st6') ||
                        ordensServico.find(o => o.carroId === car.id);
        if (foundOS) {
          const cli = clientes.find(c => c.id === foundOS.clienteId);
          const totalOS = foundOS.itens?.reduce((s, i) => s + (i.quantidade * i.valorUnitario), 0) || 0;
          osMatch = {
            osId: foundOS.id,
            numero: foundOS.numero,
            clienteNome: cli?.nome || 'Cliente',
            placa: car.placa,
            valorOS: totalOS,
            baixaOS: true
          };
          if (amount === 0) amount = totalOS;
          type = 'entrada';
        }
      }
    }
  }

  // 7. Extração e Resolução Inteligente do Favorecido / Fornecedor / Cliente (Contact)
  let contact = '';
  let autoPickedDescription = '';
  let autoPickedCategoryId = '';
  let autoPickedPaymentMethod = '';
  let categoryId = '';
  let categoryLabel = '';

  // Regra Fundamental Solicitada: Se falou "água" ou "agua", o favorecido é SEMPRE o "SAAE"
  if (lower.includes('agua') || lower.includes('água') || lower.includes('saae')) {
    contact = 'SAAE';
    autoPickedDescription = 'Conta de Água (SAAE)';
  } else if (lower.includes('light') || lower.includes('enel') || lower.includes('cemig') || lower.includes('conta de luz')) {
    contact = 'Light';
    autoPickedDescription = 'Conta de Energia Elétrica (Light)';
  } else if (lower.includes('zamix') || lower.includes('internet fibra') || lower.includes('conta de internet')) {
    contact = 'Zamix';
    autoPickedDescription = 'Fatura de Internet / Telefonia (Zamix)';
  } else if (lower.includes('bom sabor') || lower.includes('padaria')) {
    contact = 'Bom Sabor';
    autoPickedDescription = 'Despesas de Padaria / Lanches (Bom Sabor)';
  }

  // Checa se o texto menciona algum Usuário/Colaborador cadastrado do sistema (Folha / Salários / Pró-Labore)
  if (!contact && usuarios && Array.isArray(usuarios) && usuarios.length > 0) {
    for (const u of usuarios) {
      if (!u || !u.nome) continue;
      const uNomeLower = u.nome.toLowerCase().trim();
      const firstWord = uNomeLower.split(/\s+/)[0];
      if ((uNomeLower.length >= 3 && lower.includes(uNomeLower)) || (firstWord.length >= 3 && lower.includes(firstWord))) {
        contact = u.nome;
        break;
      }
    }
  }

  // Se mencionou Juliano especificamente (dono/proprietário da oficina)
  if (!contact && (lower.includes('juliano') || lower.includes('dono') || lower.includes('socio') || lower.includes('sócio') || lower.includes('proprietario') || lower.includes('proprietário'))) {
    if (lower.includes('juliano')) {
      contact = 'Juliano';
    }
  }

  // Checa se o texto refere-se a Retirada de Pró-Labore / Sócios / Dono / Distribuição de Lucros
  const isOwnerWithdrawalOrProLabore = 
    lower.includes('pro-labore') || 
    lower.includes('pró-labore') || 
    lower.includes('prolabore') || 
    lower.includes('pro labore') || 
    lower.includes('retirei') || 
    lower.includes('retirada') || 
    lower.includes('retirou') || 
    lower.includes('retirando') || 
    lower.includes('sangria') || 
    lower.includes('distribuição de lucros') || 
    lower.includes('distribuicao de lucros') || 
    lower.includes('lucros') || 
    lower.includes('sócio') || 
    lower.includes('socio') || 
    lower.includes('sócia') || 
    lower.includes('socia') || 
    lower.includes('dono') || 
    lower.includes('donos') || 
    lower.includes('proprietário') || 
    lower.includes('proprietario');

  if (isOwnerWithdrawalOrProLabore) {
    if (!autoPickedDescription) {
      autoPickedDescription = contact ? `Pró-Labore / Retirada - ${contact}` : 'Retirada de Pró-Labore dos Sócios';
    }
    const catProLabore = (planoContas || []).find(p => {
      const pLower = p.nome.toLowerCase();
      return p.codigo === '7.1.2' || 
             pLower.includes('pró-labore') || 
             pLower.includes('pro-labore') || 
             pLower.includes('prolabore') || 
             pLower.includes('pro labore') || 
             pLower.includes('sócio') || 
             pLower.includes('socio') || 
             pLower.includes('retirada') || 
             pLower.includes('diretoria') || 
             pLower.includes('lucros');
    });
    if (catProLabore) {
      autoPickedCategoryId = catProLabore.codigo;
      categoryLabel = catProLabore.nome;
    }
  } else {
    // Se mencionou palavras ligadas a salário ou folha de pagamento, auto-classifica categoria de Pessoal/Salários
    const isSalaryOrPayroll = lower.includes('salario') || lower.includes('salário') || lower.includes('folha') || lower.includes('vale') || lower.includes('adiantamento') || lower.includes('comissao') || lower.includes('comissão');
    if (isSalaryOrPayroll) {
      if (!autoPickedDescription) {
        autoPickedDescription = contact ? `Salário - ${contact}` : 'Folha de Pagamento / Salários';
      }
      const catSalary = (planoContas || []).find(p => {
        const pLower = p.nome.toLowerCase();
        return p.codigo === '7.1.1' || pLower.includes('salár') || pLower.includes('pessoal') || pLower.includes('mão de obra');
      });
      if (catSalary && !autoPickedCategoryId) {
        autoPickedCategoryId = catSalary.codigo;
        categoryLabel = catSalary.nome;
      }
    }
  }

  // Verifica na lista de favorecidos se algum produto/serviço ou nome bate com o texto
  if (!contact && favorecidos && Array.isArray(favorecidos) && favorecidos.length > 0) {
    for (const fav of favorecidos) {
      if (!fav.nome) continue;
      const favNomeLower = fav.nome.toLowerCase().trim();
      
      // Checa se o nome do favorecido está no texto
      if (lower.includes(favNomeLower)) {
        contact = fav.nome;
        if (fav.categoriaPadraoId) autoPickedCategoryId = fav.categoriaPadraoId;
        if (fav.formaPagamentoPadrao) autoPickedPaymentMethod = fav.formaPagamentoPadrao;
        if (fav.produtosServicos && fav.produtosServicos.length > 0) {
          autoPickedDescription = `Pagamento ${fav.nome} - ${fav.produtosServicos[0]}`;
        }
        break;
      }

      // Checa se algum produto/serviço cadastrado do favorecido está no texto
      if (fav.produtosServicos && fav.produtosServicos.length > 0) {
        const matchingItem = fav.produtosServicos.find(item => {
          const itemLower = item.toLowerCase().trim();
          return itemLower.length >= 3 && lower.includes(itemLower);
        });
        if (matchingItem) {
          contact = fav.nome;
          autoPickedDescription = `${matchingItem} (${fav.nome})`;
          if (fav.categoriaPadraoId) autoPickedCategoryId = fav.categoriaPadraoId;
          if (fav.formaPagamentoPadrao) autoPickedPaymentMethod = fav.formaPagamentoPadrao;
          break;
        }
      }
    }
  }

  // Verifica se o nome de algum cliente existente está no texto
  if (!contact && !osMatch && clientes.length > 0) {
    for (const c of clientes) {
      if (!c.nome) continue;
      const cNomeLower = c.nome.toLowerCase().trim();
      const firstWord = cNomeLower.split(/\s+/)[0];
      if (firstWord.length >= 3 && lower.includes(firstWord)) {
        contact = c.nome;
        break;
      }
    }
  }

  // Se não achou na base, extrai usando padrões altamente inteligentes de verbos e preposições em português
  if (!contact && !osMatch) {
    const patterns = [
      // "retirei 500 para o Juliano", "retirada para juliano"
      /(?:retirei|retirada|retirou|sangria)\s+(?:de\s+)?(?:r\$\s*)?(?:\d+[.,]?\d*)\s+(?:reais\s+)?(?:para\s+(?:o|a)?|ao|à|pro|pró)\s*([A-Za-zÁ-ú0-9\s.&()#-]{2,30})/i,
      // "paguei para o joao", "paguei o joao", "paguei para joao"
      /(?:paguei|pago\s+a|pago\s+para)\s+(?:o|a|os|as|para\s+o|para\s+a)?\s*([A-Za-zÁ-ú0-9\s.&()#-]{2,30})/i,
      // "comprei de joao", "comprei da autopeças"
      /(?:comprei|compra|adquiri)\s+(?:de|do|da|no|na)\s*([A-Za-zÁ-ú0-9\s.&()#-]{2,30})/i,
      // "recebi de joao", "recebido do joao"
      /(?:recebi|recebido|recebimento)\s+(?:de|do|da|no|na)\s*([A-Za-zÁ-ú0-9\s.&()#-]{2,30})/i,
      // Padrões gerais de preposição
      /(?:para\s+(?:o|a)?|ao|à|do\s+|da\s+|com\s+(?:o|a)?|no\s+(?:posto|fornecedor|auto\s*peças)?|na\s+)\s*([A-Za-zÁ-ú0-9\s.&()#-]{2,30})/i
    ];

    for (const regex of patterns) {
      const match = text.match(regex);
      if (match && match[1]) {
        let candidate = match[1].trim();
        // Remove parênteses como (dono), (socio), (cliente), etc.
        candidate = candidate.replace(/\s*\([^)]*\)/g, '').trim();
        // Divide o candidato para ignorar o restante de termos informativos no fim da frase
        candidate = candidate.split(/\s+(?:no|na|via|em|pelo|pela|com|hoje|ontem|r\$|\d+|de\s+peças|de\s+pecas|de\s+servico|de\s+serviço|dinheiro|pix|debito|débito|credito|crédito|boleto|banco)\b/i)[0].trim();
        // Remove artigos definidos no começo do nome
        candidate = candidate.replace(/^(o|a|os|as|um|uma|meu|minha)\s+/i, '').trim();
        // Remove sufixos de papel
        candidate = candidate.replace(/\s+(?:dono|donos|proprietario|proprietário|socio|sócio|socia|sócia|gerente|mecanico|mecânico)\b/gi, '').trim();

        const ignored = ['banco', 'caixa', 'conta', 'valor', 'reais', 'peças', 'pecas', 'servico', 'serviço', 'oficina', 'mecanico', 'mecânico', 'gasolina', 'combustivel', 'combustível', 'dia', 'mes', 'mês', 'dono', 'socio', 'sócio', 'proprietario', 'proprietário'];
        if (candidate.length >= 2 && !ignored.includes(candidate.toLowerCase())) {
          contact = candidate.charAt(0).toUpperCase() + candidate.slice(1);
          break;
        }
      }
    }
  }

  if (osMatch) {
    contact = osMatch.clienteNome;
  }

  if (autoPickedPaymentMethod && paymentMethod === 'À vista (Dinheiro)') {
    paymentMethod = autoPickedPaymentMethod;
  }

  // 8. Classificação Contábil (Plano de Contas) Especializada
  if (!categoryId && autoPickedCategoryId) {
    categoryId = autoPickedCategoryId;
    categoryLabel = planoContas.find(p => p.codigo === autoPickedCategoryId)?.nome || autoPickedCategoryId;
  }

  // Se não foi auto-selecionado por favorecido direto, busca correspondência no plano de contas
  if (!autoPickedCategoryId) {
    for (const p of planoContas) {
      const pNomeLower = p.nome.toLowerCase();

      if (
        (lower.includes('oleo') || lower.includes('óleo') || lower.includes('filtro') || lower.includes('peça') || lower.includes('peca') || lower.includes('pastilha') || lower.includes('amortecedor') || lower.includes('correia') || lower.includes('disco') || lower.includes('vela') || lower.includes('bateria') || lower.includes('pneu')) &&
        (pNomeLower.includes('peça') || pNomeLower.includes('mercadoria') || pNomeLower.includes('insumo') || pNomeLower.includes('custo'))
      ) {
        categoryId = p.codigo;
        categoryLabel = p.nome;
        break;
      } else if (
        (lower.includes('luz') || lower.includes('energia') || lower.includes('enel') || lower.includes('light') || lower.includes('cemig') || lower.includes('cpfl')) &&
        (pNomeLower.includes('energia') || pNomeLower.includes('luz') || pNomeLower.includes('utilidade'))
      ) {
        categoryId = p.codigo;
        categoryLabel = p.nome;
        break;
      } else if (
        (lower.includes('agua') || lower.includes('água') || lower.includes('saae') || lower.includes('sabesp') || lower.includes('cedae') || lower.includes('sanepar')) &&
        (pNomeLower.includes('água') || pNomeLower.includes('agua') || pNomeLower.includes('saneamento') || pNomeLower.includes('utilidade'))
      ) {
        categoryId = p.codigo;
        categoryLabel = p.nome;
        break;
      } else if (
        (lower.includes('padaria') || lower.includes('bom sabor') || lower.includes('lanche') || lower.includes('café') || lower.includes('cafe') || lower.includes('alimentação') || lower.includes('alimentacao') || lower.includes('refeição') || lower.includes('refeicao') || lower.includes('almoço') || lower.includes('almoco')) &&
        (pNomeLower.includes('alimentação') || pNomeLower.includes('alimentacao') || pNomeLower.includes('refeição') || pNomeLower.includes('benefício') || pNomeLower.includes('consumo') || pNomeLower.includes('despesas gerais'))
      ) {
        categoryId = p.codigo;
        categoryLabel = p.nome;
        break;
      } else if (
        (lower.includes('internet') || lower.includes('telefone') || lower.includes('celular') || lower.includes('zamix') || lower.includes('vivo') || lower.includes('claro') || lower.includes('tim')) &&
        (pNomeLower.includes('telefonia') || pNomeLower.includes('comunicação') || pNomeLower.includes('internet') || pNomeLower.includes('comunicacao'))
      ) {
        categoryId = p.codigo;
        categoryLabel = p.nome;
        break;
      } else if (
        (lower.includes('aluguel') || lower.includes('imóvel') || lower.includes('imovel') || lower.includes('condomínio') || lower.includes('condominio') || lower.includes('iptu')) &&
        (pNomeLower.includes('aluguel') || pNomeLower.includes('locação') || pNomeLower.includes('ocupação') || pNomeLower.includes('predial'))
      ) {
        categoryId = p.codigo;
        categoryLabel = p.nome;
        break;
      } else if (
        (lower.includes('salario') || lower.includes('salário') || lower.includes('adiantamento') || lower.includes('comissao') || lower.includes('comissão') || lower.includes('vale') || lower.includes('mecanico') || lower.includes('mecânico') || lower.includes('folha')) &&
        (pNomeLower.includes('salário') || pNomeLower.includes('pessoal') || pNomeLower.includes('folha') || pNomeLower.includes('comissão'))
      ) {
        categoryId = p.codigo;
        categoryLabel = p.nome;
        break;
      } else if (
        (lower.includes('combustivel') || lower.includes('combustível') || lower.includes('gasolina') || lower.includes('etanol') || lower.includes('diesel') || lower.includes('posto')) &&
        (pNomeLower.includes('combustível') || pNomeLower.includes('combustivel') || pNomeLower.includes('transporte') || pNomeLower.includes('viagem'))
      ) {
        categoryId = p.codigo;
        categoryLabel = p.nome;
        break;
      } else if (
        (lower.includes('ferramenta') || lower.includes('equipamento') || lower.includes('scanner') || lower.includes('elevador') || lower.includes('compressor')) &&
        (pNomeLower.includes('ferramenta') || pNomeLower.includes('equipamento') || pNomeLower.includes('máquina'))
      ) {
        categoryId = p.codigo;
        categoryLabel = p.nome;
        break;
      } else if (
        (lower.includes('imposto') || lower.includes('simples') || lower.includes('das') || lower.includes('tributo') || lower.includes('taxa')) &&
        (pNomeLower.includes('imposto') || pNomeLower.includes('tributo') || pNomeLower.includes('taxa'))
      ) {
        categoryId = p.codigo;
        categoryLabel = p.nome;
        break;
      } else if (
        type === 'entrada' && (pNomeLower.includes('serviço') || pNomeLower.includes('mão de obra') || pNomeLower.includes('venda') || p.tipo === 'receita')
      ) {
        categoryId = p.codigo;
        categoryLabel = p.nome;
        break;
      }
    }
  }

  if (!categoryId && planoContas && planoContas.length > 0) {
    const targetTipo = type === 'entrada' ? 'receita' : 'despesa';
    const fallbackPlano = planoContas.find(p => p.tipo === targetTipo) || planoContas[0];
    if (fallbackPlano) {
      categoryId = fallbackPlano.codigo;
      categoryLabel = fallbackPlano.nome;
    }
  }

  // 9. Descrição Resumida e Concisa
  let description = autoPickedDescription;
  if (!description) {
    if (osMatch) {
      description = `Recebimento OS #${osMatch.numero} - ${osMatch.clienteNome} (${osMatch.placa})`;
    } else if (type === 'transferencia') {
      description = `Transferência entre contas (${accountLabel})`;
    } else if (contact) {
      description = `${type === 'entrada' ? 'Recebimento de' : 'Pagamento para'} ${contact}`;
    } else {
      // Tenta montar uma descrição limpa sem números ou palavras de comando
      const cleanText = text
        .replace(/(?:paguei|recebi|gastei|comprei|lançar|lancar|hoje|ontem|no pix|no cartão|em dinheiro)/gi, '')
        .replace(/r\$\s*\d+(?:[.,]\d+)?/gi, '')
        .trim();
      description = cleanText.length > 5 ? cleanText : (type === 'entrada' ? 'Receita / Venda Balcão' : 'Despesa Operacional');
    }
  }

  const missingFields: string[] = [];
  if (amount <= 0) missingFields.push('valor');

  // Constrói Chips Visuais de Extração para feedback instantâneo ao usuário
  const extractedChips: Array<{ label: string; value: string; icon?: string }> = [
    { label: 'Tipo', value: type === 'entrada' ? 'Receita (+)' : (type === 'transferencia' ? 'Transferência' : 'Despesa (-)'), icon: 'arrow' },
    { label: 'Data', value: parsedDateObj.formatted ? parsedDateObj.formatted.split(' às ')[0] : extractedDate, icon: 'calendar' },
    { label: 'Valor', value: `R$ ${amount.toFixed(2)}`, icon: 'dollar' }
  ];

  if (contact) extractedChips.push({ label: 'Favorecido', value: contact, icon: 'user' });
  if (categoryLabel) extractedChips.push({ label: 'Categoria', value: categoryLabel, icon: 'tag' });
  if (paymentMethod) extractedChips.push({ label: 'Forma', value: installments > 1 ? `${paymentMethod} (${installments}x)` : paymentMethod, icon: 'credit-card' });
  if (accountLabel) extractedChips.push({ label: 'Conta', value: accountLabel, icon: 'building' });
  if (discount > 0) extractedChips.push({ label: 'Desconto', value: `- R$ ${discount.toFixed(2)}`, icon: 'percent' });
  if (interest > 0) extractedChips.push({ label: 'Juros/Taxa', value: `+ R$ ${interest.toFixed(2)}`, icon: 'trending-up' });
  if (isRecurrent) extractedChips.push({ label: 'Recorrência', value: recurrenceFrequency.charAt(0).toUpperCase() + recurrenceFrequency.slice(1), icon: 'repeat' });

  return {
    tipo: type === 'entrada' ? 'financeiro_receita' : 'financeiro_despesa',
    financialType: type,
    type,
    description: description.slice(0, 70),
    contact: contact || undefined,
    person: 'Administrador (Gerente)',
    amount: amount > 0 ? amount : 0,
    discount: discount > 0 ? discount : undefined,
    interest: interest > 0 ? interest : undefined,
    recurrent: isRecurrent,
    recurrenceFrequency: isRecurrent ? recurrenceFrequency : undefined,
    extractedChips,
    categoryId,
    categoryLabel,
    toAccountId,
    accountLabel,
    status,
    date: extractedDate,
    paymentMethod,
    installments,
    osMatch,
    missingFields,
    isComplete: missingFields.length === 0 && amount > 0
  };
}

export async function parseFinancialTextWithOS(
  text: string,
  config: AIConfig,
  planoContas: PlanoContaItem[] = [],
  contasBancarias: ContaBancaria[] = [],
  ordensServico: OrdemServico[] = [],
  clientes: Cliente[] = [],
  carros: Carro[] = [],
  favorecidos: Array<{ nome: string; categoria?: string; produtosServicos?: string[]; categoriaPadraoId?: string; formaPagamentoPadrao?: string }> = [],
  usuarios: Array<{ id?: string; nome?: string; perfil?: string; especialidade?: string }> = []
): Promise<FinancialDraftExt> {
  const googleKey = config.googleKey?.trim() || (typeof process !== 'undefined' && process.env ? (process.env.GEMINI_API_KEY || process.env.VITE_GEMINI_API_KEY) : "");
  const openRouterKey = config.openRouterKey?.trim();

  // Se houver chave Gemini ou OpenRouter configurada, tenta chamada com IA de alta precisão
  if (googleKey || (openRouterKey && config.activeProvider === 'openrouter')) {
    try {
      const localDraft = parseFinancialTextLocally(text, planoContas, contasBancarias, ordensServico, clientes, carros, favorecidos, usuarios);
      const extractedDate = localDraft.date;

      const prompt = `
Você é o motor de inteligência financeira do CarControl para oficinas mecânicas.
Analise a frase em português do usuário e extraia ESTRITAMENTE o JSON de lançamento:

FRASE: "${text}"

REGRAS OBRIGATÓRIAS DE VINCULAÇÃO E INTERPRETAÇÃO:
1. Sempre que o usuário mencionar "água", "conta de água", "esgoto", "tarifa de água", o favorecido (contact) é SEMPRE "SAAE", e a categoria é Água e Esgoto.
2. Sempre que mencionar "luz" ou "energia", o favorecido é "Light".
3. Sempre que mencionar "internet", o favorecido é "Zamix".
4. Verifique a lista de Favorecidos, Fornecedores e Usuários/Colaboradores cadastrados abaixo para vincular o contact correto automaticamente.
5. Se o texto mencionar "retirei", "retirada", "sangria", "pró-labore", "pro-labore", "prolabore", "distribuição de lucros", "dono", "sócio", "proprietário" ou mencionar o nome de um sócio/administrador (ex: "Juliano"), classifique ESTRITAMENTE como Pró-Labore / Retirada de Sócios (código 7.1.2 ou categoria de Pró-Labore/Sócios), definindo o contact como o nome da pessoa (ex: "Juliano") sem parênteses, e a description como "Pró-Labore / Retirada - Juliano".
6. Se o texto mencionar o nome de um Usuário/Colaborador cadastrado do sistema ou mencionar "salário", "folha", "adiantamento", "vale", "comissão", vincule o "contact" ao nome do Usuário cadastrado correspondente e selecione a categoria de Salários/Despesas com Pessoal/Mão de Obra (código 7.1.1).
7. Se o usuário mencionar banco Cora ou Pix do banco Cora, vincule "toAccountId" à conta do Cora se disponível.
8. Identifique valores com termos informais de milhares como "mil" ou "k" (ex: "3 mil" = 3000, "15 mil" = 15000, "1.5 mil" = 1500, "3,5k" = 3500) e faça a conversão exata do valor real para o campo "amount".
9. Extraia a data exata se o usuário fornecer qualquer formato como "dia / 01/08", "01/08", "01/08/2026", "dia 1 de agosto", "ontem", "hoje", "amanhã" calculando com base no ano de referência atual.

BANCO DE DADOS DA OFICINA:
- Data de referência atual (hoje): ${new Date().toISOString().split('T')[0]} (dia da semana: ${new Date().toLocaleDateString('pt-BR', { weekday: 'long' })})
- Usuários / Colaboradores Cadastrados (Equipe / Folha): ${JSON.stringify((usuarios || []).map(u => ({ nome: u?.nome, perfil: u?.perfil, especialidade: u?.especialidade })))}
- Favorecidos & Fornecedores: ${JSON.stringify((favorecidos || []).map(f => ({ nome: f?.nome, produtosServicos: f?.produtosServicos, categoria: f?.categoria })))}
- Contas Bancárias: ${JSON.stringify((contasBancarias || []).map(c => ({ id: c?.id, nome: c?.nome, banco: c?.banco })))}
- Plano de Contas: ${JSON.stringify((planoContas || []).map(p => ({ codigo: p?.codigo, nome: p?.nome, tipo: p?.tipo })))}
- Clientes Cadastrados: ${JSON.stringify((clientes || []).slice(0, 30).map(c => ({ id: c?.id, nome: c?.nome, tel: c?.telefone })))}
- Veículos: ${JSON.stringify((carros || []).slice(0, 30).map(c => ({ id: c?.id, modelo: c?.modelo, placa: c?.placa, clienteId: c?.clienteId })))}
- OSs Abertas: ${JSON.stringify((ordensServico || []).slice(0, 20).map(o => ({ id: o?.id, numero: o?.numero, clienteId: o?.clienteId, status: o?.statusId })))}

Retorne ESTRITAMENTE este JSON:
{
  "type": "entrada" | "saida" | "transferencia",
  "amount": number (ex: 3500.00),
  "discount": number (opcional, ex: 50.00 se houver desconto),
  "interest": number (opcional, ex: 15.00 se houver juros ou acréscimo),
  "recurrent": boolean (true se for recorrente/mensal),
  "recurrenceFrequency": "mensal" | "semanal" | "anual",
  "description": string (descrição concisa),
  "contact": string (nome do cliente ou favorecido identificado),
  "paymentMethod": "Pix" | "Cartão de Crédito" | "Cartão de Débito" | "À vista (Dinheiro)" | "Boleto" | "Transferência Bancária",
  "installments": number (1 se à vista),
  "categoryId": string (código do plano de contas mais adequado),
  "categoryLabel": string (nome da categoria),
  "toAccountId": string (id da conta bancária correspondente),
  "status": "confirmado" | "planejado",
  "osNumero": number | null (se referenciar uma OS),
  "date": string (data no formato YYYY-MM-DD, ex: "2026-08-01", baseada no texto do usuário. Se o usuário falar em "ontem", "hoje", "amanhã" ou "dia X de Y", calcule a data correspondente baseado na data de referência acima)
}
      `;

      let rawResponse = "";
      if (config.activeProvider === 'openrouter' && openRouterKey) {
        rawResponse = await callOpenRouterRaw(prompt, config.modelId || 'openai/gpt-4o-mini', openRouterKey);
      } else if (googleKey) {
        rawResponse = await callGoogleGeminiRaw(prompt, config.modelId || 'gemini-2.5-flash', googleKey);
      }

      const parsed = extractJson(rawResponse) as Record<string, unknown>;
      if (parsed && typeof parsed.amount === 'number' && parsed.amount > 0) {
        const type = (parsed.type as 'entrada' | 'saida' | 'transferencia') || 'saida';
        const today = new Date().toISOString().split('T')[0];
        
        let osMatch: FinancialDraftExt['osMatch'] = undefined;
        if (parsed.osNumero) {
          const foundOS = ordensServico.find(o => o.numero === Number(parsed.osNumero));
          if (foundOS) {
            const cli = clientes.find(c => c.id === foundOS.clienteId);
            const car = carros.find(c => c.id === foundOS.carroId);
            const totalOS = foundOS.itens?.reduce((s, i) => s + (i.quantidade * i.valorUnitario), 0) || 0;
            osMatch = {
              osId: foundOS.id,
              numero: foundOS.numero,
              clienteNome: cli?.nome || 'Cliente',
              placa: car?.placa || 'Sem placa',
              valorOS: totalOS,
              baixaOS: true
            };
          }
        }

        const categoryId = parsed.categoryId ? String(parsed.categoryId) : '';
        const plano = categoryId ? planoContas.find(p => p.codigo === categoryId) : undefined;
        const toAccountId = String(parsed.toAccountId || (contasBancarias[0]?.id || 'acc_1'));
        const conta = contasBancarias.find(c => c.id === toAccountId);
        const amountNum = Number(parsed.amount);
        const discountNum = typeof parsed.discount === 'number' && parsed.discount > 0 ? parsed.discount : (localDraft.discount || undefined);
        const interestNum = typeof parsed.interest === 'number' && parsed.interest > 0 ? parsed.interest : (localDraft.interest || undefined);
        const isRecurrent = parsed.recurrent === true || localDraft.recurrent === true;
        const recFreq = (parsed.recurrenceFrequency as 'mensal' | 'semanal' | 'anual') || localDraft.recurrenceFrequency || 'mensal';
        const finalDate = parsed.date ? String(parsed.date) : extractedDate;

        const extractedChips: Array<{ label: string; value: string; icon?: string }> = [
          { label: 'Tipo', value: type === 'entrada' ? 'Receita (+)' : (type === 'transferencia' ? 'Transferência' : 'Despesa (-)'), icon: 'arrow' },
          { label: 'Data', value: finalDate, icon: 'calendar' },
          { label: 'Valor', value: `R$ ${amountNum.toFixed(2)}`, icon: 'dollar' }
        ];

        if (parsed.contact) extractedChips.push({ label: 'Favorecido', value: String(parsed.contact), icon: 'user' });
        if (plano?.nome || parsed.categoryLabel) extractedChips.push({ label: 'Categoria', value: plano?.nome || String(parsed.categoryLabel), icon: 'tag' });
        if (parsed.paymentMethod) extractedChips.push({ label: 'Forma', value: Number(parsed.installments) > 1 ? `${parsed.paymentMethod} (${parsed.installments}x)` : String(parsed.paymentMethod), icon: 'credit-card' });
        if (conta?.nome) extractedChips.push({ label: 'Conta', value: conta.nome, icon: 'building' });
        if (discountNum) extractedChips.push({ label: 'Desconto', value: `- R$ ${discountNum.toFixed(2)}`, icon: 'percent' });
        if (interestNum) extractedChips.push({ label: 'Juros/Taxa', value: `+ R$ ${interestNum.toFixed(2)}`, icon: 'trending-up' });
        if (isRecurrent) extractedChips.push({ label: 'Recorrência', value: recFreq.charAt(0).toUpperCase() + recFreq.slice(1), icon: 'repeat' });

        return {
          tipo: type === 'entrada' ? 'financeiro_receita' : 'financeiro_despesa',
          financialType: type,
          type,
          description: String(parsed.description || 'Lançamento Financeiro'),
          contact: parsed.contact ? String(parsed.contact) : undefined,
          person: 'Administrador (Gerente)',
          amount: amountNum,
          discount: discountNum,
          interest: interestNum,
          recurrent: isRecurrent,
          recurrenceFrequency: isRecurrent ? recFreq : undefined,
          extractedChips,
          categoryId,
          categoryLabel: categoryId ? (plano?.nome || String(parsed.categoryLabel || '')) : '',
          toAccountId,
          accountLabel: conta?.nome || 'Caixa Principal',
          status: (parsed.status as 'confirmado' | 'planejado') || 'confirmado',
          date: finalDate,
          paymentMethod: String(parsed.paymentMethod || 'À vista (Dinheiro)'),
          installments: Number(parsed.installments) || 1,
          osMatch,
          missingFields: [],
          isComplete: true
        };
      }
    } catch (e) {
      console.warn("[Carlos FIN AI] Falha ao processar via IA externa. Usando motor local aprimorado:", e);
    }
  }

  // Fallback para o motor local aprimorado
  return parseFinancialTextLocally(
    text,
    planoContas,
    contasBancarias,
    ordensServico,
    clientes,
    carros,
    favorecidos,
    usuarios
  );
}

/**
 * MOTOR MULTI-TURN DE PROCESSAMENTO CONVERSACIONAL DO CARLOS IA
 * Identifica a intenção (Agendamento, OS, Financeiro, Estoque, CRM, Consultas),
 * faz Preenchimento de Lacunas (Slot-Filling), pergunta o que falta e monta a ação executável!
 */
export async function chatWithCarlos(
  userQuery: string,
  config: AIConfig,
  planoContas: PlanoContaItem[] = [],
  contasBancarias: ContaBancaria[] = [],
  despesas: Despesa[] = [],
  vendas: Venda[] = [],
  movimentacoesCaixa: MovimentacaoCaixa[] = [],
  ordensServico: OrdemServico[] = [],
  clientes: Cliente[] = [],
  carros: Carro[] = [],
  produtos: Produto[] = [],
  compromissos: Compromisso[] = [],
  leads: Lead[] = [],
  companyName: string = "CarControl Oficina Mecânica",
  activeDraft?: CarlosUniversalDraft | null
): Promise<CarlosResponse> {
  const todayStr = new Date().toISOString().split('T')[0];
  const lower = userQuery.toLowerCase().trim();

  // 1. CHECAGEM DE CONFIRMAÇÃO OU CANCELAMENTO DE AÇÃO PENDENTE
  const isConfirm = 
    lower === 'sim' ||
    lower === 'confirma' ||
    lower === 'confirmar' ||
    lower === 'pode confirmar' ||
    lower === 'pode agendar' ||
    lower === 'pode lançar' ||
    lower === 'pode lancar' ||
    lower === 'gravar' ||
    lower === 'salvar' ||
    lower === 'executar' ||
    lower === 'ok' ||
    lower === 'perfeito' ||
    lower === 'positivo';

  const isCancel = 
    lower === 'não' ||
    lower === 'nao' ||
    lower === 'cancela' ||
    lower === 'cancelar' ||
    lower === 'deixa quieto' ||
    lower === 'esquece' ||
    lower === 'parar';

  if (isCancel && activeDraft) {
    return {
      action: 'cancelled',
      intent: 'cancelamento_acao',
      reply: 'Ação cancelada! Se precisar agendar outro veículo, abrir uma O.S ou consultar métricas, é só me falar.'
    };
  }

  if (isConfirm && activeDraft) {
    return {
      action: 'executed',
      intent: 'confirmacao_acao',
      reply: 'Perfeito! Ação confirmada e registrada com sucesso no sistema!',
      draft: activeDraft
    };
  }

  // --- CÁLCULOS DINÂMICOS DE GESTÃO PARA CONSULTAS ---
  const currentBalance = (contasBancarias || []).reduce((acc, a) => acc + (a.saldo || 0), 0);
  const totalOS = (ordensServico || []).length;
  const osEmAndamento = (ordensServico || []).filter(os => os.statusId !== 'wf_finalizado' && os.statusId !== 'st6').length;
  const osFinalizadas = (ordensServico || []).filter(os => os.statusId === 'wf_finalizado' || os.statusId === 'st6').length;
  const osAprovadas = (ordensServico || []).filter(os => os.aprovadoPeloCliente).length;
  const taxaAprovacao = totalOS > 0 ? ((osAprovadas / totalOS) * 100).toFixed(1) : "0";

  let totalFaturamentoOS = 0;
  let cmvEstoqueUtilizado = 0;
  let faturamentoServicos = 0;
  let faturamentoPecas = 0;

  (ordensServico || []).forEach(os => {
    (os.itens || []).forEach(item => {
      const vTotal = (item.quantidade || 0) * (item.valorUnitario || 0);
      const vCusto = (item.quantidade || 0) * (item.valorCusto || item.valorUnitario * 0.6);
      totalFaturamentoOS += vTotal;
      if (item.tipo === 'peca') {
        faturamentoPecas += vTotal;
        cmvEstoqueUtilizado += vCusto;
      } else {
        faturamentoServicos += vTotal;
      }
    });
  });

  const ticketMedioOS = totalOS > 0 ? (totalFaturamentoOS / totalOS).toFixed(2) : "0.00";
  const valorTotalEstoqueAtivo = (produtos || []).reduce((acc, p) => acc + ((p.estoque || 0) * (p.precoCusto || 0)), 0);
  const produtosAbaixoMinimo = (produtos || []).filter(p => (p.estoque || 0) <= (p.estoqueMinimo || 0)).length;
  const receitasPagas = (vendas || []).filter(v => v.status === 'paga').reduce((acc, v) => acc + (v.valorTotal || 0), 0);
  const despesasPagas = (despesas || []).filter(d => d.pago).reduce((acc, d) => acc + (d.valor || 0), 0);
  const contasAPagarPendente = (despesas || []).filter(d => !d.pago).reduce((acc, d) => acc + (d.valor || 0), 0);
  const resultadoFinanceiroLiquido = receitasPagas - despesasPagas;

  // --- MOTOR LOCAL CONVERSACIONAL (Slot-Filling Interativo de Alta Precisão) ---

  // CENÁRIO 1: CONTINUAÇÃO DE DRAFT PENDENTE (Usuário respondeu o que faltava)
  if (activeDraft && !activeDraft.isComplete) {
    if (activeDraft.tipo === 'agendamento') {
      const draft = { ...activeDraft } as AgendamentoDraft;
      const plate = extractVehiclePlate(userQuery);
      const phone = extractPhoneNumber(userQuery);
      const detectedOrigem = extractLeadOrigin(userQuery);

      if (plate) draft.placa = plate;
      if (phone) draft.clienteTelefone = phone;
      if (userQuery.toLowerCase().includes('instagram') || userQuery.toLowerCase().includes('site') || userQuery.toLowerCase().includes('indicação') || userQuery.toLowerCase().includes('indicacao') || userQuery.toLowerCase().includes('rua') || userQuery.toLowerCase().includes('fachada') || userQuery.toLowerCase().includes('passante')) {
        draft.origem = detectedOrigem;
      }

      // Se mencionou serviço
      if (lower.includes('revisão') || lower.includes('revisao') || lower.includes('oleo') || lower.includes('óleo') || lower.includes('freio') || lower.includes('troca') || lower.includes('alinhamento') || lower.includes('suspensão') || lower.includes('suspensao')) {
        draft.servico = userQuery.replace(plate || '', '').replace(phone || '', '').trim();
      } else if (!draft.servico && userQuery.length > 3 && !plate && !phone) {
        draft.servico = userQuery;
      }

      const isServicoOuDiagnostico = !draft.tipoCompromisso || draft.tipoCompromisso === 'Serviço' || draft.tipoCompromisso === 'Diagnóstico';

      // Re-avalia missing fields
      const missing: string[] = [];
      if (isServicoOuDiagnostico && !draft.placa) missing.push('placa');
      if (!draft.clienteTelefone) missing.push('clienteTelefone');

      draft.missingFields = missing;
      draft.isComplete = missing.length === 0;

      if (draft.isComplete) {
        const destDesc = isServicoOuDiagnostico 
          ? `(Entrará no CRM com Origem, no Painel do Pátio e no Estacionamento do Race Circuit)`
          : `(Entrará na Agenda e na Central de Tarefas / Lembretes)`;

        return {
          action: 'draft',
          intent: 'agendamento',
          reply: `Excelente! Reuni todas as informações necessárias para o agendamento:\n\n` +
            `📅 **Data/Hora:** ${draft.dataHoraFormatada || draft.dataHora}\n` +
            `👤 **Cliente:** ${draft.clienteNome} ${draft.clienteTelefone ? `(${draft.clienteTelefone})` : ''}\n` +
            (draft.veiculoModelo || draft.placa ? `🚗 **Veículo:** ${draft.veiculoModelo || 'Veículo'} — Placa: **${draft.placa || 'Sem placa'}**\n` : '') +
            `🔧 **Tipo / Assunto:** ${draft.tipoCompromisso || 'Serviço'} — ${draft.servico || 'Revisão Preventiva'}\n` +
            `🎯 **Origem do Lead:** ${draft.origem || 'WhatsApp'}\n\n` +
            `*${destDesc}*\n\n` +
            `Clique em **CONFIRMAR AGENDAMENTO** abaixo ou me diga *"Pode confirmar"* para salvar!`,
          draft
        };
      } else {
        const missingQuestions = missing.map(m => {
          if (m === 'placa') return `• Qual a **placa do veículo**?`;
          if (m === 'clienteTelefone') return `• Qual o **WhatsApp/Telefone** do cliente para envio de lembretes e confirmação?`;
          return `• Qual o **serviço principal** a ser realizado?`;
        }).join('\n');

        return {
          action: 'ask_slot',
          intent: 'agendamento',
          reply: `Perfeito! Já anotei esses dados. Para eu concluir o agendamento de **${draft.clienteNome}** com o **${draft.veiculoModelo || 'veículo'}**, ainda preciso de:\n\n${missingQuestions}`,
          draft,
          missingFields: missing
        };
      }
    }

    if (activeDraft.tipo === 'ordem_servico') {
      const draft = { ...activeDraft } as OrdemServicoDraft;
      const plate = extractVehiclePlate(userQuery);
      const phone = extractPhoneNumber(userQuery);
      const kmMatch = userQuery.match(/(\d{1,3}(?:\.?\d{3})*)\s*(?:km|mil km)/i);

      if (plate) draft.placa = plate;
      if (phone) draft.clienteTelefone = phone;
      if (kmMatch) draft.km = parseInt(kmMatch[1].replace(/\./g, ''), 10);
      if (lower.includes('barulho') || lower.includes('defeito') || lower.includes('revisão') || lower.includes('trocar') || lower.includes('vazamento')) {
        draft.defeitoRelatado = userQuery;
      }

      const missing: string[] = [];
      if (!draft.placa) missing.push('placa');
      if (!draft.defeitoRelatado) missing.push('defeitoRelatado');

      draft.missingFields = missing;
      draft.isComplete = missing.length === 0;

      if (draft.isComplete) {
        return {
          action: 'draft',
          intent: 'ordem_servico',
          reply: `Tudo pronto para abrir a Ordem de Serviço:\n\n` +
            `👤 **Cliente:** ${draft.clienteNome}\n` +
            `🚗 **Veículo:** ${draft.veiculoModelo} — Placa: **${draft.placa}**\n` +
            `🔢 **KM:** ${draft.km ? `${draft.km.toLocaleString('pt-BR')} km` : 'Não informado'}\n` +
            `⚠️ **Relato / Serviço:** ${draft.defeitoRelatado}\n\n` +
            `Clique em **CONFIRMAR ABERTURA DE O.S** abaixo ou me diga *"Pode confirmar"*!`,
          draft
        };
      } else {
        return {
          action: 'ask_slot',
          intent: 'ordem_servico',
          reply: `Beleza! Falta apenas:\n\n` +
            (!draft.placa ? `• Qual a **placa do veículo**?\n` : '') +
            (!draft.defeitoRelatado ? `• Qual o **relato de defeito ou serviço** a ser executado?\n` : ''),
          draft,
          missingFields: missing
        };
      }
    }
  }

  // CENÁRIO: AVANÇO DE VEÍCULO NO RACE CONTROL / PISTA
  const isRaceControlIntent =
    (lower.includes('avance') || lower.includes('avançar') || lower.includes('avancar') || 
     lower.includes('mude o carro') || lower.includes('mudar o carro') || lower.includes('passar o carro') || 
     lower.includes('levar para') || lower.includes('mover o carro') || lower.includes('mover para') ||
     lower.includes('para diagnóstico') || lower.includes('para diagnostico') || lower.includes('para orçamento') || 
     lower.includes('para orcamento') || lower.includes('para execução') || lower.includes('para execucao') ||
     lower.includes('para testes') || lower.includes('para finalizado') || lower.includes('para o pódio') || lower.includes('para o podio')) &&
    (lower.includes('carro') || lower.includes('placa') || lower.includes('veiculo') || lower.includes('veículo') || !!extractVehiclePlate(userQuery));

  if (isRaceControlIntent) {
    const plate = extractVehiclePlate(userQuery);
    let targetOS = null;
    let targetCar = null;
    let targetClient = null;

    if (plate) {
      const cleanPlate = plate.replace('-', '').toUpperCase();
      targetCar = carros.find(c => c.placa.replace('-', '').toUpperCase() === cleanPlate);
      if (targetCar) {
        targetOS = ordensServico.find(o => o.carroId === targetCar!.id && o.statusId !== 'wf_finalizado' && o.statusId !== 'st6') ||
                   ordensServico.find(o => o.carroId === targetCar!.id);
      }
    }

    if (!targetOS) {
      // Procura por modelo do veículo na query
      for (const car of carros) {
        if (car.modelo && lower.includes(car.modelo.toLowerCase())) {
          targetCar = car;
          targetOS = ordensServico.find(o => o.carroId === car.id && o.statusId !== 'wf_finalizado' && o.statusId !== 'st6') ||
                     ordensServico.find(o => o.carroId === car.id);
          if (targetOS) break;
        }
      }
    }

    if (targetOS) {
      if (!targetCar) targetCar = carros.find(c => c.id === targetOS!.carroId);
      targetClient = clientes.find(c => c.id === targetOS!.clienteId);

      // Determina Etapa Destino
      let stageDestino = 'wf_diagnostico';
      let stageDestinoNome = 'Diagnóstico Técnico';
      let proximaAcaoSugerida = 'Iniciar checklist técnico e laudo de avarias com fotos.';

      if (lower.includes('diagnost')) {
        stageDestino = 'wf_diagnostico';
        stageDestinoNome = 'Diagnóstico Técnico';
        proximaAcaoSugerida = 'Iniciar o checklist técnico e laudo de avarias com fotos.';
      } else if (lower.includes('orcamento') || lower.includes('orçamento') || lower.includes('cota')) {
        stageDestino = 'wf_orcamento';
        stageDestinoNome = 'Cotação & Orçamento';
        proximaAcaoSugerida = 'Montar cotação de peças, calcular margem e emitir proposta.';
      } else if (lower.includes('liberad') || lower.includes('aprovad')) {
        stageDestino = 'wf_liberado';
        stageDestinoNome = 'Aprovado pelo Cliente';
        proximaAcaoSugerida = 'Liberar veículo para fila de execução e alocação de box.';
      } else if (lower.includes('execu') || lower.includes('box') || lower.includes('mecanic') || lower.includes('servico')) {
        stageDestino = 'wf_execucao';
        stageDestinoNome = 'Execução / Box de Oficina';
        proximaAcaoSugerida = 'Iniciar cronômetro de mão de obra e tarefas dos mecânicos.';
      } else if (lower.includes('teste') || lower.includes('qualidade') || lower.includes('revisao final')) {
        stageDestino = 'wf_testes';
        stageDestinoNome = 'Testes & Controle de Qualidade';
        proximaAcaoSugerida = 'Realizar checklist de saída, rodagem e inspeção de entrega.';
      } else if (lower.includes('finaliz') || lower.includes('podio') || lower.includes('pódio') || lower.includes('pronto') || lower.includes('conclu')) {
        stageDestino = 'wf_finalizado';
        stageDestinoNome = 'Concluído / Pódio';
        proximaAcaoSugerida = 'Enviar laudo de entrega via WhatsApp e encaminhar para cobrança no caixa.';
      }

      const stageLabels: Record<string, string> = {
        wf_agendamento: 'Agendamento',
        wf_checkin: 'Recepção / Entrada',
        wf_diagnostico: 'Diagnóstico Técnico',
        wf_orcamento: 'Cotação & Orçamento',
        wf_liberado: 'Aprovado',
        wf_execucao: 'Execução no Box',
        wf_testes: 'Testes de Qualidade',
        wf_finalizado: 'Concluído'
      };

      const stageOrigem = targetOS.statusId || 'wf_checkin';
      const stageOrigemNome = stageLabels[stageOrigem] || 'Etapa Atual';

      const draft: RaceControlAvancoDraft = {
        tipo: 'race_control_avanco',
        osId: targetOS.id,
        osNumero: targetOS.numero,
        clienteNome: targetClient?.nome || 'Cliente',
        veiculoModelo: targetCar?.modelo || 'Veículo',
        placa: targetCar?.placa || 'Sem placa',
        stageOrigem,
        stageOrigemNome,
        stageDestino,
        stageDestinoNome,
        proximaAcaoSugerida,
        missingFields: [],
        isComplete: true
      };

      return {
        action: 'draft',
        intent: 'race_control_avanco',
        reply: `Localizei o veículo no Race Control:\n\n` +
          `🚗 **Veículo:** ${draft.veiculoModelo} — Placa: **${draft.placa}** (OS #${draft.osNumero})\n` +
          `👤 **Cliente:** ${draft.clienteNome}\n` +
          `🏁 **Transição:** De **${draft.stageOrigemNome}** ➔ Para **${draft.stageDestinoNome}**\n\n` +
          `💡 **O que faremos a seguir:** ${draft.proximaAcaoSugerida}\n\n` +
          `Deseja confirmar o avanço deste carro na pista? Clique em **CONFIRMAR AVANÇO (OK)** ou diga *"Pode confirmar"*!`,
        draft
      };
    }
  }

  // CENÁRIO 2: DETECÇÃO DE NOVO AGENDAMENTO
  const isAgendamentoIntent = 
    lower.includes('agenda') ||
    lower.includes('agendar') ||
    lower.includes('agende') ||
    lower.includes('marcar') ||
    lower.includes('marca um horário') ||
    lower.includes('marcar horario') ||
    lower.includes('marca uma reuniao') ||
    lower.includes('marca uma reunião') ||
    lower.includes('reunião com') ||
    lower.includes('reuniao com') ||
    lower.includes('visita de') ||
    lower.includes('visita do');

  if (isAgendamentoIntent) {
    const dateTime = parseDateTimeNatural(userQuery);
    const plate = extractVehiclePlate(userQuery);
    const phone = extractPhoneNumber(userQuery);
    const origem = extractLeadOrigin(userQuery);

    // Identificação do tipo de compromisso
    let tipoCompromisso: 'Serviço' | 'Diagnóstico' | 'Reunião' | 'Evento' | 'Visita' | 'Outro' = 'Serviço';
    if (lower.includes('reunião') || lower.includes('reuniao') || lower.includes('alinhamento')) tipoCompromisso = 'Reunião';
    else if (lower.includes('evento') || lower.includes('treinamento') || lower.includes('palestra')) tipoCompromisso = 'Evento';
    else if (lower.includes('visita') || lower.includes('fornecedor')) tipoCompromisso = 'Visita';
    else if (lower.includes('diagnóstico') || lower.includes('diagnostico') || lower.includes('passar scanner')) tipoCompromisso = 'Diagnóstico';

    // Extração do nome do cliente / pessoa
    let clienteNome = '';
    const cliMatch = userQuery.match(/(?:do|da|para\s*o|para\s*a|cliente|com\s*o|com\s*a|com)\s+([A-Za-zÁ-ú]{3,20})/i);
    if (cliMatch && cliMatch[1]) {
      clienteNome = cliMatch[1].charAt(0).toUpperCase() + cliMatch[1].slice(1);
    }

    // Extração do modelo do carro
    let veiculoModelo = '';
    const carMatch = userQuery.match(/(?:o|a|veiculo|carro|modelo)\s+([A-Za-z0-9Á-ú]{3,20})/i) ||
                     userQuery.match(/\b(corsa|gol|civic|corolla|onix|hb20|palio|uno|hilux|compass|renegade|fit|city|fiesta|ka|focus|saveiro|strada|sandero|logan|duster|kwid|tracker|cruze|creta|tucson|fox|polo|virtus|jetta)\b/i);
    if (carMatch && carMatch[1]) {
      veiculoModelo = carMatch[1].charAt(0).toUpperCase() + carMatch[1].slice(1);
    }

    // Busca no banco de dados se o cliente já existe!
    const matchingClient = clientes.find(c => clienteNome && c.nome.toLowerCase().includes(clienteNome.toLowerCase()));
    let matchingPlate = plate;
    let matchingPhone = phone;

    if (matchingClient) {
      if (!matchingPhone && matchingClient.telefone) matchingPhone = matchingClient.telefone;
      
      const clientCars = carros.filter(car => car.clienteId === matchingClient!.id);
      if (clientCars.length > 0) {
        const foundCar = clientCars.find(c => veiculoModelo && c.modelo.toLowerCase().includes(veiculoModelo.toLowerCase())) || clientCars[0];
        if (foundCar) {
          if (!matchingPlate) matchingPlate = foundCar.placa;
          if (!veiculoModelo) veiculoModelo = foundCar.modelo;
        }
      }
    }

    // Extração do serviço
    let servico = 'Revisão Preventiva';
    if (tipoCompromisso === 'Reunião') servico = 'Reunião de Alinhamento';
    else if (tipoCompromisso === 'Visita') servico = 'Visita / Atendimento Presencial';
    else if (tipoCompromisso === 'Evento') servico = 'Evento / Treinamento';
    else if (lower.includes('troca de oleo') || lower.includes('troca de óleo') || lower.includes('oleo')) servico = 'Troca de Óleo e Filtros';
    else if (lower.includes('freio') || lower.includes('pastilha')) servico = 'Revisão de Freios';
    else if (lower.includes('alinhamento') || lower.includes('balanceamento')) servico = 'Alinhamento 3D e Geometria';
    else if (lower.includes('suspensao') || lower.includes('suspensão')) servico = 'Diagnóstico de Suspensão';
    else if (lower.includes('ar condicionado') || lower.includes('higienizacao')) servico = 'Higienização de Ar-Condicionado';

    const isServicoOuDiagnostico = tipoCompromisso === 'Serviço' || tipoCompromisso === 'Diagnóstico';
    const missingFields: string[] = [];
    if (isServicoOuDiagnostico && !matchingPlate) missingFields.push('placa');
    if (!matchingPhone && isServicoOuDiagnostico) missingFields.push('clienteTelefone');
    if (!clienteNome) missingFields.push('clienteNome');

    const draft: AgendamentoDraft = {
      tipo: 'agendamento',
      clienteNome: clienteNome || (tipoCompromisso === 'Reunião' ? 'Equipe' : 'Cliente'),
      clienteTelefone: matchingPhone || undefined,
      veiculoModelo: veiculoModelo || undefined,
      placa: matchingPlate || undefined,
      dataHora: dateTime.iso,
      dataHoraFormatada: dateTime.formatted,
      servico,
      origem,
      tipoCompromisso,
      missingFields,
      isComplete: missingFields.length === 0
    };

    if (draft.isComplete) {
      const destDesc = isServicoOuDiagnostico 
        ? `(Entrará no CRM com Origem: **${origem}**, no Painel do Pátio e no Estacionamento do Race Circuit)`
        : `(Entrará na Agenda e na Central de Tarefas / Lembretes)`;

      return {
        action: 'draft',
        intent: 'agendamento',
        reply: `Já verifiquei aqui! Encontrei os dados no sistema e reservei o horário:\n\n` +
          `📅 **Data e Hora:** ${dateTime.formatted}\n` +
          `👤 **Cliente / Responsável:** ${draft.clienteNome} ${draft.clienteTelefone ? `(${draft.clienteTelefone})` : ''}\n` +
          (draft.veiculoModelo || draft.placa ? `🚗 **Veículo:** ${draft.veiculoModelo || 'Veículo'} — Placa: **${draft.placa || 'Sem placa'}**\n` : '') +
          `🔧 **Tipo:** ${draft.tipoCompromisso} — ${draft.servico}\n` +
          `🎯 **Origem do Lead:** ${draft.origem || 'WhatsApp'}\n\n` +
          `*${destDesc}*\n\n` +
          `Confira os dados abaixo e clique em **CONFIRMAR AGENDAMENTO** ou me responda *"Pode confirmar"*!`,
        draft
      };
    } else {
      const questions = missingFields.map(m => {
        if (m === 'placa') return `• Qual a **placa do ${veiculoModelo || 'carro'}**?`;
        if (m === 'clienteTelefone') return `• Qual o **WhatsApp/Telefone** do ${clienteNome || 'cliente'} para confirmação?`;
        if (m === 'clienteNome') return `• Qual o **nome completo** do cliente/participante?`;
        return `• Qual o **serviço principal** a ser agendado?`;
      }).join('\n');

      return {
        action: 'ask_slot',
        intent: 'agendamento',
        reply: `Com certeza! Já reservei o horário para **${dateTime.formatted}** para o **${veiculoModelo || 'compromisso'}** do **${clienteNome || 'cliente'}**.\n\n` +
          `Para eu concluir o agendamento com perfeição, por favor me informe:\n\n${questions}`,
        draft,
        missingFields
      };
    }
  }

  // CENÁRIO: DETECÇÃO DE COTAÇÃO / ORÇAMENTO DE PEÇAS E SERVIÇOS POR VOZ OU TEXTO
  const isCotacaoIntent = 
    lower.includes('cotação') ||
    lower.includes('cotacao') ||
    lower.includes('orçamento') ||
    lower.includes('orcamento') ||
    lower.includes('cotar') ||
    lower.includes('orçar') ||
    lower.includes('orcar') ||
    lower.includes('quanto fica') ||
    lower.includes('quanto sai');

  if (isCotacaoIntent) {
    const plate = extractVehiclePlate(userQuery);
    const phone = extractPhoneNumber(userQuery);

    let clienteNome = '';
    const cliMatch = userQuery.match(/(?:do|da|para\s*o|para\s*a|cliente|pro|pra)\s+([A-Za-zÁ-ú]{3,20})/i);
    if (cliMatch && cliMatch[1]) clienteNome = cliMatch[1].charAt(0).toUpperCase() + cliMatch[1].slice(1);

    let veiculoModelo = '';
    const carMatch = userQuery.match(/\b(corsa|gol|civic|corolla|onix|hb20|palio|uno|hilux|compass|renegade|fit|city|fiesta|ka|focus|saveiro|strada|sandero|logan|duster|kwid|tracker|cruze|creta|tucson|fox|polo|virtus|jetta)\b/i);
    if (carMatch && carMatch[1]) veiculoModelo = carMatch[1].charAt(0).toUpperCase() + carMatch[1].slice(1);

    const matchingClient = clientes.find(c => clienteNome && c.nome.toLowerCase().includes(clienteNome.toLowerCase()));
    let matchingPlate = plate;
    let matchingPhone = phone;

    let targetCarObj: Carro | undefined = undefined;
    if (matchingPlate) {
      targetCarObj = carros.find(c => c.placa.replace(/[-\s]/g, '').toUpperCase() === matchingPlate!.replace(/[-\s]/g, '').toUpperCase());
    }

    if (matchingClient) {
      if (!matchingPhone && matchingClient.telefone) matchingPhone = matchingClient.telefone;
      const clientCars = carros.filter(car => car.clienteId === matchingClient!.id);
      if (clientCars.length > 0) {
        const foundCar = clientCars.find(c => veiculoModelo && c.modelo.toLowerCase().includes(veiculoModelo.toLowerCase())) || clientCars[0];
        if (foundCar) {
          if (!matchingPlate) matchingPlate = foundCar.placa;
          if (!veiculoModelo) veiculoModelo = foundCar.modelo;
          if (!targetCarObj) targetCarObj = foundCar;
        }
      }
    }

    if (!targetCarObj && veiculoModelo) {
      targetCarObj = carros.find(c => c.modelo.toLowerCase().includes(veiculoModelo.toLowerCase()));
      if (targetCarObj && !matchingPlate) matchingPlate = targetCarObj.placa;
    }

    // Identificação de Serviços e Peças falados
    const servicosList: Array<{ nome: string; preco: number; mecanico?: string }> = [];
    const pecasList: Array<{ nome: string; quantidade: number; precoCusto?: number; precoVenda: number; qualidade?: string; temEstoque?: boolean }> = [];

    // Detecção de Serviços comuns
    const servicesDetected: string[] = [];
    if (lower.includes('correia dentada') || lower.includes('troca de correia') || lower.includes('correia')) {
      servicesDetected.push('Troca de Correia Dentada e Tensores');
    }
    if (lower.includes('freio') || lower.includes('pastilha') || lower.includes('disco')) {
      servicesDetected.push('Revisão e Substituição de Freios');
    }
    if (lower.includes('oleo') || lower.includes('óleo') || lower.includes('filtro de oleo')) {
      servicesDetected.push('Troca de Óleo e Filtros');
    }
    if (lower.includes('suspensao') || lower.includes('suspensão') || lower.includes('amortecedor')) {
      servicesDetected.push('Revisão de Suspensão');
    }
    if (lower.includes('embreagem') || lower.includes('disco de embreagem')) {
      servicesDetected.push('Troca de Kit de Embreagem');
    }
    if (lower.includes('alinhamento') || lower.includes('balanceamento')) {
      servicesDetected.push('Alinhamento 3D e Balanceamento');
    }
    if (lower.includes('vela') || lower.includes('cabo de vela') || lower.includes('ignicao')) {
      servicesDetected.push('Troca de Velas e Cabos de Ignição');
    }

    if (servicesDetected.length === 0) {
      servicesDetected.push('Revisão e Manutenção');
    }

    // Para cada serviço, buscar preço histórico ou catálogo + kit padrão
    servicesDetected.forEach(servNome => {
      const hist = findHistoricalPrice({ ordensServico, produtos, servicos } as unknown as MecanicaflowData, {
        itemName: servNome,
        tipo: 'mao_de_obra',
        carro: targetCarObj,
        cliente: matchingClient
      });

      const precoServico = hist.hasHistoricalData ? hist.lastSalePrice : 150;
      servicosList.push({
        nome: servNome,
        preco: precoServico
      });

      // Extrai kit de peças para o serviço
      const kitPecas = getKitPecasParaServico(servNome, undefined, { servicos, ordensServico, produtos } as unknown as MecanicaflowData, targetCarObj);
      kitPecas.forEach(kp => {
        if (!pecasList.some(p => p.nome.toLowerCase() === kp.nome.toLowerCase())) {
          const stockProd = (produtos || []).find(prod => prod.nome.toLowerCase().includes(kp.nome.toLowerCase()));
          const temEstoque = stockProd && (stockProd.estoque || 0) >= (kp.quantidade || 1);
          
          pecasList.push({
            nome: kp.nome,
            quantidade: kp.quantidade || 1,
            precoCusto: kp.precoCusto || (stockProd?.precoCusto) || (kp.precoEstimado * 0.7),
            precoVenda: kp.precoEstimado || (stockProd?.precoVenda) || (kp.precoCusto ? kp.precoCusto * 1.3 : 100),
            qualidade: '1ª Linha / OEM',
            temEstoque: !!temEstoque
          });
        }
      });
    });

    // Calcula totais
    const valorTotalServicos = servicosList.reduce((s, item) => s + item.preco, 0);
    const valorTotalPecas = pecasList.reduce((s, item) => s + (item.quantidade * item.precoVenda), 0);
    const valorTotalGeral = valorTotalServicos + valorTotalPecas;

    const missingFields: string[] = [];
    if (!matchingPlate && !veiculoModelo) missingFields.push('veiculoModelo');

    const draft: CotacaoDraft = {
      tipo: 'cotacao',
      clienteNome: clienteNome || (matchingClient ? matchingClient.nome : 'Cliente Balcão'),
      clienteTelefone: matchingPhone || undefined,
      veiculoModelo: veiculoModelo || (targetCarObj ? `${targetCarObj.marca} ${targetCarObj.modelo}` : 'Veículo'),
      placa: matchingPlate || (targetCarObj ? targetCarObj.placa : '---'),
      servicos: servicosList,
      pecas: pecasList,
      valorTotalServicos,
      valorTotalPecas,
      valorTotalGeral,
      observacoes: `Cotação gerada via Carlos IA por comando de voz/chat.`,
      missingFields,
      isComplete: missingFields.length === 0
    };

    let replyMsg = `Montei a cotação inteligente para o **${draft.veiculoModelo}** (${draft.placa}):\n\n`;
    replyMsg += `🔧 **Mão de Obra (${servicosList.length}):**\n`;
    servicosList.forEach(s => {
      replyMsg += `• ${s.nome} — R$ ${s.preco.toFixed(2)}\n`;
    });

    if (pecasList.length > 0) {
      replyMsg += `\n📦 **Peças do Kit (1ª Linha / OEM):**\n`;
      pecasList.forEach(p => {
        replyMsg += `• ${p.nome} (${p.quantidade}x) — R$ ${(p.quantidade * p.precoVenda).toFixed(2)} ${p.temEstoque ? '*(Em Estoque)*' : '*(Comprar)*'}\n`;
      });
    }

    replyMsg += `\n💰 **Totais Estimados:**\n`;
    replyMsg += `• Mão de Obra: R$ ${valorTotalServicos.toFixed(2)}\n`;
    replyMsg += `• Peças: R$ ${valorTotalPecas.toFixed(2)}\n`;
    replyMsg += `• **VALOR TOTAL: R$ ${valorTotalGeral.toFixed(2)}**\n\n`;
    replyMsg += `Deseja abrir a cotação na oficina? Clique em **CONFIRMAR COTAÇÃO** ou diga *"Pode confirmar"*!`;

    return {
      action: 'draft',
      intent: 'cotacao',
      reply: replyMsg,
      draft
    };
  }

  // CENÁRIO 3: DETECÇÃO DE ABERTURA DE ORDEM DE SERVIÇO / CHECK-IN
  const isOSIntent = 
    lower.includes('abrir os') ||
    lower.includes('abrir o.s') ||
    lower.includes('abre uma os') ||
    lower.includes('abre uma o.s') ||
    lower.includes('nova os') ||
    lower.includes('checkin') ||
    lower.includes('check-in') ||
    lower.includes('ordem de servico') ||
    lower.includes('ordem de serviço');

  if (isOSIntent) {
    const plate = extractVehiclePlate(userQuery);
    const phone = extractPhoneNumber(userQuery);

    let clienteNome = '';
    const cliMatch = userQuery.match(/(?:do|da|para\s*o|para\s*a|cliente)\s+([A-Za-zÁ-ú]{3,20})/i);
    if (cliMatch && cliMatch[1]) clienteNome = cliMatch[1].charAt(0).toUpperCase() + cliMatch[1].slice(1);

    let veiculoModelo = '';
    const carMatch = userQuery.match(/\b(corsa|gol|civic|corolla|onix|hb20|palio|uno|hilux|compass|renegade|fit|city|fiesta|ka|focus|saveiro|strada|sandero|logan|duster|kwid|tracker|cruze|creta|tucson|fox|polo|virtus|jetta)\b/i);
    if (carMatch && carMatch[1]) veiculoModelo = carMatch[1].charAt(0).toUpperCase() + carMatch[1].slice(1);

    const matchingClient = clientes.find(c => clienteNome && c.nome.toLowerCase().includes(clienteNome.toLowerCase()));
    let matchingPlate = plate;
    let matchingPhone = phone;

    if (matchingClient) {
      if (!matchingPhone && matchingClient.telefone) matchingPhone = matchingClient.telefone;
      const clientCars = carros.filter(car => car.clienteId === matchingClient!.id);
      if (clientCars.length > 0) {
        const foundCar = clientCars.find(c => veiculoModelo && c.modelo.toLowerCase().includes(veiculoModelo.toLowerCase())) || clientCars[0];
        if (foundCar) {
          if (!matchingPlate) matchingPlate = foundCar.placa;
          if (!veiculoModelo) veiculoModelo = foundCar.modelo;
        }
      }
    }

    const missingFields: string[] = [];
    if (!matchingPlate) missingFields.push('placa');
    if (!veiculoModelo) missingFields.push('veiculoModelo');

    const draft: OrdemServicoDraft = {
      tipo: 'ordem_servico',
      clienteNome: clienteNome || (matchingClient ? matchingClient.nome : 'Cliente Balcão'),
      clienteTelefone: matchingPhone || undefined,
      veiculoModelo: veiculoModelo || 'Veículo',
      placa: matchingPlate || '',
      defeitoRelatado: 'Revisão e Diagnóstico Geral',
      missingFields,
      isComplete: missingFields.length === 0
    };

    if (draft.isComplete) {
      return {
        action: 'draft',
        intent: 'ordem_servico',
        reply: `Identifiquei os dados para a abertura da nova Ordem de Serviço no pátio:\n\n` +
          `👤 **Cliente:** ${draft.clienteNome}\n` +
          `🚗 **Veículo:** ${draft.veiculoModelo} — Placa: **${draft.placa}**\n` +
          `🔧 **Relato / Serviço:** ${draft.defeitoRelatado}\n\n` +
          `Clique em **CONFIRMAR ABERTURA DE O.S** para gerar o número da O.S e encaminhar ao pátio!`,
        draft
      };
    } else {
      return {
        action: 'ask_slot',
        intent: 'ordem_servico',
        reply: `Ótimo! Para eu abrir a Ordem de Serviço do **${clienteNome || 'cliente'}**, me informe:\n\n` +
          (!matchingPlate ? `• Qual a **placa do veículo**?\n` : '') +
          (!veiculoModelo ? `• Qual o **modelo do carro**?\n` : '') +
          `• Qual o **KM atual** e o **defeito relatado** pelo cliente?`,
        draft,
        missingFields
      };
    }
  }

  // CENÁRIO 4: DETECÇÃO DE CADASTRO DE PEÇA NO ESTOQUE
  const isProdutoIntent = 
    lower.includes('cadastra peça') ||
    lower.includes('cadastrar peca') ||
    lower.includes('cadastra produto') ||
    lower.includes('chegou peça') ||
    lower.includes('chegou peca') ||
    lower.includes('novo produto no estoque') ||
    lower.includes('dar entrada no estoque');

  if (isProdutoIntent) {
    const qtdMatch = userQuery.match(/(\d+)\s*(?:unidades|unidade|peças|pecas|itens|litros|un)/i);
    const precoMatch = userQuery.match(/(?:custo|paguei|valor|por)\s*(?:de\s*)?(?:r\$\s*)?(\d+(?:[.,]\d{1,2})?)/i);
    const codMatch = userQuery.match(/(?:código|codigo|ref|referencia)\s*([A-Za-z0-9\-_]{3,15})/i);

    const quantidade = qtdMatch ? parseInt(qtdMatch[1], 10) : 1;
    const precoCusto = precoMatch ? parseFloat(precoMatch[1].replace(',', '.')) : 0;
    const codigo = codMatch ? codMatch[1] : undefined;

    let nomeProduto = userQuery
      .replace(/(?:cadastra|cadastrar|peça|produto|chegou|no estoque|que chegou)/gi, '')
      .replace(qtdMatch?.[0] || '', '')
      .replace(precoMatch?.[0] || '', '')
      .replace(codMatch?.[0] || '', '')
      .trim();

    if (!nomeProduto) nomeProduto = 'Peça / Componente Mecânico';

    const missingFields: string[] = [];
    if (precoCusto <= 0) missingFields.push('precoCusto');

    const draft: CadastroProdutoDraft = {
      tipo: 'cadastro_produto',
      nome: nomeProduto,
      codigo,
      quantidade,
      precoCusto,
      precoVenda: precoCusto > 0 ? precoCusto * 1.5 : undefined,
      missingFields,
      isComplete: missingFields.length === 0
    };

    if (draft.isComplete) {
      return {
        action: 'draft',
        intent: 'cadastro_produto',
        reply: `Preparei a entrada do item no Estoque:\n\n` +
          `📦 **Item:** ${draft.nome}\n` +
          `🔢 **Quantidade:** ${draft.quantidade} un\n` +
          `💰 **Preço de Custo:** R$ ${draft.precoCusto.toFixed(2)}\n` +
          `🏷️ **Preço de Venda Sugerido (50% margem):** R$ ${(draft.precoVenda || 0).toFixed(2)}\n\n` +
          `Clique em **CONFIRMAR ENTRADA NO ESTOQUE** ou me diga *"Pode confirmar"*!`,
        draft
      };
    } else {
      return {
        action: 'ask_slot',
        intent: 'cadastro_produto',
        reply: `Perfeito! Vou cadastrar o item **${draft.nome}** (${draft.quantidade} un). Para eu finalizar o cadastro no Estoque:\n\n` +
          `• Qual o **valor de custo unitário (R$)** que você pagou na peça?` +
          (!codigo ? `\n• Se tiver, qual o **código de fábrica / referência**?` : ''),
        draft,
        missingFields
      };
    }
  }

  // CENÁRIO 5: LANÇAMENTOS FINANCEIROS (DESPESAS / RECEITAS / VENDAS / RETIRADAS)
  const isDirectLaunchIntent = 
    lower.startsWith('paguei') ||
    lower.startsWith('recebi') ||
    lower.startsWith('gastei') ||
    lower.startsWith('comprei') ||
    lower.startsWith('retirei') ||
    lower.startsWith('retirada') ||
    lower.startsWith('sangria') ||
    lower.startsWith('transferi') ||
    lower.startsWith('pro-labore') ||
    lower.startsWith('pró-labore') ||
    lower.startsWith('lançar') ||
    lower.startsWith('lancar') ||
    lower.includes('retirei ') ||
    lower.includes('retirada ') ||
    lower.includes('pró-labore') ||
    lower.includes('pro-labore') ||
    lower.includes('despesa de') ||
    lower.includes('conta de luz') ||
    lower.includes('conta de agua') ||
    lower.includes('conta de água') ||
    lower.includes('reais de ') ||
    lower.includes('reais para') ||
    lower.includes('reais no ') ||
    ((lower.startsWith('dia ') || lower.startsWith('dia /') || lower.startsWith('dia:')) && (lower.includes('reais') || lower.includes('r$') || lower.includes('paguei') || lower.includes('retirei') || lower.includes('recebi')));

  if (isDirectLaunchIntent) {
    const draft = parseFinancialTextLocally(
      userQuery,
      planoContas,
      contasBancarias,
      ordensServico,
      clientes,
      carros,
      undefined,
      usuarios
    );

    return {
      action: 'draft',
      intent: draft.financialType === 'entrada' ? 'financeiro_receita' : 'financeiro_despesa',
      reply: `Identifiquei um lançamento de **${draft.financialType === 'entrada' ? 'RECEBIMENTO' : 'PAGAMENTO'}** no valor de **R$ ${draft.amount.toFixed(2)}** (${draft.description}).\n\n` +
        `Confira os detalhes abaixo e clique em **CONFIRMAR LANÇAMENTO** ou me diga *"Pode confirmar"* para registrar no Caixa!`,
      draft
    };
  }

  // CENÁRIO 6: TENTA IA GENERATIVA (GEMINI / OPENROUTER) SE CONFIGURADA
  try {
    const googleKey = config.googleKey?.trim();
    const openRouterKey = config.openRouterKey?.trim();

    if ((config.activeProvider === 'openrouter' && openRouterKey) || (config.activeProvider === 'google' && googleKey)) {
      const prompt = `
Você é o **Carlos**, o Assistente Operacional e Executivo da oficina "${companyName}".
Sua missão é conversar com o usuário, tirar dúvidas de gestão, ou executar ações no sistema com preenchimento interativo de lacunas (Slot-Filling).

DADOS DO SISTEMA HOJE (${todayStr}):
- Saldo em Contas: R$ ${currentBalance.toFixed(2)}
- OSs Totais: ${totalOS} (${osEmAndamento} em andamento, ${osFinalizadas} finalizadas)
- Faturamento Total em OS: R$ ${totalFaturamentoOS.toFixed(2)}
- Estoque Ativo: R$ ${valorTotalEstoqueAtivo.toFixed(2)} (${produtosAbaixoMinimo} produtos abaixo do mínimo)
- Clientes Cadastrados: ${clientes.length} (Exemplos: ${clientes.slice(0, 5).map(c => `${c.nome} [${c.telefone || 'sem tel'}]`).join(', ')})
- Carros Cadastrados: ${carros.slice(0, 5).map(c => `${c.modelo} ${c.placa}`).join(', ')}

MENSAGEM DO USUÁRIO: "${userQuery}"

Responda ESTRITAMENTE em formato JSON:
{
  "action": "answer" | "ask_slot" | "draft",
  "intent": "agendamento" | "ordem_servico" | "financeiro_despesa" | "financeiro_receita" | "cadastro_produto" | "consulta",
  "reply": "Texto conversacional amigável do Carlos explicando o que foi feito ou perguntando o que falta...",
  "missingFields": ["placa", "telefone"],
  "isComplete": true | false
}
      `;

      let raw = "";
      if (config.activeProvider === 'openrouter' && openRouterKey) {
        raw = await callOpenRouterRaw(prompt, config.modelId || 'openai/gpt-4o-mini', openRouterKey);
      } else if (googleKey) {
        raw = await callGoogleGeminiRaw(prompt, config.modelId || 'gemini-2.5-flash', googleKey);
      }

      const parsed = extractJson(raw);
      return parsed as unknown as CarlosResponse;
    }
  } catch (e) {
    console.warn("[Carlos AI] Falha na chamada da API externa. Respondendo com motor analítico nativo:", e);
  }

  // CENÁRIO 7: CONSULTAS E RADAR GERENCIAL LOCAL EM TEMPO REAL
  let reply = "";

  // 7.1 Consultas de Saldo e Contas Bancárias
  if (lower.includes('saldo') || lower.includes('quanto temos') || lower.includes('contas bancarias') || lower.includes('contas bancárias') || lower.includes('no banco')) {
    const contasDetalhadas = (contasBancarias || []).map(c => {
      const icon = c.type === 'credit_card' ? '💳' : (c.type === 'cash' ? '💵' : '🏦');
      const saldo = Number(c.saldo || 0);
      const saldoFormatado = saldo.toLocaleString('pt-BR', { minimumFractionDigits: 2 });
      return `${icon} **${c.nome || 'Conta'}**: R$ ${saldoFormatado}`;
    }).join('\n');

    reply = `🏦 **Posição Consolidada de Caixa & Contas Bancárias:**\n\n` +
      `${contasDetalhadas || 'Nenhuma conta bancária cadastrada.'}\n\n` +
      `━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n` +
      `💰 **Saldo Líquido Disponível:** **R$ ${currentBalance.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}**\n` +
      `📉 **Contas a Pagar Pendentes:** R$ ${contasAPagarPendente.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}\n` +
      `📈 **Resultado Líquido do Período:** R$ ${resultadoFinanceiroLiquido.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}`;
  }
  // 7.2 Faturamento Hoje / Esta Semana
  else if (lower.includes('faturamos hoje') || lower.includes('faturamento hoje') || lower.includes('faturamento de hoje') || (lower.includes('hoje') && lower.includes('fatur'))) {
    const todayYMD = new Date().toISOString().split('T')[0];
    const vendasHoje = (vendas || []).filter(v => v.dataVenda === todayYMD);
    const faturamentoHoje = vendasHoje.reduce((acc, v) => acc + (v.valorTotal || 0), 0);
    const osConcluidasHoje = (ordensServico || []).filter(os => os.dataConclusao === todayYMD || (os.statusId === 'wf_finalizado' && os.dataAbertura?.startsWith(todayYMD)));

    reply = `💰 **Faturamento Realizado Hoje (${new Date().toLocaleDateString('pt-BR')}):**\n\n` +
      `- **Total Faturado Hoje:** **R$ ${faturamentoHoje.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}**\n` +
      `- **Vendas / Entradas Hoje:** ${vendasHoje.length} lançamentos\n` +
      `- **O.S Concluídas Hoje:** ${osConcluidasHoje.length} veículos entregues\n\n` +
      `📊 **Acumulado Geral:** R$ ${totalFaturamentoOS.toLocaleString('pt-BR', { minimumFractionDigits: 2 })} (Ticket Médio: R$ ${ticketMedioOS})`;
  }
  // 7.3 Radar Gerencial Geral
  else if (lower.includes('radar') || lower.includes('como está') || lower.includes('resumo') || lower.includes('geral')) {
    reply = `📊 **Radar Gerencial Carlos IA — ${companyName}**\n\n` +
      `🟢 **OPORTUNIDADES & FATURAMENTO:**\n` +
      `- Taxa de aprovação de orçamentos em **${taxaAprovacao}%** (${osAprovadas} de ${totalOS} OSs aprovadas).\n` +
      `- Faturamento acumulado de **R$ ${totalFaturamentoOS.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}** com ticket médio de **R$ ${ticketMedioOS}**.\n\n` +
      `🟡 **PONTOS DE ATENÇÃO NO PÁTIO:**\n` +
      `- Há **${osEmAndamento} Ordens de Serviço** ativas no pátio que requerem acompanhamento.\n` +
      `- **${produtosAbaixoMinimo} itens do estoque** estão no limite ou abaixo do estoque de segurança.\n\n` +
      `🔴 **FINANCEIRO & CAIXA:**\n` +
      `- Saldo consolidado disponível: **R$ ${currentBalance.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}**.\n` +
      `- Contas a pagar pendentes: **R$ ${contasAPagarPendente.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}**.\n` +
      `- Resultado operacional líquido: **R$ ${resultadoFinanceiroLiquido.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}**.\n\n` +
      `💡 *Dica do Carlos*: Fale comigo para agendar clientes, abrir ordens de serviço ou lançar contas diretamente por voz ou texto!`;
  }
  // 7.4 Faturamento Geral e Vendas
  else if (lower.includes('faturamento') || lower.includes('vendas') || lower.includes('quanto faturou')) {
    reply = `💰 **Análise de Faturamento & Vendas:**\n\n` +
      `- **Faturamento Total OS:** R$ ${totalFaturamentoOS.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}\n` +
      `- **Mão de Obra / Serviços:** R$ ${faturamentoServicos.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}\n` +
      `- **Peças Aplicadas:** R$ ${faturamentoPecas.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}\n` +
      `- **Ticket Médio por Veículo:** R$ ${ticketMedioOS}\n\n` +
      `A proporção de faturamento está em **${totalFaturamentoOS > 0 ? ((faturamentoServicos / totalFaturamentoOS) * 100).toFixed(0) : 0}% Serviços** e **${totalFaturamentoOS > 0 ? ((faturamentoPecas / totalFaturamentoOS) * 100).toFixed(0) : 0}% Peças**.`;
  }
  // 7.5 Status do Pátio e Ordens de Serviço
  else if (lower.includes('patio') || lower.includes('pátio') || lower.includes('quantas os') || lower.includes('ordens') || lower.includes('em andamento') || lower.includes('carros')) {
    const osDiagnostico = (ordensServico || []).filter(o => o.statusId === 'wf_diagnostico' || o.statusId === 'st1').length;
    const osExecucao = (ordensServico || []).filter(o => o.statusId === 'wf_execucao' || o.statusId === 'st3').length;
    const osAguardandoPecas = (ordensServico || []).filter(o => o.statusId === 'wf_aguardando_peca' || o.statusId === 'st2').length;
    const osProntas = (ordensServico || []).filter(o => o.statusId === 'wf_pronto' || o.statusId === 'st5').length;

    reply = `🚗 **Status Operacional do Pátio (${osEmAndamento} veículos ativos):**\n\n` +
      `🔍 **Em Diagnóstico / Check-in:** ${osDiagnostico} veículos\n` +
      `🔧 **Em Execução / Mecânica:** ${osExecucao} veículos\n` +
      `📦 **Aguardando Peças / Aprovação:** ${osAguardandoPecas} veículos\n` +
      `✅ **Prontos para Retirada / Lavagem:** ${osProntas} veículos\n` +
      `🏁 **Total de OSs Concluídas:** ${osFinalizadas} veículos\n\n` +
      `💡 *Dica*: Me diga *"Abre uma O.S pro Onix do João"* para cadastrar um novo veículo no pátio!`;
  }
  // 7.6 Estoque Crítico e Diagnóstico de Peças
  else if (lower.includes('estoque') || lower.includes('pecas') || lower.includes('peças') || lower.includes('falta') || lower.includes('comprar')) {
    const itensCriticos = (produtos || [])
      .filter(p => (p.estoque || 0) <= (p.estoqueMinimo || 0))
      .slice(0, 8);

    const listaCriticos = itensCriticos.map(p => 
      `• **${p.nome}**: ${p.estoque || 0} un (Mín: ${p.estoqueMinimo || 0}) — Custo: R$ ${(p.precoCusto || 0).toFixed(2)}`
    ).join('\n');

    reply = `📦 **Diagnóstico de Estoque & Peças:**\n\n` +
      `- **Ativo Circulante em Peças:** R$ ${valorTotalEstoqueAtivo.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}\n` +
      `- **Total de Itens Cadastrados:** ${produtos.length} produtos\n` +
      `- **Itens com Risco de Ruptura (Abaixo do Mínimo):** ${produtosAbaixoMinimo} itens\n\n` +
      (itensCriticos.length > 0 
        ? `⚠️ **Itens Críticos que precisam de reposição:**\n${listaCriticos}\n\n` 
        : `✅ Todos os itens do estoque estão com quantidade acima do nível de segurança!\n\n`) +
      `💡 *Dica*: Me diga *"Chegaram 10 pastilhas de freio a R$ 65 cada"* para dar entrada imediata no estoque!`;
  }
  // 7.7 Top Clientes
  else if (lower.includes('cliente') || lower.includes('ranking') || lower.includes('maiores clientes')) {
    const topClientes = (clientes || []).slice(0, 5).map((c, i) => {
      const carrosDoCli = (carros || []).filter(car => car.clienteId === c.id);
      const placas = carrosDoCli.map(car => car.placa).filter(Boolean).join(', ');
      return `${i + 1}. **${c.nome}** (${c.telefone || 'Sem tel'}) ${placas ? `— Carros: ${placas}` : ''}`;
    }).join('\n');

    reply = `👥 **Carteira de Clientes (${clientes.length} cadastrados):**\n\n` +
      `${topClientes || 'Nenhum cliente cadastrado ainda.'}\n\n` +
      `💡 Me diga *"Carlos, agenda o Corolla do ${clientes[0]?.nome || 'João'} para amanhã às 9h"* para agendar em 1 clique!`;
  }
  // 7.8 Menu Geral de Ajuda e Comandos Rápidos
  else {
    reply = `Olá! Sou o **Carlos IA**, seu assistente operacional e executivo do **CarControl**.\n\n` +
      `Estou conectado à sua oficina em tempo real (${totalOS} OSs, ${clientes.length} clientes, R$ ${currentBalance.toLocaleString('pt-BR', { minimumFractionDigits: 2 })} em caixa consolidado).\n\n` +
      `Você pode conversar comigo para:\n` +
      `📅 **Agendar Veículos:** *"Agenda o Corsa do João para amanhã às 8h"*\n` +
      `🚗 **Abrir Check-in / O.S:** *"Abre uma O.S pro Onix do Pedro"*\n` +
      `💸 **Lançar Despesas / Receitas:** *"Paguei 150 de óleo no AutoPeças hoje"*\n` +
      `📦 **Cadastrar Peças:** *"Chegaram 10 pastilhas de freio a R$ 65 cada"*\n` +
      `📊 **Consultar Métricas:** *"Quanto faturamos hoje?"* ou *"Qual o saldo bancário?"*`;
  }

  return {
    action: 'answer',
    intent: 'consulta',
    reply
  };
}

/**
 * Analisa a imagem de um comprovante usando a API do Gemini Multimodal
 */
export async function analyzeReceiptImage(
  base64Data: string,
  mimeType: string,
  config: AIConfig
): Promise<FinancialDraftExt> {
  const envObj = (typeof process !== 'undefined' && process.env) ? (process.env as Record<string, string | undefined>) : {};
  const googleKey = config.googleKey?.trim() || import.meta.env.VITE_GEMINI_API_KEY || envObj.GEMINI_API_KEY || envObj.VITE_GEMINI_API_KEY || "";
  
  if (!googleKey) {
    throw new Error("Chave do Google Gemini não configurada.");
  }

  const prompt = `Analise a imagem deste comprovante de PIX, boleto, recibo ou cupom fiscal de oficina mecânica. 
Extraia os dados financeiros com máxima precisão no seguinte formato JSON estrito:
{
  "type": "saida" ou "entrada" ou "transferencia",
  "amount": número (valor total do comprovante),
  "description": "descrição resumida e profissional da despesa ou receita",
  "contact": "nome do favorecido / recebedor / pagador do comprovante",
  "paymentMethod": "Pix" ou "Boleto" ou "Cartão de Crédito" ou "Dinheiro" ou "Débito",
  "date": "AAAA-MM-DD" (data do pagamento/documento),
  "status": "confirmado"
}
Retorne APENAS o JSON válido puro, sem tags markdown (\`\`\`json ou similar), sem textos adicionais.`;

  const candidateModels = ['gemini-3.8-flash', 'gemini-3.7-flash', 'gemini-2.5-flash', 'gemini-1.5-flash'];
  let lastError: Error | null = null;
  let textResponse = '';

  for (const model of candidateModels) {
    try {
      const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${googleKey}`;
      const response = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{
            parts: [
              {
                inlineData: {
                  mimeType: mimeType,
                  data: base64Data
                }
              },
              {
                text: prompt
              }
            ]
          }],
          generationConfig: { 
            temperature: 0.1,
            responseMimeType: "application/json"
          }
        })
      });

      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error?.message || `Erro HTTP ${response.status} no Gemini (${model})`);
      }

      const res = data.candidates?.[0]?.content?.parts?.[0]?.text;
      if (res) {
        textResponse = res;
        break;
      }
    } catch (err: unknown) {
      lastError = err instanceof Error ? err : new Error(String(err));
    }
  }

  if (!textResponse) {
    throw lastError || new Error("Não foi possível analisar a imagem do comprovante via Google Gemini.");
  }

  try {
    const parsed = extractJson(textResponse);
    return {
      type: (parsed.type as 'saida' | 'entrada' | 'transferencia') || 'saida',
      amount: Number(parsed.amount) || 0,
      description: String(parsed.description || 'Comprovante Importado'),
      contact: String(parsed.contact || ''),
      person: 'Administrador (Gerente)',
      categoryId: '',
      toAccountId: '',
      paymentMethod: String(parsed.paymentMethod || 'Pix'),
      date: String(parsed.date || new Date().toISOString().split('T')[0]),
      installments: 1,
      status: 'confirmado'
    };
  } catch {
    throw new Error("Não foi possível decodificar os dados do comprovante. Certifique-se de que a imagem esteja nítida.");
  }
}

