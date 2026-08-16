import { useState } from 'react';
import type { DanoExistente, AreaVeiculo, TipoDano } from '@/types/mecanicaflow';
import { Plus, X, AlertTriangle, MessageSquare } from 'lucide-react';

const AREAS: { key: AreaVeiculo; label: string }[] = [
  { key: 'frontal', label: 'Frontal' },
  { key: 'traseira', label: 'Traseira' },
  { key: 'lateral_esquerda', label: 'Lateral Esquerda' },
  { key: 'lateral_direita', label: 'Lateral Direita' },
  { key: 'teto', label: 'Teto' },
  { key: 'capô', label: 'Capô' },
  { key: 'porta_malas', label: 'Porta-malas' },
  { key: 'outro', label: 'Relatar' },
];

const TIPOS_DANO: { key: TipoDano; label: string; emoji: string }[] = [
  { key: 'arranhao', label: 'Arranhão', emoji: '〰️' },
  { key: 'amassado', label: 'Amassado', emoji: '🔵' },
  { key: 'trinca', label: 'Trinca', emoji: '⚡' },
  { key: 'faltante', label: 'Faltante', emoji: '❌' },
  { key: 'quebrado', label: 'Quebrado', emoji: '💥' },
  { key: 'outro', label: 'Outro', emoji: '📝' },
];

interface DamageChecklistProps {
  danos: DanoExistente[];
  onChange: (danos: DanoExistente[]) => void;
}

