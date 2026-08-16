import type { PlanoContaItem } from '@/types/mecanicaflow';

/**
 * Retorna apenas os filhos diretos do código pai especificado.
 * Se codigoPai for vazio (""), retorna as contas de Nível 1 (ex: '1', '2', '3').
 */
export function obterFilhosDiretos(
  codigoPai: string,
  listaContas: PlanoContaItem[]
): PlanoContaItem[] {
  const paiTrim = codigoPai.trim();

  if (!paiTrim) {
    // Retorna contas de primeiro nível (sem ponto)
    return listaContas
      .filter((c) => !c.codigo.includes('.'))
      .sort((a, b) => a.codigo.localeCompare(b.codigo, undefined, { numeric: true }));
  }

  const prefixo = `${paiTrim}.`;
  
  return listaContas
    .filter((c) => {
      if (!c.codigo.startsWith(prefixo)) return false;
      const sufixoRestante = c.codigo.slice(prefixo.length);
      // É filho direto se o restante não contiver outro ponto
      return !sufixoRestante.includes('.');
    })
    .sort((a, b) => a.codigo.localeCompare(b.codigo, undefined, { numeric: true }));
}

/**
 * Calcula a próxima numeração sequencial livre para o nó pai informado.
 * Mantém a formatação de dígitos do nível (ex: '01' -> '02', ou '1' -> '2').
 */
export function gerarProximoCodigo(
  codigoPai: string,
  listaContas: PlanoContaItem[]
): string {
  const paiTrim = codigoPai.trim();
  const filhos = obterFilhosDiretos(paiTrim, listaContas);

  if (!paiTrim) {
    // Top-level (sem pai)
    if (filhos.length === 0) return '1';
    const ultimosNumeros = filhos.map((f) => parseInt(f.codigo, 10)).filter((n) => !isNaN(n));
    const max = ultimosNumeros.length > 0 ? Math.max(...ultimosNumeros) : 0;
    return String(max + 1);
  }

  const prefixo = `${paiTrim}.`;

  if (filhos.length === 0) {
    // Nenhum filho direto ainda.
    // Regra de formatação inicial: se o pai tem 2 ou mais pontos (nível 3 ou superior, ex: 1.1.1), usamos '01'
    // Caso contrário, usamos '1' (ex: 1 -> 1.1, 1.1 -> 1.1.1)
    const nivelPai = paiTrim.split('.').length;
    const sufixoInicial = nivelPai >= 3 ? '01' : '1';
    return `${prefixo}${sufixoInicial}`;
  }

  // Analisa os sufixos existentes
  let maxVal = 0;
  let maxSegmentStr = '';

  filhos.forEach((f) => {
    const segment = f.codigo.slice(prefixo.length);
    const val = parseInt(segment, 10);
    if (!isNaN(val) && val >= maxVal) {
      maxVal = val;
      maxSegmentStr = segment;
    }
  });

  const proximoVal = maxVal + 1;

  // Verifica se o segmento tinha zeros à esquerda (ex: '01', '02' -> largura 2)
  if (maxSegmentStr && maxSegmentStr.length > 1 && maxSegmentStr.startsWith('0')) {
    const padLength = maxSegmentStr.length;
    const proximoPadded = String(proximoVal).padStart(padLength, '0');
    return `${prefixo}${proximoPadded}`;
  }

  return `${prefixo}${proximoVal}`;
}

/**
 * Retorna os ancestrais em ordem hierárquica para uma dada conta (ex: '1.1.2' -> ['1', '1.1', '1.1.2'])
 */
export function obterCaminhoAncestrais(
  codigo: string,
  listaContas: PlanoContaItem[]
): string[] {
  if (!codigo) return [];
  const partes = codigo.split('.');
  const caminho: string[] = [];
  let acumulado = '';

  for (let i = 0; i < partes.length; i++) {
    acumulado = i === 0 ? partes[0] : `${acumulado}.${partes[i]}`;
    if (listaContas.some((c) => c.codigo === acumulado)) {
      caminho.push(acumulado);
    }
  }

  return caminho;
}
