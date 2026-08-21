"use client";

import React, { useState, useMemo } from 'react';
import { useApp } from '@/contexts/AppContext';
import type { CotacaoAvulsa, StatusCotacaoAvulsa } from '@/types/mecanicaflow';
import { 
  Zap, Plus, Search, Filter, Smartphone, Eye, 
  Edit3, Trash2, Clock, CheckCircle2, AlertTriangle, 
  ArrowRight, DollarSign, Calendar, Car, User, Flame, 
  FileText, Sparkles, PhoneCall, Check, Send
} from 'lucide-react';
import { calculateCATotals, getRemainingValidityDays } from '@/utils/cotacaoAvulsaUtils';
import { CotacaoAvulsaFormModal } from './CotacaoAvulsaFormModal';
import { CotacaoAvulsaProposalDocument } from './CotacaoAvulsaProposalDocument';
import { ConverterEmOSModal } from './ConverterEmOSModal';
import { toast } from 'sonner';
import { format, parseISO } from 'date-fns';

interface Props {
  buscaInicial?: string;
}

export function CotacaoAvulsaManager({ buscaInicial = '' }: Props) {
  const { data, setData } = useApp();

  const [busca, setBusca] = useState(buscaInicial);
  const [filtroStatus, setFiltroStatus] = useState<string>('quentes'); // 'todos' | 'quentes' | 'aprovados' | 'convertidos' | 'expirados'

  // Modais
  const [formModalOpen, setFormModalOpen] = useState(false);
  const [editingCA, setEditingCA] = useState<CotacaoAvulsa | null>(null);

  const [selectedProposalCA, setSelectedProposalCA] = useState<CotacaoAvulsa | null>(null);
  const [convertingCA, setConvertingCA] = useState<CotacaoAvulsa | null>(null);

  const cotacoes = useMemo(() => data.cotacoesAvulsas || [], [data.cotacoesAvulsas]);

  // Contadores para o Dashboard
  const stats = useMemo(() => {
    const total = cotacoes.length;
    const quentes = cotacoes.filter(c => c.status === 'novo' || c.status === 'em_negociacao');
    const valorQuentes = quentes.reduce((acc, c) => acc + calculateCATotals(c).totalGeralFinal, 0);

    const aprovados = cotacoes.filter(c => c.status === 'aprovado');
    const convertidos = cotacoes.filter(c => c.status === 'convertido_os');
    
    const expirados = cotacoes.filter(c => {
      if (c.status === 'convertido_os' || c.status === 'aprovado') return false;
      const v = getRemainingValidityDays(c.dataValidade);
      return v.isExpired;
    });

    return {
      total,
      quentesCount: quentes.length,
      valorQuentes,
      aprovadosCount: aprovados.length,
      convertidosCount: convertidos.length,
      expiradosCount: expirados.length,
    };
  }, [cotacoes]);

  // Lista Filtrada
  const cotacoesFiltradas = useMemo(() => {
    return cotacoes.filter(c => {
      const matchBusca = (
        c.codigo.toLowerCase().includes(busca.toLowerCase()) ||
        c.clienteNome.toLowerCase().includes(busca.toLowerCase()) ||
        (c.clienteTelefone && c.clienteTelefone.includes(busca)) ||
        c.veiculoModelo.toLowerCase().includes(busca.toLowerCase()) ||
        (c.veiculoPlaca && c.veiculoPlaca.toLowerCase().includes(busca.toLowerCase()))
      );

      if (!matchBusca) return false;

      if (filtroStatus === 'quentes') {
        return c.status === 'novo' || c.status === 'em_negociacao';
      }
      if (filtroStatus === 'aprovados') {
        return c.status === 'aprovado';
      }
      if (filtroStatus === 'convertidos') {
        return c.status === 'convertido_os';
      }
      if (filtroStatus === 'expirados') {
        const v = getRemainingValidityDays(c.dataValidade);
        return v.isExpired && c.status !== 'convertido_os';
      }
      return true;
    });
  }, [cotacoes, busca, filtroStatus]);

  // Alteração Rápida de Status
  const handleUpdateStatus = (caId: string, newStatus: StatusCotacaoAvulsa) => {
    const nowIso = new Date().toISOString();
    setData(prev => ({
      ...prev,
      cotacoesAvulsas: (prev.cotacoesAvulsas || []).map(c => {
        if (c.id === caId) {
          return {
            ...c,
            status: newStatus,
            ultimaInteracao: nowIso,
            historicoInteracoes: [
              ...(c.historicoInteracoes || []),
              {
                id: crypto.randomUUID(),
                data: nowIso,
                usuario: 'Comercial',
                tipo: 'negociacao',
                descricao: `Status comercial alterado para: ${newStatus.replace('_', ' ').toUpperCase()}`
              }
            ]
          };
        }
        return c;
      })
    }));
    toast.success('Status da cotação atualizado!');
  };

  // Exclusão
  const handleDeleteCA = (ca: CotacaoAvulsa) => {
    if (!window.confirm(`Deseja realmente excluir a cotação ${ca.codigo} de ${ca.clienteNome}?`)) {
      return;
    }
    setData(prev => ({
      ...prev,
      cotacoesAvulsas: (prev.cotacoesAvulsas || []).map(c => c.id === ca.id ? { ...c, status: 'recusado' as const } : c)
        .filter(c => c.id !== ca.id)
    }));
    toast.info(`Cotação ${ca.codigo} removida.`);
  };

  // Enviar Follow-up no WhatsApp
  const handleWhatsAppFollowUp = (ca: CotacaoAvulsa) => {
    const link = `${window.location.origin}/assinar/proposta/${ca.id}`;
    const totals = calculateCATotals(ca);
    const primeiroNome = ca.clienteNome.split(' ')[0];

    const msg = `Olá ${primeiroNome}! Tudo bem?\n\nPassando para saber se você conseguiu avaliar a estimativa rápida que fizemos para o seu *${ca.veiculoModelo}* (${ca.codigo}) no valor de *R$ ${totals.totalGeralFinal.toFixed(2)}*.\n\nVocê pode conferir todos os itens e autorizar pelo link:\n${link}\n\nFicou alguma dúvida ou deseja agendar a entrada do carro? Estamos à disposição!`;

    const nowIso = new Date().toISOString();
    setData(prev => ({
      ...prev,
      cotacoesAvulsas: (prev.cotacoesAvulsas || []).map(c => c.id === ca.id ? {
        ...c,
        ultimaInteracao: nowIso,
        historicoInteracoes: [
          ...(c.historicoInteracoes || []),
          {
            id: crypto.randomUUID(),
            data: nowIso,
            usuario: 'Comercial',
            tipo: 'whatsapp',
            descricao: 'Follow-up de fechamento enviado via WhatsApp.'
          }
        ]
      } : c)
    }));

    if (ca.clienteTelefone) {
      const phone = ca.clienteTelefone.replace(/\D/g, '');
      window.open(`https://wa.me/55${phone}?text=${encodeURIComponent(msg)}`, '_blank');
    } else {
      window.open(`https://wa.me/?text=${encodeURIComponent(msg)}`, '_blank');
    }
  };

  return (
    <div className="space-y-6 animate-in fade-in duration-300">
      
      {/* Visualização de Documento de Proposta Aberto */}
      {selectedProposalCA ? (
        <CotacaoAvulsaProposalDocument
          cotacao={selectedProposalCA}
          onClose={() => setSelectedProposalCA(null)}
          onConvertToOS={(ca) => {
            setSelectedProposalCA(null);
            setConvertingCA(ca);
          }}
        />
      ) : (
        <>
          {/* Top KPI Cards (Radar de Fechamento) */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            
            {/* Card 1: Leads Quentes */}
            <div className="p-4 rounded-2xl bg-amber-500/10 border border-amber-500/20 flex items-center justify-between shadow-xs">
              <div>
                <span className="text-[10px] font-black uppercase tracking-wider text-amber-700 dark:text-amber-400 block flex items-center gap-1">
                  <Flame className="w-3.5 h-3.5 fill-amber-500 text-amber-500" /> Leads Quentes
                </span>
                <p className="text-2xl font-black text-foreground font-mono mt-1">
                  {stats.quentesCount}
                </p>
                <p className="text-xs font-bold text-amber-600 dark:text-amber-400">
                  R$ {stats.valorQuentes.toLocaleString('pt-BR', { minimumFractionDigits: 2 })} em aberto
                </p>
              </div>
              <div className="w-12 h-12 rounded-2xl bg-amber-500/20 flex items-center justify-center text-amber-600">
                <Zap className="w-6 h-6 fill-amber-500 text-amber-500" />
              </div>
            </div>

            {/* Card 2: Aprovados */}
            <div className="p-4 rounded-2xl bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-between shadow-xs">
              <div>
                <span className="text-[10px] font-black uppercase tracking-wider text-emerald-700 dark:text-emerald-400 block">
                  ✅ Propostas Aprovadas
                </span>
                <p className="text-2xl font-black text-foreground font-mono mt-1">
                  {stats.aprovadosCount}
                </p>
                <p className="text-xs text-muted-foreground">
                  Prontas para virar O.S.
                </p>
              </div>
              <div className="w-12 h-12 rounded-2xl bg-emerald-500/20 flex items-center justify-center text-emerald-600">
                <CheckCircle2 className="w-6 h-6" />
              </div>
            </div>

            {/* Card 3: Convertidas em OS */}
            <div className="p-4 rounded-2xl bg-blue-500/10 border border-blue-500/20 flex items-center justify-between shadow-xs">
              <div>
                <span className="text-[10px] font-black uppercase tracking-wider text-blue-700 dark:text-blue-400 block">
                  🚗 Convertidas em O.S.
                </span>
                <p className="text-2xl font-black text-foreground font-mono mt-1">
                  {stats.convertidosCount}
                </p>
                <p className="text-xs text-muted-foreground">
                  Na oficina em execução
                </p>
              </div>
              <div className="w-12 h-12 rounded-2xl bg-blue-500/20 flex items-center justify-center text-blue-600">
                <Car className="w-6 h-6" />
              </div>
            </div>

            {/* Card 4: Expiradas */}
            <div className="p-4 rounded-2xl bg-rose-500/10 border border-rose-500/20 flex items-center justify-between shadow-xs">
              <div>
                <span className="text-[10px] font-black uppercase tracking-wider text-rose-700 dark:text-rose-400 block">
                  ⏳ Vigência Expirada
                </span>
                <p className="text-2xl font-black text-foreground font-mono mt-1">
                  {stats.expiradosCount}
                </p>
                <p className="text-xs text-muted-foreground">
                  Requerem revalidação de preço
                </p>
              </div>
              <div className="w-12 h-12 rounded-2xl bg-rose-500/20 flex items-center justify-center text-rose-600">
                <Clock className="w-6 h-6" />
              </div>
            </div>

          </div>

          {/* Barra de Filtros e Busca */}
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 bg-card p-3 rounded-2xl border border-border shadow-xs">
            <div className="flex items-center gap-2 flex-1">
              <div className="relative flex-1">
                <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
                <input
                  type="text"
                  value={busca}
                  onChange={e => setBusca(e.target.value)}
                  placeholder="Buscar cotação por CA#, cliente, telefone, carro ou placa..."
                  className="w-full pl-9 pr-4 py-2 text-xs rounded-xl bg-secondary/50 border border-border text-foreground focus:outline-hidden focus:ring-2 focus:ring-primary/20"
                />
              </div>
            </div>

            {/* Filtros em Tabs */}
            <div className="flex items-center flex-wrap gap-1.5">
              {[
                { id: 'quentes', label: '🔥 Quentes (Follow-up)' },
                { id: 'aprovados', label: '✅ Aprovados' },
                { id: 'convertidos', label: '🚗 Viraram O.S.' },
                { id: 'expirados', label: '⏳ Expirados' },
                { id: 'todos', label: 'Todos' },
              ].map(tab => (
                <button
                  key={tab.id}
                  onClick={() => setFiltroStatus(tab.id)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all ${
                    filtroStatus === tab.id
                      ? 'bg-primary text-primary-foreground shadow-xs'
                      : 'bg-secondary/60 hover:bg-secondary text-muted-foreground hover:text-foreground'
                  }`}
                >
                  {tab.label}
                </button>
              ))}

              <button
                onClick={() => {
                  setEditingCA(null);
                  setFormModalOpen(true);
                }}
                className="ml-auto sm:ml-2 px-4 py-2 bg-amber-500 hover:bg-amber-600 text-white rounded-xl font-black text-xs uppercase tracking-wider flex items-center gap-1.5 shadow-md shadow-amber-500/20 transition-transform active:scale-95"
              >
                <Plus className="w-4 h-4" />
                Nova Cotação Rápida
              </button>
            </div>
          </div>

          {/* Lista de Cotações Avulsas */}
          {cotacoesFiltradas.length > 0 ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {cotacoesFiltradas.map(ca => {
                const totals = calculateCATotals(ca);
                const validity = getRemainingValidityDays(ca.dataValidade);
                const isApproved = ca.status === 'aprovado' || !!ca.assinaturaClienteUrl;
                const isConverted = ca.status === 'convertido_os';

                return (
                  <div
                    key={ca.id}
                    className="p-5 rounded-2xl bg-card border border-border hover:border-primary/50 shadow-xs hover:shadow-md transition-all space-y-4 flex flex-col justify-between group"
                  >
                    {/* Topo do Card */}
                    <div className="space-y-3">
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-1.5">
                          <span className="px-2.5 py-1 rounded-lg bg-amber-500/10 text-amber-700 dark:text-amber-400 font-mono font-black text-xs border border-amber-500/20">
                            {ca.codigo}
                          </span>
                          {isConverted && (
                            <span className="px-2 py-0.5 rounded-md bg-emerald-500/10 text-emerald-600 font-bold text-[10px] border border-emerald-500/20">
                              OS #{String(ca.osGeradaNumero).padStart(4, '0')}
                            </span>
                          )}
                        </div>

                        <span className={`px-2 py-0.5 rounded-full text-[10px] font-black border ${validity.badgeClass}`}>
                          {validity.label}
                        </span>
                      </div>

                      {/* Dados do Cliente e Veículo */}
                      <div className="space-y-1">
                        <div className="flex items-center gap-1.5 text-xs font-bold text-foreground">
                          <User className="w-3.5 h-3.5 text-muted-foreground" />
                          <span className="truncate">{ca.clienteNome}</span>
                        </div>
                        <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                          <Car className="w-3.5 h-3.5" />
                          <span className="truncate">{ca.veiculoModelo}</span>
                          {ca.veiculoPlaca && (
                            <span className="font-mono uppercase font-bold text-[11px] text-foreground bg-secondary px-1.5 py-0.2 rounded">
                              {ca.veiculoPlaca}
                            </span>
                          )}
                        </div>
                        {ca.clienteTelefone && (
                          <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                            <Smartphone className="w-3.5 h-3.5 text-emerald-500" />
                            <span>{ca.clienteTelefone}</span>
                          </div>
                        )}
                      </div>

                      {/* Itens e Totais */}
                      <div className="p-3 rounded-xl bg-secondary/30 border border-border/80 flex items-center justify-between text-xs">
                        <span className="text-muted-foreground font-medium">
                          {ca.itens?.length || 0} {ca.itens?.length === 1 ? 'item estimado' : 'itens estimados'}
                        </span>
                        <span className="font-mono font-black text-sm text-foreground">
                          R$ {totals.totalGeralFinal.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                        </span>
                      </div>
                    </div>

                    {/* Status e Ações */}
                    <div className="space-y-3 pt-2 border-t border-border/60">
                      
                      {/* Seletor de Status Comercial */}
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[10px] font-black text-muted-foreground uppercase">Status:</span>
                        <select
                          value={ca.status}
                          onChange={e => handleUpdateStatus(ca.id, e.target.value as StatusCotacaoAvulsa)}
                          className="px-2 py-1 text-xs rounded-lg bg-secondary border border-border text-foreground font-bold"
                          disabled={isConverted}
                        >
                          <option value="novo">⚡ Novo Lead</option>
                          <option value="em_negociacao">💬 Em Follow-up</option>
                          <option value="aprovado">✅ Aprovado</option>
                          <option value="convertido_os" disabled>🚗 Virou O.S.</option>
                          <option value="recusado">❌ Perdido</option>
                        </select>
                      </div>

                      {/* Botões de Ação */}
                      <div className="grid grid-cols-2 gap-2">
                        <button
                          onClick={() => setSelectedProposalCA(ca)}
                          className="py-1.5 px-3 rounded-xl bg-secondary hover:bg-secondary/80 text-foreground font-bold text-xs flex items-center justify-center gap-1.5 transition-colors"
                        >
                          <Eye className="w-3.5 h-3.5 text-primary" />
                          Proposta
                        </button>

                        <button
                          onClick={() => handleWhatsAppFollowUp(ca)}
                          className="py-1.5 px-3 rounded-xl bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-600 font-bold text-xs flex items-center justify-center gap-1.5 transition-colors"
                          title="Enviar follow-up pelo WhatsApp"
                        >
                          <Smartphone className="w-3.5 h-3.5" />
                          Follow-up
                        </button>
                      </div>

                      {/* Botão de Conversão em OS */}
                      {!isConverted ? (
                        <button
                          onClick={() => setConvertingCA(ca)}
                          className="w-full py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl font-black text-xs uppercase tracking-wider flex items-center justify-center gap-1.5 shadow-xs transition-transform active:scale-95"
                        >
                          <Zap className="w-4 h-4 fill-white" />
                          Transformar em O.S.
                        </button>
                      ) : (
                        <div className="py-1.5 text-center text-xs font-bold text-emerald-600 bg-emerald-500/10 rounded-xl flex items-center justify-center gap-1">
                          <Check className="w-3.5 h-3.5" /> O.S. Aberta
                        </div>
                      )}

                      {/* Ações Secundárias (Editar / Excluir) */}
                      <div className="flex items-center justify-end gap-2 pt-1">
                        <button
                          onClick={() => {
                            setEditingCA(ca);
                            setFormModalOpen(true);
                          }}
                          className="p-1.5 hover:bg-secondary rounded-lg text-muted-foreground hover:text-foreground text-xs font-medium flex items-center gap-1 transition-colors"
                          title="Editar orçamento"
                        >
                          <Edit3 className="w-3 h-3" /> Editar
                        </button>
                        <button
                          onClick={() => handleDeleteCA(ca)}
                          className="p-1.5 hover:bg-rose-500/10 rounded-lg text-muted-foreground hover:text-rose-500 text-xs transition-colors"
                          title="Excluir"
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      </div>

                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="p-12 text-center rounded-3xl border border-dashed border-border bg-secondary/10 space-y-3">
              <div className="w-12 h-12 rounded-2xl bg-amber-500/10 text-amber-500 mx-auto flex items-center justify-center">
                <Zap className="w-6 h-6 fill-amber-500 text-amber-500" />
              </div>
              <h3 className="text-sm font-bold text-foreground">Nenhuma cotação rápida encontrada</h3>
              <p className="text-xs text-muted-foreground max-w-md mx-auto">
                Crie um orçamento rápido para clientes que querem planejar o conserto antes de abrir a OS oficial.
              </p>
              <button
                onClick={() => {
                  setEditingCA(null);
                  setFormModalOpen(true);
                }}
                className="px-4 py-2 bg-amber-500 hover:bg-amber-600 text-white rounded-xl font-bold text-xs uppercase tracking-wider inline-flex items-center gap-1.5 shadow-md shadow-amber-500/20"
              >
                <Plus className="w-4 h-4" />
                Criar Primeira Cotação Rápida
              </button>
            </div>
          )}
        </>
      )}

      {/* Modal de Criação / Edição */}
      <CotacaoAvulsaFormModal
        isOpen={formModalOpen}
        initialData={editingCA}
        onClose={() => {
          setFormModalOpen(false);
          setEditingCA(null);
        }}
        onSaved={(savedCA, openProposal) => {
          if (openProposal) {
            setSelectedProposalCA(savedCA);
          }
        }}
      />

      {/* Modal de Conversão em OS */}
      {convertingCA && (
        <ConverterEmOSModal
          isOpen={!!convertingCA}
          cotacao={convertingCA}
          onClose={() => setConvertingCA(null)}
          onConverted={(os) => {
            setConvertingCA(null);
          }}
        />
      )}

    </div>
  );
}
