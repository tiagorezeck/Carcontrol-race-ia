import { useApp } from '@/contexts/AppContext';
import type { OrdemServico, Proposta, CheckIn, Cliente, Carro, Usuario } from '@/types/mecanicaflow';
import { Printer, ArrowLeft, MessageSquare } from 'lucide-react';
import { useOficinaConfig } from '@/pages/ConfiguracoesPage';
import { toast } from 'sonner';

interface Props {
  os: OrdemServico;
  proposta: Proposta;
  checkIn?: CheckIn;
  cliente?: Cliente;
  carro?: Carro;
  mecanico?: Usuario;
  onClose: () => void;
}

const QUALIDADE_LABELS: Record<string, string> = {
  original: 'Original', primeira_linha: '1ª Linha', paralela: 'Paralela', usada: 'Usada',
};

export function ProposalDocument({ os, proposta, checkIn, cliente, carro, mecanico, onClose }: Props) {
  const { config } = useOficinaConfig();

  const totalPecas = proposta.itensPecas.reduce((s, i) => s + (i.valorFinal * i.quantidade), 0);
  const totalServicos = proposta.itensServicos.reduce((s, i) => s + (i.valorFinal * i.quantidade), 0);
  const total = totalPecas + totalServicos;

  const handlePrint = () => window.print();

  const enviarWhatsApp = () => {
    if (!cliente?.telefone) {
      toast.error('Cliente sem telefone cadastrado');
      return;
    }
    
    let msg = `*Proposta Comercial - OS #${String(os.numero).padStart(4, '0')}*\n`;
    msg += `🚗 Veículo: ${carro?.marca} ${carro?.modelo} - ${carro?.placa}\n\n`;
    msg += `*Resumo do Orçamento:* \n`;
    if (proposta.itensPecas.length > 0) msg += `- Peças: R$ ${totalPecas.toFixed(2)}\n`;
    if (proposta.itensServicos.length > 0) msg += `- Serviços: R$ ${totalServicos.toFixed(2)}\n`;
    msg += `\n*TOTAL: R$ ${total.toFixed(2)}*\n\n`;
    msg += `Pode nos confirmar a aprovação por aqui? Obrigado!`;
    
    const phone = cliente.telefone.replace(/\D/g, '');
    window.open(`https://wa.me/55${phone}?text=${encodeURIComponent(msg)}`, '_blank');
  };

  return (
    <div>
      <div className="flex items-center gap-3 mb-4 print:hidden">
        <button onClick={onClose} className="text-sm text-primary hover:underline flex items-center gap-1"><ArrowLeft className="w-4 h-4" /> Voltar</button>
        <div className="flex-1" />
        <button onClick={enviarWhatsApp} className="touch-button flex items-center gap-2 px-4 py-2.5 bg-status-success text-white rounded-xl font-bold text-sm"><MessageSquare className="w-4 h-4" /> WhatsApp</button>
        <button onClick={handlePrint} className="touch-button flex items-center gap-2 px-4 py-2.5 bg-primary text-white rounded-xl font-bold text-sm"><Printer className="w-4 h-4" /> Imprimir</button>
      </div>

      <div className="bg-white text-black p-8 shadow-xl border border-border rounded-xl print:shadow-none print:border-0 print:p-0">
        <div className="text-center border-b-2 border-primary pb-6 mb-6">
          <h1 className="text-2xl font-black tracking-tight">{config.nome}</h1>
          <p className="text-[10px] text-muted-foreground uppercase font-bold">Orçamento / Proposta Comercial #{String(os.numero).padStart(4, '0')}</p>
        </div>

        <div className="grid grid-cols-2 gap-8 mb-8 text-sm">
          <div>
            <p className="text-[10px] font-black text-muted-foreground uppercase mb-1">Cliente</p>
            <p className="font-bold">{cliente?.nome || '---'}</p>
            <p className="text-xs text-muted-foreground">{cliente?.telefone}</p>
          </div>
          <div>
            <p className="text-[10px] font-black text-muted-foreground uppercase mb-1">Veículo</p>
            <p className="font-bold">{carro?.marca} {carro?.modelo} — {carro?.ano}</p>
            <p className="text-xs font-mono">{carro?.placa}</p>
          </div>
        </div>

        {proposta.itensPecas.length > 0 && (
          <div className="mb-6">
            <h3 className="text-[10px] font-black text-primary uppercase tracking-widest mb-3">Peças e Componentes</h3>
            <table className="w-full text-xs">
              <thead>
                <tr className="border-b-2 border-gray-100 text-left">
                  <th className="py-2">Descrição</th>
                  <th className="py-2 text-center">Qtd</th>
                  <th className="py-2 text-right">Unitário</th>
                  <th className="py-2 text-right">Subtotal</th>
                </tr>
              </thead>
              <tbody>
                {proposta.itensPecas.map(item => (
                  <tr key={item.id} className="border-b border-gray-50">
                    <td className="py-2">{item.descricao} <span className="text-[8px] opacity-60">({QUALIDADE_LABELS[item.qualidade || '']})</span></td>
                    <td className="py-2 text-center">{item.quantidade}</td>
                    <td className="py-2 text-right font-mono">R$ {item.valorFinal.toFixed(2)}</td>
                    <td className="py-2 text-right font-mono font-bold">R$ {(item.valorFinal * item.quantidade).toFixed(2)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {proposta.itensServicos.length > 0 && (
          <div className="mb-8">
            <h3 className="text-[10px] font-black text-primary uppercase tracking-widest mb-3">Mão de Obra e Serviços</h3>
            <table className="w-full text-xs">
              <thead>
                <tr className="border-b-2 border-gray-100 text-left">
                  <th className="py-2">Descrição</th>
                  <th className="py-2 text-center">Qtd</th>
                  <th className="py-2 text-right">Unitário</th>
                  <th className="py-2 text-right">Subtotal</th>
                </tr>
              </thead>
              <tbody>
                {proposta.itensServicos.map(s => (
                  <tr key={s.id} className="border-b border-gray-50">
                    <td className="py-2">{s.descricao}</td>
                    <td className="py-2 text-center">{s.quantidade}</td>
                    <td className="py-2 text-right font-mono">R$ {s.valorFinal.toFixed(2)}</td>
                    <td className="py-2 text-right font-mono font-bold">R$ {(s.valorFinal * s.quantidade).toFixed(2)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        <div className="border-t-4 border-primary pt-4 flex justify-between items-center mb-12">
          <span className="text-sm font-black uppercase tracking-widest">Valor Total da Proposta</span>
          <span className="text-2xl font-black font-mono">R$ {total.toFixed(2)}</span>
        </div>

        <div className="grid grid-cols-2 gap-12 mt-12 text-center">
          <div className="border-t border-gray-300 pt-2">
            <p className="text-[9px] font-bold">Assinatura do Cliente</p>
          </div>
          <div className="border-t border-gray-300 pt-2">
            <p className="text-[9px] font-bold">Assinatura do Responsável</p>
          </div>
        </div>
      </div>
    </div>
  );
}