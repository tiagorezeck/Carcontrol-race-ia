"use client";

import { CheckCircle2, Circle } from 'lucide-react';
import type { OrdemServico } from '@/types/mecanicaflow';

interface Props {
  os: OrdemServico;
}

export function OSProcessStepper({ os }: Props) {
  const steps = [
    { 
      label: 'DADOS BÁSICOS', 
      done: true 
    },
    { 
      label: 'CHECK-IN', 
      done: !!os.checkInId 
    },
    { 
      label: 'DIAGNÓSTICO', 
      done: !!os.descricaoDiagnostico && os.descricaoDiagnostico.length > 5 
    },
    { 
      label: 'PLANEJAMENTO', 
      done: os.itens.some(i => i.tipo !== 'peca') 
    },
    { 
      label: 'COTAÇÃO', 
      done: os.itens.some(i => i.tipo === 'peca') && os.itens.filter(i => i.tipo === 'peca').every(i => i.valorUnitario > 0) 
    },
    { 
      label: 'APROVADO', 
      done: os.aprovadoPeloCliente 
    },
    { 
      label: 'PÓS-VENDA', 
      done: os.statusId === 'wf_finalizado' || os.statusId === 'st6' 
    },
  ];

  return (
    <div className="flex flex-wrap items-center gap-x-6 gap-y-3 py-2">
      {steps.map((step, idx) => (
        <div key={idx} className="flex items-center gap-2 transition-all">
          {step.done ? (
            <div className="bg-status-success/10 rounded-full p-0.5">
              <CheckCircle2 className="w-4 h-4 text-status-success" />
            </div>
          ) : (
            <Circle className="w-4 h-4 text-muted-foreground/20" />
          )}
          <span className={`text-[10px] font-black uppercase tracking-tight leading-none ${step.done ? 'text-foreground' : 'text-muted-foreground'}`}>
            {step.label}
          </span>
        </div>
      ))}
    </div>
  );
}