import type { OrdemServico } from '@/types/mecanicaflow';

/**
 * Utilitários para padronização e geração de números de Ordens de Serviço (OS).
 * Padrão: [ANO][SEQUENCIAL_MIN_4_DIGITOS] -> Ex: 20260001, 20260002...
 * Caso passe de 9999 no mesmo ano, expande automaticamente: 202610000, 202610001...
 */

/**
 * Formata um número de OS para exibição em string limpa e padronizada.
 */
export function formatOSNumber(num: number | string | undefined | null, defaultYear?: number): string {
  if (num === undefined || num === null || num === '') return '';

  const numVal = typeof num === 'string' ? parseInt(num.replace(/\D/g, ''), 10) : num;
  if (isNaN(numVal) || numVal <= 0) return String(num);

  // Se já está no formato YYYYXXXX... (8+ dígitos, começando com ano 19xx ou 20xx)
  if (numVal >= 19000001) {
    return String(numVal);
  }

  // Se for número legado (ex: 1, 2, 42, 1001, 8839), aplica o ano padrão + sequencial de 4 dígitos
  const ano = defaultYear || new Date().getFullYear();
  const seqStr = String(numVal).padStart(4, '0');
  return `${ano}${seqStr}`;
}

/**
 * Gera o próximo número de OS para o ano atual ou especificado.
 * Garante que não haverá duplicidades.
 */
export function generateNextOSNumber(
  ordensServico: { numero?: number; id?: string; dataCriacao?: string }[] = [],
  targetYear?: number
): number {
  const ano = targetYear || new Date().getFullYear();
  const anoStr = String(ano);
  let maxSeq = 0;

  (ordensServico || []).forEach(os => {
    if (!os.numero) return;

    const numStr = String(os.numero);
    // Se a OS já começa com o ano do alvo (ex: 20260001)
    if (numStr.startsWith(anoStr) && numStr.length >= 8) {
      const seqPart = numStr.slice(anoStr.length);
      const seqNum = parseInt(seqPart, 10);
      if (!isNaN(seqNum) && seqNum > maxSeq) {
        maxSeq = seqNum;
      }
    } else if (os.numero < 19000000) {
      // Se for número sequencial legado, também levamos em consideração para evitar colisão
      if (os.numero > maxSeq) {
        maxSeq = os.numero;
      }
    }
  });

  const nextSeq = maxSeq + 1;
  const seqStr = String(nextSeq).padStart(4, '0');
  return parseInt(`${ano}${seqStr}`, 10);
}

/**
 * Higieniza e migra uma lista de OSs existentes para garantir que:
 * 1. Todos os números sigam o padrão YYYY0001, YYYY0002...
 * 2. Não existam números repetidos/duplicados.
 */
export function sanitizeAndMigrateOSNumbers(ordensServico: OrdemServico[] = []): OrdemServico[] {
  if (!ordensServico || ordensServico.length === 0) return [];

  const currentYear = new Date().getFullYear();
  const usedNumbers = new Set<number>();
  let hasDuplicatesOrLegacy = false;

  // Verifica se há números legados (< 19000001) ou duplicatas
  for (const os of ordensServico) {
    if (!os.numero || os.numero < 19000001 || usedNumbers.has(os.numero)) {
      hasDuplicatesOrLegacy = true;
      break;
    }
    usedNumbers.add(os.numero);
  }

  // Se tudo já estiver perfeito e sem duplicidades, retorna sem alterações
  if (!hasDuplicatesOrLegacy) {
    return ordensServico;
  }

  // Cria ordenação estável por data de criação / id / número antigo
  const sorted = [...ordensServico].sort((a, b) => {
    const dateA = a.dataCriacao ? new Date(a.dataCriacao).getTime() : 0;
    const dateB = b.dataCriacao ? new Date(b.dataCriacao).getTime() : 0;
    if (dateA !== dateB) return dateA - dateB;
    return (a.numero || 0) - (b.numero || 0);
  });

  const allocatedByYear: Record<number, number> = {};
  const migratedMap = new Map<string, number>();

  sorted.forEach((os) => {
    let year = currentYear;
    if (os.dataCriacao) {
      const parsedYear = new Date(os.dataCriacao).getFullYear();
      if (!isNaN(parsedYear) && parsedYear >= 2000 && parsedYear <= 2100) {
        year = parsedYear;
      }
    }

    if (!allocatedByYear[year]) {
      allocatedByYear[year] = 0;
    }

    allocatedByYear[year] += 1;
    const seq = allocatedByYear[year];
    const seqStr = String(seq).padStart(4, '0');
    const newNum = parseInt(`${year}${seqStr}`, 10);
    migratedMap.set(os.id, newNum);
  });

  return ordensServico.map(os => {
    const standardNum = migratedMap.get(os.id) || os.numero;
    if (os.numero === standardNum) return os;
    return {
      ...os,
      numero: standardNum
    };
  });
}
