"use client";

import { useMemo } from 'react';
import { Calendar, Sparkles, Zap, CheckCircle2, ChevronRight, Tag, Megaphone, ArrowUpRight } from 'lucide-react';
import type { AcaoCalendarioMarketing } from '@/types/marketing';
import { CALENDARIO_MARKETING_ANUAL } from '@/data/sampleMarketingData';

interface Props {
  onCriarCampanhaFromCalendario: (acao: AcaoCalendarioMarketing) => void;
}

const MESES_NOMES = [
  'Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho',
  'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'
];

export function MarketingCalendarioTab({ onCriarCampanhaFromCalendario }: Props) {
  const mesAtualIdx = new Date().getMonth(); // 0 = Jan, 11 = Dez
  const mesAtualAcao = CALENDARIO_MARKETING_ANUAL[mesAtualIdx] || CALENDARIO_MARKETING_ANUAL[0];

  return (
    <div className="space-y-6 animate-in fade-in duration-300">
      {/* Banner do Mês Atual em Destaque */}
      {mesAtualAcao && (
        <div className="bg-gradient-to-r from-primary/15 via-primary/10 to-card border-2 border-primary/30 rounded-2xl p-6 shadow-sm relative overflow-hidden">
          <div className="flex flex-col lg:flex-row items-start lg:items-center justify-between gap-6 relative z-10">
            <div className="space-y-2">
              <div className="flex items-center gap-2">
                <span className="px-3 py-1 rounded-full text-xs font-black uppercase tracking-wider bg-primary text-primary-foreground">
                  ⭐ Oportunidade do Mês Atual ({MESES_NOMES[mesAtualAcao.mes - 1]})
                </span>
                <span className="text-xs font-bold text-primary flex items-center gap-1">
                  <Sparkles className="w-3.5 h-3.5" /> Alta Demanda Sazonal
                </span>
              </div>
              <h2 className="text-2xl font-black text-foreground">
                {mesAtualAcao.titulo}
              </h2>
              <p className="text-sm text-muted-foreground max-w-2xl">
                {mesAtualAcao.descricao}
              </p>
              <div className="flex items-center gap-2 pt-1 flex-wrap">
                <span className="text-xs font-bold text-foreground">Serviços Foco:</span>
                {mesAtualAcao.servicosFoco.map((s, idx) => (
                  <span key={idx} className="px-2.5 py-0.5 rounded-lg text-xs font-bold bg-card border border-primary/30 text-primary">
                    {s}
                  </span>
                ))}
              </div>
            </div>

            <button
              onClick={() => onCriarCampanhaFromCalendario(mesAtualAcao)}
              className="px-6 py-3 bg-primary text-primary-foreground text-sm font-bold rounded-xl hover:bg-primary/90 transition-all shadow-lg shadow-primary/25 flex items-center gap-2 shrink-0"
            >
              <Zap className="w-4 h-4" /> Ativar Campanha deste Mês
            </button>
          </div>
        </div>
      )}

      {/* Grid Anual 12 Meses */}
      <div>
        <div className="flex items-center justify-between mb-4">
          <div>
            <h3 className="text-sm font-black text-foreground uppercase tracking-wider flex items-center gap-2">
              <Calendar className="w-4 h-4 text-primary" /> Calendário Anual de Campanhas Automotivas
            </h3>
            <p className="text-xs text-muted-foreground">
              Planejamento estratégico mês a mês com temas de alto impacto comercial no setor mecânico
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {CALENDARIO_MARKETING_ANUAL.map((item, idx) => {
            const isMesAtual = (item.mes - 1) === mesAtualIdx;
            const nomeDoMes = MESES_NOMES[item.mes - 1] || `Mês ${item.mes}`;

            return (
              <div
                key={item.id}
                className={`bg-card border rounded-2xl p-5 shadow-sm space-y-4 flex flex-col justify-between transition-all hover:border-primary/50 ${
                  isMesAtual ? 'border-primary ring-2 ring-primary/20' : 'border-border/80'
                }`}
              >
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between">
                    <span className={`px-2.5 py-0.5 rounded-md text-xs font-black uppercase tracking-wider ${
                      isMesAtual ? 'bg-primary text-primary-foreground' : 'bg-muted text-foreground'
                    }`}>
                      {nomeDoMes}
                    </span>
                    {isMesAtual && (
                      <span className="text-[10px] font-black text-primary uppercase">
                        Mês Vigente
                      </span>
                    )}
                  </div>

                  <h4 className="text-base font-black text-foreground leading-snug">
                    {item.titulo}
                  </h4>

                  <p className="text-xs text-muted-foreground leading-relaxed">
                    {item.descricao}
                  </p>

                  <div className="space-y-1 pt-1">
                    <span className="text-[10px] font-black text-muted-foreground uppercase block">
                      Serviços Recomendados:
                    </span>
                    <div className="flex flex-wrap gap-1.5">
                      {item.servicosFoco.map((serv, sIdx) => (
                        <span 
                          key={sIdx}
                          className="px-2 py-0.5 rounded-md text-[11px] font-medium bg-muted/60 text-foreground border border-border/60"
                        >
                          {serv}
                        </span>
                      ))}
                    </div>
                  </div>

                  {item.dicaEstrategica && (
                    <div className="p-3 rounded-xl bg-primary/5 border border-primary/10 text-xs text-foreground space-y-1">
                      <span className="text-[10px] font-black text-primary uppercase block">
                        💡 Dica Estratégica:
                      </span>
                      <p className="font-semibold text-[11px]">{item.dicaEstrategica}</p>
                    </div>
                  )}
                </div>

                <button
                  onClick={() => onCriarCampanhaFromCalendario(item)}
                  className="w-full mt-3 py-2 bg-card hover:bg-primary text-foreground hover:text-primary-foreground border border-border rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-1.5 group"
                >
                  <span>Criar Campanha</span>
                  <ChevronRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 transition-transform" />
                </button>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
