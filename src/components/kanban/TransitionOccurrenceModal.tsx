"use client";

import { useState } from 'react';
import { X, MessageSquare, ArrowRight, History } from 'lucide-react';
import type { StatusOS } from '@/types/mecanicaflow';

interface Props {
  stageId: string;
  stageLabel: string;
  osNumero: number;
  onConfirm: (relato: string) => void;
  onCancel: () => void;
}

export function TransitionOccurrenceModal({ stageId, stageLabel, osNumero, onConfirm, onCancel }: Props) {
  const [relato, setRelato] = useState('');

  const isAndamento = ['wf_execucao', 'wf_testes'].includes(stageId);
  const isConcluido = stageId === 'wf_finalizado' || stageId === 'st6';

  const getSubTitle = () => {
    if (isConcluido) return "Finalizando o serviço definitivamente.";
    if (isAndamento) return "Descreva o que será iniciado agora.";
    return "O carro ficará parado. Registre o motivo ou observação.";
  };

  return (
    <div className="fixed inset-0 z-[110] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
      <div className="bg-card border-2 border-primary/20 rounded-[2.5rem] shadow-2xl w-full max-w-md overflow-hidden animate-in zoom-in-95 duration-200">
        <div className="p-8 border-b border-border bg-secondary/10">
          <div className="flex items-center gap-3 mb-2">
            <div className="p-2 bg-primary/10 rounded-xl">
              <History className="w-6 h-6 text-primary" />
            </div>
            <h2 className="text-xl font-black text-foreground uppercase tracking-tight">OS #{osNumero} ➜ {stageLabel}</h2>
          </div>
          <p className="text-sm text-muted-foreground font-bold uppercase tracking-widest text-[10px]">
            {getSubTitle()}
          </p>
        </div>

        <div className="p-8 space-y-6">
          <div className="space-y-2">
            <label className="text-[10px] font-black uppercase text-muted-foreground ml-1">Relato de Ocorrência (Obrigatório)</label>
            <div className="relative group">
              <MessageSquare className="absolute left-4 top-4 w-4 h-4 text-muted-foreground group-focus-within:text-primary transition-colors" />
              <textarea 
                autoFocus
                required
                value={relato}
                onChange={e => setRelato(e.target.value)}
                placeholder="Ex: Iniciando troca de suspensão dianteira..."
                className="w-full pl-11 pr-4 py-4 bg-secondary/50 border border-border rounded-2xl text-sm focus:ring-2 ring-primary/20 outline-none min-h-[120px] resize-none"
              />
            </div>
          </div>

          <div className="flex gap-3">
            <button 
              onClick={onCancel}
              className="flex-1 py-4 bg-secondary text-muted-foreground rounded-2xl font-black text-xs uppercase tracking-widest hover:text-foreground transition-all"
            >
              Cancelar
            </button>
            <button 
              disabled={!relato.trim()}
              onClick={() => onConfirm(relato)}
              className="flex-[2] py-4 bg-primary text-white rounded-2xl font-black text-xs uppercase tracking-widest shadow-lg shadow-primary/20 hover:scale-[1.02] active:scale-95 transition-all flex items-center justify-center gap-2 disabled:opacity-40"
            >
              Confirmar Checkpoint <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}