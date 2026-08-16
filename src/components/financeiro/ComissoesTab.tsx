import { useMemo, useState } from 'react';
import { useApp } from '@/contexts/AppContext';
import { HardHat, FileText, ChevronRight } from 'lucide-react';

interface Props {
  periodoInicio: string;
  periodoFim: string;
}

export function ComissoesTab({ periodoInicio, periodoFim }: Props) {
  const { data } = useApp();
  const [selectedMecanicoId, setSelectedMecanicoId] = useState<string | null>(null);

  // Filtrar OS finalizadas no período
  const osFinalizadas = useMemo(() => {
    return (data.ordensServico || []).filter(os => 
      (os.statusId === 'st6' || os.statusId === 'wf_finalizado') && 
      os.dataFinalizacao && 
      os.dataFinalizacao >= periodoInicio && 
      os.dataFinalizacao <= periodoFim
    );
  }, [data.ordensServico, periodoInicio, periodoFim]);

  // Calcular resumo por mecânico (buscando em usuários)
  const resumoMecanicos = useMemo(() => {
    return (data.usuarios || []).filter(u => u && u.perfil === 'mecanico' && u.ativo).map(mec => {
      const osDoMec = osFinalizadas.filter(os => os.mecanicoId === mec.id);
      
      let totalServicos = 0;
      let totalPecas = 0;
      let comissaoTotal = 0;

      osDoMec.forEach(os => {
        (os.itens || []).forEach(item => {
          const valor = (item.quantidade || 0) * (item.valorUnitario || 0);
          if (item.tipo === 'peca') {
            totalPecas += valor;
            comissaoTotal += valor * ((mec.comissaoPeca || 0) / 100);
          } else {
            totalServicos += valor;
            comissaoTotal += valor * ((mec.comissaoServico || 0) / 100);
          }
        });
      });

      return {
        ...mec,
        qtdOS: osDoMec.length,
        totalServicos,
        totalPecas,
        comissaoTotal,
        osIds: osDoMec.map(os => os.id)
      };
    }).sort((a, b) => b.comissaoTotal - a.comissaoTotal);
  }, [data.usuarios, osFinalizadas]);

  const selectedMecanico = useMemo(() => 
    resumoMecanicos.find(m => m.id === selectedMecanicoId), 
    [resumoMecanicos, selectedMecanicoId]
  );

  return (
    <div className="space-y-4">
      {!selectedMecanicoId ? (
        <div className="grid grid-cols-1 gap-3">
          {resumoMecanicos.map(mec => (
            <button 
              key={mec.id}
              onClick={() => setSelectedMecanicoId(mec.id)}
              className="flex items-center gap-4 p-4 bg-card border border-border rounded-xl text-left hover:border-primary/50 transition-all group"
            >
              <div className="w-12 h-12 rounded-full bg-primary/10 flex items-center justify-center flex-shrink-0">
                <HardHat className="w-6 h-6 text-primary" />
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-black text-foreground">{mec.nome}</p>
                <p className="text-xs text-muted-foreground">{mec.qtdOS} OS finalizadas no período</p>
                <div className="flex gap-3 mt-1">
                  <span className="text-[10px] font-bold text-muted-foreground uppercase">M.O: {mec.comissaoServico}%</span>
                  <span className="text-[10px] font-bold text-muted-foreground uppercase">Peças: {mec.comissaoPeca}%</span>
                </div>
              </div>
              <div className="text-right">
                <p className="text-xs text-muted-foreground">Comissão Total</p>
                <p className="text-lg font-black font-mono text-status-success">R$ {mec.comissaoTotal.toFixed(2)}</p>
              </div>
              <ChevronRight className="w-5 h-5 text-muted-foreground group-hover:text-primary transition-colors" />
            </button>
          ))}
          {resumoMecanicos.length === 0 && (
            <div className="text-center py-12 text-muted-foreground">
              <p>Nenhum mecânico ativo encontrado.</p>
            </div>
          )}
        </div>
      ) : (
        <div className="space-y-4">
          <button 
            onClick={() => setSelectedMecanicoId(null)}
            className="text-sm text-primary hover:underline flex items-center gap-1"
          >
            ← Voltar para lista
          </button>

          <div className="bg-card border border-border rounded-xl p-5">
            <div className="flex items-center gap-4 mb-6">
              <div className="w-14 h-14 rounded-full bg-primary/10 flex items-center justify-center">
                <HardHat className="w-8 h-8 text-primary" />
              </div>
              <div>
                <h2 className="text-xl font-black text-foreground">{selectedMecanico?.nome}</h2>
                <p className="text-sm text-muted-foreground">Detalhamento de comissões no período</p>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-6">
              <div className="p-4 bg-secondary rounded-xl">
                <p className="text-xs text-muted-foreground font-bold uppercase mb-1">Total Mão de Obra</p>
                <p className="text-lg font-black font-mono text-foreground">R$ {selectedMecanico?.totalServicos.toFixed(2)}</p>
                <p className="text-[10px] text-primary font-bold">Comissão: {selectedMecanico?.comissaoServico}%</p>
              </div>
              <div className="p-4 bg-secondary rounded-xl">
                <p className="text-xs text-muted-foreground font-bold uppercase mb-1">Total Peças</p>
                <p className="text-lg font-black font-mono text-foreground">R$ {selectedMecanico?.totalPecas.toFixed(2)}</p>
                <p className="text-[10px] text-primary font-bold">Comissão: {selectedMecanico?.comissaoPeca}%</p>
              </div>
              <div className="p-4 bg-status-success/10 border border-status-success/20 rounded-xl">
                <p className="text-xs text-status-success font-bold uppercase mb-1">Total a Receber</p>
                <p className="text-xl font-black font-mono text-status-success">R$ {selectedMecanico?.comissaoTotal.toFixed(2)}</p>
              </div>
            </div>

            <h3 className="text-sm font-bold text-foreground mb-3 flex items-center gap-2">
              <FileText className="w-4 h-4 text-primary" /> Ordens de Serviço Finalizadas
            </h3>
            <div className="space-y-2">
              {osFinalizadas.filter(os => os.mecanicoId === selectedMecanicoId).map(os => {
                const totalOS = os.itens.reduce((s, i) => s + i.quantidade * i.valorUnitario, 0);
                const comissaoOS = os.itens.reduce((s, i) => {
                  const valor = i.quantidade * i.valorUnitario;
                  const taxa = i.tipo === 'peca' ? (selectedMecanico?.comissaoPeca || 0) : (selectedMecanico?.comissaoServico || 0);
                  return s + (valor * taxa / 100);
                }, 0);

                return (
                  <div key={os.id} className="flex items-center justify-between p-3 bg-secondary/50 rounded-lg border border-border">
                    <div>
                      <p className="text-sm font-bold text-foreground">OS #{String(os.numero).padStart(4, '0')}</p>
                      <p className="text-[10px] text-muted-foreground">Finalizada em {new Date(os.dataFinalizacao!).toLocaleDateString('pt-BR')}</p>
                    </div>
                    <div className="text-right">
                      <p className="text-xs text-muted-foreground">Valor OS: R$ {totalOS.toFixed(2)}</p>
                      <p className="text-sm font-bold font-mono text-status-success">+ R$ {comissaoOS.toFixed(2)}</p>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}