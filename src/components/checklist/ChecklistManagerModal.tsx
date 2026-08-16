import React, { useState } from 'react';
import { 
  X, Plus, Trash2, Edit3, FolderPlus, Layers, CheckCircle2, 
  Wrench, Package, Clock, Copy, Sparkles, AlertCircle, Save, ArrowLeft, ChevronRight, Check
} from 'lucide-react';
import { useApp } from '@/contexts/AppContext';
import { DEFAULT_CHECKLIST_TEMPLATES } from '@/data/defaultChecklists';
import type { TemplateChecklist, ItemTemplateChecklist } from '@/types/mecanicaflow';
import { toast } from 'sonner';

interface ChecklistManagerModalProps {
  isOpen?: boolean;
  onClose?: () => void;
  embedded?: boolean;
}

export function ChecklistManagerModal({ isOpen = true, onClose, embedded = false }: ChecklistManagerModalProps) {
  const { data, setData } = useApp();

  // Lista de modelos no estado global (ou fallback para os padrão)
  const templates = (data.templatesChecklist && data.templatesChecklist.length > 0)
    ? data.templatesChecklist
    : DEFAULT_CHECKLIST_TEMPLATES;

  const [selectedTemplateId, setSelectedTemplateId] = useState<string>(
    templates[0]?.id || 'tpl_revisao_geral'
  );

  const activeTemplate = templates.find(t => t.id === selectedTemplateId) || templates[0];

  // Estados de edição de área/grupo
  const [newGrupoNome, setNewGrupoNome] = useState('');
  const [editingGrupo, setEditingGrupo] = useState<{ original: string; current: string } | null>(null);

  // Estados de edição de item
  const [itemModalOpen, setItemModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<ItemTemplateChecklist | null>(null);

  // Formulário de Item
  const [itemForm, setItemForm] = useState({
    nome: '',
    grupo: '',
    servicoNome: '',
    pecaAssociadaNome: '',
    tempoPadrao: 1.0
  });

  // Estado de criação de novo modelo
  const [newTemplateModalOpen, setNewTemplateModalOpen] = useState(false);
  const [newTemplateName, setNewTemplateName] = useState('');
  const [newTemplateDesc, setNewTemplateDesc] = useState('');

  if ((!isOpen && !embedded) || !activeTemplate) return null;

  // Atualizar lista global de modelos
  const handleSaveTemplatesList = (newTemplates: TemplateChecklist[]) => {
    setData(prev => ({
      ...prev,
      templatesChecklist: newTemplates
    }));
  };

  // --- AÇÕES DO MODELO ---
  const handleCreateNewTemplate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTemplateName.trim()) {
      toast.error('Informe o nome do modelo de checklist');
      return;
    }

    const newTpl: TemplateChecklist = {
      id: `tpl_custom_${Date.now()}`,
      nome: newTemplateName.trim(),
      descricao: newTemplateDesc.trim() || 'Modelo de inspeção personalizado.',
      ativo: true,
      grupos: ['Geral'],
      itens: [
        {
          id: `item_${Date.now()}_1`,
          nome: 'Item Inicial de Exemplo',
          grupo: 'Geral',
          ordem: 1,
          servicoNome: 'Serviço Exemplo',
          pecaAssociadaNome: 'Peça Exemplo',
          tempoPadrao: 1.0
        }
      ]
    };

    const updated = [...templates, newTpl];
    handleSaveTemplatesList(updated);
    setSelectedTemplateId(newTpl.id);
    setNewTemplateName('');
    setNewTemplateDesc('');
    setNewTemplateModalOpen(false);
    toast.success('Novo modelo de checklist criado!');
  };

  const handleDuplicateTemplate = () => {
    const dup: TemplateChecklist = {
      ...activeTemplate,
      id: `tpl_dup_${Date.now()}`,
      nome: `${activeTemplate.nome} (Cópia)`,
      itens: activeTemplate.itens.map(i => ({
        ...i,
        id: `item_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`
      }))
    };

    const updated = [...templates, dup];
    handleSaveTemplatesList(updated);
    setSelectedTemplateId(dup.id);
    toast.success('Modelo duplicado com sucesso!');
  };

  const handleDeleteTemplate = () => {
    if (templates.length <= 1) {
      toast.error('Você deve ter pelo menos um modelo de checklist.');
      return;
    }

    if (!confirm(`Deseja realmente excluir o modelo "${activeTemplate.nome}"?`)) return;

    const updated = templates.filter(t => t.id !== activeTemplate.id);
    handleSaveTemplatesList(updated);
    setSelectedTemplateId(updated[0].id);
    toast.success('Modelo removido com sucesso!');
  };

  // --- AÇÕES DE ÁREA / GRUPO ---
  const handleAddGrupo = (e: React.FormEvent) => {
    e.preventDefault();
    const nomeLimpo = newGrupoNome.trim();
    if (!nomeLimpo) {
      toast.error('Digite o nome da área/grupo');
      return;
    }

    if (activeTemplate.grupos.some(g => g.toLowerCase() === nomeLimpo.toLowerCase())) {
      toast.error('Já existe uma área com este nome.');
      return;
    }

    const updatedTemplate: TemplateChecklist = {
      ...activeTemplate,
      grupos: [...activeTemplate.grupos, nomeLimpo]
    };

    const updatedList = templates.map(t => t.id === activeTemplate.id ? updatedTemplate : t);
    handleSaveTemplatesList(updatedList);
    setNewGrupoNome('');
    toast.success(`Área "${nomeLimpo}" adicionada!`);
  };

  const handleRenameGrupo = (originalNome: string, novoNome: string) => {
    const nLimpo = novoNome.trim();
    if (!nLimpo || nLimpo === originalNome) {
      setEditingGrupo(null);
      return;
    }

    const updatedGrupos = activeTemplate.grupos.map(g => g === originalNome ? nLimpo : g);
    const updatedItens = activeTemplate.itens.map(item => 
      item.grupo === originalNome ? { ...item, grupo: nLimpo } : item
    );

    const updatedTemplate: TemplateChecklist = {
      ...activeTemplate,
      grupos: updatedGrupos,
      itens: updatedItens
    };

    const updatedList = templates.map(t => t.id === activeTemplate.id ? updatedTemplate : t);
    handleSaveTemplatesList(updatedList);
    setEditingGrupo(null);
    toast.success(`Área renomeada para "${nLimpo}"!`);
  };

  const handleDeleteGrupo = (grupoNome: string) => {
    const itensNoGrupo = activeTemplate.itens.filter(i => i.grupo === grupoNome);
    
    if (itensNoGrupo.length > 0) {
      if (!confirm(`A área "${grupoNome}" possui ${itensNoGrupo.length} item(ns). Excluir a área apagará também esses itens. Continuar?`)) {
        return;
      }
    }

    const updatedGrupos = activeTemplate.grupos.filter(g => g !== grupoNome);
    const updatedItens = activeTemplate.itens.filter(i => i.grupo !== grupoNome);

    const updatedTemplate: TemplateChecklist = {
      ...activeTemplate,
      grupos: updatedGrupos,
      itens: updatedItens
    };

    const updatedList = templates.map(t => t.id === activeTemplate.id ? updatedTemplate : t);
    handleSaveTemplatesList(updatedList);
    toast.success(`Área "${grupoNome}" removida.`);
  };

  // --- AÇÕES DE ITEM ---
  const handleOpenNewItemModal = (grupoNome: string) => {
    setEditingItem(null);
    setItemForm({
      nome: '',
      grupo: grupoNome,
      servicoNome: '',
      pecaAssociadaNome: '',
      tempoPadrao: 1.0
    });
    setItemModalOpen(true);
  };

  const handleOpenEditItemModal = (item: ItemTemplateChecklist) => {
    setEditingItem(item);
    setItemForm({
      nome: item.nome,
      grupo: item.grupo,
      servicoNome: item.servicoNome || '',
      pecaAssociadaNome: item.pecaAssociadaNome || '',
      tempoPadrao: item.tempoPadrao || 1.0
    });
    setItemModalOpen(true);
  };

  const handleSaveItem = (e: React.FormEvent) => {
    e.preventDefault();
    if (!itemForm.nome.trim()) {
      toast.error('Informe o nome do item de inspeção.');
      return;
    }
    if (!itemForm.grupo) {
      toast.error('Selecione uma área/grupo para este item.');
      return;
    }

    let updatedItens: ItemTemplateChecklist[] = [];

    if (editingItem) {
      // Editar
      updatedItens = activeTemplate.itens.map(i => {
        if (i.id === editingItem.id) {
          return {
            ...i,
            nome: itemForm.nome.trim(),
            grupo: itemForm.grupo,
            servicoNome: itemForm.servicoNome.trim() || undefined,
            pecaAssociadaNome: itemForm.pecaAssociadaNome.trim() || undefined,
            tempoPadrao: Number(itemForm.tempoPadrao) || 1.0
          };
        }
        return i;
      });
      toast.success('Item atualizado com sucesso!');
    } else {
      // Criar Novo
      const novoItem: ItemTemplateChecklist = {
        id: `item_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
        nome: itemForm.nome.trim(),
        grupo: itemForm.grupo,
        ordem: activeTemplate.itens.length + 1,
        servicoNome: itemForm.servicoNome.trim() || undefined,
        pecaAssociadaNome: itemForm.pecaAssociadaNome.trim() || undefined,
        tempoPadrao: Number(itemForm.tempoPadrao) || 1.0
      };
      updatedItens = [...activeTemplate.itens, novoItem];
      toast.success('Novo item adicionado à área!');
    }

    // Garantir que a área exista na lista de grupos do template
    const updatedGrupos = [...activeTemplate.grupos];
    if (!updatedGrupos.includes(itemForm.grupo)) {
      updatedGrupos.push(itemForm.grupo);
    }

    const updatedTemplate: TemplateChecklist = {
      ...activeTemplate,
      grupos: updatedGrupos,
      itens: updatedItens
    };

    const updatedList = templates.map(t => t.id === activeTemplate.id ? updatedTemplate : t);
    handleSaveTemplatesList(updatedList);
    setItemModalOpen(false);
  };

  const handleDeleteItem = (itemId: string, itemNome: string) => {
    if (!confirm(`Excluir o item "${itemNome}"?`)) return;

    const updatedItens = activeTemplate.itens.filter(i => i.id !== itemId);
    const updatedTemplate: TemplateChecklist = {
      ...activeTemplate,
      itens: updatedItens
    };

    const updatedList = templates.map(t => t.id === activeTemplate.id ? updatedTemplate : t);
    handleSaveTemplatesList(updatedList);
    toast.success('Item removido.');
  };

  const editorContent = (
    <div className={`bg-card ${embedded ? 'border border-border rounded-3xl shadow-sm' : 'border-2 border-primary/20 rounded-3xl shadow-2xl w-full max-w-6xl my-auto'} overflow-hidden flex flex-col`}>
      
      {/* CABEÇALHO */}
      <div className="p-4 sm:p-5 bg-card border-b border-border flex items-center justify-between flex-wrap gap-3 sticky top-0 z-20 backdrop-blur-md">
        <div className="flex items-center gap-3">
          <div className="p-2.5 bg-primary/10 text-primary rounded-2xl">
            <Layers className="w-6 h-6" />
          </div>
          <div>
            <h2 className="text-base font-black text-foreground uppercase tracking-tight flex items-center gap-2">
              Modelos de Checklist e Inspeção Digital
            </h2>
            <p className="text-xs text-muted-foreground">
              Adicione e remova áreas (grupos) e cadastre itens de inspeção por sistema do veículo.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={() => setNewTemplateModalOpen(true)}
            className="px-3.5 py-2 bg-primary text-white hover:bg-primary/90 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer shadow-sm"
          >
            <Plus className="w-4 h-4" />
            <span>Novo Modelo</span>
          </button>

          {!embedded && onClose && (
            <button
              onClick={onClose}
              className="p-2 hover:bg-secondary rounded-xl transition-colors text-muted-foreground hover:text-foreground cursor-pointer"
              title="Fechar"
            >
              <X className="w-5 h-5" />
            </button>
          )}
        </div>
      </div>

        {/* BARRA DE SELEÇÃO E GERENCIAMENTO DE MODELOS */}
        <div className="p-4 bg-secondary/20 border-b border-border space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex-1 min-w-[240px]">
              <label className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider block mb-1">
                Selecione o Modelo para Editar:
              </label>
              <select
                value={selectedTemplateId}
                onChange={e => setSelectedTemplateId(e.target.value)}
                className="w-full bg-card border border-border rounded-xl px-3 py-2 text-xs font-bold text-foreground outline-none focus:ring-2 ring-primary/40"
              >
                {templates.map(tpl => (
                  <option key={tpl.id} value={tpl.id}>
                    {tpl.nome} ({tpl.itens.length} itens - {tpl.grupos.length} áreas)
                  </option>
                ))}
              </select>
            </div>

            <div className="flex items-center gap-2 self-end sm:self-auto">
              <button
                onClick={handleDuplicateTemplate}
                className="px-3 py-2 bg-card hover:bg-secondary border border-border rounded-xl text-xs font-bold text-foreground transition-all flex items-center gap-1.5 cursor-pointer"
                title="Duplicar este modelo"
              >
                <Copy className="w-3.5 h-3.5 text-muted-foreground" />
                <span>Duplicar</span>
              </button>

              <button
                onClick={handleDeleteTemplate}
                className="px-3 py-2 bg-rose-500/10 hover:bg-rose-500/20 text-rose-600 border border-rose-500/30 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer"
                title="Excluir este modelo"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Excluir</span>
              </button>
            </div>
          </div>

          <p className="text-xs text-muted-foreground italic">
            {activeTemplate.descricao}
          </p>
        </div>

        {/* ÁREA DE CONTEÚDO PRINCIPAL (ÁREAS & ITENS) */}
        <div className="p-4 sm:p-6 bg-secondary/10 space-y-6 pb-12">
          
          {/* PAINEL PARA ADICIONAR NOVA ÁREA/GRUPO */}
          <div className="bg-card border border-primary/20 rounded-2xl p-4 shadow-2xs">
            <form onSubmit={handleAddGrupo} className="flex flex-col sm:flex-row items-center gap-3">
              <div className="flex items-center gap-2 text-primary font-bold text-xs uppercase tracking-wider shrink-0">
                <FolderPlus className="w-4 h-4" />
                <span>Nova Área / Sistema:</span>
              </div>
              <input
                type="text"
                value={newGrupoNome}
                onChange={e => setNewGrupoNome(e.target.value)}
                placeholder="Ex: Ar Condicionado, Câmbio e Transmissão, Escapamento..."
                className="flex-1 bg-secondary/30 border border-border rounded-xl px-3.5 py-2 text-xs text-foreground outline-none focus:ring-2 ring-primary/40 w-full"
              />
              <button
                type="submit"
                className="w-full sm:w-auto px-4 py-2 bg-primary text-white rounded-xl text-xs font-bold uppercase tracking-wider hover:bg-primary/90 transition-all flex items-center justify-center gap-1.5 shrink-0 cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                Adicionar Área
              </button>
            </form>
          </div>

          {/* LISTA DE ÁREAS E SEUS RESPECTIVOS ITENS */}
          <div className="space-y-6">
            {activeTemplate.grupos.map(grupoNome => {
              const itensDoGrupo = activeTemplate.itens.filter(i => i.grupo === grupoNome);
              const isEditingThisGroup = editingGrupo?.original === grupoNome;

              return (
                <div key={grupoNome} className="bg-card border border-border/80 rounded-2xl p-4 sm:p-5 space-y-4 shadow-2xs">
                  
                  {/* CABEÇALHO DA ÁREA / GRUPO */}
                  <div className="flex items-center justify-between border-b border-border/80 pb-3 flex-wrap gap-2">
                    <div className="flex items-center gap-3 flex-1 min-w-[200px]">
                      <span className="w-3 h-3 rounded-full bg-primary shrink-0" />
                      
                      {isEditingThisGroup ? (
                        <div className="flex items-center gap-2 flex-1">
                          <input
                            type="text"
                            value={editingGrupo.current}
                            onChange={e => setEditingGrupo({ ...editingGrupo, current: e.target.value })}
                            className="bg-secondary border border-primary/50 rounded-lg px-2.5 py-1 text-xs font-bold text-foreground outline-none focus:ring-1 ring-primary"
                            autoFocus
                          />
                          <button
                            type="button"
                            onClick={() => handleRenameGrupo(editingGrupo.original, editingGrupo.current)}
                            className="p-1 bg-emerald-500 text-white rounded-md hover:bg-emerald-600"
                            title="Salvar Nome"
                          >
                            <Check className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setEditingGrupo(null)}
                            className="p-1 bg-secondary text-muted-foreground rounded-md hover:bg-secondary/80"
                            title="Cancelar"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      ) : (
                        <div className="flex items-center gap-2">
                          <h3 className="text-sm font-black uppercase tracking-wider text-foreground">
                            {grupoNome}
                          </h3>
                          <button
                            type="button"
                            onClick={() => setEditingGrupo({ original: grupoNome, current: grupoNome })}
                            className="p-1 text-muted-foreground hover:text-foreground hover:bg-secondary rounded-lg transition-colors cursor-pointer"
                            title="Renomear Área"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      )}

                      <span className="text-xs font-bold text-muted-foreground bg-secondary px-2.5 py-0.5 rounded-full border border-border">
                        {itensDoGrupo.length} item(ns)
                      </span>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => handleOpenNewItemModal(grupoNome)}
                        className="px-3 py-1.5 bg-primary/10 hover:bg-primary/20 text-primary border border-primary/30 rounded-xl text-xs font-bold transition-all flex items-center gap-1 cursor-pointer"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>Novo Item em {grupoNome}</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => handleDeleteGrupo(grupoNome)}
                        className="p-1.5 text-rose-500 hover:bg-rose-500/10 rounded-xl transition-colors cursor-pointer"
                        title="Excluir Área"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>

                  {/* GRID DE ITENS DENTRO DA ÁREA (3 POR LINHA) */}
                  {itensDoGrupo.length > 0 ? (
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                      {itensDoGrupo.map(item => (
                        <div 
                          key={item.id} 
                          className="p-3 bg-secondary/30 border border-border/60 rounded-xl space-y-2 flex flex-col justify-between hover:border-primary/40 transition-all group"
                        >
                          <div className="flex items-start justify-between gap-2">
                            <span className="text-xs font-bold text-foreground leading-snug">
                              {item.nome}
                            </span>

                            <div className="flex items-center gap-1 opacity-80 group-hover:opacity-100 transition-opacity">
                              <button
                                type="button"
                                onClick={() => handleOpenEditItemModal(item)}
                                className="p-1 hover:bg-secondary rounded-lg text-muted-foreground hover:text-foreground cursor-pointer"
                                title="Editar Item"
                              >
                                <Edit3 className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => handleDeleteItem(item.id, item.nome)}
                                className="p-1 hover:bg-rose-500/10 rounded-lg text-rose-500 cursor-pointer"
                                title="Excluir Item"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>

                          {/* DETALHES DE COTAÇÃO / SERVIÇO VINCULADO */}
                          <div className="space-y-1 text-[11px] border-t border-border/40 pt-2 text-muted-foreground">
                            {item.servicoNome && (
                              <div className="flex items-center gap-1.5 truncate">
                                <Wrench className="w-3 h-3 text-primary shrink-0" />
                                <span className="truncate">{item.servicoNome}</span>
                              </div>
                            )}
                            {item.pecaAssociadaNome && (
                              <div className="flex items-center gap-1.5 truncate">
                                <Package className="w-3 h-3 text-emerald-500 shrink-0" />
                                <span className="truncate">{item.pecaAssociadaNome}</span>
                              </div>
                            )}
                            {item.tempoPadrao && (
                              <div className="flex items-center gap-1.5 text-[10px] text-muted-foreground/80">
                                <Clock className="w-3 h-3 shrink-0" />
                                <span>{item.tempoPadrao}h de mão de obra</span>
                              </div>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div className="p-4 border border-dashed border-border rounded-xl text-center text-xs text-muted-foreground">
                      Nenhum item cadastrado na área <strong>{grupoNome}</strong>. Clique em "+ Novo Item em {grupoNome}" para adicionar.
                    </div>
                  )}

                </div>
              );
            })}
          </div>

        </div>

      </div>
  );

  const subModals = (
    <>
      {/* MODAL / DRAWER DE CADASTRO / EDIÇÃO DE ITEM */}
      {itemModalOpen && (
        <div className="fixed inset-0 z-[120] bg-background/80 backdrop-blur-md flex items-center justify-center p-4">
          <div className="bg-card border-2 border-primary/30 rounded-2xl p-6 shadow-2xl max-w-lg w-full space-y-4 animate-in zoom-in-95 duration-150">
            <div className="flex items-center justify-between border-b border-border pb-3">
              <h3 className="text-sm font-black text-foreground uppercase tracking-tight flex items-center gap-2">
                <Wrench className="w-4 h-4 text-primary" />
                {editingItem ? 'Editar Item de Inspeção' : 'Adicionar Item de Inspeção'}
              </h3>
              <button
                onClick={() => setItemModalOpen(false)}
                className="p-1 hover:bg-secondary rounded-lg text-muted-foreground"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveItem} className="space-y-4 text-xs">
              <div>
                <label className="font-bold text-foreground block mb-1">
                  Nome do Item de Inspeção *
                </label>
                <input
                  type="text"
                  value={itemForm.nome}
                  onChange={e => setItemForm({ ...itemForm, nome: e.target.value })}
                  placeholder="Ex: Pastilhas de Freio Dianteiras, Amortecedores..."
                  className="w-full bg-secondary/30 border border-border rounded-xl px-3 py-2 text-foreground font-medium outline-none focus:ring-2 ring-primary/40"
                  required
                />
              </div>

              <div>
                <label className="font-bold text-foreground block mb-1">
                  Área / Sistema Pertencente *
                </label>
                <select
                  value={itemForm.grupo}
                  onChange={e => setItemForm({ ...itemForm, grupo: e.target.value })}
                  className="w-full bg-secondary/30 border border-border rounded-xl px-3 py-2 text-foreground font-medium outline-none focus:ring-2 ring-primary/40"
                  required
                >
                  {activeTemplate.grupos.map(g => (
                    <option key={g} value={g}>{g}</option>
                  ))}
                </select>
              </div>

              <div className="p-3 bg-primary/5 border border-primary/20 rounded-xl space-y-3">
                <span className="text-[11px] font-black text-primary uppercase tracking-wider block flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5" />
                  Geração Automática de Cotação na OS
                </span>
                
                <div>
                  <label className="font-bold text-foreground block mb-1">
                    Serviço de Mão de Obra Vinculado
                  </label>
                  <input
                    type="text"
                    value={itemForm.servicoNome}
                    onChange={e => setItemForm({ ...itemForm, servicoNome: e.target.value })}
                    placeholder="Ex: Troca de Pastilhas de Freio Dianteiras"
                    className="w-full bg-card border border-border rounded-xl px-3 py-2 text-foreground outline-none focus:ring-1 ring-primary/40"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="font-bold text-foreground block mb-1">
                      Peça Padrão Associada
                    </label>
                    <input
                      type="text"
                      value={itemForm.pecaAssociadaNome}
                      onChange={e => setItemForm({ ...itemForm, pecaAssociadaNome: e.target.value })}
                      placeholder="Ex: Jogo de Pastilhas"
                      className="w-full bg-card border border-border rounded-xl px-3 py-2 text-foreground outline-none focus:ring-1 ring-primary/40"
                    />
                  </div>

                  <div>
                    <label className="font-bold text-foreground block mb-1">
                      Tempo Estimado (Horas)
                    </label>
                    <input
                      type="number"
                      step="0.1"
                      min="0.1"
                      value={itemForm.tempoPadrao}
                      onChange={e => setItemForm({ ...itemForm, tempoPadrao: parseFloat(e.target.value) || 1.0 })}
                      className="w-full bg-card border border-border rounded-xl px-3 py-2 text-foreground outline-none focus:ring-1 ring-primary/40"
                    />
                  </div>
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-border">
                <button
                  type="button"
                  onClick={() => setItemModalOpen(false)}
                  className="px-4 py-2 bg-secondary text-foreground rounded-xl font-bold hover:bg-secondary/80 transition-all cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-primary text-white rounded-xl font-black uppercase tracking-wider hover:bg-primary/90 transition-all shadow-md flex items-center gap-1.5 cursor-pointer"
                >
                  <Save className="w-4 h-4" />
                  Salvar Item
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL DE CRIAÇÃO DE NOVO MODELO */}
      {newTemplateModalOpen && (
        <div className="fixed inset-0 z-[120] bg-background/80 backdrop-blur-md flex items-center justify-center p-4">
          <div className="bg-card border-2 border-primary/30 rounded-2xl p-6 shadow-2xl max-w-md w-full space-y-4 animate-in zoom-in-95 duration-150">
            <div className="flex items-center justify-between border-b border-border pb-3">
              <h3 className="text-sm font-black text-foreground uppercase tracking-tight flex items-center gap-2">
                <Layers className="w-4 h-4 text-primary" />
                Novo Modelo de Checklist
              </h3>
              <button
                onClick={() => setNewTemplateModalOpen(false)}
                className="p-1 hover:bg-secondary rounded-lg text-muted-foreground"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleCreateNewTemplate} className="space-y-4 text-xs">
              <div>
                <label className="font-bold text-foreground block mb-1">
                  Nome do Modelo *
                </label>
                <input
                  type="text"
                  value={newTemplateName}
                  onChange={e => setNewTemplateName(e.target.value)}
                  placeholder="Ex: Inspeção Pré-Viagem, Revisão de Ar Condicionado..."
                  className="w-full bg-secondary/30 border border-border rounded-xl px-3 py-2 text-foreground font-medium outline-none focus:ring-2 ring-primary/40"
                  required
                />
              </div>

              <div>
                <label className="font-bold text-foreground block mb-1">
                  Descrição
                </label>
                <textarea
                  value={newTemplateDesc}
                  onChange={e => setNewTemplateDesc(e.target.value)}
                  placeholder="Descrição breve do objetivo do checklist..."
                  rows={3}
                  className="w-full bg-secondary/30 border border-border rounded-xl px-3 py-2 text-foreground outline-none focus:ring-2 ring-primary/40"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-border">
                <button
                  type="button"
                  onClick={() => setNewTemplateModalOpen(false)}
                  className="px-4 py-2 bg-secondary text-foreground rounded-xl font-bold hover:bg-secondary/80 transition-all cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-primary text-white rounded-xl font-black uppercase tracking-wider hover:bg-primary/90 transition-all shadow-md flex items-center gap-1.5 cursor-pointer"
                >
                  <Save className="w-4 h-4" />
                  Criar Modelo
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );

  if (embedded) {
    return (
      <div className="space-y-6">
        {editorContent}
        {subModals}
      </div>
    );
  }

  return (
    <div className="fixed inset-0 z-[110] overflow-y-auto bg-background/80 backdrop-blur-md p-2 sm:p-6 flex justify-center items-start py-6 sm:py-10 animate-in fade-in duration-200">
      {editorContent}
      {subModals}
    </div>
  );
}
