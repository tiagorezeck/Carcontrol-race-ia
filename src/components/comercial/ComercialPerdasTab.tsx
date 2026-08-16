import type { OportunidadeCRM } from '@/types/mecanicaflow';

interface ComercialPerdasTabProps {
  perdasCRM: {
    totalValor: number;
    totalQtd: number;
    stats: Array<{ motivo: string; qtd: number; valor: number }>;
    lista: OportunidadeCRM[];
  };
}

export function ComercialPerdasTab({ perdasCRM }: ComercialPerdasTabProps) {
  return (
    <div className="space-y-4 animate-in fade-in duration-500">
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="bg-card border border-border rounded-xl p-5">
          <h3 className="text-sm font-bold text-foreground mb-6">Motivos de Perda (Frequência)</h3>
          <div className="space-y-4">
            {perdasCRM.stats.map((s, i) => {
              const perc = perdasCRM.totalQtd > 0 ? (s.qtd / perdasCRM.totalQtd) * 100 : 0;
              return (
                <div key={i} className="flex items-center gap-4">
                  <div className="flex-1">
                    <div className="flex justify-between text-[10px] font-black uppercase mb-1">
                      <span>{s.motivo}</span>
                      <span>{s.qtd} ocorrências</span>
                    </div>
                    <div className="h-1.5 bg-secondary rounded-full overflow-hidden">
                      <div className="h-full bg-status-danger" style={{ width: `${perc}%` }} />
                    </div>
                  </div>
                  <span className="text-xs font-black text-foreground w-10 text-right">{perc.toFixed(0)}%</span>
                </div>
              );
            })}
          </div>
        </div>

        <div className="bg-card border border-border rounded-xl p-5">
          <h3 className="text-sm font-bold text-foreground mb-6">Volume Financeiro Perdido</h3>
          <div className="flex flex-col items-center justify-center h-full pb-8">
            <p className="text-[10px] font-black text-muted-foreground uppercase tracking-widest mb-1">Total de Orçamentos Não Fechados</p>
            <p className="text-4xl font-black text-status-danger font-mono">R$ {perdasCRM.totalValor.toFixed(2)}</p>
            <div className="mt-4 px-4 py-2 bg-status-danger/10 text-status-danger rounded-xl text-[10px] font-bold">
              Representa {perdasCRM.totalQtd} oportunidades perdidas
            </div>
          </div>
        </div>
      </div>

      <div className="bg-card border border-border rounded-xl overflow-hidden shadow-sm">
        <div className="p-4 border-b border-border bg-secondary/30">
          <h3 className="text-xs font-black text-foreground uppercase tracking-widest">Histórico de Oportunidades Perdidas</h3>
        </div>
        <table className="w-full text-sm">
          <thead className="bg-secondary/50 text-muted-foreground text-left">
            <tr>
              <th className="p-4 font-black uppercase tracking-widest text-[10px]">Data</th>
              <th className="p-4 font-black uppercase tracking-widest text-[10px]">Lead / Cliente</th>
              <th className="p-4 font-black uppercase tracking-widest text-[10px]">Interesse</th>
              <th className="p-4 font-black uppercase tracking-widest text-[10px]">Motivo</th>
              <th className="p-4 font-black uppercase tracking-widest text-[10px] text-right">Valor</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {perdasCRM.lista.map(o => (
              <tr key={o.id} className="hover:bg-secondary/20 transition-colors">
                <td className="p-4 text-xs font-mono">
                  {new Date(o.dataCriacao).toLocaleDateString('pt-BR')}
                </td>
                <td className="p-4 font-bold">{o.cliente}</td>
                <td className="p-4 text-xs">{o.titulo}</td>
                <td className="p-4">
                  <span className="status-badge text-[9px] bg-status-danger/10 text-status-danger">
                    {o.motivoPerda || 'NÃO INFORMADO'}
                  </span>
                </td>
                <td className="p-4 text-right font-black font-mono text-muted-foreground">
                  R$ {o.valor.toFixed(2)}
                </td>
              </tr>
            ))}
            {perdasCRM.lista.length === 0 && (
              <tr>
                <td colSpan={5} className="p-12 text-center text-muted-foreground italic">Nenhum registro encontrado.</td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
