"use client";

import { useState, useMemo } from 'react';
import { 
  Megaphone, PieChart, Target, Sparkles, Calendar, 
  MessageSquare, Plus, CheckCircle2, TrendingUp, HelpCircle
} from 'lucide-react';
import { useApp } from '@/contexts/AppContext';
import type { CampanhaMarketing, SugestaoIAMarketing, AcaoCalendarioMarketing, LinkWhatsAppRastreavel, StatusCampanha } from '@/types/marketing';
import { MarketingResumoTab } from '@/components/marketing/MarketingResumoTab';
import { MarketingCampanhasTab } from '@/components/marketing/MarketingCampanhasTab';
import { MarketingIATab } from '@/components/marketing/MarketingIATab';
import { MarketingCalendarioTab } from '@/components/marketing/MarketingCalendarioTab';
import { MarketingRastreamentoTab } from '@/components/marketing/MarketingRastreamentoTab';
import { ModalCampanha } from '@/components/marketing/ModalCampanha';
import { DEFAULT_CAMPANHAS_MARKETING, DEFAULT_LINKS_MARKETING, DEFAULT_SUGESTOES_IA_MARKETING } from '@/data/sampleMarketingData';
import { toast } from 'sonner';

type MarketingTab = 'resumo' | 'campanhas' | 'ia' | 'calendario' | 'captacao';

