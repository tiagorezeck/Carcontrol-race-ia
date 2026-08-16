import React, { useState, useEffect } from 'react';
import { X, Sparkles, Save, Phone, Building2, Tag } from 'lucide-react';
import { toast } from 'sonner';
import type { Favorecido } from '@/types/mecanicaflow';

interface QuickFavorecidoModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialNome: string;
  onConfirm: (favorecido: Favorecido) => void;
}

export function QuickFavorecidoModal({
  isOpen,
  onClose,
  initialNome,
  onConfirm
}: QuickFavorecidoModalProps) {
  const [nome, setNome] = useState(initialNome);
  const [telefone, setTelefone] = useState('');
  const [categoria, setCategoria] = useState('');
  const [produtosServicosInput, setProdutosServicosInput] = useState('');

  useEffect(() => {
    setNome(initialNome || '');
    setTelefone('');
    setCategoria('');
    if (initialNome.toLowerCase().includes('saae') || initialNome.toLowerCase().includes('agua')) {
      setProdutosServicosInput('Água, Conta de Água, Taxa de Esgoto');
      setCategoria('Água e Esgoto');
    } else {
      setProdutosServicosInput('');
    }
  }, [initialNome, isOpen]);

  if (!isOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!nome.trim()) {
      toast.error('Informe o nome do favorecido / empresa.');
      return;
    }

    const prods = produtosServicosInput
      .split(',')
      .map(p => p.trim())
      .filter(Boolean);

    const novo: Favorecido = {
      id: crypto.randomUUID(),
      nome: nome.trim(),
      telefone: telefone.trim() || undefined,
      categoria: categoria.trim() || undefined,
      produtosServicos: prods.length > 0 ? prods : undefined,
      criadoEm: new Date().toISOString()
    };

    onConfirm(novo);
    toast.success(`Favorecido "${nome.trim()}" cadastrado com sucesso!`);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-in fade-in duration-200">
      <div className="w-full max-w-sm bg-card border border-border rounded-3xl shadow-2xl overflow-hidden animate-in zoom-in-95 duration-200">
        <div className="px-5 py-3.5 bg-muted/40 border-b border-border flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="p-2 bg-primary/10 text-primary rounded-xl">
              <Sparkles className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-foreground">Cadastro Rápido de Favorecido</h3>
              <p className="text-[10px] text-muted-foreground">Nome, WhatsApp e produtos para lançamentos futuros</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded-full hover:bg-secondary text-muted-foreground hover:text-foreground"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-3.5 text-xs">
          <div>
            <label className="text-[10px] font-black uppercase text-muted-foreground block mb-1">
              Nome do Favorecido *
            </label>
            <div className="relative">
              <Building2 className="w-3.5 h-3.5 text-muted-foreground absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                required
                value={nome}
                onChange={e => setNome(e.target.value)}
                placeholder="Ex: SAAE, Light, Zamix, Bom Sabor..."
                className="w-full pl-9 pr-3 py-2.5 bg-secondary border border-border rounded-xl text-foreground font-bold text-xs focus:outline-none focus:ring-2 focus:ring-primary/50"
              />
            </div>
          </div>

          <div>
            <label className="text-[10px] font-black uppercase text-muted-foreground block mb-1">
              Produtos & Serviços Fornecidos (Separados por vírgula)
            </label>
            <div className="relative">
              <Tag className="w-3.5 h-3.5 text-muted-foreground absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={produtosServicosInput}
                onChange={e => setProdutosServicosInput(e.target.value)}
                placeholder="Ex: Água, Conta de Luz, Internet, Café..."
                className="w-full pl-9 pr-3 py-2 bg-secondary border border-border rounded-xl text-foreground text-xs focus:outline-none focus:ring-2 focus:ring-primary/50 font-medium"
              />
            </div>
            <p className="text-[9px] text-muted-foreground mt-0.5">
              Ao digitar esses termos no FIN, este favorecido será puxado automaticamente.
            </p>
          </div>

          <div>
            <label className="text-[10px] font-black uppercase text-muted-foreground block mb-1">
              WhatsApp / Telefone
            </label>
            <div className="relative">
              <Phone className="w-3.5 h-3.5 text-muted-foreground absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                autoFocus
                value={telefone}
                onChange={e => setTelefone(e.target.value)}
                placeholder="(24) 99999-9999"
                className="w-full pl-9 pr-3 py-2.5 bg-secondary border border-border rounded-xl text-foreground font-bold text-xs focus:outline-none focus:ring-2 focus:ring-primary/50 font-mono"
              />
            </div>
          </div>

          <div>
            <label className="text-[10px] font-black uppercase text-muted-foreground block mb-1">
              Categoria / Ramo (Opcional)
            </label>
            <input
              type="text"
              value={categoria}
              onChange={e => setCategoria(e.target.value)}
              placeholder="Ex: Água, Energia, Internet, Padaria..."
              className="w-full px-3 py-2 bg-secondary border border-border rounded-xl text-foreground text-xs focus:outline-none focus:ring-2 focus:ring-primary/50"
            />
          </div>

          <div className="grid grid-cols-2 gap-2.5 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="py-2.5 bg-secondary text-foreground rounded-xl font-bold text-xs hover:bg-secondary/80"
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="py-2.5 bg-primary text-primary-foreground rounded-xl font-bold text-xs flex items-center justify-center gap-1.5 hover:bg-primary/90 shadow-sm"
            >
              <Save className="w-3.5 h-3.5" /> Salvar Favorecido
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

// Re-export for compatibility
export { QuickFavorecidoModal as QuickDestinatarioModal };
