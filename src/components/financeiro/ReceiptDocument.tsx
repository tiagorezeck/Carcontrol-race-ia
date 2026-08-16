"use client";

import { Printer, MessageSquare, ArrowLeft } from 'lucide-react';
import { useOficinaConfig } from '@/pages/ConfiguracoesPage';
import type { Venda, Cliente } from '@/types/mecanicaflow';
import { toast } from 'sonner';

interface ReceiptDocumentProps {
  venda: Venda;
  cliente?: Cliente;
  onClose: () => void;
}

export function ReceiptDocument({ venda, cliente, onClose }: ReceiptDocumentProps) {
  const { config } = useOficinaConfig();

  const handlePrint = () => window.print();

  const enviarWhatsApp = () => {
    if (!cliente?.telefone) {
      toast.error('Cliente sem telefone cadastrado para envio.');
      return;
    }

    let msg = `*CUPOM DE VENDA - ${config.nome}*\n`;
    msg += `----------------------------------\n`;
    msg += `📅 Data: ${new Date(venda.dataVenda).toLocaleString('pt-BR')}\n`;
    if (cliente) msg += `👤 Cliente: ${cliente.nome}\n`;
    msg += `----------------------------------\n`;
    msg += `*ITENS:*\n`;
    
    venda.itens.forEach(item => {
      msg += `• ${item.quantidade}x ${item.descricao} - R$ ${(item.quantidade * item.valorUnitario).toFixed(2)}\n`;
    });

    msg += `----------------------------------\n`;
    if (venda.desconto > 0) msg += `Desconto: R$ ${venda.desconto.toFixed(2)}\n`;
    msg += `*TOTAL: R$ ${venda.valorTotal.toFixed(2)}*\n`;
    msg += `💳 Forma: ${venda.formaPagamento.toUpperCase()}\n`;
    
    if (venda.formaPagamento === 'credito' && venda.parcelas && venda.parcelas > 1) {
      msg += `💳 Parcelas: ${venda.parcelas}x de R$ ${(venda.valorTotal / venda.parcelas).toFixed(2)}\n`;
    }
    
    if (venda.formaPagamento === 'dinheiro' && venda.valorRecebido) {
      msg += `💵 Recebido: R$ ${venda.valorRecebido.toFixed(2)}\n`;
      msg += `🔄 Troco: R$ ${(venda.troco || 0).toFixed(2)}\n`;
    }

    msg += `\nObrigado pela preferência! 🙏`;

    const phone = cliente.telefone.replace(/\D/g, '');
    window.open(`https://wa.me/55${phone}?text=${encodeURIComponent(msg)}`, '_blank');
  };

  return (
    <div className="max-w-[80mm] mx-auto animate-in fade-in zoom-in-95 duration-300">
      {/* Actions bar - Hidden on print */}
      <div className="flex items-center gap-2 mb-4 print:hidden">
        <button onClick={onClose} className="p-2 hover:bg-secondary rounded-xl text-muted-foreground">
          <ArrowLeft className="w-5 h-5" />
        </button>
        <div className="flex-1" />
        <button 
          onClick={enviarWhatsApp}
          className="flex items-center gap-2 px-4 py-2.5 bg-status-success text-white rounded-xl font-bold text-xs hover:opacity-90"
        >
          <MessageSquare className="w-4 h-4" /> WhatsApp
        </button>
        <button 
          onClick={handlePrint}
          className="flex items-center gap-2 px-4 py-2.5 bg-primary text-white rounded-xl font-bold text-xs hover:opacity-90"
        >
          <Printer className="w-4 h-4" /> Imprimir
        </button>
      </div>

      {/* Receipt Content */}
      <div className="bg-white text-black p-3 sm:p-4 shadow-2xl rounded-sm border border-gray-200 font-mono text-sm print:shadow-none print:border-0 print:p-0 print:w-[72mm]">
        <style dangerouslySetInnerHTML={{ __html: `
          @media print {
            @page { margin: 0; size: 80mm auto; }
            body { margin: 0; padding: 0; width: 80mm; }
            .print\\:hidden { display: none !important; }
          }
        `}} />

        {/* Cabeçalho da Empresa */}
        <div className="text-center border-b border-dashed border-gray-300 pb-2 mb-2">
          <h1 className="text-lg font-black uppercase tracking-tighter leading-none mb-1">{config.nome}</h1>
          <div className="text-[7px] text-gray-700 leading-tight">
            <p className="font-bold">
              {config.cnpj && `CNPJ: ${config.cnpj}`}
              {config.cnpj && config.telefone && <span className="mx-1">|</span>}
              {config.telefone && `TEL: ${config.telefone}`}
            </p>
            <p className="uppercase">
              {config.endereco}{config.numero ? `, ${config.numero}` : ''}
              {config.cidade && ` - ${config.cidade}`}/{config.estado}
            </p>
          </div>
        </div>

        {/* Dados da Venda */}
        <div className="mb-2 text-[8px] space-y-0.5 border-b border-gray-100 pb-2">
          <div className="flex justify-between gap-2">
            <p className="flex-1"><span className="font-bold">DATA:</span> {new Date(venda.dataVenda).toLocaleDateString('pt-BR')} {new Date(venda.dataVenda).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}</p>
            <p className="flex-1 truncate text-right"><span className="font-bold">CLI:</span> {cliente?.nome.toUpperCase() || 'CONSUMIDOR'}</p>
          </div>
          <div className="flex justify-between gap-2">
            <p className="flex-1"><span className="font-bold">ID:</span> #{venda.id.substring(0, 8).toUpperCase()}</p>
            <p className="flex-1 text-right"><span className="font-bold">DOC:</span> {cliente?.cpfCnpj || '---'}</p>
          </div>
        </div>

        {/* Tabela de Itens */}
        <table className="w-full mb-2 text-[9px]">
          <thead>
            <tr className="border-b border-gray-200 text-left">
              <th className="py-0.5">DESCRIÇÃO</th>
              <th className="py-0.5 text-center">QTD</th>
              <th className="py-0.5 text-right">TOTAL</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-50">
            {venda.itens.map((item, i) => (
              <tr key={i}>
                <td className="py-1 leading-tight pr-2">{item.descricao.toUpperCase()}</td>
                <td className="py-1 text-center">{item.quantidade}</td>
                <td className="py-1 text-right">{(item.quantidade * item.valorUnitario).toFixed(2)}</td>
              </tr>
            ))}
          </tbody>
        </table>

        {/* Totais */}
        <div className="border-t border-dashed border-gray-300 pt-2 space-y-0.5">
          <div className="flex justify-between text-[9px]">
            <span>SUBTOTAL</span>
            <span>R$ {(venda.valorTotal + venda.desconto).toFixed(2)}</span>
          </div>
          {venda.desconto > 0 && (
            <div className="flex justify-between text-[9px]">
              <span>DESCONTO</span>
              <span>- R$ {venda.desconto.toFixed(2)}</span>
            </div>
          )}
          <div className="flex justify-between text-sm font-black pt-1">
            <span>TOTAL</span>
            <span>R$ {venda.valorTotal.toFixed(2)}</span>
          </div>
        </div>

        {/* Detalhes do Pagamento */}
        <div className="mt-2 pt-2 border-t border-gray-100 text-[9px] space-y-0.5">
          <p><span className="font-bold">PAGAMENTO:</span> {venda.formaPagamento.toUpperCase()}</p>
          
          {venda.formaPagamento === 'credito' && venda.parcelas && venda.parcelas > 1 && (
            <p><span className="font-bold">PARCELAMENTO:</span> {venda.parcelas}x de R$ {(venda.valorTotal / venda.parcelas).toFixed(2)}</p>
          )}

          {venda.formaPagamento === 'dinheiro' && venda.valorRecebido !== undefined && (
            <>
              <div className="flex justify-between">
                <span>VALOR RECEBIDO</span>
                <span>R$ {venda.valorRecebido.toFixed(2)}</span>
              </div>
              <div className="flex justify-between font-bold">
                <span>TROCO</span>
                <span>R$ {(venda.troco || 0).toFixed(2)}</span>
              </div>
            </>
          )}
        </div>

        {/* Rodapé */}
        <div className="mt-3 pt-2 border-t border-gray-100 text-[9px]">
          <p className="mt-2 text-center italic">OBRIGADO PELA PREFERÊNCIA!</p>
          <p className="text-center text-[7px] mt-1 text-gray-400 font-bold">CARCONTROL - Gestão Automotiva de Elite</p>
        </div>
      </div>
    </div>
  );
}