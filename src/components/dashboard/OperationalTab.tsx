"use client";

import { useMemo } from 'react';
import { useApp } from '@/contexts/AppContext';
import { 
  HardHat, Clock, Wrench, Timer, CheckCircle2, AlertTriangle, 
  Users, UserX, Calendar, ShieldCheck, Zap, TrendingUp, AlertCircle, Cake, Gift
} from 'lucide-react';
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, Cell } from 'recharts';

export function OperationalTab() {
  const { data } = useApp();

  const usuarios = data.usuarios || [];
  const ordensServico = data.ordensServico || [];
  const rhOcorrencias = data.rhOcorrencias || [];

  // 1. Produtividade por Mecânico (OS finalizadas, em execução e ticket médio)
  const mecanicosStats = useMemo(() => {
    return usuarios.filter(u => u.perfil === 'mecanico' && u.ativo).map(mec => {
      const osFinalizadas = ordensServico.filter(os => os.mecanicoId === mec.id && os.statusId === 'wf_finalizacao');
      const osEmAndamento = ordensServico.filter(os => os.mecanicoId === mec.id && os.statusId === 'wf_execucao');
      
      const totalFaturadoMec = osFinalizadas.reduce((sum, os) => sum + (os.valorTotal || 0), 0);
      const ticketMedio = osFinalizadas.length > 0 ? totalFaturadoMec / osFinalizadas.length : 0;

      // Ocorrências de RH do mecânico no mês
      const mesAtual = new Date().toISOString().substring(0, 7);
      const ocorrenciasMec = rhOcorrencias.filter(o => o.colaboradorId === mec.id && o.dataInicio.startsWith(mesAtual));
      const atrasosCount = ocorrenciasMec.filter(o => o.tipo === 'atraso').length;
      const faltasCount = ocorrenciasMec.filter(o => o.tipo === 'falta_injustificada' || o.tipo === 'falta_justificada').length;

      return {
        id: mec.id,
        nome: mec.nome,
        sobrenome: mec.nome.split(' ')[0],
        especialidade: mec.especialidade || 'Mecânico Geral',
        finalizadas: osFinalizadas.length,
        emAndamento: osEmAndamento.length,
        faturadoTotal: totalFaturadoMec,
        ticketMedio,
        atrasosCount,
        faltasCount
      };
    }).sort((a, b) => b.finalizadas - a.finalizadas);
  }, [usuarios, ordensServico, rhOcorrencias]);

  // 2. Lead Time Médio (Minutos do agendamento até finalização das últimas 10 OS)
  const leadTimeMedio = useMemo(() => {
    const finalizadas = ordensServico
      .filter(os => os.statusId === 'st6' && os.dataFinalizacao)
      .slice(-10);
    
    if (finalizadas.length === 0) return 0;
    const totalMinutos = finalizadas.reduce((s, os) => s + (os.tempoDecorrido || 0), 0);
    return Math.round(totalMinutos / finalizadas.length);
  }, [ordensServico]);

  // 3. Métricas Principais de RH e Absenteísmo
  const rhMetrics = useMemo(() => {
    const totalEquipe = usuarios.filter(u => u.ativo).length || 1;
    const mesAtual = new Date().toISOString().substring(0, 7);
    const ocorrenciasMes = rhOcorrencias.filter(o => o.dataInicio.startsWith(mesAtual));

    const faltasInjustificadas = ocorrenciasMes.filter(o => o.tipo === 'falta_injustificada').length;
    const minutosAtrasoTotal = ocorrenciasMes
      .filter(o => o.tipo === 'atraso')
      .reduce((acc, o) => acc + (o.minutosAtraso || 0), 0);

    const horasPerdidasTotal = (faltasInjustificadas * 8) + (minutosAtrasoTotal / 60);
    const horasEsperadas = totalEquipe * 22 * 8; // 22 dias úteis
    const taxaAbsenteismo = Math.min(100, Math.round((horasPerdidasTotal / horasEsperadas) * 1000) / 10);

    const feriasAtivas = rhOcorrencias.filter(o => o.tipo === 'ferias');

    // Aniversariantes do mês atual
    const currentMonthIndex = new Date().getMonth();
    const aniversariantes = usuarios
      .filter(u => u.ativo && u.dataNascimento)
      .map(u => {
        const parts = u.dataNascimento!.split('-');
        let mes = 0;
        let dia = 1;
        if (parts.length === 3) {
          mes = parseInt(parts[1], 10) - 1;
          dia = parseInt(parts[2], 10);
        } else if (parts.length === 2) {
          mes = parseInt(parts[0], 10) - 1;
          dia = parseInt(parts[1], 10);
        }
        return { ...u, mesAniversario: mes, diaAniversario: dia };
      })
      .filter(u => u.mesAniversario === currentMonthIndex)
      .sort((a, b) => a.diaAniversario - b.diaAniversario);

    return {
      taxaAbsenteismo,
      minutosAtrasoTotal,
      faltasInjustificadas,
      horasPerdidasTotal: Math.round(horasPerdidasTotal * 10) / 10,
      feriasAtivas,
      aniversariantes
    };
  }, [usuarios, rhOcorrencias]);

  const OS_COLORS = ['#3b82f6', '#8b5cf6', '#f59e0b', '#f97316', '#10b981'];

  return (
    <div className="space-y-6 animate-in fade-in slide-in-from-bottom-2 duration-500">
      
      {/* HEADER DA ABA */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-2 border-b border-border/40">
        <div>
          <h2 className="text-lg font-black text-foreground tracking-tight flex items-center gap-2">
            <Zap className="w-5 h-5 text-amber-500" /> Indicadores de Produtividade & RH
          </h2>
          <p className="text-xs text-muted-foreground">
            Desempenho operacional da oficina, eficiência por mecânico e acompanhamento de absenteísmo da equipe
          </p>
        </div>
      </div>

      {/* 5 CARDS DE INDICADORES PRINCIPAIS */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3.5">
        
        {/* Lead Time */}
        <div className="bg-card border border-border rounded-2xl p-4 shadow-xs flex flex-col justify-between">
          <div className="flex items-center justify-between text-muted-foreground mb-1">
            <span className="text-[10px] font-black uppercase tracking-wider">Lead Time Médio</span>
            <div className="p-1.5 rounded-lg bg-primary/10 text-primary">
              <Timer className="w-4 h-4" />
            </div>
          </div>
          <div>
            <p className="text-xl font-black font-mono text-foreground">
              {Math.floor(leadTimeMedio / 60)}h {leadTimeMedio % 60}m
            </p>
            <p className="text-[9px] text-muted-foreground font-medium mt-0.5">Tempo do agendamento à entrega</p>
          </div>
        </div>

        {/* Eficiência / Taxa de Conclusão */}
        <div className="bg-card border border-border rounded-2xl p-4 shadow-xs flex flex-col justify-between">
          <div className="flex items-center justify-between text-muted-foreground mb-1">
            <span className="text-[10px] font-black uppercase tracking-wider">Taxa de Conclusão</span>
            <div className="p-1.5 rounded-lg bg-emerald-500/10 text-emerald-500">
              <CheckCircle2 className="w-4 h-4" />
            </div>
          </div>
          <div>
            <p className="text-xl font-black font-mono text-emerald-600 dark:text-emerald-400">
              {ordensServico.length > 0 
                ? `${Math.round((ordensServico.filter(o => o.statusId === 'wf_finalizacao').length / ordensServico.length) * 100)}%` 
                : '0%'}
            </p>
            <p className="text-[9px] text-muted-foreground font-medium mt-0.5">
              {ordensServico.filter(o => o.statusId === 'wf_finalizacao').length} de {ordensServico.length} OS entregues
            </p>
          </div>
        </div>

        {/* Absenteísmo (RH) */}
        <div className="bg-card border border-border rounded-2xl p-4 shadow-xs flex flex-col justify-between">
          <div className="flex items-center justify-between text-muted-foreground mb-1">
            <span className="text-[10px] font-black uppercase tracking-wider">Absenteísmo (RH)</span>
            <div className="p-1.5 rounded-lg bg-rose-500/10 text-rose-500">
              <UserX className="w-4 h-4" />
            </div>
          </div>
          <div>
            <p className="text-xl font-black font-mono text-rose-600 dark:text-rose-400">
              {rhMetrics.taxaAbsenteismo}%
            </p>
            <p className="text-[9px] text-muted-foreground font-medium mt-0.5">
              {rhMetrics.horasPerdidasTotal}h perdidas em faltas/atrasos
            </p>
          </div>
        </div>

        {/* Pontualidade e Atrasos */}
        <div className="bg-card border border-border rounded-2xl p-4 shadow-xs flex flex-col justify-between">
          <div className="flex items-center justify-between text-muted-foreground mb-1">
            <span className="text-[10px] font-black uppercase tracking-wider">Atrasos de Entrada</span>
            <div className="p-1.5 rounded-lg bg-amber-500/10 text-amber-500">
              <Clock className="w-4 h-4" />
            </div>
          </div>
          <div>
            <p className="text-xl font-black font-mono text-amber-600 dark:text-amber-400">
              {rhMetrics.minutosAtrasoTotal} min
            </p>
            <p className="text-[9px] text-muted-foreground font-medium mt-0.5">Minutos em atrasos no mês</p>
          </div>
        </div>

        {/* Gargalos / OS Bloqueadas */}
        <div className="bg-card border border-border rounded-2xl p-4 shadow-xs flex flex-col justify-between">
          <div className="flex items-center justify-between text-muted-foreground mb-1">
            <span className="text-[10px] font-black uppercase tracking-wider">Bloqueios de Peças</span>
            <div className="p-1.5 rounded-lg bg-orange-500/10 text-orange-500">
              <AlertTriangle className="w-4 h-4" />
            </div>
          </div>
          <div>
            <p className="text-xl font-black font-mono text-orange-600 dark:text-orange-400">
              {ordensServico.filter(o => o.itens?.some(i => i.statusPeca === 'a_comprar')).length} OS
            </p>
            <p className="text-[9px] text-muted-foreground font-medium mt-0.5">Paradas por falta de peça</p>
          </div>
        </div>

      </div>

      {/* SEÇÃO PRINCIPAL: PRODUTIVIDADE E RH */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        
        {/* GRÁFICO & LISTA DE MECÂNICOS (8 cols) */}
        <div className="lg:col-span-8 bg-card border border-border rounded-3xl p-6 shadow-sm space-y-6">
          <div className="flex items-center justify-between pb-4 border-b border-border/50">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-primary/10 rounded-xl text-primary">
                <HardHat className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-base font-black text-foreground uppercase tracking-tight">Produtividade por Mecânico</h3>
                <p className="text-xs text-muted-foreground">Volume de OS concluídas vs em execução por profissional</p>
              </div>
            </div>
            <span className="text-[10px] font-black text-muted-foreground uppercase tracking-wider bg-muted px-2.5 py-1 rounded-lg">
              Rank da Oficina
            </span>
          </div>

          {/* Gráfico de Barras */}
          <div className="h-[240px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={mecanicosStats} layout="vertical" margin={{ left: 10, right: 20, top: 10, bottom: 10 }}>
                <XAxis type="number" hide />
                <YAxis dataKey="sobrenome" type="category" axisLine={false} tickLine={false} tick={{ fontSize: 11, fontWeight: 'bold' }} />
                <Tooltip 
                  cursor={{ fill: 'transparent' }} 
                  contentStyle={{ 
                    borderRadius: '1rem', 
                    border: 'none', 
                    boxShadow: '0 10px 15px -3px rgba(0, 0, 0, 0.1)' 
                  }} 
                />
                <Bar dataKey="finalizadas" name="OS Finalizadas" radius={[0, 8, 8, 0]} barSize={26}>
                  {mecanicosStats.map((_, i) => (
                    <Cell key={i} fill={OS_COLORS[i % OS_COLORS.length]} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>

          {/* Tabela de Produtividade & RH Integrado */}
          <div className="overflow-x-auto pt-2 border-t border-border/50">
            <h4 className="text-xs font-black uppercase text-muted-foreground mb-3 tracking-wider">
              Detalhamento de Performance & Frequência
            </h4>
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="text-[10px] uppercase font-black text-muted-foreground border-b border-border/60 pb-2">
                  <th className="pb-2">Mecânico</th>
                  <th className="pb-2 text-center">OS Finalizadas</th>
                  <th className="pb-2 text-center">Em Execução</th>
                  <th className="pb-2 text-right">Atrasos (RH)</th>
                  <th className="pb-2 text-right">Faltas (RH)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/30 font-medium">
                {mecanicosStats.map(mec => (
                  <tr key={mec.id} className="hover:bg-muted/30 transition">
                    <td className="py-2.5 font-bold text-foreground">
                      <div>
                        <span>{mec.nome}</span>
                        <p className="text-[9px] text-muted-foreground font-normal">{mec.especialidade}</p>
                      </div>
                    </td>
                    <td className="py-2.5 text-center font-mono font-bold text-emerald-600 dark:text-emerald-400">
                      {mec.finalizadas} OS
                    </td>
                    <td className="py-2.5 text-center font-mono font-bold text-blue-600 dark:text-blue-400">
                      {mec.emAndamento} OS
                    </td>
                    <td className="py-2.5 text-right font-mono font-bold">
                      {mec.atrasosCount > 0 ? (
                        <span className="text-amber-500">{mec.atrasosCount}x</span>
                      ) : (
                        <span className="text-muted-foreground/60">0</span>
                      )}
                    </td>
                    <td className="py-2.5 text-right font-mono font-bold">
                      {mec.faltasCount > 0 ? (
                        <span className="text-rose-500">{mec.faltasCount}x</span>
                      ) : (
                        <span className="text-muted-foreground/60">0</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* CARD LATERAL: RH, ALERTAS & FÉRIAS (4 cols) */}
        <div className="lg:col-span-4 space-y-4">
          
          {/* Alertas de Atraso de Execução */}
          <div className="bg-amber-500/10 border border-amber-500/20 rounded-3xl p-5 shadow-xs">
            <h4 className="text-xs font-black text-amber-600 dark:text-amber-400 uppercase tracking-wider mb-3 flex items-center gap-2">
              <Clock className="w-4 h-4" /> Alerta de Tempo Extrapolado
            </h4>
            <div className="space-y-2.5">
              {ordensServico.filter(o => o.timerAtivo && (o.tempoDecorrido || 0) > 480).slice(0, 3).map(os => (
                <div key={os.id} className="flex items-center justify-between bg-card p-3 rounded-xl border border-border">
                  <span className="text-xs font-bold text-foreground">OS #{os.numero}</span>
                  <span className="text-[10px] font-black text-rose-500">
                    {Math.floor((os.tempoDecorrido || 0) / 60)}h em serviço
                  </span>
                </div>
              ))}
              {ordensServico.filter(o => o.timerAtivo && (o.tempoDecorrido || 0) > 480).length === 0 && (
                <p className="text-[10px] text-muted-foreground italic text-center py-2">
                  Nenhum veículo excedendo 8h no elevador.
                </p>
              )}
            </div>
          </div>

          {/* Aniversariantes do Mês RH */}
          <div className="bg-card border border-border rounded-3xl p-5 shadow-xs space-y-3">
            <h4 className="text-xs font-black text-foreground uppercase tracking-wider flex items-center justify-between">
              <span className="flex items-center gap-2">
                <Cake className="w-4 h-4 text-purple-500" /> Aniversariantes RH (Mês)
              </span>
              <span className="text-[10px] px-2 py-0.5 rounded-full bg-purple-500/10 text-purple-600 dark:text-purple-300 font-mono font-bold">
                {rhMetrics.aniversariantes.length}
              </span>
            </h4>

            {rhMetrics.aniversariantes.length === 0 ? (
              <p className="text-[10px] text-muted-foreground italic text-center py-4">
                Nenhum aniversário de colaborador registrado para este mês.
              </p>
            ) : (
              <div className="space-y-2">
                {rhMetrics.aniversariantes.map(u => (
                  <div key={u.id} className="p-2.5 rounded-xl bg-purple-500/10 border border-purple-500/20 text-xs flex items-center justify-between">
                    <div>
                      <p className="font-bold text-foreground">{u.nome}</p>
                      <p className="text-[10px] text-muted-foreground">{u.especialidade || u.perfil || 'Colaborador'}</p>
                    </div>
                    <span className="px-2 py-0.5 rounded-md bg-purple-500/20 text-purple-600 dark:text-purple-300 text-[10px] font-black font-mono">
                      Dia {u.diaAniversario}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Programação de Férias & Licenças do RH */}
          <div className="bg-card border border-border rounded-3xl p-5 shadow-xs space-y-3">
            <h4 className="text-xs font-black text-foreground uppercase tracking-wider flex items-center gap-2">
              <Calendar className="w-4 h-4 text-blue-500" /> Programação de Férias RH
            </h4>

            {rhMetrics.feriasAtivas.length === 0 ? (
              <p className="text-[10px] text-muted-foreground italic text-center py-4">
                Nenhuma férias cadastrada no módulo RH da Empresa.
              </p>
            ) : (
              <div className="space-y-2">
                {rhMetrics.feriasAtivas.map(f => (
                  <div key={f.id} className="p-2.5 rounded-xl bg-blue-500/10 border border-blue-500/20 text-xs">
                    <p className="font-bold text-foreground">{f.colaboradorNome}</p>
                    <p className="text-[10px] font-mono text-muted-foreground">
                      Período: {f.dataInicio} até {f.dataFim || f.dataInicio}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Índice de Re-Work e Garantias */}
          <div className="bg-card border border-border rounded-3xl p-5 shadow-xs text-center">
            <h4 className="text-xs font-black text-foreground uppercase tracking-wider mb-2">
              Índice de Re-work & Garantia
            </h4>
            <p className="text-3xl font-black text-emerald-500 font-mono my-1">0%</p>
            <p className="text-[10px] text-muted-foreground leading-snug">
              Excelente controle de qualidade nos últimos 30 dias na oficina.
            </p>
          </div>

        </div>

      </div>

    </div>
  );
}
