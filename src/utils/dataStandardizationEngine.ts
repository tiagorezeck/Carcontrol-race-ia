/**
 * MOTOR GLOBAL DE PADRONIZAÇÃO E VALIDAÇÃO DE DADOS (CARCONTROL / MECANICAFLOW)
 * 
 * Política de Dados:
 * ENTRADA → MÁSCARA AUTOMÁTICA → VALIDAÇÃO MATEMÁTICA/ESTRUTURAL → NORMALIZAÇÃO → ARMAZENAMENTO → EXIBIÇÃO
 */

// ==========================================
// 1. TELEFONE (+55 (XX) XXXXX-XXXX / +55 (XX) XXXX-XXXX)
// ==========================================

export const BRAZIL_VALID_DDDS = new Set([
  '11', '12', '13', '14', '15', '16', '17', '18', '19',
  '21', '22', '24', '27', '28',
  '31', '32', '33', '34', '35', '37', '38',
  '41', '42', '43', '44', '45', '46', '47', '48', '49',
  '51', '53', '54', '55',
  '61', '62', '63', '64', '65', '66', '67', '68', '69',
  '71', '73', '74', '75', '77', '79',
  '81', '82', '83', '84', '85', '86', '87', '88', '89',
  '91', '92', '93', '94', '95', '96', '97', '98', '99'
]);

/**
 * Extrai apenas os dígitos úteis de telefone (DDD + Número, 10 ou 11 dígitos)
 * Trata o prefixo internacional +55 sem causar repetição de dígitos (ex: 55555555).
 */
