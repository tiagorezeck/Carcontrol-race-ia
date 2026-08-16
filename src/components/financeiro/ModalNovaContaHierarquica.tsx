import React, { useState, useEffect, useMemo } from 'react';
import { X, Layers, Hash, CornerDownRight, CheckCircle2, AlertCircle } from 'lucide-react';
import { toast } from 'sonner';
import type { PlanoContaItem, TipoGrupoContabil } from '@/types/mecanicaflow';
import { 
  obterFilhosDiretos, 
  gerarProximoCodigo, 
  obterCaminhoAncestrais 
} from '@/utils/planoContasUtils';

interface ModalNovaContaHierarquicaProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: (novaConta: PlanoContaItem) => void;
  listaContas: PlanoContaItem[];
  parentPreselected?: PlanoContaItem | null;
}

const NOMETIPO_MAP: Record<TipoGrupoContabil, string> = {
  ativo: 'Ativo',
  passivo: 'Passivo',
  patrimonio: 'Patrimônio Líquido',
  receita: 'Receita Operacional',
  deducao: 'Deduções da Receita',
  custo: 'Custos Operacionais',
  despesa: 'Despesas Operacionais',
  financeiro: 'Resultado Financeiro',
  nao_operacional: 'Não Operacional',
};

export function ModalNovaContaHierarquica({
  isOpen,
  onClose,
  onSave,
  listaContas,
  parentPreselected,
}: ModalNovaContaHierarquicaProps) {
  // Lista de contas de nível 1
  const contasNivel1 = useMemo(() => {
    return obterFilhosDiretos('', listaContas);
  }, [listaContas]);

  // Estado do caminho hierárquico selecionado (ex: ['1', '1.1', '1.1.1'])
  const [caminho, setCaminho] = useState<string[]>([]);
  const [nomeConta, setNomeConta] = useState('');

  // Sincroniza estado ao abrir ou alterar pré-seleção
  useEffect(() => {
    if (isOpen) {
      setNomeConta('');
      if (parentPreselected) {
        const anc = obterCaminhoAncestrais(parentPreselected.codigo, listaContas);
        setCaminho(anc.length > 0 ? anc : [parentPreselected.codigo]);
      } else if (contasNivel1.length > 0) {
        setCaminho([contasNivel1[0].codigo]);
      } else {
        setCaminho([]);
      }
    }
  }, [isOpen, parentPreselected, listaContas, contasNivel1]);

  if (!isOpen) return null;

  // Código pai atual é o último elemento do caminho selecionado
  const codigoPaiAtual = caminho.length > 0 ? caminho[caminho.length - 1] : '';

  // Item correspondente ao pai atual
  const itemPai = listaContas.find((c) => c.codigo === codigoPaiAtual);

  // Calcula dinamicamente o próximo código livre
  const codigoGerado = gerarProximoCodigo(codigoPaiAtual, listaContas);

  // Herança do tipo e grupo do pai
  const tipoHerdado: TipoGrupoContabil = itemPai?.tipo || 'ativo';
  const grupoHerdado: string = itemPai?.grupo || itemPai?.nome || 'Geral';

  // Validação anti-duplicidade
  const jaExiste = listaContas.some((c) => c.codigo === codigoGerado);

  // Manipular alteração em qualquer nível da cascata
  const handleSelectLevel = (levelIndex: number, newCodigo: string) => {
    if (!newCodigo) {
      // Se selecionou a opção de criar diretamente no nível anterior
      setCaminho((prev) => prev.slice(0, levelIndex));
    } else {
      // Atualiza o nível selecionado e corta os níveis posteriores
      const novoCaminho = [...caminho.slice(0, levelIndex), newCodigo];
      setCaminho(novoCaminho);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();

    if (!nomeConta.trim()) {
      toast.error('Por favor, informe o Nome da Conta.');
      return;
    }

    if (jaExiste) {
      toast.error(`O código ${codigoGerado} já existe no Plano de Contas.`);
      return;
    }

    const novaConta: PlanoContaItem = {
      codigo: codigoGerado,
      nome: nomeConta.trim(),
      tipo: tipoHerdado,
      grupo: grupoHerdado,
    };

    onSave(novaConta);
  };

  // Renderiza a lista de selects em cascata
  const renderCascadeSelects = () => {
    const selects = [];

    // Nível 1 (Grande Grupo)
    selects.push(
      <div key="level-0" className="space-y-1.5">
        <label className="text-xs font-bold text-muted-foreground uppercase tracking-wider flex items-center gap-1.5">
          <Layers className="w-3.5 h-3.5 text-primary" /> Nível 1 - Grupo Principal
        </label>
        <select
          value={caminho[0] || ''}
          onChange={(e) => handleSelectLevel(0, e.target.value)}
          className="w-full px-3.5 py-2.5 bg-secondary text-foreground rounded-xl border border-border text-xs font-bold focus:outline-none focus:ring-2 focus:ring-primary/50"
        >
          {contasNivel1.map((c) => (
            <option key={c.codigo} value={c.codigo}>
              {c.codigo} - {c.nome}
            </option>
          ))}
        </select>
      </div>
    );

    // Subníveis subsequentes (renderiza dinamicamente enquanto o nível anterior tiver filhas)
    let currentDepth = 0;
    while (currentDepth < caminho.length) {
      const parentCode = caminho[currentDepth];
      const directChildren = obterFilhosDiretos(parentCode, listaContas);

      if (directChildren.length > 0) {
        const nextLevelIndex = currentDepth + 1;
        const selectedSubCode = caminho[nextLevelIndex] || '';

        selects.push(
          <div key={`level-${nextLevelIndex}`} className="space-y-1.5 pl-3 border-l-2 border-primary/30 ml-2">
            <label className="text-xs font-bold text-muted-foreground uppercase tracking-wider flex items-center gap-1.5">
              <CornerDownRight className="w-3.5 h-3.5 text-primary" /> Nível {nextLevelIndex + 1} - Subconta de [{parentCode}]
            </label>
            <select
              value={selectedSubCode}
              onChange={(e) => handleSelectLevel(nextLevelIndex, e.target.value)}
              className="w-full px-3.5 py-2.5 bg-secondary text-foreground rounded-xl border border-border text-xs font-bold focus:outline-none focus:ring-2 focus:ring-primary/50"
            >
              <option value="">
                ➕ -- Criar nova subconta aqui sob [{parentCode}] --
              </option>
              {directChildren.map((child) => (
                <option key={child.codigo} value={child.codigo}>
                  {child.codigo} - {child.nome}
                </option>
              ))}
            </select>
          </div>
        );
      }

      currentDepth++;
    }

    return selects;
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto animate-in fade-in duration-200">
      <div className="bg-card border border-border w-full max-w-xl rounded-3xl shadow-2xl overflow-hidden my-8">
        {/* Header */}
        <div className="p-6 bg-secondary/40 border-b border-border flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="p-2.5 bg-primary/10 rounded-2xl">
              <Layers className="w-6 h-6 text-primary" />
            </div>
            <div>
              <h3 className="text-base font-black text-foreground">Nova Conta no Plano de Contas</h3>
              <p className="text-xs text-muted-foreground">Seleção em cascata e numeração automática sequencial</p>
            </div>
          </div>
          <button
            onClick={onClose}
            type="button"
            className="p-2 text-muted-foreground hover:text-foreground hover:bg-secondary rounded-xl transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-6">
          {/* Cascata de Selects */}
          <div className="space-y-4 bg-secondary/20 p-4 rounded-2xl border border-border/60">
            <h4 className="text-xs font-black uppercase tracking-wider text-foreground/80 flex items-center gap-2">
              <span>Navegação Hierárquica</span>
              <span className="text-[10px] font-normal text-muted-foreground">(Selecione a conta pai)</span>
            </h4>
            {renderCascadeSelects()}
          </div>

          {/* Destaque do Código Gerado e Herança */}
          <div className="p-4 bg-primary/5 border border-primary/20 rounded-2xl flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
            <div className="space-y-1">
              <span className="text-[10px] font-black uppercase tracking-widest text-primary flex items-center gap-1">
                <Hash className="w-3 h-3" /> Próximo Código Sequencial Gerado
              </span>
              <div className="flex items-center gap-2">
                <span className="text-xl font-mono font-black text-foreground px-3 py-1 bg-card rounded-xl border border-primary/30 shadow-sm">
                  {codigoGerado}
                </span>
                {jaExiste ? (
                  <span className="flex items-center gap-1 text-xs font-bold text-status-danger bg-status-danger/10 px-2.5 py-1 rounded-lg">
                    <AlertCircle className="w-3.5 h-3.5" /> Código Ocupado
                  </span>
                ) : (
                  <span className="flex items-center gap-1 text-[11px] font-bold text-status-success bg-status-success/10 px-2.5 py-1 rounded-lg">
                    <CheckCircle2 className="w-3.5 h-3.5" /> Sequência Disponível
                  </span>
                )}
              </div>
            </div>

            <div className="text-left sm:text-right space-y-1 border-t sm:border-t-0 pt-2 sm:pt-0 border-border/50 w-full sm:w-auto">
              <div className="text-[10px] uppercase font-bold text-muted-foreground">Herança de Atributos</div>
              <div className="text-xs font-black text-foreground">
                Natureza: <span className="text-primary">{NOMETIPO_MAP[tipoHerdado] || tipoHerdado}</span>
              </div>
              <div className="text-[11px] font-medium text-muted-foreground">
                Grupo: <span className="font-bold text-foreground">{grupoHerdado}</span>
              </div>
            </div>
          </div>

          {/* Campo do Nome da Conta */}
          <div className="space-y-1.5">
            <label className="text-xs font-bold text-foreground flex items-center gap-1">
              Nome/Descrição da Nova Conta <span className="text-status-danger">*</span>
            </label>
            <input
              type="text"
              required
              autoFocus
              placeholder="Ex: Banco Itaú - Conta Corrente, Softwares de Gestão..."
              value={nomeConta}
              onChange={(e) => setNomeConta(e.target.value)}
              className="w-full px-4 py-3 bg-secondary text-foreground rounded-xl border border-border text-xs font-bold focus:outline-none focus:ring-2 focus:ring-primary/50 placeholder:font-normal placeholder:text-muted-foreground/60"
            />
            <p className="text-[11px] text-muted-foreground">
              Digite uma descrição clara para identificar esta conta nas movimentações e relatórios.
            </p>
          </div>

          {/* Botões de Ação */}
          <div className="flex items-center justify-end gap-3 pt-4 border-t border-border">
            <button
              type="button"
              onClick={onClose}
              className="px-5 py-2.5 bg-secondary text-foreground rounded-xl font-bold text-xs hover:bg-secondary/80 transition-all border border-border"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={jaExiste || !nomeConta.trim()}
              className="px-6 py-2.5 bg-primary text-white rounded-xl font-black text-xs hover:opacity-90 shadow-lg shadow-primary/20 transition-all disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2"
            >
              <CheckCircle2 className="w-4 h-4" /> Salvar Conta
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
