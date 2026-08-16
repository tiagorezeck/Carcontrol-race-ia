import { MecanicaFlowData, OrdemServico, Venda } from '@/types/mecanicaflow';
import { CometMission, HistoricoMetasDia } from '@/types/cometRace';

export const DEFAULT_RACE_MISSIONS: CometMission[] = [
  {
    id: 'm-fat-dia',
    titulo: 'Meta de Faturamento do Dia',
    descricao: 'Atingir o faturamento diário estipulado para a oficina',
    tipo: 'Daily',
    escopo: 'geral',
    categoria: 'faturamento_dia',
    recompensaXp: 300,
    recompensaPts: 500,
    progressoAtual: 0,
    progressoTotal: 3500,
    unidade: 'R$',
    concluida: false
  },
  {
    id: 'm-entregas-podio',
    titulo: 'Entregar 5 Veículos no Pódio',
    descricao: 'Finalizar e entregar ordens de serviço concluídas com qualidade',
    tipo: 'Daily',
    escopo: 'geral',
    categoria: 'entregas_podio',
    recompensaXp: 250,
    recompensaPts: 350,
    progressoAtual: 0,
    progressoTotal: 5,
    unidade: 'veículos',
    concluida: false
  },
  {
    id: 'm-orc-aprovados',
    titulo: 'Aprovar 4 Orçamentos de Clientes',
    descricao: 'Converter cotações e orçamentos em ordens autorizadas hoje',
    tipo: 'Daily',
    escopo: 'geral',
    categoria: 'orcamentos_aprovados',
    recompensaXp: 200,
    recompensaPts: 300,
    progressoAtual: 0,
    progressoTotal: 4,
    unidade: 'orçamentos',
    concluida: false
  },
  {
    id: 'm-checkin-dia',
    titulo: 'Realizar 6 Check-ins & Triagens',
    descricao: 'Dar entrada técnica nos veículos agendados e de balcão',
    tipo: 'Daily',
    escopo: 'geral',
    categoria: 'checkins_dia',
    recompensaXp: 180,
    recompensaPts: 220,
    progressoAtual: 0,
    progressoTotal: 6,
    unidade: 'check-ins',
    concluida: false
  },
  // Missão Individual de Exemplo 1
  {
    id: 'm-ind-1',
    titulo: 'Entregar Civic (ABC-1234) até as 15:00',
    descricao: 'Revisão de freios e suspensão com prazo crítico',
    tipo: 'Daily',
    escopo: 'individual',
    categoria: 'entrega_especifica',
    colaboradorId: 'm1',
    colaboradorNome: 'Carlos Silva',
    veiculoPlaca: 'ABC-1234',
    osNumero: 8842,
    horarioLimite: '15:00',
    recompensaXp: 200,
    recompensaPts: 300,
    progressoAtual: 0,
    progressoTotal: 1,
    unidade: 'OS',
    concluida: false
  },
  // Missão Individual de Exemplo 2
  {
    id: 'm-ind-2',
    titulo: 'Finalizar 2 Trocas de Óleo e Filtros',
    descricao: 'Manutenção preventiva expressa nos boxes rápidos',
    tipo: 'Daily',
    escopo: 'individual',
    categoria: 'personalizada',
    colaboradorId: 'm2',
    colaboradorNome: 'Roberto Santos',
    recompensaXp: 150,
    recompensaPts: 200,
    progressoAtual: 0,
    progressoTotal: 2,
    unidade: 'serviços',
    concluida: false
  }
];

/**
 * Calcula o progresso em tempo real das missões gerais e individuais
 * baseado nas OSs, vendas e check-ins reais do dia.
 */
