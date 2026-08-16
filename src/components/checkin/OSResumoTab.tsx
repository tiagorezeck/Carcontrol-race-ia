import { Gauge, Fuel, AlertTriangle, Stethoscope, AlertCircle, Image as ImageIcon, Camera, Search } from 'lucide-react';
import type { CheckIn, OrdemServico } from '@/types/mecanicaflow';
import { parseISO, format } from 'date-fns';

interface OSResumoTabProps {
  checkIn: CheckIn | undefined;
  selectedOS: OrdemServico;
  totalOS: number;
  onNavigateToCotacao: () => void;
  sintomaLabels: Record<string, string>;
  danoLabels: Record<string, string>;
  areaLabels: Record<string, string>;
}

export function OSResumoTab({
  checkIn,
  selectedOS,
  totalOS,
  onNavigateToCotacao,
  sintomaLabels,
  danoLabels,
  areaLabels,
}: OSResumoTabProps) {
  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
      <div className="lg:col-span-8 space-y-6">
        <div className="bg-card border border-border rounded-[2.5rem] p-8 shadow-sm">
          <h3 className="text-xs font-black text-muted-foreground uppercase tracking-[0.2em] mb-6 flex items-center gap-2">
            <Gauge className="w-4 h-4 text-primary" /> Dados de Entrada
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-6">
            <div className="p-4 bg-secondary/30 rounded-2xl border border-border/50">
              <p className="text-[10px] font-black text-muted-foreground uppercase mb-1">Data e Hora</p>
              <p className="text-sm font-bold text-foreground">
                {checkIn ? format(parseISO(checkIn.dataEntrada), "dd/MM/yyyy 'às' HH:mm") : '---'}
              </p>
            </div>
            <div className="p-4 bg-secondary/30 rounded-2xl border border-border/50">
              <p className="text-[10px] font-black text-muted-foreground uppercase mb-1">KM de Entrada</p>
              <div className="flex items-center gap-2">
                <Gauge className="w-3.5 h-3.5 text-primary" />
                <p className="text-sm font-black font-mono text-foreground">
                  {checkIn?.kmEntrada?.toLocaleString() || '---'} KM
                </p>
              </div>
            </div>
            <div className="p-4 bg-secondary/30 rounded-2xl border border-border/50">
              <p className="text-[10px] font-black text-muted-foreground uppercase mb-1">Combustível</p>
              <div className="flex items-center gap-2">
                <Fuel className="w-3.5 h-3.5 text-primary" />
                <div className="flex-1 h-2 bg-secondary rounded-full overflow-hidden">
                  <div className="h-full bg-primary" style={{ width: `${checkIn?.nivelCombustivel || 0}%` }} />
                </div>
                <span className="text-[10px] font-black text-foreground">{checkIn?.nivelCombustivel || 0}%</span>
              </div>
            </div>
          </div>
          <div className="mt-6 space-y-2">
            <label className="text-[10px] font-black text-muted-foreground uppercase tracking-widest ml-1">Relato do Cliente (O que ele sente?)</label>
            <div className="p-4 bg-orange-500/[0.03] border border-orange-500/10 rounded-2xl italic text-sm text-muted-foreground leading-relaxed">
              "{checkIn?.descricaoProblema || 'Nenhum relato registrado no momento do check-in.'}"
            </div>
          </div>
        </div>

        <div className="bg-card border border-border rounded-[2.5rem] p-8 shadow-sm">
          <h3 className="text-xs font-black text-muted-foreground uppercase tracking-[0.2em] mb-6 flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-primary" /> Checklist de Inspeção
          </h3>
          <div className="space-y-6">
            <div className="space-y-3">
              <p className="text-[10px] font-black text-muted-foreground uppercase flex items-center gap-2">
                <Stethoscope className="w-3 h-3" /> Sintomas Relatados
              </p>
              <div className="flex flex-wrap gap-2">
                {checkIn?.sintomasRelatados && checkIn.sintomasRelatados.length > 0 ? (
                  checkIn.sintomasRelatados.map(s => (
                    <span key={s} className="px-3 py-1.5 bg-primary/5 border border-primary/20 text-primary text-[10px] font-black uppercase rounded-lg">
                      {sintomaLabels[s] || s}
                    </span>
                  ))
                ) : (
                  <p className="text-[10px] text-muted-foreground italic">Nenhum sintoma específico selecionado.</p>
                )}
              </div>
            </div>
            <div className="space-y-3">
              <p className="text-[10px] font-black text-muted-foreground uppercase flex items-center gap-2">
                <AlertCircle className="w-3 h-3" /> Avarias de Lataria/Vidros
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {checkIn?.danosExistentes && checkIn.danosExistentes.length > 0 ? (
                  checkIn.danosExistentes.map((d, i) => (
                    <div key={i} className="flex items-center gap-3 p-3 bg-secondary/30 rounded-xl border border-border/50">
                      <div className="w-2 h-2 rounded-full bg-status-danger" />
                      <div className="flex-1 min-w-0">
                        <p className="text-xs font-bold text-foreground truncate">
                          {danoLabels[d.tipo]?.split(' ')[0] || d.tipo} na parte {areaLabels[d.area] || d.area}
                        </p>
                        {d.descricao && <p className="text-[9px] text-muted-foreground truncate">{d.descricao}</p>}
                      </div>
                    </div>
                  ))
                ) : (
                  <div className="col-span-full py-4 text-center border-2 border-dashed border-border/50 rounded-2xl">
                    <p className="text-[10px] font-black text-muted-foreground/40 uppercase">Nenhuma avaria externa registrada</p>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>

      <div className="lg:col-span-4 space-y-6">
        <div className="bg-card border border-border rounded-[2rem] p-6 shadow-sm">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-xs font-black text-foreground uppercase tracking-widest flex items-center gap-2">
              <ImageIcon className="w-4 h-4 text-primary" /> Galeria de Entrada
            </h3>
            <span className="text-[10px] font-black text-muted-foreground bg-secondary px-2 py-0.5 rounded-full">
              {checkIn?.fotos?.length || 0} fotos
            </span>
          </div>
          <div className="grid grid-cols-2 gap-2">
            {checkIn?.fotos && checkIn.fotos.length > 0 ? (
              checkIn.fotos.map((foto, idx) => (
                <div key={idx} className="aspect-square rounded-2xl overflow-hidden border border-border group relative cursor-pointer">
                  <img src={foto} alt={`Entrada ${idx}`} className="w-full h-full object-cover transition-transform group-hover:scale-110" />
                  <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                    <Search className="w-5 h-5 text-white" />
                  </div>
                </div>
              ))
            ) : (
              <div className="col-span-2 py-12 flex flex-col items-center justify-center border-2 border-dashed border-border rounded-[2rem] opacity-30">
                <Camera className="w-8 h-8 mb-2" />
                <p className="text-[9px] font-black uppercase">Sem fotos</p>
              </div>
            )}
          </div>
        </div>

        <div className="bg-primary text-white rounded-[2rem] p-8 shadow-lg shadow-primary/20 relative overflow-hidden">
          <div className="absolute -right-4 -top-4 w-24 h-24 bg-white/10 rounded-full blur-2xl" />
          <p className="text-[10px] font-black uppercase tracking-[0.2em] opacity-80 mb-2">Resumo do Orçamento</p>
          <h4 className="text-3xl font-black font-mono">R$ {totalOS.toFixed(2)}</h4>
          <div className="mt-6 pt-6 border-t border-white/20 space-y-3">
            <div className="flex justify-between items-center text-[10px] font-bold">
              <span className="opacity-70">Aprovação Cliente:</span>
              <span className={`px-2 py-0.5 rounded-md ${selectedOS.aprovadoPeloCliente ? 'bg-white text-primary' : 'bg-black/20 text-white'}`}>
                {selectedOS.aprovadoPeloCliente ? 'APROVADO' : 'PENDENTE'}
              </span>
            </div>
          </div>
          <button onClick={onNavigateToCotacao} className="w-full mt-6 py-3 bg-white text-primary rounded-xl text-[10px] font-black uppercase tracking-widest hover:bg-opacity-90 transition-all shadow-lg">
            Gerenciar Orçamento
          </button>
        </div>
      </div>
    </div>
  );
}
