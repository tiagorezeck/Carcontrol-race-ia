"use client";

import { useState, useMemo } from 'react';
import { useApp } from '@/contexts/AppContext';
import type { OrdemServico, Proposta, CheckIn, Cliente, Carro, Usuario, ItemOS } from '@/types/mecanicaflow';
import { 
  Printer, ArrowLeft, MessageSquare, Pen, CheckCircle2, 
  Trash2, Copy, Share2, Smartphone, Sparkles, Wrench, Package, 
  Check, FileText, QrCode, ListChecks
} from 'lucide-react';
import { useOficinaConfig } from '@/pages/ConfiguracoesPage';
import { SignaturePadModal } from '@/components/common/SignaturePadModal';
import { getItemDiscountInReais, getItemSubtotal, getGroupDiscountInReais } from '@/components/checkin/OSCotacaoTab';
import { toast } from 'sonner';

interface Props {
  os: OrdemServico;
  proposta?: Proposta;
  checkIn?: CheckIn;
  cliente?: Cliente;
  carro?: Carro;
  mecanico?: Usuario;
  onClose: () => void;
  onNavigateToRoteiro?: () => void;
}

export function ProposalDocument({ os, proposta, checkIn, cliente, carro, mecanico, onClose, onNavigateToRoteiro }: Props) {
  const { data, setData } = useApp();
  const { config } = useOficinaConfig();

  // Estados dos Modais de Assinatura Digital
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

  // Identificação do Vendedor / Atendimento Comercial Responsável
  const responsavelComercial = useMemo(() => {
    if (os.responsavelComercialNome) return os.responsavelComercialNome;
    // Fallback para mecânico responsável, usuário logado ou admin padrão
    if (mecanico?.nome) return mecanico.nome;
    const vendedor = data.usuarios.find(u => u.perfil === 'gerente' || u.perfil === 'admin');
    return vendedor?.nome || 'JULIANO PEREIRA NUNES';
  }, [os.responsavelComercialNome, mecanico, data.usuarios]);

  // Prazo de Vigência da Proposta (Dias)
  const validadeDias = os.validadePropostaDias ?? 15;
  const dataValidadeFormatada = useMemo(() => {
    const baseDate = os.dataCriacao ? new Date(os.dataCriacao) : new Date();
    const expDate = new Date(baseDate.getTime() + validadeDias * 24 * 60 * 60 * 1000);
    return expDate.toLocaleDateString('pt-BR');
  }, [os.dataCriacao, validadeDias]);

  const handleUpdateValidade = (dias: number) => {
    setData(prev => ({
      ...prev,
      ordensServico: prev.ordensServico.map(o => o.id === os.id ? { ...o, validadePropostaDias: dias } : o)
    }));
    toast.success(`Vigência da proposta ajustada para ${dias} dias.`);
  };

  // Itens de Serviços e Peças
  const servicos = useMemo(() => {
    return (os.itens || []).filter(i => i.tipo !== 'peca');
  }, [os.itens]);

  const pecas = useMemo(() => {
    return (os.itens || []).filter(i => i.tipo === 'peca');
  }, [os.itens]);

  // Totais e Cálculos Financeiros
  const subtotalServicosBruto = useMemo(() => {
    return servicos.reduce((s, i) => s + ((i.quantidade || 1) * (i.valorUnitario || 0)), 0);
  }, [servicos]);

  const subtotalServicosComDescontoItem = useMemo(() => {
    return servicos.reduce((s, i) => s + getItemSubtotal(i), 0);
  }, [servicos]);

  const descontoItensServicos = Math.max(0, subtotalServicosBruto - subtotalServicosComDescontoItem);

  const subtotalPecasBruto = useMemo(() => {
    return pecas.reduce((s, i) => s + ((i.quantidade || 1) * (i.valorUnitario || 0)), 0);
  }, [pecas]);

  const subtotalPecasComDescontoItem = useMemo(() => {
    return pecas.reduce((s, i) => s + getItemSubtotal(i), 0);
  }, [pecas]);

  const descontoItensPecas = Math.max(0, subtotalPecasBruto - subtotalPecasComDescontoItem);

  // Descontos adicionais por categoria
  const descAdicionalServicosReais = useMemo(() => {
    return getGroupDiscountInReais(
      subtotalServicosComDescontoItem,
      os.descontoAdicionalServicos ?? os.descontoServicos,
      os.tipoDescontoAdicionalServicos
    );
  }, [subtotalServicosComDescontoItem, os.descontoAdicionalServicos, os.descontoServicos, os.tipoDescontoAdicionalServicos]);

  const descAdicionalPecasReais = useMemo(() => {
    return getGroupDiscountInReais(
      subtotalPecasComDescontoItem,
      os.descontoAdicionalPecas ?? os.descontoPecas,
      os.tipoDescontoAdicionalPecas
    );
  }, [subtotalPecasComDescontoItem, os.descontoAdicionalPecas, os.descontoPecas, os.tipoDescontoAdicionalPecas]);

  const totalServicosFinal = Math.max(0, subtotalServicosComDescontoItem - descAdicionalServicosReais);
  const totalPecasFinal = Math.max(0, subtotalPecasComDescontoItem - descAdicionalPecasReais);

  const subtotalGeralSemDescGeral = totalServicosFinal + totalPecasFinal;

  const descAdicionalGeralReais = useMemo(() => {
    return getGroupDiscountInReais(
      subtotalGeralSemDescGeral,
      os.descontoAdicionalGeral ?? proposta?.desconto,
      os.tipoDescontoAdicionalGeral
    );
  }, [subtotalGeralSemDescGeral, os.descontoAdicionalGeral, os.tipoDescontoAdicionalGeral, proposta?.desconto]);

  const totalGeralFinal = Math.max(0, subtotalGeralSemDescGeral - descAdicionalGeralReais);

  // Total acumulado de descontos concedidos
  const totalDescontos = (
    descontoItensServicos + 
    descontoItensPecas + 
    descAdicionalServicosReais + 
    descAdicionalPecasReais + 
    descAdicionalGeralReais
  );

  // Formatador de Moeda
  const formatBRL = (val: number) => {
    return Number(val || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  };

  // Formatador de Data/Hora
  const formatDateTime = (dateStr?: string) => {
    if (!dateStr) return new Date().toLocaleString('pt-BR');
    try {
      const d = new Date(dateStr);
      if (isNaN(d.getTime())) return dateStr;
      return d.toLocaleString('pt-BR');
    } catch {
      return dateStr;
    }
  };

  // Reactivity to central store state
  const currentOS = useMemo(() => {
    return data.ordensServico?.find(o => o.id === os.id) || os;
  }, [data.ordensServico, os]);

  // Apenas assinaturas de PROPOSTA (não misturar com entrega)
  const clienteAssinaturaUrl = currentOS.assinaturaClienteUrl || currentOS.assinaturaClienteDataUrl;
  const clienteAssinaturaData = currentOS.assinaturaClienteData || currentOS.assinaturaDataHora;

  const responsavelAssinaturaUrl = currentOS.assinaturaResponsavelUrl || currentOS.assinaturaResponsavelDataUrl;
  const responsavelAssinaturaData = currentOS.assinaturaResponsavelData;

  // Salvar Assinatura Digital na OS
  const handleSaveSignature = (base64Url: string) => {
    const nowIso = new Date().toISOString();
    const isCliente = signatureModal.type === 'cliente';

    setData(prev => {
      const novasOSs = (prev.ordensServico || []).map(o => {
        if (o.id === os.id) {
          if (isCliente) {
            return {
              ...o,
              assinaturaClienteUrl: base64Url,
              assinaturaClienteDataUrl: base64Url,
              assinaturaClienteData: nowIso,
              assinaturaDataHora: nowIso,
              aprovadoPeloCliente: true,
              statusId: o.statusId === 'wf_orcamento' ? 'wf_aprovado' : o.statusId,
            };
          } else {
            return {
              ...o,
              assinaturaResponsavelUrl: base64Url,
              assinaturaResponsavelDataUrl: base64Url,
              assinaturaResponsavelData: nowIso,
              responsavelComercialNome: responsavelComercial,
            };
          }
        }
        return o;
      });
      return { ...prev, ordensServico: novasOSs };
    });

    setSignatureModal(prev => ({ ...prev, open: false }));
    toast.success(`Assinatura do ${isCliente ? 'cliente' : 'responsável'} registrada com sucesso!`);
  };

  // Limpar Assinatura
  const handleClearSignature = (type: 'cliente' | 'responsavel') => {
    setData(prev => {
      const novasOSs = (prev.ordensServico || []).map(o => {
        if (o.id === os.id) {
          if (type === 'cliente') {
            return {
              ...o,
              assinaturaClienteUrl: undefined,
              assinaturaClienteDataUrl: undefined,
              assinaturaClienteData: undefined,
              aprovadoPeloCliente: false,
            };
          } else {
            return {
              ...o,
              assinaturaResponsavelUrl: undefined,
              assinaturaResponsavelDataUrl: undefined,
              assinaturaResponsavelData: undefined,
            };
          }
        }
        return o;
      });
      return { ...prev, ordensServico: novasOSs };
    });

    toast.info(`Assinatura do ${type === 'cliente' ? 'cliente' : 'responsável'} removida.`);
  };

  // Impressão direta
  const handlePrint = () => {
    window.print();
  };

  // Link Público para Assinatura no Celular
  const getPublicLink = () => {
    return `${window.location.origin}/assinar/proposta/${os.id}`;
  };

  const handleCopyLink = () => {
    navigator.clipboard.writeText(getPublicLink());
    toast.success('Link para assinatura da proposta no celular copiado!');
  };

  // Enviar Proposta via WhatsApp com Link de Assinatura Online
  const handleSendWhatsApp = () => {
    const numOS = String(os.numero || os.id.slice(0, 4)).padStart(4, '0');
    const link = getPublicLink();
    const isAssinado = !!os.assinaturaClienteUrl;

    let msg = `*Ordem de Serviço nº ${numOS}* - ${config.nome || 'Oficina'}\n`;
    msg += `------------------------------------\n`;
    msg += `👤 *Cliente:* ${cliente?.nome || 'Prezado(a)'}\n`;
    msg += `🚗 *Veículo:* ${carro?.marca || ''} ${carro?.modelo || ''} - Placa: *${carro?.placa || ''}*\n`;
    msg += `📋 *Responsável:* ${responsavelComercial}\n\n`;

    if (servicos.length > 0) {
      msg += `*SERVIÇOS:*\n`;
      servicos.forEach(s => {
        const sSubtotal = getItemSubtotal(s);
        msg += `• ${s.descricao} (${s.quantidade}x) - R$ ${formatBRL(sSubtotal)}\n`;
      });
      msg += `*Total Serviços:* R$ ${formatBRL(totalServicosFinal)}\n\n`;
    }

    if (pecas.length > 0) {
      msg += `*PEÇAS:*\n`;
      pecas.forEach(p => {
        const pSubtotal = getItemSubtotal(p);
        msg += `• ${p.descricao} (${p.quantidade}x) - R$ ${formatBRL(pSubtotal)}\n`;
      });
      msg += `*Total Peças:* R$ ${formatBRL(totalPecasFinal)}\n\n`;
    }

    if (totalDescontos > 0) {
      msg += `🏷️ *DESCONTOS CONCEDIDOS:* - R$ ${formatBRL(totalDescontos)}\n\n`;
    }

    msg += `💰 *VALOR TOTAL: R$ ${formatBRL(totalGeralFinal)}*\n`;
    msg += `------------------------------------\n`;

    if (isAssinado) {
      msg += `✅ *Orçamento Aprovado e Assinado Digitalmente!*\n`;
      msg += `Acesse a via completa com o comprovante assinado:\n${link}`;
    } else {
      msg += `Olá ${cliente?.nome ? cliente.nome.split(' ')[0] : 'Cliente'}! Segue o link para conferir seu orçamento detalhado e realizar a assinatura de aprovação diretamente pelo seu celular:\n`;
      msg += `${link}`;
    }

    if (cliente?.telefone) {
      const phone = cliente.telefone.replace(/\D/g, '');
      window.open(`https://wa.me/55${phone}?text=${encodeURIComponent(msg)}`, '_blank');
    } else {
      window.open(`https://wa.me/?text=${encodeURIComponent(msg)}`, '_blank');
    }
  };

  const numeroOSFormatado = String(os.numero || os.id.slice(0, 4)).padStart(4, '0');
  const statusOSFormatado = os.statusId === 'wf_orcamento' ? 'Orçamento'
    : os.statusId === 'wf_finalizado' ? 'Finalizada'
    : os.statusId === 'wf_liberado' ? 'Aprovada'
    : 'Em Serviço';

  return (
    <div className="max-w-4xl mx-auto w-full space-y-6 print:space-y-0 print:p-0 print:m-0 print:max-w-none animate-in fade-in duration-300">
      
      {/* Estilos Globais de Impressão A4, Quebras de Páginas e Numeração */}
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
            -webkit-print-color-adjust: exact !important;
            print-color-adjust: exact !important;
          }
          .print-break-avoid, .print-section {
            page-break-inside: avoid !important;
            break-inside: avoid !important;
          }
          .print\\:hidden, [data-print-hide="true"], .no-print, header, nav, aside, .sticky {
            display: none !important;
          }
          #proposta-documento-oficial {
            width: 100% !important;
            max-width: 100% !important;
            margin: 0 !important;
            padding: 0 !important;
            box-shadow: none !important;
            border: none !important;
            border-radius: 0 !important;
            background: #ffffff !important;
          }
          /* Rodapé com numeração de página dinâmico no print */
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
            content: "Proposta Orçamento OS nº " attr(data-os) "  |  Página " counter(page);
          }
        }
      ` }} />
      
      {/* BARRA SUPERIOR DE AÇÕES (Oculta na Impressão) */}
      <div className="flex flex-wrap items-center justify-between gap-3 p-4 bg-card border border-border rounded-2xl shadow-sm print:hidden" data-print-hide="true">
        <div className="flex items-center gap-3">
          <button
            onClick={onClose}
            className="p-2.5 rounded-xl border border-border text-foreground hover:bg-muted transition-colors flex items-center gap-2 text-xs font-bold"
          >
            <ArrowLeft className="w-4 h-4" /> Voltar
          </button>
          <div>
            <h2 className="text-sm font-black text-foreground uppercase tracking-tight flex items-center gap-2">
              <FileText className="w-4 h-4 text-primary" /> Ordem de Serviço nº {numeroOSFormatado}
            </h2>
            <p className="text-[11px] text-muted-foreground">
              Visualização formal para impressão e assinatura digital
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Tarefas (Próxima etapa pós-proposta) */}
          {onNavigateToRoteiro && (
            <button
              onClick={onNavigateToRoteiro}
              className="px-3.5 py-2 bg-amber-500 hover:bg-amber-400 text-slate-950 rounded-xl text-xs font-black uppercase tracking-wider flex items-center gap-1.5 shadow-md shadow-amber-500/20 transition-all border border-amber-300 cursor-pointer"
              title="Definir tarefas e passos dos serviços para o mecânico"
            >
              <ListChecks className="w-4 h-4" />
              <span>Tarefas</span>
            </button>
          )}

          {/* WhatsApp com Link de Assinatura */}
          <button
            onClick={handleSendWhatsApp}
            className="px-3.5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold flex items-center gap-1.5 shadow-md shadow-emerald-600/20 transition-all cursor-pointer"
            title="Enviar link para o cliente assinar via WhatsApp"
          >
            <Smartphone className="w-3.5 h-3.5" />
            <span>Link WhatsApp</span>
          </button>

          {/* Copiar Link */}
          <button
            onClick={handleCopyLink}
            className="px-3 py-2 border border-border text-foreground hover:bg-secondary rounded-xl text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer"
            title="Copiar link de assinatura"
          >
            <Share2 className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Copiar Link</span>
          </button>

          {/* Imprimir */}
          <button
            onClick={handlePrint}
            className="px-4 py-2 bg-primary hover:bg-primary/90 text-primary-foreground rounded-xl text-xs font-black uppercase tracking-wider flex items-center gap-2 shadow-md shadow-primary/20 transition-all cursor-pointer"
          >
            <Printer className="w-4 h-4" /> Imprimir Proposta
          </button>
        </div>
      </div>

      {/* DOCUMENTO FORMAL (ESTILO DA IMAGEM OFICIAL) */}
      <div 
        id="proposta-documento-oficial"
        className="printable-document bg-white text-slate-900 p-8 sm:p-10 shadow-2xl border border-slate-200 rounded-3xl max-w-4xl w-full mx-auto print:shadow-none print:border-0 print:p-0 print:m-0 print:max-w-none print:text-black font-sans leading-tight relative"
      >
        
        {/* Rodapé impresso dinâmico */}
        <div className="hidden print-page-footer" data-os={numeroOSFormatado}></div>

        {/* 1. CABEÇALHO COMPLETO TIMBRADO ("PAPEL TIMBRADO" PREMIUM) */}
        <div className="print-section border-b-4 border-slate-950 pb-4 mb-4 relative">
          {/* Tarja Decorativa Superior */}
          <div className="absolute top-0 left-0 right-0 h-1.5 bg-slate-950 -mt-10 sm:-mt-10 print:hidden rounded-t-3xl"></div>
          
          <div className="flex flex-col md:flex-row items-stretch justify-between gap-6 pt-2">
            
            {/* Bloco Esquerdo: Identidade da Oficina */}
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

            {/* Bloco Direito: Identificação do Documento (Proposta) */}
            <div className="flex flex-col justify-between items-start md:items-end text-left md:text-right shrink-0 border-l-2 md:border-l-0 md:border-r-0 border-slate-950 pl-4 md:pl-0 pt-2 md:pt-0">
              <div className="bg-slate-950 text-white px-3 py-1.5 rounded-lg mb-2">
                <span className="text-[10px] font-black uppercase tracking-wider">ORÇAMENTO / PROPOSTA COMERCIAL</span>
              </div>
              <div>
                <h2 className="text-2xl font-black text-slate-950 tracking-tight leading-none">
                  OS Nº {numeroOSFormatado}
                </h2>
                <div className="mt-1 flex items-center md:justify-end gap-1.5">
                  <span className="w-2 h-2 rounded-full bg-blue-600 animate-pulse"></span>
                  <p className="text-[11px] font-black text-slate-700 uppercase tracking-wider">
                    Estágio: {statusOSFormatado}
                  </p>
                </div>
              </div>
            </div>

          </div>
          
          {/* Linha Fina Secundária para estilo "Timbrado" clássico */}
          <div className="border-b border-slate-300 mt-2"></div>
        </div>

        {/* 2. META BAR (RESPONSÁVEL, DATA ABERTURA, DATA ÚLTIMA EDIÇÃO, VIGÊNCIA) */}
        <div className="print-section grid grid-cols-1 sm:grid-cols-4 gap-2 py-2 border-b border-slate-900 text-[11px] font-bold text-slate-800 items-center">
          <div>
            <span className="text-slate-900 font-extrabold uppercase">Responsável:</span> {responsavelComercial}
          </div>
          <div className="sm:text-center">
            <span className="text-slate-900 font-extrabold uppercase">Abertura:</span> {formatDateTime(os.dataCriacao || os.dataAbertura)}
          </div>
          <div className="sm:text-center">
            <span className="text-slate-900 font-extrabold uppercase">Última Edição:</span> {formatDateTime(os.dataAtualizacao || os.dataFinalizacao)}
          </div>
          <div className="sm:text-right flex items-center justify-start sm:justify-end gap-1.5 flex-wrap">
            <span className="text-slate-900 font-extrabold uppercase">Vigência:</span>
            <span className="text-slate-950 font-black">{validadeDias} dias</span>
            <span className="text-slate-500 font-medium text-[10px]">(até {dataValidadeFormatada})</span>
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
              <option value={30}>30 dias (grande serviço)</option>
              <option value={45}>45 dias</option>
              <option value={60}>60 dias</option>
            </select>
          </div>
        </div>

        {/* 3. DADOS DO CLIENTE */}
        <div className="print-section py-3 border-b border-slate-200 space-y-1.5">
          <h3 className="text-xs font-black text-slate-900 uppercase tracking-wide">
            Dados do Cliente
          </h3>
          
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-y-1 gap-x-4 text-[11px] text-slate-800">
            <div className="sm:col-span-2">
              <span className="font-bold text-slate-900">Nome:</span> {cliente?.nome || 'Cliente Balcão'}
            </div>
            <div>
              <span className="font-bold text-slate-900">CPF/CNPJ:</span> {cliente?.cpfCnpj || '091.641.087-08'}
            </div>
            <div className="sm:col-span-2">
              <span className="font-bold text-slate-900">Endereço:</span> {cliente?.endereco || 'Rua José Lourenço da Fonseca, 32, Vale do Paraíba, Barra Mansa - RJ'}
            </div>
            <div>
              <span className="font-bold text-slate-900">Celular/Telefone:</span> {cliente?.telefone || '(24) 9 8869-9040'}
            </div>
            <div className="sm:col-span-3">
              <span className="font-bold text-slate-900">E-mail:</span> {cliente?.email || '—'}
            </div>
          </div>
        </div>

        {/* 4. DADOS DO VEÍCULO */}
        <div className="print-section py-3 border-b border-slate-300 space-y-1.5">
          <h3 className="text-xs font-black text-slate-900 uppercase tracking-wide">
            Dados do Veículo
          </h3>

          <div className="grid grid-cols-2 sm:grid-cols-3 gap-y-1 gap-x-4 text-[11px] text-slate-800">
            <div>
              <span className="font-bold text-slate-900">Placa:</span> <span className="font-mono font-bold uppercase">{carro?.placa || os.placa || 'LPS-2230'}</span>
            </div>
            <div>
              <span className="font-bold text-slate-900">Modelo:</span> {carro?.modelo || 'KA'}
            </div>
            <div>
              <span className="font-bold text-slate-900">Marca:</span> {carro?.marca || 'FORD'}
            </div>

            <div>
              <span className="font-bold text-slate-900">Cor:</span> {carro?.cor || 'Prata'}
            </div>
            <div>
              <span className="font-bold text-slate-900">Ano do Modelo:</span> {carro?.ano || '2011'}
            </div>
            <div>
              <span className="font-bold text-slate-900">KM rodados:</span> <span className="font-mono font-bold">{checkIn?.kmEntrada || carro?.km || 94260} km</span>
            </div>

            <div>
              <span className="font-bold text-slate-900">Motor:</span> {carro?.motorizacao || '1.0'}
            </div>
            <div>
              <span className="font-bold text-slate-900">Combustível:</span> {carro?.combustivel || 'Flex'}
            </div>
            <div>
              <span className="font-bold text-slate-900">Chassi:</span> <span className="font-mono text-[11px]">{carro?.chassi || '9BFZK53A4BB217440'}</span>
            </div>

            <div className="col-span-2 sm:col-span-3 pt-1 text-[11px] text-slate-600">
              <span className="font-bold text-slate-900">Descrição:</span> {carro?.marca || 'FORD'} - {carro?.modelo || 'KA'} - {carro?.ano || '2011'} - {carro?.combustivel || 'Alcool/Gasolina'}
            </div>
          </div>
        </div>

        {/* 5. TABELA DE SERVIÇOS */}
        {servicos.length > 0 && (
          <div className="print-section mt-4 space-y-1.5">
            <table className="w-full text-xs border-collapse">
              <thead>
                <tr className="bg-slate-700 text-white font-bold text-left">
                  <th className="py-1.5 sm:py-2 px-2.5 uppercase tracking-wide">Serviços</th>
                  <th className="py-1.5 sm:py-2 px-2.5 text-center uppercase tracking-wide w-24">Quantidade</th>
                  <th className="py-1.5 sm:py-2 px-2.5 text-right uppercase tracking-wide w-28">Preço Unitário</th>
                  <th className="py-1.5 sm:py-2 px-2.5 text-right uppercase tracking-wide w-28">Preço Total</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {servicos.map((s, idx) => {
                  const subTotal = getItemSubtotal(s);
                  const descItem = getItemDiscountInReais(s);
                  return (
                    <tr key={s.id || idx} className="hover:bg-slate-50/80 transition-colors print-break-avoid">
                      <td className="py-1.5 sm:py-2 px-2.5 font-semibold text-slate-900 flex items-center gap-1.5">
                        <span className="text-slate-600 text-xs">🔧</span>
                        <span>{s.descricao}</span>
                      </td>
                      <td className="py-1.5 sm:py-2 px-2.5 text-center font-bold text-slate-800">{s.quantidade} un.</td>
                      <td className="py-1.5 sm:py-2 px-2.5 text-right font-mono font-medium text-slate-800">{formatBRL(s.valorUnitario || 0)}</td>
                      <td className="py-1.5 sm:py-2 px-2.5 text-right font-mono font-bold text-slate-900">
                        {formatBRL(subTotal)}
                        {descItem > 0 && (
                          <span className="block text-[10px] font-normal text-rose-600">(-{formatBRL(descItem)})</span>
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
                  <th className="py-1.5 sm:py-2 px-2.5 uppercase tracking-wide">Peças</th>
                  <th className="py-1.5 sm:py-2 px-2.5 uppercase tracking-wide">Descrição</th>
                  <th className="py-1.5 sm:py-2 px-2.5 text-center uppercase tracking-wide w-20">Quantidade</th>
                  <th className="py-1.5 sm:py-2 px-2.5 text-right uppercase tracking-wide w-24">Preço Unitário</th>
                  <th className="py-1.5 sm:py-2 px-2.5 text-right uppercase tracking-wide w-24">Desconto Unit.</th>
                  <th className="py-1.5 sm:py-2 px-2.5 text-right uppercase tracking-wide w-24">Preço Total</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {pecas.map((p, idx) => {
                  const subTotal = getItemSubtotal(p);
                  const descItem = getItemDiscountInReais(p);
                  const descUnitario = (p.quantidade && p.quantidade > 0) ? (descItem / p.quantidade) : descItem;
                  return (
                    <tr key={p.id || idx} className="hover:bg-slate-50/80 transition-colors print-break-avoid">
                      <td className="py-1.5 sm:py-2 px-2.5 font-semibold text-slate-900 flex items-center gap-1.5">
                        <span className="text-slate-600 text-xs">⚙️</span>
                        <span>{p.descricao}</span>
                      </td>
                      <td className="py-1.5 sm:py-2 px-2.5 text-slate-500 text-[11px]">—</td>
                      <td className="py-1.5 sm:py-2 px-2.5 text-center font-bold text-slate-800">{p.quantidade} un.</td>
                      <td className="py-1.5 sm:py-2 px-2.5 text-right font-mono font-medium text-slate-800">{formatBRL(p.valorUnitario || 0)}</td>
                      <td className="py-1.5 sm:py-2 px-2.5 text-right font-mono text-slate-500">
                        {descUnitario > 0 ? (
                          <span className="text-rose-600 font-bold">{formatBRL(descUnitario)}</span>
                        ) : (
                          '0,00'
                        )}
                      </td>
                      <td className="py-1.5 sm:py-2 px-2.5 text-right font-mono font-bold text-slate-900">{formatBRL(subTotal)}</td>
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
          className={`print-section mt-5 pt-3 border-t border-b border-dotted border-slate-400 grid grid-cols-1 ${
            totalDescontos > 0 ? 'sm:grid-cols-4' : 'sm:grid-cols-3'
          } gap-3 pb-3`}
        >
          <div id="bloco-total-servicos">
            <span className="text-xs font-bold text-slate-800 block">Valor Total dos Serviços</span>
            <span className="text-xs font-bold text-slate-900">
              Valor total: <span className="font-mono">{formatBRL(totalServicosFinal)}</span>
            </span>
          </div>

          <div id="bloco-total-pecas">
            <span className="text-xs font-bold text-slate-800 block">Valor Total das Peças</span>
            <span className="text-xs font-bold text-slate-900">
              Valor total: <span className="font-mono">{formatBRL(totalPecasFinal)}</span>
            </span>
          </div>

          {/* LOCAL DE DESCONTOS CONCEDIDOS: APARECE SOMENTE SE TIVER DESCONTO APLICADO (> 0) */}
          {totalDescontos > 0 && (
            <div id="bloco-total-descontos-proposta">
              <span className="text-xs font-bold text-rose-700 block uppercase">Descontos Concedidos</span>
              <span className="text-xs font-bold text-rose-700">
                Valor total: <span className="font-mono">- R$ {formatBRL(totalDescontos)}</span>
              </span>
            </div>
          )}

          <div id="bloco-total-geral">
            <span className="text-xs font-black text-slate-900 block uppercase">Valor Total Serviços + Peças</span>
            <span className="text-sm font-black text-slate-900 font-mono">
              Valor total: R$ {formatBRL(totalGeralFinal)}
            </span>
          </div>
        </div>

        {/* Observações e Condições de Garantia se houver */}
        {os.observacoes && (
          <div className="print-section mt-4 p-3 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-700">
            <span className="font-bold text-slate-900 uppercase block mb-0.5">Observações Gerais:</span>
            {os.observacoes}
          </div>
        )}

        {/* 8. SEÇÃO DE ASSINATURAS (CLIENTE E RESPONSÁVEL COMERCIAL) */}
        <div className="print-section grid grid-cols-1 sm:grid-cols-2 gap-8 sm:gap-12 mt-8 pt-2">
          
          {/* Assinatura do Cliente */}
          <div className="flex flex-col items-center text-center space-y-1.5">
            <div className="w-full max-w-sm h-16 border-b border-slate-900 flex items-end justify-center relative pb-1">
              {clienteAssinaturaUrl ? (
                <div className="relative group">
                  <img 
                    src={clienteAssinaturaUrl} 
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
                    title: 'Assinatura do Cliente',
                    name: cliente?.nome || 'Cliente Consumidor',
                    role: 'Cliente'
                  })}
                  className="text-[11px] text-blue-600 hover:text-blue-800 font-bold flex items-center gap-1.5 mb-1 hover:underline print:hidden cursor-pointer"
                >
                  <Pen className="w-3.5 h-3.5" /> Clique para assinar pelo celular/tablet
                </button>
              )}
            </div>

            <div className="space-y-0.5">
              <p className="text-xs font-black text-slate-900 uppercase tracking-wide">
                Assinatura do Cliente
              </p>
              <p className="text-xs font-bold text-slate-800">
                {cliente?.nome || 'Cliente Consumidor'}
              </p>
              {cliente?.cpfCnpj && (
                <p className="text-[10px] text-slate-600 font-mono">
                  CPF/CNPJ: {cliente.cpfCnpj}
                </p>
              )}
              {clienteAssinaturaData && (
                <p className="text-[9px] text-emerald-600 font-bold">
                  Assinado digitalmente em {formatDateTime(clienteAssinaturaData)}
                </p>
              )}
            </div>
          </div>

          {/* Assinatura do Responsável Comercial */}
          <div className="flex flex-col items-center text-center space-y-1.5">
            <div className="w-full max-w-sm h-16 border-b border-slate-900 flex items-end justify-center relative pb-1">
              {responsavelAssinaturaUrl ? (
                <div className="relative group">
                  <img 
                    src={responsavelAssinaturaUrl} 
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
                    title: 'Assinatura do Responsável Comercial',
                    name: responsavelComercial,
                    role: 'Comercial / Atendimento'
                  })}
                  className="text-[11px] text-purple-600 hover:text-purple-800 font-bold flex items-center gap-1.5 mb-1 hover:underline print:hidden cursor-pointer"
                >
                  <Pen className="w-3.5 h-3.5" /> Clique para assinar pelo celular/tablet
                </button>
              )}
            </div>

            <div className="space-y-0.5">
              <p className="text-xs font-black text-slate-900 uppercase tracking-wide">
                Assinatura do Responsável
              </p>
              <p className="text-xs font-bold text-slate-800 uppercase">
                {responsavelComercial}
              </p>
              <p className="text-[10px] text-slate-600">
                Comercial / Atendimento
              </p>
              {responsavelAssinaturaData && (
                <p className="text-[9px] text-purple-600 font-bold">
                  Assinado digitalmente em {formatDateTime(responsavelAssinaturaData)}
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
