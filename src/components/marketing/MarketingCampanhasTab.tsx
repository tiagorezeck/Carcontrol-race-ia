"use client";

import { useState, useMemo } from 'react';
import { 
  Megaphone, Plus, Search, Filter, Play, Pause, CheckCircle, 
  Trash2, Edit3, Tag, DollarSign, TrendingUp, Users, Target, 
  ExternalLink, Copy, Check, Hash
} from 'lucide-react';
import type { CampanhaMarketing, CanalMarketing, StatusCampanha } from '@/types/marketing';
import { toast } from 'sonner';

interface Props {
  campanhas: CampanhaMarketing[];
  onNovaCampanha: () => void;
  onEditarCampanha: (campanha: CampanhaMarketing) => void;
  onExcluirCampanha: (id: string) => void;
  onAtualizarStatus: (id: string, status: StatusCampanha) => void;
}

const CANAL_LABELS: Record<string, string> = {
  meta_ads: 'Meta Ads (Instagram/Facebook)',
  google_ads: 'Google Ads (Pesquisa)',
  whatsapp: 'WhatsApp / Reativação',
  panfleto: 'Panfletagem & Local',
  indicacao: 'Programa de Indicação',
  outro: 'Outro Canal'
};

const CANAL_BADGES: Record<string, { bg: string; text: string }> = {
  meta_ads: { bg: 'bg-blue-500/10 border-blue-500/20 text-blue-500', text: 'Instagram / Facebook' },
  google_ads: { bg: 'bg-red-500/10 border-red-500/20 text-red-500', text: 'Google Ads' },
  whatsapp: { bg: 'bg-emerald-500/10 border-emerald-500/20 text-emerald-500', text: 'WhatsApp' },
  panfleto: { bg: 'bg-amber-500/10 border-amber-500/20 text-amber-500', text: 'Panfletos / Local' },
  indicacao: { bg: 'bg-purple-500/10 border-purple-500/20 text-purple-500', text: 'Indicação' },
  outro: { bg: 'bg-slate-500/10 border-slate-500/20 text-slate-500', text: 'Outro' }
};

const STATUS_CONFIG: Record<StatusCampanha, { label: string; bg: string; text: string }> = {
  ativa: { label: 'Ativa', bg: 'bg-emerald-500/10 border-emerald-500/20 text-emerald-500' },
  planejada: { label: 'Planejada', bg: 'bg-amber-500/10 border-amber-500/20 text-amber-500' },
  pausada: { label: 'Pausada', bg: 'bg-orange-500/10 border-orange-500/20 text-orange-500' },
  finalizada: { label: 'Finalizada', bg: 'bg-muted border-border text-muted-foreground' }
};

