import type { 
  CotacaoAvulsa, 
  CotacaoAvulsaItem, 
  OrdemServico, 
  CheckIn, 
  ItemOS, 
  MecanicaflowData 
} from '@/types/mecanicaflow';
import { generateNextOSNumber } from '@/utils/osNumber';
import { addDays, format, parseISO, differenceInCalendarDays, isBefore, startOfDay } from 'date-fns';

/**
 * Gera o próximo número e código para uma Cotação Avulsa (CA).
 * Padrão: CA#202600001 (Ano + 5 dígitos ou mais).
 */
export function generateNextCANumber(
  cotacoesAvulsas: CotacaoAvulsa[] = [],
  targetYear?: number
): { numero: number; codigo: string } {
  const ano = targetYear || new Date().getFullYear();
  const anoStr = String(ano);
  let maxSeq = 0;

  (cotacoesAvulsas || []).forEach(ca => {
    if (!ca.numero) return;
    const numStr = String(ca.numero);
    if (numStr.startsWith(anoStr) && numStr.length >= 7) {
      const seqPart = numStr.slice(anoStr.length);
      const seqNum = parseInt(seqPart, 10);
      if (!isNaN(seqNum) && seqNum > maxSeq) {
        maxSeq = seqNum;
      }
    } else if (ca.numero < 19000000 && ca.numero > maxSeq) {
      maxSeq = ca.numero;
    }
  });

  const nextSeq = maxSeq + 1;
  const seqStr = String(nextSeq).padStart(5, '0');
  const numero = parseInt(`${ano}${seqStr}`, 10);
  const codigo = `CA#${ano}${seqStr}`;

  return { numero, codigo };
}

/**
 * Calcula a data de validade com base nos dias de vigência.
 */
export function calculateExpiryDate(validadeDias: number = 15, baseDate: Date = new Date()): string {
  const expiry = addDays(baseDate, validadeDias);
  return format(expiry, 'yyyy-MM-dd');
}

/**
 * Retorna o status de validade e contagem regressiva em dias para a Cotação Avulsa.
 */
export function getRemainingValidityDays(dataValidade?: string): {
  daysRemaining: number;
  isExpired: boolean;
  isExpiringSoon: boolean;
  label: string;
  badgeClass: string;
} {
  if (!dataValidade) {
    return {
      daysRemaining: 15,
      isExpired: false,
      isExpiringSoon: false,
      label: 'Vigência: 15 dias',
      badgeClass: 'bg-emerald-500/10 text-emerald-600 border-emerald-500/20',
    };
  }

  try {
    const expiryDate = startOfDay(parseISO(dataValidade));
    const today = startOfDay(new Date());
    const days = differenceInCalendarDays(expiryDate, today);

    if (days < 0) {
      const positiveDays = Math.abs(days);
      return {
        daysRemaining: days,
        isExpired: true,
        isExpiringSoon: false,
        label: positiveDays === 1 ? 'Expirou ontem' : `Expirou há ${positiveDays} dias`,
        badgeClass: 'bg-rose-500/15 text-rose-600 border-rose-500/30',
      };
    }

    if (days === 0) {
      return {
        daysRemaining: 0,
        isExpired: false,
        isExpiringSoon: true,
        label: 'Vence hoje!',
        badgeClass: 'bg-amber-500/15 text-amber-600 border-amber-500/30 animate-pulse',
      };
    }

    if (days <= 3) {
      return {
        daysRemaining: days,
        isExpired: false,
        isExpiringSoon: true,
        label: days === 1 ? 'Vence amanhã' : `Vence em ${days} dias`,
        badgeClass: 'bg-amber-500/15 text-amber-600 border-amber-500/30',
      };
    }

    return {
      daysRemaining: days,
      isExpired: false,
      isExpiringSoon: false,
      label: `Válido por mais ${days} dias`,
      badgeClass: 'bg-emerald-500/10 text-emerald-600 border-emerald-500/20',
    };
  } catch {
    return {
      daysRemaining: 0,
      isExpired: false,
      isExpiringSoon: false,
      label: 'Validade a confirmar',
      badgeClass: 'bg-slate-500/10 text-slate-600 border-slate-500/20',
    };
  }
}

/**
 * Calcula subtotal de item individual considerando desconto em R$ ou %.
 */