export function extractPhoneCoreDigits(val: string): string {
  if (!val) return '';
  let str = val.trim();

  // Se vier com prefixo internacional explícito (+55 ou + 55)
  if (str.startsWith('+55') || str.startsWith('+ 55')) {
    str = str.replace(/^\+\s*55\s*/, '');
  } else if (/^55\s*\(/.test(str)) {
    // Caso venha como "55 (XX)..." sem o sinal de '+'
    str = str.replace(/^55\s*/, '');
  }

  let digits = str.replace(/\D/g, '');

  // Se ainda tiver 12 ou 13 dígitos começando com 55 (ex: importação crua '5524999890127' ou '552433230000')
  if (digits.startsWith('55') && (digits.length === 12 || digits.length === 13)) {
    digits = digits.slice(2);
  }

  return digits.slice(0, 11);
}

/**
 * Aplica máscara de telefone brasileiro em tempo real:
 * +55 (XX) XXXXX-XXXX para celular (11 dígitos)
 * +55 (XX) XXXX-XXXX para fixo (10 dígitos)
 */
export function maskPhone(val: string): string {
  if (!val) return '';
  const digits = extractPhoneCoreDigits(val);
  
  if (digits.length === 0) return '';
  if (digits.length < 2) {
    return `+55 (${digits}`;
  }
  if (digits.length === 2) {
    return `+55 (${digits}) `;
  }
  if (digits.length <= 6) {
    return `+55 (${digits.slice(0, 2)}) ${digits.slice(2)}`;
  }
  if (digits.length <= 10) {
    // Pode ser fixo ou celular sendo digitado
    if (digits.length === 10) {
      return `+55 (${digits.slice(0, 2)}) ${digits.slice(2, 6)}-${digits.slice(6)}`;
    }
    return `+55 (${digits.slice(0, 2)}) ${digits.slice(2, 6)}-${digits.slice(6)}`;
  }
  // 11 dígitos (Celular padrão brasileiro)
  return `+55 (${digits.slice(0, 2)}) ${digits.slice(2, 7)}-${digits.slice(7, 11)}`;
}

/**
 * Normaliza qualquer telefone para o formato padrão oficial: +55 (XX) XXXXX-XXXX
 */
export function normalizePhone(val?: string | null): string {
  if (!val) return '';
  const digits = extractPhoneCoreDigits(val);
  if (digits.length === 11) {
    return `+55 (${digits.slice(0, 2)}) ${digits.slice(2, 7)}-${digits.slice(7, 11)}`;
  }
  if (digits.length === 10) {
    return `+55 (${digits.slice(0, 2)}) ${digits.slice(2, 6)}-${digits.slice(6, 10)}`;
  }
  // Se não tem tamanho padrão mas tem dígitos, tenta preservar com máscara parcial
  return maskPhone(val);
}

/**
 * Validação rigorosa de telefone brasileiro
 */
export function validatePhone(val: string, required = false): { valid: boolean; error?: string } {
  if (!val || !val.trim()) {
    return required 
      ? { valid: false, error: 'O telefone é obrigatório.' } 
      : { valid: true };
  }

  const digits = extractPhoneCoreDigits(val);

  if (digits.length !== 10 && digits.length !== 11) {
    return { 
      valid: false, 
      error: 'Telefone incompleto. Deve conter DDD e 8 dígitos (fixo) ou 9 dígitos (celular).' 
    };
  }

  const ddd = digits.slice(0, 2);
  if (!BRAZIL_VALID_DDDS.has(ddd)) {
    return { valid: false, error: `O DDD (${ddd}) informado não é válido no Brasil.` };
  }

  // Rejeita sequências repetidas como 999999999 ou 000000000 no número
  const numPart = digits.slice(2);
  if (/^(\d)\1+$/.test(numPart)) {
    return { valid: false, error: 'Número de telefone inválido (todos os dígitos são iguais).' };
  }

  // Celular deve começar com 9
  if (digits.length === 11 && numPart[0] !== '9') {
    return { valid: false, error: 'Celular com 9 dígitos deve iniciar com o dígito 9.' };
  }

  return { valid: true };
}

// ==========================================
// 2. CPF (000.000.000-00) COM VALIDAÇÃO MATEMÁTICA DOS DÍGITOS
// ==========================================

export function maskCPF(val: string): string {
  const digits = val.replace(/\D/g, '').slice(0, 11);
  if (digits.length <= 3) return digits;
  if (digits.length <= 6) return `${digits.slice(0, 3)}.${digits.slice(3)}`;
  if (digits.length <= 9) return `${digits.slice(0, 3)}.${digits.slice(3, 6)}.${digits.slice(6)}`;
  return `${digits.slice(0, 3)}.${digits.slice(3, 6)}.${digits.slice(6, 9)}-${digits.slice(9, 11)}`;
}

export function normalizeCPF(val?: string | null): string {
  if (!val) return '';
  const digits = val.replace(/\D/g, '');
  if (digits.length === 11) {
    return `${digits.slice(0, 3)}.${digits.slice(3, 6)}.${digits.slice(6, 9)}-${digits.slice(9, 11)}`;
  }
  return maskCPF(val);
}

/**
 * Validação matemática oficial do CPF pelos 2 dígitos verificadores (Módulo 11)
 */
export function validateCPF(cpf: string, required = false): { valid: boolean; error?: string } {
  if (!cpf || !cpf.trim()) {
    return required ? { valid: false, error: 'O CPF é obrigatório.' } : { valid: true };
  }

  const clean = cpf.replace(/\D/g, '');

  if (clean.length !== 11) {
    return { valid: false, error: 'CPF deve conter exatamente 11 dígitos numéricos.' };
  }

  // Rejeita números com todos os dígitos iguais (ex: 111.111.111-11)
  if (/^(\d)\1{10}$/.test(clean)) {
    return { valid: false, error: 'CPF inválido (dígitos repetidos).' };
  }

  // 1º Dígito Verificador
  let soma = 0;
  for (let i = 0; i < 9; i++) {
    soma += parseInt(clean.charAt(i), 10) * (10 - i);
  }
  let resto = (soma * 10) % 11;
  if (resto === 10 || resto === 11) resto = 0;
  if (resto !== parseInt(clean.charAt(9), 10)) {
    return { valid: false, error: 'CPF inválido (primeiro dígito verificador não confere).' };
  }

  // 2º Dígito Verificador
  soma = 0;
  for (let i = 0; i < 10; i++) {
    soma += parseInt(clean.charAt(i), 10) * (11 - i);
  }
  resto = (soma * 10) % 11;
  if (resto === 10 || resto === 11) resto = 0;
  if (resto !== parseInt(clean.charAt(10), 10)) {
    return { valid: false, error: 'CPF inválido (segundo dígito verificador não confere).' };
  }

  return { valid: true };
}

// ==========================================
// 3. CNPJ (00.000.000/0000-00) COM VALIDAÇÃO MATEMÁTICA
// ==========================================

export function maskCNPJ(val: string): string {
  const digits = val.replace(/\D/g, '').slice(0, 14);
  if (digits.length <= 2) return digits;
  if (digits.length <= 5) return `${digits.slice(0, 2)}.${digits.slice(2)}`;
  if (digits.length <= 8) return `${digits.slice(0, 2)}.${digits.slice(2, 5)}.${digits.slice(5)}`;
  if (digits.length <= 12) return `${digits.slice(0, 2)}.${digits.slice(2, 5)}.${digits.slice(5, 8)}/${digits.slice(8)}`;
  return `${digits.slice(0, 2)}.${digits.slice(2, 5)}.${digits.slice(5, 8)}/${digits.slice(8, 12)}-${digits.slice(12, 14)}`;
}

export function normalizeCNPJ(val?: string | null): string {
  if (!val) return '';
  const digits = val.replace(/\D/g, '');
  if (digits.length === 14) {
    return `${digits.slice(0, 2)}.${digits.slice(2, 5)}.${digits.slice(5, 8)}/${digits.slice(8, 12)}-${digits.slice(12, 14)}`;
  }
  return maskCNPJ(val);
}

/**
 * Validação matemática oficial do CNPJ pelos 2 dígitos verificadores (Módulo 11 com pesos)
 */
export function validateCNPJ(cnpj: string, required = false): { valid: boolean; error?: string } {
  if (!cnpj || !cnpj.trim()) {
    return required ? { valid: false, error: 'O CNPJ é obrigatório.' } : { valid: true };
  }

  const clean = cnpj.replace(/\D/g, '');

  if (clean.length !== 14) {
    return { valid: false, error: 'CNPJ deve conter exatamente 14 dígitos numéricos.' };
  }

  // Rejeita sequências repetidas (00000000000000, 11111111111111, etc)
  if (/^(\d)\1{13}$/.test(clean)) {
    return { valid: false, error: 'CNPJ inválido (dígitos repetidos).' };
  }

  // 1º Dígito Verificador
  let tamanho = clean.length - 2;
  let numeros = clean.substring(0, tamanho);
  const digitos = clean.substring(tamanho);
  let soma = 0;
  let pos = tamanho - 7;

  for (let i = tamanho; i >= 1; i--) {
    soma += parseInt(numeros.charAt(tamanho - i), 10) * pos--;
    if (pos < 2) pos = 9;
  }
  let resultado = soma % 11 < 2 ? 0 : 11 - (soma % 11);
  if (resultado !== parseInt(digitos.charAt(0), 10)) {
    return { valid: false, error: 'CNPJ inválido (primeiro dígito verificador não confere).' };
  }

  // 2º Dígito Verificador
  tamanho = tamanho + 1;
  numeros = clean.substring(0, tamanho);
  soma = 0;
  pos = tamanho - 7;
  for (let i = tamanho; i >= 1; i--) {
    soma += parseInt(numeros.charAt(tamanho - i), 10) * pos--;
    if (pos < 2) pos = 9;
  }
  resultado = soma % 11 < 2 ? 0 : 11 - (soma % 11);
  if (resultado !== parseInt(digitos.charAt(1), 10)) {
    return { valid: false, error: 'CNPJ inválido (segundo dígito verificador não confere).' };
  }

  return { valid: true };
}

/**
 * Máscara e normalização híbrida (CPF ou CNPJ)
 */
export function maskCpfCnpj(val: string): string {
  const digits = val.replace(/\D/g, '');
  if (digits.length <= 11) {
    return maskCPF(digits);
  }
  return maskCNPJ(digits);
}

export function normalizeCpfCnpj(val?: string | null): string {
  if (!val) return '';
  const digits = val.replace(/\D/g, '');
  if (digits.length === 11) return normalizeCPF(digits);
  if (digits.length === 14) return normalizeCNPJ(digits);
  return maskCpfCnpj(val);
}

export function validateCpfCnpj(val: string, required = false): { valid: boolean; type?: 'cpf' | 'cnpj'; error?: string } {
  if (!val || !val.trim()) {
    return required ? { valid: false, error: 'CPF ou CNPJ é obrigatório.' } : { valid: true };
  }
  const clean = val.replace(/\D/g, '');
  if (clean.length <= 11) {
    const res = validateCPF(clean, required);
    return { ...res, type: 'cpf' };
  }
  const res = validateCNPJ(clean, required);
  return { ...res, type: 'cnpj' };
}

// ==========================================
// 4. CEP (00000-000)
// ==========================================

export function maskCEP(val: string): string {
  const digits = val.replace(/\D/g, '').slice(0, 8);
  if (digits.length <= 5) return digits;
  return `${digits.slice(0, 5)}-${digits.slice(5, 8)}`;
}

export function normalizeCEP(val?: string | null): string {
  if (!val) return '';
  const digits = val.replace(/\D/g, '');
  if (digits.length === 8) {
    return `${digits.slice(0, 5)}-${digits.slice(5, 8)}`;
  }
  return maskCEP(val);
}

export function validateCEP(val: string, required = false): { valid: boolean; error?: string } {
  if (!val || !val.trim()) {
    return required ? { valid: false, error: 'O CEP é obrigatório.' } : { valid: true };
  }
  const clean = val.replace(/\D/g, '');
  if (clean.length !== 8) {
    return { valid: false, error: 'CEP deve conter exatamente 8 dígitos numéricos (00000-000).' };
  }
  return { valid: true };
}

// ==========================================
// 5. DATA (DD/MM/AAAA) COM VALIDAÇÃO DE CALENDÁRIO REAL
// ==========================================

export function maskDateBR(val: string): string {
  const digits = val.replace(/\D/g, '').slice(0, 8);
  if (digits.length <= 2) return digits;
  if (digits.length <= 4) return `${digits.slice(0, 2)}/${digits.slice(2)}`;
  return `${digits.slice(0, 2)}/${digits.slice(2, 4)}/${digits.slice(4, 8)}`;
}

/**
 * Verifica se o ano é bissexto
 */
export function isLeapYear(year: number): boolean {
  return (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
}

/**
 * Validação rigorosa de calendário real para data no formato DD/MM/AAAA
 */
export function validateDateBR(val: string, required = false): { valid: boolean; error?: string } {
  if (!val || !val.trim()) {
    return required ? { valid: false, error: 'A data é obrigatória.' } : { valid: true };
  }

  const parts = val.split('/');
  if (parts.length !== 3) {
    return { valid: false, error: 'Data no formato incorreto. Utilize DD/MM/AAAA.' };
  }

  const day = parseInt(parts[0], 10);
  const month = parseInt(parts[1], 10);
  const year = parseInt(parts[2], 10);

  if (isNaN(day) || isNaN(month) || isNaN(year)) {
    return { valid: false, error: 'Data inválida.' };
  }

  if (year < 1900 || year > 2100) {
    return { valid: false, error: 'Ano fora do intervalo permitido (1900 a 2100).' };
  }

  if (month < 1 || month > 12) {
    return { valid: false, error: 'Mês inválido (deve estar entre 01 e 12).' };
  }

  const daysInMonth = [31, isLeapYear(year) ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
  const maxDay = daysInMonth[month - 1];

  if (day < 1 || day > maxDay) {
    if (month === 2 && day === 29 && !isLeapYear(year)) {
      return { valid: false, error: `O ano ${year} não é bissexto (fevereiro possui 28 dias).` };
    }
    return { valid: false, error: `O mês ${String(month).padStart(2, '0')} possui no máximo ${maxDay} dias.` };
  }

  return { valid: true };
}

/**
 * Converte data ISO (YYYY-MM-DD ou ISO 8601) para exibição brasileira DD/MM/AAAA
 */
export function formatDateISOToBR(isoStr?: string | null): string {
  if (!isoStr) return '';
  try {
    const rawDatePart = isoStr.split('T')[0];
    const parts = rawDatePart.split('-');
    if (parts.length === 3) {
      const [year, month, day] = parts;
      if (year.length === 4) {
        return `${day.padStart(2, '0')}/${month.padStart(2, '0')}/${year}`;
      }
    }
    // Caso já esteja em DD/MM/AAAA
    if (isoStr.includes('/')) return isoStr;
    const d = new Date(isoStr);
    if (!isNaN(d.getTime())) {
      const day = String(d.getDate()).padStart(2, '0');
      const month = String(d.getMonth() + 1).padStart(2, '0');
      const year = d.getFullYear();
      return `${day}/${month}/${year}`;
    }
  } catch {
    // fallback
  }
  return isoStr || '';
}

/**
 * Converte data brasileira DD/MM/AAAA para formato interno de armazenamento ISO (YYYY-MM-DD)
 */
export function parseDateBRToISO(val?: string | null): string {
  if (!val) return '';
  const trimmed = val.trim();
  if (trimmed.includes('-') && trimmed.split('-')[0].length === 4) {
    return trimmed.split('T')[0]; // Já está em ISO YYYY-MM-DD
  }
  const parts = trimmed.split('/');
  if (parts.length === 3) {
    const day = parts[0].padStart(2, '0');
    const month = parts[1].padStart(2, '0');
    const year = parts[2];
    if (year.length === 4) {
      return `${year}-${month}-${day}`;
    }
  }
  return trimmed;
}

// ==========================================
// 6. HORA (HH:MM)
// ==========================================

export function maskTime(val: string): string {
  const digits = val.replace(/\D/g, '').slice(0, 4);
  if (digits.length <= 2) return digits;
  return `${digits.slice(0, 2)}:${digits.slice(2, 4)}`;
}

export function validateTime(val: string, required = false): { valid: boolean; error?: string } {
  if (!val || !val.trim()) {
    return required ? { valid: false, error: 'O horário é obrigatório.' } : { valid: true };
  }
  const parts = val.split(':');
  if (parts.length !== 2) {
    return { valid: false, error: 'Horário no formato incorreto. Utilize HH:MM.' };
  }
  const hours = parseInt(parts[0], 10);
  const minutes = parseInt(parts[1], 10);

  if (isNaN(hours) || isNaN(minutes) || hours < 0 || hours > 23 || minutes < 0 || minutes > 59) {
    return { valid: false, error: 'Horário inválido (horas 00-23 e minutos 00-59).' };
  }

  return { valid: true };
}

// ==========================================
// 7. MOEDA / VALORES MONETÁRIOS (R$ 1.234,56)
// ==========================================

/**
 * Formatação de moeda no padrão brasileiro oficial: R$ 1.234,56
 */
export function formatCurrencyBRL(value: number | string | null | undefined): string {
  const num = typeof value === 'number' ? value : parseFloat(String(value || 0).replace(',', '.'));
  if (isNaN(num)) return 'R$ 0,00';
  return new Intl.NumberFormat('pt-BR', {
    style: 'currency',
    currency: 'BRL',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(num);
}

/**
 * Converte valor digitado com ou sem máscara para número float puro
 */
export function parseCurrencyInput(value: string | number | null | undefined): number {
  if (typeof value === 'number') return isNaN(value) ? 0 : value;
  if (!value) return 0;
  const clean = String(value)
    .replace('R$', '')
    .replace('r$', '')
    .replace(/\s/g, '')
    .replace(/\./g, '')
    .replace(',', '.');
  const parsed = parseFloat(clean);
  return isNaN(parsed) ? 0 : parsed;
}

// ==========================================
// 8. PORCENTAGEM (00,00%)
// ==========================================

export function formatPercentBRL(value: number | string | null | undefined, decimals = 2): string {
  const num = typeof value === 'number' ? value : parseFloat(String(value || 0));
  if (isNaN(num)) return '0,00%';
  return `${num.toLocaleString('pt-BR', { minimumFractionDigits: decimals, maximumFractionDigits: decimals })}%`;
}

export function parsePercentInput(value: string | number | null | undefined): number {
  if (typeof value === 'number') return isNaN(value) ? 0 : value;
  if (!value) return 0;
  const clean = String(value).replace('%', '').replace(/\s/g, '').replace(',', '.');
  const parsed = parseFloat(clean);
  return isNaN(parsed) ? 0 : parsed;
}

// ==========================================
// 9. E-MAIL
// ==========================================

export function normalizeEmail(val?: string | null): string {
  if (!val) return '';
  return val.trim().toLowerCase();
}

export function validateEmail(val: string, required = false): { valid: boolean; error?: string } {
  if (!val || !val.trim()) {
    return required ? { valid: false, error: 'O e-mail é obrigatório.' } : { valid: true };
  }

  const clean = val.trim().toLowerCase();

  // Não permitir espaços
  if (/\s/.test(clean)) {
    return { valid: false, error: 'O e-mail não pode conter espaços.' };
  }

  // Regex RFC 5322 simplificada para web com exigência de domínio e TLD
  const emailRegex = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/;
  if (!emailRegex.test(clean)) {
    return { valid: false, error: 'Endereço de e-mail inválido. Exemplo: contato@oficina.com.br' };
  }

  return { valid: true };
}

// ==========================================
// 10. PLACA DE VEÍCULO (MERCOSUL: AAA0A00 / ANTIGA: AAA-0000)
// ==========================================

export function maskPlate(val: string): string {
  const clean = val.replace(/[^a-zA-Z0-9]/g, '').toUpperCase().slice(0, 7);
  if (clean.length <= 3) return clean;

  // Se o 5º caractere for letra -> Padrão Mercosul (ex: ABC1D23)
  if (clean.length >= 5 && isNaN(Number(clean[4]))) {
    return clean; // Mercosul sem hífen
  }

  // Se o 5º caractere for número -> Padrão Antigo (ex: ABC-1234)
  if (clean.length >= 4 && !isNaN(Number(clean[3]))) {
    return `${clean.slice(0, 3)}-${clean.slice(3, 7)}`;
  }

  return clean;
}

export function normalizePlate(val?: string | null): string {
  if (!val) return '';
  const clean = val.replace(/[^a-zA-Z0-9]/g, '').toUpperCase();
  if (clean.length === 7) {
    // Mercosul: 3 letras + 1 número + 1 letra + 2 números
    if (isNaN(Number(clean[4]))) {
      return clean;
    }
    // Antiga: 3 letras + 4 números
    return `${clean.slice(0, 3)}-${clean.slice(3, 7)}`;
  }
  return clean;
}

export function validatePlate(val: string, required = false): { valid: boolean; format?: 'mercosul' | 'antiga'; error?: string } {
  if (!val || !val.trim()) {
    return required ? { valid: false, error: 'A placa do veículo é obrigatória.' } : { valid: true };
  }

  const clean = val.replace(/[^a-zA-Z0-9]/g, '').toUpperCase();

  if (clean.length !== 7) {
    return { valid: false, error: 'A placa deve conter 7 caracteres alfanuméricos.' };
  }

  const mercosulRegex = /^[A-Z]{3}[0-9][A-Z][0-9]{2}$/;
  if (mercosulRegex.test(clean)) {
    return { valid: true, format: 'mercosul' };
  }

  const antigaRegex = /^[A-Z]{3}[0-9]{4}$/;
  if (antigaRegex.test(clean)) {
    return { valid: true, format: 'antiga' };
  }

  return { 
    valid: false, 
    error: 'Placa inválida. Utilize o padrão Mercosul (ABC1D23) ou o padrão anterior (ABC-1234).' 
  };
}

// ==========================================
// 11. AUDITORIA E SANITIZAÇÃO DE DADOS EXISTENTES
// ==========================================

export interface AuditRecordIssue {
  entity: string;
  id: string;
  field: string;
  originalValue: unknown;
  normalizedValue: unknown;
  action: 'normalized' | 'manual_review_needed';
  reason?: string;
}

export interface AuditReport {
  totalAudited: number;
  totalNormalized: number;
  totalManualReview: number;
  issues: AuditRecordIssue[];
}

/**
 * Executa a auditoria completa e sanitiza os dados existentes do MecanicaflowData
 */
/* eslint-disable @typescript-eslint/no-explicit-any */
export function auditAndSanitizeSystemData(data: Record<string, any>): {
  sanitizedData: Record<string, any>;
  report: AuditReport;
} {
  const issues: AuditRecordIssue[] = [];
  let totalAudited = 0;
  let totalNormalized = 0;
  const totalManualReview = 0;

  const sanitized = { ...data };

  // 1. Dados da Oficina (OficinaConfig)
  if (sanitized.oficinaConfig) {
    totalAudited++;
    const cfg = { ...sanitized.oficinaConfig };

    // Telefone
    if (cfg.telefone) {
      const normTel = normalizePhone(cfg.telefone);
      if (normTel && normTel !== cfg.telefone) {
        issues.push({
          entity: 'oficinaConfig',
          id: 'empresa',
          field: 'telefone',
          originalValue: cfg.telefone,
          normalizedValue: normTel,
          action: 'normalized'
        });
        cfg.telefone = normTel;
        totalNormalized++;
      }
    }

    // Celular
    if (cfg.celular) {
      const normCel = normalizePhone(cfg.celular);
      if (normCel && normCel !== cfg.celular) {
        issues.push({
          entity: 'oficinaConfig',
          id: 'empresa',
          field: 'celular',
          originalValue: cfg.celular,
          normalizedValue: normCel,
          action: 'normalized'
        });
        cfg.celular = normCel;
        totalNormalized++;
      }
    }

    // CNPJ
    if (cfg.cnpj) {
      const normCnpj = normalizeCNPJ(cfg.cnpj);
      if (normCnpj && normCnpj !== cfg.cnpj) {
        issues.push({
          entity: 'oficinaConfig',
          id: 'empresa',
          field: 'cnpj',
          originalValue: cfg.cnpj,
          normalizedValue: normCnpj,
          action: 'normalized'
        });
        cfg.cnpj = normCnpj;
        totalNormalized++;
      }
    }

    // CEP
    if (cfg.cep) {
      const normCep = normalizeCEP(cfg.cep);
      if (normCep && normCep !== cfg.cep) {
        issues.push({
          entity: 'oficinaConfig',
          id: 'empresa',
          field: 'cep',
          originalValue: cfg.cep,
          normalizedValue: normCep,
          action: 'normalized'
        });
        cfg.cep = normCep;
        totalNormalized++;
      }
    }

    // Email
    if (cfg.email) {
      const normMail = normalizeEmail(cfg.email);
      if (normMail !== cfg.email) {
        cfg.email = normMail;
      }
    }

    sanitized.oficinaConfig = cfg;
  }

  // 2. Clientes
  if (Array.isArray(sanitized.clientes)) {
    sanitized.clientes = sanitized.clientes.map((cli: any) => {
      totalAudited++;
      const updated = { ...cli };

      // Telefone
      if (updated.telefone) {
        const norm = normalizePhone(updated.telefone);
        if (norm && norm !== updated.telefone) {
          issues.push({
            entity: 'cliente',
            id: updated.id,
            field: 'telefone',
            originalValue: updated.telefone,
            normalizedValue: norm,
            action: 'normalized'
          });
          updated.telefone = norm;
          totalNormalized++;
        }
      }

      // CPF / CNPJ
      if (updated.cpfCnpj) {
        const norm = normalizeCpfCnpj(updated.cpfCnpj);
        if (norm && norm !== updated.cpfCnpj) {
          issues.push({
            entity: 'cliente',
            id: updated.id,
            field: 'cpfCnpj',
            originalValue: updated.cpfCnpj,
            normalizedValue: norm,
            action: 'normalized'
          });
          updated.cpfCnpj = norm;
          totalNormalized++;
        }
      }

      // CEP
      if (updated.cep) {
        const norm = normalizeCEP(updated.cep);
        if (norm && norm !== updated.cep) {
          issues.push({
            entity: 'cliente',
            id: updated.id,
            field: 'cep',
            originalValue: updated.cep,
            normalizedValue: norm,
            action: 'normalized'
          });
          updated.cep = norm;
          totalNormalized++;
        }
      }

      // Email
      if (updated.email) {
        updated.email = normalizeEmail(updated.email);
      }

      return updated;
    });
  }

  // 3. Fornecedores
  if (Array.isArray(sanitized.fornecedores)) {
    sanitized.fornecedores = sanitized.fornecedores.map((forn: any) => {
      totalAudited++;
      const updated = { ...forn };

      // Telefone
      if (updated.telefone) {
        const norm = normalizePhone(updated.telefone);
        if (norm && norm !== updated.telefone) {
          issues.push({
            entity: 'fornecedor',
            id: updated.id,
            field: 'telefone',
            originalValue: updated.telefone,
            normalizedValue: norm,
            action: 'normalized'
          });
          updated.telefone = norm;
          totalNormalized++;
        }
      }

      // CNPJ
      if (updated.cnpj) {
        const norm = normalizeCNPJ(updated.cnpj);
        if (norm && norm !== updated.cnpj) {
          issues.push({
            entity: 'fornecedor',
            id: updated.id,
            field: 'cnpj',
            originalValue: updated.cnpj,
            normalizedValue: norm,
            action: 'normalized'
          });
          updated.cnpj = norm;
          totalNormalized++;
        }
      }

      // Contatos internos do fornecedor
      if (Array.isArray(updated.contatos)) {
        updated.contatos = updated.contatos.map((c: any) => {
          if (c.telefone) {
            const norm = normalizePhone(c.telefone);
            return { ...c, telefone: norm };
          }
          return c;
        });
      }

      return updated;
    });
  }

  // 4. Carros (Placas)
  if (Array.isArray(sanitized.carros)) {
    sanitized.carros = sanitized.carros.map((car: any) => {
      totalAudited++;
      const updated = { ...car };
      if (updated.placa) {
        const norm = normalizePlate(updated.placa);
        if (norm && norm !== updated.placa) {
          issues.push({
            entity: 'carro',
            id: updated.id,
            field: 'placa',
            originalValue: updated.placa,
            normalizedValue: norm,
            action: 'normalized'
          });
          updated.placa = norm;
          totalNormalized++;
        }
      }
      return updated;
    });
  }

  // 5. Leads (CRM)
  if (Array.isArray(sanitized.leads)) {
    sanitized.leads = sanitized.leads.map((lead: any) => {
      totalAudited++;
      const updated = { ...lead };
      if (updated.telefone) {
        const norm = normalizePhone(updated.telefone);
        if (norm && norm !== updated.telefone) {
          issues.push({
            entity: 'lead',
            id: updated.id,
            field: 'telefone',
            originalValue: updated.telefone,
            normalizedValue: norm,
            action: 'normalized'
          });
          updated.telefone = norm;
          totalNormalized++;
        }
      }
      if (updated.email) {
        updated.email = normalizeEmail(updated.email);
      }
      return updated;
    });
  }

  // 6. Favorecidos
  if (Array.isArray(sanitized.favorecidos)) {
    sanitized.favorecidos = sanitized.favorecidos.map((fav: any) => {
      totalAudited++;
      const updated = { ...fav };
      if (updated.telefone) {
        const norm = normalizePhone(updated.telefone);
        if (norm && norm !== updated.telefone) {
          updated.telefone = norm;
          totalNormalized++;
        }
      }
      if (updated.documento) {
        const norm = normalizeCpfCnpj(updated.documento);
        if (norm && norm !== updated.documento) {
          updated.documento = norm;
          totalNormalized++;
        }
      }
      return updated;
    });
  }

  // 7. Usuários
  if (Array.isArray(sanitized.usuarios)) {
    sanitized.usuarios = sanitized.usuarios.map((u: any) => {
      totalAudited++;
      const updated = { ...u };
      if (updated.telefone) {
        const norm = normalizePhone(updated.telefone);
        if (norm && norm !== updated.telefone) {
          updated.telefone = norm;
          totalNormalized++;
        }
      }
      if (updated.email) {
        updated.email = normalizeEmail(updated.email);
      }
      return updated;
    });
  }

  // 8. Destinatários (Sincronizado com Favorecidos)
  if (Array.isArray(sanitized.destinatarios)) {
    sanitized.destinatarios = sanitized.destinatarios.map((dest: any) => {
      totalAudited++;
      const updated = { ...dest };
      if (updated.telefone) {
        const norm = normalizePhone(updated.telefone);
        if (norm && norm !== updated.telefone) {
          updated.telefone = norm;
          totalNormalized++;
        }
      }
      if (updated.documento) {
        const norm = normalizeCpfCnpj(updated.documento);
        if (norm && norm !== updated.documento) {
          updated.documento = norm;
          totalNormalized++;
        }
      }
      return updated;
    });
  }

  // 9. Cotações Avulsas
  if (Array.isArray(sanitized.cotacoesAvulsas)) {
    sanitized.cotacoesAvulsas = sanitized.cotacoesAvulsas.map((ca: any) => {
      totalAudited++;
      const updated = { ...ca };
      if (updated.clienteTelefone) {
        const norm = normalizePhone(updated.clienteTelefone);
        if (norm && norm !== updated.clienteTelefone) {
          updated.clienteTelefone = norm;
          totalNormalized++;
        }
      }
      if (updated.clienteEmail) {
        updated.clienteEmail = normalizeEmail(updated.clienteEmail);
      }
      if (updated.veiculoPlaca) {
        const norm = normalizePlate(updated.veiculoPlaca);
        if (norm && norm !== updated.veiculoPlaca) {
          updated.veiculoPlaca = norm;
          totalNormalized++;
        }
      }
      return updated;
    });
  }

  // 10. Ordens de Serviço (Placas)
  if (Array.isArray(sanitized.ordensServico)) {
    sanitized.ordensServico = sanitized.ordensServico.map((os: any) => {
      totalAudited++;
      const updated = { ...os };
      if (updated.placa) {
        const norm = normalizePlate(updated.placa);
        if (norm && norm !== updated.placa) {
          updated.placa = norm;
          totalNormalized++;
        }
      }
      return updated;
    });
  }

  return {
    sanitizedData: sanitized,
    report: {
      totalAudited,
      totalNormalized,
      totalManualReview,
      issues
    }
  };
}
