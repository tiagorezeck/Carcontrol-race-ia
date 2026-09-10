"use client";

import React, { useState, useMemo } from 'react';
import { useApp } from '@/contexts/AppContext';
import type { CotacaoAvulsa } from '@/types/mecanicaflow';
import { 
  Printer, ArrowLeft, Pen, CheckCircle2, 
  Trash2, Copy, Smartphone, Wrench, Package, 
  Check, Clock, Zap
} from 'lucide-react';
import { useOficinaConfig } from '@/pages/ConfiguracoesPage';
import { SignaturePadModal } from '@/components/common/SignaturePadModal';
import { calculateCATotals, getCAItemSubtotal, getRemainingValidityDays } from '@/utils/cotacaoAvulsaUtils';
import { toast } from 'sonner';
import { format, parseISO } from 'date-fns';

interface Props {
  cotacao: CotacaoAvulsa;
  onClose?: () => void;
  onConvertToOS?: (cotacao: CotacaoAvulsa) => void;
}

export function CotacaoAvulsaProposalDocument({ cotacao, onClose, onConvertToOS }: Props) {
  const { data, setData } = useApp();
  const { config } = useOficinaConfig();

  // Modal de Assinatura Digital
  const [signatureModal, setSignatureModal] = useState<{
    open: boolean;
    type: 'cliente' | 'responsavel';
    title: string;
    name: string;
    role: string;
  }>({
    open: false,
    type: 'cliente',
    title: '',
    name: '',
    role: ''
  });

  // Reatividade ao estado centralizado
  const currentCA = useMemo(() => {
    return (data.cotacoesAvulsas || []).find(c => c.id === cotacao.id) || cotacao;
  }, [data.cotacoesAvulsas, cotacao]);

  // Vendedor / Atendente Responsável
  const responsavelComercial = useMemo(() => {
    if (currentCA.responsavelComercialNome) return currentCA.responsavelComercialNome;
    if (currentCA.vendedorResponsavel) return currentCA.vendedorResponsavel;
    const vendedor = data.usuarios.find(u => u.perfil === 'gerente' || u.perfil === 'admin');
    return vendedor?.nome || 'JULIANO PEREIRA NUNES';
  }, [currentCA, data.usuarios]);

  // Prazo de Vigência da Proposta (Dias)
  const validadeDias = currentCA.validadeDias ?? 15;

  const handleUpdateValidade = (dias: number) => {
    const baseDate = currentCA.dataCriacao ? new Date(currentCA.dataCriacao) : new Date();
    const expDate = new Date(baseDate.getTime() + dias * 24 * 60 * 60 * 1000);
    const newExpDateIso = expDate.toISOString();

    setData(prev => ({
      ...prev,
      cotacoesAvulsas: (prev.cotacoesAvulsas || []).map(c => c.id === currentCA.id ? {
        ...c,
        validadeDias: dias,
        dataValidade: newExpDateIso
      } : c)
    }));
    toast.success(`Vigência da proposta ajustada para ${dias} dias.`);
  };

  // Itens separados
  const servicos = useMemo(() => {
    return (currentCA.itens || []).filter(i => i.tipo !== 'peca');
  }, [currentCA.itens]);

  const pecas = useMemo(() => {
    return (currentCA.itens || []).filter(i => i.tipo === 'peca');
  }, [currentCA.itens]);

  // Cálculos financeiros
  const totals = useMemo(() => {
    return calculateCATotals(currentCA);
  }, [currentCA]);

  // Indicador de validade
  const validity = useMemo(() => {
    return getRemainingValidityDays(currentCA.dataValidade);
  }, [currentCA.dataValidade]);

  // Formatadores
  const formatBRL = (val: number) => {
    return Number(val || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  };

  const formatDate = (dateStr?: string) => {
    if (!dateStr) return new Date().toLocaleDateString('pt-BR');
    try {
      return format(parseISO(dateStr), 'dd/MM/yyyy');
    } catch {
      return dateStr;
    }
  };

  const formatDateTime = (dateStr?: string) => {
    if (!dateStr) return '—';
    try {
      const d = new Date(dateStr);
      if (isNaN(d.getTime())) return dateStr;
      return d.toLocaleDateString('pt-BR') + ' às ' + d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
    } catch {
      return dateStr;
    }
  };

  const getStatusLabel = (st: string) => {
    switch (st) {
      case 'novo': return 'Novo Orçamento';
      case 'em_negociacao': return 'Em Negociação';
      case 'aprovado': return 'Aprovado pelo Cliente';
      case 'convertido_os': return 'Convertido em O.S.';
      case 'recusado': return 'Não Aprovado';
      case 'expirado': return 'Expirado';
      default: return 'Orçamento Comercial';
    }
  };

  // Salvar Assinatura Digital na CA
  const handleSaveSignature = (base64Url: string) => {
    const nowIso = new Date().toISOString();
    const isCliente = signatureModal.type === 'cliente';

    setData(prev => {
      const novasCAs = (prev.cotacoesAvulsas || []).map(c => {
        if (c.id === currentCA.id) {
          if (isCliente) {
            return {
              ...c,
              assinaturaClienteUrl: base64Url,
              assinaturaClienteData: nowIso,
              status: 'aprovado' as const,
              ultimaInteracao: nowIso,
              historicoInteracoes: [
                ...(c.historicoInteracoes || []),
                {
                  id: crypto.randomUUID(),
                  data: nowIso,
                  usuario: c.clienteNome || 'Cliente',
                  tipo: 'aprovacao' as const,
                  descricao: 'Proposta avulsa aprovada e assinada digitalmente pelo cliente.'
                }
              ]
            };
          } else {
            return {
              ...c,
              assinaturaResponsavelUrl: base64Url,
              assinaturaResponsavelData: nowIso,
              responsavelComercialNome: responsavelComercial,
            };
          }
        }
        return c;
      });
      return { ...prev, cotacoesAvulsas: novasCAs };
    });

    setSignatureModal(prev => ({ ...prev, open: false }));
    toast.success(`Assinatura do ${isCliente ? 'cliente' : 'responsável'} registrada com sucesso!`);
  };

  // Limpar Assinatura
  const handleClearSignature = (type: 'cliente' | 'responsavel') => {
    setData(prev => {
      const novasCAs = (prev.cotacoesAvulsas || []).map(c => {
        if (c.id === currentCA.id) {
          if (type === 'cliente') {
            return {
              ...c,
              assinaturaClienteUrl: undefined,
              assinaturaClienteData: undefined,
              status: c.status === 'aprovado' ? 'em_negociacao' : c.status,
            };
          } else {
            return {
              ...c,
              assinaturaResponsavelUrl: undefined,
              assinaturaResponsavelData: undefined,
            };
          }
        }
        return c;
      });
      return { ...prev, cotacoesAvulsas: novasCAs };
    });

    toast.info(`Assinatura do ${type === 'cliente' ? 'cliente' : 'responsável'} removida.`);
  };

  // Link Público para Assinatura no Celular
  const getPublicLink = () => {
    return `${window.location.origin}/assinar/proposta/${currentCA.id}`;
  };

  const handleCopyLink = () => {
    navigator.clipboard.writeText(getPublicLink());
    toast.success('Link para visualização e assinatura da proposta no celular copiado!');
  };

  // Enviar Proposta via WhatsApp
  const handleSendWhatsApp = () => {
    const link = getPublicLink();
    const isAssinado = !!currentCA.assinaturaClienteUrl;
    const dataValFormatada = formatDate(currentCA.dataValidade);

    let msg = `*Orçamento Rápido ${currentCA.codigo}* - ${config.nome || 'Oficina'}\n`;
    msg += `------------------------------------\n`;
    msg += `👤 *Cliente:* ${currentCA.clienteNome}\n`;
    msg += `🚗 *Veículo:* ${currentCA.veiculoMarca ? `${currentCA.veiculoMarca} ` : ''}${currentCA.veiculoModelo} - Placa: *${currentCA.veiculoPlaca || 'A/C'}*\n`;
    msg += `📅 *Vigência da Proposta:* Válido até *${dataValFormatada}* (${validadeDias} dias)\n`;
    msg += `📋 *Atendente:* ${responsavelComercial}\n\n`;

    if (servicos.length > 0) {
      msg += `*SERVIÇOS PREVISTOS:*\n`;
      servicos.forEach(s => {
        const sSubtotal = getCAItemSubtotal(s);
        msg += `• ${s.descricao} (${s.quantidade}x) - R$ ${formatBRL(sSubtotal)}\n`;
      });
      msg += `*Total Serviços:* R$ ${formatBRL(totals.totalServicosFinal)}\n\n`;
    }

    if (pecas.length > 0) {
      msg += `*PEÇAS ESTIMADAS:*\n`;
      pecas.forEach(p => {
        const pSubtotal = getCAItemSubtotal(p);
        msg += `• ${p.descricao} (${p.quantidade}x) - R$ ${formatBRL(pSubtotal)}\n`;
      });
      msg += `*Total Peças:* R$ ${formatBRL(totals.totalPecasFinal)}\n\n`;
    }

    if (totals.totalDescontos > 0) {
      msg += `🏷️ *DESCONTOS CONCEDIDOS:* - R$ ${formatBRL(totals.totalDescontos)}\n\n`;
    }

    msg += `💰 *VALOR TOTAL ESTIMADO: R$ ${formatBRL(totals.totalGeralFinal)}*\n`;
    if (currentCA.formaPagamento) {
      msg += `💳 *Condição:* ${currentCA.formaPagamento}\n`;
    }
    msg += `------------------------------------\n`;

    if (isAssinado) {
      msg += `✅ *Orçamento Aprovado e Assinado Digitalmente!*\n`;
      msg += `Acesse a proposta com o comprovante assinado:\n${link}`;
    } else {
      msg += `Olá ${currentCA.clienteNome.split(' ')[0]}! Segue a estimativa solicitada. Você pode conferir os detalhes e aprovar/assinar digitalmente no seu celular pelo link:\n`;
      msg += `${link}`;
    }

    // Registrar interação no histórico da CA
    const nowIso = new Date().toISOString();
    setData(prev => ({
      ...prev,
      cotacoesAvulsas: (prev.cotacoesAvulsas || []).map(c => c.id === currentCA.id ? {
        ...c,
        ultimaInteracao: nowIso,
        historicoInteracoes: [
          ...(c.historicoInteracoes || []),
          {
            id: crypto.randomUUID(),
            data: nowIso,
            usuario: responsavelComercial,
            tipo: 'whatsapp',
            descricao: 'Proposta comercial enviada via WhatsApp com link de aprovação online.'
          }
        ]
      } : c)
    }));

    if (currentCA.clienteTelefone) {
      const phone = currentCA.clienteTelefone.replace(/\D/g, '');
      window.open(`https://wa.me/55${phone}?text=${encodeURIComponent(msg)}`, '_blank');
    } else {
      window.open(`https://wa.me/?text=${encodeURIComponent(msg)}`, '_blank');
    }
  };

  const isAssinadoCliente = !!currentCA.assinaturaClienteUrl;
  const isAssinadoResponsavel = !!currentCA.assinaturaResponsavelUrl;

  return (
    <div className="max-w-4xl mx-auto w-full space-y-6 print:space-y-0 print:p-0 print:m-0 print:max-w-none animate-in fade-in duration-300">
      {/* Estilos Globais de Impressão A4 */}
      <style dangerouslySetInnerHTML={{ __html: `
        @media print {
          @page {
            size: A4 portrait;
            margin: 8mm 10mm 10mm 10mm;
          }
          html, body {
            background-color: #ffffff !important;
            background: #ffffff !important;
            color: #000000 !important;
            font-family: 'Segoe UI', Roboto, Helvetica, Arial, sans-serif !important;
            -webkit-print-color-adjust: exact !important;
            print-color-adjust: exact !important;
          }
          .print-break-avoid, .print-section {
            page-break-inside: avoid !important;
            break-inside: avoid !important;
          }
          .no-print, [data-print-hide="true"], header, nav, aside, footer, .sticky {
            display: none !important;
          }
          .print-container {
            width: 100% !important;
            max-width: 100% !important;
            margin: 0 !important;
            padding: 0 !important;
            background: #ffffff !important;
            box-shadow: none !important;
            border: none !important;
            border-radius: 0 !important;
          }
          .print-page-footer {
            position: fixed;
            bottom: 0;
            left: 0;
            right: 0;
            text-align: center;
            font-size: 9px;
            color: #64748b;
            border-top: 1px solid #cbd5e1;
            padding-top: 4px;
            display: block !important;
          }
          .print-page-footer::after {
            counter-increment: page;
            content: "Proposta Comercial " attr(data-os) "  |  Página " counter(page);
          }
        }
      `}} />

      {/* Barra de Ações Superior (Não sai na impressão) */}
      <div className="no-print bg-card/80 backdrop-blur border border-border p-4 rounded-2xl flex flex-wrap items-center justify-between gap-3 shadow-md">
        <div className="flex items-center gap-3">
          {onClose && (
            <button
              onClick={onClose}
              className="p-2 hover:bg-secondary rounded-xl text-muted-foreground hover:text-foreground transition-colors"
              title="Voltar"
            >
              <ArrowLeft className="w-5 h-5" />
            </button>
          )}
          <div>
            <div className="flex items-center gap-2">
              <span className="px-2.5 py-0.5 rounded-md bg-amber-500/10 text-amber-600 dark:text-amber-400 font-mono font-black text-xs border border-amber-500/20">
                {currentCA.codigo}
              </span>
              <h2 className="text-base font-black text-foreground">Proposta de Orçamento Rápido</h2>
              <span className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${validity.badgeClass}`}>
                {validity.label}
              </span>
            </div>
            <p className="text-xs text-muted-foreground">
              {currentCA.clienteNome} • {currentCA.veiculoModelo} ({currentCA.veiculoPlaca || 'Sem placa'})
            </p>
          </div>
        </div>

        <div className="flex items-center flex-wrap gap-2">
          {onConvertToOS && currentCA.status !== 'convertido_os' && (
            <button
              onClick={() => onConvertToOS(currentCA)}
              className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl font-black text-xs uppercase tracking-wider flex items-center gap-1.5 shadow-md shadow-emerald-600/20 transition-all hover:scale-105 active:scale-95 cursor-pointer"
            >
              <Zap className="w-4 h-4 fill-white" />
              Transformar em O.S.
            </button>
          )}

          <button
            onClick={handleCopyLink}
            className="px-3 py-2 bg-secondary hover:bg-secondary/80 text-foreground rounded-xl font-bold text-xs flex items-center gap-1.5 transition-colors cursor-pointer"
            title="Copiar link para o cliente assinar"
          >
            <Copy className="w-3.5 h-3.5" />
            Copiar Link
          </button>

          <button
            onClick={handleSendWhatsApp}
            className="px-4 py-2 bg-emerald-500 hover:bg-emerald-600 text-white rounded-xl font-black text-xs uppercase tracking-wider flex items-center gap-1.5 shadow-sm transition-transform active:scale-95 cursor-pointer"
          >
            <Smartphone className="w-4 h-4" />
            WhatsApp
          </button>

          <button
            onClick={() => window.print()}
            className="px-4 py-2 bg-primary text-primary-foreground rounded-xl font-black text-xs uppercase tracking-wider flex items-center gap-1.5 shadow-md hover:bg-primary/90 transition-transform active:scale-95 cursor-pointer"
          >
            <Printer className="w-4 h-4" />
            Imprimir / PDF
          </button>
        </div>
      </div>

      {/* Banner de Vigência & Status */}
      <div className={`no-print p-4 rounded-2xl border flex items-center justify-between flex-wrap gap-3 ${validity.badgeClass}`}>
        <div className="flex items-center gap-3">
          <Clock className="w-5 h-5 shrink-0" />
          <div>
            <p className="text-xs font-black">
              Vigência da Proposta: Válida por {validadeDias} dias (até {formatDate(currentCA.dataValidade)})
            </p>
            <p className="text-[11px] opacity-85">
              {validity.isExpired 
                ? 'Os preços estimados expiraram. Você pode estender o prazo na edição da cotação.'
                : 'Estimativa de preços comercial calculada para planejamento do cliente.'}
            </p>
          </div>
        </div>

        {currentCA.osGeradaNumero && (
          <div className="flex items-center gap-1.5 px-3 py-1 bg-emerald-600 text-white text-xs font-bold rounded-xl shadow-xs">
            <Check className="w-3.5 h-3.5" />
            Convertida na OS #{String(currentCA.osGeradaNumero).padStart(4, '0')}
          </div>
        )}
      </div>

      {/* DOCUMENTO PRINCIPAL TIMBRADO (Folha A4) */}
      <div 
        id="proposta-documento-oficial"
        className="print-container bg-white text-slate-900 p-8 sm:p-12 shadow-2xl border border-slate-200 rounded-3xl max-w-4xl w-full mx-auto print:shadow-none print:border-0 print:p-0 print:m-0 print:max-w-none print:text-black font-sans leading-tight relative"
      >
        
        {/* Rodapé impresso dinâmico */}
        <div className="hidden print-page-footer" data-os={currentCA.codigo}></div>

        {/* 1. CABEÇALHO COMPLETO TIMBRADO ("PAPEL TIMBRADO" OFICIAL) */}
        <div className="print-section border-b-4 border-slate-950 pb-4 mb-4 relative">
          {/* Tarja Decorativa Superior */}
          <div className="absolute top-0 left-0 right-0 h-1.5 bg-slate-950 -mt-8 sm:-mt-12 print:hidden rounded-t-3xl"></div>
          
          <div className="flex flex-col md:flex-row items-stretch justify-between gap-6 pt-2">
            
            {/* Bloco Esquerdo: Identidade da Oficina com Logo Oficial */}
            <div className="flex flex-col sm:flex-row items-stretch gap-5 flex-1">
              
              {/* Logo ou Emblema */}
              <div className="shrink-0 flex items-center justify-center">
                {config.logoUrl ? (
                  <img 
                    src={config.logoUrl} 
                    alt={config.nome || "Logo"} 
                    className="h-20 sm:h-24 w-auto max-w-[130px] object-contain rounded-lg"
                    referrerPolicy="no-referrer"
                  />
                ) : (
                  <div className="w-20 h-20 bg-slate-100 text-slate-900 rounded-xl flex flex-col items-center justify-center p-2 text-center border border-slate-200">
                    <Wrench className="w-7 h-7 text-slate-800 mb-1" />
                    <span className="text-[9px] font-black uppercase tracking-tight leading-none">{config.nome || 'OFICINA'}</span>
                    <span className="text-[7px] text-slate-500 uppercase font-bold tracking-widest mt-0.5">Premium Service</span>
                  </div>
                )}
              </div>

              {/* Detalhes da Empresa */}
              <div className="space-y-1 flex-1 text-slate-800 text-[11px] sm:text-[12px] flex flex-col justify-center">
                <h1 className="text-xl font-black text-slate-950 uppercase tracking-tight leading-none mb-1">
                  {config.nome || 'MAZINHO CAR SERVICE'}
                </h1>
                
                <div className="flex flex-col gap-0.5 text-[11px] leading-tight">
                  <p className="flex items-center gap-1.5">
                    <span className="font-extrabold text-slate-950 uppercase text-[9px] bg-slate-200 px-1.5 py-0.5 rounded-sm">CNPJ</span>
                    <span className="font-medium text-slate-800">{config.cnpj || '07.045.964/0001-03'}</span>
                  </p>
                  
                  {(config.inscEstadual || config.inscMunicipal) && (
                    <p className="flex items-center gap-1.5">
                      <span className="font-extrabold text-slate-950 uppercase text-[9px] bg-slate-200 px-1.5 py-0.5 rounded-sm">I.E/I.M</span>
                      <span className="font-medium text-slate-800">{config.inscEstadual || config.inscMunicipal || '—'}</span>
                    </p>
                  )}
                  
                  <p className="flex items-center gap-1.5">
                    <span className="font-extrabold text-slate-950 uppercase text-[9px] bg-slate-200 px-1.5 py-0.5 rounded-sm">Endereço</span>
                    <span className="font-medium text-slate-800">
                      {config.endereco || 'Rua João Alvarenga, 612'}{config.numero ? `, ${config.numero}` : ''}
                      {config.bairro ? ` - ${config.bairro}` : ''}{config.cidade ? `, ${config.cidade}` : ''}
                      {config.estado ? ` - ${config.estado}` : ''} {config.cep ? `| CEP: ${config.cep}` : ''}
                    </span>
                  </p>
                  
                  <p className="flex items-center gap-1.5">
                    <span className="font-extrabold text-slate-950 uppercase text-[9px] bg-slate-200 px-1.5 py-0.5 rounded-sm">Contato</span>
                    <span className="font-semibold text-slate-950">{config.telefone || config.celular || '(24) 99989-0127'}</span>
                  </p>
                  
                  <p className="flex items-center gap-1.5">
                    <span className="font-extrabold text-slate-950 uppercase text-[9px] bg-slate-200 px-1.5 py-0.5 rounded-sm">E-mail</span>
                    <span className="font-medium text-slate-800">{config.email || 'oficina.atendimento@gmail.com'}</span>
                  </p>

                  <p className="flex items-center gap-1.5 text-[10px] text-slate-500 font-medium">
                    <span className="font-extrabold text-slate-950 uppercase text-[9px] bg-slate-200 px-1.5 py-0.5 rounded-sm text-slate-600">Funcionamento</span>
                    <span>{config.horarioFuncionamento || 'Seg-Sex: 08:00 - 18:00'}</span>
                  </p>
                </div>
              </div>

            </div>

            {/* Bloco Direito: Identificação da Cotação Rápida */}
            <div className="flex flex-col justify-between items-start md:items-end text-left md:text-right shrink-0 border-l-2 md:border-l-0 md:border-r-0 border-slate-950 pl-4 md:pl-0 pt-2 md:pt-0">
              <div className="bg-slate-950 text-white px-3 py-1.5 rounded-lg mb-2">
                <span className="text-[10px] font-black uppercase tracking-wider">COTAÇÃO RÁPIDA / PROPOSTA COMERCIAL</span>
              </div>
              <div>
                <h2 className="text-2xl font-black text-slate-950 tracking-tight leading-none font-mono">
                  {currentCA.codigo}
                </h2>
                <div className="mt-1 flex items-center md:justify-end gap-1.5">
                  <span className={`w-2 h-2 rounded-full ${currentCA.status === 'aprovado' ? 'bg-emerald-500' : currentCA.status === 'convertido_os' ? 'bg-blue-500' : 'bg-amber-500'} animate-pulse`}></span>
                  <p className="text-[11px] font-black text-slate-700 uppercase tracking-wider">
                    Status: {getStatusLabel(currentCA.status)}
                  </p>
                </div>
              </div>
            </div>

          </div>
          
          {/* Linha Fina Secundária para estilo "Timbrado" clássico */}
          <div className="border-b border-slate-400 mt-2"></div>
        </div>

        {/* 2. META BAR (RESPONSÁVEL, DATA ABERTURA, DATA ÚLTIMA EDIÇÃO, VIGÊNCIA) */}
        <div className="print-section grid grid-cols-1 sm:grid-cols-4 gap-2 py-2 border-b border-slate-900 text-[11px] font-bold text-slate-800 items-center">
          <div>
            <span className="text-slate-900 font-extrabold uppercase">Responsável:</span> {responsavelComercial}
          </div>
          <div className="sm:text-center">
            <span className="text-slate-900 font-extrabold uppercase">Emissão:</span> {formatDateTime(currentCA.dataCriacao)}
          </div>
          <div className="sm:text-center">
            <span className="text-slate-900 font-extrabold uppercase">Última Edição:</span> {formatDateTime(currentCA.ultimaInteracao || currentCA.dataCriacao)}
          </div>
          <div className="sm:text-right flex items-center justify-start sm:justify-end gap-1.5 flex-wrap">
            <span className="text-slate-900 font-extrabold uppercase">Vigência:</span>
            <span className="text-slate-950 font-black">{validadeDias} dias</span>
            <span className="text-slate-500 font-medium text-[10px]">(até {formatDate(currentCA.dataValidade)})</span>
            <select
              value={validadeDias}
              onChange={(e) => handleUpdateValidade(Number(e.target.value))}
              className="ml-1 text-[9px] font-black uppercase bg-slate-100 hover:bg-slate-200 border border-slate-300 rounded px-1 py-0.5 text-slate-900 print:hidden cursor-pointer"
              title="Ajustar prazo de vigência desta proposta"
            >
              <option value={5}>5 dias</option>
              <option value={7}>7 dias</option>
              <option value={10}>10 dias</option>
              <option value={15}>15 dias (padrão)</option>
              <option value={20}>20 dias</option>
              <option value={30}>30 dias</option>
              <option value={45}>45 dias</option>
              <option value={60}>60 dias</option>
            </select>
          </div>
        </div>

        {/* 3. DADOS DO CLIENTE */}
        <div className="print-section py-3 border-b border-slate-200 space-y-1.5">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-black text-slate-900 uppercase tracking-wide">
              Dados do Cliente
            </h3>
            <span className="text-[10px] px-2 py-0.5 rounded bg-slate-100 text-slate-700 font-bold border border-slate-200">
              {currentCA.isClienteExistente ? 'Cliente Cadastrado' : 'Orçamento Rápido / Balcão'}
            </span>
          </div>
          
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-y-1 gap-x-4 text-[12px] text-slate-800">
            <div className="sm:col-span-2">
              <span className="font-bold text-slate-900">Nome:</span> {currentCA.clienteNome || 'Cliente Balcão'}
            </div>
            <div>
              <span className="font-bold text-slate-900">Celular / WhatsApp:</span> {currentCA.clienteTelefone || '—'}
            </div>
            <div className="sm:col-span-2">
              <span className="font-bold text-slate-900">E-mail:</span> {currentCA.clienteEmail || '—'}
            </div>
            <div>
              <span className="font-bold text-slate-900">Origem:</span> {currentCA.origemContato || 'Balcão da Oficina'}
            </div>
          </div>
        </div>

        {/* 4. DADOS DO VEÍCULO */}
        <div className="print-section py-3 border-b border-slate-300 space-y-1.5">
          <h3 className="text-xs font-black text-slate-900 uppercase tracking-wide">
            Dados do Veículo sob Estimativa
          </h3>

          <div className="grid grid-cols-2 sm:grid-cols-3 gap-y-1 gap-x-4 text-[12px] text-slate-800">
            <div>
              <span className="font-bold text-slate-900">Placa:</span> <span className="font-mono font-bold uppercase">{currentCA.veiculoPlaca || 'A/C'}</span>
            </div>
            <div>
              <span className="font-bold text-slate-900">Modelo:</span> {currentCA.veiculoModelo || 'Não especificado'}
            </div>
            <div>
              <span className="font-bold text-slate-900">Marca:</span> {currentCA.veiculoMarca || '—'}
            </div>

            <div>
              <span className="font-bold text-slate-900">Ano:</span> {currentCA.veiculoAno || '—'}
            </div>
            <div>
              <span className="font-bold text-slate-900">KM Atual:</span> <span className="font-mono font-bold">{currentCA.veiculoKm ? `${currentCA.veiculoKm.toLocaleString('pt-BR')} km` : '—'}</span>
            </div>
            <div>
              <span className="font-bold text-slate-900">Motor / Combustível:</span> {currentCA.veiculoMotorizacao || '—'}
            </div>

            <div className="col-span-2 sm:col-span-3 pt-0.5 text-[11px] text-slate-600">
              <span className="font-bold text-slate-900">Descrição:</span> {currentCA.veiculoMarca ? `${currentCA.veiculoMarca} ` : ''}{currentCA.veiculoModelo} {currentCA.veiculoAno ? `- ${currentCA.veiculoAno}` : ''} {currentCA.veiculoPlaca ? `(Placa: ${currentCA.veiculoPlaca})` : ''}
            </div>
          </div>
        </div>

        {/* 5. TABELA DE SERVIÇOS */}
        {servicos.length > 0 && (
          <div className="print-section mt-4 space-y-1.5">
            <table className="w-full text-xs border-collapse">
              <thead>
                <tr className="bg-slate-700 text-white font-bold text-left">
                  <th className="py-2 px-2.5 uppercase tracking-wide">Serviços / Mão de Obra</th>
                  <th className="py-2 px-2.5 text-center uppercase tracking-wide w-24">Quantidade</th>
                  <th className="py-2 px-2.5 text-right uppercase tracking-wide w-32">Preço Unitário</th>
                  <th className="py-2 px-2.5 text-right uppercase tracking-wide w-32">Preço Total</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {servicos.map((s, idx) => {
                  const subTotal = getCAItemSubtotal(s);
                  const descUnitario = s.desconto ? (s.tipoDesconto === 'valor' ? s.desconto : ((s.valorUnitario || 0) * s.desconto) / 100) : 0;
                  return (
                    <tr key={s.id || idx} className="print-break-avoid hover:bg-slate-50/80 transition-colors">
                      <td className="py-2 px-2.5 font-semibold text-slate-900 flex items-center gap-1.5">
                        <span className="text-slate-600 text-xs">🔧</span>
                        <span>{s.descricao}</span>
                      </td>
                      <td className="py-2 px-2.5 text-center font-bold text-slate-800">{s.quantidade} un.</td>
                      <td className="py-2 px-2.5 text-right font-mono font-medium text-slate-800">{formatBRL(s.valorUnitario || 0)}</td>
                      <td className="py-2 px-2.5 text-right font-mono font-bold text-slate-900">
                        {formatBRL(subTotal)}
                        {descUnitario > 0 && (
                          <span className="block text-[10px] font-normal text-rose-600">(-{formatBRL(descUnitario * (s.quantidade || 1))})</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {/* 6. TABELA DE PEÇAS */}
        {pecas.length > 0 && (
          <div className="print-section mt-4 space-y-1.5">
            <table className="w-full text-xs border-collapse">
              <thead>
                <tr className="bg-slate-700 text-white font-bold text-left">
                  <th className="py-2 px-2.5 uppercase tracking-wide">Peças & Materiais</th>
                  <th className="py-2 px-2.5 text-center uppercase tracking-wide w-28">Qualidade</th>
                  <th className="py-2 px-2.5 text-center uppercase tracking-wide w-20">Quantidade</th>
                  <th className="py-2 px-2.5 text-right uppercase tracking-wide w-28">Preço Unitário</th>
                  <th className="py-2 px-2.5 text-right uppercase tracking-wide w-28">Desconto</th>
                  <th className="py-2 px-2.5 text-right uppercase tracking-wide w-28">Preço Total</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {pecas.map((p, idx) => {
                  const subTotal = getCAItemSubtotal(p);
                  const descUnitario = p.desconto ? (p.tipoDesconto === 'valor' ? p.desconto : ((p.valorUnitario || 0) * p.desconto) / 100) : 0;
                  return (
                    <tr key={p.id || idx} className="print-break-avoid hover:bg-slate-50/80 transition-colors">
                      <td className="py-2 px-2.5 font-semibold text-slate-900 flex items-center gap-1.5">
                        <span className="text-slate-600 text-xs">⚙️</span>
                        <span>{p.descricao}</span>
                      </td>
                      <td className="py-2 px-2.5 text-center">
                        <span className="text-[10px] px-1.5 py-0.5 rounded bg-slate-100 text-slate-700 font-bold border border-slate-200">
                          {p.qualidade === 'original' ? 'Original' : p.qualidade === 'paralela' ? 'Paralela' : p.qualidade === 'usada' ? 'Usada' : '1ª Linha'}
                        </span>
                      </td>
                      <td className="py-2 px-2.5 text-center font-bold text-slate-800">{p.quantidade} un.</td>
                      <td className="py-2 px-2.5 text-right font-mono font-medium text-slate-800">{formatBRL(p.valorUnitario || 0)}</td>
                      <td className="py-2 px-2.5 text-right font-mono text-slate-500">
                        {descUnitario > 0 ? (
                          <span className="text-rose-600 font-bold">{formatBRL(descUnitario * (p.quantidade || 1))}</span>
                        ) : (
                          '0,00'
                        )}
                      </td>
                      <td className="py-2 px-2.5 text-right font-mono font-bold text-slate-900">{formatBRL(subTotal)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {/* 7. RESUMO DE VALORES E TOTAIS */}
        <div 
          id="proposta-resumo-valores-totais"
          className={`print-section mt-6 pt-3 border-t border-b border-dotted border-slate-400 grid grid-cols-1 ${
            totals.totalDescontos > 0 ? 'sm:grid-cols-4' : 'sm:grid-cols-3'
          } gap-3 pb-3`}
        >
          <div id="bloco-total-servicos">
            <span className="text-xs font-bold text-slate-800 block">Valor Total dos Serviços</span>
            <span className="text-xs font-bold text-slate-900">
              Valor total: <span className="font-mono">{formatBRL(totals.totalServicosFinal)}</span>
            </span>
          </div>

          <div id="bloco-total-pecas">
            <span className="text-xs font-bold text-slate-800 block">Valor Total das Peças</span>
            <span className="text-xs font-bold text-slate-900">
              Valor total: <span className="font-mono">{formatBRL(totals.totalPecasFinal)}</span>
            </span>
          </div>

          {/* LOCAL DE DESCONTOS CONCEDIDOS: APARECE SE TIVER DESCONTO */}
          {totals.totalDescontos > 0 && (
            <div id="bloco-total-descontos-proposta">
              <span className="text-xs font-bold text-rose-700 block uppercase">Descontos Concedidos</span>
              <span className="text-xs font-bold text-rose-700">
                Valor total: <span className="font-mono">- R$ {formatBRL(totals.totalDescontos)}</span>
              </span>
            </div>
          )}

          <div id="bloco-total-geral">
            <span className="text-xs font-black text-slate-900 block uppercase">Valor Total Serviços + Peças</span>
            <span className="text-sm font-black text-slate-900 font-mono">
              Valor total: R$ {formatBRL(totals.totalGeralFinal)}
            </span>
          </div>
        </div>

        {/* Condições Comerciais e Observações */}
        <div className="print-section mt-4 p-3 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-700 space-y-1.5">
          <span className="font-bold text-slate-900 uppercase block mb-0.5">Condições Comerciais & Observações:</span>
          
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 text-[11px]">
            {currentCA.formaPagamento && (
              <p>💳 <span className="font-bold text-slate-900">Condição de Pagamento:</span> {currentCA.formaPagamento}</p>
            )}
            {currentCA.previsaoEntrega && (
              <p>⏱️ <span className="font-bold text-slate-900">Prazo Estimado de Execução:</span> {currentCA.previsaoEntrega}</p>
            )}
          </div>

          <p className="text-slate-600 italic pt-1 border-t border-slate-200">
            {currentCA.observacoes || config.observacoesProposta || 'Valores e estimativas de prazos válidos mediante disponibilidade de peças e autorização expressa no período de vigência desta cotação.'}
          </p>
        </div>

        {/* 8. SEÇÃO DE ASSINATURAS (CLIENTE E RESPONSÁVEL COMERCIAL) */}
        <div className="print-section grid grid-cols-1 sm:grid-cols-2 gap-8 mt-8 pt-2">
          
          {/* Assinatura do Cliente */}
          <div className="flex flex-col items-center text-center space-y-1.5">
            <div className="w-full max-w-sm h-16 border-b border-slate-900 flex items-end justify-center relative pb-1">
              {isAssinadoCliente ? (
                <div className="relative group flex flex-col items-center justify-end w-full">
                  <img 
                    src={currentCA.assinaturaClienteUrl} 
                    alt="Assinatura Cliente" 
                    className="max-h-14 max-w-full object-contain"
                  />
                  <button
                    type="button"
                    onClick={() => handleClearSignature('cliente')}
                    className="absolute -top-3 -right-3 p-1 bg-rose-500 text-white rounded-full opacity-0 group-hover:opacity-100 transition-opacity print:hidden shadow-sm cursor-pointer"
                    title="Remover assinatura"
                  >
                    <Trash2 className="w-3 h-3" />
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  data-print-hide="true"
                  onClick={() => setSignatureModal({
                    open: true,
                    type: 'cliente',
                    title: 'Assinatura de Aprovação da Proposta',
                    name: currentCA.clienteNome || 'Cliente Consumidor',
                    role: 'Cliente / Contratante'
                  })}
                  className="text-[11px] text-blue-600 hover:text-blue-800 font-bold flex items-center gap-1.5 mb-1 hover:underline print:hidden cursor-pointer"
                >
                  <Pen className="w-3.5 h-3.5" /> Clique para assinar pelo celular/tablet
                </button>
              )}
            </div>

            <div className="space-y-0.5 pt-0.5">
              <p className="text-xs font-black text-slate-900 uppercase tracking-wide">
                Assinatura do Cliente
              </p>
              <p className="text-xs font-bold text-slate-800">
                {currentCA.clienteNome || 'Cliente Consumidor'}
              </p>
              {currentCA.clienteTelefone && (
                <p className="text-[10px] text-slate-600 font-mono">
                  Contato: {currentCA.clienteTelefone}
                </p>
              )}
              {currentCA.assinaturaClienteData && (
                <p className="text-[9px] text-emerald-600 font-bold">
                  Assinado digitalmente em {formatDateTime(currentCA.assinaturaClienteData)}
                </p>
              )}
            </div>
          </div>

          {/* Assinatura do Responsável Comercial */}
          <div className="flex flex-col items-center text-center space-y-1.5">
            <div className="w-full max-w-sm h-16 border-b border-slate-900 flex items-end justify-center relative pb-1">
              {isAssinadoResponsavel ? (
                <div className="relative group flex flex-col items-center justify-end w-full">
                  <img 
                    src={currentCA.assinaturaResponsavelUrl} 
                    alt="Assinatura Responsável" 
                    className="max-h-14 max-w-full object-contain"
                  />
                  <button
                    type="button"
                    onClick={() => handleClearSignature('responsavel')}
                    className="absolute -top-3 -right-3 p-1 bg-rose-500 text-white rounded-full opacity-0 group-hover:opacity-100 transition-opacity print:hidden shadow-sm cursor-pointer"
                    title="Remover assinatura"
                  >
                    <Trash2 className="w-3 h-3" />
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  data-print-hide="true"
                  onClick={() => setSignatureModal({
                    open: true,
                    type: 'responsavel',
                    title: 'Assinatura do Atendente Comercial',
                    name: responsavelComercial,
                    role: 'Comercial / Atendimento'
                  })}
                  className="text-[11px] text-purple-600 hover:text-purple-800 font-bold flex items-center gap-1.5 mb-1 hover:underline print:hidden cursor-pointer"
                >
                  <Pen className="w-3.5 h-3.5" /> Clique para assinar pelo celular/tablet
                </button>
              )}
            </div>

            <div className="space-y-0.5 pt-0.5">
              <p className="text-xs font-black text-slate-900 uppercase tracking-wide">
                Assinatura do Responsável
              </p>
              <p className="text-xs font-bold text-slate-800 uppercase">
                {responsavelComercial}
              </p>
              <p className="text-[10px] text-slate-600">
                Comercial / Atendimento
              </p>
              {currentCA.assinaturaResponsavelData && (
                <p className="text-[9px] text-purple-600 font-bold">
                  Assinado digitalmente em {formatDateTime(currentCA.assinaturaResponsavelData)}
                </p>
              )}
            </div>
          </div>

        </div>

      </div>

      {/* MODAL DE ASSINATURA DIGITAL (CANVAS TOUCH / CANETA / MOUSE) */}
      <SignaturePadModal
        isOpen={signatureModal.open}
        onClose={() => setSignatureModal(prev => ({ ...prev, open: false }))}
        onSave={handleSaveSignature}
        title={signatureModal.title}
        signeeName={signatureModal.name}
        signeeRole={signatureModal.role}
      />
    </div>
  );
}

