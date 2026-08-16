import { ContaBancaria } from '@/types/mecanicaflow';
import { CreditCard, Copy, CheckCircle2 } from 'lucide-react';
import { useState } from 'react';
import { toast } from 'sonner';

const COLOR_MAP = {
  black: 'from-zinc-800 to-black text-white',
  purple: 'from-purple-600 to-indigo-900 text-white',
  blue: 'from-blue-600 to-blue-900 text-white',
  green: 'from-emerald-600 to-teal-900 text-white',
  red: 'from-red-600 to-red-900 text-white',
  slate: 'from-slate-600 to-slate-900 text-white',
};

interface BankCardProps {
  conta: ContaBancaria;
  onEdit?: (conta: ContaBancaria) => void;
}

export function BankCard({ conta, onEdit }: BankCardProps) {
  const [copied, setCopied] = useState(false);

  const copyPix = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (!conta.chavePix) return;
    navigator.clipboard.writeText(conta.chavePix);
    setCopied(true);
    toast.success('Chave PIX copiada!');
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div 
      onClick={() => onEdit?.(conta)}
      className={`relative h-48 w-full rounded-2xl p-6 shadow-xl cursor-pointer transition-all hover:scale-[1.02] hover:shadow-2xl bg-gradient-to-br ${COLOR_MAP[conta.corCard || 'slate']} overflow-hidden group`}
    >
      {/* Efeito de brilho no cartão */}
      <div className="absolute -right-10 -top-10 w-40 h-40 bg-white/10 rounded-full blur-3xl group-hover:bg-white/20 transition-colors" />
      
      <div className="relative h-full flex flex-col justify-between">
        <div className="flex justify-between items-start">
          <div>
            <p className="text-[10px] font-bold uppercase tracking-widest opacity-70">Conta {conta.tipo}</p>
            <h3 className="text-lg font-black leading-tight">{conta.nome}</h3>
            <p className="text-xs opacity-80">{conta.banco}</p>
          </div>
          <CreditCard className="w-8 h-8 opacity-50" />
        </div>

        <div>
          <p className="text-[10px] font-bold uppercase tracking-widest opacity-70 mb-1">Saldo Disponível</p>
          <p className="text-2xl font-black tracking-tighter">
            {new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(conta.saldo)}
          </p>
        </div>

        {conta.chavePix && (
          <div 
            onClick={copyPix}
            className="mt-2 flex items-center justify-between bg-black/20 backdrop-blur-md rounded-lg px-3 py-2 border border-white/10 hover:bg-black/30 transition-colors"
          >
            <div className="overflow-hidden">
              <p className="text-[8px] font-bold uppercase opacity-60">Chave PIX</p>
              <p className="text-[10px] font-mono truncate">{conta.chavePix}</p>
            </div>
            {copied ? <CheckCircle2 className="w-3 h-3 text-green-400" /> : <Copy className="w-3 h-3 opacity-50" />}
          </div>
        )}
      </div>
    </div>
  );
}