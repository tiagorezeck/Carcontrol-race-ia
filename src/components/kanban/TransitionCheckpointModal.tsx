"use client";

import { useState } from 'react';
import { X, CheckCircle2, AlertCircle, ArrowRight } from 'lucide-react';
import type { AutomationRule, CheckpointItem } from '@/types/mecanicaflow';

interface Props {
  rule: AutomationRule;
  onConfirm: () => void;
  onCancel: () => void;
}

export function TransitionCheckpointModal({ rule, onConfirm, onCancel }: Props) {
  const [checkedItems, setCheckedItems] = useState<string[]>([]);
  const checkpoints = rule.checkpoints || [];

  const toggleItem = (id: string) => {
    setCheckedItems(prev => 
      prev.includes(id) ? prev.filter(i => i !== id) : [...prev, id]
    );
  };

  const isComplete = checkpoints.every(cp => !cp.required || checkedItems.includes(cp.id));

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-background/80 backdrop-blur-md">
      <div className="bg-card border-2 border-primary/20 rounded-[2.5rem] shadow-2xl w-full max-w-md overflow-hidden animate-in zoom-in-95 duration-200">
        <div className="p-8 border-b border-border bg-secondary/10">
          <div className="flex items-center gap-3 mb-2">
            <div className="p-2 bg-primary/10 rounded-xl">
              <AlertCircle className="w-6 h-6 text-primary" />
            </div>
            <h2 className="text-xl font-black text-foreground uppercase tracking-tight">Checkpoint Obrigatório</h2>
          </div>
          <p className="text-sm text-muted-foreground leading-relaxed">
            Para mover para <strong>{rule.name.split(':').pop()}</strong>, confirme os itens abaixo:
          </p>
        </div>

        <div className="p-8 space-y-3">
          {checkpoints.map((item) => (
            <button
              key={item.id}
              onClick={() => toggleItem(item.id)}
              className={`w-full flex items-center gap-4 p-4 rounded-2xl border-2 transition-all text-left ${
                checkedItems.includes(item.id)
                  ? 'border-status-success bg-status-success/5'
                  : 'border-border bg-secondary/30 hover:border-primary/30'
              }`}
            >
              <div className={`w-6 h-6 rounded-lg border-2 flex items-center justify-center transition-all ${
                checkedItems.includes(item.id) ? 'bg-status-success border-status-success text-white' : 'border-border bg-card'
              }`}>
                {checkedItems.includes(item.id) && <CheckCircle2 className="w-4 h-4" />}
              </div>
              <span className={`text-sm font-bold ${checkedItems.includes(item.id) ? 'text-foreground' : 'text-muted-foreground'}`}>
                {item.label}
              </span>
            </button>
          ))}
        </div>

        <div className="p-6 bg-secondary/10 flex gap-3">
          <button 
            onClick={onCancel}
            className="flex-1 py-4 bg-secondary text-muted-foreground rounded-2xl font-black text-xs uppercase tracking-widest hover:text-foreground"
          >
            Cancelar
          </button>
          <button 
            disabled={!isComplete}
            onClick={onConfirm}
            className="flex-[2] py-4 bg-primary text-white rounded-2xl font-black text-xs uppercase tracking-widest shadow-lg shadow-primary/20 hover:scale-[1.02] active:scale-95 transition-all flex items-center justify-center gap-2 disabled:opacity-40 disabled:cursor-not-allowed"
          >
            Confirmar e Mover <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );
}