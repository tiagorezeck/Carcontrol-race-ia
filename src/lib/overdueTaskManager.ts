import type { MecanicaFlowData, OrdemServico, Compromisso, ItemOS } from '@/types/mecanicaflow';
import { calculateOSDeadlineStats } from './deadlineUtils';
import { isBefore, parseISO, isValid } from 'date-fns';

export interface OverdueTaskItem {
  id: string;
  categoria: 'pedir_peca' | 'compromisso_atrasado' | 'sla_vencido' | 'tarefa_lembrete';
  titulo: string;
  descricao: string;
  osId?: string;
  osNumero?: number;
  dataHora?: string;
  clienteNome?: string;
  clienteTelefone?: string;
  veiculoNome?: string;
  itemOSId?: string;
  detalheItem?: string;
  origem?: string;
  ehTarefa?: boolean;
}

/**
 * Retorna lista de tarefas, peças pendentes de pedido ("pedir peça") e compromissos em atraso / lembretes
 */
export function getOverdueTasksAndParts(data: MecanicaFlowData): OverdueTaskItem[] {
  const items: OverdueTaskItem[] = [];
  const agora = new Date();

  if (!data) return items;

  // 1. PEÇAS PENDENTES DE COMPRA / PEDIDO ("Pedir Peça")
  (data.ordensServico || []).forEach((os: OrdemServico) => {
    if (os.statusId === 'wf_finalizado' || os.statusId === 'wf_cancelado' || os.statusId === 'st6') return;

    const cliente = data.clientes?.find(c => c.id === os.clienteId);
    const carro = data.carros?.find(c => c.id === os.carroId);
    const veiculoNome = carro ? `${carro.modelo} (${carro.placa})` : 'Veículo';

    (os.itens || []).forEach((item: ItemOS) => {
      if (item.tipo === 'peca' && !item.desmarcado) {
        if (item.statusPeca === 'a_comprar' || item.statusPeca === 'pedida' || (item.valorCusto || 0) === 0) {
          items.push({
            id: `peca-${os.id}-${item.id}`,
            categoria: 'pedir_peca',
            titulo: `Pedir Peça: ${item.descricao}`,
            descricao: `OS #${String(os.numero).padStart(4, '0')} • ${veiculoNome} (${item.quantidade}x un)`,
            osId: os.id,
            osNumero: os.numero,
            dataHora: os.dataAgendamento || os.dataCriacao,
            clienteNome: cliente?.nome,
            clienteTelefone: cliente?.telefone,
            veiculoNome,
            itemOSId: item.id,
            detalheItem: item.descricao
          });
        }
      }
    });
  });

  // 2. COMPROMISSOS, REUNIÕES, EVENTOS E TAREFAS/LEMBRETES DA AGENDA
  (data.compromissos || []).forEach((comp: Compromisso) => {
    if (comp.status === 'atendido' || comp.status === 'cancelado') return;

    try {
      const dt = parseISO(comp.dataHora);
      const isOverdue = isValid(dt) && isBefore(dt, agora);
      const isTaskOrMeeting = comp.ehTarefa || ['reunião', 'evento', 'visita', 'outro'].includes(comp.tipo.toLowerCase());
      const cliente = data.clientes?.find(c => c.id === comp.clienteId);

      if (isOverdue) {
        items.push({
          id: `comp-${comp.id}`,
          categoria: 'compromisso_atrasado',
          titulo: `Agendamento Atrasado: ${comp.titulo}`,
          descricao: `Tipo: ${comp.tipo} • Previsto para ${comp.dataHora.replace('T', ' às ')}`,
          dataHora: comp.dataHora,
          clienteNome: cliente?.nome,
          clienteTelefone: cliente?.telefone,
          origem: comp.origem,
          ehTarefa: comp.ehTarefa,
          osId: comp.osId
        });
      } else if (isTaskOrMeeting) {
        items.push({
          id: `tarefa-lembrete-${comp.id}`,
          categoria: 'tarefa_lembrete',
          titulo: `📋 ${comp.tipo.toUpperCase()}: ${comp.titulo}`,
          descricao: comp.descricao ? `${comp.descricao} • Horário: ${comp.dataHora.replace('T', ' às ')}` : `Horário: ${comp.dataHora.replace('T', ' às ')}`,
          dataHora: comp.dataHora,
          clienteNome: cliente?.nome,
          clienteTelefone: cliente?.telefone,
          origem: comp.origem,
          ehTarefa: true,
          osId: comp.osId
        });
      }
    } catch (e) {
      // Ignora datas inválidas
    }
  });

  // 3. OSs COM SLA VENCIDO
  (data.ordensServico || []).forEach((os: OrdemServico) => {
    if (os.statusId === 'wf_finalizado' || os.statusId === 'wf_cancelado' || os.statusId === 'st6') return;

    const stats = calculateOSDeadlineStats(os);
    if (stats && stats.status === 'vencido') {
      const cliente = data.clientes?.find(c => c.id === os.clienteId);
      const carro = data.carros?.find(c => c.id === os.carroId);
      const veiculoNome = carro ? `${carro.modelo} (${carro.placa})` : 'Veículo';

      // Inclui alerta de SLA caso não tenha peça específica já listada
      const jaPossuiPeca = items.some(i => i.osId === os.id && i.categoria === 'pedir_peca');
      if (!jaPossuiPeca) {
        items.push({
          id: `sla-${os.id}`,
          categoria: 'sla_vencido',
          titulo: `OS #${String(os.numero).padStart(4, '0')} Ultrapassou Prazo Final`,
          descricao: `Veículo: ${veiculoNome} • Cliente: ${cliente?.nome || 'N/I'}`,
          osId: os.id,
          osNumero: os.numero,
          dataHora: os.dataPrevistaFim,
          clienteNome: cliente?.nome,
          clienteTelefone: cliente?.telefone,
          veiculoNome
        });
      }
    }
  });

  return items;
}
