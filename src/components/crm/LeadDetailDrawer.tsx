"use client";

import { useApp } from '@/contexts/AppContext';
import { 
  X, User, Car, FileText, Phone, MessageSquare, 
  Clock, ShieldCheck,
  CheckCircle2, Receipt,
  ExternalLink
} from 'lucide-react';
import { Sheet, SheetContent } from '@/components/ui/sheet';
import type { Lead, Oportunidade } from '@/types/mecanicaflow';
import { format, parseISO, isValid } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
import { useAutomation } from '@/hooks/useAutomation';

interface LeadDetailDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  item: Lead | Oportunidade | null;
  type: 'lead' | 'oportunidade';
}

export function LeadDetailDrawer({ isOpen, onClose, item, type }: LeadDetailDrawerProps) {
  const { data, setData } = useApp();
  const { processAutomation } = useAutomation();
  const navigate = useNavigate();

  if (!item) return null;

  const clienteId = type === 'lead' ? (item as Lead).clienteId : (item as Oportunidade).clienteId;
  const osId = type === 'oportunidade' ? (item as Oportunidade).osId : undefined;
  
  const cliente = data.clientes.find(c => c.id === clienteId);
  const os = data.ordensServico.find(o => o.id === osId || (clienteId && o.clienteId === clienteId && o.statusId !== 'wf_finalizado'));
  const carro = os ? data.carros.find(c => c.id === os.carroId) : data.carros.find(c => c.id === (item as Oportunidade).carroId);

  const openWhatsApp = () => {
    const phone = cliente?.telefone || (type === 'lead' ? (item as Lead).telefone : '');
    if (!phone) return;
    window.open(`https://wa.me/55${phone.replace(/\D/g, '')}`, '_blank');
  };

  const safeFormat = (dateStr?: string, fmt: string = "dd/MM HH:mm") => {
    if (!dateStr) return '---';
    try {
      const date = parseISO(dateStr);
      if (!isValid(date)) return '---';
      return format(date, fmt, { locale: ptBR });
    } catch (e) {
      return '---';
    }
  };

  const aprovarOrcamento = () => {
    if (!os) return;

    setData(prev => {
      const stageId = 'crm_aprovacao';
      const updatedOS = prev.ordensServico.map(o => 
        o.id === os.id ? { ...o, aprovadoPeloCliente: true } : o
      );
      const updatedOpts = prev.oportunidades.map(o => {
        if (o.id === item.id) {
          const newEvent = { id: crypto.randomUUID(), tipo: 'status' as const, titulo: 'Aprovado', descricao: 'Aprovação comercial.', data: new Date().toISOString() };
          return { ...o, status: stageId, timeline: [...(o.timeline || []), newEvent] };
        }
        return o;
      });
      const tempState = { ...prev, ordensServico: updatedOS, oportunidades: updatedOpts };
      return processAutomation(tempState, 'crm_stage_changed', { optId: item.id, stageId });
    });
    toast.success("Orçamento Aprovado!");
  };

  const timelineItems = (item.timeline || []) as Array<{ id: string; tipo: string; titulo: string; descricao?: string; data: string; usuario?: string }>;

  return (
    <Sheet open={isOpen} onOpenChange={onClose}>
      <SheetContent className="w-full sm:max-w-xl p-0 overflow-y-auto bg-background border-l border-border">
        <div className="sticky top-0 z-20 bg-card border-b border-border p-6 flex items-center justify-between">
           <div className="flex items-center gap-4">
              <div className="w-12 h-12 rounded-2xl bg-primary/10 flex items-center justify-center text-primary">{type === 'lead' ? <User className="w-6 h-6" /> : <ShieldCheck className="w-6 h-6" />}</div>
              <div><h2 className="text-lg font-black text-foreground uppercase">Central do {type === 'lead' ? 'Lead' : 'Negócio'}</h2><p className="text-[10px] text-muted-foreground font-black uppercase">Gestão e Aprovação</p></div>
           </div>
           <button onClick={onClose} className="p-2 hover:bg-secondary rounded-xl transition-colors"><X className="w-5 h-5" /></button>
        </div>
        <div className="p-6 space-y-8">
           {os && !os.aprovadoPeloCliente && os.itens.length > 0 && (
             <section className="animate-in slide-in-from-top-4 duration-500">
                <div className="bg-orange-500/5 border-2 border-orange-500/20 rounded-[2.5rem] p-6 space-y-6">
                   <div className="flex items-center gap-3"><div className="p-2 bg-orange-500 text-white rounded-xl shadow-md"><Receipt className="w-5 h-5" /></div><div><h3 className="text-sm font-black text-foreground uppercase">Aprovação Pendente</h3></div></div>
                   <div className="bg-card/50 rounded-2xl border border-orange-200 overflow-hidden"><table className="w-full text-[10px]"><thead className="bg-secondary/30"><tr><th className="p-3 text-left">Item</th><th className="p-3 text-right">Subtotal</th></tr></thead><tbody className="divide-y divide-orange-100">{os.itens.map(it => (<tr key={it.id}><td className="p-3"><p className="font-bold text-foreground">{it.descricao}</p></td><td className="p-3 text-right font-black">R$ {(it.quantidade * it.valorUnitario).toFixed(2)}</td></tr>))}</tbody></table></div>
                   <button onClick={aprovarOrcamento} className="w-full py-4 bg-emerald-600 text-white rounded-2xl font-black text-xs uppercase shadow-xl hover:scale-[1.02] active:scale-95 transition-all flex items-center justify-center gap-2"><CheckCircle2 className="w-5 h-5" /> AUTORIZAR SERVIÇO</button>
                </div>
             </section>
           )}
           <section className="space-y-4">
              <div className="flex items-center justify-between"><h3 className="text-xs font-black text-muted-foreground uppercase tracking-widest flex items-center gap-2"><User className="w-3.5 h-3.5" /> Cliente</h3><button onClick={() => navigate(`/cadastros?clientId=${clienteId}`)} className="text-[10px] font-black text-primary hover:underline uppercase flex items-center gap-1">Ver Perfil <ExternalLink className="w-3 h-3" /></button></div>
              <div className="p-5 bg-card border border-border rounded-3xl flex justify-between items-start"><div><p className="text-lg font-black text-foreground">{cliente?.nome || (item as Lead).nome}</p><p className="text-sm text-muted-foreground flex items-center gap-2 mt-1"><Phone className="w-3.5 h-3.5" /> {cliente?.telefone || (item as Lead).telefone}</p></div><button onClick={openWhatsApp} className="p-3 bg-status-success/10 text-status-success rounded-2xl hover:bg-status-success hover:text-white transition-all"><MessageSquare className="w-5 h-5" /></button></div>
           </section>
           <section className="space-y-4"><h3 className="text-xs font-black text-muted-foreground uppercase flex items-center gap-2"><Car className="w-3.5 h-3.5" /> Veículo</h3><div className="p-5 bg-secondary/30 border border-border rounded-3xl flex items-center gap-4"><div className="w-16 h-16 rounded-2xl bg-card border border-border flex items-center justify-center"><Car className="w-8 h-8 text-primary" /></div><div className="flex-1 min-w-0"><p className="text-sm font-black text-foreground truncate">{carro ? `${carro.marca} ${carro.modelo}` : '---'}</p><div className="mt-1"><span className="px-2 py-0.5 bg-zinc-200 text-zinc-950 rounded text-[10px] font-black font-mono border border-zinc-400">{carro?.placa || '---'}</span></div></div></div></section>
           <section className="space-y-4"><h3 className="text-xs font-black text-muted-foreground uppercase flex items-center gap-2"><Clock className="w-3.5 h-3.5" /> Linha do Tempo</h3><div className="relative pl-6 space-y-6 before:absolute before:left-2 before:top-2 before:bottom-2 before:w-0.5 before:bg-border"><div className="relative"><div className="absolute -left-6 top-1.5 w-3 h-3 rounded-full bg-primary ring-4 ring-background" /><div className="space-y-0.5"><p className="text-xs font-black text-foreground">Lead Capturado</p><p className="text-[10px] text-muted-foreground">{safeFormat(item.dataCriacao)}</p></div></div>
                 {timelineItems.map((evt) => (
                   <div key={evt.id} className="relative"><div className="absolute -left-6 top-1.5 w-3 h-3 rounded-full bg-border ring-4 ring-background" /><div className="space-y-0.5"><p className="text-xs font-black text-foreground">{evt.titulo}</p>{evt.descricao && <p className="text-[11px] text-muted-foreground">{evt.descricao}</p>}<p className="text-[9px] text-muted-foreground font-bold uppercase mt-1">{safeFormat(evt.data)} • {evt.usuario || 'Sistema'}</p></div></div>
                 ))}
              </div>
           </section>
        </div>
        <div className="sticky bottom-0 z-20 bg-card border-t border-border p-6"><button onClick={openWhatsApp} className="w-full py-4 bg-primary text-white rounded-2xl font-black text-xs uppercase tracking-widest shadow-lg shadow-primary/20 hover:scale-[1.02] active:scale-95 transition-all flex items-center justify-center gap-3"><MessageSquare className="w-5 h-5" /> Continuar via WhatsApp</button></div>
      </SheetContent>
    </Sheet>
  );
}