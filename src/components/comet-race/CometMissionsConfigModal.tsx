import React, { useState, useEffect } from 'react';
import { 
  X, Target, User, Calendar, Clock, Sparkles, Plus, 
  DollarSign, CheckCircle2, Car, Trophy, Trash2, Edit3, AlertCircle,
  Zap, Sliders, Check
} from 'lucide-react';
import { CometMission, MissionCategoria, MissionEscopo } from '@/types/cometRace';
import { MecanicaFlowData, Usuario } from '@/types/mecanicaflow';
import { toast } from 'sonner';

interface CometMissionsConfigModalProps {
  isOpen: boolean;
  onClose: () => void;
  missions: CometMission[];
  onSaveMissions: (updatedMissions: CometMission[]) => void;
  appData: MecanicaFlowData;
  isLightMode?: boolean;
  initialEditingMissionId?: string | null;
}

export const CometMissionsConfigModal: React.FC<CometMissionsConfigModalProps> = ({
  isOpen,
  onClose,
  missions,
  onSaveMissions,
  appData,
  isLightMode = false,
  initialEditingMissionId = null
}) => {
  const [activeTab, setActiveTab] = useState<'lista' | 'nova'>('lista');
  const [editingMissionId, setEditingMissionId] = useState<string | null>(null);

  // Form State
  const [titulo, setTitulo] = useState('');
  const [descricao, setDescricao] = useState('');
  const [escopo, setEscopo] = useState<MissionEscopo>('geral');
  const [categoria, setCategoria] = useState<MissionCategoria>('faturamento_dia');
  const [modoApuracao, setModoApuracao] = useState<'automatico' | 'manual'>('automatico');
  const [progressoAtual, setProgressoAtual] = useState<number>(0);
  const [progressoTotal, setProgressoTotal] = useState<number>(3500);
  const [concluida, setConcluida] = useState<boolean>(false);
  const [unidade, setUnidade] = useState('R$');
  const [recompensaXp, setRecompensaXp] = useState<number>(250);
  const [recompensaPts, setRecompensaPts] = useState<number>(350);

  // Campos Individuais
  const [colaboradorId, setColaboradorId] = useState<string>('');
  const [veiculoPlaca, setVeiculoPlaca] = useState<string>('');
  const [osNumero, setOsNumero] = useState<string>('');
  const [horarioLimite, setHorarioLimite] = useState<string>('17:00');

  const colaboradores: Usuario[] = appData.usuarios?.filter(u => u.role === 'mecanico' || u.role === 'gerente' || u.nome) || [];
  const ossAbertas = (appData.ordensServico || []).filter(os => os.statusId !== 'wf_finalizado' && os.statusId !== 'wf_cancelado');

  const handleEdit = (mission: CometMission) => {
    setEditingMissionId(mission.id);
    setTitulo(mission.titulo);
    setDescricao(mission.descricao || '');
    setEscopo(mission.escopo || 'geral');
    setCategoria(mission.categoria || 'faturamento_dia');
    setModoApuracao(mission.modoApuracao || (mission.categoria === 'personalizada' ? 'manual' : 'automatico'));
    setProgressoAtual(mission.progressoAtual ?? 0);
    setProgressoTotal(mission.progressoTotal ?? 1);
    setConcluida(Boolean(mission.concluida || (mission.progressoAtual >= mission.progressoTotal)));
    setUnidade(mission.unidade || '');
    setRecompensaXp(mission.recompensaXp ?? 100);
    setRecompensaPts(mission.recompensaPts ?? 150);
    setColaboradorId(mission.colaboradorId || (colaboradores[0]?.id || ''));
    setVeiculoPlaca(mission.veiculoPlaca || '');
    setOsNumero(mission.osNumero ? String(mission.osNumero) : '');
    setHorarioLimite(mission.horarioLimite || '17:00');
    setActiveTab('nova');
  };

  useEffect(() => {
    if (isOpen && initialEditingMissionId) {
      const target = missions.find(m => m.id === initialEditingMissionId);
      if (target) {
        handleEdit(target);
      }
    } else if (isOpen && !editingMissionId) {
      setActiveTab('lista');
    }
  }, [isOpen, initialEditingMissionId]);

  const handleOpenNew = () => {
    setEditingMissionId(null);
    setTitulo('');
    setDescricao('');
    setEscopo('geral');
    setCategoria('faturamento_dia');
    setModoApuracao('automatico');
    setProgressoAtual(0);
    setProgressoTotal(3500);
    setConcluida(false);
    setUnidade('R$');
    setRecompensaXp(250);
    setRecompensaPts(350);
    setColaboradorId(colaboradores[0]?.id || '');
    setVeiculoPlaca('');
    setOsNumero('');
    setHorarioLimite('17:00');
    setActiveTab('nova');
  };

  const handleDelete = (id: string) => {
    const updated = missions.filter(m => m.id !== id);
    onSaveMissions(updated);
    toast.success('Meta removida com sucesso!');
  };

  const handleQuickIncrement = (mission: CometMission, increment: number = 1) => {
    const novoProgresso = Math.max(0, (mission.progressoAtual || 0) + increment);
    const isNowDone = novoProgresso >= mission.progressoTotal;
    const updated = missions.map(m => m.id === mission.id ? {
      ...m,
      modoApuracao: 'manual' as const,
      progressoAtual: novoProgresso,
      concluida: isNowDone
    } : m);
    onSaveMissions(updated);
    toast.success(`Progresso da meta "${mission.titulo}" atualizado para ${novoProgresso}!`);
  };

  const handleQuickToggleConcluida = (mission: CometMission) => {
    const newConcluida = !mission.concluida;
    const novoProgresso = newConcluida ? Math.max(mission.progressoTotal, mission.progressoAtual || 1) : 0;
    const updated = missions.map(m => m.id === mission.id ? {
      ...m,
      modoApuracao: 'manual' as const,
      concluida: newConcluida,
      progressoAtual: novoProgresso
    } : m);
    onSaveMissions(updated);
    toast.success(newConcluida ? `Meta "${mission.titulo}" marcada como CONCLUÍDA!` : `Meta "${mission.titulo}" reaberta!`);
  };

  const handleCategoriaChange = (cat: MissionCategoria) => {
    setCategoria(cat);
    if (cat === 'faturamento_dia') {
      setUnidade('R$');
      setProgressoTotal(3500);
      setTitulo('Meta de Faturamento do Dia');
      setModoApuracao('automatico');
    } else if (cat === 'entregas_podio') {
      setUnidade('veículos');
      setProgressoTotal(5);
      setTitulo(escopo === 'individual' ? 'Entregar 2 Veículos Finalizados' : 'Entregar 5 Veículos no Pódio');
      setModoApuracao('automatico');
    } else if (cat === 'orcamentos_aprovados') {
      setUnidade('orçamentos');
      setProgressoTotal(4);
      setTitulo('Aprovar 4 Orçamentos de Clientes');
      setModoApuracao('automatico');
    } else if (cat === 'checkins_dia') {
      setUnidade('check-ins');
      setProgressoTotal(6);
      setTitulo('Realizar 6 Check-ins & Triagens');
      setModoApuracao('automatico');
    } else if (cat === 'entrega_especifica') {
      setUnidade('OS');
      setProgressoTotal(1);
      setTitulo('Entregar Veículo no Prazo');
      setModoApuracao('automatico');
    } else if (cat === 'tempo_box') {
      setUnidade('minutos');
      setProgressoTotal(90);
      setTitulo('Tempo de Box abaixo de 1h30min');
      setModoApuracao('automatico');
    } else if (cat === 'personalizada') {
      setUnidade('tarefas');
      setProgressoTotal(1);
      setTitulo('Meta Personalizada da Oficina');
      setModoApuracao('manual');
    }
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!titulo.trim()) {
      toast.error('Informe o título da meta');
      return;
    }

    const selectedColab = colaboradores.find(c => c.id === colaboradorId);
    const numProgTotal = Number(progressoTotal) || 1;
    const numProgAtual = Number(progressoAtual) || 0;
    const isDone = concluida || numProgAtual >= numProgTotal;

    const novaMissao: CometMission = {
      id: editingMissionId || `mission-${Date.now()}`,
      titulo: titulo.trim(),
      descricao: descricao.trim(),
      tipo: 'Daily',
      escopo,
      categoria,
      modoApuracao,
      progressoAtual: numProgAtual,
      progressoTotal: numProgTotal,
      unidade,
      recompensaXp: Number(recompensaXp) || 100,
      recompensaPts: Number(recompensaPts) || 150,
      concluida: isDone,
      colaboradorId: escopo === 'individual' ? colaboradorId : undefined,
      colaboradorNome: escopo === 'individual' ? (selectedColab?.nome || 'Mecânico') : undefined,
      veiculoPlaca: escopo === 'individual' && veiculoPlaca ? veiculoPlaca.toUpperCase().trim() : undefined,
      osNumero: escopo === 'individual' && osNumero ? osNumero : undefined,
      horarioLimite: escopo === 'individual' ? horarioLimite : undefined,
      dataMeta: new Date().toISOString().split('T')[0]
    };

    let updated: CometMission[];
    if (editingMissionId) {
      updated = missions.map(m => m.id === editingMissionId ? novaMissao : m);
      toast.success('Meta atualizada com sucesso!');
    } else {
      updated = [novaMissao, ...missions];
      toast.success('Nova meta criada com sucesso!');
    }

    onSaveMissions(updated);
    setActiveTab('lista');
    setEditingMissionId(null);
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/70 backdrop-blur-sm animate-in fade-in duration-200">
      <div className={`w-full max-w-2xl rounded-3xl border shadow-2xl overflow-hidden flex flex-col max-h-[92vh] ${
        isLightMode ? 'bg-white border-slate-200 text-slate-900' : 'bg-slate-950 border-slate-800 text-slate-100'
      }`}>
        
        {/* Header */}
        <div className={`px-5 sm:px-6 py-4 border-b flex items-center justify-between shrink-0 ${
          isLightMode ? 'bg-slate-50 border-slate-200' : 'bg-slate-900/60 border-slate-800'
        }`}>
          <div className="flex items-center gap-3">
            <div className="p-2.5 bg-emerald-500/10 text-emerald-500 rounded-xl border border-emerald-500/20">
              <Target className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-sm sm:text-base font-black uppercase tracking-wider">
                Gerenciador de Metas & Missões Diárias
              </h2>
              <p className="text-xs text-muted-foreground">
                Configuração e apuração de metas gerais e individuais (Automáticas e Manuais)
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-2 rounded-full hover:bg-slate-200 dark:hover:bg-slate-800 text-muted-foreground hover:text-foreground transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Tabs */}
        <div className={`px-5 sm:px-6 pt-3 pb-1 border-b flex items-center justify-between gap-2 shrink-0 ${
          isLightMode ? 'bg-slate-100/60 border-slate-200' : 'bg-slate-900/30 border-slate-800'
        }`}>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => {
                setActiveTab('lista');
                setEditingMissionId(null);
              }}
              className={`px-4 py-2 rounded-xl text-xs font-black uppercase tracking-wider transition-all ${
                activeTab === 'lista'
                  ? 'bg-emerald-600 text-white shadow-md'
                  : 'text-muted-foreground hover:text-foreground hover:bg-slate-200 dark:hover:bg-slate-800'
              }`}
            >
              Metas Ativas ({missions.length})
            </button>
            <button
              type="button"
              onClick={handleOpenNew}
              className={`px-4 py-2 rounded-xl text-xs font-black uppercase tracking-wider transition-all flex items-center gap-1.5 ${
                activeTab === 'nova'
                  ? 'bg-emerald-600 text-white shadow-md'
                  : 'text-muted-foreground hover:text-foreground hover:bg-slate-200 dark:hover:bg-slate-800'
              }`}
            >
              <Plus className="w-3.5 h-3.5" />
              <span>{editingMissionId ? 'Editar Meta' : 'Criar Nova Meta'}</span>
            </button>
          </div>
        </div>

        {/* Content Body */}
        <div className="p-5 sm:p-6 overflow-y-auto flex-1 scrollbar-subtle text-xs space-y-4">
          {activeTab === 'lista' ? (
            <div className="space-y-3">
              {missions.map(m => {
                const isAuto = m.modoApuracao !== 'manual' && m.categoria !== 'personalizada';
                const isDone = m.concluida || (m.progressoAtual >= m.progressoTotal);
                return (
                  <div 
                    key={m.id}
                    className={`p-4 rounded-2xl border flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 transition-all ${
                      isDone
                        ? isLightMode ? 'bg-emerald-50/70 border-emerald-300' : 'bg-emerald-950/20 border-emerald-500/40'
                        : isLightMode ? 'bg-slate-50 border-slate-200 hover:border-slate-300' : 'bg-slate-900/60 border-slate-800 hover:border-slate-700'
                    }`}
                  >
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap mb-1.5">
                        <span className={`px-2.5 py-0.5 rounded-lg text-xs font-black uppercase tracking-wider border ${
                          m.escopo === 'individual'
                            ? 'bg-indigo-500/10 text-indigo-500 border-indigo-500/30'
                            : 'bg-emerald-500/10 text-emerald-500 border-emerald-500/30'
                        }`}>
                          {m.escopo === 'individual' ? `👤 ${m.colaboradorNome || 'Colaborador'}` : '🏢 Geral Oficina'}
                        </span>

                        <span className={`px-2 py-0.5 rounded-lg text-[10px] font-bold uppercase tracking-wider border flex items-center gap-1 ${
                          isAuto
                            ? 'bg-cyan-500/10 text-cyan-600 dark:text-cyan-400 border-cyan-500/30'
                            : 'bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/30'
                        }`}>
                          {isAuto ? <Zap className="w-3 h-3" /> : <Sliders className="w-3 h-3" />}
                          {isAuto ? 'Automática' : 'Manual'}
                        </span>

                        {m.horarioLimite && (
                          <span className="px-2 py-0.5 rounded-lg text-xs font-mono font-bold bg-amber-500/10 text-amber-500 border border-amber-500/30 flex items-center gap-1">
                            <Clock className="w-3.5 h-3.5" /> Até {m.horarioLimite}
                          </span>
                        )}

                        {m.veiculoPlaca && (
                          <span className="px-2 py-0.5 rounded-lg text-xs font-mono font-bold bg-slate-200 dark:bg-slate-800 text-foreground border border-border">
                            🚗 {m.veiculoPlaca}
                          </span>
                        )}
                      </div>

                      <h4 className="font-bold text-sm sm:text-base text-foreground leading-snug">{m.titulo}</h4>
                      {m.descricao && <p className="text-muted-foreground text-xs mt-1">{m.descricao}</p>}

                      <div className="flex items-center gap-3 mt-2.5 text-xs font-mono text-muted-foreground flex-wrap">
                        <span>Meta: <strong className="text-foreground">{m.progressoTotal} {m.unidade}</strong></span>
                        <span>Progresso: <strong className={isDone ? 'text-emerald-500' : 'text-foreground'}>{m.progressoAtual}</strong></span>
                        <span>Recompensa: <strong className="text-amber-500">+{m.recompensaXp} XP / +{m.recompensaPts} Pts</strong></span>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 self-end sm:self-center flex-wrap">
                      {/* Ações rápidas manuais */}
                      <button
                        type="button"
                        onClick={() => handleQuickIncrement(m, 1)}
                        className="px-2.5 py-1.5 rounded-xl bg-secondary hover:bg-emerald-500/10 hover:text-emerald-500 transition-colors font-bold text-xs flex items-center gap-1 border border-border"
                        title="Incrementar +1 no progresso realizado"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>+1</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => handleQuickToggleConcluida(m)}
                        className={`p-2 rounded-xl transition-colors border ${
                          isDone 
                            ? 'bg-emerald-500 text-white border-emerald-600' 
                            : 'bg-secondary hover:bg-emerald-500/10 hover:text-emerald-500 text-muted-foreground border-border'
                        }`}
                        title={isDone ? "Marcar como Pendente" : "Marcar como Concluída"}
                      >
                        <Check className="w-4 h-4" />
                      </button>

                      <button
                        type="button"
                        onClick={() => handleEdit(m)}
                        className="p-2 rounded-xl bg-secondary hover:bg-primary/10 hover:text-primary transition-colors text-muted-foreground border border-border"
                        title="Editar Meta"
                      >
                        <Edit3 className="w-4 h-4" />
                      </button>

                      <button
                        type="button"
                        onClick={() => handleDelete(m.id)}
                        className="p-2 rounded-xl bg-secondary hover:bg-rose-500/10 hover:text-rose-500 transition-colors text-muted-foreground border border-border"
                        title="Excluir Meta"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                );
              })}

              {missions.length === 0 && (
                <div className="py-12 text-center text-muted-foreground">
                  <Target className="w-10 h-10 mx-auto mb-2 opacity-30" />
                  <p className="font-bold text-sm">Nenhuma meta configurada</p>
                  <p className="text-xs mt-1">Clique em "Criar Nova Meta" para começar a pontuar a equipe.</p>
                </div>
              )}
            </div>
          ) : (
            <form onSubmit={handleSave} className="space-y-4">
              
              {/* Tipo de Escopo: Geral vs Individual */}
              <div>
                <label className="text-[10px] font-black uppercase text-muted-foreground block mb-1.5">
                  1. Escopo da Meta *
                </label>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setEscopo('geral');
                      handleCategoriaChange('faturamento_dia');
                    }}
                    className={`p-3 rounded-2xl border text-left flex items-center gap-3 transition-all ${
                      escopo === 'geral'
                        ? 'bg-emerald-500/15 border-emerald-500 text-emerald-600 dark:text-emerald-400 font-bold shadow-sm'
                        : 'bg-secondary/40 border-border text-muted-foreground hover:text-foreground'
                    }`}
                  >
                    <Target className="w-5 h-5 shrink-0" />
                    <div>
                      <div className="text-xs font-black uppercase">🏢 Geral da Oficina</div>
                      <div className="text-[10px] opacity-80">Faturamento, total de entregas e aprovações coletivas</div>
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setEscopo('individual');
                      handleCategoriaChange('entrega_especifica');
                    }}
                    className={`p-3 rounded-2xl border text-left flex items-center gap-3 transition-all ${
                      escopo === 'individual'
                        ? 'bg-indigo-500/15 border-indigo-500 text-indigo-600 dark:text-indigo-400 font-bold shadow-sm'
                        : 'bg-secondary/40 border-border text-muted-foreground hover:text-foreground'
                    }`}
                  >
                    <User className="w-5 h-5 shrink-0" />
                    <div>
                      <div className="text-xs font-black uppercase">👤 Individual / Colaborador</div>
                      <div className="text-[10px] opacity-80">Atribuir a um mecânico com prazo e pontuação no score</div>
                    </div>
                  </button>
                </div>
              </div>

              {/* Modo de Apuração: Automática pelo Sistema vs Manual */}
              <div>
                <label className="text-[10px] font-black uppercase text-muted-foreground block mb-1.5">
                  2. Modo de Atualização & Apuração *
                </label>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setModoApuracao('automatico')}
                    className={`p-3 rounded-2xl border text-left flex items-center gap-3 transition-all ${
                      modoApuracao === 'automatico'
                        ? 'bg-cyan-500/15 border-cyan-500 text-cyan-600 dark:text-cyan-400 font-bold shadow-sm'
                        : 'bg-secondary/40 border-border text-muted-foreground hover:text-foreground'
                    }`}
                  >
                    <Zap className="w-5 h-5 shrink-0" />
                    <div>
                      <div className="text-xs font-black uppercase">⚡ Automática (Sistema)</div>
                      <div className="text-[10px] opacity-80">Calcula sozinha com base nas OSs, Vendas e Check-ins reais</div>
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => setModoApuracao('manual')}
                    className={`p-3 rounded-2xl border text-left flex items-center gap-3 transition-all ${
                      modoApuracao === 'manual'
                        ? 'bg-amber-500/15 border-amber-500 text-amber-600 dark:text-amber-400 font-bold shadow-sm'
                        : 'bg-secondary/40 border-border text-muted-foreground hover:text-foreground'
                    }`}
                  >
                    <Sliders className="w-5 h-5 shrink-0" />
                    <div>
                      <div className="text-xs font-black uppercase">🖐️ Manual / Personalizada</div>
                      <div className="text-[10px] opacity-80">Você digita o progresso realizado ou marca como concluída</div>
                    </div>
                  </button>
                </div>
              </div>

              {/* Se Individual: Seleção de Colaborador e Veículo/OS */}
              {escopo === 'individual' && (
                <div className="p-3.5 rounded-2xl bg-indigo-500/5 border border-indigo-500/20 space-y-3">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="text-[10px] font-black uppercase text-indigo-500 block mb-1">
                        Colaborador / Mecânico Responsável *
                      </label>
                      <select
                        value={colaboradorId}
                        onChange={e => setColaboradorId(e.target.value)}
                        required
                        className="w-full p-2.5 bg-background border border-border rounded-xl font-bold text-foreground focus:ring-2 focus:ring-indigo-500/50"
                      >
                        {colaboradores.map(c => (
                          <option key={c.id} value={c.id}>
                            {c.nome} ({c.cargo || 'Mecânico'})
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="text-[10px] font-black uppercase text-indigo-500 block mb-1">
                        Horário Limite para Cumprimento (Opcional)
                      </label>
                      <div className="relative">
                        <Clock className="w-4 h-4 text-muted-foreground absolute left-3 top-1/2 -translate-y-1/2" />
                        <input
                          type="time"
                          value={horarioLimite}
                          onChange={e => setHorarioLimite(e.target.value)}
                          className="w-full pl-9 pr-3 py-2 bg-background border border-border rounded-xl font-bold text-foreground font-mono"
                        />
                      </div>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="text-[10px] font-black uppercase text-indigo-500 block mb-1">
                        Vincular à OS em Aberto (Opcional)
                      </label>
                      <select
                        value={osNumero}
                        onChange={e => {
                          const osVal = e.target.value;
                          setOsNumero(osVal);
                          const osObj = ossAbertas.find(o => String(o.numero) === osVal || o.id === osVal);
                          if (osObj) {
                            const carro = appData.carros?.find(c => c.id === osObj.carroId);
                            if (carro) setVeiculoPlaca(carro.placa);
                            setTitulo(`Entregar ${carro?.modelo || 'Veículo'} (${carro?.placa || osObj.numero}) até as ${horarioLimite}`);
                          }
                        }}
                        className="w-full p-2 bg-background border border-border rounded-xl text-foreground font-medium"
                      >
                        <option value="">(Nenhuma OS específica vinculada)</option>
                        {ossAbertas.map(os => {
                          const carro = appData.carros?.find(c => c.id === os.carroId);
                          return (
                            <option key={os.id} value={os.numero}>
                              OS #{os.numero} - {carro?.modelo || 'Carro'} ({carro?.placa || 'Sem placa'})
                            </option>
                          );
                        })}
                      </select>
                    </div>

                    <div>
                      <label className="text-[10px] font-black uppercase text-indigo-500 block mb-1">
                        Placa do Veículo (Opcional)
                      </label>
                      <div className="relative">
                        <Car className="w-4 h-4 text-muted-foreground absolute left-3 top-1/2 -translate-y-1/2" />
                        <input
                          type="text"
                          value={veiculoPlaca}
                          onChange={e => setVeiculoPlaca(e.target.value.toUpperCase())}
                          placeholder="ABC-1234"
                          className="w-full pl-9 pr-3 py-2 bg-background border border-border rounded-xl text-foreground font-bold font-mono"
                        />
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* Categoria da Meta */}
              <div>
                <label className="text-[10px] font-black uppercase text-muted-foreground block mb-1.5">
                  3. Tipo / Categoria de Meta
                </label>
                <select
                  value={categoria}
                  onChange={e => handleCategoriaChange(e.target.value as MissionCategoria)}
                  className="w-full p-2.5 bg-secondary border border-border rounded-xl font-bold text-foreground"
                >
                  <option value="faturamento_dia">Faturamento Diário da Oficina (R$)</option>
                  <option value="entregas_podio">Veículos Entregues no Pódio (Qtd)</option>
                  <option value="orcamentos_aprovados">Orçamentos de Clientes Aprovados (Qtd)</option>
                  <option value="checkins_dia">Check-ins e Triagens Realizadas (Qtd)</option>
                  <option value="entrega_especifica">Entrega de OS / Veículo Específico com Prazo</option>
                  <option value="tempo_box">Tempo Médio de Permanência no Box</option>
                  <option value="personalizada">Meta Personalizada / Tarefa Específica</option>
                </select>
              </div>

              {/* Título & Descrição */}
              <div>
                <label className="text-[10px] font-black uppercase text-muted-foreground block mb-1">
                  Título da Missão *
                </label>
                <input
                  type="text"
                  required
                  value={titulo}
                  onChange={e => setTitulo(e.target.value)}
                  placeholder="Ex: Entregar Corolla até as 16h, Atingir R$ 4.000 em vendas..."
                  className="w-full p-2.5 bg-secondary border border-border rounded-xl font-bold text-foreground text-sm"
                />
              </div>

              <div>
                <label className="text-[10px] font-black uppercase text-muted-foreground block mb-1">
                  Descrição / Instruções (Opcional)
                </label>
                <input
                  type="text"
                  value={descricao}
                  onChange={e => setDescricao(e.target.value)}
                  placeholder="Ex: Conferir alinhamento e calibração antes de liberar ao cliente"
                  className="w-full p-2 bg-secondary border border-border rounded-xl text-foreground"
                />
              </div>

              {/* Grid: Progresso Atual, Valor Meta, Unidade e Recompensas */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div>
                  <label className="text-[10px] font-black uppercase text-muted-foreground block mb-1">
                    Meta Alvo (Total) *
                  </label>
                  <input
                    type="number"
                    required
                    min={1}
                    value={progressoTotal}
                    onChange={e => setProgressoTotal(Number(e.target.value))}
                    className="w-full p-2 bg-secondary border border-border rounded-xl font-bold text-foreground font-mono"
                  />
                </div>

                <div>
                  <label className="text-[10px] font-black uppercase text-muted-foreground block mb-1">
                    Progresso Realizado
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={progressoAtual}
                    onChange={e => setProgressoAtual(Number(e.target.value))}
                    className="w-full p-2 bg-secondary border border-border rounded-xl font-bold text-foreground font-mono"
                  />
                </div>

                <div>
                  <label className="text-[10px] font-black uppercase text-muted-foreground block mb-1">
                    Unidade
                  </label>
                  <input
                    type="text"
                    value={unidade}
                    onChange={e => setUnidade(e.target.value)}
                    placeholder="R$, carros, OSs..."
                    className="w-full p-2 bg-secondary border border-border rounded-xl font-bold text-foreground"
                  />
                </div>

                <div>
                  <label className="text-[10px] font-black uppercase text-amber-500 block mb-1">
                    Recompensa XP / Pts
                  </label>
                  <div className="flex gap-1.5">
                    <input
                      type="number"
                      value={recompensaXp}
                      onChange={e => setRecompensaXp(Number(e.target.value))}
                      placeholder="XP"
                      title="XP"
                      className="w-1/2 p-2 bg-secondary border border-border rounded-xl font-bold text-foreground font-mono text-center"
                    />
                    <input
                      type="number"
                      value={recompensaPts}
                      onChange={e => setRecompensaPts(Number(e.target.value))}
                      placeholder="Pts"
                      title="Pontos"
                      className="w-1/2 p-2 bg-secondary border border-border rounded-xl font-bold text-foreground font-mono text-center"
                    />
                  </div>
                </div>
              </div>

              {/* Checkbox de Conclusão Manual */}
              <div className="p-3 rounded-xl bg-secondary/60 border border-border flex items-center justify-between">
                <div>
                  <div className="font-bold text-xs text-foreground">Status de Conclusão</div>
                  <div className="text-[10px] text-muted-foreground">Marcar diretamente como meta atingida e pontuada</div>
                </div>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input 
                    type="checkbox"
                    checked={concluida}
                    onChange={e => setConcluida(e.target.checked)}
                    className="w-4 h-4 rounded text-emerald-600 focus:ring-emerald-500"
                  />
                  <span className={`text-xs font-bold ${concluida ? 'text-emerald-600 font-black' : 'text-muted-foreground'}`}>
                    {concluida ? 'Concluída ✓' : 'Em Andamento'}
                  </span>
                </label>
              </div>

              {/* Botões */}
              <div className="flex justify-end gap-3 pt-3">
                <button
                  type="button"
                  onClick={() => {
                    setActiveTab('lista');
                    setEditingMissionId(null);
                  }}
                  className="px-5 py-2.5 bg-secondary text-foreground rounded-xl font-bold hover:bg-secondary/80 transition-colors"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="px-6 py-2.5 bg-emerald-600 text-white rounded-xl font-black uppercase tracking-wider hover:bg-emerald-500 transition-all shadow-md flex items-center gap-1.5"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  <span>{editingMissionId ? 'Atualizar Meta' : 'Salvar Meta'}</span>
                </button>
              </div>

            </form>
          )}
        </div>

      </div>
    </div>
  );
};

