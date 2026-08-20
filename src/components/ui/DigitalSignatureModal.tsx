import React, { useRef, useState, useEffect } from 'react';
import { X, Eraser, CheckCircle2, FileText, ShieldCheck, PenTool, User, Calendar, Car, Download, Lock } from 'lucide-react';
import { useApp } from '@/contexts/AppContext';
import { OrdemServico } from '@/types/mecanicaflow';
import { toast } from 'sonner';

interface DigitalSignatureModalProps {
  osId?: string;
  initialType?: 'proposta' | 'termo';
  isOpen: boolean;
  onClose: () => void;
}

export function DigitalSignatureModal({ osId, initialType = 'proposta', isOpen, onClose }: DigitalSignatureModalProps) {
  const { data, updateOrdemServico } = useApp();
  const [docType, setDocType] = useState<'proposta' | 'termo'>(initialType);
  const [selectedOsId, setSelectedOsId] = useState<string>(osId || '');

  // Select first OS if none specified
  useEffect(() => {
    if (!selectedOsId && data.ordensServico?.length > 0) {
      setSelectedOsId(data.ordensServico[0].id);
    } else if (osId) {
      setSelectedOsId(osId);
    }
  }, [osId, selectedOsId, data.ordensServico]);

  const os = data.ordensServico?.find(o => o.id === selectedOsId) || data.ordensServico?.[0];
  const cliente = data.clientes?.find(c => c.id === os?.clienteId);
  const carro = data.carros?.find(c => c.id === os?.carroId);

  // Signature Canvas state
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [isDrawing, setIsDrawing] = useState(false);
  const [hasSigned, setHasSigned] = useState(false);
  const [signatoryName, setSignatoryName] = useState('');
  const [signatoryDoc, setSignatoryDoc] = useState('');
  const [strokeHistory, setStrokeHistory] = useState<ImageData[]>([]);

  // Sync signatory name when cliente changes
  useEffect(() => {
    if (cliente?.nome) {
      setSignatoryName(cliente.nome);
    }
    if (cliente?.cpfCnpj) {
      setSignatoryDoc(cliente.cpfCnpj);
    }
  }, [cliente]);

  // Existing signature load if available
  useEffect(() => {
    if (os?.assinaturaClienteDataUrl && canvasRef.current) {
      const canvas = canvasRef.current;
      const ctx = canvas.getContext('2d');
      if (ctx) {
        const img = new Image();
        img.onload = () => {
          ctx.clearRect(0, 0, canvas.width, canvas.height);
          ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
          setHasSigned(true);
        };
        img.src = os.assinaturaClienteDataUrl;
      }
    }
  }, [os, isOpen]);

  // Setup canvas resolution and scale for high DPI / mobile touch screens
  useEffect(() => {
    if (!isOpen || !canvasRef.current) return;
    const canvas = canvasRef.current;
    const rect = canvas.getBoundingClientRect();
    canvas.width = rect.width * 2;
    canvas.height = rect.height * 2;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.scale(2, 2);
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.strokeStyle = '#0f172a'; // Deep slate ink
      ctx.lineWidth = 3;
    }
  }, [isOpen, docType]);

  // Touch & Stylus Canvas Event Handlers
  const getCanvasCoords = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return { x: 0, y: 0 };
    const rect = canvas.getBoundingClientRect();
    return {
      x: e.clientX - rect.left,
      y: e.clientY - rect.top
    };
  };

  const startDrawing = (e: React.PointerEvent<HTMLCanvasElement>) => {
    e.preventDefault();
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // Save current state to stroke history for undo
    setStrokeHistory(prev => [...prev, ctx.getImageData(0, 0, canvas.width, canvas.height)]);

    const coords = getCanvasCoords(e);
    ctx.beginPath();
    ctx.moveTo(coords.x, coords.y);
    setIsDrawing(true);
    setHasSigned(true);
  };

  const draw = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!isDrawing) return;
    e.preventDefault();
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const coords = getCanvasCoords(e);
    ctx.lineTo(coords.x, coords.y);
    ctx.stroke();
  };

  const stopDrawing = (e?: React.PointerEvent<HTMLCanvasElement>) => {
    if (isDrawing) {
      setIsDrawing(false);
    }
  };

  const handleClear = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
    }
    setHasSigned(false);
    setStrokeHistory([]);
  };

  const handleUndo = () => {
    if (strokeHistory.length === 0) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const lastState = strokeHistory[strokeHistory.length - 1];
    ctx.putImageData(lastState, 0, 0);
    setStrokeHistory(prev => prev.slice(0, -1));
    if (strokeHistory.length === 1) {
      setHasSigned(false);
    }
  };

  const handleSaveSignature = () => {
    if (!os) {
      toast.error("Nenhuma Ordem de Serviço selecionada.");
      return;
    }

    if (!hasSigned) {
      toast.error("Por favor, assine no quadro digital antes de confirmar.");
      return;
    }

    const canvas = canvasRef.current;
    if (!canvas) return;
    const dataUrl = canvas.toDataURL('image/png');

    const timestamp = new Date().toISOString();
    const formattedDate = new Date().toLocaleString('pt-BR');

    const updatePayload: Record<string, string | boolean> = {
      observacoes: `${os.observacoes || ''} | Documento (${docType.toUpperCase()}) Assinado Digitalmente por ${signatoryName || 'Cliente'} em ${formattedDate}`.trim()
    };

    if (docType === 'termo') {
      updatePayload.assinaturaEntregaClienteUrl = dataUrl;
      updatePayload.assinaturaEntregaClienteData = timestamp;
      updatePayload.termoAssinado = true;
    } else {
      updatePayload.assinaturaClienteUrl = dataUrl;
      updatePayload.assinaturaClienteDataUrl = dataUrl;
      updatePayload.assinaturaClienteNome = signatoryName || cliente?.nome || 'Cliente';
      updatePayload.assinaturaClienteDoc = signatoryDoc || cliente?.cpfCnpj || '';
      updatePayload.assinaturaClienteData = timestamp;
      updatePayload.assinaturaDataHora = timestamp;
      updatePayload.aprovadoPeloCliente = true;
    }

    updateOrdemServico(os.id, updatePayload);

    toast.success(`Digitalmente assinado por ${signatoryName || 'Cliente'} com sucesso!`, {
      description: `Comprovação gravada no histórico da ${os.numeroOS || 'OS'}.`
    });

    onClose();
  };

  if (!isOpen) return null;

  const totalValor = os?.valorTotal || 0;
  const totalItens = os?.itens || [];

  return (
    <div className="fixed inset-0 z-[120] bg-slate-950/80 backdrop-blur-md p-2 sm:p-4 overflow-y-auto flex items-center justify-center animate-in fade-in duration-200">
      <div className="bg-card border-2 border-primary/30 rounded-3xl w-full max-w-2xl shadow-2xl overflow-hidden flex flex-col max-h-[92vh]">
        {/* Header */}
        <div className="p-4 bg-card border-b border-border flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="p-2 bg-primary/10 text-primary rounded-xl">
              <PenTool className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-sm font-black uppercase tracking-wider text-foreground flex items-center gap-2">
                Assinatura Digital de Documento
                <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded-full bg-primary/20 text-primary border border-primary/30">
                  {os?.numeroOS || 'OS-1042'}
                </span>
              </h3>
              <p className="text-[11px] text-muted-foreground">
                Assine com o dedo, caneta stylus/digital no celular ou tablet
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 hover:bg-secondary rounded-xl text-muted-foreground hover:text-foreground"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Seleção do Tipo de Documento e OS */}
        <div className="p-3 bg-secondary/40 border-b border-border space-y-2 shrink-0">
          <div className="grid grid-cols-2 gap-2">
            <button
              onClick={() => setDocType('proposta')}
              className={`py-2 px-3 rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-2 border ${
                docType === 'proposta'
                  ? 'bg-primary text-white border-primary shadow-md shadow-primary/20'
                  : 'bg-card text-muted-foreground border-border hover:text-foreground'
              }`}
            >
              <FileText className="w-4 h-4" />
              <span>Proposta / Orçamento</span>
            </button>

            <button
              onClick={() => setDocType('termo')}
              className={`py-2 px-3 rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-2 border ${
                docType === 'termo'
                  ? 'bg-primary text-white border-primary shadow-md shadow-primary/20'
                  : 'bg-card text-muted-foreground border-border hover:text-foreground'
              }`}
            >
              <ShieldCheck className="w-4 h-4" />
              <span>Termo de Responsabilidade</span>
            </button>
          </div>

          {/* Seleção de OS */}
          <div className="flex items-center gap-2 text-xs">
            <label className="text-[10px] font-bold uppercase text-muted-foreground shrink-0">OS Ativa:</label>
            <select
              value={selectedOsId}
              onChange={e => setSelectedOsId(e.target.value)}
              className="flex-1 p-1.5 bg-card border border-border rounded-xl text-xs font-bold text-foreground focus:outline-none"
            >
              {(data.ordensServico || []).map(o => {
                const car = data.carros?.find(c => c.id === o.carroId);
                return (
                  <option key={o.id} value={o.id}>
                    {o.numeroOS} — {car?.placa || 'PLACA'} ({car?.modelo || 'Veículo'})
                  </option>
                );
              })}
            </select>
          </div>
        </div>

        {/* Corpo do Documento Resumido */}
        <div className="p-4 overflow-y-auto space-y-4 flex-1">
          {/* Dados do Cliente e Veículo */}
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 p-3 bg-secondary/50 rounded-2xl border border-border/60 text-xs">
            <div>
              <span className="text-[10px] font-bold text-muted-foreground uppercase block">Cliente</span>
              <strong className="text-foreground">{cliente?.nome || 'Cliente Balcão'}</strong>
            </div>
            <div>
              <span className="text-[10px] font-bold text-muted-foreground uppercase block">Veículo</span>
              <strong className="text-foreground">{carro ? `${carro.marca} ${carro.modelo}` : 'Veículo'}</strong>
            </div>
            <div>
              <span className="text-[10px] font-bold text-muted-foreground uppercase block">Placa / KM</span>
              <strong className="text-foreground font-mono">{carro?.placa || 'PLACA'} • {carro?.km || 0} km</strong>
            </div>
          </div>

          {/* CONTEÚDO TIPO 1: PROPOSTA & ORÇAMENTO */}
          {docType === 'proposta' && (
            <div className="space-y-3 p-3 bg-card border border-border rounded-2xl">
              <h4 className="text-xs font-black uppercase text-primary tracking-wider flex items-center justify-between">
                <span>Resumo da Proposta de Serviços</span>
                <span className="text-sm text-emerald-500 font-mono font-black">
                  Total: R$ {totalValor.toFixed(2)}
                </span>
              </h4>

              {totalItens.length === 0 ? (
                <p className="text-xs text-muted-foreground italic">Revisão e manutenção geral cadastrada na Ordem de Serviço.</p>
              ) : (
                <div className="space-y-1.5 max-h-36 overflow-y-auto pr-1">
                  {totalItens.map((item, idx) => (
                    <div key={idx} className="flex items-center justify-between text-xs p-1.5 bg-secondary/40 rounded-lg">
                      <span className="font-semibold text-foreground">{item.quantidade}x {item.descricao}</span>
                      <span className="font-mono text-muted-foreground font-bold">R$ {(item.quantidade * item.valorUnitario).toFixed(2)}</span>
                    </div>
                  ))}
                </div>
              )}

              <p className="text-[11px] text-muted-foreground bg-secondary/30 p-2 rounded-xl border border-border/50">
                <strong>Cláusula de Aprovação:</strong> Ao assinar abaixo, o cliente declara estar ciente e de acordo com o orçamento discriminado para a execução dos serviços e substituição das peças indicadas.
              </p>
            </div>
          )}

          {/* CONTEÚDO TIPO 2: TERMO DE RESPONSABILIDADE & CONFERÊNCIA */}
          {docType === 'termo' && (
            <div className="space-y-3 p-3 bg-card border border-border rounded-2xl text-xs space-y-2">
              <h4 className="text-xs font-black uppercase text-primary tracking-wider flex items-center gap-1.5">
                <ShieldCheck className="w-4 h-4" /> Termo de Recebimento & Conferência de Veículo
              </h4>

              <div className="space-y-2 text-muted-foreground text-[11px] leading-relaxed bg-secondary/30 p-3 rounded-xl border border-border/50">
                <p>
                  1. <strong>Declaração de Vistoria:</strong> O proprietário/condutor declara ter efetuado a entrega do veículo identificado acima para diagnósticos, manutenções ou reparos.
                </p>
                <p>
                  2. <strong>Objetos Pessoais:</strong> Certifico que retirei todos os pertences pessoais de valor (documentos, cartões, quantias em dinheiro e eletrônicos) do interior do veículo.
                </p>
                <p>
                  3. <strong>Autorização de Teste de Pista:</strong> Autorizo a realização de testes de rodagem em vias públicas e pista de validação técnica CarControl quando estritamente necessários para diagnósticos.
                </p>
              </div>
            </div>
          )}

          {/* Dados do Signatário */}
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="text-[10px] font-bold text-muted-foreground uppercase block mb-1">
                Nome do Signatário *
              </label>
              <input
                type="text"
                value={signatoryName}
                onChange={e => setSignatoryName(e.target.value)}
                placeholder="Nome completo do assinante"
                className="w-full p-2 bg-secondary border border-border rounded-xl text-xs font-bold text-foreground focus:outline-none"
              />
            </div>

            <div>
              <label className="text-[10px] font-bold text-muted-foreground uppercase block mb-1">
                CPF / RG ou Documento
              </label>
              <input
                type="text"
                value={signatoryDoc}
                onChange={e => setSignatoryDoc(e.target.value)}
                placeholder="000.000.000-00"
                className="w-full p-2 bg-secondary border border-border rounded-xl text-xs font-mono font-bold text-foreground focus:outline-none"
              />
            </div>
          </div>

          {/* QUADRO DE ASSINATURA CANVAS TOUCH & CANETA DIGITAL */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <label className="text-[10px] font-black uppercase tracking-wider text-primary flex items-center gap-1.5">
                <PenTool className="w-3.5 h-3.5" /> Assinatura na Tela (Dedo ou Caneta Digital) *
              </label>

              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={handleUndo}
                  disabled={strokeHistory.length === 0}
                  className="px-2 py-1 bg-secondary hover:bg-secondary/80 text-foreground rounded-lg text-[10px] font-bold border border-border disabled:opacity-40"
                >
                  Desfazer
                </button>
                <button
                  type="button"
                  onClick={handleClear}
                  className="px-2 py-1 bg-rose-500/10 hover:bg-rose-500/20 text-rose-500 rounded-lg text-[10px] font-bold border border-rose-500/20 flex items-center gap-1"
                >
                  <Eraser className="w-3 h-3" /> Limpar
                </button>
              </div>
            </div>

            <div className="relative border-2 border-dashed border-primary/40 rounded-2xl bg-white dark:bg-slate-950 overflow-hidden shadow-inner touch-none">
              <canvas
                ref={canvasRef}
                onPointerDown={startDrawing}
                onPointerMove={draw}
                onPointerUp={stopDrawing}
                onPointerLeave={stopDrawing}
                className="w-full h-36 cursor-crosshair touch-none"
              />

              {!hasSigned && (
                <div className="absolute inset-0 pointer-events-none flex items-center justify-center text-muted-foreground/40 text-xs font-medium gap-2">
                  <PenTool className="w-4 h-4 animate-bounce" />
                  <span>Desenhe a assinatura aqui...</span>
                </div>
              )}

              <div className="absolute bottom-2 left-2 right-2 border-t border-slate-300 dark:border-slate-800 pointer-events-none flex justify-between text-[9px] font-mono text-muted-foreground">
                <span>X____________________________________</span>
                <span>Assinatura Digital CarControl</span>
              </div>
            </div>
          </div>
        </div>

        {/* Rodapé com Ações */}
        <div className="p-4 bg-card border-t border-border flex items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
            <Lock className="w-3.5 h-3.5 text-emerald-500" />
            <span className="hidden sm:inline">Autenticação com marcação de data/hora</span>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2.5 bg-secondary text-foreground rounded-xl text-xs font-bold hover:bg-secondary/80"
            >
              Cancelar
            </button>

            <button
              type="button"
              onClick={handleSaveSignature}
              className="px-5 py-2.5 bg-primary text-white rounded-xl text-xs font-black uppercase tracking-wider shadow-lg hover:bg-primary/90 active:scale-95 transition-all flex items-center gap-2"
            >
              <CheckCircle2 className="w-4 h-4" />
              <span>Confirmar & Salvar OS</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