export function MarketingPage() {
  const { data, updateData } = useApp();
  const [activeTab, setActiveTab] = useState<MarketingTab>('resumo');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [campanhaParaEditar, setCampanhaParaEditar] = useState<CampanhaMarketing | null>(null);

  // Dados com fallback seguro
  const campanhas: CampanhaMarketing[] = useMemo(() => {
    return Array.isArray(data.campanhasMarketing) && data.campanhasMarketing.length > 0
      ? data.campanhasMarketing
      : DEFAULT_CAMPANHAS_MARKETING;
  }, [data.campanhasMarketing]);

  const links: LinkWhatsAppRastreavel[] = useMemo(() => {
    return Array.isArray(data.linksMarketing) && data.linksMarketing.length > 0
      ? data.linksMarketing
      : DEFAULT_LINKS_MARKETING;
  }, [data.linksMarketing]);

  const sugestoes: SugestaoIAMarketing[] = useMemo(() => {
    return Array.isArray(data.sugestoesIAMarketing) && data.sugestoesIAMarketing.length > 0
      ? data.sugestoesIAMarketing
      : DEFAULT_SUGESTOES_IA_MARKETING;
  }, [data.sugestoesIAMarketing]);

  // Handlers de persistência
  const handleSalvarCampanha = (campanha: CampanhaMarketing) => {
    let novasCampanhas: CampanhaMarketing[];
    const existe = campanhas.some(c => c.id === campanha.id);
    
    if (existe) {
      novasCampanhas = campanhas.map(c => c.id === campanha.id ? campanha : c);
      toast.success(`Campanha "${campanha.nome}" atualizada com sucesso!`);
    } else {
      novasCampanhas = [campanha, ...campanhas];
      toast.success(`Campanha "${campanha.nome}" criada com sucesso!`);
    }

    updateData({ campanhasMarketing: novasCampanhas });
  };

  const handleExcluirCampanha = (id: string) => {
    const novas = campanhas.filter(c => c.id !== id);
    updateData({ campanhasMarketing: novas });
    toast.success('Campanha excluída.');
  };

  const handleAtualizarStatus = (id: string, status: StatusCampanha) => {
    const novas = campanhas.map(c => c.id === id ? { ...c, status } : c);
    updateData({ campanhasMarketing: novas });
    toast.success(`Status atualizado para "${status}".`);
  };

  const handleSalvarSugestoes = (novasSugestoes: SugestaoIAMarketing[]) => {
    updateData({ sugestoesIAMarketing: novasSugestoes });
  };

  const handleSalvarLinks = (novosLinks: LinkWhatsAppRastreavel[]) => {
    updateData({ linksMarketing: novosLinks });
  };

  const handleCriarCampanhaFromSugestao = (sug: SugestaoIAMarketing) => {
    const nova: CampanhaMarketing = {
      id: `camp-sug-${Date.now()}`,
      nome: `Ação IA: ${sug.titulo}`,
      canal: 'meta_ads',
      status: 'planejada',
      dataInicio: new Date().toISOString().split('T')[0],
      orcamentoInvestido: 400,
      servicoFoco: sug.servicoSugerido,
      descricao: sug.justificativa,
      tagRastreamento: sug.servicoSugerido.toLowerCase().replace(/[^a-z0-9]/g, '-').slice(0, 20),
      cliques: 0,
      leadsGerados: 0,
      orcamentosGerados: 0,
      vendasFechadas: 0,
      receitaGerada: 0,
      notas: sug.planoAcao?.join(' | ')
    };
    setCampanhaParaEditar(nova);
    setIsModalOpen(true);
  };

  const handleCriarCampanhaFromCalendario = (acao: AcaoCalendarioMarketing) => {
    const nova: CampanhaMarketing = {
      id: `camp-cal-${Date.now()}`,
      nome: `${acao.mes}: ${acao.tema}`,
      canal: 'meta_ads',
      status: 'ativa',
      dataInicio: new Date().toISOString().split('T')[0],
      orcamentoInvestido: 500,
      servicoFoco: acao.servicosFoco[0] || 'Revisão Geral',
      descricao: acao.descricao,
      tagRastreamento: `camp-${acao.mes.toLowerCase()}`,
      cliques: 0,
      leadsGerados: 0,
      orcamentosGerados: 0,
      vendasFechadas: 0,
      receitaGerada: 0,
      notas: acao.sugestaoCopy
    };
    setCampanhaParaEditar(nova);
    setIsModalOpen(true);
  };

  return (
    <div className="p-4 sm:p-6 lg:p-8 space-y-6 max-w-7xl mx-auto">
      {/* Header Principal da Página */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2.5">
            <div className="p-2.5 bg-primary/10 rounded-2xl text-primary border border-primary/20">
              <Megaphone className="w-6 h-6" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-xl sm:text-2xl font-black text-foreground tracking-tight">
                  Marketing & Tráfego Comercial
                </h1>
                <span className="px-2 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider bg-primary/10 text-primary border border-primary/20">
                  Módulo Integrado
                </span>
              </div>
              <p className="text-xs sm:text-sm text-muted-foreground">
                Gestão de campanhas, ROAS, IA de oportunidades sazonais e captação via WhatsApp
              </p>
            </div>
          </div>
        </div>

        {/* Botão de Criação Rápida */}
        <button
          onClick={() => {
            setCampanhaParaEditar(null);
            setIsModalOpen(true);
          }}
          className="px-4 py-2.5 bg-primary text-primary-foreground text-xs font-bold rounded-xl hover:bg-primary/90 transition-all shadow-md shadow-primary/25 flex items-center justify-center gap-2 shrink-0 self-start md:self-auto"
        >
          <Plus className="w-4 h-4" /> Nova Campanha
        </button>
      </div>

      {/* Tabs Navigation */}
      <div className="border-b border-border/80 pb-px">
        <nav className="flex items-center gap-2 overflow-x-auto scrollbar-none py-1">
          <button
            onClick={() => setActiveTab('resumo')}
            className={`px-4 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-2 shrink-0 ${
              activeTab === 'resumo'
                ? 'bg-primary text-primary-foreground shadow-sm'
                : 'text-muted-foreground hover:text-foreground hover:bg-muted'
            }`}
          >
            <PieChart className="w-4 h-4" />
            Visão Geral & ROAS
          </button>

          <button
            onClick={() => setActiveTab('campanhas')}
            className={`px-4 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-2 shrink-0 ${
              activeTab === 'campanhas'
                ? 'bg-primary text-primary-foreground shadow-sm'
                : 'text-muted-foreground hover:text-foreground hover:bg-muted'
            }`}
          >
            <Target className="w-4 h-4" />
            Campanhas & Anúncios
            <span className={`text-[10px] px-1.5 py-0.2 rounded-full font-black ${activeTab === 'campanhas' ? 'bg-primary-foreground/20 text-white' : 'bg-muted text-muted-foreground'}`}>
              {campanhas.length}
            </span>
          </button>

          <button
            onClick={() => setActiveTab('ia')}
            className={`px-4 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-2 shrink-0 ${
              activeTab === 'ia'
                ? 'bg-primary text-primary-foreground shadow-sm'
                : 'text-muted-foreground hover:text-foreground hover:bg-muted'
            }`}
          >
            <Sparkles className="w-4 h-4 text-amber-500" />
            IA & Pontos Fortes
          </button>

          <button
            onClick={() => setActiveTab('calendario')}
            className={`px-4 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-2 shrink-0 ${
              activeTab === 'calendario'
                ? 'bg-primary text-primary-foreground shadow-sm'
                : 'text-muted-foreground hover:text-foreground hover:bg-muted'
            }`}
          >
            <Calendar className="w-4 h-4" />
            Calendário Sazonal
          </button>

          <button
            onClick={() => setActiveTab('captacao')}
            className={`px-4 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-2 shrink-0 ${
              activeTab === 'captacao'
                ? 'bg-primary text-primary-foreground shadow-sm'
                : 'text-muted-foreground hover:text-foreground hover:bg-muted'
            }`}
          >
            <MessageSquare className="w-4 h-4" />
            WhatsApp & QR Codes
          </button>
        </nav>
      </div>

      {/* Conteúdo da Tab Ativa */}
      <div className="pt-2">
        {activeTab === 'resumo' && (
          <MarketingResumoTab
            campanhas={campanhas}
            data={data}
            onNovaCampanha={() => {
              setCampanhaParaEditar(null);
              setIsModalOpen(true);
            }}
            onVerCampanhas={() => setActiveTab('campanhas')}
            onVerIA={() => setActiveTab('ia')}
          />
        )}

        {activeTab === 'campanhas' && (
          <MarketingCampanhasTab
            campanhas={campanhas}
            onNovaCampanha={() => {
              setCampanhaParaEditar(null);
              setIsModalOpen(true);
            }}
            onEditarCampanha={(camp) => {
              setCampanhaParaEditar(camp);
              setIsModalOpen(true);
            }}
            onExcluirCampanha={handleExcluirCampanha}
            onAtualizarStatus={handleAtualizarStatus}
          />
        )}

        {activeTab === 'ia' && (
          <MarketingIATab
            data={data}
            sugestoes={sugestoes}
            onSalvarSugestoes={handleSalvarSugestoes}
            onCriarCampanhaFromSugestao={handleCriarCampanhaFromSugestao}
          />
        )}

        {activeTab === 'calendario' && (
          <MarketingCalendarioTab
            onCriarCampanhaFromCalendario={handleCriarCampanhaFromCalendario}
          />
        )}

        {activeTab === 'captacao' && (
          <MarketingRastreamentoTab
            links={links}
            data={data}
            onSalvarLinks={handleSalvarLinks}
          />
        )}
      </div>

      {/* Modal de Criação / Edição de Campanha */}
      <ModalCampanha
        isOpen={isModalOpen}
        onClose={() => {
          setIsModalOpen(false);
          setCampanhaParaEditar(null);
        }}
        onSave={handleSalvarCampanha}
        campanhaParaEditar={campanhaParaEditar}
      />
    </div>
  );
}

export default MarketingPage;
