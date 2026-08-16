"use client";

import { useState } from 'react';
import { useApp } from '@/contexts/AppContext';
import { 
  Zap, Plus, Trash2, ArrowRightLeft, 
  Settings2, Info, Activity, ShoppingCart, 
  Wrench, Save, X, Edit2, Lock, Unlock, ListChecks
} from 'lucide-react';
import { toast } from 'sonner';
import type { AutomationRule, CheckpointItem } from '@/types/mecanicaflow';

export function WorkflowAutomationTab() {
  const { data, setData } = useApp();
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingRuleId, setEditingRuleId] = useState<string | null>(null);
  
  const [formData, setFormData] = useState<Partial<AutomationRule>>({
    name: '',
    trigger: 'workflow_stage_changed',
    triggerValue: '',
    action: 'move_crm_card',
    targetValue: '',
    active: true,
    isLocked: false,
    checkpoints: []
  });

  const resetForm = () => {
    setFormData({
      name: '',
      trigger: 'workflow_stage_changed',
      triggerValue: '',
      action: 'move_crm_card',
      targetValue: '',
      active: true,
      isLocked: false,
      checkpoints: []
    });
    setEditingRuleId(null);
    setIsFormOpen(false);
  };

  const handleEditRule = (rule: AutomationRule) => {
    setFormData({ ...rule, checkpoints: rule.checkpoints || [] });
    setEditingRuleId(rule.id);
    setIsFormOpen(true);
  };

  const addCheckpoint = () => {
    const label = prompt("Digite a pergunta do checkpoint:");
    if (!label) return;
    const newItem: CheckpointItem = { id: crypto.randomUUID(), label, required: true };
    setFormData(prev => ({ ...prev, checkpoints: [...(prev.checkpoints || []), newItem] }));
  };

  const removeCheckpoint = (id: string) => {
    setFormData(prev => ({ ...prev, checkpoints: (prev.checkpoints || []).filter(cp => cp.id !== id) }));
  };

  const handleSaveRule = () => {
    if (!formData.name || !formData.triggerValue || !formData.targetValue) {
      toast.error("Preencha todos os campos da regra.");
      return;
    }

    setData(prev => {
      const rules = [...prev.automationRules];
      if (editingRuleId) {
        const index = rules.findIndex(r => r.id === editingRuleId);
        if (index !== -1) rules[index] = { ...formData, id: editingRuleId } as AutomationRule;
      } else {
        rules.push({ ...formData, id: `rule_${Date.now()}` } as AutomationRule);
      }
      return { ...prev, automationRules: rules };
    });

    toast.success(editingRuleId ? "Regra atualizada!" : "Nova regra criada!");
    resetForm();
  };

  return (
    <div className="space-y-6 animate-in fade-in duration-500">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="p-2 bg-primary/10 rounded-xl">
            <ArrowRightLeft className="w-5 h-5 text-primary" />
          </div>
          <div>
            <h2 className="text-lg font-black text-foreground">Inteligência de Fluxo</h2>
            <p className="text-xs text-muted-foreground">Regras de sincronia e checkpoints de validação</p>
          </div>
        </div>
        {!isFormOpen && (
          <button onClick={() => setIsFormOpen(true)} className="touch-button flex items-center gap-2 px-4 py-2 bg-primary text-white rounded-xl font-bold text-xs">
            <Plus className="w-4 h-4" /> Criar Nova Regra
          </button>
        )}
      </div>

      {isFormOpen && (
        <div className="bg-card border border-primary/20 rounded-[2rem] p-8 shadow-xl animate-in zoom-in-95 duration-200 space-y-6">
          <div className="flex justify-between items-center">
            <h3 className="font-black text-foreground flex items-center gap-2">
              <Zap className="w-5 h-5 text-primary" /> {editingRuleId ? 'Editar Regra' : 'Configurar Automação'}
            </h3>
            <button onClick={resetForm} className="p-2 hover:bg-secondary rounded-full"><X className="w-5 h-5" /></button>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
            <div className="space-y-6">
              <div className="space-y-1.5">
                <label className="text-[10px] font-black uppercase text-muted-foreground ml-1">Nome da Regra</label>
                <input value={formData.name} onChange={e => setFormData({...formData, name: e.target.value})} placeholder="Ex: Sync - Aguardando Peças" className="w-full bg-secondary border border-border rounded-xl px-4 py-3 text-sm focus:ring-2 ring-primary/20 outline-none" />
              </div>

              <div className="grid grid-cols-1 gap-4">
                <div className="space-y-4 p-5 bg-secondary/30 rounded-2xl border border-border">
                  <p className="text-[11px] font-black text-primary uppercase tracking-widest">1. QUANDO ACONTECER ISSO:</p>
                  <select value={formData.trigger} onChange={e => setFormData({...formData, trigger: e.target.value as 'workflow_stage_changed' | 'crm_stage_changed', triggerValue: ''})} className="w-full bg-card border border-border rounded-lg p-2 text-xs font-bold">
                    <option value="workflow_stage_changed">Painel (Oficina): Entrar na Etapa...</option>
                    <option value="crm_stage_changed">CRM (Vendas): Entrar na Etapa...</option>
                  </select>
                  <select value={formData.triggerValue} onChange={e => setFormData({...formData, triggerValue: e.target.value})} className="w-full bg-card border border-border rounded-lg p-2 text-xs font-bold">
                    <option value="">Selecione a Etapa Gatilho...</option>
                    {formData.trigger === 'workflow_stage_changed' ? data.workflowStages.map(s => <option key={s.id} value={s.id}>{s.label}</option>) : data.crmStages.map(s => <option key={s.id} value={s.id}>{s.label}</option>)}
                  </select>
                </div>

                <div className="space-y-4 p-5 bg-primary/5 rounded-2xl border border-primary/10">
                  <p className="text-[11px] font-black text-primary uppercase tracking-widest">2. ENTÃO FAÇA ISSO:</p>
                  <select value={formData.action} onChange={e => setFormData({...formData, action: e.target.value as 'move_crm_card' | 'move_workflow_card', targetValue: ''})} className="w-full bg-card border border-border rounded-lg p-2 text-xs font-bold">
                    <option value="move_crm_card">Mover card no CRM para...</option>
                    <option value="move_workflow_card">Mover OS no Painel para...</option>
                  </select>
                  <select value={formData.targetValue} onChange={e => setFormData({...formData, targetValue: e.target.value})} className="w-full bg-card border border-border rounded-lg p-2 text-xs font-bold">
                    <option value="">Selecione a Etapa Destino...</option>
                    {formData.action === 'move_crm_card' ? data.crmStages.map(s => <option key={s.id} value={s.id}>{s.label}</option>) : data.workflowStages.map(s => <option key={s.id} value={s.id}>{s.label}</option>)}
                  </select>
                </div>
              </div>
            </div>

            {/* SEÇÃO DE CHECKPOINTS */}
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <label className="text-[10px] font-black uppercase text-muted-foreground ml-1 flex items-center gap-2">
                  <ListChecks className="w-4 h-4 text-primary" /> Checkpoints de Validação
                </label>
                <button type="button" onClick={addCheckpoint} className="text-[10px] font-black text-primary hover:underline uppercase">Adicionar Item</button>
              </div>
              <div className="p-5 bg-card border-2 border-dashed border-border rounded-3xl space-y-2 min-h-[200px]">
                {formData.checkpoints?.map(cp => (
                  <div key={cp.id} className="flex items-center gap-3 p-3 bg-secondary/50 rounded-xl group border border-transparent hover:border-primary/30 transition-all">
                    <div className="w-2 h-2 rounded-full bg-primary" />
                    <span className="text-xs font-bold flex-1">{cp.label}</span>
                    <button type="button" onClick={() => removeCheckpoint(cp.id)} className="p-1 text-muted-foreground hover:text-status-danger opacity-0 group-hover:opacity-100 transition-all"><Trash2 className="w-3.5 h-3.5" /></button>
                  </div>
                ))}
                {(!formData.checkpoints || formData.checkpoints.length === 0) && (
                  <div className="h-full flex flex-col items-center justify-center text-center opacity-40">
                    <ListChecks className="w-8 h-8 mb-2" />
                    <p className="text-[10px] font-bold uppercase">Sem validações</p>
                  </div>
                )}
              </div>
              <div className="flex items-center gap-4">
                <button onClick={() => setFormData({...formData, isLocked: !formData.isLocked})} className={`flex-1 flex items-center justify-center gap-2 px-6 py-3 rounded-xl border-2 transition-all font-bold text-xs ${formData.isLocked ? 'bg-status-danger/10 border-status-danger text-status-danger' : 'bg-secondary border-border text-muted-foreground'}`}>
                  {formData.isLocked ? <Lock className="w-4 h-4" /> : <Unlock className="w-4 h-4" />}
                  {formData.isLocked ? 'FLUXO TRAVADO' : 'FLUXO LIVRE'}
                </button>
              </div>
            </div>
          </div>

          <button onClick={handleSaveRule} className="w-full py-4 bg-primary text-white rounded-2xl font-black shadow-lg shadow-primary/20 hover:scale-[1.01] active:scale-95 transition-all flex items-center justify-center gap-2">
            <Save className="w-5 h-5" /> SALVAR REGRA
          </button>
        </div>
      )}

      {/* SEÇÃO DE RECORRÊNCIA DE NOTIFICAÇÕES DE ATRASOS */}
      <div className="bg-card border border-border rounded-[2rem] p-6 shadow-sm space-y-4">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="p-3 rounded-2xl bg-amber-500/10 text-amber-500 border border-amber-500/20">
              <Activity className="w-5 h-5 animate-pulse" />
            </div>
            <div>
              <h3 className="font-black text-foreground">Alertas Recorrentes de Atrasos & Pedidos de Peças</h3>
              <p className="text-xs text-muted-foreground">Notificações e sinais sonoros que se repetem até que a tarefa ou pedido de peça seja atendido.</p>
            </div>
          </div>

          <div className="flex items-center gap-2 bg-secondary/80 p-1.5 rounded-2xl border border-border">
            {[
              { label: '10 em 10 min', value: 10 },
              { label: '30 em 30 min', value: 30 },
              { label: '15 min', value: 15 },
              { label: 'Desativado', value: 0 }
            ].map(opt => (
              <button
                key={opt.value}
                onClick={() => {
                  setData(prev => ({
                    ...prev,
                    oficinaConfig: {
                      ...prev.oficinaConfig,
                      intervaloNotificacaoAtrasosMinutos: opt.value,
                      notificacaoAtrasosAtiva: opt.value > 0
                    }
                  }));
                  toast.success(opt.value > 0 ? `Alertas configurados para repetir a cada ${opt.label}` : 'Alertas recorrentes desativados.');
                }}
                className={`px-3 py-1.5 rounded-xl text-xs font-black transition-all ${
                  (data.oficinaConfig?.intervaloNotificacaoAtrasosMinutos ?? 10) === opt.value
                    ? 'bg-primary text-white shadow-md'
                    : 'text-muted-foreground hover:bg-card hover:text-foreground'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4">
        {data.automationRules.map((rule) => (
          <div key={rule.id} className={`bg-card border border-border rounded-[2rem] p-6 flex flex-col sm:flex-row items-start sm:items-center gap-6 group hover:border-primary/30 transition-all ${!rule.active && 'opacity-60'}`}>
            <div className={`p-4 rounded-2xl bg-secondary/50 group-hover:bg-primary/10 transition-colors relative`}>
              <Zap className={`w-6 h-6 ${rule.active ? 'text-primary' : 'text-muted-foreground'}`} />
              {rule.checkpoints && rule.checkpoints.length > 0 && (
                <div className="absolute -top-1 -right-1 bg-status-info text-white p-1 rounded-full shadow-sm">
                  <ListChecks className="w-3 h-3" />
                </div>
              )}
            </div>
            <div className="flex-1">
              <h3 className="font-black text-foreground">{rule.name}</h3>
              <div className="flex flex-wrap gap-2 mt-2">
                <span className="text-[9px] font-black uppercase text-muted-foreground bg-secondary px-2 py-1 rounded border">Checkpoints: {rule.checkpoints?.length || 0}</span>
                {rule.isLocked && <span className="text-[9px] font-black uppercase text-status-danger bg-status-danger/5 px-2 py-1 rounded border border-status-danger/20">Fluxo Travado</span>}
              </div>
            </div>
            <div className="flex items-center gap-4">
              <button onClick={() => handleEditRule(rule)} className="p-2 hover:bg-secondary rounded-lg text-muted-foreground hover:text-primary"><Edit2 className="w-4 h-4" /></button>
              <button onClick={() => setData(prev => ({ ...prev, automationRules: prev.automationRules.filter(r => r.id !== rule.id) }))} className="p-2 hover:bg-status-danger/10 text-muted-foreground hover:text-status-danger"><Trash2 className="w-4 h-4" /></button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}