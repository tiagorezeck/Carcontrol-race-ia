import React, { useState } from 'react';
import { 
  X, Check, AlertTriangle, AlertCircle, ShieldAlert, MinusCircle, HelpCircle,
  Save, CheckCircle2, ClipboardCheck, MessageSquare, ChevronDown, Wrench, User, Calendar, Gauge, Settings
} from 'lucide-react';
import { useApp } from '@/contexts/AppContext';
import { DEFAULT_CHECKLIST_TEMPLATES } from '@/data/defaultChecklists';
import { gerarRecomendacoesDoChecklist } from '@/utils/checklistEngine';
import { ChecklistManagerModal } from './ChecklistManagerModal';
import type { 
  OrdemServico, 
  DiagnosticoChecklist, 
  ItemChecklistExecutado, 
  ClassificacaoChecklist,
  TemplateChecklist 
} from '@/types/mecanicaflow';
import { toast } from 'sonner';

interface Props {
  os: OrdemServico;
  onClose: () => void;
}

const CLASSIFICACAO_CONFIG: Record<ClassificacaoChecklist, { label: string; bg: string; text: string; icon: React.ComponentType<{ className?: string }>; border: string }> = {
  ok: { label: 'OK', bg: 'bg-emerald-500/10 hover:bg-emerald-500/20', text: 'text-emerald-600', icon: Check, border: 'border-emerald-500/30' },
  atencao: { label: 'Atenção', bg: 'bg-amber-500/10 hover:bg-amber-500/20', text: 'text-amber-600', icon: AlertTriangle, border: 'border-amber-500/30' },
  recomendar: { label: 'Recomendar', bg: 'bg-orange-500/10 hover:bg-orange-500/20', text: 'text-orange-600', icon: AlertCircle, border: 'border-orange-500/30' },
  critico: { label: 'Crítico', bg: 'bg-rose-500/10 hover:bg-rose-500/20', text: 'text-rose-600', icon: ShieldAlert, border: 'border-rose-500/30' },
  na: { label: 'N/A', bg: 'bg-secondary hover:bg-secondary/80', text: 'text-muted-foreground', icon: MinusCircle, border: 'border-border' },
  nao_verificado: { label: 'Não Verif.', bg: 'bg-blue-500/10 hover:bg-blue-500/20', text: 'text-blue-600', icon: HelpCircle, border: 'border-blue-500/30' }
};

