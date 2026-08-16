"use client";

import { useState, useMemo } from 'react';
import { useApp } from '@/contexts/AppContext';
import { 
  Plus, Edit2, Trash2, Search, 
  Download, CornerDownRight, Layers, FolderTree
} from 'lucide-react';
import * as XLSX from 'xlsx';
import { CadastroModal } from '@/components/cadastros/CadastroModal';
import { ModalNovaContaHierarquica } from '@/components/financeiro/ModalNovaContaHierarquica';
import { toast } from 'sonner';
import type { PlanoContaItem, TipoGrupoContabil } from '@/types/mecanicaflow';

const GRUPOS_CONTABEIS: { key: TipoGrupoContabil; label: string; desc: string; color: string; badgeBg: string }[] = [
  { key: 'ativo', label: 'Ativo', desc: 'Bens, direitos e disponibilidades', color: 'text-blue-500', badgeBg: 'bg-blue-500/10 text-blue-500 border-blue-500/20' },
  { key: 'passivo', label: 'Passivo', desc: 'Obrigações e dívidas com terceiros', color: 'text-amber-500', badgeBg: 'bg-amber-500/10 text-amber-500 border-amber-500/20' },
  { key: 'patrimonio', label: 'Patrimônio Líquido', desc: 'Capital social, reservas e lucros', color: 'text-purple-500', badgeBg: 'bg-purple-500/10 text-purple-500 border-purple-500/20' },
  { key: 'receita', label: 'Receita', desc: 'Faturamento bruto operacional', color: 'text-status-success', badgeBg: 'bg-status-success/10 text-status-success border-status-success/20' },
  { key: 'deducao', label: 'Deduções', desc: 'Impostos e devoluções sobre vendas', color: 'text-rose-400', badgeBg: 'bg-rose-400/10 text-rose-400 border-rose-400/20' },
  { key: 'custo', label: 'Custos', desc: 'Custo de Peças (CMV) e Mão de Obra', color: 'text-status-danger', badgeBg: 'bg-status-danger/10 text-status-danger border-status-danger/20' },
  { key: 'despesa', label: 'Despesas', desc: 'Fixas, administrativas e operacionais', color: 'text-status-warning', badgeBg: 'bg-status-warning/10 text-status-warning border-status-warning/20' },
  { key: 'financeiro', label: 'Resultado Financeiro', desc: 'Juros, tarifas bancárias e rendimentos', color: 'text-indigo-500', badgeBg: 'bg-indigo-500/10 text-indigo-500 border-indigo-500/20' },
  { key: 'nao_operacional', label: 'Não Operacional', desc: 'Outros ganhos e perdas extraordinárias', color: 'text-slate-400', badgeBg: 'bg-slate-400/10 text-slate-400 border-slate-400/20' },
];

