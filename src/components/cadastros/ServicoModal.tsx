"use client";

import React, { useState } from 'react';
import { X, Save, Plus, Trash2, Package, Wrench } from 'lucide-react';
import { useApp } from '@/contexts/AppContext';
import { toast } from 'sonner';
import type { Servico, ServicoPecaPadrao } from '@/types/mecanicaflow';

interface ServicoModalProps {
  servico?: Servico;
  onSave: (servico: Partial<Servico>) => void;
  onClose: () => void;
}

export function ServicoModal({ servico, onSave, onClose }: ServicoModalProps) {
  const { data } = useApp();

  const [nome, setNome] = useState(servico?.nome || '');
  const [categoria, setCategoria] = useState(servico?.categoria || 'Manutenção');
  const [precoCusto, setPrecoCusto] = useState(servico?.precoCusto ?? 0);
  const [precoBase, setPrecoBase] = useState(servico?.precoBase ?? 100);
  const [tempoEstimado, setTempoEstimado] = useState(servico?.tempoEstimado ?? 60);
  const [descricao, setDescricao] = useState(servico?.descricao || '');
  const [ativo, setAtivo] = useState(servico?.ativo ?? true);

  // Lista de peças padrão vinculadas ao serviço
  const [pecasPadrao, setPecasPadrao] = useState<ServicoPecaPadrao[]>(servico?.pecasPadrao || []);

  // Seleção de nova peça padrão para adicionar
  const [selectedProdutoId, setSelectedProdutoId] = useState('');
  const [novaQtdPeca, setNovaQtdPeca] = useState(1);

  const handleAddPecaPadrao = () => {
    if (!selectedProdutoId) {
      toast.error("Selecione um produto/peça para vincular.");
      return;
    }
    if (pecasPadrao.some(p => p.produtoId === selectedProdutoId)) {
      toast.error("Esta peça já está vinculada ao serviço.");
      return;
    }

    setPecasPadrao(prev => [...prev, { produtoId: selectedProdutoId, quantidade: novaQtdPeca }]);
    setSelectedProdutoId('');
    setNovaQtdPeca(1);
    toast.success("Peça adicionada ao kit do serviço!");
  };

  const handleRemovePecaPadrao = (produtoId: string) => {
    setPecasPadrao(prev => prev.filter(p => p.produtoId !== produtoId));
  };

  const handleUpdateQtdPeca = (produtoId: string, quantidade: number) => {
    if (quantidade <= 0) return;
    setPecasPadrao(prev => prev.map(p => p.produtoId === produtoId ? { ...p, quantidade } : p));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!nome.trim()) {
      toast.error("Digite o nome do serviço.");
      return;
    }

    onSave({
      id: servico?.id,
      nome: nome.trim(),
      categoria: categoria.trim(),
      precoCusto: Number(precoCusto) || 0,
      precoBase: Number(precoBase) || 0,
      tempoEstimado: Number(tempoEstimado),
      descricao: descricao.trim(),
      ativo,
      pecasPadrao
    });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-background/80 backdrop-blur-sm" onClick={onClose} />
      <div className="relative bg-card border border-border rounded-[2.5rem] shadow-2xl w-full max-w-2xl max-h-[90vh] overflow-y-auto">
        
        {/* Cabeçalho */}
        <div className="flex items-center justify-between p-6 border-b border-border sticky top-0 bg-card rounded-t-[2.5rem] z-10">
          <div className="flex items-center gap-3">
            <div className="p-2.5 bg-primary/10 rounded-2xl text-primary">
              <Wrench className="w-6 h-6" />
            </div>
            <div>
              <h2 className="text-lg font-black text-foreground">
                {servico ? 'Editar Serviço' : 'Novo Cadastro de Serviço'}
              </h2>
              <p className="text-xs text-muted-foreground">Configure os dados do serviço e defina as peças utilizadas por padrão</p>
            </div>
          </div>
          <button onClick={onClose} className="p-2 rounded-xl hover:bg-secondary text-muted-foreground transition-colors">
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-6">
          {/* Dados Principais do Serviço */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="sm:col-span-2 space-y-1">
              <label className="text-[10px] font-black uppercase text-muted-foreground tracking-widest">Nome do Serviço *</label>
              <input
                type="text"
                value={nome}
                onChange={e => setNome(e.target.value)}
                placeholder="Ex: Troca de Correia Dentada, Troca de Óleo e Filtros..."
                required
                className="w-full px-4 py-2.5 bg-secondary/50 border border-border rounded-xl text-xs font-bold text-foreground outline-none focus:border-primary"
              />
            </div>

            <div className="space-y-1">
              <label className="text-[10px] font-black uppercase text-muted-foreground tracking-widest">Categoria</label>
              <input
                type="text"
                value={categoria}
                onChange={e => setCategoria(e.target.value)}
                placeholder="Motor, Freios, Suspensão..."
                className="w-full px-4 py-2.5 bg-secondary/50 border border-border rounded-xl text-xs font-bold text-foreground outline-none focus:border-primary"
              />
            </div>

            <div className="space-y-1">
              <label className="text-[10px] font-black uppercase text-muted-foreground tracking-widest">Status</label>
              <label className="flex items-center gap-2 p-2.5 bg-secondary/50 border border-border rounded-xl cursor-pointer">
                <input
                  type="checkbox"
                  checked={ativo}
                  onChange={e => setAtivo(e.target.checked)}
                  className="w-4 h-4 rounded accent-primary"
                />
                <span className="text-xs font-bold text-foreground">{ativo ? 'Serviço Ativo' : 'Serviço Inativo'}</span>
              </label>
            </div>

            <div className="space-y-1">
              <label className="text-[10px] font-black uppercase text-muted-foreground tracking-widest flex items-center justify-between">
                <span>Preço de Custo (R$)</span>
                <span className="text-[9px] text-amber-500 font-semibold">Custo interno / insumos</span>
              </label>
              <input
                type="number"
                step="0.01"
                min="0"
                value={precoCusto}
                onChange={e => setPrecoCusto(Number(e.target.value))}
                placeholder="0.00"
                className="w-full px-4 py-2.5 bg-secondary/50 border border-border rounded-xl text-xs font-mono font-bold text-foreground outline-none focus:border-primary"
              />
            </div>

            <div className="space-y-1">
              <label className="text-[10px] font-black uppercase text-muted-foreground tracking-widest flex items-center justify-between">
                <span>Preço Base de Venda (R$) *</span>
                <span className="text-[9px] text-emerald-500 font-semibold">Valor cobrado do cliente</span>
              </label>
              <input
                type="number"
                step="0.01"
                min="0"
                value={precoBase}
                onChange={e => setPrecoBase(Number(e.target.value))}
                placeholder="150.00"
                required
                className="w-full px-4 py-2.5 bg-secondary/50 border border-border rounded-xl text-xs font-mono font-bold text-foreground outline-none focus:border-primary"
              />
            </div>

            <div className="space-y-1">
              <label className="text-[10px] font-black uppercase text-muted-foreground tracking-widest">Tempo Estimado (minutos)</label>
              <input
                type="number"
                value={tempoEstimado}
                onChange={e => setTempoEstimado(Number(e.target.value))}
                placeholder="60"
                className="w-full px-4 py-2.5 bg-secondary/50 border border-border rounded-xl text-xs font-mono font-bold text-foreground outline-none focus:border-primary"
              />
            </div>

            <div className="sm:col-span-2 space-y-1">
              <label className="text-[10px] font-black uppercase text-muted-foreground tracking-widest">Descrição / Observações</label>
              <textarea
                value={descricao}
                onChange={e => setDescricao(e.target.value)}
                placeholder="Detalhes dos procedimentos realizados neste serviço..."
                rows={2}
                className="w-full px-4 py-2.5 bg-secondary/50 border border-border rounded-xl text-xs text-foreground outline-none focus:border-primary resize-none"
              />
            </div>
          </div>

          {/* SESSÃO: PEÇAS PADRÃO UTILIZADAS NESTE SERVIÇO */}
          <div className="border-t border-border pt-5 space-y-3">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-xs font-black uppercase tracking-wider text-foreground flex items-center gap-1.5">
                  <Package className="w-4 h-4 text-primary" /> Peças Padrão Vinculadas (Kit Automático)
                </h3>
                <p className="text-[11px] text-muted-foreground">
                  Quando este serviço for adicionado a uma Ordem de Serviço, essas peças serão abertas automaticamente na aba Peças.
                </p>
              </div>
            </div>

            {/* Adicionador de Peça */}
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 bg-secondary/40 p-3 rounded-2xl border border-border">
              <select
                value={selectedProdutoId}
                onChange={e => setSelectedProdutoId(e.target.value)}
                className="flex-1 bg-card text-foreground text-xs font-bold px-3 py-2 rounded-xl border border-border outline-none focus:border-primary"
              >
                <option value="">Selecione uma peça do catálogo...</option>
                {data.produtos.map(p => (
                  <option key={p.id} value={p.id}>
                    {p.nome} (R$ {p.precoVenda.toFixed(2)}) - Estoque: {p.estoque} {p.unidade}
                  </option>
                ))}
              </select>

              <div className="flex items-center gap-2">
                <input
                  type="number"
                  min="1"
                  value={novaQtdPeca}
                  onChange={e => setNovaQtdPeca(Math.max(1, Number(e.target.value)))}
                  className="w-20 bg-card text-foreground text-xs font-mono font-bold px-3 py-2 rounded-xl border border-border outline-none text-center"
                  title="Quantidade"
                />
                <button
                  type="button"
                  onClick={handleAddPecaPadrao}
                  className="px-4 py-2 bg-primary text-white text-xs font-black rounded-xl hover:opacity-90 transition-all flex items-center gap-1 shrink-0"
                >
                  <Plus className="w-4 h-4" /> Incluir Peça
                </button>
              </div>
            </div>

            {/* Tabela/Lista de Peças Padrão do Serviço */}
            <div className="bg-card border border-border rounded-xl overflow-hidden">
              {pecasPadrao.length === 0 ? (
                <div className="p-6 text-center text-xs text-muted-foreground italic">
                  Nenhuma peça vinculada a este serviço. Adicione acima para criar um kit automático.
                </div>
              ) : (
                <div className="divide-y divide-border">
                  {pecasPadrao.map(item => {
                    const prod = data.produtos.find(p => p.id === item.produtoId);
                    return (
                      <div key={item.produtoId} className="p-3 flex items-center justify-between gap-3 text-xs">
                        <div className="flex items-center gap-2 flex-1 min-w-0">
                          <Package className="w-4 h-4 text-primary shrink-0" />
                          <div className="truncate">
                            <span className="font-bold text-foreground block truncate">{prod?.nome || 'Peça não encontrada'}</span>
                            <span className="text-[10px] text-muted-foreground font-mono">
                              Preço Unit: R$ {(prod?.precoVenda || 0).toFixed(2)}
                            </span>
                          </div>
                        </div>

                        <div className="flex items-center gap-3">
                          <div className="flex items-center gap-1">
                            <span className="text-[10px] font-bold text-muted-foreground uppercase">Qtd:</span>
                            <input
                              type="number"
                              min="1"
                              value={item.quantidade}
                              onChange={e => handleUpdateQtdPeca(item.produtoId, Number(e.target.value))}
                              className="w-16 bg-secondary text-foreground text-xs font-mono font-bold px-2 py-1 rounded-lg border border-border text-center"
                            />
                          </div>

                          <span className="font-mono font-bold text-foreground min-w-[80px] text-right">
                            R$ {((prod?.precoVenda || 0) * item.quantidade).toFixed(2)}
                          </span>

                          <button
                            type="button"
                            onClick={() => handleRemovePecaPadrao(item.produtoId)}
                            className="p-1.5 hover:bg-rose-500/10 text-muted-foreground hover:text-rose-500 rounded-lg transition-all"
                            title="Remover peça do kit"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>

          {/* Ações */}
          <div className="flex gap-3 pt-4 border-t border-border">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 px-4 py-3 bg-secondary text-muted-foreground rounded-2xl font-bold text-xs uppercase hover:text-foreground"
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="flex-[2] flex items-center justify-center gap-2 px-4 py-3 bg-primary text-white rounded-2xl font-black text-xs uppercase shadow-lg shadow-primary/20 hover:scale-[1.02] active:scale-95 transition-all"
            >
              <Save className="w-4 h-4" /> {servico ? 'Salvar Alterações' : 'Cadastrar Serviço'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
