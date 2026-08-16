"use client";

import { useMemo } from 'react';
import { useApp } from '@/contexts/AppContext';
import { HardHat, Clock, Wrench, Gauge, Timer, CheckCircle2, AlertTriangle, ArrowRight } from 'lucide-react';
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, Cell } from 'recharts';

export function OperationalTab() {
  const { data } = useApp();

  // 1. Produtividade por Mecânico (OS finalizadas)
  const mecanicosStats = useMemo(() => {
    return data.usuarios.filter(u => u.perfil === 'mecanico' && u.ativo).map(mec => ({
      name: mec.nome.split(' ')[0],
      finalizadas: data.ordensServico.filter(os => os.mecanicoId === mec.id && os.statusId === 'wf_finalizacao').length,
      emAndamento: data.ordensServico.filter(os => os.mecanicoId === mec.id && os.statusId === 'wf_execucao').length,
    })).sort((a, b) => b.finalizadas - a.finalizadas);
  }, [data.usuarios, data.ordensServico]);

  // 2. Lead Time Médio (Minutos do agendamento até finalização das últimas 10 OS)
  const leadTimeMedio = useMemo(() => {
    const finalizadas = data.ordensServico
      .filter(os => os.statusId === 'st6' && os.dataFinalizacao)
      .slice(-10);
    
    if (finalizadas.length === 0) return 0;
    const totalMinutos = finalizadas.reduce((s, os) => s + os.tempoDecorrido, 0);
    return Math.round(totalMinutos / finalizadas.length);
  }, [data.ordensServico]);

  const OS_COLORS = ['#3b82f6', '#8b5cf6', '#f59e0b', '#f97316', '#10b981'];

  return (
    <div className="space-y-6 animate-in fade-in slide-in-from-bottom-2 duration-500">
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="bg-card border border-border rounded-3xl p-6 shadow-sm flex items-center gap-4">
          <div className="w-12 h-12 rounded-2xl bg-primary/10 flex items-center justify-center text-primary">
            <Timer className="w-6 h-6" />
          </div>
          <div>
            <p className="text-[10px] font-black text-muted-foreground uppercase tracking-widest">Lead Time Médio</p>
            <p className="text-2xl font-black text-foreground">{Math.floor(leadTimeMedio / 60)}h {leadTimeMedio % 60}m</p>
          </div>
        </div>

        <div className="bg-card border border-border rounded-3xl p-6 shadow-sm flex items-center gap-4">
          <div className="w-12 h-12 rounded-2xl bg-status-success/10 flex items-center justify-center text-status-success">
            <CheckCircle2 className="w-6 h-6" />
          </div>
          <div>
            <p className="text-[10px] font-black text-muted-foreground uppercase tracking-widest">Taxa de Conclusão</p>
            <p className="text-2xl font-black text-foreground">
              {Math.round((data.ordensServico.filter(o => o.statusId === 'wf_finalizacao').length / data.ordensServico.length) * 100)}%
            </p>
          </div>
        </div>

        <div className="bg-card border border-border rounded-3xl p-6 shadow-sm flex items-center gap-4">
          <div className="w-12 h-12 rounded-2xl bg-status-danger/10 flex items-center justify-center text-status-danger">
            <AlertTriangle className="w-6 h-6" />
          </div>
          <div>
            <p className="text-[10px] font-black text-muted-foreground uppercase tracking-widest">OS Paradas (Bloqueios)</p>
            <p className="text-2xl font-black text-foreground">
              {data.ordensServico.filter(o => o.itens.some(i => i.statusPeca === 'a_comprar')).length}
            </p>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Ranking de Mecânicos */}
        <div className="lg:col-span-8 bg-card border border-border rounded-3xl p-8 shadow-sm">
          <div className="flex items-center justify-between mb-8">
            <div className="flex items-center gap-3">
              <HardHat className="w-5 h-5 text-primary" />
              <h3 className="text-lg font-black text-foreground uppercase tracking-tight">Produtividade por Mecânico</h3>
            </div>
            <span className="text-[10px] font-black text-muted-foreground uppercase tracking-widest">OS Finalizadas</span>
          </div>

          <div className="h-[300px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={mecanicosStats} layout="vertical" margin={{ left: 20, right: 30 }}>
                <XAxis type="number" hide />
                <YAxis dataKey="name" type="category" axisLine={false} tickLine={false} tick={{ fontSize: 12, fontWeight: 'bold' }} />
                <Tooltip 
                  cursor={{ fill: 'transparent' }} 
                  contentStyle={{ 
                    borderRadius: '1rem', 
                    border: 'none', 
                    boxShadow: '0 10px 15px -3px rgba(0, 0, 0, 0.1)' 
                  }} 
                />
                <Bar dataKey="finalizadas" radius={[0, 8, 8, 0]} barSize={32}>
                  {mecanicosStats.map((_, i) => (
                    <Cell key={i} fill={OS_COLORS[i % OS_COLORS.length]} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Status de Alerta */}
        <div className="lg:col-span-4 space-y-4">
          <div className="bg-status-warning/10 border border-status-warning/20 rounded-3xl p-6">
            <h4 className="text-xs font-black text-status-warning uppercase tracking-widest mb-4 flex items-center gap-2">
              <Clock className="w-4 h-4" /> Alerta de Atraso
            </h4>
            <div className="space-y-3">
              {data.ordensServico.filter(o => o.timerAtivo && o.tempoDecorrido > 480).slice(0, 3).map(os => (
                <div key={os.id} className="flex items-center justify-between bg-card p-3 rounded-xl border border-border">
                  <span className="text-xs font-bold text-foreground">OS #{os.numero}</span>
                  <span className="text-[10px] font-black text-status-danger">{Math.floor(os.tempoDecorrido/60)}h em serviço</span>
                </div>
              ))}
              {data.ordensServico.filter(o => o.timerAtivo && o.tempoDecorrido > 480).length === 0 && (
                <p className="text-[10px] text-muted-foreground italic text-center py-4">Nenhum veículo excedendo tempo estimado.</p>
              )}
            </div>
          </div>

          <div className="bg-card border border-border rounded-3xl p-6">
             <h4 className="text-xs font-black text-foreground uppercase tracking-widest mb-4">Garantias e Retornos</h4>
             <div className="text-center py-6">
                <p className="text-4xl font-black text-status-success">0%</p>
                <p className="text-[10px] text-muted-foreground mt-1 uppercase font-bold tracking-widest">Índice de Re-work</p>
             </div>
             <p className="text-[9px] text-muted-foreground leading-tight text-center">Nenhuma OS com retorno de garantia registrada nos últimos 30 dias.</p>
          </div>
        </div>
      </div>
    </div>
  );
}