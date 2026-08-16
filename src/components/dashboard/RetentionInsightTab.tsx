"use client";

import { useMemo } from 'react';
import { useApp } from '@/contexts/AppContext';
import { useNavigate } from 'react-router-dom';
import { 
  HeartHandshake, Star, Users, History, 
  MessageSquare
} from 'lucide-react';

export function RetentionInsightTab() {
  const { data } = useApp();
  const navigate = useNavigate();

  const stats = useMemo(() => {
    const totalOS = data.ordensServico.filter(o => o.statusId === 'wf_finalizado');
    const osComNPS = totalOS.filter(o => o.nps && o.nps > 0);
    const promotores = osComNPS.filter(o => o.nps! >= 4).length;
    const detratores = osComNPS.filter(o => o.nps! <= 2).length;
    const npsScore = osComNPS.length > 0 ? ((promotores - detratores) / osComNPS.length) * 100 : 0;
    const clientesUnicos = new Set(data.ordensServico.map(o => o.clienteId)).size;
    const clientesRecorrentes = data.clientes.filter(c => data.ordensServico.filter(o => o.clienteId === c.id).length > 1).length;
    const taxaRetencao = clientesUnicos > 0 ? (clientesRecorrentes / clientesUnicos) * 100 : 0;
    const feedbacks = osComNPS.sort((a, b) => new Date(b.dataFinalizacao!).getTime() - new Date(a.dataFinalizacao!).getTime()).slice(0, 5).map(os => ({ id: os.id, cliente: data.clientes.find(c => c.id === os.clienteId)?.nome || 'Cliente', nps: os.nps, comentario: os.feedbackCliente, data: os.dataFinalizacao }));
    return { npsScore, taxaRetencao, clientesRecorrentes, feedbacks, totalAvaliados: osComNPS.length };
  }, [data]);

  return (
    <div className="space-y-6 animate-in fade-in duration-500">
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="bg-card border border-border rounded-3xl p-8 shadow-sm flex flex-col items-center text-center">
           <p className="text-[10px] font-black text-muted-foreground uppercase tracking-widest mb-4">Satisfação (NPS)</p>
           <div className="w-24 h-24 rounded-full border-8 border-secondary flex items-center justify-center mb-4"><span className={`text-3xl font-black ${stats.npsScore > 50 ? 'text-status-success' : 'text-status-warning'}`}>{Math.round(stats.npsScore)}</span></div>
           <p className="text-[10px] text-muted-foreground mt-2 uppercase font-bold">{stats.totalAvaliados} avaliações</p>
        </div>
        <div className="bg-primary text-white rounded-3xl p-8 shadow-lg shadow-primary/20 flex flex-col justify-between">
           <div className="flex justify-between items-start"><div><p className="text-[10px] font-black uppercase tracking-widest opacity-80 mb-1">Taxa de Retorno</p><h3 className="text-3xl font-black font-mono">{stats.taxaRetencao.toFixed(1)}%</h3></div><History className="w-8 h-8 opacity-40" /></div>
        </div>
      </div>
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-card border border-border rounded-3xl p-8 shadow-sm">
           <h3 className="text-sm font-bold text-foreground flex items-center gap-2 mb-8"><MessageSquare className="w-5 h-5 text-primary" /> Voz do Cliente</h3>
           <div className="space-y-4">{stats.feedbacks.map(f => (<div key={f.id} className="p-4 bg-secondary/30 rounded-2xl border border-border/50"><div className="flex justify-between items-start mb-2"><p className="text-xs font-black text-foreground">{f.cliente}</p><div className="flex gap-0.5">{[1,2,3,4,5].map(s => (<Star key={s} className={`w-3 h-3 ${f.nps! >= s ? 'text-amber-500 fill-current' : 'text-muted-foreground/30'}`} />))}</div></div><p className="text-xs text-muted-foreground italic leading-relaxed">"{f.comentario || 'Sem comentário.'}"</p></div>))}</div>
        </div>
        <div className="bg-card border border-border rounded-3xl p-8 shadow-sm flex flex-col items-center justify-center text-center space-y-4">
           <div className="p-4 bg-primary/10 rounded-full"><Users className="w-10 h-10 text-primary" /></div>
           <div><p className="text-2xl font-black text-foreground">{stats.clientesRecorrentes}</p><p className="text-xs text-muted-foreground uppercase font-bold tracking-widest">Clientes Fiéis</p></div>
           <button onClick={() => navigate('/pos-venda')} className="mt-4 px-6 py-2.5 bg-secondary text-foreground rounded-xl text-[10px] font-black uppercase tracking-widest hover:bg-primary hover:text-white transition-all">Relacionamento Inteligente</button>
        </div>
      </div>
    </div>
  );
}