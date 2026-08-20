"use client";

import { useState, useMemo } from 'react';
import { useApp } from '@/contexts/AppContext';
import type { OrdemServico, Proposta, CheckIn, Cliente, Carro, Usuario, ItemOS } from '@/types/mecanicaflow';
import { 
  Printer, ArrowLeft, MessageSquare, Pen, CheckCircle2, 
  Trash2, Copy, Share2, Smartphone, Sparkles, Wrench, Package, 
  Check, FileText, QrCode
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
}

export function ProposalDocument({ os, proposta, checkIn, cliente, carro, mecanico, onClose }: Props) {
  const { data, updateData } = useApp();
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

    const novasOSs = (data.ordensServico || []).map(o => {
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

    updateData({ ordensServico: novasOSs });
    setSignatureModal(prev => ({ ...prev, open: false }));
    toast.success(`Assinatura do ${isCliente ? 'cliente' : 'responsável'} registrada com sucesso!`);
  };

  // Limpar Assinatura
  const handleClearSignature = (type: 'cliente' | 'responsavel') => {
    const novasOSs = (data.ordensServico || []).map(o => {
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

    updateData({ ordensServico: novasOSs });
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
    <div className="space-y-6 animate-in fade-in duration-300">
      
      {/* BARRA SUPERIOR DE AÇÕES (Oculta na Impressão) */}
      <div className="flex flex-wrap items-center justify-between gap-3 p-4 bg-card border border-border rounded-2xl shadow-sm print:hidden">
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
          {/* WhatsApp com Link de Assinatura */}
          <button
            onClick={handleSendWhatsApp}
            className="px-3.5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold flex items-center gap-1.5 shadow-md shadow-emerald-600/20 transition-all"
            title="Enviar link para o cliente assinar via WhatsApp"
          >
            <Smartphone className="w-3.5 h-3.5" />
            <span>Link WhatsApp</span>
          </button>

          {/* Copiar Link */}
          <button
            onClick={handleCopyLink}
            className="px-3 py-2 border border-border text-foreground hover:bg-secondary rounded-xl text-xs font-bold flex items-center gap-1.5 transition-all"
            title="Copiar link de assinatura"
          >
            <Share2 className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Copiar Link</span>
          </button>

          {/* Imprimir */}
          <button
            onClick={handlePrint}
            className="px-4 py-2 bg-primary hover:bg-primary/90 text-primary-foreground rounded-xl text-xs font-black uppercase tracking-wider flex items-center gap-2 shadow-md shadow-primary/20 transition-all"
          >
            <Printer className="w-4 h-4" /> Imprimir Proposta
          </button>
        </div>
      </div>

      {/* DOCUMENTO FORMAL (ESTILO DA IMAGEM OFICIAL) */}
      <div 
        id="proposta-documento-oficial"
        className="bg-white text-slate-900 p-8 sm:p-12 shadow-2xl border border-slate-200 rounded-3xl max-w-[1100px] mx-auto print:shadow-none print:border-0 print:p-0 print:m-0 print:max-w-none print:text-black font-sans leading-tight"
      >
        
        {/* 1. CABEÇALHO COM LOGO, DADOS DA OFICINA E NÚMERO DA OS */}
        <div className="flex flex-col sm:flex-row items-start justify-between gap-6 pb-6 border-b border-slate-900">
          
          {/* Logo e Dados da Oficina */}
          <div className="flex items-center gap-5">
            {config.logoUrl ? (
              <img 
                src={config.logoUrl} 
                alt="Logo Oficina" 
                className="w-28 h-20 object-contain rounded-xl"
                referrerPolicy="no-referrer"
              />
            ) : (
              <div className="w-28 h-20 bg-slate-900 text-white rounded-2xl flex flex-col items-center justify-center p-2 text-center shadow-md">
                <Wrench className="w-7 h-7 text-primary mb-1" />
                <span className="text-[10px] font-black uppercase tracking-tight leading-none">{config.nome || 'OFICINA'}</span>
                <span className="text-[8px] text-slate-400 uppercase font-bold tracking-widest mt-0.5">Auto Service</span>
              </div>
            )}

            <div className="space-y-1 text-[12px] text-slate-800">
              <h1 className="text-base font-black text-slate-900 uppercase tracking-tight">
                {config.nome || 'MAZINHO CAR SERVICE'}
              </h1>
              <p className="font-semibold text-slate-700">
                <span className="font-bold text-slate-900">CPF/CNPJ:</span> {config.cnpj || '07.045.964/0001-03'}
              </p>
              <p className="text-slate-700">
                <span className="font-bold text-slate-900">Endereço:</span> {config.endereco || 'Rua João Alvarenga, 612'}, {config.cidade || 'Barra Mansa'} - {config.estado || 'RJ'}
              </p>
              <p className="text-slate-700">
                <span className="font-bold text-slate-900">E-mail:</span> {config.email || 'oficina.atendimento@gmail.com'}
              </p>
              <p className="text-slate-700">
                <span className="font-bold text-slate-900">Contato:</span> {config.telefone || '(24) 99989-0127'}
              </p>
            </div>
          </div>

          {/* Número da OS e Status */}
          <div className="text-left sm:text-right self-start space-y-1">
            <h2 className="text-2xl sm:text-3xl font-black text-slate-900 tracking-tight">
              Ordem de Serviço nº {numeroOSFormatado}
            </h2>
            <p className="text-sm font-bold text-slate-600 uppercase tracking-wide">
              {statusOSFormatado}
            </p>
          </div>
        </div>

        {/* 2. META BAR (RESPONSÁVEL, DATA ABERTURA, DATA ÚLTIMA EDIÇÃO) */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 py-2.5 border-b border-slate-900 text-[11px] font-bold text-slate-800">
          <div>
            <span className="text-slate-900 font-extrabold uppercase">Responsável:</span> {responsavelComercial}
          </div>
          <div className="sm:text-center">
            <span className="text-slate-900 font-extrabold uppercase">Data de abertura:</span> {formatDateTime(os.dataCriacao || os.dataAbertura)}
          </div>
          <div className="sm:text-right">
            <span className="text-slate-900 font-extrabold uppercase">Data da Última Edição:</span> {formatDateTime(os.dataAtualizacao || os.dataFinalizacao)}
          </div>
        </div>

        {/* 3. DADOS DO CLIENTE */}
        <div className="py-4 border-b border-slate-200 space-y-2">
          <h3 className="text-xs font-black text-slate-900 uppercase tracking-wide">
            Dados do Cliente
          </h3>
          
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-y-1.5 gap-x-4 text-[12px] text-slate-800">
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
        <div className="py-4 border-b border-slate-300 space-y-2">
          <h3 className="text-xs font-black text-slate-900 uppercase tracking-wide">
            Dados do Veículo
          </h3>

          <div className="grid grid-cols-2 sm:grid-cols-3 gap-y-1.5 gap-x-4 text-[12px] text-slate-800">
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
          <div className="mt-6 space-y-2">
            <table className="w-full text-xs border-collapse">
              <thead>
                <tr className="bg-slate-700 text-white font-bold text-left">
                  <th className="py-2.5 px-3 uppercase tracking-wide">Serviços</th>
                  <th className="py-2.5 px-3 text-center uppercase tracking-wide w-24">Quantidade</th>
                  <th className="py-2.5 px-3 text-right uppercase tracking-wide w-32">Preço Unitário</th>
                  <th className="py-2.5 px-3 text-right uppercase tracking-wide w-32">Preço Total</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {servicos.map((s, idx) => {
                  const subTotal = getItemSubtotal(s);
                  const descItem = getItemDiscountInReais(s);
                  return (
                    <tr key={s.id || idx} className="hover:bg-slate-50/80 transition-colors">
                      <td className="py-3 px-3 font-semibold text-slate-900 flex items-center gap-2">
                        <span className="text-slate-600 text-sm">🔧</span>
                        <span>{s.descricao}</span>
                      </td>
                      <td className="py-3 px-3 text-center font-bold text-slate-800">{s.quantidade} un.</td>
                      <td className="py-3 px-3 text-right font-mono font-medium text-slate-800">{formatBRL(s.valorUnitario || 0)}</td>
                      <td className="py-3 px-3 text-right font-mono font-bold text-slate-900">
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
          <div className="mt-6 space-y-2">
            <table className="w-full text-xs border-collapse">
              <thead>
                <tr className="bg-slate-700 text-white font-bold text-left">
                  <th className="py-2.5 px-3 uppercase tracking-wide">Peças</th>
                  <th className="py-2.5 px-3 uppercase tracking-wide">Descrição</th>
                  <th className="py-2.5 px-3 text-center uppercase tracking-wide w-20">Quantidade</th>
                  <th className="py-2.5 px-3 text-right uppercase tracking-wide w-28">Preço Unitário</th>
                  <th className="py-2.5 px-3 text-right uppercase tracking-wide w-28">Desconto Unitário</th>
                  <th className="py-2.5 px-3 text-right uppercase tracking-wide w-28">Preço Total</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {pecas.map((p, idx) => {
                  const subTotal = getItemSubtotal(p);
                  const descItem = getItemDiscountInReais(p);
                  const descUnitario = (p.quantidade && p.quantidade > 0) ? (descItem / p.quantidade) : descItem;
                  return (
                    <tr key={p.id || idx} className="hover:bg-slate-50/80 transition-colors">
                      <td className="py-3 px-3 font-semibold text-slate-900 flex items-center gap-2">
                        <span className="text-slate-600 text-sm">⚙️</span>
                        <span>{p.descricao}</span>
                      </td>
                      <td className="py-3 px-3 text-slate-500 text-[11px]">—</td>
                      <td className="py-3 px-3 text-center font-bold text-slate-800">{p.quantidade} un.</td>
                      <td className="py-3 px-3 text-right font-mono font-medium text-slate-800">{formatBRL(p.valorUnitario || 0)}</td>
                      <td className="py-3 px-3 text-right font-mono text-slate-500">
                        {descUnitario > 0 ? (
                          <span className="text-rose-600 font-bold">{formatBRL(descUnitario)}</span>
                        ) : (
                          '0,00'
                        )}
                      </td>
                      <td className="py-3 px-3 text-right font-mono font-bold text-slate-900">{formatBRL(subTotal)}</td>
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
          className={`mt-8 pt-4 border-t border-b border-dotted border-slate-400 grid grid-cols-1 ${
            totalDescontos > 0 ? 'sm:grid-cols-4' : 'sm:grid-cols-3'
          } gap-4 pb-4`}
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
          <div className="mt-6 p-4 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-700">
            <span className="font-bold text-slate-900 uppercase block mb-1">Observações Gerais:</span>
            {os.observacoes}
          </div>
        )}

        {/* 8. SEÇÃO DE ASSINATURAS (CLIENTE E RESPONSÁVEL COMERCIAL) */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-12 mt-16 pt-4">
          
          {/* Assinatura do Cliente */}
          <div className="flex flex-col items-center text-center space-y-2">
            <div className="w-full max-w-sm h-20 border-b border-slate-900 flex items-end justify-center relative pb-1">
              {clienteAssinaturaUrl ? (
                <div className="relative group">
                  <img 
                    src={clienteAssinaturaUrl} 
                    alt="Assinatura Cliente" 
                    className="max-h-16 max-w-full object-contain"
                  />
                  <button
                    type="button"
                    onClick={() => handleClearSignature('cliente')}
                    className="absolute -top-3 -right-3 p-1 bg-rose-500 text-white rounded-full opacity-0 group-hover:opacity-100 transition-opacity print:hidden shadow-sm"
                    title="Remover assinatura"
                  >
                    <Trash2 className="w-3 h-3" />
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setSignatureModal({
                    open: true,
                    type: 'cliente',
                    title: 'Assinatura do Cliente',
                    name: cliente?.nome || 'Cliente Consumidor',
                    role: 'Cliente'
                  })}
                  className="text-[11px] text-blue-600 hover:text-blue-800 font-bold flex items-center gap-1.5 mb-2 hover:underline print:hidden cursor-pointer"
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
          <div className="flex flex-col items-center text-center space-y-2">
            <div className="w-full max-w-sm h-20 border-b border-slate-900 flex items-end justify-center relative pb-1">
              {responsavelAssinaturaUrl ? (
                <div className="relative group">
                  <img 
                    src={responsavelAssinaturaUrl} 
                    alt="Assinatura Responsável" 
                    className="max-h-16 max-w-full object-contain"
                  />
                  <button
                    type="button"
                    onClick={() => handleClearSignature('responsavel')}
                    className="absolute -top-3 -right-3 p-1 bg-rose-500 text-white rounded-full opacity-0 group-hover:opacity-100 transition-opacity print:hidden shadow-sm"
                    title="Remover assinatura"
                  >
                    <Trash2 className="w-3 h-3" />
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setSignatureModal({
                    open: true,
                    type: 'responsavel',
                    title: 'Assinatura do Responsável Comercial',
                    name: responsavelComercial,
                    role: 'Comercial / Atendimento'
                  })}
                  className="text-[11px] text-purple-600 hover:text-purple-800 font-bold flex items-center gap-1.5 mb-2 hover:underline print:hidden cursor-pointer"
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
