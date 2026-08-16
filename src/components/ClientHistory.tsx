"use client";

import { useApp } from '@/contexts/AppContext';
import type { Cliente } from '@/types/mecanicaflow';
import { 
  User, Car, FileText, Clock, DollarSign, CalendarDays, 
  ArrowLeft, TrendingUp, Trophy, MessageSquare, Phone, 
  MapPin, Mail, ChevronRight, Activity, Calendar
} from 'lucide-react';
import { format, parseISO, differenceInDays } from 'date-fns';
import { ptBR } from 'date-fns/locale';

interface Props {
  cliente: Cliente;
  onClose: () => void;
  onOpenOS: (osId: string) => void;
}

export function ClientHistory({ cliente, onClose, onOpenOS }: Props) {
  const { data } = useApp();

  const carros = data.carros.filter(c => c.clienteId === cliente.id);
  const ordens = data.ordensServico
    .filter(os => os.clienteId === cliente.id)
    .sort((a, b) => new Date(b.dataCriacao).getTime() - new Date(a.dataCriacao).getTime());
  
  const vendas = data.vendas.filter(v => v.clienteId === cliente.id && v.status === 'paga');
  const totalGasto = vendas.reduce((s, v) => s + v.valorTotal, 0);
  const totalOS = ordens.length;
  const osFinalizadas = ordens.filter(os => os.statusId === 'wf_finalizado').length;

  // Cálculos de Inteligência Comercial
  const ultimaOS = ordens[0];
  const recencia = ultimaOS ? differenceInDays(new Date(), parseISO(ultimaOS.dataCriacao)) : null;
  
  const datas = ordens.map(os => new Date(os.dataCriacao).getTime()).sort();
  const frequenciaMedia = datas.length >= 2
    ? Math.round((datas[datas.length - 1] - datas[0]) / (1000 * 60 * 60 * 24 * (datas.length - 1)))
    : 0;

  const openWhatsApp = () => {
    window.open(`https://wa.me/55${cliente.telefone.replace(/\D/g, '')}`, '_blank');
  };

  return (
    <div className="max-w-6xl mx-auto pb-10 animate-in fade-in duration-500">
      <div className="flex items-center justify-between mb-6">
        <button onClick={onClose} className="group flex items-center gap-2 text-sm font-black text-muted-foreground hover:text-primary transition-colors uppercase tracking-widest">
          <div className="p-2 bg-secondary rounded-xl group-hover:bg-primary/10 transition-colors">
            <ArrowLeft className="w-4 h-4" />
          </div>
          Voltar para Lista
        </button>
        
        <div className="flex gap-2">
           <button onClick={openWhatsApp} className="flex items-center gap-2 px-5 py-2.5 bg-status-success text-white rounded-xl font-bold text-xs shadow-lg shadow-status-success/20 hover:opacity-90 transition-all">
             <MessageSquare className="w-4 h-4" /> WhatsApp
           </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* COLUNA ESQUERDA: PERFIL E KPIs */}
        <div className="lg:col-span-4 space-y-6">
          {/* Card Principal de Perfil */}
          <div className="bg-card border border-border rounded-[2.5rem] p-8 shadow-sm relative overflow-hidden">
            <div className="absolute -right-6 -top-6 w-32 h-32 bg-primary/5 rounded-full blur-3xl" />
            
            <div className="flex flex-col items-center text-center">
              <div className="w-24 h-24 rounded-[2rem] bg-primary/10 flex items-center justify-center mb-4 border-2 border-primary/20 shadow-inner">
                <User className="w-10 h-10 text-primary" />
              </div>
              <h1 className="text-2xl font-black text-foreground tracking-tight">{cliente.nome}</h1>
              <div className="flex items-center gap-1.5 px-3 py-1 bg-amber-500/10 text-amber-600 rounded-full border border-amber-500/20 mt-2">
                <Trophy className="w-3.5 h-3.5" />
                <span className="text-[10px] font-black uppercase tracking-wider">{cliente.pontosFidelidade || 0} PONTOS ACUMULADOS</span>
              </div>
            </div>

            <div className="mt-8 space-y-4">
              {cliente.responsavel && (
                <div className="flex items-start gap-4 p-4 bg-primary/10 rounded-2xl border border-primary/20">
                  <User className="w-4 h-4 text-primary shrink-0 mt-0.5" />
                  <div className="flex-1">
                    <p className="text-[10px] font-black text-primary uppercase">Responsável / Contato</p>
                    <p className="text-sm font-bold text-foreground">{cliente.responsavel}</p>
                  </div>
                </div>
              )}
              {cliente.cpfCnpj && (
                <div className="flex items-start gap-4 p-4 bg-secondary/30 rounded-2xl border border-border/50">
                  <FileText className="w-4 h-4 text-primary shrink-0 mt-0.5" />
                  <div className="flex-1">
                    <p className="text-[10px] font-black text-muted-foreground uppercase">{cliente.tipoPessoa === 'pj' ? 'CNPJ' : 'CPF'}</p>
                    <p className="text-sm font-bold text-foreground font-mono">{cliente.cpfCnpj}</p>
                  </div>
                </div>
              )}
              <div className="flex items-start gap-4 p-4 bg-secondary/30 rounded-2xl border border-border/50">
                <Phone className="w-4 h-4 text-primary shrink-0 mt-0.5" />
                <div className="flex-1">
                  <p className="text-[10px] font-black text-muted-foreground uppercase">Telefone Principal</p>
                  <p className="text-sm font-bold text-foreground font-mono">{cliente.telefone}</p>
                </div>
              </div>
              {cliente.email && (
                <div className="flex items-start gap-4 p-4 bg-secondary/30 rounded-2xl border border-border/50">
                  <Mail className="w-4 h-4 text-primary shrink-0 mt-0.5" />
                  <div className="flex-1">
                    <p className="text-[10px] font-black text-muted-foreground uppercase">E-mail</p>
                    <p className="text-sm font-bold text-foreground truncate">{cliente.email}</p>
                  </div>
                </div>
              )}
              {cliente.endereco && (
                <div className="flex items-start gap-4 p-4 bg-secondary/30 rounded-2xl border border-border/50">
                  <MapPin className="w-4 h-4 text-primary shrink-0 mt-0.5" />
                  <div className="flex-1">
                    <p className="text-[10px] font-black text-muted-foreground uppercase">Endereço</p>
                    <p className="text-xs font-medium text-foreground leading-relaxed">{cliente.endereco}</p>
                  </div>
                </div>
              )}
            </div>
            
            <p className="text-center text-[10px] text-muted-foreground mt-6 font-bold uppercase tracking-widest">
              CLIENTE DESDE {cliente.criadoEm ? format(parseISO(cliente.criadoEm), "MMMM 'DE' yyyy", { locale: ptBR }).toUpperCase() : '---'}
            </p>
          </div>

          {/* Widgets de Inteligência */}
          <div className="grid grid-cols-2 gap-4">
            <div className="bg-card border border-border rounded-3xl p-5 shadow-sm">
              <p className="text-[9px] font-black text-muted-foreground uppercase tracking-widest mb-3">Valor Vitalício (LTV)</p>
              <p className="text-xl font-black font-mono text-status-success">R$ {totalGasto.toFixed(2)}</p>
            </div>
            <div className="bg-card border border-border rounded-3xl p-5 shadow-sm">
              <p className="text-[9px] font-black text-muted-foreground uppercase tracking-widest mb-3">Freq. Média</p>
              <p className="text-xl font-black font-mono text-foreground">{frequenciaMedia > 0 ? `${frequenciaMedia} dias` : '---'}</p>
            </div>
          </div>
        </div>

        {/* COLUNA DIREITA: VEÍCULOS E TIMELINE */}
        <div className="lg:col-span-8 space-y-6">
          {/* Veículos Ativos */}
          <div className="bg-card border border-border rounded-[2.5rem] p-8 shadow-sm">
            <div className="flex items-center justify-between mb-6">
              <h2 className="text-sm font-black text-foreground uppercase tracking-widest flex items-center gap-2">
                <Car className="w-5 h-5 text-primary" /> Frota do Cliente
              </h2>
              <span className="text-[10px] font-bold text-muted-foreground">{carros.length} veículo(s) cadastrado(s)</span>
            </div>
            
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {carros.map(car => (
                <div key={car.id} className="group relative flex items-center gap-4 p-5 bg-secondary/30 border border-border/50 rounded-3xl hover:border-primary/30 transition-all cursor-default">
                  <div className="w-14 h-14 rounded-2xl bg-card border border-border flex items-center justify-center group-hover:scale-105 transition-transform">
                    <Car className="w-7 h-7 text-primary" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-black text-foreground truncate">{car.marca} {car.modelo}</p>
                    <div className="flex items-center gap-2 mt-1">
                      <span className="px-2 py-0.5 bg-zinc-200 text-zinc-950 rounded text-[10px] font-black font-mono border border-zinc-400">
                        {car.placa}
                      </span>
                      <span className="text-[10px] text-muted-foreground font-bold uppercase">{car.ano} • {car.km.toLocaleString()} KM</span>
                    </div>
                  </div>
                </div>
              ))}
              {carros.length === 0 && (
                <div className="col-span-full py-10 text-center border-2 border-dashed border-border rounded-3xl opacity-50">
                  <p className="text-xs font-bold text-muted-foreground uppercase">Nenhum veículo vinculado.</p>
                </div>
              )}
            </div>
          </div>

          {/* Histórico de Atendimentos */}
          <div className="bg-card border border-border rounded-[2.5rem] p-8 shadow-sm">
            <div className="flex items-center justify-between mb-8">
              <h2 className="text-sm font-black text-foreground uppercase tracking-widest flex items-center gap-2">
                <TrendingUp className="w-5 h-5 text-primary" /> Histórico de Serviços
              </h2>
              <div className="flex items-center gap-3">
                 <div className="text-right">
                    <p className="text-[9px] font-black text-muted-foreground uppercase">OS Concluídas</p>
                    <p className="text-sm font-black text-foreground">{osFinalizadas} / {totalOS}</p>
                 </div>
                 <Activity className="w-5 h-5 text-muted-foreground/30" />
              </div>
            </div>

            <div className="space-y-4">
              {ordens.map(os => {
                const carro = data.carros.find(c => c.id === os.carroId);
                const total = os.itens.reduce((s, i) => s + i.quantidade * i.valorUnitario, 0);
                const stage = data.workflowStages.find(s => s.id === os.statusId);
                const isFinalizada = os.statusId === 'wf_finalizado';

                return (
                  <button 
                    key={os.id} 
                    onClick={() => onOpenOS(os.id)}
                    className="w-full flex items-center gap-6 p-6 bg-secondary/20 border border-border/50 rounded-[2rem] text-left hover:border-primary/40 hover:bg-card transition-all group shadow-sm hover:shadow-md"
                  >
                    <div className="w-12 h-12 rounded-2xl bg-card border border-border flex items-center justify-center shrink-0 group-hover:bg-primary/10 group-hover:text-primary transition-colors">
                      <FileText className="w-6 h-6" />
                    </div>

                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 mb-1">
                        <span className="text-xs font-black text-foreground">OS #{String(os.numero).padStart(4, '0')}</span>
                        <span className={`status-badge text-[8px] px-2 py-0.5 font-black uppercase tracking-tighter bg-${stage?.color}/10 text-${stage?.color} border border-${stage?.color}/20`}>
                          {stage?.label}
                        </span>
                      </div>
                      <p className="text-[10px] text-muted-foreground font-bold truncate uppercase">
                        {carro?.marca} {carro?.modelo} — <span className="font-mono">{carro?.placa}</span>
                      </p>
                    </div>

                    <div className="text-right shrink-0">
                      <p className="text-xs font-black font-mono text-foreground">R$ {total.toFixed(2)}</p>
                      <div className="flex items-center gap-1.5 justify-end mt-1 text-[10px] text-muted-foreground font-bold">
                        <Calendar className="w-3 h-3" />
                        {format(parseISO(os.dataCriacao), "dd/MM/yy")}
                      </div>
                    </div>

                    <div className="p-2 bg-secondary rounded-xl group-hover:bg-primary group-hover:text-white transition-all ml-2">
                       <ChevronRight className="w-4 h-4" />
                    </div>
                  </button>
                );
              })}
              
              {ordens.length === 0 && (
                <div className="py-20 text-center opacity-40">
                  <Clock className="w-12 h-12 mx-auto mb-4" />
                  <p className="text-xs font-black uppercase tracking-[0.2em]">Sem histórico registrado</p>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}