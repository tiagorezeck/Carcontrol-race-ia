import { useState } from 'react';
import { CheckCircle2, Circle, Plus, X, MessageSquare, Search } from 'lucide-react';
import { toast } from 'sonner';

// Biblioteca única de referência para ícones
const BELONGINGS_LIBRARY = [
  { label: 'Dinheiro / Moedas', emoji: '💵' },
  { label: 'Carteira', emoji: '👛' },
  { label: 'Objetos de Valor', emoji: '💎' },
  { label: 'Bateria', emoji: '🔋' },
  { label: 'Rádio / Som', emoji: '📻' },
  { label: 'Manual do Veículo', emoji: '📖' },
  { label: 'Documentos do Carro', emoji: '📋' },
  { label: 'Triângulo', emoji: '⚠️' },
  { label: 'Macaco', emoji: '🔧' },
  { label: 'Chave de Roda', emoji: '🔩' },
  { label: 'Estepe', emoji: '🛞' },
  { label: 'Extintor', emoji: '🧯' },
  { label: 'Chave Reserva', emoji: '🔑' },
  { label: 'Carregador / Cabo', emoji: '🔌' },
  { label: "Compressor Portátil", emoji: "💨" },
  { label: "Cadeirinha de Bebê", emoji: "👶" },
  { label: "Assento de Elevação", emoji: "💺" },
  { label: "Carrinho de Bebê", emoji: "🛒" },
  { label: "Guarda-chuva", emoji: "☂️" },
  { label: "Óculos de Sol", emoji: "🕶️" },
  { label: "Kit Primeiros Socorros", emoji: "🩹" },
  { label: "Lanterna", emoji: "🔦" },
  { label: "Cabo de Chupeta", emoji: "🔌" },
  { label: "GPS Portátil", emoji: "🗺️" },
  { label: "Controle de Portão", emoji: "🎮" },
  { label: "Tag de Pedágio", emoji: "🏷️" },
  { label: "Pen Drive", emoji: "💾" },
  { label: "Mochila", emoji: "🎒" },
  { label: "Bolsa", emoji: "👜" },
  { label: "Ferramentas Diversas", emoji: "🛠️" },
  { label: "Capa de Proteção", emoji: "🧥" },
  { label: "Rack de Teto", emoji: "🪜" },
  { label: "Engate de Reboque", emoji: "🔗" },
  { label: "Suporte de Celular", emoji: "📱" },
  { label: "Odorizador", emoji: "🧴" },
  { label: "Moedas / Troco", emoji: "🪙" },
  { label: "Colete Refletivo", emoji: "🦺" },
  { label: "Líquido de Arrefecimento", emoji: "🧪" },
  { label: "Frasco de Óleo", emoji: "🛢️" },
  { label: "Capa de Volante", emoji: "⭕" },
  { label: "Almofada / Travesseiro", emoji: "🛌" },
  { label: "Cobertor", emoji: "🧣" }
];

// Itens que aparecem no grid assim que abre a tela
const INITIAL_LABELS = [
  'Dinheiro / Moedas', 'Carteira', 'Objetos de Valor', 'Bateria', 
  'Rádio / Som', 'Manual do Veículo', 'Documentos do Carro', 
  'Triângulo', 'Macaco', 'Chave de Roda', 'Estepe', 
  'Extintor', 'Chave Reserva', 'Carregador / Cabo'
];

interface BelongingsChecklistProps {
  selected: string[];
  onChange: (selected: string[]) => void;
  textValue: string;
  onTextChange: (value: string) => void;
}

