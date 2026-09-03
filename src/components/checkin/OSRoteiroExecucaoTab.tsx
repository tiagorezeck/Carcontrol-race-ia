"use client";

import { useState } from 'react';
import { 
  ListChecks, 
  Plus, 
  CheckCircle2, 
  Circle, 
  Trash2, 
  Wrench, 
  ArrowRight, 
  ClipboardCheck, 
  Sparkles, 
  User, 
  Clock, 
  ShieldCheck, 
  CheckCheck,
  ChevronRight,
  ExternalLink,
  HelpCircle,
  FileCheck
} from 'lucide-react';
import { useApp } from '@/contexts/AppContext';
import { useNavigate } from 'react-router-dom';
import type { OrdemServico, ItemOS, OSTask } from '@/types/mecanicaflow';
import { OSChecklistModal } from '@/components/checklist/OSChecklistModal';
import { toast } from 'sonner';
import { cometAudio } from '@/utils/cometAudio';

interface OSRoteiroExecucaoTabProps {
  selectedOS: OrdemServico;
  handleUpdateOS: (id: string, updates: Partial<OrdemServico>) => void;
  onNavigateToCotacao?: () => void;
  onNavigateToProposta?: () => void;
  onNavigateToAuditoria?: () => void;
}

export function OSRoteiroExecucaoTab({
  selectedOS,
  handleUpdateOS,
  onNavigateToCotacao,
  onNavigateToProposta,
  onNavigateToAuditoria,
}: OSRoteiroExecucaoTabProps) {
  const { data, setData } = useApp();
  const navigate = useNavigate();

  const [showChecklistModal, setShowChecklistModal] = useState(false);
  const [newTaskLabel, setNewTaskLabel] = useState('');

  // Itens de serviço (Mão de Obra / Serviços)
  const services = selectedOS.itens.filter(i => i.tipo !== 'peca');

  // ID do serviço selecionado
  const [selectedItemId, setSelectedItemId] = useState<string | null>(() => {
    return services.length > 0 ? services[0].id : null;
  });

  const activeService = services.find(i => i.id === selectedItemId) || services[0] || null;

  // Mecânicos disponíveis
  const usuarios = data.usuarios || [];
  const mecanicos = usuarios.filter(u => u.perfil === 'mecanico' || u.cargo?.toLowerCase().includes('mecanic') || true);
  const mecanicoAtual = usuarios.find(u => u.id === selectedOS.mecanicoId);

  // Estatísticas de tarefas gerais
  const allTasks = services.flatMap(s => s.tasks || []);
  const completedTasks = allTasks.filter(t => t.completed).length;
  const totalTasks = allTasks.length;
  const progressPercent = totalTasks > 0 ? Math.round((completedTasks / totalTasks) * 100) : (selectedOS.progresso || 0);

  // Atualizar itens e progresso da OS globalmente
  const updateOSItens = (updatedItens: ItemOS[]) => {
    const updatedServices = updatedItens.filter(i => i.tipo !== 'peca');
    const updatedAllTasks = updatedServices.flatMap(s => s.tasks || []);
    
    let newProgress = progressPercent;
    if (updatedAllTasks.length > 0) {
      const doneCount = updatedAllTasks.filter(t => t.completed).length;
      newProgress = Math.round((doneCount / updatedAllTasks.length) * 100);
    }

    handleUpdateOS(selectedOS.id, {
      itens: updatedItens,
      progresso: newProgress
    });
  };

  // Adicionar Tarefa ao Serviço Selecionado
  const handleAddTask = (serviceId: string, customLabel?: string) => {
    const label = (customLabel || newTaskLabel).trim();
    if (!label) return;

    const newTask: OSTask = {
      id: crypto.randomUUID(),
      label,
      completed: false,
      mecanicoId: selectedOS.mecanicoId
    };

    const updatedItens = selectedOS.itens.map(item => {
      if (item.id === serviceId) {
        return {
          ...item,
          tasks: [...(item.tasks || []), newTask]
        };
      }
      return item;
    });

    updateOSItens(updatedItens);
    if (!customLabel) setNewTaskLabel('');
    toast.success('Passo adicionado ao roteiro do mecânico!');
  };

  // Alternar Status da Tarefa (Concluída / Pendente)
  const handleToggleTask = (serviceId: string, taskId: string) => {
    const updatedItens = selectedOS.itens.map(item => {
      if (item.id === serviceId) {
        return {
          ...item,
          tasks: (item.tasks || []).map(t => {
            if (t.id === taskId) {
              const isNowCompleted = !t.completed;
              return {
                ...t,
                completed: isNowCompleted,
                completedAt: isNowCompleted ? new Date().toISOString() : undefined
              };
            }
            return t;
          })
        };
      }
      return item;
    });

    updateOSItens(updatedItens);
    cometAudio.playRadioClick();
  };

  // Remover Tarefa
  const handleRemoveTask = (serviceId: string, taskId: string) => {
    const updatedItens = selectedOS.itens.map(item => {
      if (item.id === serviceId) {
        return {
          ...item,
          tasks: (item.tasks || []).filter(t => t.id !== taskId)
        };
      }
      return item;
    });

    updateOSItens(updatedItens);
    toast.info('Passo removido do roteiro.');
  };

  // Gerar Passos Sugeridos Padrão para o Serviço Selecionado
  const handleGenerateDefaultTasks = (service: ItemOS) => {
    const defaultStepLabels = [
      `1. Diagnóstico preliminar e desmontagem: ${service.descricao}`,
      `2. Substituição/reparo técnico dos componentes e checagem de folgas`,
      `3. Limpeza técnica e aplicação dos torques de fábrica`,
      `4. Teste de funcionamento dinâmico e validação final`
    ];

    const newTasks: OSTask[] = defaultStepLabels.map(label => ({
      id: crypto.randomUUID(),
      label,
      completed: false,
      mecanicoId: selectedOS.mecanicoId
    }));

    const updatedItens = selectedOS.itens.map(item => {
      if (item.id === service.id) {
        return {
          ...item,
          tasks: [...(item.tasks || []), ...newTasks]
        };
      }
      return item;
    });

    updateOSItens(updatedItens);
    toast.success('Roteiro padrão gerado para este serviço!');
  };

  // Gerar Passos para TODOS os serviços da OS que ainda não possuem tarefas
  const handleGenerateAllServicesTasks = () => {
    let count = 0;
    const updatedItens = selectedOS.itens.map(item => {
      if (item.tipo !== 'peca' && (!item.tasks || item.tasks.length === 0)) {
        count++;
        const defaultStepLabels = [
          `1. Diagnóstico e desmontagem: ${item.descricao}`,
          `2. Substituição e aplicação técnica`,
          `3. Limpeza e aperto com torque recomendado`,
          `4. Teste final de rodagem/funcionamento`
        ];
        return {
          ...item,
          tasks: defaultStepLabels.map(label => ({
            id: crypto.randomUUID(),
            label,
            completed: false,
            mecanicoId: selectedOS.mecanicoId
          }))
        };
      }
      return item;
    });

    if (count > 0) {
      updateOSItens(updatedItens);
      toast.success(`Roteiro gerado para ${count} serviço(s) com sucesso!`);
    } else {
      toast.info('Todos os serviços já possuem tarefas cadastradas.');
    }
  };

  // Marcar todas as tarefas do serviço ativo como concluídas
  const handleCompleteAllActiveServiceTasks = (serviceId: string) => {
    const updatedItens = selectedOS.itens.map(item => {
      if (item.id === serviceId) {
        return {
          ...item,
          tasks: (item.tasks || []).map(t => ({
            ...t,
            completed: true,
            completedAt: t.completedAt || new Date().toISOString()
          }))
        };
      }
      return item;
    });

    updateOSItens(updatedItens);
    toast.success('Todas as tarefas deste serviço foram concluídas!');
  };

  // Atualizar Tempo Planejado do Serviço Ativo
  const handleUpdateTempoPlanejado = (serviceId: string, minutes: number) => {
    const updatedItens = selectedOS.itens.map(item => {
      if (item.id === serviceId) {
        return {
          ...item,
          tempoEstimadoMinutos: minutes
        };
      }
      return item;
    });

    updateOSItens(updatedItens);
    toast.success(`Tempo planejado ajustado para ${minutes} min!`);
  };

  return (
    <div className="space-y-6 animate-in fade-in duration-300">
      {/* 1. CABEÇALHO DO ROTEIRO DE EXECUÇÃO */}
      <div className="bg-card border-2 border-primary/20 rounded-3xl p-6 shadow-md relative overflow-hidden">
        {/* Faixa decorativa superior */}
        <div className="absolute top-0 left-0 right-0 h-1.5 bg-gradient-to-r from-primary via-amber-500 to-emerald-500" />

        <div className="flex flex-col lg:flex-row items-start lg:items-center justify-between gap-6">
          <div className="flex items-center gap-4">
            <div className="w-14 h-14 rounded-2xl bg-primary/10 border border-primary/30 flex items-center justify-center text-primary shadow-sm">
              <ListChecks className="w-7 h-7" />
            </div>
            <div>
              <div className="flex items-center gap-2.5">
                <h2 className="text-xl font-black text-foreground uppercase tracking-tight">
                  Roteiro de Execução de Serviços
                </h2>
                <span className="px-2.5 py-0.5 rounded-full bg-primary/10 text-primary border border-primary/30 text-xs font-mono font-black">
                  OS #{String(selectedOS.numero).padStart(4, '0')}
                </span>
              </div>
              <p className="text-xs text-muted-foreground font-medium mt-0.5">
                Roteiro operacional de tarefas e procedimentos técnicos visível para os mecânicos e gestores em todo o sistema.
              </p>
            </div>
          </div>

          {/* Ações Rápidas no Topo */}
          <div className="flex flex-wrap items-center gap-2 w-full lg:w-auto">
            <button
              type="button"
              onClick={() => navigate('/performance')}
              className="px-3.5 py-2 bg-secondary hover:bg-secondary/80 text-foreground border border-border rounded-xl text-xs font-black uppercase tracking-wider flex items-center gap-1.5 transition-all cursor-pointer"
              title="Acompanhar na Central de Tarefas Diárias"
            >
              <Clock className="w-3.5 h-3.5 text-primary" />
              <span>Ver em Tarefas Diárias</span>
            </button>

            {services.length > 0 && (
              <button
                type="button"
                onClick={handleGenerateAllServicesTasks}
                className="px-3.5 py-2 bg-amber-500/10 hover:bg-amber-500/20 text-amber-700 dark:text-amber-400 border border-amber-500/30 rounded-xl text-xs font-black uppercase tracking-wider flex items-center gap-1.5 transition-all cursor-pointer"
                title="Gera tarefas sugeridas para todos os serviços vazios"
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>Gerar Roteiro Sugerido P/ Todos</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => setShowChecklistModal(true)}
              className="px-4 py-2 bg-primary text-primary-foreground rounded-xl text-xs font-black uppercase tracking-wider hover:bg-primary/90 transition-all shadow-sm flex items-center gap-1.5 cursor-pointer"
            >
              <ClipboardCheck className="w-4 h-4" />
              <span>{selectedOS.diagnosticoChecklist ? 'Abrir Checklist' : 'Checklist Digital'}</span>
            </button>
          </div>
        </div>

        {/* Barra de Progresso Global do Roteiro */}
        <div className="mt-6 pt-5 border-t border-border/80 grid grid-cols-1 md:grid-cols-3 gap-4 items-center">
          <div className="md:col-span-2 space-y-2">
            <div className="flex items-center justify-between text-xs font-black uppercase tracking-wider">
              <span className="text-foreground flex items-center gap-1.5">
                <ShieldCheck className="w-4 h-4 text-primary" />
                Progresso Operacional das Tarefas:
              </span>
              <span className="text-primary font-mono font-black text-sm">
                {progressPercent}% ({completedTasks}/{totalTasks} passos concluídos)
              </span>
            </div>
            <div className="h-3 bg-muted rounded-full overflow-hidden border border-border">
              <div 
                className="h-full bg-gradient-to-r from-amber-500 to-emerald-500 transition-all duration-500 rounded-full"
                style={{ width: `${Math.min(100, Math.max(0, progressPercent))}%` }}
              />
            </div>
          </div>

          <div className="bg-secondary/40 border border-border rounded-2xl p-3 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-xl bg-primary/10 flex items-center justify-center text-primary font-black text-xs">
                <User className="w-4 h-4" />
              </div>
              <div>
                <p className="text-[10px] font-black uppercase tracking-wider text-muted-foreground">Mecânico Responsável</p>
                <p className="text-xs font-bold text-foreground truncate max-w-[140px]">
                  {mecanicoAtual?.nome || selectedOS.responsavelMecanicoNome || 'Não atribuído'}
                </p>
              </div>
            </div>
            <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-muted text-muted-foreground font-bold">
              {services.length} Serviços
            </span>
          </div>
        </div>
      </div>

      {/* 2. ESTRUTURA PRINCIPAL: COLUNA DE SERVIÇOS (ESQUERDA) + PAINEL DE TAREFAS (DIREITA) */}
      <div className="bg-card border border-border rounded-3xl shadow-sm overflow-hidden flex flex-col md:flex-row min-h-[480px]">
        {/* MENU LATERAL: SERVIÇOS DA OS */}
        <div className="w-full md:w-80 lg:w-96 border-b md:border-b-0 md:border-r border-border bg-muted/20 p-5 space-y-3 shrink-0 flex flex-col justify-between">
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-black uppercase tracking-wider text-muted-foreground">
                Serviços Orçados da OS
              </span>
              <span className="text-[10px] font-mono font-black px-2 py-0.5 rounded-full bg-secondary border border-border text-foreground">
                {services.length} itens
              </span>
            </div>

            {services.length > 0 ? (
              <div className="space-y-2 max-h-[380px] overflow-y-auto pr-1 scrollbar-thin">
                {services.map(s => {
                  const isSelected = activeService?.id === s.id;
                  const sTasks = s.tasks || [];
                  const sCompleted = sTasks.filter(t => t.completed).length;
                  const isAllDone = sTasks.length > 0 && sCompleted === sTasks.length;

                  return (
                    <button
                      key={s.id}
                      type="button"
                      onClick={() => setSelectedItemId(s.id)}
                      className={`w-full text-left p-3.5 rounded-2xl border-2 transition-all cursor-pointer group flex items-center justify-between gap-3 ${
                        isSelected
                          ? 'border-primary bg-primary/10 text-primary shadow-sm ring-1 ring-primary/30'
                          : 'border-border/70 bg-card hover:bg-secondary/40 text-foreground'
                      }`}
                    >
                      <div className="flex items-start gap-2.5 min-w-0 flex-1">
                        <Wrench className={`w-4 h-4 shrink-0 mt-0.5 ${isSelected ? 'text-primary' : 'text-muted-foreground'}`} />
                        <div className="min-w-0 flex-1">
                          <p className={`text-xs font-bold truncate ${isSelected ? 'text-primary' : 'text-foreground'}`}>
                            {s.descricao}
                          </p>
                          <p className="text-[10px] text-muted-foreground mt-0.5">
                            {sTasks.length === 0 ? 'Sem tarefas cadastradas' : `${sCompleted} de ${sTasks.length} concluídas`}
                          </p>
                        </div>
                      </div>

                      <div className="shrink-0">
                        {sTasks.length > 0 ? (
                          <span className={`text-[10px] font-mono font-black px-2 py-0.5 rounded-full flex items-center gap-1 ${
                            isAllDone
                              ? 'bg-emerald-500 text-white shadow-sm'
                              : 'bg-secondary text-foreground border border-border'
                          }`}>
                            {isAllDone && <CheckCheck className="w-3 h-3" />}
                            {sCompleted}/{sTasks.length}
                          </span>
                        ) : (
                          <span className="text-[9px] font-bold px-1.5 py-0.5 rounded bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/30">
                            + Adicionar
                          </span>
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>
            ) : (
              <div className="py-12 px-4 text-center border-2 border-dashed border-border rounded-2xl space-y-3 bg-card/50">
                <Wrench className="w-8 h-8 text-muted-foreground/30 mx-auto" />
                <div>
                  <p className="text-xs font-bold text-foreground">Nenhum serviço nesta OS</p>
                  <p className="text-[11px] text-muted-foreground mt-0.5">
                    Adicione serviços na Cotação para construir o roteiro de tarefas do mecânico.
                  </p>
                </div>
                {onNavigateToCotacao && (
                  <button
                    type="button"
                    onClick={onNavigateToCotacao}
                    className="px-3 py-1.5 bg-primary text-primary-foreground rounded-xl text-xs font-black uppercase tracking-wider hover:bg-primary/90 transition-all flex items-center justify-center gap-1.5 mx-auto cursor-pointer shadow-sm"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Ir Para Cotação</span>
                  </button>
                )}
              </div>
            )}
          </div>

          {/* Atalho no rodapé lateral */}
          {onNavigateToCotacao && (
            <div className="pt-3 border-t border-border/80">
              <button
                type="button"
                onClick={onNavigateToCotacao}
                className="w-full py-2 bg-secondary hover:bg-secondary/80 text-foreground border border-border rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition-all cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5 text-primary" />
                <span>Adicionar Mais Serviços na OS</span>
              </button>
            </div>
          )}
        </div>

        {/* PAINEL DIREITO: TAREFAS DO SERVIÇO ATIVO */}
        <div className="flex-1 p-6 sm:p-8 flex flex-col justify-between space-y-6">
          {activeService ? (
            <div className="space-y-5">
              {/* Título do Serviço Ativo */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-3 border-b border-border gap-3">
                <div>
                  <span className="text-[10px] font-mono font-black uppercase tracking-wider text-muted-foreground">
                    ROTEIRO DE TAREFAS DO SERVIÇO:
                  </span>
                  <h3 className="text-base sm:text-lg font-black text-foreground uppercase tracking-tight text-primary">
                    {activeService.descricao}
                  </h3>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  {/* Presets de Tempo Planejado */}
                  <div className="flex items-center gap-1.5 bg-secondary/40 p-1.5 rounded-xl border border-border">
                    <span className="text-[10px] font-black uppercase text-muted-foreground flex items-center gap-1">
                      <Clock className="w-3 h-3 text-amber-500" /> Planejado:
                    </span>
                    {[30, 45, 60, 90, 120].map(mins => (
                      <button
                        key={mins}
                        type="button"
                        onClick={() => handleUpdateTempoPlanejado(activeService.id, mins)}
                        className={`px-2 py-0.5 rounded-lg text-[10px] font-mono font-bold transition-all cursor-pointer ${
                          (activeService.tempoEstimadoMinutos || 45) === mins
                            ? 'bg-primary text-white shadow-sm'
                            : 'text-muted-foreground hover:bg-secondary hover:text-foreground'
                        }`}
                      >
                        {mins}m
                      </button>
                    ))}
                  </div>

                  {activeService.tasks && activeService.tasks.length > 0 && (
                    <button
                      type="button"
                      onClick={() => handleCompleteAllActiveServiceTasks(activeService.id)}
                      className="px-3 py-1.5 bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-700 dark:text-emerald-400 border border-emerald-500/30 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer"
                    >
                      <CheckCheck className="w-3.5 h-3.5" />
                      <span>Concluir Todos</span>
                    </button>
                  )}
                </div>
              </div>

              {/* Formulário de Nova Tarefa */}
              <div className="flex gap-2">
                <input
                  type="text"
                  value={newTaskLabel}
                  onChange={e => setNewTaskLabel(e.target.value)}
                  onKeyDown={e => e.key === 'Enter' && handleAddTask(activeService.id)}
                  placeholder="Adicionar novo passo do serviço para o mecânico (ex: Desmontar correia dentada)..."
                  className="flex-1 px-4 py-3 bg-secondary/40 border border-border rounded-2xl text-sm font-medium focus:ring-2 ring-primary/20 focus:border-primary outline-none text-foreground placeholder:text-muted-foreground transition-all"
                />
                <button
                  type="button"
                  onClick={() => handleAddTask(activeService.id)}
                  className="px-5 py-3 bg-primary hover:bg-primary/90 text-primary-foreground rounded-2xl font-black text-sm uppercase tracking-wider shadow-md hover:scale-[1.02] active:scale-95 transition-all flex items-center gap-1.5 cursor-pointer shrink-0"
                  title="Adicionar passo"
                >
                  <Plus className="w-5 h-5" />
                  <span className="hidden sm:inline">Adicionar</span>
                </button>
              </div>

              {/* Sugestões Rápidas de Passos Padrão */}
              <div className="flex flex-wrap items-center gap-1.5 pt-1">
                <span className="text-[10px] font-black uppercase text-muted-foreground mr-1 flex items-center gap-1">
                  <Sparkles className="w-3 h-3 text-amber-500" /> Passos rápidos:
                </span>
                <button
                  type="button"
                  onClick={() => handleAddTask(activeService.id, '1. Inspeção inicial e desmontagem dos componentes')}
                  className="px-2.5 py-1 bg-secondary hover:bg-secondary/80 border border-border rounded-lg text-[11px] font-medium text-foreground hover:text-primary transition-colors cursor-pointer"
                >
                  + Desmontagem
                </button>
                <button
                  type="button"
                  onClick={() => handleAddTask(activeService.id, '2. Limpeza técnica e descarbonização')}
                  className="px-2.5 py-1 bg-secondary hover:bg-secondary/80 border border-border rounded-lg text-[11px] font-medium text-foreground hover:text-primary transition-colors cursor-pointer"
                >
                  + Limpeza Técnica
                </button>
                <button
                  type="button"
                  onClick={() => handleAddTask(activeService.id, '3. Instalação e aplicação de torques técnicos de fábrica')}
                  className="px-2.5 py-1 bg-secondary hover:bg-secondary/80 border border-border rounded-lg text-[11px] font-medium text-foreground hover:text-primary transition-colors cursor-pointer"
                >
                  + Torque de Fábrica
                </button>
                <button
                  type="button"
                  onClick={() => handleAddTask(activeService.id, '4. Teste de rodagem e validação final')}
                  className="px-2.5 py-1 bg-secondary hover:bg-secondary/80 border border-border rounded-lg text-[11px] font-medium text-foreground hover:text-primary transition-colors cursor-pointer"
                >
                  + Teste Dinâmico
                </button>
              </div>

              {/* Lista Interativa de Tarefas */}
              <div className="space-y-2.5 pt-2">
                {activeService.tasks && activeService.tasks.length > 0 ? (
                  activeService.tasks.map((task, index) => (
                    <div
                      key={task.id}
                      onClick={() => handleToggleTask(activeService.id, task.id)}
                      className={`flex items-center justify-between gap-4 p-4 rounded-2xl border-2 transition-all cursor-pointer group select-none ${
                        task.completed
                          ? 'border-emerald-500/30 bg-emerald-500/5 dark:bg-emerald-950/20 text-muted-foreground'
                          : 'border-border bg-card hover:border-primary/40 hover:bg-secondary/30 text-foreground'
                      }`}
                    >
                      <div className="flex items-center gap-3.5 flex-1 min-w-0">
                        <div className="shrink-0">
                          {task.completed ? (
                            <CheckCircle2 className="w-5 h-5 text-emerald-500" />
                          ) : (
                            <Circle className="w-5 h-5 text-muted-foreground/40 group-hover:text-primary transition-colors" />
                          )}
                        </div>

                        <div className="min-w-0 flex-1">
                          <span className={`text-xs sm:text-sm font-semibold block break-words ${
                            task.completed ? 'line-through text-muted-foreground' : 'text-foreground'
                          }`}>
                            {task.label}
                          </span>
                          {task.completed && task.completedAt && (
                            <span className="text-[10px] font-mono text-emerald-600 dark:text-emerald-400 block mt-0.5">
                              Concluído em {new Date(task.completedAt).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}
                            </span>
                          )}
                        </div>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleRemoveTask(activeService.id, task.id);
                          }}
                          className="p-2 text-muted-foreground hover:text-rose-500 hover:bg-rose-500/10 rounded-xl transition-all opacity-0 group-hover:opacity-100 cursor-pointer"
                          title="Remover passo"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  ))
                ) : (
                  <div className="py-12 text-center border-2 border-dashed border-border rounded-3xl space-y-3 bg-muted/10">
                    <ListChecks className="w-10 h-10 text-muted-foreground/30 mx-auto" />
                    <div>
                      <p className="text-sm font-bold text-foreground">Nenhuma tarefa definida para este serviço</p>
                      <p className="text-xs text-muted-foreground mt-0.5">
                        Adicione os passos acima ou gere o roteiro técnico sugerido.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleGenerateDefaultTasks(activeService)}
                      className="inline-flex items-center gap-2 px-4 py-2 bg-primary/10 hover:bg-primary/20 text-primary border border-primary/30 rounded-xl text-xs font-black uppercase tracking-wider transition-all cursor-pointer shadow-sm"
                    >
                      <Sparkles className="w-4 h-4" />
                      <span>Gerar Passos Sugeridos Automáticos</span>
                    </button>
                  </div>
                )}
              </div>
            </div>
          ) : (
            <div className="h-full flex flex-col items-center justify-center text-center py-16 space-y-4">
              <div className="w-16 h-16 rounded-3xl bg-secondary flex items-center justify-center text-muted-foreground">
                <ListChecks className="w-8 h-8" />
              </div>
              <div>
                <p className="text-base font-bold text-foreground">Nenhum serviço selecionado</p>
                <p className="text-xs text-muted-foreground mt-1">
                  Selecione um dos serviços na coluna ao lado para visualizar e gerenciar suas tarefas.
                </p>
              </div>
            </div>
          )}

          {/* Rodapé de Navegação Rápida entre Abas */}
          <div className="pt-4 border-t border-border flex flex-col sm:flex-row items-center justify-between gap-3">
            {onNavigateToProposta && (
              <button
                type="button"
                onClick={onNavigateToProposta}
                className="w-full sm:w-auto px-4 py-2.5 bg-secondary hover:bg-secondary/80 text-foreground border border-border rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition-all cursor-pointer"
              >
                <FileCheck className="w-4 h-4 text-primary" />
                <span>← Voltar para Proposta</span>
              </button>
            )}

            {onNavigateToAuditoria && (
              <button
                type="button"
                onClick={onNavigateToAuditoria}
                className="w-full sm:w-auto px-5 py-2.5 bg-primary text-primary-foreground rounded-xl text-xs font-black uppercase tracking-wider hover:bg-primary/90 flex items-center justify-center gap-1.5 transition-all shadow-md cursor-pointer ml-auto"
              >
                <span>Avançar para Auditoria →</span>
              </button>
            )}
          </div>
        </div>
      </div>

      {/* MODAL DE CHECKLIST */}
      {showChecklistModal && (
        <OSChecklistModal 
          os={selectedOS} 
          onClose={() => setShowChecklistModal(false)} 
        />
      )}
    </div>
  );
}