export function calculateCometMissionsProgress(
  missions: CometMission[],
  appData: MecanicaFlowData,
  targetDate: string = new Date().toISOString().split('T')[0]
): CometMission[] {
  const oss = appData.ordensServico || [];
  const vendas = appData.vendas || [];
  const checkins = appData.checkIns || [];

  // 1. Faturamento real de hoje (vendas balcão pagas + OSs finalizadas pagas)
  const faturamentoHoje = vendas
    .filter(v => (v.data || '').startsWith(targetDate))
    .reduce((acc, v) => acc + (v.valorTotal || 0), 0) +
    oss
      .filter(os => (os.dataFinalizacao || os.dataCriacao || '').startsWith(targetDate) && (os.statusId === 'wf_finalizado' || os.statusId === 'podio'))
      .reduce((acc, os) => {
        const totalOS = (os.itens || []).reduce((s, it) => s + (it.valorTotal || (it.quantidade * it.valorUnitario) || 0), 0);
        return acc + totalOS;
      }, 0);

  // 2. Contagem de Entregas (OSs no Pódio / Finalizadas hoje)
  const entregasHoje = oss.filter(os => 
    (os.statusId === 'wf_finalizado' || os.statusId === 'podio') &&
    (os.dataFinalizacao || '').startsWith(targetDate)
  ).length;

  // 3. Orçamentos aprovados pelo cliente hoje
  const orcamentosAprovadosHoje = oss.filter(os => 
    os.aprovadoPeloCliente && 
    (os.dataCriacao || '').startsWith(targetDate)
  ).length;

  // 4. Check-ins de hoje
  const checkinsHoje = checkins.filter(c => 
    (c.dataHora || '').startsWith(targetDate)
  ).length || oss.filter(os => (os.dataCriacao || '').startsWith(targetDate) && os.statusId !== 'wf_agendamento').length;

  return missions.map(mission => {
    let atual = mission.progressoAtual ?? 0;
    let concluida = mission.concluida;

    // Se for modo manual, preserva o progresso definido pelo gestor
    if (mission.modoApuracao === 'manual') {
      if (atual >= mission.progressoTotal) {
        concluida = true;
      }
      return {
        ...mission,
        progressoAtual: atual,
        concluida
      };
    }

    if (mission.escopo === 'geral') {
      switch (mission.categoria) {
        case 'faturamento_dia':
          atual = Math.round(faturamentoHoje);
          break;
        case 'entregas_podio':
          atual = entregasHoje;
          break;
        case 'orcamentos_aprovados':
          atual = orcamentosAprovadosHoje;
          break;
        case 'checkins_dia':
          atual = checkinsHoje;
          break;
        case 'personalizada':
          // Mantém o progresso manual já cadastrado se não for atrelado
          break;
        default:
          break;
      }
    } else if (mission.escopo === 'individual') {
      // Missão individual de um mecânico específico
      const colabId = mission.colaboradorId;
      const colabNome = mission.colaboradorNome?.toLowerCase() || '';

      if (mission.categoria === 'entrega_especifica') {
        // Verifica se a OS ou placa específica foi finalizada
        const osMatch = oss.find(o => 
          (mission.osNumero && (o.numero === Number(mission.osNumero) || o.id === String(mission.osNumero))) ||
          (mission.veiculoPlaca && (appData.carros || []).some(c => c.id === o.carroId && c.placa.toUpperCase() === mission.veiculoPlaca?.toUpperCase()))
        );

        if (osMatch && (osMatch.statusId === 'wf_finalizado' || osMatch.statusId === 'podio')) {
          atual = 1;
          concluida = true;
        }
      } else if (mission.categoria === 'entregas_podio') {
        // Contagem de OSs finalizadas por este mecânico hoje
        const ossColaboradorFinalizadas = oss.filter(o => {
          const isMec = (o.mecanicoId && o.mecanicoId === colabId) ||
                        (o.itens || []).some(it => (it.mecanicoId && it.mecanicoId === colabId) || (it.mecanicoNome && it.mecanicoNome.toLowerCase().includes(colabNome)));
          const isFinalizada = (o.statusId === 'wf_finalizado' || o.statusId === 'podio') && (o.dataFinalizacao || '').startsWith(targetDate);
          return isMec && isFinalizada;
        }).length;

        atual = ossColaboradorFinalizadas;
      } else if (mission.categoria === 'personalizada') {
        // Meta personalizada individual (ex: tarefas manuais, organização, etc.)
        // Preserva o progresso que o usuário atualizou
      }
    }

    if (atual >= mission.progressoTotal) {
      concluida = true;
    }

    return {
      ...mission,
      progressoAtual: atual,
      concluida
    };
  });
}

/**
 * Cria snapshot do dia para o histórico consolidado
 */
export function generateDaySnapshot(
  missions: CometMission[],
  appData: MecanicaFlowData,
  dateStr: string = new Date().toISOString().split('T')[0]
): HistoricoMetasDia {
  const calculatedMissions = calculateCometMissionsProgress(missions, appData, dateStr);

  const fatMission = calculatedMissions.find(m => m.categoria === 'faturamento_dia');
  const entMission = calculatedMissions.find(m => m.categoria === 'entregas_podio' && m.escopo === 'geral');
  const orcMission = calculatedMissions.find(m => m.categoria === 'orcamentos_aprovados');
  const chkMission = calculatedMissions.find(m => m.categoria === 'checkins_dia');

  const totalMetas = calculatedMissions.length;
  const atingidas = calculatedMissions.filter(m => m.concluida || m.progressoAtual >= m.progressoTotal).length;
  const taxaAtingimento = totalMetas > 0 ? Math.round((atingidas / totalMetas) * 100) : 0;

  return {
    data: dateStr,
    faturamentoReal: fatMission?.progressoAtual || 0,
    faturamentoMeta: fatMission?.progressoTotal || 3500,
    entregasReal: entMission?.progressoAtual || 0,
    entregasMeta: entMission?.progressoTotal || 5,
    aprovacoesReal: orcMission?.progressoAtual || 0,
    aprovacoesMeta: orcMission?.progressoTotal || 4,
    checkinsReal: chkMission?.progressoAtual || 0,
    taxaAtingimentoGeral: taxaAtingimento,
    missoes: calculatedMissions
  };
}

