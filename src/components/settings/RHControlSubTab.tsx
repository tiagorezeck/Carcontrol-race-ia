import { useState, useMemo } from 'react';
import { useApp } from '@/contexts/AppContext';
import { 
  Users, UserCheck, CalendarOff, Clock, AlertTriangle, 
  Plus, Trash2, CheckCircle2, UserX, Calendar, Sparkles, Filter, Briefcase, Cake, Gift, PartyPopper
} from 'lucide-react';
import { RHOcorrencia, TipoRHOcorrencia } from '@/types/mecanicaflow';

export function RHControlSubTab() {
  const { data, setData } = useApp();

  const usuarios = data.usuarios || [];
  const rhOcorrencias = data.rhOcorrencias || [];

  // Estado do Formulário de Lançamento
  const [showModal, setShowModal] = useState(false);
  const [colaboradorId, setColaboradorId] = useState('');
  const [tipo, setTipo] = useState<TipoRHOcorrencia>('atraso');
  const [dataInicio, setDataInicio] = useState(new Date().toISOString().split('T')[0]);
  const [dataFim, setDataFim] = useState('');
  const [minutosAtraso, setMinutosAtraso] = useState<number>(15);
  const [horasExtras, setHorasExtras] = useState<number>(1);
  const [motivo, setMotivo] = useState('');
  const [observacao, setObservacao] = useState('');
  const [filterColaborador, setFilterColaborador] = useState('todos');
  const [filterTipo, setFilterTipo] = useState('todos');

  // Adicionar Nova Ocorrência
  const handleSaveOcorrencia = (e: React.FormEvent) => {
    e.preventDefault();
    if (!colaboradorId) return;

    const colaborador = usuarios.find(u => u.id === colaboradorId);
    if (!colaborador) return;

    const novaOcorrencia: RHOcorrencia = {
      id: `rh_${Date.now()}`,
      colaboradorId,
      colaboradorNome: colaborador.nome,
      tipo,
      dataInicio,
      dataFim: (tipo === 'ferias' || tipo === 'atestado') ? (dataFim || dataInicio) : undefined,
      minutosAtraso: tipo === 'atraso' ? Number(minutosAtraso) : undefined,
      horasExtras: tipo === 'hora_extra' ? Number(horasExtras) : undefined,
      motivo,
      observacao,
      status: tipo === 'falta_justificada' ? 'abonado' : 'confirmado',
      dataRegistro: new Date().toISOString().split('T')[0]
    };

    setData(prev => ({
      ...prev,
      rhOcorrencias: [novaOcorrencia, ...(prev.rhOcorrencias || [])]
    }));

    // Resetar campos e fechar
    setShowModal(false);
    setMotivo('');
    setObservacao('');
  };

  // Excluir Ocorrência
  const handleDeleteOcorrencia = (id: string) => {
    setData(prev => ({
      ...prev,
      rhOcorrencias: (prev.rhOcorrencias || []).filter(o => o.id !== id)
    }));
  };

  // Cálculos de Indicadores de RH
  const kpis = useMemo(() => {
    const totalColaboradores = usuarios.filter(u => u.ativo).length || 1;
    
    // Faltas não justificadas e atrasos no mês atual
    const mesAtual = new Date().toISOString().substring(0, 7); // YYYY-MM
    const ocorrenciasMes = rhOcorrencias.filter(o => o.dataInicio.startsWith(mesAtual));

    const faltasInjustificadas = ocorrenciasMes.filter(o => o.tipo === 'falta_injustificada').length;
    const faltasJustificadas = ocorrenciasMes.filter(o => o.tipo === 'falta_justificada').length;
    const totalFaltas = faltasInjustificadas + faltasJustificadas;
    
    const minutosAtrasoTotal = ocorrenciasMes
      .filter(o => o.tipo === 'atraso')
      .reduce((acc, o) => acc + (o.minutosAtraso || 0), 0);

    const horasPerdidasAtrasos = minutosAtrasoTotal / 60;
    const horasPerdidasFaltas = totalFaltas * 8; // Assumindo 8h/dia por falta
    const totalHorasPerdidas = horasPerdidasAtrasos + horasPerdidasFaltas;

    // Horas totais esperadas no mês (22 dias * 8h * colaboradores)
    const horasEsperadasMes = 22 * 8 * totalColaboradores;
    const taxaAbsenteismo = Math.min(100, Math.round((totalHorasPerdidas / horasEsperadasMes) * 1000) / 10);

    const feriasProgramadas = rhOcorrencias.filter(o => o.tipo === 'ferias').length;
    const totalAtrasosCount = ocorrenciasMes.filter(o => o.tipo === 'atraso').length;

    return {
      totalColaboradores,
      taxaAbsenteismo,
      faltasInjustificadas,
      faltasJustificadas,
      totalFaltas,
      horasPerdidasFaltas,
      minutosAtrasoTotal,
      horasPerdidasTotal: Math.round(totalHorasPerdidas * 10) / 10,
      feriasProgramadas,
      totalAtrasosCount
    };
  }, [usuarios, rhOcorrencias]);

  // Aniversariantes do Mês (RH)
  const currentMonthIndex = useMemo(() => new Date().getMonth(), []); // 0-11
  const aniversariantesMes = useMemo(() => {
    return usuarios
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
        return {
          ...u,
          mesAniversario: mes,
          diaAniversario: dia
        };
      })
      .filter(u => u.mesAniversario === currentMonthIndex)
      .sort((a, b) => a.diaAniversario - b.diaAniversario);
  }, [usuarios, currentMonthIndex]);

  // Lista Filtrada de Ocorrências
  const filteredOcorrencias = useMemo(() => {
    return rhOcorrencias.filter(o => {
      if (filterColaborador !== 'todos' && o.colaboradorId !== filterColaborador) return false;
      if (filterTipo !== 'todos' && o.tipo !== filterTipo) return false;
      return true;
    });
  }, [rhOcorrencias, filterColaborador, filterTipo]);

  const getTipoBadge = (tipo: TipoRHOcorrencia) => {
    switch (tipo) {
      case 'falta_injustificada':
        return <span className="px-2 py-0.5 rounded-md bg-rose-500/10 text-rose-600 dark:text-rose-400 border border-rose-500/20 text-[10px] font-black uppercase flex items-center gap-1"><UserX className="w-3 h-3" /> Falta Injustificada</span>;
      case 'falta_justificada':
        return <span className="px-2 py-0.5 rounded-md bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20 text-[10px] font-black uppercase flex items-center gap-1"><CalendarOff className="w-3 h-3" /> Falta Justificada</span>;
      case 'atraso':
        return <span className="px-2 py-0.5 rounded-md bg-orange-500/10 text-orange-600 dark:text-orange-400 border border-orange-500/20 text-[10px] font-black uppercase flex items-center gap-1"><Clock className="w-3 h-3" /> Atraso Entrada</span>;
      case 'ferias':
        return <span className="px-2 py-0.5 rounded-md bg-blue-500/10 text-blue-600 dark:text-blue-400 border border-blue-500/20 text-[10px] font-black uppercase flex items-center gap-1"><Calendar className="w-3 h-3" /> Férias</span>;
      case 'atestado':
        return <span className="px-2 py-0.5 rounded-md bg-purple-500/10 text-purple-600 dark:text-purple-400 border border-purple-500/20 text-[10px] font-black uppercase flex items-center gap-1"><AlertTriangle className="w-3 h-3" /> Atestado Médico</span>;
      case 'hora_extra':
        return <span className="px-2 py-0.5 rounded-md bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20 text-[10px] font-black uppercase flex items-center gap-1"><Sparkles className="w-3 h-3" /> Hora Extra</span>;
      default:
        return null;
    }
  };

  return (
    <div className="space-y-6 animate-in slide-in-from-left-2 duration-300">
      
      {/* CABEÇALHO & BOTÃO NOVO REGISTRO */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-border">
        <div>
          <h3 className="text-base font-black text-foreground uppercase tracking-tight flex items-center gap-2">
            <Users className="w-5 h-5 text-primary" /> Gestão de RH & Absenteísmo
          </h3>
          <p className="text-xs text-muted-foreground mt-0.5">
            Controle de faltas, atrasos, programação de férias e métricas de frequência da equipe
          </p>
        </div>

        <button
          type="button"
          onClick={() => setShowModal(true)}
          className="flex items-center gap-2 bg-primary text-primary-foreground font-black text-xs uppercase tracking-wider px-4 py-2.5 rounded-xl shadow-md hover:opacity-90 transition cursor-pointer shrink-0"
        >
          <Plus className="w-4 h-4" /> Lançar Ocorrência de RH
        </button>
      </div>

      {/* CARDS DE KPIS DE RH */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-3.5">
        
        {/* KPI 1: Absenteísmo */}
        <div className="bg-card border border-border rounded-2xl p-4 shadow-xs flex flex-col justify-between">
          <div className="flex items-center justify-between text-muted-foreground mb-2">
            <span className="text-[10px] font-black uppercase tracking-wider">Taxa Absenteísmo</span>
            <div className="p-1.5 rounded-lg bg-rose-500/10 text-rose-500">
              <UserX className="w-4 h-4" />
            </div>
          </div>
          <div className="flex items-baseline justify-between">
            <p className="text-2xl font-black font-mono text-rose-600 dark:text-rose-400">
              {kpis.taxaAbsenteismo}%
            </p>
            <span className="text-[10px] text-muted-foreground font-medium">
              {kpis.horasPerdidasTotal}h perdidas
            </span>
          </div>
        </div>

        {/* KPI 2: Total Atrasos */}
        <div className="bg-card border border-border rounded-2xl p-4 shadow-xs flex flex-col justify-between">
          <div className="flex items-center justify-between text-muted-foreground mb-2">
            <span className="text-[10px] font-black uppercase tracking-wider">Atrasos de Entrada</span>
            <div className="p-1.5 rounded-lg bg-amber-500/10 text-amber-500">
              <Clock className="w-4 h-4" />
            </div>
          </div>
          <div className="flex items-baseline justify-between">
            <p className="text-2xl font-black font-mono text-amber-600 dark:text-amber-400">
              {kpis.totalAtrasosCount}
            </p>
            <span className="text-[10px] text-muted-foreground font-medium">
              {kpis.minutosAtrasoTotal} min acumulados
            </span>
          </div>
        </div>

        {/* KPI 3: Faltas do Mês & Horas Perdidas */}
        <div className="bg-card border border-border rounded-2xl p-4 shadow-xs flex flex-col justify-between">
          <div className="flex items-center justify-between text-muted-foreground mb-2">
            <span className="text-[10px] font-black uppercase tracking-wider">Faltas Registradas</span>
            <div className="p-1.5 rounded-lg bg-red-500/10 text-red-500">
              <CalendarOff className="w-4 h-4" />
            </div>
          </div>
          <div className="flex items-baseline justify-between">
            <p className="text-2xl font-black font-mono text-red-600 dark:text-red-400">
              {kpis.totalFaltas}
            </p>
            <span className="text-[10px] text-muted-foreground font-medium">
              {kpis.horasPerdidasFaltas}h perdidas por faltas
            </span>
          </div>
        </div>

        {/* KPI 4: Férias & Licenças */}
        <div className="bg-card border border-border rounded-2xl p-4 shadow-xs flex flex-col justify-between">
          <div className="flex items-center justify-between text-muted-foreground mb-2">
            <span className="text-[10px] font-black uppercase tracking-wider">Férias & Licenças</span>
            <div className="p-1.5 rounded-lg bg-blue-500/10 text-blue-500">
              <Calendar className="w-4 h-4" />
            </div>
          </div>
          <div className="flex items-baseline justify-between">
            <p className="text-2xl font-black font-mono text-blue-600 dark:text-blue-400">
              {kpis.feriasProgramadas}
            </p>
            <span className="text-[10px] text-muted-foreground font-medium">
              programações salvas
            </span>
          </div>
        </div>

        {/* KPI 5: Aniversariantes do Mês */}
        <div className="bg-card border border-border rounded-2xl p-4 shadow-xs flex flex-col justify-between">
          <div className="flex items-center justify-between text-muted-foreground mb-2">
            <span className="text-[10px] font-black uppercase tracking-wider">Aniversariantes (Mês)</span>
            <div className="p-1.5 rounded-lg bg-purple-500/10 text-purple-500">
              <Cake className="w-4 h-4" />
            </div>
          </div>
          <div className="flex items-baseline justify-between">
            <p className="text-2xl font-black font-mono text-purple-600 dark:text-purple-400">
              {aniversariantesMes.length}
            </p>
            <span className="text-[10px] text-muted-foreground font-medium">
              {aniversariantesMes.length === 1 ? 'colaborador' : 'colaboradores'}
            </span>
          </div>
        </div>

        {/* KPI 6: Equipe Ativa */}
        <div className="bg-card border border-border rounded-2xl p-4 shadow-xs flex flex-col justify-between">
          <div className="flex items-center justify-between text-muted-foreground mb-2">
            <span className="text-[10px] font-black uppercase tracking-wider">Colaboradores Ativos</span>
            <div className="p-1.5 rounded-lg bg-emerald-500/10 text-emerald-500">
              <UserCheck className="w-4 h-4" />
            </div>
          </div>
          <div className="flex items-baseline justify-between">
            <p className="text-2xl font-black font-mono text-foreground">
              {kpis.totalColaboradores}
            </p>
            <span className="text-[10px] text-muted-foreground font-medium">
              membros do time
            </span>
          </div>
        </div>
      </div>

      {/* SEÇÃO: ANIVERSARIANTES DO MÊS (RH) */}
      <div className="bg-gradient-to-r from-purple-500/10 via-pink-500/5 to-purple-500/10 border border-purple-500/20 rounded-2xl p-5 shadow-xs space-y-3">
        <div className="flex items-center justify-between border-b border-purple-500/20 pb-3">
          <div className="flex items-center gap-2">
            <div className="p-2 rounded-xl bg-purple-500/20 text-purple-600 dark:text-purple-400">
              <Cake className="w-5 h-5" />
            </div>
            <div>
              <h4 className="font-bold text-sm text-foreground flex items-center gap-2">
                Aniversariantes do Mês — RH & Equipe
                <span className="text-[10px] px-2 py-0.5 rounded-full bg-purple-500/20 text-purple-600 dark:text-purple-300 font-mono font-bold">
                  {aniversariantesMes.length}
                </span>
              </h4>
              <p className="text-xs text-muted-foreground">
                Colaboradores da oficina com data de aniversário no mês vigente
              </p>
            </div>
          </div>
        </div>

        {aniversariantesMes.length === 0 ? (
          <div className="text-center py-4 text-xs text-muted-foreground italic flex items-center justify-center gap-2">
            <PartyPopper className="w-4 h-4 text-purple-400" />
            <span>Nenhum colaborador fazendo aniversário neste mês.</span>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {aniversariantesMes.map(u => (
              <div key={u.id} className="flex items-center gap-3 bg-card/80 border border-border p-3 rounded-xl shadow-2xs hover:border-purple-500/40 transition">
                <div className="w-10 h-10 rounded-full bg-purple-500/20 text-purple-600 dark:text-purple-300 flex items-center justify-center font-black text-sm shrink-0 border border-purple-500/30">
                  {u.nome.charAt(0)}
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-xs font-bold text-foreground truncate">{u.nome}</p>
                  <p className="text-[10px] text-muted-foreground truncate">{u.especialidade || u.perfil || 'Colaborador'}</p>
                </div>
                <div className="text-right shrink-0">
                  <span className="px-2 py-1 rounded-lg bg-purple-500/10 text-purple-600 dark:text-purple-300 border border-purple-500/20 text-[10px] font-black font-mono flex items-center gap-1">
                    <Gift className="w-3 h-3 text-purple-500" /> Dia {u.diaAniversario}
                  </span>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* FILTROS E HISTÓRICO DE OCORRÊNCIAS */}
      <div className="bg-card border border-border rounded-2xl p-5 shadow-xs space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-border/60">
          <h4 className="font-bold text-sm text-foreground flex items-center gap-2">
            Histórico e Registros de RH
            <span className="text-[10px] px-2 py-0.5 rounded-full bg-secondary text-muted-foreground font-mono font-bold">
              {filteredOcorrencias.length}
            </span>
          </h4>

          {/* Filtros */}
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-1.5 bg-muted/60 px-2.5 py-1 rounded-xl border border-border text-xs">
              <Filter className="w-3 h-3 text-muted-foreground" />
              <select
                value={filterColaborador}
                onChange={e => setFilterColaborador(e.target.value)}
                className="bg-transparent text-foreground font-bold text-xs outline-none cursor-pointer"
              >
                <option value="todos">Todos Colaboradores</option>
                {usuarios.map(u => (
                  <option key={u.id} value={u.id}>{u.nome}</option>
                ))}
              </select>
            </div>

            <div className="flex items-center gap-1.5 bg-muted/60 px-2.5 py-1 rounded-xl border border-border text-xs">
              <select
                value={filterTipo}
                onChange={e => setFilterTipo(e.target.value)}
                className="bg-transparent text-foreground font-bold text-xs outline-none cursor-pointer"
              >
                <option value="todos">Todos os Tipos</option>
                <option value="falta_injustificada">Falta Injustificada</option>
                <option value="falta_justificada">Falta Justificada</option>
                <option value="atraso">Atraso Entrada</option>
                <option value="ferias">Férias</option>
                <option value="atestado">Atestado Médico</option>
                <option value="hora_extra">Hora Extra</option>
              </select>
            </div>
          </div>
        </div>

        {/* TABELA DE OCORRÊNCIAS */}
        {filteredOcorrencias.length === 0 ? (
          <div className="p-8 text-center text-muted-foreground text-xs space-y-2">
            <Users className="w-8 h-8 mx-auto opacity-30" />
            <p className="font-semibold">Nenhuma ocorrência registrada no período/filtro selecionado.</p>
            <p className="text-[11px] opacity-70">Clique no botão "Lançar Ocorrência de RH" acima para cadastrar atrasos, faltas ou férias.</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-border/60 text-[10px] uppercase font-black text-muted-foreground tracking-wider">
                  <th className="pb-2.5 pl-2">Colaborador</th>
                  <th className="pb-2.5">Tipo</th>
                  <th className="pb-2.5">Data / Período</th>
                  <th className="pb-2.5">Impacto / Tempo</th>
                  <th className="pb-2.5">Motivo / Obs</th>
                  <th className="pb-2.5 text-right pr-2">Ação</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/40 font-medium">
                {filteredOcorrencias.map(item => (
                  <tr key={item.id} className="hover:bg-muted/40 transition">
                    <td className="py-3 pl-2 font-bold text-foreground">
                      <div className="flex items-center gap-2">
                        <div className="w-7 h-7 rounded-full bg-primary/10 text-primary flex items-center justify-center font-black text-[10px]">
                          {item.colaboradorNome.charAt(0)}
                        </div>
                        <span>{item.colaboradorNome}</span>
                      </div>
                    </td>
                    <td className="py-3">
                      {getTipoBadge(item.tipo)}
                    </td>
                    <td className="py-3 font-mono">
                      {item.dataFim && item.dataFim !== item.dataInicio ? (
                        <span>{item.dataInicio} até {item.dataFim}</span>
                      ) : (
                        <span>{item.dataInicio}</span>
                      )}
                    </td>
                    <td className="py-3 font-mono font-bold">
                      {item.tipo === 'atraso' && `${item.minutosAtraso || 0} min`}
                      {item.tipo === 'hora_extra' && `+${item.horasExtras || 0} horas`}
                      {item.tipo === 'falta_injustificada' && '1 dia (8h)'}
                      {item.tipo === 'falta_justificada' && 'Abonado'}
                      {item.tipo === 'ferias' && 'Programado'}
                      {item.tipo === 'atestado' && 'Licença Médica'}
                    </td>
                    <td className="py-3 max-w-xs truncate text-muted-foreground">
                      {item.motivo || item.observacao || '-'}
                    </td>
                    <td className="py-3 text-right pr-2">
                      <button
                        type="button"
                        onClick={() => handleDeleteOcorrencia(item.id)}
                        className="p-1.5 rounded-lg text-rose-500 hover:bg-rose-500/10 transition"
                        title="Excluir Ocorrência"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* MODAL DE NOVO LANÇAMENTO DE RH */}
      {showModal && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4 animate-in fade-in duration-200">
          <div className="bg-card border border-border rounded-3xl p-6 max-w-md w-full shadow-2xl space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-border">
              <h3 className="font-black text-sm uppercase tracking-wide text-foreground flex items-center gap-2">
                <Briefcase className="w-4 h-4 text-primary" /> Lançar Ocorrência de RH
              </h3>
              <button
                onClick={() => setShowModal(false)}
                className="text-muted-foreground hover:text-foreground text-xs font-bold"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleSaveOcorrencia} className="space-y-3">
              
              {/* Seleção do Colaborador */}
              <div>
                <label className="block text-[10px] font-black uppercase tracking-wider text-muted-foreground mb-1">
                  Colaborador / Funcionário *
                </label>
                <select
                  required
                  value={colaboradorId}
                  onChange={e => setColaboradorId(e.target.value)}
                  className="w-full bg-background border border-border rounded-xl px-3 py-2 text-xs font-bold text-foreground outline-none focus:ring-2 focus:ring-primary/30"
                >
                  <option value="">Selecione um funcionário...</option>
                  {usuarios.map(u => (
                    <option key={u.id} value={u.id}>
                      {u.nome} ({u.perfil || 'Equipe'})
                    </option>
                  ))}
                </select>
              </div>

              {/* Tipo de Ocorrência */}
              <div>
                <label className="block text-[10px] font-black uppercase tracking-wider text-muted-foreground mb-1">
                  Tipo de Ocorrência *
                </label>
                <select
                  value={tipo}
                  onChange={e => setTipo(e.target.value as TipoRHOcorrencia)}
                  className="w-full bg-background border border-border rounded-xl px-3 py-2 text-xs font-bold text-foreground outline-none focus:ring-2 focus:ring-primary/30"
                >
                  <option value="atraso">Atraso na Entrada</option>
                  <option value="falta_injustificada">Falta Não Justificada</option>
                  <option value="falta_justificada">Falta Justificada / Abono</option>
                  <option value="ferias">Programação de Férias</option>
                  <option value="atestado">Atestado Médico / Licença</option>
                  <option value="hora_extra">Hora Extra</option>
                </select>
              </div>

              {/* Datas */}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[10px] font-black uppercase tracking-wider text-muted-foreground mb-1">
                    Data Início *
                  </label>
                  <input
                    type="date"
                    required
                    value={dataInicio}
                    onChange={e => setDataInicio(e.target.value)}
                    className="w-full bg-background border border-border rounded-xl px-3 py-2 text-xs font-mono font-bold text-foreground outline-none"
                  />
                </div>

                {(tipo === 'ferias' || tipo === 'atestado') && (
                  <div>
                    <label className="block text-[10px] font-black uppercase tracking-wider text-muted-foreground mb-1">
                      Data Fim *
                    </label>
                    <input
                      type="date"
                      required
                      value={dataFim}
                      onChange={e => setDataFim(e.target.value)}
                      className="w-full bg-background border border-border rounded-xl px-3 py-2 text-xs font-mono font-bold text-foreground outline-none"
                    />
                  </div>
                )}
              </div>

              {/* Se for Atraso -> Minutos */}
              {tipo === 'atraso' && (
                <div>
                  <label className="block text-[10px] font-black uppercase tracking-wider text-muted-foreground mb-1">
                    Tempo de Atraso (em Minutos) *
                  </label>
                  <input
                    type="number"
                    min={1}
                    required
                    value={minutosAtraso}
                    onChange={e => setMinutosAtraso(Number(e.target.value))}
                    className="w-full bg-background border border-border rounded-xl px-3 py-2 text-xs font-mono font-bold text-foreground outline-none"
                    placeholder="Ex: 20"
                  />
                </div>
              )}

              {/* Se for Hora Extra -> Horas */}
              {tipo === 'hora_extra' && (
                <div>
                  <label className="block text-[10px] font-black uppercase tracking-wider text-muted-foreground mb-1">
                    Quantidade de Horas Extras *
                  </label>
                  <input
                    type="number"
                    step="0.5"
                    min={0.5}
                    required
                    value={horasExtras}
                    onChange={e => setHorasExtras(Number(e.target.value))}
                    className="w-full bg-background border border-border rounded-xl px-3 py-2 text-xs font-mono font-bold text-foreground outline-none"
                    placeholder="Ex: 2"
                  />
                </div>
              )}

              {/* Motivo / Descrição */}
              <div>
                <label className="block text-[10px] font-black uppercase tracking-wider text-muted-foreground mb-1">
                  Motivo / Observação
                </label>
                <input
                  type="text"
                  value={motivo}
                  onChange={e => setMotivo(e.target.value)}
                  className="w-full bg-background border border-border rounded-xl px-3 py-2 text-xs text-foreground outline-none"
                  placeholder="Ex: Trânsito intenso, Atestado de 2 dias..."
                />
              </div>

              <div className="pt-3 flex items-center justify-end gap-2 border-t border-border">
                <button
                  type="button"
                  onClick={() => setShowModal(false)}
                  className="px-4 py-2 rounded-xl text-xs font-bold text-muted-foreground hover:bg-muted"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl text-xs font-black uppercase tracking-wider bg-primary text-primary-foreground hover:opacity-90 shadow-md"
                >
                  Salvar Ocorrência
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
