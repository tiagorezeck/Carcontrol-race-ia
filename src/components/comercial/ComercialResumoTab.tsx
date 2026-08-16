import { XCircle } from 'lucide-react';

interface ComercialResumoTabProps {
  totalVendas: number;
  vendasCount: number;
  ticketMedio: number;
  perdasCRM: {
    totalValor: number;
    totalQtd: number;
    stats: Array<{ motivo: string; qtd: number; valor: number }>;
  };
  itemsClientes: Array<{ nome: string; valor: number }>;
}

export function ComercialResumoTab({
  totalVendas,
  vendasCount,
  ticketMedio,
  perdasCRM,
  itemsClientes,
}: ComercialResumoTabProps) {
  const taxaGanho = totalVendas > 0 ? ((totalVendas / (totalVendas + perdasCRM.totalValor)) * 100).toFixed(1) : '0';

  return (
    <div className="space-y-4 animate-in fade-in duration-500">
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="bg-card border border-border rounded-xl p-4">
          <p className="text-xs text-muted-foreground font-bold uppercase mb-1">Vendas Totais</p>
          <p className="text-xl font-black font-mono text-status-success">R$ {totalVendas.toFixed(2)}</p>
          <p className="text-[10px] text-muted-foreground">{vendasCount} tickets vendidos</p>
        </div>
        <div className="bg-card border border-border rounded-xl p-4">
          <p className="text-xs text-muted-foreground font-bold uppercase mb-1">Ticket Médio</p>
          <p className="text-xl font-black font-mono text-primary">R$ {ticketMedio.toFixed(2)}</p>
        </div>
        <div className="bg-card border border-border rounded-xl p-4">
          <p className="text-xs text-muted-foreground font-bold uppercase mb-1">Perda Estimada</p>
          <p className="text-xl font-black font-mono text-status-danger">R$ {perdasCRM.totalValor.toFixed(2)}</p>
        </div>
        <div className="bg-card border border-border rounded-xl p-4">
          <p className="text-xs text-muted-foreground font-bold uppercase mb-1">Taxa de Ganho</p>
          <p className="text-xl font-black font-mono text-status-info">{taxaGanho}%</p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="bg-card border border-border rounded-xl p-5">
          <h3 className="text-sm font-bold text-foreground mb-4">Top 5 Clientes (Valor)</h3>
          <div className="space-y-3">
            {itemsClientes.slice(0, 5).map((c, i) => (
              <div key={i} className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <span className="w-6 h-6 rounded-lg text-[10px] font-black flex items-center justify-center bg-primary/10 text-primary">
                    {i + 1}
                  </span>
                  <span className="text-sm text-foreground font-bold">{c.nome}</span>
                </div>
                <span className="text-sm font-bold font-mono text-foreground">R$ {c.valor.toFixed(2)}</span>
              </div>
            ))}
          </div>
        </div>
        <div className="bg-card border border-border rounded-xl p-5">
          <h3 className="text-sm font-bold text-foreground mb-4 flex items-center gap-2">
            <XCircle className="w-4 h-4 text-status-danger" /> Ranking de Motivos de Perda
          </h3>
          <div className="space-y-4">
            {perdasCRM.stats.map((s, i) => {
              const perc = perdasCRM.totalValor > 0 ? (s.valor / perdasCRM.totalValor) * 100 : 0;
              return (
                <div key={i} className="space-y-1.5">
                  <div className="flex justify-between text-[10px] font-black uppercase">
                    <span className="text-foreground">{s.motivo}</span>
                    <span className="text-muted-foreground">R$ {s.valor.toFixed(2)} ({perc.toFixed(0)}%)</span>
                  </div>
                  <div className="h-1.5 bg-secondary rounded-full overflow-hidden">
                    <div className="h-full bg-status-danger" style={{ width: `${perc}%` }} /> 
                  </div>
                </div>
              );
            })}
            {perdasCRM.stats.length === 0 && (
              <p className="text-xs text-muted-foreground text-center py-8">Nenhuma perda registrada no período.</p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