export function DamageChecklist({ danos, onChange }: DamageChecklistProps) {
  const [areaAtiva, setAreaAtiva] = useState<AreaVeiculo | null>(null);
  const [tipoSelecionado, setTipoSelecionado] = useState<TipoDano | null>(null);
  const [descricao, setDescricao] = useState('');

  const adicionarDano = () => {
    if (!areaAtiva) return;
    
    // Se for 'outro' (Relatar), o tipo também é 'outro' por padrão se não selecionado
    const tipoFinal = areaAtiva === 'outro' ? 'outro' : tipoSelecionado;
    if (!tipoFinal) return;

    const novoDano: DanoExistente = {
      area: areaAtiva,
      tipo: tipoFinal,
      descricao: descricao || (areaAtiva === 'outro' ? 'Relato geral' : `${TIPOS_DANO.find(t => t.key === tipoFinal)?.label} na parte ${AREAS.find(a => a.key === areaAtiva)?.label}`),
    };
    
    onChange([...danos, novoDano]);
    setTipoSelecionado(null);
    setDescricao('');
    if (areaAtiva === 'outro') setAreaAtiva(null); // Fecha o card após relatar
  };

  const removerDano = (index: number) => {
    onChange(danos.filter((_, i) => i !== index));
  };

  const danosNaArea = (area: AreaVeiculo) => danos.filter(d => d.area === area).length;

  return (
    <div className="space-y-5">
      <div className="flex items-center gap-2 mb-1">
        <AlertTriangle className="w-5 h-5 text-status-warning" />
        <h3 className="font-bold text-foreground">Avarias Existentes</h3>
        <span className="text-xs text-muted-foreground">(registre antes de iniciar o serviço)</span>
      </div>

      {/* Area selector - big touch buttons */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
        {AREAS.map(area => {
          const count = danosNaArea(area.key);
          const isActive = areaAtiva === area.key;
          const isRelatar = area.key === 'outro';
          
          return (
            <button
              key={area.key}
              onClick={() => {
                setAreaAtiva(isActive ? null : area.key);
                if (isRelatar) setTipoSelecionado('outro');
                else setTipoSelecionado(null);
              }}
              className={`touch-button relative p-3 rounded-xl border-2 text-sm font-semibold transition-all flex items-center justify-center gap-2 ${
                isActive
                  ? 'border-primary bg-primary/10 text-primary'
                  : count > 0
                  ? 'border-status-warning/50 bg-status-warning/5 text-status-warning'
                  : isRelatar
                  ? 'border-dashed border-primary/40 bg-card text-primary hover:border-primary'
                  : 'border-border bg-card text-foreground hover:border-muted-foreground/30'
              }`}
            >
              {isRelatar && <MessageSquare className="w-4 h-4" />}
              {area.label}
              {count > 0 && (
                <span className="absolute -top-1.5 -right-1.5 w-5 h-5 bg-status-warning text-status-warning-foreground text-[10px] font-bold rounded-full flex items-center justify-center">
                  {count}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* Damage type selector or Custom Report card */}
      {areaAtiva && (
        <div className="bg-card border border-border rounded-xl p-4 space-y-3 animate-in fade-in slide-in-from-top-2 duration-200 shadow-lg">
          <div className="flex items-center justify-between">
            <p className="text-sm font-semibold text-foreground">
              {areaAtiva === 'outro' ? 'Relatar observação geral' : `Tipo de dano em: ${AREAS.find(a => a.key === areaAtiva)?.label}`}
            </p>
            <button onClick={() => setAreaAtiva(null)} className="p-1 hover:bg-secondary rounded-lg">
              <X className="w-4 h-4 text-muted-foreground" />
            </button>
          </div>

          {areaAtiva !== 'outro' && (
            <div className="flex flex-wrap gap-2">
              {TIPOS_DANO.filter(t => t.key !== 'outro').map(tipo => (
                <button
                  key={tipo.key}
                  onClick={() => setTipoSelecionado(tipo.key)}
                  className={`touch-button px-4 py-2.5 rounded-lg border text-sm font-medium transition-all ${
                    tipoSelecionado === tipo.key
                      ? 'border-primary bg-primary/10 text-primary'
                      : 'border-border bg-secondary text-secondary-foreground hover:border-muted-foreground/30'
                  }`}
                >
                  {tipo.emoji} {tipo.label}
                </button>
              ))}
            </div>
          )}

          <div className="flex flex-col gap-3">
            <textarea
              placeholder={areaAtiva === 'outro' ? "Descreva aqui qualquer detalhe ou problema observado..." : "Detalhes opcionais... (ex: perto do farol)"}
              value={descricao}
              onChange={e => setDescricao(e.target.value)}
              rows={areaAtiva === 'outro' ? 3 : 1}
              className="w-full px-3 py-2.5 bg-secondary text-foreground rounded-lg border border-border text-sm placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/50 resize-none"
            />
            <button
              onClick={adicionarDano}
              disabled={areaAtiva !== 'outro' && !tipoSelecionado}
              className="touch-button w-full px-4 py-3 bg-primary text-primary-foreground rounded-xl font-bold text-sm hover:bg-primary/90 disabled:opacity-50 flex items-center justify-center gap-2"
            >
              <Plus className="w-4 h-4" /> {areaAtiva === 'outro' ? 'Adicionar Relato' : 'Registrar Avaria'}
            </button>
          </div>
        </div>
      )}

      {/* Registered damages list */}
      {danos.length > 0 && (
        <div className="space-y-2">
          <p className="text-xs text-muted-foreground font-semibold uppercase tracking-wider">
            {danos.length} registro(s) no checklist
          </p>
          {danos.map((dano, i) => (
            <div key={i} className="flex items-center gap-3 bg-card border border-border rounded-lg px-3 py-2.5">
              <span className="text-sm">
                {TIPOS_DANO.find(t => t.key === dano.tipo)?.emoji || '📝'}
              </span>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium text-foreground">
                  {dano.area === 'outro' ? 'Relato' : `${TIPOS_DANO.find(t => t.key === dano.tipo)?.label} — ${AREAS.find(a => a.key === dano.area)?.label}`}
                </p>
                {dano.descricao && (
                  <p className="text-xs text-muted-foreground truncate">{dano.descricao}</p>
                )}
              </div>
              <button
                onClick={() => removerDano(i)}
                className="p-1.5 rounded-md hover:bg-destructive/10 text-muted-foreground hover:text-destructive transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}