export function PlanoContasTab() {
  const { data, setData } = useApp();
  const [busca, setBusca] = useState('');
  const [filtroTipo, setFiltroTipo] = useState<TipoGrupoContabil | 'todos'>('todos');
  
  // Modal de criação hierárquica em cascata
  const [modalHierarquicoOpen, setModalHierarquicoOpen] = useState(false);
  const [parentPreselected, setParentPreselected] = useState<PlanoContaItem | null>(null);

  // Modal de edição existente
  const [modalEditOpen, setModalEditOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<PlanoContaItem | null>(null);

  const listaContas: PlanoContaItem[] = data.planoContas || [];

  // Ordenação hierárquica pelo código numérico (ex: 1, 1.1, 1.1.01, 2)
  const contasOrdenadas = useMemo(() => {
    return [...listaContas].sort((a, b) => {
      return a.codigo.localeCompare(b.codigo, undefined, { numeric: true, sensitivity: 'base' });
    });
  }, [listaContas]);

  const contasFiltradas = useMemo(() => {
    return contasOrdenadas.filter(c => {
      if (!c) return false;
      const codigo = (c.codigo || '').toLowerCase();
      const nome = (c.nome || '').toLowerCase();
      const grupo = (c.grupo || '').toLowerCase();
      const query = (busca || '').toLowerCase();
      const matchesSearch = codigo.includes(query) || nome.includes(query) || grupo.includes(query);
      const matchesType = filtroTipo === 'todos' || c.tipo === filtroTipo;
      return matchesSearch && matchesType;
    });
  }, [contasOrdenadas, busca, filtroTipo]);

  // Salvar nova conta a partir do modal hierárquico
  const handleSaveNovaConta = (novaConta: PlanoContaItem) => {
    setData(prev => {
      const existingIdx = prev.planoContas.findIndex(c => c.codigo === novaConta.codigo);
      if (existingIdx >= 0) {
        toast.error(`Já existe uma conta com o código ${novaConta.codigo}.`);
        return prev;
      }
      return { ...prev, planoContas: [...prev.planoContas, novaConta] };
    });

    toast.success(`Nova conta [${novaConta.codigo}] cadastrada no plano!`);
    setModalHierarquicoOpen(false);
    setParentPreselected(null);
  };

  // Editar conta existente
  const handleSaveEdit = (values: Record<string, unknown>) => {
    if (!editingItem) return;

    const itemAtualizado: PlanoContaItem = {
      codigo: String(values.codigo).trim(),
      nome: String(values.nome).trim(),
      tipo: values.tipo as TipoGrupoContabil,
      grupo: String(values.grupo || 'Geral').trim(),
    };

    setData(prev => {
      const novasContas = [...prev.planoContas];
      const idx = novasContas.findIndex(c => c.codigo === editingItem.codigo);
      if (idx >= 0) {
        novasContas[idx] = itemAtualizado;
      }
      return { ...prev, planoContas: novasContas };
    });

    toast.success("Conta contábil atualizada com sucesso!");
    setModalEditOpen(false);
    setEditingItem(null);
  };

  const handleDelete = (codigo: string) => {
    const temFilhas = listaContas.some(c => c.codigo !== codigo && c.codigo.startsWith(codigo + '.'));
    if (temFilhas) {
      toast.error("Remova as subcontas filhas antes de excluir este grupo.");
      return;
    }

    if (confirm(`Deseja realmente excluir a conta [${codigo}]?`)) {
      setData(prev => ({
        ...prev,
        planoContas: prev.planoContas.filter(c => c.codigo !== codigo)
      }));
      toast.success("Conta removida do plano de contas.");
    }
  };

  const handleAddSubAccount = (parent: PlanoContaItem) => {
    setParentPreselected(parent);
    setModalHierarquicoOpen(true);
  };

  const exportarExcel = () => {
    try {
      const rows = contasOrdenadas.map(c => {
        const configGrupo = GRUPOS_CONTABEIS.find(g => g.key === c.tipo);
        const profundidade = c.codigo.split('.').length;
        return {
          'Código Contábil': c.codigo,
          'Nome da Conta': c.nome,
          'Grupo Principal': configGrupo?.label || c.tipo,
          'Natureza / Categoria': c.grupo,
          'Nível Hierárquico': profundidade
        };
      });

      const worksheet = XLSX.utils.json_to_sheet(rows);
      
      worksheet['!cols'] = [
        { wch: 18 },
        { wch: 40 },
        { wch: 25 },
        { wch: 25 },
        { wch: 18 },
      ];

      const workbook = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(workbook, worksheet, 'Plano de Contas');

      const dataHoje = new Date().toISOString().split('T')[0];
      XLSX.writeFile(workbook, `Plano_de_Contas_CARCONTROL_${dataHoje}.xlsx`);
      toast.success('Plano de Contas exportado para Excel com sucesso!');
    } catch (e) {
      console.error(e);
      toast.error('Erro ao exportar arquivo Excel.');
    }
  };

  return (
    <div className="space-y-6 animate-in fade-in duration-500">
      {/* Header com Ações */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="p-2.5 bg-primary/10 rounded-xl">
            <FolderTree className="w-6 h-6 text-primary" />
          </div>
          <div>
            <h2 className="text-lg font-black text-foreground">Plano de Contas Estruturado</h2>
            <p className="text-xs text-muted-foreground">Hierarquia contábil padronizada em 9 grupos estratégicos</p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button 
            onClick={exportarExcel}
            className="touch-button flex items-center gap-2 px-4 py-2 bg-secondary text-foreground rounded-xl font-bold text-xs hover:bg-secondary/80 transition-all border border-border"
          >
            <Download className="w-4 h-4 text-primary" /> Exportar Excel
          </button>
          <button 
            onClick={() => { setParentPreselected(null); setModalHierarquicoOpen(true); }}
            className="touch-button flex items-center gap-2 px-5 py-2 bg-primary text-white rounded-xl font-black text-xs hover:opacity-90 shadow-lg shadow-primary/20 transition-all"
          >
            <Plus className="w-4 h-4" /> Nova Conta
          </button>
        </div>
      </div>

      {/* Barra de Busca e Filtros por Grupo */}
      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <input 
            type="text" 
            placeholder="Buscar por código (ex: 1.1), nome ou grupo..." 
            value={busca} 
            onChange={e => setBusca(e.target.value)}
            className="w-full pl-10 pr-4 py-2.5 bg-secondary text-foreground rounded-xl border border-border text-xs focus:outline-none focus:ring-2 focus:ring-primary/50" 
          />
        </div>

        <div className="flex items-center gap-1 bg-muted p-1 rounded-xl overflow-x-auto scrollbar-thin">
          <button 
            onClick={() => setFiltroTipo('todos')}
            className={`px-3 py-1.5 rounded-lg text-[10px] font-black uppercase tracking-widest transition-all whitespace-nowrap ${
              filtroTipo === 'todos' ? 'bg-card text-foreground shadow-sm' : 'text-muted-foreground hover:text-foreground'
            }`}
          >
            Todos ({listaContas.length})
          </button>
          {GRUPOS_CONTABEIS.map(g => {
            const count = listaContas.filter(c => c.tipo === g.key).length;
            if (count === 0 && filtroTipo !== g.key) return null;
            return (
              <button 
                key={g.key}
                onClick={() => setFiltroTipo(g.key)}
                className={`px-3 py-1.5 rounded-lg text-[10px] font-black uppercase tracking-widest transition-all whitespace-nowrap flex items-center gap-1.5 ${
                  filtroTipo === g.key ? 'bg-card text-primary shadow-sm' : 'text-muted-foreground hover:text-foreground'
                }`}
              >
                <span>{g.label}</span>
                <span className="opacity-60 font-mono">({count})</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* ÁRVORE HIERÁRQUICA DE CONTAS CONTÁBEIS */}
      <div className="bg-card border border-border rounded-[2rem] overflow-hidden shadow-sm">
        <div className="p-4 bg-secondary/30 border-b border-border flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Layers className="w-4 h-4 text-primary" />
            <span className="text-xs font-black uppercase tracking-widest text-foreground">Estrutura de Contas</span>
          </div>
          <span className="text-[10px] text-muted-foreground font-bold uppercase">{contasFiltradas.length} conta(s) exibida(s)</span>
        </div>

        <div className="divide-y divide-border/60">
          {contasFiltradas.map((conta) => {
            const nivel = conta.codigo.split('.').length;
            const configGrupo = GRUPOS_CONTABEIS.find(g => g.key === conta.tipo);

            const indentPadding = Math.min((nivel - 1) * 24, 96);

            return (
              <div 
                key={conta.codigo} 
                className={`flex items-center justify-between p-3.5 sm:px-6 hover:bg-secondary/20 transition-all group ${
                  nivel === 1 ? 'bg-secondary/40 font-black' : nivel === 2 ? 'bg-secondary/10' : ''
                }`}
              >
                <div 
                  className="flex items-center gap-3 flex-1 min-w-0 pr-4"
                  style={{ paddingLeft: `${indentPadding}px` }}
                >
                  {nivel > 1 && (
                    <CornerDownRight className="w-3.5 h-3.5 text-muted-foreground/40 shrink-0" />
                  )}

                  <span className={`text-xs font-mono font-bold px-2 py-0.5 rounded border shrink-0 ${
                    nivel === 1 ? 'bg-primary text-white border-primary' : 'bg-card border-border text-muted-foreground'
                  }`}>
                    {conta.codigo}
                  </span>

                  <div className="flex flex-col sm:flex-row sm:items-center gap-1 sm:gap-3 min-w-0 flex-1">
                    <span className={`text-xs ${nivel === 1 ? 'font-black text-foreground text-sm' : 'font-bold text-foreground'} truncate`}>
                      {conta.nome}
                    </span>

                    <div className="flex items-center gap-2 shrink-0">
                      <span className={`text-[8px] font-black uppercase px-2 py-0.5 rounded-full border ${configGrupo?.badgeBg || 'bg-secondary text-muted-foreground'}`}>
                        {configGrupo?.label || conta.tipo}
                      </span>
                      {conta.grupo && (
                        <span className="text-[9px] font-bold text-muted-foreground/70 uppercase hidden md:inline">
                          • {conta.grupo}
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                {/* Ações */}
                <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                  <button 
                    onClick={() => handleAddSubAccount(conta)}
                    className="p-1.5 hover:bg-primary/10 text-muted-foreground hover:text-primary rounded-lg transition-colors flex items-center gap-1 text-[10px] font-bold uppercase"
                    title="Adicionar Subconta"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span className="hidden lg:inline">Subconta</span>
                  </button>
                  <button 
                    onClick={() => { setEditingItem(conta); setModalEditOpen(true); }}
                    className="p-1.5 hover:bg-secondary text-muted-foreground hover:text-foreground rounded-lg transition-colors"
                    title="Editar Conta"
                  >
                    <Edit2 className="w-3.5 h-3.5" />
                  </button>
                  <button 
                    onClick={() => handleDelete(conta.codigo)}
                    className="p-1.5 hover:bg-status-danger/10 text-muted-foreground hover:text-status-danger rounded-lg transition-colors"
                    title="Excluir Conta"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            );
          })}

          {contasFiltradas.length === 0 && (
            <div className="p-12 text-center text-muted-foreground italic text-xs">
              Nenhuma conta contábil encontrada com os filtros aplicados.
            </div>
          )}
        </div>
      </div>

      {/* MODAL DE CRIAÇÃO HIERÁRQUICA */}
      <ModalNovaContaHierarquica
        isOpen={modalHierarquicoOpen}
        onClose={() => { setModalHierarquicoOpen(false); setParentPreselected(null); }}
        onSave={handleSaveNovaConta}
        listaContas={listaContas}
        parentPreselected={parentPreselected}
      />

      {/* MODAL DE EDIÇÃO */}
      {modalEditOpen && editingItem && (
        <CadastroModal
          title={`Editar Conta [${editingItem.codigo}]`}
          initialValues={editingItem}
          fields={[
            { 
              key: 'codigo', 
              label: 'Código Contábil', 
              required: true,
              placeholder: 'Ex: 1.1.01'
            },
            { key: 'nome', label: 'Nome da Conta', required: true, placeholder: 'Ex: Venda de Peças Nacionais...' },
            { 
              key: 'tipo', 
              label: 'Grupo Contábil Principal', 
              type: 'select' as const, 
              required: true, 
              options: GRUPOS_CONTABEIS.map(g => ({ value: g.key, label: `${g.label} — ${g.desc}` })) 
            },
            { key: 'grupo', label: 'Subgrupo / Natureza DRE', required: true, placeholder: 'Ex: Ativo Circulante, Despesas Fixas...' },
          ]}
          onSave={handleSaveEdit}
          onClose={() => { setModalEditOpen(false); setEditingItem(null); }}
        />
      )}
    </div>
  );
}
