import { useState } from 'react';
import { useApp } from '@/contexts/AppContext';
import { useAuth } from '@/contexts/AuthContext';
import type { OrdemServico, CheckIn, Cliente, Carro, Usuario } from '@/types/mecanicaflow';
import { 
  Printer, ArrowLeft, CheckCircle2, ShieldCheck, Pen, Trash2, 
  Check, Sparkles, MessageSquare, Plus, Share2, Smartphone, X 
} from 'lucide-react';
import { useOficinaConfig } from '@/pages/ConfiguracoesPage';
import { SignaturePadModal } from '@/components/common/SignaturePadModal';
import { toast } from 'sonner';

interface Props {
  os: OrdemServico;
  checkIn?: CheckIn;
  cliente?: Cliente;
  carro?: Carro;
  mecanico?: Usuario;
  onClose: () => void;
}

export function DeliveryReport({ os, checkIn, cliente, carro, mecanico, onClose }: Props) {
  const { data, setData } = useApp();
  const { user } = useAuth();
  const { config } = useOficinaConfig();

  // Modal de Observações de Saída
  const [obsModalOpen, setObsModalOpen] = useState(false);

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

  const handlePrint = () => window.print();

  // Determinar o nome do responsável pela entrega
  const currentOS = data.ordensServico.find(o => o.id === os.id) || os;
  const responsavelEntrega = currentOS.responsavelEntregaNome || user?.nome || mecanico?.nome || currentOS.responsavelComercialNome || config.nome || 'Responsável';

  // Apenas assinaturas de ENTREGA/FINALIZAÇÃO (não misturar com a proposta)
  const clienteAssinaturaUrl = currentOS.assinaturaEntregaClienteUrl;
  const clienteAssinaturaData = currentOS.assinaturaEntregaClienteData;

  const responsavelAssinaturaUrl = currentOS.assinaturaEntregaResponsavelUrl;
  const responsavelAssinaturaData = currentOS.assinaturaEntregaResponsavelData;

  // Estado local para o modal de observações
  const [tempObs, setTempObs] = useState<string>(currentOS.observacoesSaida || currentOS.observacoes || '');

  // Atualizar observações de saída
  const handleSaveObservacoes = () => {
    setData(prev => ({
      ...prev,
      ordensServico: prev.ordensServico.map(o => {
        if (o.id === os.id) {
          return {
            ...o,
            observacoesSaida: tempObs,
          };
        }
        return o;
      })
    }));
    setObsModalOpen(false);
    toast.success('Observações de saída salvas com sucesso!');
  };

  const handleAppendSuggestion = (tagText: string) => {
    setTempObs(prev => {
      if (!prev || !prev.trim()) return tagText;
      return `${prev} • ${tagText}`;
    });
  };

  // Compartilhar / Gerar Link de Assinatura Online
  const getPublicLink = () => {
    return `${window.location.origin}/assinar/entrega/${os.id}`;
  };

  const handleCopyLink = () => {
    navigator.clipboard.writeText(getPublicLink());
    toast.success('Link para assinatura no celular copiado!');
  };

  const handleShareWhatsApp = () => {
    const numOS = String(currentOS.numero || currentOS.id.slice(0, 4)).padStart(4, '0');
    const link = getPublicLink();

    let msg = `*Termo de Entrega e Retirada de Veículo - OS #${numOS}*\n`;
    msg += `Oficina: *${config.nome || 'Oficina'}*\n`;
    msg += `Cliente: ${cliente?.nome || ''}\n`;
    msg += `Veículo: ${carro?.marca || ''} ${carro?.modelo || ''} (${carro?.placa || ''})\n\n`;
    msg += `Olá ${cliente?.nome ? cliente.nome.split(' ')[0] : 'Cliente'}! Segue o link para conferir os itens concluídos e realizar a assinatura digital de retirada diretamente pelo seu celular:\n`;
    msg += `${link}`;

    if (cliente?.telefone) {
      const phone = cliente.telefone.replace(/\D/g, '');
      window.open(`https://wa.me/55${phone}?text=${encodeURIComponent(msg)}`, '_blank');
    } else {
      window.open(`https://wa.me/?text=${encodeURIComponent(msg)}`, '_blank');
    }
  };

  // Salvar Assinatura Capturada
  const handleSaveSignature = (signatureBase64: string) => {
    const nowIso = new Date().toISOString();
    const isCliente = signatureModal.type === 'cliente';

    setData(prev => ({
      ...prev,
      ordensServico: prev.ordensServico.map(o => {
        if (o.id === os.id) {
          return {
            ...o,
            ...(isCliente ? {
              assinaturaEntregaClienteUrl: signatureBase64,
              assinaturaEntregaClienteData: nowIso,
            } : {
              assinaturaEntregaResponsavelUrl: signatureBase64,
              assinaturaEntregaResponsavelData: nowIso,
              responsavelEntregaNome: responsavelEntrega,
            })
          };
        }
        return o;
      })
    }));

    setSignatureModal(prev => ({ ...prev, open: false }));
    toast.success(`Assinatura de ${signatureModal.name} registrada com sucesso!`);
  };

  // Limpar assinatura
  const handleClearSignature = (type: 'cliente' | 'responsavel') => {
    setData(prev => ({
      ...prev,
      ordensServico: prev.ordensServico.map(o => {
        if (o.id === os.id) {
          if (type === 'cliente') {
            return {
              ...o,
              assinaturaEntregaClienteUrl: undefined,
              assinaturaEntregaClienteData: undefined,
              assinaturaClienteUrl: undefined,
              assinaturaClienteDataUrl: undefined,
              assinaturaClienteData: undefined,
            };
          } else {
            return {
              ...o,
              assinaturaEntregaResponsavelUrl: undefined,
              assinaturaEntregaResponsavelData: undefined,
              assinaturaResponsavelUrl: undefined,
              assinaturaResponsavelDataUrl: undefined,
              assinaturaResponsavelData: undefined,
            };
          }
        }
        return o;
      })
    }));
    toast.info(`Assinatura removida.`);
  };

  const formatDateTime = (isoString?: string) => {
    if (!isoString) return '';
    try {
      return new Intl.DateTimeFormat('pt-BR', {
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit'
      }).format(new Date(isoString));
    } catch {
      return '';
    }
  };

  const total = (currentOS.itens || []).reduce((s, i) => s + (i.quantidade || 1) * (i.valorUnitario || 0), 0);
  const observacoesTexto = currentOS.observacoesSaida || currentOS.observacoes || 'Veículo conferido e entregue em perfeitas condições de uso, sem ressalvas.';

  return (
    <div className="max-w-4xl mx-auto w-full space-y-4 print:space-y-0 print:p-0 print:m-0 print:max-w-none">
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
          #termo-entrega-documento-oficial {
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
            content: "Termo de Retirada & Entrega OS nº " attr(data-os) "  |  Página " counter(page);
          }
        }
      ` }} />

      {/* Modal de Assinatura Interativa na Tela */}
      <SignaturePadModal
        isOpen={signatureModal.open}
        onClose={() => setSignatureModal(prev => ({ ...prev, open: false }))}
        onSave={handleSaveSignature}
        title={signatureModal.title}
        signeeName={signatureModal.name}
        signeeRole={signatureModal.role}
      />

      {/* Modal de Edição de Observações da Saída */}
      {obsModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-in fade-in">
          <div className="bg-card w-full max-w-lg rounded-3xl border border-border p-6 shadow-2xl space-y-5 animate-in zoom-in-95">
            <div className="flex items-center justify-between border-b border-border pb-3">
              <div className="flex items-center gap-2">
                <div className="p-2 bg-primary/10 text-primary rounded-xl">
                  <MessageSquare className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-sm font-black text-foreground uppercase tracking-tight">
                    Observações de Saída
                  </h3>
                  <p className="text-[11px] text-muted-foreground">
                    Adicione recomendações, detalhes de garantia e notas de entrega
                  </p>
                </div>
              </div>
              <button 
                onClick={() => setObsModalOpen(false)}
                className="p-1.5 rounded-lg hover:bg-secondary text-muted-foreground"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Sugestões Rápidas */}
            <div className="space-y-1.5">
              <p className="text-[10px] font-black uppercase tracking-wider text-muted-foreground">
                Atalhos Rápidos (clique para adicionar):
              </p>
              <div className="flex flex-wrap gap-1.5">
                {[
                  'Veículo testado e higienizado',
                  'Garantia de 90 dias em serviços e peças',
                  'Retorno recomendado em 5.000 km ou 6 meses',
                  'Pertences conferidos e devolvidos',
                  'Sem pendências mecânicas'
                ].map((sug, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => handleAppendSuggestion(sug)}
                    className="px-2.5 py-1 text-[11px] font-medium bg-secondary/70 hover:bg-primary/10 hover:text-primary text-foreground rounded-lg border border-border transition-colors flex items-center gap-1"
                  >
                    <Sparkles className="w-2.5 h-2.5 text-primary" />
                    <span>+ {sug}</span>
                  </button>
                ))}
              </div>
            </div>

            {/* Textarea */}
            <div className="space-y-1">
              <label className="text-xs font-bold text-foreground">Texto das Observações:</label>
              <textarea
                value={tempObs}
                onChange={(e) => setTempObs(e.target.value)}
                placeholder="Escreva aqui as observações para o cliente..."
                rows={4}
                className="w-full text-xs p-3 bg-background border border-border focus:border-primary focus:ring-1 focus:ring-primary rounded-xl text-foreground placeholder:text-muted-foreground/60 transition-all resize-y"
              />
            </div>

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-border">
              <button
                type="button"
                onClick={() => setObsModalOpen(false)}
                className="px-4 py-2 rounded-xl text-xs font-bold border border-border hover:bg-secondary text-foreground"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={handleSaveObservacoes}
                className="px-5 py-2 rounded-xl text-xs font-bold bg-primary text-primary-foreground hover:bg-primary/90 shadow-md shadow-primary/20"
              >
                Salvar Observações
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Barra de Ações Superior (Oculta na Impressão) */}
      <div className="flex flex-wrap items-center justify-between gap-3 p-4 bg-card border border-border rounded-2xl shadow-sm print:hidden" data-print-hide="true">
        <button onClick={onClose} className="text-sm font-bold text-primary hover:underline flex items-center gap-1.5 px-3 py-2 rounded-xl border border-border cursor-pointer">
          <ArrowLeft className="w-4 h-4" /> Voltar
        </button>

        <div className="flex flex-wrap items-center gap-2">
          {/* Botão Observações */}
          <button
            onClick={() => {
              setTempObs(currentOS.observacoesSaida || currentOS.observacoes || '');
              setObsModalOpen(true);
            }}
            className="touch-button flex items-center gap-1.5 px-3.5 py-2 rounded-xl font-bold text-xs bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20 hover:bg-amber-500/20 transition-all cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Observações</span>
          </button>

          {/* Copiar / Enviar Link WhatsApp de Assinatura Online */}
          <button
            onClick={handleShareWhatsApp}
            className="touch-button flex items-center gap-1.5 px-3.5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl font-bold text-xs shadow-md shadow-emerald-600/20 transition-all cursor-pointer"
            title="Enviar link para o cliente assinar no celular via WhatsApp"
          >
            <Smartphone className="w-3.5 h-3.5" />
            <span>Link WhatsApp</span>
          </button>

          <button
            onClick={handleCopyLink}
            className="touch-button flex items-center gap-1.5 px-3 py-2 border border-border text-foreground hover:bg-secondary rounded-xl font-bold text-xs transition-all cursor-pointer"
            title="Copiar Link"
          >
            <Share2 className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Copiar Link</span>
          </button>

          <button onClick={handlePrint} className="touch-button flex items-center gap-2 px-4 py-2 bg-primary text-primary-foreground rounded-xl font-black uppercase tracking-wider text-xs shadow-md shadow-primary/20 hover:bg-primary/90 transition-all cursor-pointer">
            <Printer className="w-4 h-4" /> Imprimir Termo
          </button>
        </div>
      </div>

      {/* Documento Formal Limpo */}
      <div 
        id="termo-entrega-documento-oficial"
        className="printable-document bg-white text-slate-900 border border-slate-200 rounded-3xl p-8 sm:p-10 shadow-2xl max-w-4xl w-full mx-auto print:shadow-none print:border-0 print:p-0 print:m-0 print:max-w-none print:text-black font-sans leading-tight relative"
      >
        
        {/* Rodapé impresso dinâmico */}
        <div className="hidden print-page-footer" data-os={String(currentOS.numero || currentOS.id.slice(0, 4)).padStart(4, '0')}></div>

        {/* 1. CABEÇALHO COMPLETO TIMBRADO ("PAPEL TIMBRADO" PREMIUM) */}
        <div className="print-section pb-4 border-b-4 border-slate-950 bg-white relative">
          
          <div className="flex flex-col md:flex-row items-stretch justify-between gap-6">
            
            {/* Bloco Esquerdo: Identidade da Oficina */}
            <div className="flex flex-col sm:flex-row items-stretch gap-5 flex-1 text-left">
              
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

            {/* Bloco Direito: Identificação do Documento (Finalização) */}
            <div className="flex flex-col justify-between items-start md:items-end text-left md:text-right shrink-0 border-l-2 md:border-l-0 md:border-r-0 border-slate-950 pl-4 md:pl-0 pt-2 md:pt-0">
              <div className="bg-slate-950 text-white px-3 py-1.5 rounded-lg mb-2">
                <span className="text-[10px] font-black uppercase tracking-wider">TERMO DE RETIRADA & ENTREGA</span>
              </div>
              <div className="space-y-1 text-left md:text-right">
                <h2 className="text-2xl font-black text-slate-950 tracking-tight leading-none">
                  OS Nº {String(currentOS.numero || currentOS.id.slice(0, 4)).padStart(4, '0')}
                </h2>
                <p className="text-[11px] text-slate-500 font-bold mt-1">
                  Data de Emissão: {new Date().toLocaleDateString('pt-BR')}
                </p>
                <div className="pt-1.5">
                  <p className="text-[10px] text-slate-500 uppercase tracking-widest font-black leading-none">Valor total</p>
                  <p className="text-xl font-black font-mono text-emerald-700 leading-none mt-0.5">
                    R$ {total.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                  </p>
                </div>
              </div>
            </div>

          </div>
          
          {/* Linha Fina Secundária para estilo "Timbrado" clássico */}
          <div className="border-b border-slate-300 mt-2"></div>
        </div>

        <div className="pt-4 space-y-4">
          {/* Dados Cliente/Veículo */}
          <div className="print-section grid grid-cols-2 gap-4 pb-3 border-b border-slate-200">
            <div className="space-y-0.5">
              <p className="text-[10px] font-black text-slate-500 uppercase tracking-widest">Proprietário / Cliente</p>
              <p className="text-sm font-bold text-slate-900">{cliente?.nome || '—'}</p>
              <p className="text-xs text-slate-700">{cliente?.telefone}</p>
              {cliente?.cpfCnpj && <p className="text-[11px] font-mono text-slate-600">CPF/CNPJ: {cliente.cpfCnpj}</p>}
            </div>
            <div className="space-y-0.5">
              <p className="text-[10px] font-black text-slate-500 uppercase tracking-widest">Veículo Entregue</p>
              <p className="text-sm font-bold text-slate-900">{carro?.marca} {carro?.modelo} {carro?.ano ? `(${carro.ano})` : ''} — {carro?.cor}</p>
              <p className="text-xs font-mono font-bold text-slate-900">Placa: {carro?.placa}</p>
            </div>
          </div>

          {/* Declaração de Recebimento */}
          <div className="print-section p-3.5 bg-slate-50 border border-slate-200 rounded-xl space-y-1">
            <h3 className="text-xs font-black text-slate-900 uppercase tracking-wider flex items-center gap-1.5">
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" /> Termo de Responsabilidade e Conferência
            </h3>
            <p className="text-xs text-slate-700 leading-relaxed">
              Declaro para os devidos fins que recebi o veículo acima descrito em perfeitas condições de uso, 
              tendo conferido a execução dos serviços solicitados e aprovados conforme orçamento. 
              Confirmo também o recebimento de todos os pertences listados no momento do check-in, 
              bem como a integridade física do veículo (lataria, vidros e acessórios).
            </p>
          </div>

          {/* Itens Conferidos */}
          <div className="print-section grid grid-cols-1 sm:grid-cols-2 gap-4 pb-3 border-b border-slate-200">
            <div className="space-y-1.5">
              <h4 className="text-[10px] font-black text-slate-500 uppercase tracking-widest">Serviços Executados</h4>
              <div className="space-y-1">
                {(currentOS.itens || []).length > 0 ? (
                  (currentOS.itens || []).map((item, i) => (
                    <div key={i} className="flex items-center gap-1.5 text-xs text-slate-800">
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                      <span className="font-medium">{item.descricao}</span>
                    </div>
                  ))
                ) : (
                  <p className="text-xs text-slate-500 italic">Nenhum serviço discriminado.</p>
                )}
              </div>
            </div>
            <div className="space-y-1.5">
              <h4 className="text-[10px] font-black text-slate-500 uppercase tracking-widest">Pertences Devolvidos</h4>
              {checkIn?.pertencesNoVeiculo ? (
                <p className="text-xs text-slate-800 italic bg-slate-50 p-2.5 rounded-lg border border-slate-200">"{checkIn.pertencesNoVeiculo}"</p>
              ) : (
                <p className="text-xs text-slate-500 italic">Nenhum pertence registrado no check-in.</p>
              )}
            </div>
          </div>

          {/* Observações de Saída (Exclusivamente Texto Limpo no Documento) */}
          <div className="print-section space-y-1 pb-3 border-b border-slate-200">
            <h4 className="text-[10px] font-black text-slate-500 uppercase tracking-widest flex items-center gap-1.5">
              <MessageSquare className="w-3.5 h-3.5 text-slate-700" /> Observações de Saída e Recomendações
            </h4>
            <div className="p-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-800 leading-relaxed">
              {observacoesTexto}
            </div>
          </div>

          {/* ÁREA DE ASSINATURAS (CLIENTE E RESPONSÁVEL) */}
          <div className="print-section pt-4 grid grid-cols-1 sm:grid-cols-2 gap-6 sm:gap-10">
            
            {/* Assinatura do Cliente */}
            <div className="flex flex-col items-center text-center space-y-1.5">
              <div className="w-full max-w-sm h-16 border-b border-slate-900 flex items-end justify-center relative pb-1">
                {clienteAssinaturaUrl ? (
                  <div className="relative group w-full flex justify-center">
                    <img 
                      src={clienteAssinaturaUrl} 
                      alt="Assinatura do Cliente" 
                      className="max-h-14 max-w-full object-contain"
                    />
                    <button
                      type="button"
                      onClick={() => handleClearSignature('cliente')}
                      className="absolute -top-3 -right-3 p-1.5 bg-rose-500 hover:bg-rose-600 text-white rounded-full opacity-0 group-hover:opacity-100 transition-opacity print:hidden shadow-sm cursor-pointer"
                      title="Remover assinatura"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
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
                      role: 'Cliente / Proprietário'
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
                  {cliente?.nome || 'Assinatura do Cliente'}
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

            {/* Assinatura do Responsável */}
            <div className="flex flex-col items-center text-center space-y-1.5">
              <div className="w-full max-w-sm h-16 border-b border-slate-900 flex items-end justify-center relative pb-1">
                {responsavelAssinaturaUrl ? (
                  <div className="relative group w-full flex justify-center">
                    <img 
                      src={responsavelAssinaturaUrl} 
                      alt="Assinatura do Responsável" 
                      className="max-h-14 max-w-full object-contain"
                    />
                    <button
                      type="button"
                      onClick={() => handleClearSignature('responsavel')}
                      className="absolute -top-3 -right-3 p-1.5 bg-rose-500 hover:bg-rose-600 text-white rounded-full opacity-0 group-hover:opacity-100 transition-opacity print:hidden shadow-sm cursor-pointer"
                      title="Remover assinatura"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    data-print-hide="true"
                    onClick={() => setSignatureModal({
                      open: true,
                      type: 'responsavel',
                      title: 'Assinatura do Responsável',
                      name: responsavelEntrega,
                      role: 'Responsável Técnico / Entrega'
                    })}
                    className="text-[11px] text-purple-600 hover:text-purple-800 font-bold flex items-center gap-1.5 mb-1 hover:underline print:hidden cursor-pointer"
                  >
                    <Pen className="w-3.5 h-3.5" /> Clique para assinar pelo celular/tablet
                  </button>
                )}
              </div>

              <div className="space-y-0.5 pt-0.5">
                <p className="text-xs font-black text-slate-900 uppercase tracking-wide">
                  Responsável pela Entrega
                </p>
                <p className="text-xs font-bold text-slate-800 uppercase">
                  {responsavelEntrega}
                </p>
                <p className="text-[10px] text-slate-600">
                  {config.nome || 'Oficina Mecânica'}
                </p>
                {responsavelAssinaturaData && (
                  <p className="text-[9px] text-emerald-600 font-bold">
                    Assinado digitalmente em {formatDateTime(responsavelAssinaturaData)}
                  </p>
                )}
              </div>
            </div>

          </div>

          <div className="print-section text-center pt-4 border-t border-slate-200">
            <p className="text-[10px] text-slate-500">
              {config.horarioFuncionamento} • {config.telefone} • {config.email}
            </p>
            <p className="text-[9px] text-slate-500 mt-0.5 font-bold">Documento gerado via CARCONTROL em {new Date().toLocaleString('pt-BR')}</p>
          </div>
        </div>
      </div>
    </div>
  );
}