export function BelongingsChecklist({ selected, onChange, textValue, onTextChange }: BelongingsChecklistProps) {
  // Estado dos botões visíveis no grid
  const [availableItems, setAvailableItems] = useState(() => 
    BELONGINGS_LIBRARY.filter(item => INITIAL_LABELS.includes(item.label))
      .map(item => ({ ...item, key: crypto.randomUUID() }))
  );
  
  const [newItemLabel, setNewItemLabel] = useState('');
  const [showAddInput, setShowAddInput] = useState(false);
  const [showRelato, setShowRelato] = useState(textValue.length > 0);

  const toggle = (label: string) => {
    if (selected.includes(label)) {
      onChange(selected.filter(s => s !== label));
    } else {
      onChange([...selected, label]);
    }
  };

  const addItem = (labelToAdd?: string) => {
    const label = (labelToAdd || newItemLabel).trim();
    if (!label) return;
    
    // 1. Verifica se já está no grid
    const alreadyInGrid = availableItems.find(i => i.label.toLowerCase() === label.toLowerCase());
    
    if (alreadyInGrid) {
      if (!selected.includes(alreadyInGrid.label)) {
        onChange([...selected, alreadyInGrid.label]);
      }
    } else {
      // 2. Se não está no grid, busca na biblioteca para pegar o emoji correto
      const libraryItem = BELONGINGS_LIBRARY.find(i => i.label.toLowerCase() === label.toLowerCase());
      const emoji = libraryItem?.emoji || '📦';
      const finalLabel = libraryItem?.label || label;

      const newItem = { key: crypto.randomUUID(), label: finalLabel, emoji };
      setAvailableItems(prev => [...prev, newItem]);
      onChange([...selected, finalLabel]);
      toast.success(`"${finalLabel}" adicionado ao painel!`);
    }

    setNewItemLabel('');
    setShowAddInput(false);
  };

  const removeItemFromGrid = (key: string, label: string) => {
    setAvailableItems(prev => prev.filter(i => i.key !== key));
    onChange(selected.filter(s => s !== label));
  };

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <span className="text-lg">📦</span>
          <h3 className="font-bold text-foreground">Pertences no Veículo</h3>
        </div>
        <div className="flex gap-2">
          <button 
            onClick={() => setShowRelato(!showRelato)}
            className={`touch-button flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
              showRelato ? 'bg-primary text-primary-foreground' : 'bg-secondary text-muted-foreground'
            }`}
          >
            <MessageSquare className="w-3.5 h-3.5" /> Relatar Incomum
          </button>
          <button 
            onClick={() => setShowAddInput(!showAddInput)}
            className={`touch-button flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
              showAddInput ? 'bg-primary text-primary-foreground' : 'bg-secondary text-primary'
            }`}
          >
            <Plus className="w-3.5 h-3.5" /> Novo Item
          </button>
        </div>
      </div>

      {showAddInput && (
        <div className="bg-card border border-border rounded-xl p-4 space-y-3 animate-in fade-in slide-in-from-top-2 duration-200 shadow-lg">
          <p className="text-xs font-bold text-muted-foreground uppercase">Escolha ou digite um novo pertence:</p>
          <div className="flex gap-2">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
              <input 
                type="text" 
                list="belongings-suggestions"
                placeholder="Ex: Cadeirinha, Mochila..." 
                value={newItemLabel}
                onChange={e => setNewItemLabel(e.target.value)}
                className="w-full pl-9 pr-3 py-2.5 bg-secondary border border-border rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-primary/50"
                onKeyDown={e => e.key === 'Enter' && addItem()}
              />
              <datalist id="belongings-suggestions">
                {BELONGINGS_LIBRARY.map(item => (
                  <option key={item.label} value={item.label}>{item.emoji} {item.label}</option>
                ))}
              </datalist>
            </div>
            <button 
              onClick={() => addItem()} 
              className="px-5 py-2.5 bg-primary text-primary-foreground rounded-xl text-sm font-bold hover:bg-primary/90"
            >
              Adicionar
            </button>
          </div>
          <div className="flex flex-wrap gap-1.5">
            <p className="text-[10px] text-muted-foreground w-full mb-1">Sugestões rápidas:</p>
            {BELONGINGS_LIBRARY.filter(i => !availableItems.some(ai => ai.label === i.label)).slice(0, 8).map(item => (
              <button 
                key={item.label} 
                onClick={() => addItem(item.label)}
                className="px-2 py-1 bg-secondary hover:bg-primary/10 hover:text-primary rounded-md text-[10px] font-semibold transition-colors flex items-center gap-1"
              >
                <span>{item.emoji}</span>
                <span>+ {item.label}</span>
              </button>
            ))}
          </div>
        </div>
      )}

      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2">
        {availableItems.map(item => {
          const isChecked = selected.includes(item.label);
          return (
            <div key={item.key} className="relative group">
              <button
                onClick={() => toggle(item.label)}
                className={`touch-button w-full flex items-center gap-2.5 p-3 rounded-xl border-2 transition-all text-left ${
                  isChecked
                    ? 'border-status-success bg-status-success/10 text-foreground'
                    : 'border-border bg-card text-muted-foreground hover:border-muted-foreground/30'
                }`}
              >
                {isChecked ? (
                  <CheckCircle2 className="w-5 h-5 text-status-success flex-shrink-0" />
                ) : (
                  <Circle className="w-5 h-5 text-muted-foreground/40 flex-shrink-0" />
                )}
                <span className="text-sm font-medium leading-tight truncate">{item.emoji} {item.label}</span>
              </button>
              <button 
                onClick={(e) => { e.stopPropagation(); removeItemFromGrid(item.key, item.label); }}
                className="absolute -top-1 -right-1 p-1 bg-destructive text-white rounded-full opacity-0 group-hover:opacity-100 transition-opacity shadow-sm z-10"
              >
                <X className="w-2.5 h-2.5" />
              </button>
            </div>
          );
        })}
      </div>

      {showRelato && (
        <div className="space-y-2 animate-in fade-in slide-in-from-top-2 duration-200">
          <label className="text-xs font-bold text-muted-foreground uppercase">Relato de Pertences Incomuns / Esquecidos</label>
          <textarea 
            placeholder="Ex: Mochila preta no banco traseiro, Celular iPhone no console, Carteira no porta-luvas..."
            value={textValue}
            onChange={e => onTextChange(e.target.value)}
            rows={3}
            className="w-full px-4 py-3 bg-secondary text-foreground rounded-xl border border-border text-sm placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/50 resize-none"
          />
        </div>
      )}

      {selected.length > 0 && (
        <p className="text-xs text-status-success font-semibold">
          {selected.length} item(ns) selecionado(s)
        </p>
      )}
    </div>
  );
}