import { useApp } from '@/contexts/AppContext';
import type { OrdemServico, CheckIn, Cliente, Carro, Usuario } from '@/types/mecanicaflow';
import { Printer, ArrowLeft, CheckCircle2, ShieldCheck } from 'lucide-react';
import { useOficinaConfig } from '@/pages/ConfiguracoesPage';

interface Props {
  os: OrdemServico;
  checkIn?: CheckIn;
  cliente?: Cliente;
  carro?: Carro;
  mecanico?: Usuario;
  onClose: () => void;
}

export function DeliveryReport({ os, checkIn, cliente, carro, mecanico, onClose }: Props) {
  const { config } = useOficinaConfig();
  const handlePrint = () => window.print();

  const total = os.itens.reduce((s, i) => s + i.quantidade * i.valorUnitario, 0);

  return (
    <div className="max-w-4xl mx-auto">
      {/* Actions bar (hidden on print) */}
      <div className="flex items-center gap-3 mb-4 print:hidden">
        <button onClick={onClose} className="text-sm text-primary hover:underline flex items-center gap-1">
          <ArrowLeft className="w-4 h-4" /> Voltar
        </button>
        <div className="flex-1" />
        <button onClick={handlePrint} className="touch-button flex items-center gap-2 px-5 py-2.5 bg-primary text-primary-foreground rounded-xl font-bold text-sm">
          <Printer className="w-4 h-4" /> Imprimir Termo
        </button>
      </div>

      {/* Document */}
      <div className="bg-card border border-border rounded-xl overflow-hidden print:border-0 print:rounded-none print:shadow-none">
        {/* Header */}
        <div className="p-8 border-b border-border text-center bg-secondary/30">
          <p className="text-xl font-black text-foreground tracking-tight mb-1">{config.nome}</p>
          <p className="text-xs text-muted-foreground mb-6">TERMO DE ENTREGA E RETIRADA DE VEÍCULO</p>
          
          <div className="flex justify-between items-end text-left">
            <div>
              <h1 className="text-sm font-bold text-foreground uppercase">Ordem de Serviço #{String(os.numero).padStart(4, '0')}</h1>
              <p className="text-xs text-muted-foreground">Data de Saída: {new Date().toLocaleDateString('pt-BR')}</p>
            </div>
            <div className="text-right">
              <p className="text-xs text-muted-foreground">Valor Total do Serviço</p>
              <p className="text-lg font-black font-mono text-primary">R$ {total.toFixed(2)}</p>
            </div>
          </div>
        </div>

        <div className="p-8 space-y-8">
          {/* Dados Cliente/Veículo */}
          <div className="grid grid-cols-2 gap-8">
            <div className="space-y-1">
              <p className="text-[10px] font-black text-muted-foreground uppercase tracking-widest">Proprietário</p>
              <p className="text-sm font-bold text-foreground">{cliente?.nome || '—'}</p>
              <p className="text-xs text-muted-foreground">{cliente?.telefone}</p>
            </div>
            <div className="space-y-1">
              <p className="text-[10px] font-black text-muted-foreground uppercase tracking-widest">Veículo Entregue</p>
              <p className="text-sm font-bold text-foreground">{carro?.marca} {carro?.modelo} — {carro?.cor}</p>
              <p className="text-xs font-mono text-foreground">{carro?.placa}</p>
            </div>
          </div>

          {/* Declaração de Recebimento */}
          <div className="p-6 bg-secondary/50 border border-border rounded-xl space-y-4">
            <h3 className="text-sm font-bold text-foreground flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-status-success" /> Termo de Responsabilidade e Conferência
            </h3>
            <p className="text-xs text-foreground leading-relaxed">
              Declaro para os devidos fins que recebi o veículo acima descrito em perfeitas condições de uso, 
              tendo conferido a execução dos serviços solicitados e aprovados conforme orçamento. 
              Confirmo também o recebimento de todos os pertences listados no momento do check-in, 
              bem como a integridade física do veículo (lataria, vidros e acessórios).
            </p>
          </div>

          {/* Itens Conferidos */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
            <div className="space-y-3">
              <h4 className="text-[10px] font-black text-muted-foreground uppercase tracking-widest">Serviços Executados</h4>
              <div className="space-y-1.5">
                {os.itens.map((item, i) => (
                  <div key={i} className="flex items-center gap-2 text-xs text-foreground">
                    <CheckCircle2 className="w-3 h-3 text-status-success" />
                    <span>{item.descricao}</span>
                  </div>
                ))}
              </div>
            </div>
            <div className="space-y-3">
              <h4 className="text-[10px] font-black text-muted-foreground uppercase tracking-widest">Pertences Devolvidos</h4>
              {checkIn?.pertencesNoVeiculo ? (
                <p className="text-xs text-foreground italic">"{checkIn.pertencesNoVeiculo}"</p>
              ) : (
                <p className="text-xs text-muted-foreground">Nenhum pertence registrado no check-in.</p>
              )}
            </div>
          </div>

          {/* Observações Finais */}
          <div className="space-y-2">
            <h4 className="text-[10px] font-black text-muted-foreground uppercase tracking-widest">Observações de Saída</h4>
            <div className="h-16 border border-border rounded-lg border-dashed" />
          </div>

          {/* Assinaturas */}
          <div className="pt-12 grid grid-cols-2 gap-12">
            <div className="text-center space-y-2">
              <div className="border-t border-border pt-2">
                <p className="text-xs font-bold text-foreground">{cliente?.nome || 'Assinatura do Cliente'}</p>
                <p className="text-[10px] text-muted-foreground">CPF: {cliente?.cpfCnpj || '____________________'}</p>
              </div>
            </div>
            <div className="text-center space-y-2">
              <div className="border-t border-border pt-2">
                <p className="text-xs font-bold text-foreground">{config.nome}</p>
                <p className="text-[10px] text-muted-foreground">Responsável pela Entrega</p>
              </div>
            </div>
          </div>

          <div className="text-center pt-8">
            <p className="text-[9px] text-muted-foreground">
              {config.horarioFuncionamento} • {config.telefone} • {config.email}
            </p>
            <p className="text-[8px] text-muted-foreground mt-1 font-bold">Documento gerado via CARCONTROL em {new Date().toLocaleString('pt-BR')}</p>
          </div>
        </div>
      </div>
    </div>
  );
}