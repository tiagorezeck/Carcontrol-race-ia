import { useState, useMemo } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useApp } from '@/contexts/AppContext';
import { useOficinaConfig } from '@/pages/ConfiguracoesPage';
import { ProposalDocument } from '@/components/checkin/ProposalDocument';
import { DeliveryReport } from '@/components/checkin/DeliveryReport';
import { 
  FileText, ShieldCheck, CheckCircle2, Share2, Printer, 
  Smartphone, ArrowLeft, Pen, Check, Wrench 
} from 'lucide-react';
import { SignaturePadModal } from '@/components/common/SignaturePadModal';
import { QuickSatisfactionSurveyModal } from '@/components/common/QuickSatisfactionSurveyModal';
import { CotacaoAvulsaProposalDocument } from '@/components/cotacao-avulsa/CotacaoAvulsaProposalDocument';
import type { AvaliacaoSatisfacao } from '@/types/mecanicaflow';
import { toast } from 'sonner';

interface PublicSignaturePageProps {
  forcedType?: 'proposta' | 'entrega';
}

export default function PublicSignaturePage({ forcedType }: PublicSignaturePageProps) {
  const params = useParams<{ type?: string; osId?: string }>();
  const navigate = useNavigate();
  const { data, setData } = useApp();
  const { config } = useOficinaConfig();

  const type = forcedType || params.type || 'proposta';
  const osId = params.osId;

  // Modal de Assinatura
  const [showSurveyModal, setShowSurveyModal] = useState(false);
  const [signatureModal, setSignatureModal] = useState<{
    open: boolean;
    target: 'cliente' | 'responsavel';
    title: string;
    name: string;
    role: string;
  }>({
    open: false,
    target: 'cliente',
    title: '',
    name: '',
    role: ''
  });

  // Localizar a Ordem de Serviço ou Cotação Avulsa
  const os = useMemo(() => {
    return (data.ordensServico || []).find(o => o.id === osId || String(o.numero) === osId);
  }, [data.ordensServico, osId]);

  const cotacaoAvulsa = useMemo(() => {
    return (data.cotacoesAvulsas || []).find(c => c.id === osId || c.codigo === osId);
  }, [data.cotacoesAvulsas, osId]);

  const cliente = useMemo(() => {
    if (!os) return undefined;
    return (data.clientes || []).find(c => c.id === os.clienteId);
  }, [data.clientes, os]);

  const carro = useMemo(() => {
    if (!os) return undefined;
    return (data.veiculos || []).find(v => v.id === os.carroId);
  }, [data.veiculos, os]);

  const checkIn = useMemo(() => {
    if (!os) return undefined;
    return (data.checkIns || []).find(ch => ch.id === os.checkInId || ch.carroId === os.carroId);
  }, [data.checkIns, os]);

  const mecanico = useMemo(() => {
    if (!os?.mecanicoId) return undefined;
    return (data.usuarios || []).find(u => u.id === os.mecanicoId);
  }, [data.usuarios, os]);

  // SE FOR UMA COTAÇÃO AVULSA (CA#)
  if (cotacaoAvulsa) {
    return (
      <div className="min-h-screen bg-slate-100 dark:bg-slate-950 p-3 sm:p-6 flex flex-col items-center">
        <div className="w-full max-w-4xl">
          <CotacaoAvulsaProposalDocument cotacao={cotacaoAvulsa} />
        </div>
      </div>
    );
  }

  if (!os) {
    return (
      <div className="min-h-screen bg-slate-100 dark:bg-slate-950 flex flex-col items-center justify-center p-4 text-center">
        <div className="bg-card p-8 rounded-3xl border border-border shadow-xl max-w-md w-full space-y-4">
          <div className="w-16 h-16 bg-rose-500/10 text-rose-500 rounded-full flex items-center justify-center mx-auto">
            <FileText className="w-8 h-8" />
          </div>
          <h1 className="text-lg font-black text-foreground">Documento Não Encontrado</h1>
          <p className="text-xs text-muted-foreground">
            A Ordem de Serviço solicitada não foi encontrada ou o link expirou.
          </p>
          <button
            onClick={() => navigate('/')}
            className="w-full py-2.5 bg-primary text-primary-foreground font-bold text-xs rounded-xl shadow-sm"
          >
            Voltar ao Início
          </button>
        </div>
      </div>
    );
  }

  const isProposta = type === 'proposta';
  const clienteAssinado = isProposta ? !!os.assinaturaClienteUrl : !!os.assinaturaEntregaClienteUrl;
  const responsavelAssinado = isProposta ? !!os.assinaturaResponsavelUrl : !!os.assinaturaEntregaResponsavelUrl;

  // Salvar assinatura
  const handleSaveSignature = (signatureBase64: string) => {
    const nowIso = new Date().toISOString();
    const isCliente = signatureModal.target === 'cliente';

    setData(prev => ({
      ...prev,
      ordensServico: prev.ordensServico.map(o => {
        if (o.id === os.id) {
          if (isProposta) {
            return {
              ...o,
              ...(isCliente ? {
                assinaturaClienteUrl: signatureBase64,
                assinaturaClienteData: nowIso,
                aprovadoPeloCliente: true,
                statusId: o.statusId === 'wf_orcamento' ? 'wf_aprovado' : o.statusId,
              } : {
                assinaturaResponsavelUrl: signatureBase64,
                assinaturaResponsavelData: nowIso,
                responsavelComercialNome: signatureModal.name || o.responsavelComercialNome || config.nome,
              })
            };
          } else {
            return {
              ...o,
              ...(isCliente ? {
                assinaturaEntregaClienteUrl: signatureBase64,
                assinaturaEntregaClienteData: nowIso,
              } : {
                assinaturaEntregaResponsavelUrl: signatureBase64,
                assinaturaEntregaResponsavelData: nowIso,
                responsavelEntregaNome: signatureModal.name || o.responsavelEntregaNome || config.nome,
              })
            };
          }
        }
        return o;
      })
    }));

    setSignatureModal(prev => ({ ...prev, open: false }));
    toast.success(`Assinatura de ${signatureModal.name} salva com sucesso no sistema!`);

    if (isCliente) {
      setTimeout(() => {
        setShowSurveyModal(true);
      }, 350);
    }
  };

  const handleSaveSurvey = (surveyData: AvaliacaoSatisfacao) => {
    setData(prev => ({
      ...prev,
      ordensServico: prev.ordensServico.map(o => {
        if (o.id === os.id) {
          return {
            ...o,
            avaliacaoSatisfacao: surveyData,
            nps: Math.round(surveyData.mediaGeral || 5)
          };
        }
        return o;
      })
    }));
    setShowSurveyModal(false);
    toast.success('Sua avaliação de satisfação foi registrada com sucesso na Ordem de Serviço! Obrigado!');
  };

  const handleShareWhatsApp = () => {
    const currentUrl = window.location.href;
    const docTitle = isProposta ? 'Orçamento / Proposta Comercial' : 'Termo de Entrega e Retirada';
    const numOS = String(os.numero || os.id.slice(0, 4)).padStart(4, '0');
    
    let msg = `*${docTitle} - OS #${numOS}*\n`;
    msg += `Oficina: *${config.nome || 'CARCONTROL'}*\n`;
    msg += `Cliente: ${cliente?.nome || ''}\n`;
    msg += `Veículo: ${carro?.marca || ''} ${carro?.modelo || ''} (${carro?.placa || ''})\n\n`;
    msg += `Acesse e assine digitalmente pelo link seguro abaixo:\n`;
    msg += `${currentUrl}`;

    if (cliente?.telefone) {
      const phone = cliente.telefone.replace(/\D/g, '');
      window.open(`https://wa.me/55${phone}?text=${encodeURIComponent(msg)}`, '_blank');
    } else {
      window.open(`https://wa.me/?text=${encodeURIComponent(msg)}`, '_blank');
    }
  };

  const handleCopyLink = () => {
    navigator.clipboard.writeText(window.location.href);
    toast.success('Link seguro de assinatura copiado para a área de transferência!');
  };

  return (
    <div className="min-h-screen bg-slate-100/80 dark:bg-slate-950 pb-24 text-foreground">
      {/* Modal de Assinatura */}
      <SignaturePadModal
        isOpen={signatureModal.open}
        onClose={() => setSignatureModal(prev => ({ ...prev, open: false }))}
        onSave={handleSaveSignature}
        title={signatureModal.title}
        signeeName={signatureModal.name}
        signeeRole={signatureModal.role}
      />

      {/* Barra de Topo do Cliente */}
      <header className="sticky top-0 z-40 bg-card/95 backdrop-blur border-b border-border shadow-sm print:hidden">
        <div className="max-w-5xl mx-auto px-4 py-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            {config.logoUrl ? (
              <img src={config.logoUrl} alt="Logo" className="h-9 object-contain" referrerPolicy="no-referrer" />
            ) : (
              <div className="p-2 bg-primary text-primary-foreground rounded-xl">
                <Wrench className="w-4 h-4" />
              </div>
            )}
            <div>
              <p className="text-xs font-black uppercase text-foreground leading-none">
                {config.nome || 'CARCONTROL AUTO SERVICE'}
              </p>
              <p className="text-[10px] text-muted-foreground mt-0.5">
                {isProposta ? 'Portal de Aprovação e Assinatura de Orçamento' : 'Termo Digital de Retirada e Entrega'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={handleCopyLink}
              className="px-3 py-1.5 rounded-xl border border-border text-xs font-bold hover:bg-secondary flex items-center gap-1.5 transition-colors"
              title="Copiar Link"
            >
              <Share2 className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Copiar Link</span>
            </button>

            <button
              onClick={handleShareWhatsApp}
              className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold flex items-center gap-1.5 shadow-sm transition-all"
            >
              <Smartphone className="w-3.5 h-3.5" />
              <span>WhatsApp</span>
            </button>

            <button
              onClick={() => window.print()}
              className="px-3 py-1.5 bg-primary text-primary-foreground rounded-xl text-xs font-bold flex items-center gap-1.5 shadow-sm transition-all"
            >
              <Printer className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Imprimir / PDF</span>
            </button>
          </div>
        </div>
      </header>

      {/* Banner de Status */}
      <div className="max-w-5xl mx-auto px-4 pt-4 print:hidden">
        <div className={`p-4 rounded-2xl border shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
          clienteAssinado 
            ? 'bg-emerald-500/10 border-emerald-500/20 text-emerald-950 dark:text-emerald-200' 
            : 'bg-blue-500/10 border-blue-500/20 text-blue-950 dark:text-blue-200'
        }`}>
          <div className="flex items-center gap-3">
            {clienteAssinado ? (
              <div className="p-2 bg-emerald-500 text-white rounded-xl">
                <CheckCircle2 className="w-5 h-5" />
              </div>
            ) : (
              <div className="p-2 bg-blue-500 text-white rounded-xl animate-pulse">
                <Pen className="w-5 h-5" />
              </div>
            )}
            <div>
              <p className="text-xs font-black uppercase">
                {clienteAssinado 
                  ? 'Documento Assinado e Confirmado pelo Cliente' 
                  : 'Aguardando Assinatura do Cliente pelo Celular ou Tablet'}
              </p>
              <p className="text-[11px] opacity-80">
                {clienteAssinado 
                  ? 'As assinaturas digitais já foram salvas em tempo real no sistema da oficina.'
                  : 'Clique no botão abaixo para desenhar a sua assinatura na tela.'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {clienteAssinado && (
              <button
                type="button"
                onClick={() => setShowSurveyModal(true)}
                className="px-3.5 py-2.5 bg-amber-500 text-white rounded-xl font-bold text-xs flex items-center gap-1.5 shadow-md hover:bg-amber-600 transition-all cursor-pointer"
                title="Avaliar Atendimento, Profissionais, Qualidade, Preço e Prazo"
              >
                <span>⭐ Avaliar Experiência</span>
              </button>
            )}

            <button
              onClick={() => setSignatureModal({
                open: true,
                target: 'cliente',
                title: isProposta ? 'Assinar Aprovação do Orçamento' : 'Assinar Termo de Entrega do Veículo',
                name: cliente?.nome || 'Cliente Consumidor',
                role: 'Cliente / Proprietário'
              })}
              className={`px-4 py-2.5 rounded-xl font-bold text-xs flex items-center gap-2 shadow-md transition-all ${
                clienteAssinado
                  ? 'bg-card text-foreground border border-border hover:bg-secondary'
                  : 'bg-primary text-primary-foreground hover:bg-primary/90'
              }`}
            >
              {clienteAssinado ? <Check className="w-4 h-4 text-emerald-500" /> : <Pen className="w-4 h-4" />}
              {clienteAssinado ? 'Reassinar como Cliente' : '✍️ Assinar como Cliente'}
            </button>
          </div>
        </div>
      </div>

      <QuickSatisfactionSurveyModal
        isOpen={showSurveyModal}
        onClose={() => setShowSurveyModal(false)}
        onSave={handleSaveSurvey}
        initialData={os.avaliacaoSatisfacao}
      />

      {/* Renderização do Documento Completo */}
      <main className="max-w-5xl mx-auto px-4 pt-6">
        {isProposta ? (
          <ProposalDocument
            os={os}
            proposta={data.propostas?.find(p => p.ordemServicoId === os.id)}
            cliente={cliente}
            carro={carro}
            mecanico={mecanico}
            onClose={() => navigate(-1)}
          />
        ) : (
          <DeliveryReport
            os={os}
            checkIn={checkIn}
            cliente={cliente}
            carro={carro}
            mecanico={mecanico}
            onClose={() => navigate(-1)}
          />
        )}
      </main>
    </div>
  );
}