export function getCAItemSubtotal(item: CotacaoAvulsaItem): number {
  const qtd = Number(item.quantidade) || 1;
  const unit = Number(item.valorUnitario) || 0;
  const bruto = qtd * unit;
  const desc = Number(item.desconto) || 0;

  if (desc <= 0) return bruto;

  if (item.tipoDesconto === 'valor') {
    return Math.max(0, bruto - desc);
  }
  // Porcentagem padrão
  const valorDesc = bruto * (desc / 100);
  return Math.max(0, bruto - valorDesc);
}

/**
 * Calcula os totais financeiros de uma Cotação Avulsa (CA).
 */
export function calculateCATotals(ca: Partial<CotacaoAvulsa>) {
  const itens = ca.itens || [];

  const servicos = itens.filter(i => i.tipo !== 'peca');
  const pecas = itens.filter(i => i.tipo === 'peca');

  // Subtotais Brutos
  const subtotalServicosBruto = servicos.reduce((acc, i) => acc + ((Number(i.quantidade) || 1) * (Number(i.valorUnitario) || 0)), 0);
  const subtotalPecasBruto = pecas.reduce((acc, i) => acc + ((Number(i.quantidade) || 1) * (Number(i.valorUnitario) || 0)), 0);

  // Subtotais com Desconto de Item
  const subtotalServicosComDescontoItem = servicos.reduce((acc, i) => acc + getCAItemSubtotal(i), 0);
  const subtotalPecasComDescontoItem = pecas.reduce((acc, i) => acc + getCAItemSubtotal(i), 0);

  const descontoItensServicos = Math.max(0, subtotalServicosBruto - subtotalServicosComDescontoItem);
  const descontoItensPecas = Math.max(0, subtotalPecasBruto - subtotalPecasComDescontoItem);

  // Descontos adicionais por categoria
  const calcGroupDiscount = (baseVal: number, desc?: number, tipo?: 'valor' | 'porcentagem') => {
    if (!desc || desc <= 0 || baseVal <= 0) return 0;
    if (tipo === 'valor') return Math.min(baseVal, desc);
    return baseVal * (desc / 100);
  };

  const descAdicionalServicos = calcGroupDiscount(
    subtotalServicosComDescontoItem,
    ca.descontoAdicionalServicos,
    ca.tipoDescontoAdicionalServicos
  );

  const descAdicionalPecas = calcGroupDiscount(
    subtotalPecasComDescontoItem,
    ca.descontoAdicionalPecas,
    ca.tipoDescontoAdicionalPecas
  );

  const totalServicosFinal = Math.max(0, subtotalServicosComDescontoItem - descAdicionalServicos);
  const totalPecasFinal = Math.max(0, subtotalPecasComDescontoItem - descAdicionalPecas);

  const subtotalGeralSemDescGeral = totalServicosFinal + totalPecasFinal;

  const descAdicionalGeral = calcGroupDiscount(
    subtotalGeralSemDescGeral,
    ca.descontoAdicionalGeral,
    ca.tipoDescontoAdicionalGeral
  );

  const totalGeralFinal = Math.max(0, subtotalGeralSemDescGeral - descAdicionalGeral);

  const totalDescontos = (
    descontoItensServicos +
    descontoItensPecas +
    descAdicionalServicos +
    descAdicionalPecas +
    descAdicionalGeral
  );

  return {
    subtotalServicosBruto,
    subtotalPecasBruto,
    subtotalGeralBruto: subtotalServicosBruto + subtotalPecasBruto,
    descontoItensServicos,
    descontoItensPecas,
    descAdicionalServicos,
    descAdicionalPecas,
    descAdicionalGeral,
    totalServicosFinal,
    totalPecasFinal,
    totalDescontos,
    totalGeralFinal,
  };
}

/**
 * Converte itens de CotacaoAvulsaItem para ItemOS compatível com a Ordem de Serviço física.
 */
export function convertCAItemsToOSItems(items: CotacaoAvulsaItem[]): ItemOS[] {
  return items.map(item => ({
    id: crypto.randomUUID(),
    descricao: item.descricao,
    tipo: item.tipo,
    quantidade: item.quantidade,
    valorUnitario: item.valorUnitario,
    valorCusto: item.valorCusto,
    produtoId: item.produtoId,
    qualidade: item.qualidade || 'primeira_linha',
    desmarcado: false,
    desconto: item.desconto,
    tipoDesconto: item.tipoDesconto || 'porcentagem',
    isGarantia: false,
  }));
}