export function OSChecklistModal({ os: initialOS, onClose }: Props) {
  const { data, setData } = useApp();

  const [isManagerOpen, setIsManagerOpen] = useState(false);

  // Lista de templates disponíveis no estado global
  const availableTemplates = (data.templatesChecklist && data.templatesChecklist.length > 0)
    ? data.templatesChecklist
    : DEFAULT_CHECKLIST_TEMPLATES;

  // OS mais recente do estado
  const os = data.ordensServico.find(o => o.id === initialOS.id) || initialOS;
  const cliente = data.clientes.find(c => c.id === os.clienteId);
  const carro = data.carros.find(c => c.id === os.carroId);
  const mecanico = data.usuarios.find(u => u.id === os.mecanicoId);

  // Template selecionado
  const [selectedTemplateId, setSelectedTemplateId] = useState<string>(
    os.diagnosticoChecklist?.templateId || availableTemplates[0].id
  );

  const activeTemplate: TemplateChecklist = availableTemplates.find(t => t.id === selectedTemplateId) || availableTemplates[0];

  // Estado das respostas do checklist
  const [respostas, setRespostas] = useState<Record<string, { classificacao: ClassificacaoChecklist; observacao: string }>>(() => {
    if (os.diagnosticoChecklist?.itens) {
      const initialMap: Record<string, { classificacao: ClassificacaoChecklist; observacao: string }> = {};
      os.diagnosticoChecklist.itens.forEach(item => {
        initialMap[item.itemId] = {
          classificacao: item.classificacao,
          observacao: item.observacao || ''
        };
      });
      return initialMap;
    }
    // Padrão limpo: tudo como 'ok' ou sem classificação
    const defaultMap: Record<string, { classificacao: ClassificacaoChecklist; observacao: string }> = {};
    activeTemplate.itens.forEach(item => {
      defaultMap[item.id] = { classificacao: 'nao_verificado', observacao: '' };
    });
    return defaultMap;
  });

  const [activeObsItemId, setActiveObsItemId] = useState<string | null>(null);

  // Troca de Template
  const handleTemplateChange = (templateId: string) => {
    setSelectedTemplateId(templateId);
    const newTemplate = DEFAULT_CHECKLIST_TEMPLATES.find(t => t.id === templateId);
    if (!newTemplate) return;

    const newMap: Record<string, { classificacao: ClassificacaoChecklist; observacao: string }> = {};
    newTemplate.itens.forEach(item => {
      newMap[item.id] = respostas[item.id] || { classificacao: 'nao_verificado', observacao: '' };
    });
    setRespostas(newMap);
  };

  // Classificar item em 1 clique
  const handleClassificar = (itemId: string, classificacao: ClassificacaoChecklist) => {
    setRespostas(prev => ({
      ...prev,
      [itemId]: {
        ...prev[itemId],
        classificacao
      }
    }));
  };

  // Observação
  const handleObsChange = (itemId: string, obs: string) => {
    setRespostas(prev => ({
      ...prev,
      [itemId]: {
        ...prev[itemId],
        observacao: obs
      }
    }));
  };

  // Salvar Diagnóstico
  const handleSaveChecklist = (isFinalizing: boolean) => {
    const itensExecutados: ItemChecklistExecutado[] = activeTemplate.itens.map(item => {
      const resp = respostas[item.id] || { classificacao: 'nao_verificado', observacao: '' };
      return {
        itemId: item.id,
        itemNome: item.nome,
        grupoNome: item.grupo,
        classificacao: resp.classificacao,
        observacao: resp.observacao,
        servicoAssociadoId: item.servicoAssociadoId,
        servicoNome: item.servicoNome,
        pecaAssociadaNome: item.pecaAssociadaNome,
        tempoEstimado: item.tempoPadrao
      };
    });

    const recomendacoesGeradas = gerarRecomendacoesDoChecklist(itensExecutados);

    const diagnosticoAtualizado: DiagnosticoChecklist = {
      id: os.diagnosticoChecklist?.id || crypto.randomUUID(),
      templateId: activeTemplate.id,
      templateNome: activeTemplate.nome,
      dataCriacao: os.diagnosticoChecklist?.dataCriacao || new Date().toISOString(),
      dataFinalizacao: isFinalizing ? new Date().toISOString() : undefined,
      finalizado: isFinalizing,
      mecanicoId: mecanico?.id,
      mecanicoNome: mecanico?.nome,
      itens: itensExecutados,
      recomendacoes: recomendacoesGeradas
    };

    setData(prev => ({
      ...prev,
      ordensServico: prev.ordensServico.map(o => 
        o.id === os.id ? { ...o, diagnosticoChecklist: diagnosticoAtualizado } : o
      )
    }));

    toast.success(isFinalizing ? 'Diagnóstico de Inspeção Finalizado com Sucesso!' : 'Rascunho do Diagnóstico Salvo!');
    onClose();
  };

  // Resumo estatístico rápido do diagnóstico
  const counts = Object.values(respostas).reduce((acc, curr) => {
    acc[curr.classificacao] = (acc[curr.classificacao] || 0) + 1;
    return acc;
  }, {} as Record<string, number>);

  return (
    <div className="fixed inset-0 z-[100] overflow-y-auto p-2 sm:p-6 bg-background/80 backdrop-blur-md animate-in fade-in duration-200 flex justify-center items-start py-6 sm:py-10">
      <div className="bg-card border-2 border-primary/20 rounded-3xl shadow-2xl w-full max-w-6xl my-auto overflow-hidden">
        
        {/* CABEÇALHO DA OS (REGRA 8: Dados vindos da OS) */}
        <div className="sticky top-0 z-30 p-4 sm:p-5 bg-card/95 backdrop-blur-md border-b border-border flex flex-col gap-3 shrink-0 shadow-xs">
          <div className="flex items-center justify-between flex-wrap gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <div className="p-2.5 bg-primary/10 text-primary rounded-2xl shrink-0">
                <ClipboardCheck className="w-6 h-6" />
              </div>
              <div className="min-w-0">
                <h2 className="text-base font-black text-foreground uppercase tracking-tight flex items-center flex-wrap gap-2">
                  Ficha Digital de Inspeção & Diagnóstico
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-primary/20 text-primary border border-primary/30 font-mono">
                    OS #{String(os.numero).padStart(4, '0')}
                  </span>
                </h2>
                <p className="text-[11px] text-muted-foreground truncate">
                  Inspeção técnica rápida e visual para identificação de pendências e manutenção preventiva.
                </p>
              </div>
            </div>

            {/* AÇÕES DE SALVAMENTO NO CABEÇALHO (LADO DIREITO) */}
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => handleSaveChecklist(false)}
                className="px-3.5 py-2 bg-card hover:bg-secondary text-foreground rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 border border-border shadow-2xs cursor-pointer"
                title="Salvar Rascunho do Diagnóstico"
              >
                <Save className="w-4 h-4 text-muted-foreground" />
                <span className="hidden sm:inline">Salvar Rascunho</span>
              </button>

              <button
                type="button"
                onClick={() => handleSaveChecklist(true)}
                className="px-4 py-2 bg-primary text-white rounded-xl text-xs font-black uppercase tracking-wider hover:bg-primary/90 transition-all shadow-md flex items-center gap-2 cursor-pointer"
                title="Finalizar Diagnóstico da OS"
              >
                <CheckCircle2 className="w-4 h-4" />
                <span>Finalizar Diagnóstico</span>
              </button>

              <div className="h-6 w-px bg-border mx-1 hidden sm:block" />

              <button 
                onClick={onClose} 
                className="p-2 hover:bg-secondary rounded-xl transition-colors text-muted-foreground hover:text-foreground cursor-pointer"
                title="Fechar"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
          </div>

          {/* BARRA DE DADOS DA OS */}
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 p-3 bg-card border border-border/60 rounded-2xl text-xs">
            <div className="flex items-center gap-2">
              <User className="w-3.5 h-3.5 text-primary shrink-0" />
              <div className="truncate">
                <span className="text-[9px] font-bold text-muted-foreground uppercase block">Cliente</span>
                <span className="font-bold text-foreground truncate block">{cliente?.nome || 'Consumidor'}</span>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <Wrench className="w-3.5 h-3.5 text-blue-500 shrink-0" />
              <div className="truncate">
                <span className="text-[9px] font-bold text-muted-foreground uppercase block">Veículo</span>
                <span className="font-bold text-foreground truncate block">{carro ? `${carro.marca} ${carro.modelo}` : 'Veículo'}</span>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <span className="px-1.5 py-0.5 bg-zinc-200 border border-zinc-400 rounded text-[10px] font-black font-mono text-zinc-950 shrink-0">
                {carro?.placa || 'PLACA'}
              </span>
              <div className="truncate">
                <span className="text-[9px] font-bold text-muted-foreground uppercase block">Placa</span>
                <span className="font-mono font-bold text-foreground truncate block">{carro?.placa || '-'}</span>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <Gauge className="w-3.5 h-3.5 text-amber-500 shrink-0" />
              <div className="truncate">
                <span className="text-[9px] font-bold text-muted-foreground uppercase block">Km Atual</span>
                <span className="font-mono font-bold text-foreground truncate block">{carro?.km ? `${carro.km.toLocaleString()} km` : '-'}</span>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <Calendar className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
              <div className="truncate">
                <span className="text-[9px] font-bold text-muted-foreground uppercase block">Mecânico / Resp.</span>
                <span className="font-bold text-foreground truncate block">{mecanico?.nome.split(' ')[0] || 'Técnico'}</span>
              </div>
            </div>
          </div>
        </div>

        {/* CONTROLE DE SELEÇÃO DE CHECKLIST E RESUMO ESTATÍSTICO */}
        <div className="p-3 sm:p-4 bg-card border-b border-border flex items-center justify-between flex-wrap gap-3 shrink-0">
          <div className="flex items-center gap-2 flex-1 min-w-[280px]">
            <label className="text-[10px] font-black uppercase tracking-wider text-muted-foreground shrink-0">Modelo:</label>
            <div className="relative flex-1">
              <select
                value={selectedTemplateId}
                onChange={e => handleTemplateChange(e.target.value)}
                className="w-full bg-secondary/50 border border-border rounded-xl px-3 py-2 text-xs font-bold text-foreground outline-none focus:ring-2 ring-primary/20 appearance-none pr-8 cursor-pointer"
              >
                {availableTemplates.map(tpl => (
                  <option key={tpl.id} value={tpl.id}>
                    {tpl.nome} ({tpl.itens.length} itens)
                  </option>
                ))}
              </select>
              <ChevronDown className="w-4 h-4 text-muted-foreground absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            </div>

            <button
              type="button"
              onClick={() => setIsManagerOpen(true)}
              className="px-3 py-2 bg-primary/10 hover:bg-primary/20 text-primary border border-primary/30 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 shrink-0 cursor-pointer"
              title="Gerenciar / Editar Áreas e Itens do Checklist"
            >
              <Settings className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Editar Checklist</span>
            </button>
          </div>

          {/* INDICADORES DE CONTAGEM EM TEMPO REAL */}
          <div className="flex items-center gap-1.5 text-[10px] font-bold font-mono">
            <span className="px-2 py-1 rounded-lg bg-emerald-500/10 text-emerald-600 border border-emerald-500/20">
              🟢 OK: {counts.ok || 0}
            </span>
            <span className="px-2 py-1 rounded-lg bg-amber-500/10 text-amber-600 border border-amber-500/20">
              🟡 Atenção: {counts.atencao || 0}
            </span>
            <span className="px-2 py-1 rounded-lg bg-orange-500/10 text-orange-600 border border-orange-500/20">
              🟠 Recom.: {counts.recomendar || 0}
            </span>
            <span className="px-2 py-1 rounded-lg bg-rose-500/10 text-rose-600 border border-rose-500/20">
              🔴 Crítico: {counts.critico || 0}
            </span>
          </div>
        </div>

        {/* TELA ÚNICA DE DIAGNÓSTICO (FICHA DE INSPEÇÃO EM GRUPOS/ÁREAS) */}
        <div className="p-4 sm:p-6 bg-secondary/10 space-y-6 pb-12">
          <div className="space-y-6">
            {activeTemplate.grupos.map(grupo => {
              const itensDoGrupo = activeTemplate.itens.filter(i => i.grupo === grupo);
              if (itensDoGrupo.length === 0) return null;

              return (
                <div key={grupo} className="bg-card border border-border/80 rounded-2xl p-4 sm:p-5 space-y-4 shadow-2xs">
                  <div className="flex items-center justify-between border-b border-border/80 pb-3">
                    <h3 className="text-sm font-black uppercase tracking-wider text-foreground flex items-center gap-2">
                      <span className="w-2.5 h-2.5 rounded-full bg-primary" />
                      {grupo}
                    </h3>
                    <span className="text-xs font-bold text-muted-foreground bg-secondary px-2.5 py-1 rounded-full border border-border">
                      {itensDoGrupo.length} itens
                    </span>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                    {itensDoGrupo.map(item => {
                      const current = respostas[item.id] || { classificacao: 'nao_verificado', observacao: '' };
                      const isObsOpen = activeObsItemId === item.id || Boolean(current.observacao);

                      return (
                        <div key={item.id} className="p-3 bg-secondary/30 border border-border/60 rounded-xl space-y-2.5 flex flex-col justify-between">
                          <div className="flex items-start justify-between gap-2">
                            <span className="text-xs font-bold text-foreground leading-snug flex-1">
                              {item.nome}
                            </span>

                            <button
                              type="button"
                              onClick={() => setActiveObsItemId(activeObsItemId === item.id ? null : item.id)}
                              className={`p-1.5 rounded-lg text-[10px] font-bold transition-colors flex items-center gap-1 shrink-0 cursor-pointer ${
                                current.observacao 
                                  ? 'bg-primary/20 text-primary border border-primary/30' 
                                  : 'hover:bg-secondary text-muted-foreground'
                              }`}
                              title="Adicionar Observação"
                            >
                              <MessageSquare className="w-3.5 h-3.5" />
                              {current.observacao && <span className="w-1.5 h-1.5 rounded-full bg-primary" />}
                            </button>
                          </div>

                          {/* BOTOES DE CLASSIFICAÇÃO RÁPIDA (1 CLIQUE) */}
                          <div className="grid grid-cols-6 gap-1">
                            {(['ok', 'atencao', 'recomendar', 'critico', 'na', 'nao_verificado'] as ClassificacaoChecklist[]).map(key => {
                              const conf = CLASSIFICACAO_CONFIG[key];
                              const isSelected = current.classificacao === key;
                              const IconComp = conf.icon;

                              return (
                                <button
                                  key={key}
                                  type="button"
                                  onClick={() => handleClassificar(item.id, key)}
                                  className={`py-1.5 px-0.5 rounded-lg border text-[9px] font-black uppercase transition-all flex flex-col items-center justify-center gap-0.5 cursor-pointer ${
                                    isSelected 
                                      ? `${conf.bg} ${conf.text} ${conf.border} ring-2 ring-primary/30 shadow-xs font-extrabold scale-[1.02]` 
                                      : 'bg-card border-border/60 text-muted-foreground hover:bg-secondary opacity-60 hover:opacity-100'
                                  }`}
                                  title={conf.label}
                                >
                                  <IconComp className="w-3.5 h-3.5" />
                                  <span className="text-[8px] truncate max-w-full">{conf.label}</span>
                                </button>
                              );
                            })}
                          </div>

                          {/* OBSERVAÇÃO OPÇÃO DIGITAL */}
                          {isObsOpen && (
                            <div className="pt-1">
                              <input
                                type="text"
                                value={current.observacao}
                                onChange={e => handleObsChange(item.id, e.target.value)}
                                placeholder="Observação técnica (ex: folga, vazamento)..."
                                className="w-full bg-card border border-border rounded-lg px-2.5 py-1.5 text-xs text-foreground outline-none focus:ring-1 ring-primary/40"
                              />
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

      </div>

      {/* MODAL DE GERENCIAMENTO / EDIÇÃO DE CHECKLISTS */}
      <ChecklistManagerModal
        isOpen={isManagerOpen}
        onClose={() => setIsManagerOpen(false)}
      />
    </div>
  );
}