/**
 * Dados de simulação histórica de metas para relatórios executivos
 */
export const SAMPLE_HISTORICO_METAS: HistoricoMetasDia[] = [
  {
    data: new Date(Date.now() - 86400000 * 3).toISOString().split('T')[0],
    faturamentoReal: 4120,
    faturamentoMeta: 3500,
    entregasReal: 6,
    entregasMeta: 5,
    aprovacoesReal: 5,
    aprovacoesMeta: 4,
    checkinsReal: 7,
    taxaAtingimentoGeral: 100,
    missoes: [
      {
        id: 'h-1',
        titulo: 'Faturamento do Dia',
        tipo: 'Daily',
        escopo: 'geral',
        categoria: 'faturamento_dia',
        recompensaXp: 300,
        recompensaPts: 500,
        progressoAtual: 4120,
        progressoTotal: 3500,
        unidade: 'R$',
        concluida: true,
        atingidaNoPrazo: true
      },
      {
        id: 'h-2',
        titulo: 'Entregar Hilux (HIL-9900) até as 14:00',
        tipo: 'Daily',
        escopo: 'individual',
        categoria: 'entrega_especifica',
        colaboradorId: 'm1',
        colaboradorNome: 'Carlos Silva',
        veiculoPlaca: 'HIL-9900',
        recompensaXp: 200,
        recompensaPts: 300,
        progressoAtual: 1,
        progressoTotal: 1,
        concluida: true,
        atingidaNoPrazo: true
      }
    ]
  },
  {
    data: new Date(Date.now() - 86400000 * 2).toISOString().split('T')[0],
    faturamentoReal: 2980,
    faturamentoMeta: 3500,
    entregasReal: 4,
    entregasMeta: 5,
    aprovacoesReal: 4,
    aprovacoesMeta: 4,
    checkinsReal: 5,
    taxaAtingimentoGeral: 75,
    missoes: [
      {
        id: 'h-3',
        titulo: 'Faturamento do Dia',
        tipo: 'Daily',
        escopo: 'geral',
        categoria: 'faturamento_dia',
        recompensaXp: 300,
        recompensaPts: 500,
        progressoAtual: 2980,
        progressoTotal: 3500,
        unidade: 'R$',
        concluida: false,
        atingidaNoPrazo: false
      },
      {
        id: 'h-4',
        titulo: 'Revisão Corolla (COR-4433) até as 16:30',
        tipo: 'Daily',
        escopo: 'individual',
        categoria: 'entrega_especifica',
        colaboradorId: 'm2',
        colaboradorNome: 'Roberto Santos',
        veiculoPlaca: 'COR-4433',
        recompensaXp: 200,
        recompensaPts: 300,
        progressoAtual: 1,
        progressoTotal: 1,
        concluida: true,
        atingidaNoPrazo: true
      }
    ]
  },
  {
    data: new Date(Date.now() - 86400000 * 1).toISOString().split('T')[0],
    faturamentoReal: 5400,
    faturamentoMeta: 3500,
    entregasReal: 8,
    entregasMeta: 5,
    aprovacoesReal: 6,
    aprovacoesMeta: 4,
    checkinsReal: 9,
    taxaAtingimentoGeral: 100,
    missoes: [
      {
        id: 'h-5',
        titulo: 'Faturamento do Dia',
        tipo: 'Daily',
        escopo: 'geral',
        categoria: 'faturamento_dia',
        recompensaXp: 300,
        recompensaPts: 500,
        progressoAtual: 5400,
        progressoTotal: 3500,
        unidade: 'R$',
        concluida: true,
        atingidaNoPrazo: true
      },
      {
        id: 'h-6',
        titulo: 'Finalizar 3 Trocas de Embreagem',
        tipo: 'Daily',
        escopo: 'individual',
        categoria: 'personalizada',
        colaboradorId: 'm1',
        colaboradorNome: 'Carlos Silva',
        recompensaXp: 250,
        recompensaPts: 350,
        progressoAtual: 3,
        progressoTotal: 3,
        concluida: true,
        atingidaNoPrazo: true
      }
    ]
  }
];