export function MarketingCampanhasTab({
  campanhas,
  onNovaCampanha,
  onEditarCampanha,
  onExcluirCampanha,
  onAtualizarStatus
}: Props) {
  const [busca, setBusca] = useState('');
  const [filtroStatus, setFiltroStatus] = useState<string>('todos');
  const [filtroCanal, setFiltroCanal] = useState<string>('todos');
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const campanhasFiltradas = useMemo(() => {
    return campanhas.filter(c => {
      const matchBusca = !busca || 
        c.nome.toLowerCase().includes(busca.toLowerCase()) ||
        c.servicoFoco?.toLowerCase().includes(busca.toLowerCase()) ||
        c.codigoCupom?.toLowerCase().includes(busca.toLowerCase()) ||
        c.tagRastreamento?.toLowerCase().includes(busca.toLowerCase());
      
      const matchStatus = filtroStatus === 'todos' || c.status === filtroStatus;
      const matchCanal = filtroCanal === 'todos' || c.canal === filtroCanal;

      return matchBusca && matchStatus && matchCanal;
    });
  }, [campanhas, busca, filtroStatus, filtroCanal]);

  const handleCopyTag = (tag: string, id: string) => {
    navigator.clipboard.writeText(tag);
    setCopiedId(id);
    toast.success(`Tag "${tag}" copiada para a área de transferência!`);
    setTimeout(() => setCopiedId(null), 2000);
  };

  return (
    <div className="space-y-6 animate-in fade-in duration-300">
      {/* Top Controls */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-4">
        <div className="flex flex-1 items-center gap-3">
          {/* Campo de Busca */}
          <div className="relative flex-1 max-w-md">
            <Search className="w-4 h-4 absolute left-3.5 top-3 text-muted-foreground" />
            <input
              type="text"
              value={busca}
              onChange={e => setBusca(e.target.value)}
              placeholder="Buscar por nome, serviço, cupom ou tag..."
              className="w-full pl-9 pr-4 py-2 bg-card border border-input rounded-xl text-sm font-medium focus:outline-none focus:ring-2 focus:ring-primary/30"
            />
          </div>

          {/* Filtro Status */}
          <select
            value={filtroStatus}
            onChange={e => setFiltroStatus(e.target.value)}
            className="px-3 py-2 bg-card border border-input rounded-xl text-xs font-semibold text-foreground focus:outline-none focus:ring-2 focus:ring-primary/30"
          >
            <option value="todos">Todos os Status</option>
            <option value="ativa">🟢 Ativas</option>
            <option value="planejada">🟡 Planejadas</option>
            <option value="pausada">🟠 Pausadas</option>
            <option value="finalizada">⚪ Finalizadas</option>
          </select>

          {/* Filtro Canal */}
          <select
            value={filtroCanal}
            onChange={e => setFiltroCanal(e.target.value)}
            className="px-3 py-2 bg-card border border-input rounded-xl text-xs font-semibold text-foreground focus:outline-none focus:ring-2 focus:ring-primary/30"
          >
            <option value="todos">Todos os Canais</option>
            <option value="meta_ads">Meta Ads</option>
            <option value="google_ads">Google Ads</option>
            <option value="whatsapp">WhatsApp</option>
            <option value="panfleto">Panfletagem</option>
            <option value="indicacao">Indicação</option>
          </select>
        </div>

        <button
          onClick={onNovaCampanha}
          className="px-4 py-2.5 bg-primary text-primary-foreground text-xs font-bold rounded-xl hover:bg-primary/90 transition-all shadow-md shadow-primary/20 flex items-center justify-center gap-2"
        >
          <Plus className="w-4 h-4" /> Criar Campanha
        </button>
      </div>

      {/* Lista de Campanhas em Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {campanhasFiltradas.length > 0 ? (
          campanhasFiltradas.map(camp => {
            const roas = camp.orcamentoInvestido && camp.orcamentoInvestido > 0 
              ? ((camp.receitaGerada || 0) / camp.orcamentoInvestido).toFixed(1) 
              : '0';
            
            const cac = camp.vendasFechadas && camp.vendasFechadas > 0
              ? ((camp.orcamentoInvestido || 0) / camp.vendasFechadas)
              : 0;

            const taxaConversao = camp.leadsGerados && camp.leadsGerados > 0
              ? (((camp.vendasFechadas || 0) / camp.leadsGerados) * 100).toFixed(0)
              : '0';

            const badgeCanal = CANAL_BADGES[camp.canal] || CANAL_BADGES.outro;
            const badgeStatus = STATUS_CONFIG[camp.status] || STATUS_CONFIG.ativa;

            return (
              <div 
                key={camp.id}
                className="bg-card border border-border/80 rounded-2xl p-5 shadow-sm space-y-4 hover:border-primary/40 transition-all group relative overflow-hidden"
              >
                {/* Header Card */}
                <div className="flex items-start justify-between gap-3">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className={`px-2.5 py-0.5 rounded-md text-[10px] font-black uppercase tracking-wider border ${badgeCanal.bg}`}>
                        {badgeCanal.text}
                      </span>
                      <span className={`px-2 py-0.5 rounded-md text-[10px] font-bold border ${badgeStatus.bg}`}>
                        {badgeStatus.label}
                      </span>
                      {camp.codigoCupom && (
                        <span className="px-2 py-0.5 rounded-md text-[10px] font-mono font-black bg-primary/10 text-primary border border-primary/20 flex items-center gap-1">
                          <Tag className="w-3 h-3" /> {camp.codigoCupom}
                        </span>
                      )}
                    </div>
                    <h3 className="text-base font-black text-foreground pt-1">
                      {camp.nome}
                    </h3>
                    {camp.servicoFoco && (
                      <p className="text-xs font-semibold text-primary">
                        🎯 Foco: {camp.servicoFoco}
                      </p>
                    )}
                  </div>

                  {/* Actions */}
                  <div className="flex items-center gap-1 opacity-80 group-hover:opacity-100 transition-opacity">
                    <button
                      onClick={() => onEditarCampanha(camp)}
                      title="Editar Campanha"
                      className="p-1.5 rounded-lg text-muted-foreground hover:text-foreground hover:bg-muted transition-colors"
                    >
                      <Edit3 className="w-4 h-4" />
                    </button>
                    {camp.status === 'ativa' ? (
                      <button
                        onClick={() => onAtualizarStatus(camp.id, 'pausada')}
                        title="Pausar Campanha"
                        className="p-1.5 rounded-lg text-amber-500 hover:bg-amber-500/10 transition-colors"
                      >
                        <Pause className="w-4 h-4" />
                      </button>
                    ) : (
                      <button
                        onClick={() => onAtualizarStatus(camp.id, 'ativa')}
                        title="Ativar Campanha"
                        className="p-1.5 rounded-lg text-emerald-500 hover:bg-emerald-500/10 transition-colors"
                      >
                        <Play className="w-4 h-4" />
                      </button>
                    )}
                    <button
                      onClick={() => {
                        if (confirm(`Deseja realmente excluir a campanha "${camp.nome}"?`)) {
                          onExcluirCampanha(camp.id);
                        }
                      }}
                      title="Excluir Campanha"
                      className="p-1.5 rounded-lg text-muted-foreground hover:text-destructive hover:bg-destructive/10 transition-colors"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                {camp.descricao && (
                  <p className="text-xs text-muted-foreground line-clamp-2">
                    {camp.descricao}
                  </p>
                )}

                {/* Métricas Principais em Grid */}
                <div className="grid grid-cols-4 gap-2 pt-2 border-t border-border/60 text-center">
                  <div className="p-2 rounded-xl bg-muted/40 border border-border/40">
                    <span className="text-[9px] font-bold text-muted-foreground uppercase block">Investido</span>
                    <span className="text-xs font-black text-foreground">
                      {(camp.orcamentoInvestido || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}
                    </span>
                  </div>

                  <div className="p-2 rounded-xl bg-emerald-500/5 border border-emerald-500/20">
                    <span className="text-[9px] font-bold text-emerald-500 uppercase block">Faturado</span>
                    <span className="text-xs font-black text-emerald-600 dark:text-emerald-400">
                      {(camp.receitaGerada || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}
                    </span>
                  </div>

                  <div className="p-2 rounded-xl bg-blue-500/5 border border-blue-500/20">
                    <span className="text-[9px] font-bold text-blue-500 uppercase block">ROAS</span>
                    <span className="text-xs font-black text-blue-600 dark:text-blue-400">
                      {roas}x
                    </span>
                  </div>

                  <div className="p-2 rounded-xl bg-purple-500/5 border border-purple-500/20">
                    <span className="text-[9px] font-bold text-purple-500 uppercase block">Vendas / OSs</span>
                    <span className="text-xs font-black text-purple-600 dark:text-purple-400">
                      {camp.vendasFechadas || 0} ({taxaConversao}%)
                    </span>
                  </div>
                </div>

                {/* Footer com Tag e Detalhes */}
                <div className="flex items-center justify-between text-[11px] text-muted-foreground pt-1">
                  <div className="flex items-center gap-2">
                    <span>Início: {new Date(camp.dataInicio).toLocaleDateString('pt-BR')}</span>
                    {camp.tagRastreamento && (
                      <button
                        onClick={() => handleCopyTag(camp.tagRastreamento!, camp.id)}
                        className="font-mono text-[10px] text-primary bg-primary/10 px-2 py-0.5 rounded flex items-center gap-1 hover:bg-primary/20 transition-colors"
                      >
                        {copiedId === camp.id ? <Check className="w-3 h-3 text-emerald-500" /> : <Hash className="w-3 h-3" />}
                        #{camp.tagRastreamento}
                      </button>
                    )}
                  </div>

                  {cac > 0 && (
                    <span className="font-bold text-foreground">
                      CAC: {cac.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}
                    </span>
                  )}
                </div>
              </div>
            );
          })
        ) : (
          <div className="col-span-full bg-card border border-dashed border-border rounded-2xl p-12 text-center space-y-3">
            <Megaphone className="w-10 h-10 text-muted-foreground/50 mx-auto" />
            <h3 className="text-sm font-bold text-foreground">Nenhuma campanha encontrada</h3>
            <p className="text-xs text-muted-foreground max-w-sm mx-auto">
              Crie campanhas para acompanhar o retorno do seu tráfego no Instagram, Google e WhatsApp.
            </p>
            <button
              onClick={onNovaCampanha}
              className="px-4 py-2 bg-primary text-primary-foreground text-xs font-bold rounded-xl hover:bg-primary/90 transition-colors inline-flex items-center gap-2"
            >
              <Plus className="w-4 h-4" /> Criar Primeira Campanha
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
