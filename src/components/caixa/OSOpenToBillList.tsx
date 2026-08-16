import { ArrowRight } from 'lucide-react';
import type { OrdemServico, Cliente } from '@/types/mecanicaflow';

interface OSOpenToBillListProps {
  ordensServico: OrdemServico[];
  clientes: Cliente[];
  onCarregarOS: (os: OrdemServico) => void;
}

export function OSOpenToBillList({ ordensServico, clientes, onCarregarOS }: OSOpenToBillListProps) {
  const osAbertas = ordensServico.filter(
    os => os.statusId === 'st6' || os.statusId === 'st5' || os.statusId === 'wf_finalizado'
  );

  return (
    <div className="grid grid-cols-1 gap-2 animate-in fade-in slide-in-from-bottom-2 h-full overflow-y-auto pb-4 scrollbar-thin">
      {osAbertas.map(os => {
        const cliente = clientes.find(c => c.id === os.clienteId);
        const total = os.itens.reduce((s, i) => s + i.quantidade * i.valorUnitario, 0);
        return (
          <div 
            key={os.id} 
            className="bg-card border border-border rounded-xl p-3 flex items-center justify-between group hover:border-primary/50 transition-all shadow-sm shrink-0"
          >
            <div className="flex items-center gap-3">
              <div className="w-8 h-8 rounded-lg bg-primary/10 flex items-center justify-center text-primary font-black text-[10px]">
                OS
              </div>
              <div>
                <p className="text-xs font-black text-foreground">OS #{String(os.numero).padStart(4, '0')}</p>
                <p className="text-[10px] text-muted-foreground">{cliente?.nome || 'Cliente não identificado'}</p>
              </div>
            </div>
            <div className="flex items-center gap-4">
              <div className="text-right">
                <p className="text-[8px] text-muted-foreground font-bold uppercase">Valor OS</p>
                <p className="text-sm font-black font-mono text-foreground">R$ {total.toFixed(2)}</p>
              </div>
              <button 
                onClick={() => onCarregarOS(os)} 
                className="flex items-center gap-1 px-3 py-1.5 bg-primary text-primary-foreground rounded-lg font-black text-[10px] uppercase tracking-widest hover:opacity-90 transition-all"
              >
                Faturar <ArrowRight className="w-3 h-3" />
              </button>
            </div>
          </div>
        );
      })}
      {osAbertas.length === 0 && (
        <div className="p-12 text-center text-muted-foreground italic text-xs">
          Nenhuma Ordem de Serviço aguardando faturamento.
        </div>
      )}
    </div>
  );
}
