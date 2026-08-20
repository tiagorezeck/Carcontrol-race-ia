"use client";

import { useApp } from '@/contexts/AppContext';
import { toast } from 'sonner';
import type { MecanicaFlowData, OrdemServico, Oportunidade, Lead, TipoTempoAudit } from '@/types/mecanicaflow';
import { generateNextOSNumber } from '@/utils/osNumber';

export function useAutomation() {
  const processAutomation = (currentState: MecanicaFlowData, event: string, payload: { osId?: string; stageId?: string; optId?: string }): MecanicaFlowData => {
    const newState = { ...currentState };
    const rules = newState.automationRules.filter(r => r.active);

    const getTipoTempo = (statusId: string): TipoTempoAudit => {
      if (statusId === 'wf_execucao' || statusId === 'wf_testes') return 'andamento';
      if (statusId === 'wf_finalizado' || statusId === 'st6') return 'concluido';
      return 'parado';
    };

    // --- EVENTO: MUDANÇA NA OFICINA (OPERACIONAL) ---
    if (event === 'workflow_stage_changed') {
      const os = newState.ordensServico.find(o => o.id === payload.osId);
      if (!os) return newState;

      const rule = rules.find(r => 
        r.trigger === 'workflow_stage_changed' && 
        r.triggerValue === payload.stageId && 
        r.action === 'move_crm_card'
      );

      if (rule) {
        // 1. Busca oportunidade vinculada
        const opt = newState.oportunidades.find(o => o.osId === os.id || (os.clienteId && o.clienteId === os.clienteId && o.status !== 'crm_ganho' && o.status !== 'crm_perdido'));

        if (opt) {
          // Move a existente
          newState.oportunidades = newState.oportunidades.map(o => 
            o.id === opt!.id ? { ...o, status: rule.targetValue, osId: os.id } : o
          );
        } else {
          // 2. CRIAÇÃO AUTOMÁTICA NO CRM (Se a OS foi gerada direto na oficina)
          const cliente = newState.clientes.find(c => c.id === os.clienteId);
          const carro = newState.carros.find(c => c.id === os.carroId);
          const novoOptId = `OPT-AUTO-${Date.now()}`;
          
          newState.oportunidades.push({
            id: novoOptId,
            cliente: cliente?.nome || 'Cliente OS',
            clienteId: os.clienteId,
            carroId: os.carroId,
            osId: os.id,
            titulo: carro ? `${carro.marca} ${carro.modelo}` : `OS #${os.numero}`,
            valor: os.itens.reduce((s, i) => s + (i.quantidade * i.valorUnitario), 0),
            vendedor: 'Sistema',
            status: rule.targetValue,
            dataCriacao: new Date().toISOString()
          });
        }
        
        const stageLabel = newState.crmStages.find(s => s.id === rule.targetValue)?.label;
        toast.info(`Sincronizado: Comercial movido para ${stageLabel}`);
      }
    }

    // --- EVENTO: MUDANÇA NO CRM (COMERCIAL) ---
    if (event === 'crm_stage_changed') {
      const opt = newState.oportunidades.find(o => o.id === payload.optId);
      if (!opt) return newState;

      const rule = rules.find(r => 
        r.trigger === 'crm_stage_changed' && 
        r.triggerValue === payload.stageId && 
        r.action === 'move_workflow_card'
      );

      if (rule) {
        // 1. Busca OS vinculada (ativa)
        const os = newState.ordensServico.find(o => 
          o.id === opt.osId || 
          (opt.clienteId && o.clienteId === opt.clienteId && o.statusId !== 'wf_finalizado' && o.statusId !== 'wf_cancelado')
        );
        
        if (os) {
          // Move a OS existente
          newState.ordensServico = newState.ordensServico.map(o => 
            o.id === os!.id ? { 
              ...o, 
              statusId: rule.targetValue,
              historicoStatus: [
                ...(o.historicoStatus || []), 
                { statusId: rule.targetValue, data: new Date().toISOString(), tipoTempo: getTipoTempo(rule.targetValue) }
              ]
            } : o
          );
        } else {
          // 2. CRIAÇÃO AUTOMÁTICA DE OS (Se o Lead veio do CRM e não tem OS ainda)
          const novoNumero = generateNextOSNumber(newState.ordensServico);
          const novaOSId = crypto.randomUUID();
          
          const novaOS: OrdemServico = {
            id: novaOSId,
            numero: novoNumero,
            checkInId: '',
            carroId: opt.carroId || '',
            clienteId: opt.clienteId || '',
            statusId: rule.targetValue,
            itens: [],
            aprovadoPeloCliente: false,
            dataCriacao: new Date().toISOString(),
            prioridade: 'normal',
            tempoDecorrido: 0,
            timerAtivo: false,
            historicoStatus: [{ statusId: rule.targetValue, data: new Date().toISOString(), tipoTempo: getTipoTempo(rule.targetValue) }]
          };
          
          newState.ordensServico.push(novaOS);
          newState.contadorOS = novoNumero;
          
          // Vincula a oportunidade à nova OS
          newState.oportunidades = newState.oportunidades.map(o => 
            o.id === opt.id ? { ...o, osId: novaOSId } : o
          );
        }

        const stageLabel = newState.workflowStages.find(s => s.id === rule.targetValue)?.label;
        toast.success(`Sincronizado: Oficina movida para ${stageLabel}`);
      }
    }

    return newState;
  };

  return { processAutomation };
}