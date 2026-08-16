import { MecanicaFlowData, Compromisso } from '@/types/mecanicaflow';
import { differenceInMinutes, parseISO, isToday, format } from 'date-fns';

export interface AgendaNotificationItem {
  id: string;
  stage: '1h' | '30m' | '5m' | 'agora';
  minutosRestantes: number;
  compromisso: Compromisso;
  titulo: string;
  descricao: string;
  carlosInsight: string;
  whatsappMsg: string;
  clienteNome?: string;
  clienteTelefone?: string;
  origem?: string;
  dataHoraFormatada: string;
}

/**
 * Calcula os lembretes da agenda em 3 etapas pontuais:
 * 1. 1 hora de antecedência (~60 min)
 * 2. 30 minutos de antecedência (Reforço)
 * 3. 5 minutos de antecedência (Último aviso: "Está na hora!")
 */
export function getAgendaScheduleAlerts(data: MecanicaFlowData): AgendaNotificationItem[] {
  const alerts: AgendaNotificationItem[] = [];
  const now = new Date();

  // Consolidação de todos os compromissos ativos
  const todosCompromissos: Compromisso[] = [
    ...(data.compromissos || []),
    ...data.ordensServico
      .filter(os => (os.dataAgendamento || os.dataPrevistaInicio) && os.statusId !== 'wf_finalizado' && os.statusId !== 'wf_cancelado' && os.statusId !== 'st6')
      .map(os => ({
        id: os.id,
        titulo: `OS #${String(os.numero).padStart(4, '0')}`,
        descricao: os.observacoes || 'Serviço de oficina',
        dataHora: os.dataAgendamento || os.dataPrevistaInicio!,
        tipo: os.statusId === 'wf_diagnostico' ? 'Diagnóstico' : 'Serviço',
        status: 'agendado' as const,
        clienteId: os.clienteId,
        carroId: os.carroId,
        osId: os.id,
        origem: os.origemLead,
        ehTarefa: false
      })),
    ...data.oportunidades
      .filter(opt => opt.status === 'crm_agendamento' && opt.dataCriacao)
      .map(opt => ({
        id: opt.id,
        titulo: `Negócio CRM: ${opt.cliente}`,
        descricao: opt.titulo || 'Atendimento Comercial',
        dataHora: opt.dataCriacao,
        tipo: 'Atendimento',
        status: 'agendado' as const,
        clienteId: opt.clienteId,
        carroId: opt.carroId,
        origem: opt.origem,
        ehTarefa: false
      }))
  ];

  todosCompromissos.forEach(comp => {
    if (!comp.dataHora) return;
    
    // Ignorar compromissos já atendidos ou cancelados
    if (comp.status === 'atendido' || comp.status === 'cancelado') return;

    let compDate: Date;
    try {
      compDate = parseISO(comp.dataHora);
      if (isNaN(compDate.getTime())) return;
    } catch {
      return;
    }

    const diffMin = differenceInMinutes(compDate, now);

    // Consideramos compromissos que acontecem nas próximas horas (até 90 min) ou que acabaram de começar (até 15 min de tolerância)
    if (diffMin > 75 || diffMin < -20) return;

    const cliente = comp.clienteId ? data.clientes?.find(c => c.id === comp.clienteId) : undefined;
    const carro = comp.carroId ? data.carros?.find(c => c.id === comp.carroId) : undefined;
    const veiculoInfo = carro ? `${carro.modelo} (${carro.placa})` : '';
    const clienteNome = cliente?.nome || comp.clienteId || 'Cliente';
    const clienteTelefone = cliente?.telefone;
    const origemLead = comp.origem || (comp.tipo === 'Serviço' || comp.tipo === 'Diagnóstico' ? 'WhatsApp' : undefined);
    const dataHoraFormatada = format(compDate, 'HH:mm');

    // 1. Etapa 1: 1 Hora de Antecedência (entre 31 e 75 minutos)
    if (diffMin > 30 && diffMin <= 75) {
      alerts.push({
        id: `agenda-1h-${comp.id}`,
        stage: '1h',
        minutosRestantes: diffMin,
        compromisso: comp,
        titulo: `⏰ AGENDA (EM 1 HORA): ${comp.titulo}`,
        descricao: `Previsto para as ${dataHoraFormatada} (${diffMin} min restantes). ${clienteNome}${veiculoInfo ? ` • ${veiculoInfo}` : ''}`,
        carlosInsight: `🤖 Carlos IA: "Compromisso agendado para daqui a 1 hora (${dataHoraFormatada}). Prepare a recepção, equipe e ferramentas para receber ${clienteNome}!"`,
        whatsappMsg: `🤖 *LEMBRETE CARLOS IA - COMPROMISSO EM 1 HORA*\n\n` +
          `📌 *Assunto:* ${comp.titulo}\n` +
          `⏰ *Horário:* ${dataHoraFormatada} (em ~1 hora)\n` +
          `👤 *Cliente / Contato:* ${clienteNome}\n` +
          (veiculoInfo ? `🚗 *Veículo:* ${veiculoInfo}\n` : '') +
          (origemLead ? `🎯 *Origem:* ${origemLead}\n` : '') +
          `\n_Lembrete automático gerado pelo sistema._`,
        clienteNome,
        clienteTelefone,
        origem: origemLead,
        dataHoraFormatada
      });
    }
    // 2. Etapa 2: 30 Minutos de Antecedência (Reforço - entre 6 e 30 minutos)
    else if (diffMin > 5 && diffMin <= 30) {
      alerts.push({
        id: `agenda-30m-${comp.id}`,
        stage: '30m',
        minutosRestantes: diffMin,
        compromisso: comp,
        titulo: `⚠️ REFORÇO DE AGENDA (30 MIN): ${comp.titulo}`,
        descricao: `Faltam apenas ${diffMin} minutos! Horário marcado: ${dataHoraFormatada}.`,
        carlosInsight: `🤖 Carlos IA: "Aviso de 30 minutos! Faltam apenas ${diffMin} min para o início de '${comp.titulo}'. Rampa e equipe a postos!"`,
        whatsappMsg: `🤖 *REFORÇO DE HORÁRIO - CARLOS IA (30 MIN)*\n\n` +
          `⚠️ *Atenção:* O compromisso está próximo!\n` +
          `📌 *Assunto:* ${comp.titulo}\n` +
          `⏰ *Horário:* ${dataHoraFormatada} (Faltam ${diffMin} min)\n` +
          `👤 *Responsável / Cliente:* ${clienteNome}\n` +
          (veiculoInfo ? `🚗 *Veículo:* ${veiculoInfo}\n` : '') +
          `\n_Reforço de antecedência enviado via sistema._`,
        clienteNome,
        clienteTelefone,
        origem: origemLead,
        dataHoraFormatada
      });
    }
    // 3. Etapa 3: 5 Minutos de Antecedência / Está na Hora (entre -10 e 5 minutos)
    else if (diffMin >= -15 && diffMin <= 5) {
      alerts.push({
        id: `agenda-5m-${comp.id}`,
        stage: '5m',
        minutosRestantes: diffMin,
        compromisso: comp,
        titulo: `🚨 ÚLTIMO AVISO (ESTÁ NA HORA!): ${comp.titulo}`,
        descricao: diffMin <= 0 ? `HORÁRIO CHEGOU! (${dataHoraFormatada}) - Iniciar atendimento agora.` : `FALTAM APENAS ${diffMin} MINUTOS! Horário: ${dataHoraFormatada}.`,
        carlosInsight: `🤖 Carlos IA: "🚨 ÚLTIMO AVISO! Está na hora do compromisso '${comp.titulo}' (${dataHoraFormatada}). Direcione o cliente ou inicie a tarefa imediatamente!"`,
        whatsappMsg: `🤖 *ÚLTIMO AVISO - ESTÁ NA HORA!*\n\n` +
          `🚨 *Horário Chegou:* ${dataHoraFormatada}\n` +
          `📌 *Compromisso:* ${comp.titulo}\n` +
          `👤 *Cliente:* ${clienteNome}\n` +
          (veiculoInfo ? `🚗 *Veículo:* ${veiculoInfo}\n` : '') +
          `\n_Por favor, inicie a atividade agora._`,
        clienteNome,
        clienteTelefone,
        origem: origemLead,
        dataHoraFormatada
      });
    }
  });

  return alerts;
}
