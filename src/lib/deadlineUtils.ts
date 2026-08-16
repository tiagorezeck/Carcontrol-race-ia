import { differenceInMinutes, parseISO, isAfter, isValid } from 'date-fns';
import type { OrdemServico } from '@/types/mecanicaflow';

export interface SLAStats {
  percentualConsumido: number;
  minutosTotais: number;
  minutosRestantes: number;
  status: 'no_prazo' | 'atencao' | 'vencido';
}

/**
 * Calcula o progresso do tempo de uma OS baseado nas datas previstas.
 */
export function calculateOSDeadlineStats(os: OrdemServico): SLAStats | null {
  if (!os || !os.dataPrevistaInicio || !os.dataPrevistaFim) return null;

  try {
    const agora = new Date();
    const inicio = parseISO(os.dataPrevistaInicio);
    const fim = parseISO(os.dataPrevistaFim);

    if (!isValid(inicio) || !isValid(fim)) return null;

    const minutosTotais = differenceInMinutes(fim, inicio);
    
    // Se o fim for antes do início por erro de cadastro, retorna nulo
    if (minutosTotais <= 0) return null;

    const minutosConsumidos = differenceInMinutes(agora, inicio);
    const percentualConsumido = Math.max(0, (minutosConsumidos / minutosTotais) * 100);
    const minutosRestantes = minutosTotais - minutosConsumidos;

    let status: SLAStats['status'] = 'no_prazo';
    
    if (percentualConsumido >= 100 || isAfter(agora, fim)) {
      status = 'vencido';
    } else if (percentualConsumido >= 70) {
      status = 'atencao';
    }

    return {
      percentualConsumido,
      minutosTotais,
      minutosRestantes,
      status
    };
  } catch (e) {
    return null;
  }
}