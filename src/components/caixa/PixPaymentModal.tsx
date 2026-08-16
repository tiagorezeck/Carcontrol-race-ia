import { QRCodeSVG } from 'qrcode.react';

interface PixPaymentModalProps {
  totalFinal: number;
  pixPayload: string;
  onClose: () => void;
}

export function PixPaymentModal({ totalFinal, pixPayload, onClose }: PixPaymentModalProps) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-background/80 backdrop-blur-sm p-4">
      <div className="bg-card border border-border rounded-2xl w-full max-w-[280px] shadow-2xl p-6 text-center animate-in zoom-in-95 duration-300">
        <h2 className="text-sm font-black text-foreground mb-1">Pagamento PIX</h2>
        <p className="text-[9px] text-muted-foreground mb-4">Escaneie para pagar R$ {totalFinal.toFixed(2)}</p>
        <div className="bg-white p-3 rounded-xl inline-block mb-4 border-2 border-primary/5">
          <QRCodeSVG value={pixPayload} size={140} />
        </div>
        <button 
          onClick={onClose} 
          className="w-full py-2.5 bg-primary text-primary-foreground rounded-lg font-black text-[10px] uppercase tracking-widest hover:opacity-90 transition-all"
        >
          CONCLUÍDO
        </button>
      </div>
    </div>
  );
}
