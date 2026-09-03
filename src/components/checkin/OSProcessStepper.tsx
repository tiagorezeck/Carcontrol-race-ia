"use client";

import { CheckCircle2, Circle, AlertCircle, XCircle } from 'lucide-react';
import type { OrdemServico } from '@/types/mecanicaflow';

interface Props {
  os: OrdemServico;
}

export function OSProcessStepper({ os }: Props) {
  const isFinalizado = os.statusId === 'wf_finalizado' || os.statusId === 'st6' || os.statusId === 'wf_entregue';
  const isCancelado = os.statusId === 'wf_cancelado' || os.statusId === 'st7';
  const isExecucao = os.statusId === 'wf_em_execucao' || os.statusId === 'st4';
  const isStandBy = os.statusId === 'wf_aguardando_peca' || os.statusId === 'st5' || os.statusId === 'wf_retorno';

  const steps = [
    { 
      label: 'CADASTRO', 
      done: true 
    },
    { 
      label: 'CHECK-IN', 
      done: !!os.checkInId || isExecucao || isFinalizado 
    },
    { 
      label: 'DIAGNÓSTICO', 
      done: (!!os.descricaoDiagnostico && os.descricaoDiagnostico.length > 5) || isExecucao || isFinalizado 
    },
    { 
      label: 'COTAÇÃO', 
      done: os.cotacaoAprovadaGestor || (os.itens.some(i => i.tipo === 'peca') && os.itens.filter(i => i.tipo === 'peca').every(i => (i.valorCusto || 0) > 0 || (i.valorUnitario || 0) > 0)) || isExecucao || isFinalizado 
    },
    { 
      label: 'APROVADO', 
      done: !!os.aprovadoPeloCliente || isExecucao || isFinalizado 
    },
    { 
      label: 'ROTEIRO', 
      done: os.itens.some(i => i.tipo !== 'peca' && (i.tasks?.length || 0) > 0) || isExecucao || isFinalizado 
    },
    { 
      label: 'EXECUÇÃO', 
      done: isExecucao || isFinalizado 
    },
    { 
      label: 'STAND BY', 
      done: isStandBy,
      isWarning: isStandBy
    },
    { 
      label: 'FINALIZADO', 
      done: isFinalizado 
    },
    { 
      label: 'CANCELADO', 
      done: isCancelado,
      isDanger: isCancelado
    },
    { 
      label: 'PÓS VENDAS', 
      done: !!os.posVendaAtivo || (isFinalizado && !!os.dtEntregue) 
    },
  ];

  return (
    <div className="flex flex-wrap items-center gap-x-3.5 gap-y-1.5 py-1">
      {steps.map((step, idx) => (
        <div key={idx} className="flex items-center gap-1 transition-all">
          {step.isDanger && step.done ? (
            <XCircle className="w-3.5 h-3.5 text-status-danger shrink-0" />
          ) : step.isWarning && step.done ? (
            <AlertCircle className="w-3.5 h-3.5 text-status-warning shrink-0" />
          ) : step.done ? (
            <CheckCircle2 className="w-3.5 h-3.5 text-status-success shrink-0" />
          ) : (
            <Circle className="w-3.5 h-3.5 text-muted-foreground/30 shrink-0" />
          )}
          <span className={`text-[9px] font-black uppercase tracking-tight leading-none whitespace-nowrap ${
            step.isDanger && step.done
              ? 'text-status-danger'
              : step.isWarning && step.done
              ? 'text-status-warning'
              : step.done 
              ? 'text-foreground' 
              : 'text-muted-foreground/50'
          }`}>
            {step.label}
          </span>
        </div>
      ))}
    </div>
  );
}
