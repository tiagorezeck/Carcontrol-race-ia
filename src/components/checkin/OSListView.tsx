import { useState, useMemo } from 'react';
import { 
  ClipboardCheck, Plus, Search, FileText, ShieldCheck, 
  Hammer, ChevronRight, Ban, Archive, CheckCircle2, Zap 
} from 'lucide-react';
import type { OrdemServico, Cliente, Carro, WorkflowStage } from '@/types/mecanicaflow';

interface OSListViewProps {
  busca: string;
  setBusca: (val: string) => void;
  setShowCheckIn: (val: boolean) => void;
  onOpenNovaCotacaoAvulsa?: () => void;
  onViewCotacoesAvulsas?: () => void;
  activeView?: 'os' | 'cotacoes_avulsas';
  setActiveView?: (view: 'os' | 'cotacoes_avulsas') => void;
  cotacoesAvulsasCount?: number;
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
  onOpenNovaCotacaoAvulsa,
  onViewCotacoesAvulsas,
  activeView = 'os',
  setActiveView,
  cotacoesAvulsasCount = 0,
  ordensList,
  clientes,
  carros,
  workflowStages,
  onSelectOS,
}: OSListViewProps) {
  const [filterScope, setFilterScope] = useState<'todas' | 'producao' | 'finalizadas' | 'canceladas' | 'excluidas'>('producao');

  const counts = useMemo(() => {
    let producao = 0;
    let finalizadas = 0;
    let canceladas = 0;
    let excluidas = 0;
    const todas = ordensList.length;

    ordensList.forEach(os => {
      if (os.excluida) {
        excluidas++;
      } else if (os.cancelada || os.statusId === 'wf_cancelado') {
        canceladas++;
      } else if (os.statusId === 'wf_finalizado' || os.statusId === 'st6') {
        finalizadas++;
      } else {
        producao++;
      }
    });

    return { producao, finalizadas, canceladas, excluidas, todas };
  }, [ordensList]);

  const filteredList = useMemo(() => {
    return ordensList.filter(os => {
      const isExcluida = !!os.excluida;
      const isCancelada = !!os.cancelada || os.statusId === 'wf_cancelado';
      const isFinalizada = !isExcluida && !isCancelada && (os.statusId === 'wf_finalizado' || os.statusId === 'st6');
      const isEmProducao = !isExcluida && !isCancelada && !isFinalizada;

      if (filterScope === 'producao') return isEmProducao;
      if (filterScope === 'finalizadas') return isFinalizada;
      if (filterScope === 'canceladas') return isCancelada && !isExcluida;
      if (filterScope === 'excluidas') return isExcluida;
      return true;
    }).sort((a, b) => (b.numero || 0) - (a.numero || 0));
  }, [ordensList, filterScope]);

  return (
    <div className="max-w-6xl mx-auto">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
        <div className="flex items-center gap-3">
          <div className="p-2.5 bg-primary/10 rounded-xl">
            <ClipboardCheck className="w-6 h-6 text-primary" />
          </div>
          <div>
            <h1 className="text-xl font-black text-foreground">Ordens de Serviço & Cotações</h1>
            <p className="text-xs text-muted-foreground">Gestão de pátio, O.S. e orçamentos rápidos (CA#)</p>
          </div>
        </div>

        <div className="flex items-center flex-wrap gap-2.5">
          {onOpenNovaCotacaoAvulsa && (
            <button 
              onClick={onOpenNovaCotacaoAvulsa} 
              className="flex items-center gap-2 px-4 py-2.5 bg-amber-500 hover:bg-amber-600 text-white rounded-xl font-black text-xs uppercase tracking-widest shadow-lg shadow-amber-500/20 transition-all hover:scale-105 active:scale-95"
              title="Criar orçamento rápido para cliente que quer planejar a execução"
            >
              <Zap className="w-4 h-4 fill-white" />
              + Cotação Rápida (CA)
            </button>
          )}

          <button 
            onClick={() => setShowCheckIn(true)} 
            className="flex items-center gap-2 px-5 py-2.5 bg-primary text-white rounded-xl font-black text-xs uppercase tracking-widest shadow-xl shadow-primary/20 transition-all hover:opacity-90 active:scale-95"
          >
            <Plus className="w-4 h-4" /> Novo Check-in
          </button>
        </div>
      </div>

      {/* Seletor Principal: Ordens de Serviço (OS) vs Cotações Rápidas (CA) */}
      {setActiveView && (
        <div className="flex items-center gap-2 mb-5 p-1 bg-secondary/60 rounded-2xl border border-border w-fit">
          <button
            onClick={() => setActiveView('os')}
            className={`px-4 py-2 rounded-xl text-xs font-black transition-all flex items-center gap-2 ${
              activeView === 'os'
                ? 'bg-card text-foreground shadow-sm'
                : 'text-muted-foreground hover:text-foreground'
            }`}
          >
            <ClipboardCheck className="w-4 h-4 text-primary" />
            <span>Ordens de Serviço (OS)</span>
            <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-secondary text-foreground">
              {counts.todas}
            </span>
          </button>

          <button
            onClick={() => setActiveView('cotacoes_avulsas')}
            className={`px-4 py-2 rounded-xl text-xs font-black transition-all flex items-center gap-2 ${
              activeView === 'cotacoes_avulsas'
                ? 'bg-card text-foreground shadow-sm'
                : 'text-muted-foreground hover:text-foreground'
            }`}
          >
            <Zap className="w-4 h-4 text-amber-500 fill-amber-500" />
            <span>Cotações Rápidas (CA#)</span>
            <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20">
              {cotacoesAvulsasCount}
            </span>
          </button>
        </div>
      )}

      {/* Conteúdo da Lista de Ordens de Serviço (somente quando activeView === 'os') */}
      {activeView === 'os' && (
        <>
          {/* Tabs de Filtro Rápido */}
          <div className="flex flex-wrap items-center gap-2 mb-4">
            <button
              onClick={() => setFilterScope('producao')}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-black transition-all flex items-center gap-1.5 ${
                filterScope === 'producao' ? 'bg-primary text-white shadow-sm' : 'bg-secondary text-muted-foreground hover:text-foreground'
              }`}
            >
              <span>Em Produção</span>
              <span className="px-1.5 py-0.2 text-[10px] rounded-full bg-white/20 font-mono font-bold">{counts.producao}</span>
            </button>

            <button
              onClick={() => setFilterScope('finalizadas')}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-black transition-all flex items-center gap-1.5 ${
                filterScope === 'finalizadas' ? 'bg-teal-600 text-white shadow-sm' : 'bg-secondary text-muted-foreground hover:text-foreground'
              }`}
            >
              <CheckCircle2 className="w-3.5 h-3.5" />
              <span>Finalizadas</span>
              <span className="px-1.5 py-0.2 text-[10px] rounded-full bg-white/20 font-mono font-bold">{counts.finalizadas}</span>
            </button>

            <button
              onClick={() => setFilterScope('canceladas')}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-black transition-all flex items-center gap-1.5 ${
                filterScope === 'canceladas' ? 'bg-rose-600 text-white shadow-sm' : 'bg-secondary text-muted-foreground hover:text-foreground'
              }`}
            >
              <Ban className="w-3.5 h-3.5" />
              <span>Canceladas</span>
              <span className="px-1.5 py-0.2 text-[10px] rounded-full bg-white/20 font-mono font-bold">{counts.canceladas}</span>
            </button>

            <button
              onClick={() => setFilterScope('excluidas')}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-black transition-all flex items-center gap-1.5 ${
                filterScope === 'excluidas' ? 'bg-zinc-700 text-white shadow-sm' : 'bg-secondary text-muted-foreground hover:text-foreground'
              }`}
            >
              <Archive className="w-3.5 h-3.5" />
              <span>Excluídas / Arquivo</span>
              <span className="px-1.5 py-0.2 text-[10px] rounded-full bg-white/20 font-mono font-bold">{counts.excluidas}</span>
            </button>

            <button
              onClick={() => setFilterScope('todas')}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-black transition-all flex items-center gap-1.5 ${
                filterScope === 'todas' ? 'bg-indigo-600 text-white shadow-sm' : 'bg-secondary text-muted-foreground hover:text-foreground'
              }`}
            >
              <span>Todas ({counts.todas})</span>
            </button>
          </div>

          <div className="relative mb-4">
            <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
            <input 
              type="text" 
              placeholder="Pesquisar por número da O.S, cliente, modelo do veículo ou placa..." 
              value={busca} 
              onChange={e => setBusca(e.target.value)} 
              className="w-full pl-11 pr-4 py-3 bg-card border border-border rounded-xl text-xs font-bold outline-none focus:ring-2 focus:ring-primary/20 transition-all placeholder:text-muted-foreground" 
            />
          </div>

          <div className="grid grid-cols-1 gap-2.5">
            {filteredList.map(os => {
              const cliente = clientes.find(c => c.id === os.clienteId);
              const carro = carros.find(c => c.id === os.carroId);
              const stage = workflowStages.find(s => s.id === os.statusId);
              const currentTipo = os.tipoOS || 'normal';
              const isExcluida = !!os.excluida;
              const isCancelada = !!os.cancelada || os.statusId === 'wf_cancelado';
              const isFinalizada = !isExcluida && !isCancelada && (os.statusId === 'wf_finalizado' || os.statusId === 'st6');
              
              return (
                <div 
                  key={os.id} 
                  onClick={() => onSelectOS(os.id)} 
                  className={`bg-card border border-border rounded-xl p-4 flex items-center gap-4 hover:border-primary/40 transition-all cursor-pointer group shadow-2xs hover:shadow-xs ${
                    isExcluida ? 'opacity-70 bg-zinc-500/5' : isCancelada ? 'opacity-85 bg-rose-500/5' : ''
                  }`}
                >
                  <div className={`w-12 h-12 rounded-xl flex items-center justify-center transition-colors shadow-2xs shrink-0 ${
                    isExcluida ? 'bg-zinc-700 text-white' :
                    isCancelada ? 'bg-rose-500 text-white' :
                    isFinalizada ? 'bg-teal-600 text-white' :
                    currentTipo === 'normal' ? 'bg-secondary text-muted-foreground group-hover:text-primary' :
                    currentTipo === 'garantia' ? 'bg-status-warning text-white' :
                    'bg-status-danger text-white'
                  }`}>
                    {isExcluida ? <Archive className="w-5 h-5" /> :
                     isCancelada ? <Ban className="w-5 h-5" /> :
                     isFinalizada ? <CheckCircle2 className="w-5 h-5" /> :
                     currentTipo === 'normal' ? <FileText className="w-5 h-5" /> : 
                     currentTipo === 'garantia' ? <ShieldCheck className="w-5 h-5" /> : 
                     <Hammer className="w-5 h-5" />}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 mb-1">
                      <span className="text-xs font-black text-foreground font-mono">OS #{String(os.numero || 0).padStart(4, '0')}</span>
                      
                      {isExcluida ? (
                        <div className="px-2 py-0.5 rounded-md bg-zinc-500/20 text-zinc-400 text-[8px] font-black uppercase">
                          Excluída / Arquivada
                        </div>
                      ) : isCancelada ? (
                        <div className="px-2 py-0.5 rounded-md bg-rose-500/20 text-rose-500 text-[8px] font-black uppercase">
                          Cancelada
                        </div>
                      ) : isFinalizada ? (
                        <div className="px-2 py-0.5 rounded-md bg-teal-500/20 text-teal-600 dark:text-teal-400 text-[8px] font-black uppercase">
                          Finalizada
                        </div>
                      ) : (
                        <div className={`px-2 py-0.5 rounded-md bg-${stage?.color || 'primary'}/10 text-${stage?.color || 'primary'} text-[8px] font-black uppercase`}>
                          {stage?.label || 'Em Produção'}
                        </div>
                      )}

                      {currentTipo !== 'normal' && !isExcluida && !isCancelada && (
                        <div className={`flex items-center gap-1 px-1.5 py-0.5 rounded text-white text-[7px] font-black uppercase ${currentTipo === 'garantia' ? 'bg-status-warning' : 'bg-status-danger'}`}>
                          {currentTipo === 'garantia' ? <ShieldCheck className="w-2.5 h-2.5" /> : <Hammer className="w-2.5 h-2.5" />}
                          {currentTipo}
                        </div>
                      )}
                    </div>
                    <h3 className="font-bold text-foreground truncate text-sm">{cliente?.nome || 'Consumidor'}</h3>
                    <p className="text-[10px] font-black uppercase text-primary font-mono">{carro?.marca || ''} {carro?.modelo || ''} • {carro?.placa || '---'}</p>
                  </div>
                  <ChevronRight className="w-4 h-4 text-muted-foreground group-hover:translate-x-1 transition-transform shrink-0" />
                </div>
              );
            })}
            {filteredList.length === 0 && (
              <div className="p-8 text-center text-muted-foreground italic bg-card border border-border rounded-xl text-xs">
                Nenhuma Ordem de Serviço encontrada nesta categoria.
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
}
