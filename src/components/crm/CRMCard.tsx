"use client";

import { useApp } from '@/contexts/AppContext';
import { User, MessageSquare, Car, DollarSign, UserCheck, Clock, TrendingUp } from 'lucide-react';
import type { Lead, Oportunidade } from '@/types/mecanicaflow';
import { calculateOSDeadlineStats } from '@/lib/deadlineUtils';
import { format, parseISO } from 'date-fns';

interface CRMCardProps {
  item: Lead | Oportunidade;
  type: 'lead' | 'oportunidade';
  isDragging?: boolean;
  onDragStart: () => void;
  onClick: () => void;
}

export function CRMCard({ item, type, isDragging, onDragStart, onClick }: CRMCardProps) {
  const { data } = useApp();

  // Resolve dados dependendo do tipo
  const clienteNome = type === 'lead' ? (item as Lead).nome : (item as Oportunidade).cliente;
  const telefone = type === 'lead' ? (item as Lead).telefone : '';
  const titulo = type === 'lead' ? (item as Lead).veiculoInteresse : (item as Oportunidade).titulo;
  const valor = type === 'lead' ? (item as Lead).valorEstimado : (item as Oportunidade).valor;
  const vendedor = type === 'lead' ? (item as Lead).vendedorResponsavel : (item as Oportunidade).vendedor;
  
  const clienteId = type === 'lead' ? (item as Lead).clienteId : (item as Oportunidade).clienteId;
  const osId = type === 'oportunidade' ? (item as Oportunidade).osId : undefined;
  const os = osId ? data.ordensServico.find(o => o.id === osId) : data.ordensServico.find(o => o.clienteId === clienteId && o.statusId !== 'wf_finalizado' && o.statusId !== 'wf_cancelado');
  
  const carro = os 
    ? data.carros.find(c => c.id === os.carroId)
    : data.carros.find(c => c.id === (item as Oportunidade).carroId || (clienteId && c.clienteId === clienteId));

  const sla = os ? calculateOSDeadlineStats(os) : null;

  const handleOpenWhatsApp = (e: React.MouseEvent) => {
    e.stopPropagation();
    const phoneToUse = telefone || data.clientes.find(c => c.id === clienteId)?.telefone;
    if (!phoneToUse) return;
    window.open(`https://wa.me/55${phoneToUse.replace(/\D/g, '')}`, '_blank');
  };

  return (
    <div
      draggable
      onDragStart={onDragStart}
      onClick={onClick}
      className={`relative overflow-hidden flex flex-col bg-card border border-border rounded-2xl p-4 transition-all cursor-grab active:cursor-grabbing hover:border-primary/40 hover:shadow-md ${
        isDragging ? 'opacity-50 grayscale scale-95' : ''
      }`}
    >
      {/* Indicador de Tipo/Cor Lateral */}
      <div className={`absolute left-0 top-0 bottom-0 w-1.5 ${type === 'lead' ? 'bg-slate-400' : 'bg-primary'}`} />

      <div className="flex items-center justify-between mb-3 pl-1">
        <div className="flex items-center gap-1.5">
           {type === 'oportunidade' ? (
             <TrendingUp className="w-3 h-3 text-primary" />
           ) : (
             <User className="w-3 h-3 text-muted-foreground" />
           )}
           <span className="text-mono text-[9px] font-black text-foreground/70 uppercase tracking-tighter">
             {os ? `OS #${String(os.numero).padStart(4, '0')}` : 'PROSPECT'}
           </span>
        </div>
        <div className="flex gap-1.5 items-center">
          <button 
            onClick={handleOpenWhatsApp}
            className="p-1.5 bg-status-success/10 text-status-success rounded-lg hover:bg-status-success hover:text-white transition-all"
          >
            <MessageSquare className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      <div className="flex flex-col gap-0.5 mb-4 pl-1">
        <div className="flex items-start justify-between gap-2">
          <h4 className="font-black text-sm text-foreground leading-tight truncate flex-1">
            {titulo || 'Interesse Comercial'}
          </h4>
          {carro?.placa && (
            <span className="px-2 py-1 bg-zinc-200 border border-zinc-300 rounded text-[11px] font-black font-mono text-zinc-950 shadow-sm shrink-0">
              {carro.placa}
            </span>
          )}
        </div>
        <p className="text-[10px] text-muted-foreground font-bold truncate mt-1 uppercase tracking-wider">
          {clienteNome}
        </p>
      </div>

      {/* SLA Progress (Se houver OS vinculada) */}
      {sla && (
        <div className="mb-4 space-y-1.5 pl-1">
          <div className="flex justify-between items-center text-[8px] font-black uppercase tracking-widest">
            <span className={sla.status === 'vencido' ? 'text-status-danger' : sla.status === 'atencao' ? 'text-status-warning' : 'text-muted-foreground'}>
              {sla.status === 'vencido' ? 'ATRASADO' : `PRAZO: ${Math.round(sla.percentualConsumido)}%`}
            </span>
          </div>
          <div className="h-1 bg-secondary rounded-full overflow-hidden">
            <div 
              className={`h-full transition-all duration-500 ${
                sla.status === 'vencido' ? 'bg-status-danger' : 
                sla.status === 'atencao' ? 'bg-status-warning animate-pulse' : 
                'bg-status-success'
              }`}
              style={{ width: `${Math.min(sla.percentualConsumido, 100)}%` }}
            />
          </div>
        </div>
      )}

      <div className="flex flex-wrap items-center gap-2 mt-auto pl-1">
        <div className="flex items-center gap-1.5 bg-secondary/50 px-2 py-1 rounded-lg border border-border/50">
          <UserCheck className="w-3 h-3 text-primary" />
          <span className="text-[9px] font-black text-foreground uppercase">
            {vendedor ? vendedor.split(' ')[0] : 'LIVRE'}
          </span>
        </div>
        
        <div className="flex items-center gap-1 ml-auto">
          <DollarSign className="w-3 h-3 text-status-success" />
          <span className="text-[11px] font-black font-mono text-status-success">
            {valor ? valor.toLocaleString('pt-BR', { minimumFractionDigits: 2 }) : '0,00'}
          </span>
        </div>
      </div>
    </div>
  );
}