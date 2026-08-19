"use client";

import { useState, useEffect } from 'react';
import { X, DollarSign, Target, Calendar, Tag, Megaphone, Hash, Check } from 'lucide-react';
import type { CampanhaMarketing, CanalMarketing, StatusCampanha } from '@/types/marketing';

interface Props {
  isOpen: boolean;
  onClose: () => void;
  onSave: (campanha: CampanhaMarketing) => void;
  campanhaParaEditar?: CampanhaMarketing | null;
  servicosSugeridos?: string[];
}

export function ModalCampanha({ isOpen, onClose, onSave, campanhaParaEditar, servicosSugeridos = [] }: Props) {
  const [nome, setNome] = useState('');
  const [canal, setCanal] = useState<CanalMarketing>('meta_ads');
  const [status, setStatus] = useState<StatusCampanha>('ativa');
  const [dataInicio, setDataInicio] = useState(new Date().toISOString().split('T')[0]);
  const [dataFim, setDataFim] = useState('');
  const [orcamentoInvestido, setOrcamentoInvestido] = useState<number>(500);
  const [servicoFoco, setServicoFoco] = useState('');
  const [publicoAlvo, setPublicoAlvo] = useState('');
  const [descricao, setDescricao] = useState('');
  const [codigoCupom, setCodigoCupom] = useState('');
  const [tagRastreamento, setTagRastreamento] = useState('');
  const [cliques, setCliques] = useState<number>(0);
  const [leadsGerados, setLeadsGerados] = useState<number>(0);
  const [orcamentosGerados, setOrcamentosGerados] = useState<number>(0);
  const [vendasFechadas, setVendasFechadas] = useState<number>(0);
  const [receitaGerada, setReceitaGerada] = useState<number>(0);
  const [notas, setNotas] = useState('');

  useEffect(() => {
    if (campanhaParaEditar) {
      setNome(campanhaParaEditar.nome || '');
      setCanal(campanhaParaEditar.canal || 'meta_ads');
      setStatus(campanhaParaEditar.status || 'ativa');
      setDataInicio(campanhaParaEditar.dataInicio || new Date().toISOString().split('T')[0]);
      setDataFim(campanhaParaEditar.dataFim || '');
      setOrcamentoInvestido(campanhaParaEditar.orcamentoInvestido || 0);
      setServicoFoco(campanhaParaEditar.servicoFoco || '');
      setPublicoAlvo(campanhaParaEditar.publicoAlvo || '');
      setDescricao(campanhaParaEditar.descricao || '');
      setCodigoCupom(campanhaParaEditar.codigoCupom || '');
      setTagRastreamento(campanhaParaEditar.tagRastreamento || '');
      setCliques(campanhaParaEditar.cliques || 0);
      setLeadsGerados(campanhaParaEditar.leadsGerados || 0);
      setOrcamentosGerados(campanhaParaEditar.orcamentosGerados || 0);
      setVendasFechadas(campanhaParaEditar.vendasFechadas || 0);
      setReceitaGerada(campanhaParaEditar.receitaGerada || 0);
      setNotas(campanhaParaEditar.notas || '');
    } else {
      setNome('');
      setCanal('meta_ads');
      setStatus('ativa');
      setDataInicio(new Date().toISOString().split('T')[0]);
      setDataFim('');
      setOrcamentoInvestido(500);
      setServicoFoco(servicosSugeridos[0] || 'Suspensão e Alinhamento');
      setPublicoAlvo('Motoristas locais (raio 15km)');
      setDescricao('');
      setCodigoCupom('');
      setTagRastreamento('');
      setCliques(0);
      setLeadsGerados(0);
      setOrcamentosGerados(0);
      setVendasFechadas(0);
      setReceitaGerada(0);
      setNotas('');
    }
  }, [campanhaParaEditar, isOpen, servicosSugeridos]);

  if (!isOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!nome.trim()) return;

    const novaCampanha: CampanhaMarketing = {
      id: campanhaParaEditar?.id || `camp-${Date.now()}`,
      nome: nome.trim(),
      canal,
      status,
      dataInicio,
      dataFim: dataFim || undefined,
      orcamentoInvestido: Number(orcamentoInvestido) || 0,
      servicoFoco: servicoFoco.trim() || undefined,
      publicoAlvo: publicoAlvo.trim() || undefined,
      descricao: descricao.trim() || undefined,
      codigoCupom: codigoCupom.trim().toUpperCase() || undefined,
      tagRastreamento: tagRastreamento.trim() || undefined,
      cliques: Number(cliques) || 0,
      leadsGerados: Number(leadsGerados) || 0,
      orcamentosGerados: Number(orcamentosGerados) || 0,
      vendasFechadas: Number(vendasFechadas) || 0,
      receitaGerada: Number(receitaGerada) || 0,
      notas: notas.trim() || undefined
    };

    onSave(novaCampanha);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-background/80 backdrop-blur-sm animate-in fade-in duration-200">
      <div className="bg-card w-full max-w-2xl rounded-2xl border border-border shadow-2xl overflow-hidden max-h-[90vh] flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-border bg-muted/40">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-primary/10 rounded-lg text-primary">
              <Megaphone className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-foreground">
                {campanhaParaEditar ? 'Editar Campanha de Marketing' : 'Nova Campanha Comercial'}
              </h2>
              <p className="text-xs text-muted-foreground">Defina o canal, orçamento investido e serviço foco</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-2 text-muted-foreground hover:text-foreground rounded-lg hover:bg-muted transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <form onSubmit={handleSubmit} className="p-6 overflow-y-auto space-y-5 flex-1 scrollbar-thin">
          {/* Nome e Canal */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="sm:col-span-2 space-y-1.5">
              <label className="text-xs font-bold text-foreground uppercase tracking-wider">Nome da Campanha *</label>
              <input
                type="text"
                required
                value={nome}
                onChange={e => setNome(e.target.value)}
                placeholder="Ex: Meta Ads — Revisão de Suspensão e Freios"
                className="w-full px-3.5 py-2 rounded-xl border border-input bg-background text-sm font-medium focus:outline-none focus:ring-2 focus:ring-primary/30"
              />
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-bold text-foreground uppercase tracking-wider">Canal / Mídia</label>
              <select
                value={canal}
                onChange={e => setCanal(e.target.value as CanalMarketing)}
                className="w-full px-3 py-2 rounded-xl border border-input bg-background text-sm font-medium focus:outline-none focus:ring-2 focus:ring-primary/30"
              >
                <option value="meta_ads">Meta Ads (Instagram / Facebook)</option>
                <option value="google_ads">Google Ads (Pesquisa / Maps)</option>
                <option value="whatsapp">WhatsApp / Reativação</option>
                <option value="panfleto">Panfletagem / Postos Locais</option>
                <option value="indicacao">Programa de Indicação</option>
                <option value="outro">Outro Canal</option>
              </select>
            </div>
          </div>

          {/* Status, Orçamento e Período */}
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
            <div className="space-y-1.5">
              <label className="text-xs font-bold text-foreground uppercase tracking-wider">Status</label>
              <select
                value={status}
                onChange={e => setStatus(e.target.value as StatusCampanha)}
                className="w-full px-3 py-2 rounded-xl border border-input bg-background text-sm font-medium focus:outline-none focus:ring-2 focus:ring-primary/30"
              >
                <option value="ativa">🟢 Ativa</option>
                <option value="planejada">🟡 Planejada</option>
                <option value="pausada">🟠 Pausada</option>
                <option value="finalizada">⚪ Finalizada</option>
              </select>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-bold text-foreground uppercase tracking-wider">Investimento (R$)</label>
              <div className="relative">
                <span className="absolute left-3 top-2 text-xs font-bold text-muted-foreground">R$</span>
                <input
                  type="number"
                  min="0"
                  step="10"
                  value={orcamentoInvestido}
                  onChange={e => setOrcamentoInvestido(Number(e.target.value))}
                  className="w-full pl-9 pr-3 py-2 rounded-xl border border-input bg-background text-sm font-bold text-foreground focus:outline-none focus:ring-2 focus:ring-primary/30"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-bold text-foreground uppercase tracking-wider">Início</label>
              <input
                type="date"
                value={dataInicio}
                onChange={e => setDataInicio(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-input bg-background text-xs font-medium focus:outline-none focus:ring-2 focus:ring-primary/30"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-bold text-foreground uppercase tracking-wider">Término (Opcional)</label>
              <input
                type="date"
                value={dataFim}
                onChange={e => setDataFim(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-input bg-background text-xs font-medium focus:outline-none focus:ring-2 focus:ring-primary/30"
              />
            </div>
          </div>

          {/* Serviço Foco e Público-Alvo */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label className="text-xs font-bold text-foreground uppercase tracking-wider">Serviço / Oferta Foco</label>
              <input
                type="text"
                value={servicoFoco}
                onChange={e => setServicoFoco(e.target.value)}
                placeholder="Ex: Suspensão 3D, Amortecedores e Freios"
                className="w-full px-3.5 py-2 rounded-xl border border-input bg-background text-sm font-medium focus:outline-none focus:ring-2 focus:ring-primary/30"
              />
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-bold text-foreground uppercase tracking-wider">Público-Alvo / Segmentação</label>
              <input
                type="text"
                value={publicoAlvo}
                onChange={e => setPublicoAlvo(e.target.value)}
                placeholder="Ex: Moradores do bairro, frotistas, 25-55 anos"
                className="w-full px-3.5 py-2 rounded-xl border border-input bg-background text-sm font-medium focus:outline-none focus:ring-2 focus:ring-primary/30"
              />
            </div>
          </div>

          {/* Código de Cupom e Tag */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label className="text-xs font-bold text-foreground uppercase tracking-wider">Código de Cupom (Opcional)</label>
              <div className="relative">
                <Tag className="w-4 h-4 absolute left-3 top-2.5 text-muted-foreground" />
                <input
                  type="text"
                  value={codigoCupom}
                  onChange={e => setCodigoCupom(e.target.value.toUpperCase())}
                  placeholder="Ex: SUSP3D, FERIAS26"
                  className="w-full pl-9 pr-3 py-2 rounded-xl border border-input bg-background text-sm font-mono font-bold text-primary focus:outline-none focus:ring-2 focus:ring-primary/30 uppercase"
                />
              </div>
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-bold text-foreground uppercase tracking-wider">Tag de Rastreamento</label>
              <div className="relative">
                <Hash className="w-4 h-4 absolute left-3 top-2.5 text-muted-foreground" />
                <input
                  type="text"
                  value={tagRastreamento}
                  onChange={e => setTagRastreamento(e.target.value.toLowerCase().replace(/\s+/g, '-'))}
                  placeholder="Ex: insta-suspensao, google-freios"
                  className="w-full pl-9 pr-3 py-2 rounded-xl border border-input bg-background text-sm font-mono text-foreground focus:outline-none focus:ring-2 focus:ring-primary/30"
                />
              </div>
            </div>
          </div>

          {/* Métricas de Resultados Reais */}
          <div className="p-4 rounded-xl bg-muted/50 border border-border/80 space-y-3">
            <h3 className="text-xs font-black text-foreground uppercase tracking-wider flex items-center gap-2">
              <Target className="w-3.5 h-3.5 text-primary" /> Resultados Atingidos (Métricas Reais)
            </h3>
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
              <div>
                <label className="text-[10px] font-bold text-muted-foreground uppercase">Cliques / Visitas</label>
                <input
                  type="number"
                  min="0"
                  value={cliques}
                  onChange={e => setCliques(Number(e.target.value))}
                  className="w-full mt-1 px-2.5 py-1.5 rounded-lg border border-input bg-background text-xs font-bold"
                />
              </div>
              <div>
                <label className="text-[10px] font-bold text-muted-foreground uppercase">Contatos / Leads</label>
                <input
                  type="number"
                  min="0"
                  value={leadsGerados}
                  onChange={e => setLeadsGerados(Number(e.target.value))}
                  className="w-full mt-1 px-2.5 py-1.5 rounded-lg border border-input bg-background text-xs font-bold text-blue-500"
                />
              </div>
              <div>
                <label className="text-[10px] font-bold text-muted-foreground uppercase">Orçamentos</label>
                <input
                  type="number"
                  min="0"
                  value={orcamentosGerados}
                  onChange={e => setOrcamentosGerados(Number(e.target.value))}
                  className="w-full mt-1 px-2.5 py-1.5 rounded-lg border border-input bg-background text-xs font-bold text-amber-500"
                />
              </div>
              <div>
                <label className="text-[10px] font-bold text-muted-foreground uppercase">OSs Fechadas</label>
                <input
                  type="number"
                  min="0"
                  value={vendasFechadas}
                  onChange={e => setVendasFechadas(Number(e.target.value))}
                  className="w-full mt-1 px-2.5 py-1.5 rounded-lg border border-input bg-background text-xs font-bold text-emerald-500"
                />
              </div>
              <div>
                <label className="text-[10px] font-bold text-muted-foreground uppercase">Receita Real (R$)</label>
                <input
                  type="number"
                  min="0"
                  value={receitaGerada}
                  onChange={e => setReceitaGerada(Number(e.target.value))}
                  className="w-full mt-1 px-2.5 py-1.5 rounded-lg border border-input bg-background text-xs font-black text-emerald-600 dark:text-emerald-400"
                />
              </div>
            </div>
          </div>

          {/* Descrição e Notas */}
          <div className="space-y-1.5">
            <label className="text-xs font-bold text-foreground uppercase tracking-wider">Notas & Aprendizados</label>
            <textarea
              rows={2}
              value={notas}
              onChange={e => setNotas(e.target.value)}
              placeholder="Ex: Criativo com vídeo de amortecedor estourado converteu 2x mais que imagens estáticas."
              className="w-full px-3.5 py-2 rounded-xl border border-input bg-background text-sm font-medium focus:outline-none focus:ring-2 focus:ring-primary/30 resize-none"
            />
          </div>

          {/* Footer buttons */}
          <div className="flex items-center justify-end gap-3 pt-3 border-t border-border">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-sm font-bold text-muted-foreground hover:text-foreground rounded-xl hover:bg-muted transition-colors"
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="px-6 py-2 bg-primary text-primary-foreground text-sm font-bold rounded-xl hover:bg-primary/90 transition-colors shadow-md shadow-primary/20 flex items-center gap-2"
            >
              <Check className="w-4 h-4" /> Salvar Campanha
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
