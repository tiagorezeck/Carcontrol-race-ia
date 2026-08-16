import { 
  ClipboardCheck, Plus, Search, FileText, ShieldCheck, 
  Hammer, ChevronRight 
} from 'lucide-react';
import type { OrdemServico, Cliente, Carro, WorkflowStage } from '@/types/mecanicaflow';

interface OSListViewProps {
  busca: string;
  setBusca: (val: string) => void;
  setShowCheckIn: (val: boolean) => void;
  ordensList: OrdemServico[];
  clientes: Cliente[];
  carros: Carro[];
  workflowStages: WorkflowStage[];
  onSelectOS: (osId: string) => void;
}

export function OSListView({
  busca,
  setBusca,
  setShowCheckIn,
  ordensList,
  clientes,
  carros,
  workflowStages,
  onSelectOS,
}: OSListViewProps) {
  return (
    <div className="max-w-6xl mx-auto">
      <div className="flex items-center justify-between mb-8">
        <div className="flex items-center gap-3">
          <div className="p-2.5 bg-primary/10 rounded-xl">
            <ClipboardCheck className="w-6 h-6 text-primary" />
          </div>
          <div>
            <h1 className="text-xl font-black text-foreground">Ordens de Serviço</h1>
            <p className="text-sm text-muted-foreground">Gestão de pátio unificada</p>
          </div>
        </div>
        <button 
          onClick={() => setShowCheckIn(true)} 
          className="flex items-center gap-2 px-8 py-3 bg-primary text-white rounded-xl font-black text-xs uppercase tracking-widest shadow-xl shadow-primary/20 transition-all hover:opacity-90"
        >
          <Plus className="w-5 h-5" /> Novo Check-in
        </button>
      </div>

      <div className="relative mb-6">
        <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-muted-foreground" />
        <input 
          type="text" 
          placeholder="Pesquisar OS..." 
          value={busca} 
          onChange={e => setBusca(e.target.value)} 
          className="w-full pl-12 pr-4 py-4 bg-card border border-border rounded-2xl text-sm font-bold outline-none focus:ring-2 focus:ring-primary/20 transition-all" 
        />
      </div>

      <div className="grid grid-cols-1 gap-3">
        {ordensList.map(os => {
          const cliente = clientes.find(c => c.id === os.clienteId);
          const carro = carros.find(c => c.id === os.carroId);
          const stage = workflowStages.find(s => s.id === os.statusId);
          const currentTipo = os.tipoOS || 'normal';
          
          return (
            <div 
              key={os.id} 
              onClick={() => onSelectOS(os.id)} 
              className="bg-card border border-border rounded-2xl p-5 flex items-center gap-5 hover:border-primary/40 transition-all cursor-pointer group shadow-sm hover:shadow-md"
            >
              <div className={`w-14 h-14 rounded-2xl flex items-center justify-center transition-colors shadow-sm ${
                currentTipo === 'normal' ? 'bg-secondary text-muted-foreground group-hover:text-primary' :
                currentTipo === 'garantia' ? 'bg-status-warning text-white' :
                'bg-status-danger text-white'
              }`}>
                {currentTipo === 'normal' ? <FileText className="w-7 h-7" /> : 
                 currentTipo === 'garantia' ? <ShieldCheck className="w-7 h-7" /> : 
                 <Hammer className="w-7 h-7" />}
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 mb-1.5">
                  <span className="text-xs font-black text-foreground">OS #{String(os.numero).padStart(4, '0')}</span>
                  <div className={`px-2.5 py-0.5 rounded-lg bg-${stage?.color}/10 text-${stage?.color} text-[8px] font-black uppercase`}>
                    {stage?.label}
                  </div>
                  {currentTipo !== 'normal' && (
                    <div className={`flex items-center gap-1 px-2 py-0.5 rounded text-white text-[7px] font-black uppercase ${currentTipo === 'garantia' ? 'bg-status-warning' : 'bg-status-danger'}`}>
                      {currentTipo === 'garantia' ? <ShieldCheck className="w-2.5 h-2.5" /> : <Hammer className="w-2.5 h-2.5" />}
                      {currentTipo}
                    </div>
                  )}
                </div>
                <h3 className="font-bold text-foreground truncate text-base">{cliente?.nome || 'Consumidor'}</h3>
                <p className="text-[10px] font-black uppercase text-primary font-mono">{carro?.placa || '---'}</p>
              </div>
              <ChevronRight className="w-5 h-5 text-muted-foreground group-hover:translate-x-1 transition-transform" />
            </div>
          );
        })}
        {ordensList.length === 0 && (
          <div className="p-12 text-center text-muted-foreground italic bg-card border border-border rounded-2xl">
            Nenhuma Ordem de Serviço encontrada.
          </div>
        )}
      </div>
    </div>
  );
}
