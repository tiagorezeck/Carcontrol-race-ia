"use client";

import { useState } from 'react';
import { 
  Key, Globe, Zap, Info, Save, Plus, Trash2, 
  ShieldCheck, X, Edit2, Code2, Cpu, Car, Cloud, RotateCcw
} from 'lucide-react';
import { useOficinaConfig } from '@/pages/ConfiguracoesPage';
import { GoogleDriveCard } from './GoogleDriveCard';
import { toast } from 'sonner';
import { DEFAULT_AI_MODELS, type CustomAIModel } from '@/types/mecanicaflow';

export function IntegracoesTab() {
  const { config, saveConfig } = useOficinaConfig();
  const [showAddModal, setShowAddModal] = useState(false);
  const [editingModel, setEditingModel] = useState<CustomAIModel | null>(null);

  const [formData, setFormData] = useState<Partial<CustomAIModel>>({
    modelId: '',
    name: '',
    provider: 'google',
    description: '',
    maxOutputTokens: 4096,
    contextWindow: 128000,
  });

  const handleSaveKeys = () => {
    saveConfig(config);
    toast.success("Chaves de API salvas!");
  };

  const handleSaveModel = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.modelId || !formData.name) {
      toast.error("ID do Modelo e Nome são obrigatórios.");
      return;
    }

    const currentModels = config.aiModels || [];
    let updatedModels;

    if (editingModel) {
      updatedModels = currentModels.map(m => 
        m.id === editingModel.id ? { ...editingModel, ...formData } : m
      );
    } else {
      const newModel: CustomAIModel = {
        ...formData,
        id: crypto.randomUUID(),
        isActive: currentModels.length === 0,
      } as CustomAIModel;
      updatedModels = [...currentModels, newModel];
    }

    saveConfig({ ...config, aiModels: updatedModels });
    toast.success(editingModel ? "Modelo atualizado!" : "Modelo adicionado!");
    resetForm();
  };

  const resetForm = () => {
    setFormData({ modelId: '', name: '', provider: 'google', description: '', maxOutputTokens: 4096, contextWindow: 128000 });
    setEditingModel(null);
    setShowAddModal(false);
  };

  const deleteModel = (id: string) => {
    if (confirm("Remover este modelo?")) {
      saveConfig({ ...config, aiModels: (config.aiModels || []).filter(m => m.id !== id) });
      toast.success("Modelo removido.");
    }
  };

  const toggleActive = (id: string) => {
    saveConfig({ ...config, aiModels: (config.aiModels || []).map(m => ({ ...m, isActive: m.id === id })) });
    toast.success("Modelo padrão alterado.");
  };

  const handleResetDefaultModels = () => {
    if (confirm("Deseja restaurar os modelos padrão da Google com o Gemini 3.8 Flash como principal?")) {
      saveConfig({ ...config, aiModels: DEFAULT_AI_MODELS });
      toast.success("Modelos Gemini 3.8 restaurados com sucesso!");
    }
  };

  return (
    <div className="space-y-10 animate-in fade-in duration-500">
      {/* SEÇÃO 1: BANCO DE DADOS & CHECKPOINTS NO GOOGLE DRIVE */}
      <section className="space-y-4">
        <GoogleDriveCard />
      </section>

      {/* SEÇÃO 2: CHAVES DE API */}
      <section className="space-y-6">
        <div className="flex items-center gap-3">
          <div className="p-2 bg-primary/10 rounded-lg">
            <Key className="w-5 h-5 text-primary" />
          </div>
          <div>
            <h2 className="text-lg font-black text-foreground">Conectores e Chaves</h2>
            <p className="text-xs text-muted-foreground">Chaves de acesso para serviços externos</p>
          </div>
        </div>

        <div className="bg-card border border-border rounded-[2rem] p-8 shadow-sm space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
            {/* CARD STATUS NATIVO: PLACAS */}
            <div className="p-4 bg-emerald-500/10 border border-emerald-500/20 rounded-2xl flex flex-col justify-between space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-black uppercase text-emerald-600 dark:text-emerald-400">API Placas (Nativa)</span>
                <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span>
              </div>
              <div className="flex items-center gap-2 text-foreground font-black text-xs">
                <Car className="w-4 h-4 text-emerald-500" />
                <span>Busca Automática Ativa</span>
              </div>
              <p className="text-[9px] text-muted-foreground">Serviço nativo integrado. Não requer chave externa.</p>
            </div>

            {/* CARD STATUS NATIVO: PEÇAS */}
            <div className="p-4 bg-blue-500/10 border border-blue-500/20 rounded-2xl flex flex-col justify-between space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-black uppercase text-blue-600 dark:text-blue-400">Catálogo Peças (Nativo)</span>
                <span className="w-2 h-2 rounded-full bg-blue-500 animate-pulse"></span>
              </div>
              <div className="flex items-center gap-2 text-foreground font-black text-xs">
                <Zap className="w-4 h-4 text-blue-500" />
                <span>Identificação Nativa</span>
              </div>
              <p className="text-[9px] text-muted-foreground">Catálogo e IA de autopeças pré-instalados.</p>
            </div>

            {/* CHAVE GOOGLE GEMINI */}
            <div className="space-y-2">
              <label className="text-[10px] font-black uppercase text-muted-foreground ml-1 flex items-center justify-between">
                <span>Google Gemini API</span>
                <span className="text-[9px] font-bold text-emerald-500">Nativo Google</span>
              </label>
              <div className="relative group">
                <Key className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground group-focus-within:text-primary" />
                <input 
                  type="password"
                  value={config.geminiApiKey || ''} 
                  onChange={e => saveConfig({...config, geminiApiKey: e.target.value})}
                  className="w-full pl-10 pr-4 py-3 bg-secondary/50 border border-border rounded-2xl text-sm font-mono focus:ring-2 ring-primary/20 outline-none"
                  placeholder="Chave opcional (Padrão: Nativa)"
                />
              </div>
              <p className="text-[9px] text-muted-foreground ml-1">Pre-configurado nativamente. Insira apenas para override.</p>
            </div>

            {/* CHAVE OPENROUTER */}
            <div className="space-y-2">
              <label className="text-[10px] font-black uppercase text-muted-foreground ml-1">OpenRouter API</label>
              <div className="relative group">
                <Key className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground group-focus-within:text-primary" />
                <input 
                  type="password"
                  value={config.openRouterApiKey || ''} 
                  onChange={e => saveConfig({...config, openRouterApiKey: e.target.value})}
                  className="w-full pl-10 pr-4 py-3 bg-secondary/50 border border-border rounded-2xl text-sm font-mono focus:ring-2 ring-primary/20 outline-none"
                  placeholder="sk-or-v1-..."
                />
              </div>
              <p className="text-[9px] text-muted-foreground ml-1">Para modelos alternativos (Claude, GPT-4, Llama).</p>
            </div>
          </div>

          <div className="flex justify-end pt-2">
             <button onClick={handleSaveKeys} className="px-6 py-3 bg-primary text-white rounded-xl text-xs font-black shadow-lg hover:brightness-110 transition-all flex items-center gap-2">
               <Save className="w-4 h-4" /> SALVAR CHAVES
             </button>
          </div>
        </div>
      </section>

      {/* SEÇÃO 2: MODELOS DE IA */}
      <section className="space-y-6">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-primary/10 rounded-lg">
              <Cpu className="w-5 h-5 text-primary" />
            </div>
            <div>
              <h2 className="text-lg font-black text-foreground">Inteligência AI (LLMs)</h2>
              <p className="text-xs text-muted-foreground">Configure os modelos que farão a busca inteligente</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button 
              onClick={handleResetDefaultModels}
              className="touch-button flex items-center gap-1.5 px-3 py-2 bg-secondary text-foreground hover:bg-secondary/80 rounded-xl font-bold text-xs transition-all"
              title="Restaurar lista de modelos padrão do Google Gemini 3.8"
            >
              <RotateCcw className="w-3.5 h-3.5 text-primary" /> Restaurar Gemini 3.8
            </button>
            <button 
              onClick={() => setShowAddModal(true)}
              className="touch-button flex items-center gap-2 px-4 py-2 bg-primary text-white rounded-xl font-bold text-xs"
            >
              <Plus className="w-4 h-4" /> Novo Modelo
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4">
          {(config.aiModels || []).map((model) => (
            <div key={model.id} className={`bg-card border-2 rounded-[2rem] p-6 flex flex-col sm:flex-row items-center gap-6 transition-all ${model.isActive ? 'border-primary ring-4 ring-primary/5' : 'border-border'}`}>
              <div className={`p-4 rounded-2xl ${model.isActive ? 'bg-primary text-white' : 'bg-secondary text-muted-foreground'}`}>
                <Zap className="w-6 h-6" />
              </div>
              
              <div className="flex-1 text-center sm:text-left">
                <div className="flex items-center gap-2 justify-center sm:justify-start">
                  <h3 className="font-black text-foreground">{model.name}</h3>
                  <span className={`text-[8px] font-black uppercase px-1.5 py-0.5 rounded border ${model.provider === 'openrouter' ? 'bg-purple-500/10 text-purple-500 border-purple-500/20' : 'bg-blue-500/10 text-blue-500 border-blue-500/20'}`}>
                    {model.provider}
                  </span>
                  <span className="text-[10px] font-mono text-muted-foreground">{model.modelId}</span>
                </div>
                <p className="text-[10px] text-muted-foreground mt-1">{model.description}</p>
              </div>

              <div className="flex items-center gap-2">
                {!model.isActive && <button onClick={() => toggleActive(model.id)} className="px-4 py-2 bg-secondary text-foreground rounded-xl text-[10px] font-black uppercase hover:bg-primary hover:text-white transition-all">USAR ESTE</button>}
                <button onClick={() => { setEditingModel(model); setFormData(model); setShowAddModal(true); }} className="p-2 hover:bg-secondary rounded-lg text-muted-foreground"><Edit2 className="w-4 h-4" /></button>
                <button onClick={() => deleteModel(model.id)} className="p-2 hover:bg-status-danger/10 text-muted-foreground hover:text-status-danger"><Trash2 className="w-4 h-4" /></button>
              </div>
            </div>
          ))}

          {(!config.aiModels || config.aiModels.length === 0) && (
            <div className="text-center py-12 bg-secondary/20 rounded-[2rem] border-2 border-dashed border-border opacity-50">
               <p className="text-xs font-bold text-muted-foreground uppercase">Nenhum modelo customizado</p>
            </div>
          )}
        </div>
      </section>

      {showAddModal && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-background/80 backdrop-blur-sm">
          <div className="bg-card border border-border rounded-[2rem] shadow-2xl w-full max-w-md overflow-hidden animate-in zoom-in-95 duration-200">
            <div className="p-6 border-b border-border flex items-center justify-between bg-secondary/20">
              <h3 className="text-sm font-black text-foreground uppercase tracking-widest">Configurar Modelo AI</h3>
              <button onClick={resetForm} className="p-1 hover:bg-secondary rounded-lg"><X className="w-5 h-5" /></button>
            </div>
            
            <form onSubmit={handleSaveModel} className="p-6 space-y-4">
               <div className="space-y-1.5">
                  <label className="text-[10px] font-black uppercase text-muted-foreground ml-1">Provedor</label>
                  <select 
                    value={formData.provider}
                    onChange={e => setFormData({...formData, provider: e.target.value as 'google' | 'openrouter'})}
                    className="w-full bg-secondary border border-border rounded-xl px-4 py-2.5 text-sm font-bold outline-none"
                  >
                    <option value="google">Google Gemini</option>
                    <option value="openrouter">OpenRouter (Claude, GPT, Llama)</option>
                  </select>
               </div>

               <div className="space-y-1.5">
                  <label className="text-[10px] font-black uppercase text-muted-foreground ml-1">Model ID*</label>
                  <input 
                    required
                    value={formData.modelId}
                    onChange={e => setFormData({...formData, modelId: e.target.value})}
                    placeholder={formData.provider === 'google' ? "ex: gemini-3.8-flash" : "ex: anthropic/claude-3-opus"}
                    className="w-full bg-secondary border border-border rounded-xl px-4 py-2.5 text-sm font-mono focus:ring-2 ring-primary/20 outline-none"
                  />
               </div>

               <div className="space-y-1.5">
                  <label className="text-[10px] font-black uppercase text-muted-foreground ml-1">Nome de Exibição*</label>
                  <input 
                    required
                    value={formData.name}
                    onChange={e => setFormData({...formData, name: e.target.value})}
                    className="w-full bg-secondary border border-border rounded-xl px-4 py-2.5 text-sm focus:ring-2 ring-primary/20 outline-none"
                  />
               </div>

               <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <label className="text-[10px] font-black uppercase text-muted-foreground ml-1">Max Tokens</label>
                    <input type="number" value={formData.maxOutputTokens} onChange={e => setFormData({...formData, maxOutputTokens: Number(e.target.value)})} className="w-full bg-secondary border border-border rounded-xl px-4 py-2.5 text-sm font-mono outline-none" />
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-[10px] font-black uppercase text-muted-foreground ml-1">Context Window</label>
                    <input type="number" value={formData.contextWindow} onChange={e => setFormData({...formData, contextWindow: Number(e.target.value)})} className="w-full bg-secondary border border-border rounded-xl px-4 py-2.5 text-sm font-mono outline-none" />
                  </div>
               </div>

               <div className="flex gap-3 pt-4">
                  <button type="button" onClick={resetForm} className="flex-1 py-3 bg-secondary text-muted-foreground rounded-xl text-xs font-bold">Cancelar</button>
                  <button type="submit" className="flex-1 py-3 bg-primary text-white rounded-xl text-xs font-black shadow-lg">ADICIONAR</button>
               </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}