import type { CategoriaProblema } from '@/types/mecanicaflow';
import { Stethoscope } from 'lucide-react';

const CATEGORIAS: { key: CategoriaProblema; label: string; emoji: string }[] = [
  { key: 'motor', label: 'Motor', emoji: '🔧' },
  { key: 'suspensao', label: 'Suspensão', emoji: '🔩' },
  { key: 'freios', label: 'Freios', emoji: '🛑' },
  { key: 'eletrica', label: 'Elétrica', emoji: '⚡' },
  { key: 'transmissao', label: 'Câmbio / Transmissão', emoji: '⚙️' },
  { key: 'ar_condicionado', label: 'Ar Condicionado', emoji: '❄️' },
  { key: 'direcao', label: 'Direção', emoji: '🎯' },
  { key: 'pneus', label: 'Pneus / Rodas', emoji: '🛞' },
  { key: 'funilaria', label: 'Funilaria / Pintura', emoji: '🎨' },
  { key: 'outro', label: 'Outro', emoji: '📋' },
];

interface SymptomsChecklistProps {
  selected: CategoriaProblema[];
  onChange: (selected: CategoriaProblema[]) => void;
}

export function SymptomsChecklist({ selected, onChange }: SymptomsChecklistProps) {
  const toggle = (key: CategoriaProblema) => {
    if (selected.includes(key)) {
      onChange(selected.filter(s => s !== key));
    } else {
      onChange([...selected, key]);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-2">
        <Stethoscope className="w-5 h-5 text-status-info" />
        <h3 className="font-bold text-foreground">O que o cliente está sentindo?</h3>
      </div>
      <p className="text-xs text-muted-foreground">Toque em tudo que o cliente relatar:</p>

      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2">
        {CATEGORIAS.map(cat => {
          const isSelected = selected.includes(cat.key);
          return (
            <button
              key={cat.key}
              onClick={() => toggle(cat.key)}
              className={`touch-button flex flex-col items-center gap-2 p-4 rounded-xl border-2 transition-all ${
                isSelected
                  ? 'border-primary bg-primary/10 text-primary shadow-md shadow-primary/10'
                  : 'border-border bg-card text-foreground hover:border-muted-foreground/30'
              }`}
            >
              <span className="text-2xl">{cat.emoji}</span>
              <span className="text-xs font-semibold text-center leading-tight">{cat.label}</span>
            </button>
          );
        })}
      </div>

      {selected.length > 0 && (
        <p className="text-xs text-primary font-semibold">
          {selected.length} sintoma(s) selecionado(s)
        </p>
      )}
    </div>
  );
}
