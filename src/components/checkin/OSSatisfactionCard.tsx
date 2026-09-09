import React, { useState } from 'react';
import { HeartHandshake, Star, ArrowRight, CheckCircle2, Share2, Sparkles, UserCheck } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import type { OrdemServico, AvaliacaoSatisfacao } from '@/types/mecanicaflow';
import { QuickSatisfactionSurveyModal } from '@/components/common/QuickSatisfactionSurveyModal';
import { toast } from 'sonner';

interface OSSatisfactionCardProps {
  os: OrdemServico;
  onUpdateOS: (id: string, updates: Partial<OrdemServico>) => void;
}

export function OSSatisfactionCard({ os, onUpdateOS }: OSSatisfactionCardProps) {
  const navigate = useNavigate();
  const [showSurveyModal, setShowSurveyModal] = useState(false);

  const avaliacao = os.avaliacaoSatisfacao || {
    atendimento: os.nps || 5,
    profissionais: os.nps || 5,
    qualidade: os.nps || 5,
    preco: os.nps || 5,
    prazo: os.nps || 5,
    mediaGeral: os.nps || 5,
  };

  const handleUpdateCategoryRating = (catKey: keyof AvaliacaoSatisfacao, score: number) => {
    const current = { ...avaliacao, [catKey]: score };
    const media = Number(
      ((current.atendimento + current.profissionais + current.qualidade + current.preco + current.prazo) / 5).toFixed(1)
    );

    const updatedAvaliacao: AvaliacaoSatisfacao = {
      ...current,
      mediaGeral: media,
      dataAvaliacao: new Date().toISOString()
    };

    onUpdateOS(os.id, {
      avaliacaoSatisfacao: updatedAvaliacao,
      nps: Math.round(media)
    });

    toast.success('Nota de satisfação atualizada com sucesso!');
  };

  const handleSaveSurveyFromModal = (surveyData: AvaliacaoSatisfacao) => {
    onUpdateOS(os.id, {
      avaliacaoSatisfacao: surveyData,
      nps: Math.round(surveyData.mediaGeral || 5)
    });
    setShowSurveyModal(false);
    toast.success('Pesquisa de satisfação salva na Ordem de Serviço!');
  };

  const categories = [
    { key: 'atendimento' as const, label: 'Atendimento', val: avaliacao.atendimento },
    { key: 'profissionais' as const, label: 'Profissionais', val: avaliacao.profissionais },
    { key: 'qualidade' as const, label: 'Qualidade', val: avaliacao.qualidade },
    { key: 'preco' as const, label: 'Preço', val: avaliacao.preco },
    { key: 'prazo' as const, label: 'Prazo', val: avaliacao.prazo },
  ];

  const mediaGeral = avaliacao.mediaGeral || 5;

  return (
    <div className="bg-card border border-border/80 rounded-3xl p-5 sm:p-6 shadow-sm space-y-5 transition-all print:hidden">
      {/* Cabeçalho do Card */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border/60 pb-4">
        <div className="flex items-center gap-3">
          <div className="p-3 bg-amber-500/10 text-amber-500 rounded-2xl border border-amber-500/20 shadow-2xs">
            <HeartHandshake className="w-6 h-6" />
          </div>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h3 className="text-sm font-black text-foreground uppercase tracking-tight">
                Pesquisa de Satisfação do Cliente
              </h3>
              {os.avaliacaoSatisfacao?.origemLink ? (
                <span className="px-2.5 py-0.5 rounded-full bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border border-emerald-500/30 text-[10px] font-black uppercase flex items-center gap-1">
                  <CheckCircle2 className="w-3 h-3" /> Respondido via Link Seguro
                </span>
              ) : os.avaliacaoSatisfacao ? (
                <span className="px-2.5 py-0.5 rounded-full bg-blue-500/15 text-blue-600 dark:text-blue-400 border border-blue-500/30 text-[10px] font-black uppercase flex items-center gap-1">
                  <UserCheck className="w-3 h-3" /> Registrado Internamente
                </span>
              ) : (
                <span className="px-2.5 py-0.5 rounded-full bg-amber-500/15 text-amber-600 dark:text-amber-400 border border-amber-500/30 text-[10px] font-black uppercase flex items-center gap-1">
                  <Sparkles className="w-3 h-3" /> Aguardando Avaliação
                </span>
              )}
            </div>
            <p className="text-xs text-muted-foreground mt-0.5">
              Avaliação de 1 a 5 estrelas das 5 palavras-chave principais do atendimento.
            </p>
          </div>
        </div>

        {/* Média Geral Badge e Ações */}
        <div className="flex items-center gap-3">
          <div className="bg-amber-500/10 border border-amber-500/30 px-3.5 py-1.5 rounded-2xl text-center">
            <span className="text-[10px] font-black text-amber-600 dark:text-amber-400 uppercase tracking-widest block">Média Geral</span>
            <div className="flex items-center gap-1 text-amber-500 font-black text-base leading-none mt-0.5">
              <Star className="w-4 h-4 fill-amber-500" />
              <span>{mediaGeral.toFixed(1)} / 5.0</span>
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              toast.info('Encaminhando avaliação para a fila do Pós-Venda...');
              navigate(`/pos-venda?clienteId=${os.clienteId}`);
            }}
            className="px-4 py-2.5 bg-primary/10 hover:bg-primary/20 text-primary border border-primary/30 rounded-xl text-xs font-black uppercase tracking-wider transition-all flex items-center gap-2 cursor-pointer shadow-2xs hover:scale-[1.02]"
            title="Ver e gerenciar ações no módulo de Pós-Venda"
          >
            <span>Ir para Pós-Vendas</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Grade com as 5 palavras-chave e escala ⭐⭐⭐⭐⭐ */}
      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-5 gap-3">
        {categories.map((cat) => (
          <div 
            key={cat.key} 
            className="bg-secondary/40 border border-border/60 rounded-2xl p-3.5 flex flex-col items-center justify-between text-center gap-2 hover:border-border transition-all"
          >
            <span className="text-xs font-black uppercase tracking-wider text-foreground">
              {cat.label}
            </span>

            <div className="flex items-center gap-0.5">
              {[1, 2, 3, 4, 5].map((star) => {
                const isFilled = cat.val >= star;
                return (
                  <button
                    key={star}
                    type="button"
                    onClick={() => handleUpdateCategoryRating(cat.key, star)}
                    className={`p-1 transition-all cursor-pointer hover:scale-125 ${
                      isFilled ? 'text-amber-500' : 'text-muted-foreground/30 hover:text-amber-400'
                    }`}
                    title={`${cat.label}: ${star} estrela${star > 1 ? 's' : ''}`}
                  >
                    <Star className={`w-4 h-4 ${isFilled ? 'fill-amber-500' : ''}`} />
                  </button>
                );
              })}
            </div>

            <span className="text-[10px] font-mono font-bold text-muted-foreground bg-background px-2 py-0.5 rounded-full border border-border/40">
              {cat.val} / 5
            </span>
          </div>
        ))}
      </div>

      {/* Botão de Pesquisa Rápida Modal */}
      <div className="flex items-center justify-between pt-1 text-xs text-muted-foreground">
        <span className="hidden sm:inline">
          * A avaliação enviada pelo cliente no link de assinatura é sincronizada automaticamente nesta tela.
        </span>
        <button
          type="button"
          onClick={() => setShowSurveyModal(true)}
          className="px-3.5 py-1.5 bg-secondary hover:bg-secondary/80 text-foreground border border-border rounded-xl font-bold text-xs transition-all flex items-center gap-1.5 cursor-pointer ml-auto"
        >
          <Share2 className="w-3.5 h-3.5 text-primary" />
          Preencher / Editar Pesquisa Rápida
        </button>
      </div>

      <QuickSatisfactionSurveyModal
        isOpen={showSurveyModal}
        onClose={() => setShowSurveyModal(false)}
        onSave={handleSaveSurveyFromModal}
        initialData={os.avaliacaoSatisfacao}
      />
    </div>
  );
}
