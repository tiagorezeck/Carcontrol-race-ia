import type { Venda, Cliente } from '@/types/mecanicaflow';

interface ComercialVendasTabProps {
  vendasPeriodo: Venda[];
  clientes: Cliente[];
}

export function ComercialVendasTab({ vendasPeriodo, clientes }: ComercialVendasTabProps) {
  return (
    <div className="space-y-3 animate-in fade-in duration-500">
      <div className="bg-card border border-border rounded-2xl overflow-hidden shadow-sm">
        <table className="w-full text-sm">
          <thead>
            <tr className="bg-secondary/50 text-muted-foreground text-left">
              <th className="p-4 font-black uppercase tracking-widest text-[10px]">Data / Hora</th>
              <th className="p-4 font-black uppercase tracking-widest text-[10px]">Cliente</th>
              <th className="p-4 font-black uppercase tracking-widest text-[10px]">Tipo</th>
              <th className="p-4 font-black uppercase tracking-widest text-[10px] text-right">Desconto</th>
              <th className="p-4 font-black uppercase tracking-widest text-[10px] text-right">Valor Total</th>
              <th className="p-4 font-black uppercase tracking-widest text-[10px] text-center">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {vendasPeriodo.slice().sort((a, b) => b.dataVenda.localeCompare(a.dataVenda)).map(v => (
              <tr key={v.id} className="hover:bg-secondary/20 transition-colors">
                <td className="p-4">
                  <p className="font-mono text-xs">{new Date(v.dataVenda).toLocaleDateString('pt-BR')}</p>
                  <p className="text-[10px] text-muted-foreground">{new Date(v.dataVenda).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}</p>
                </td>
                <td className="p-4">
                  <p className="font-bold text-foreground">
                    {clientes.find(c => c.id === v.clienteId)?.nome || 'Consumidor Final'}
                  </p>
                </td>
                <td className="p-4">
                  <span className={`status-badge text-[9px] ${v.tipo === 'ordem_servico' ? 'bg-primary/10 text-primary' : 'bg-secondary text-muted-foreground'}`}>
                    {v.tipo === 'ordem_servico' ? 'Ordem de Serviço' : 'Balcão'}
                  </span>
                </td>
                <td className="p-4 text-right text-status-danger font-mono text-xs">
                  {v.desconto > 0 ? `- R$ ${v.desconto.toFixed(2)}` : '—'}
                </td>
                <td className="p-4 text-right font-black font-mono text-foreground">
                  R$ {v.valorTotal.toFixed(2)}
                </td>
                <td className="p-4 text-center">
                  <span className={`status-badge text-[9px] ${
                    v.status === 'paga' ? 'bg-status-success/20 text-status-success' :
                    v.status === 'cancelada' ? 'bg-status-danger/20 text-status-danger' :
                    'bg-status-warning/20 text-status-warning'
                  }`}>
                    {v.status.toUpperCase()}
                  </span>
                </td>
              </tr>
            ))}
            {vendasPeriodo.length === 0 && (
              <tr>
                <td colSpan={6} className="p-12 text-center text-muted-foreground italic">Nenhuma venda no período.</td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
