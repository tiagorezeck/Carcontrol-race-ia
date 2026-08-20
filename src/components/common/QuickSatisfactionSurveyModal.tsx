import React, { useState } from 'react';
import { Star, HeartHandshake, Check, X, ShieldCheck } from 'lucide-react';
import type { AvaliacaoSatisfacao } from '@/types/mecanicaflow';

interface QuickSatisfactionSurveyModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: (avaliacao: AvaliacaoSatisfacao) => void;
  initialData?: AvaliacaoSatisfacao;
  title?: string;
  subtitle?: string;
}

export function QuickSatisfactionSurveyModal({
  isOpen,
  onClose,
  onSave,
  initialData,
  title = "Pesquisa Rápida de Satisfação",
  subtitle = "Sua opinião é fundamental para nós! Avalie sua experiência em menos de 10 segundos:"
}: QuickSatisfactionSurveyModalProps) {
  const [atendimento, setAtendimento] = useState<number>(initialData?.atendimento || 5);
  const [profissionais, setProfissionais] = useState<number>(initialData?.profissionais || 5);
  const [qualidade, setQualidade] = useState<number>(initialData?.qualidade || 5);
  const [preco, setPreco] = useState<number>(initialData?.preco || 5);
  const [prazo, setPrazo] = useState<number>(initialData?.prazo || 5);

  if (!isOpen) return null;

  const handleConfirm = () => {
    const media = Number(((atendimento + profissionais + qualidade + preco + prazo) / 5).toFixed(1));
    const avaliacao: AvaliacaoSatisfacao = {
      atendimento,
      profissionais,
      qualidade,
      preco,
      prazo,
      mediaGeral: media,
      dataAvaliacao: new Date().toISOString(),
      origemLink: true,
    };
    onSave(avaliacao);
  };

  const categories = [
    { key: 'atendimento', label: 'Atendimento', value: atendimento, setter: setAtendimento },
    { key: 'profissionais', label: 'Profissionais', value: profissionais, setter: setProfissionais },
    { key: 'qualidade', label: 'Qualidade', value: qualidade, setter: setQualidade },
    { key: 'preco', label: 'Preço', value: preco, setter: setPreco },
    { key: 'prazo', label: 'Prazo', value: prazo, setter: setPrazo },
  ];

  return (
    <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4 animate-in fade-in duration-200">
      <div className="bg-card border border-border rounded-3xl max-w-md w-full p-6 shadow-2xl space-y-5 relative">
        <button
          onClick={onClose}
          className="absolute top-4 right-4 p-2 text-muted-foreground hover:text-foreground rounded-full hover:bg-secondary transition-colors"
        >
          <X className="w-5 h-5" />
        </button>

        <div className="text-center space-y-2">
          <div className="w-12 h-12 bg-amber-500/10 text-amber-500 rounded-2xl flex items-center justify-center mx-auto border border-amber-500/20 shadow-xs">
            <HeartHandshake className="w-6 h-6" />
          </div>
          <h2 className="text-lg font-black text-foreground uppercase tracking-tight">{title}</h2>
          <p className="text-xs text-muted-foreground leading-relaxed px-2">
            {subtitle}
          </p>
        </div>

        {/* As 5 palavras-chave exatas (uma por linha) com escala de 1 a 5 estrelas */}
        <div className="space-y-3 bg-secondary/40 p-4 rounded-2xl border border-border/60">
          {categories.map((cat) => (
            <div key={cat.key} className="flex items-center justify-between gap-3 py-1 border-b border-border/30 last:border-0">
              <span className="text-xs font-black uppercase text-foreground tracking-wide min-w-[100px]">
                {cat.label}
              </span>
              <div className="flex items-center gap-1">
                {[1, 2, 3, 4, 5].map((star) => {
                  const active = cat.value >= star;
                  return (
                    <button
                      key={star}
                      type="button"
                      onClick={() => cat.setter(star)}
                      className={`p-1.5 rounded-lg transition-all cursor-pointer ${
                        active 
                          ? 'text-amber-500 scale-110' 
                          : 'text-muted-foreground/30 hover:text-amber-400/60'
                      }`}
                      title={`${cat.label}: ${star} estrela${star > 1 ? 's' : ''}`}
                    >
                      <Star className={`w-5 h-5 ${active ? 'fill-amber-500' : ''}`} />
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </div>

        <div className="flex items-center justify-between gap-2 text-[11px] text-muted-foreground bg-primary/5 p-2.5 rounded-xl border border-primary/10">
          <ShieldCheck className="w-4 h-4 text-primary shrink-0" />
          <span>Sua avaliação será vinculada diretamente à sua Ordem de Serviço.</span>
        </div>

        <button
          type="button"
          onClick={handleConfirm}
          className="w-full py-3 bg-emerald-600 hover:bg-emerald-700 text-white font-black text-xs uppercase tracking-wider rounded-xl shadow-lg shadow-emerald-600/20 transition-all flex items-center justify-center gap-2 cursor-pointer hover:scale-[1.01] active:scale-[0.99]"
        >
          <Check className="w-4 h-4" />
          Confirmar e Salvar Avaliação
        </button>
      </div>
    </div>
  );
}
