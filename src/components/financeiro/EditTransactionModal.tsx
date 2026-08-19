import { useState, useMemo } from 'react';
import { useApp } from '@/contexts/AppContext';
import { CashFlowRecord } from '@/types/cashflow';
import type { FormaPagamento } from '@/types/mecanicaflow';
import { X, Save, Trash2, ArrowUp, ArrowDown } from 'lucide-react';
import { toast } from 'sonner';
import { format } from 'date-fns';

interface Props {
  record: CashFlowRecord;
  onClose: () => void;
}

const FORMAS: FormaPagamento[] = ['dinheiro', 'pix', 'debito', 'credito', 'boleto', 'crediario'];

export function EditTransactionModal({ record, onClose }: Props) {
  const { data, setData } = useApp();

  const isIncome = record.Valor >= 0;
  const initialDateStr = format(record.DataParsed, 'yyyy-MM-dd');

  const contactsList = useMemo(() => {
    const list: Array<{ name: string; label: string }> = [];
    const added = new Set<string>();

    (data.usuarios || []).forEach(u => {
      if (u.nome && !added.has(u.nome.toLowerCase())) {
        added.add(u.nome.toLowerCase());
        list.push({ name: u.nome, label: `${u.nome} (Usuário / ${u.perfil || 'Equipe'})` });
      }
    });

    const favs = data.favorecidos && data.favorecidos.length > 0 ? data.favorecidos : (data.destinatarios || []);
    favs.forEach(f => {
      if (f.nome && !added.has(f.nome.toLowerCase())) {
        added.add(f.nome.toLowerCase());
        list.push({ name: f.nome, label: `${f.nome} (Favorecido)` });
      }
    });

    (data.fornecedores || []).forEach(f => {
      if (f.nome && !added.has(f.nome.toLowerCase())) {
        added.add(f.nome.toLowerCase());
        list.push({ name: f.nome, label: `${f.nome} (Fornecedor)` });
      }
    });

    (data.clientes || []).forEach(c => {
      if (c.nome && !added.has(c.nome.toLowerCase())) {
        added.add(c.nome.toLowerCase());
        list.push({ name: c.nome, label: `${c.nome} (Cliente)` });
      }
    });

    return list;
  }, [data.usuarios, data.favorecidos, data.destinatarios, data.fornecedores, data.clientes]);

  const [descricao, setDescricao] = useState(record.Descrição || '');
  const [valor, setValor] = useState(String(Math.abs(record.Valor)));
  const [dataVal, setDataVal] = useState(initialDateStr);
  const [status, setStatus] = useState(
    (record.Status || '').toLowerCase().includes('realizado') || (record.Situação || '').toLowerCase().includes('quitad')
      ? 'realizado'
      : 'previsto'
  );
  const [formaPagamento, setFormaPagamento] = useState<FormaPagamento>(
    (record.FormaPagamento as FormaPagamento) || 'pix'
  );
  const [categoria, setCategoria] = useState(record.Categoria || '');
  const [cliente, setCliente] = useState(record.Cliente || '');

  const handleSave = () => {
    const valorNum = parseFloat(valor);
    if (isNaN(valorNum) || valorNum <= 0) {
      toast.error('Informe um valor válido.');
      return;
    }
    if (!descricao.trim()) {
      toast.error('Informe uma descrição.');
      return;
    }

    const isRealized = status === 'realizado';

    setData(prev => {
      let updatedVendas = [...(prev.vendas || [])];
      let updatedDespesas = [...(prev.despesas || [])];
      let updatedMovs = [...(prev.movimentacoesCaixa || [])];

      if (record.sourceType === 'venda' && record.id) {
        updatedVendas = updatedVendas.map(v => {
          if (v.id === record.id) {
            return {
              ...v,
              valorTotal: valorNum,
              dataVenda: dataVal,
              formaPagamento,
              status: isRealized ? 'paga' : 'pendente',
              clienteNome: cliente,
              observacoes: descricao,
            };
          }
          return v;
        });
      } else if (record.sourceType === 'despesa' && record.id) {
        updatedDespesas = updatedDespesas.map(d => {
          if (d.id === record.id) {
            return {
              ...d,
              valor: valorNum,
              descricao,
              dataVencimento: dataVal,
              dataPagamento: isRealized ? dataVal : undefined,
              pago: isRealized,
              formaPagamento,
              categoria,
              fornecedor: cliente,
              fornecedorId: cliente,
            };
          }
          return d;
        });
      } else if (record.sourceType === 'movimentacao' && record.id) {
        updatedMovs = updatedMovs.map(m => {
          if (m.id === record.id) {
            return {
              ...m,
              valor: valorNum,
              descricao,
              data: dataVal,
              tipo: isIncome ? 'entrada' : 'saida',
              status: isRealized ? 'realizado' : 'previsto',
              formaPagamento,
              categoria,
              responsavel: cliente,
            };
          }
          return m;
        });
      } else {
        // Lançamento geral se não foi encontrada origem específica
        const newMov = {
          id: record.id || crypto.randomUUID(),
          tipo: (isIncome ? 'entrada' : 'saida') as 'entrada' | 'saida',
          status: (isRealized ? 'realizado' : 'previsto') as 'realizado' | 'previsto',
          descricao,
          valor: valorNum,
          data: dataVal,
          formaPagamento,
          categoria,
          responsavel: cliente,
        };
        updatedMovs = [newMov, ...updatedMovs.filter(m => m.id !== record.id)];
      }

      return {
        ...prev,
        vendas: updatedVendas,
        despesas: updatedDespesas,
        movimentacoesCaixa: updatedMovs,
      };
    });

    toast.success('Lançamento atualizado com sucesso!');
    onClose();
  };

  const handleDelete = () => {
    if (!confirm('Deseja realmente excluir este lançamento do fluxo de caixa?')) return;

    setData(prev => {
      let updatedVendas = prev.vendas || [];
      let updatedDespesas = prev.despesas || [];
      let updatedMovs = prev.movimentacoesCaixa || [];

      if (record.sourceType === 'venda' && record.id) {
        updatedVendas = updatedVendas.filter(v => v.id !== record.id);
      } else if (record.sourceType === 'despesa' && record.id) {
        updatedDespesas = updatedDespesas.filter(d => d.id !== record.id);
      } else if (record.id) {
        updatedMovs = updatedMovs.filter(m => m.id !== record.id);
      }

      return {
        ...prev,
        vendas: updatedVendas,
        despesas: updatedDespesas,
        movimentacoesCaixa: updatedMovs,
      };
    });

    toast.success('Lançamento removido.');
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-background/80 backdrop-blur-sm p-4">
      <div className="bg-card border border-border rounded-2xl w-full max-w-md shadow-2xl overflow-hidden animate-in zoom-in-95 duration-200">
        {/* Header do Modal */}
        <div className="flex items-center justify-between p-5 border-b border-border bg-secondary/10">
          <div className="flex items-center gap-2">
            {isIncome ? (
              <div className="p-2 rounded-xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
                <ArrowUp className="w-5 h-5" />
              </div>
            ) : (
              <div className="p-2 rounded-xl bg-rose-500/10 text-rose-600 dark:text-rose-400">
                <ArrowDown className="w-5 h-5" />
              </div>
            )}
            <div>
              <h2 className="text-base font-black text-foreground">Editar Lançamento</h2>
              <p className="text-xs text-muted-foreground">
                {isIncome ? 'Entrada (Receita)' : 'Saída (Despesa)'}
              </p>
            </div>
          </div>
          <button onClick={onClose} className="p-1 hover:bg-secondary rounded-lg">
            <X className="w-5 h-5 text-muted-foreground" />
          </button>
        </div>

        {/* Corpo do Formulário */}
        <div className="p-6 space-y-4 max-h-[75vh] overflow-y-auto">
          {/* Status & Data */}
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <label className="text-[10px] font-black text-muted-foreground uppercase ml-1">
                Status
              </label>
              <select
                value={status}
                onChange={e => setStatus(e.target.value)}
                className="w-full px-3 py-2.5 bg-secondary border border-border rounded-xl text-xs font-bold outline-none"
              >
                <option value="realizado">Realizado / Pago</option>
                <option value="previsto">Previsto / Pendente</option>
              </select>
            </div>

            <div className="space-y-1.5">
              <label className="text-[10px] font-black text-muted-foreground uppercase ml-1">
                Data do Lançamento
              </label>
              <input
                type="date"
                value={dataVal}
                onChange={e => setDataVal(e.target.value)}
                className="w-full px-3 py-2.5 bg-secondary border border-border rounded-xl text-xs font-bold outline-none"
              />
            </div>
          </div>

          {/* Descrição */}
          <div className="space-y-1.5">
            <label className="text-[10px] font-black text-muted-foreground uppercase ml-1">
              Descrição
            </label>
            <input
              type="text"
              value={descricao}
              onChange={e => setDescricao(e.target.value)}
              placeholder="Ex: Pagamento de Fornecedor, Venda OS #123..."
              className="w-full px-4 py-2.5 bg-secondary border border-border rounded-xl text-sm font-semibold focus:ring-2 ring-primary/20 outline-none"
            />
          </div>

          {/* Valor & Forma de Pagamento */}
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <label className="text-[10px] font-black text-muted-foreground uppercase ml-1">
                Valor (R$)
              </label>
              <input
                type="number"
                step="0.01"
                value={valor}
                onChange={e => setValor(e.target.value)}
                className="w-full px-4 py-2.5 bg-secondary border border-border rounded-xl text-sm font-mono font-bold focus:ring-2 ring-primary/20 outline-none"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-[10px] font-black text-muted-foreground uppercase ml-1">
                Forma de Pagamento
              </label>
              <select
                value={formaPagamento}
                onChange={e => setFormaPagamento(e.target.value as FormaPagamento)}
                className="w-full px-3 py-2.5 bg-secondary border border-border rounded-xl text-xs font-bold outline-none capitalize"
              >
                {FORMAS.map(f => (
                  <option key={f} value={f} className="capitalize">
                    {f}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Cliente / Fornecedor / Favorecido */}
          <div className="space-y-1.5">
            <label className="text-[10px] font-black text-muted-foreground uppercase ml-1">
              Favorecido / Fornecedor / Cliente / Usuário
            </label>
            <input
              type="text"
              list="edit-contacts-datalist"
              value={cliente}
              onChange={e => setCliente(e.target.value)}
              placeholder="Digite o nome do favorecido, fornecedor ou usuário..."
              className="w-full px-4 py-2.5 bg-secondary border border-border rounded-xl text-sm font-semibold outline-none focus:ring-2 ring-primary/20"
            />
            <datalist id="edit-contacts-datalist">
              {contactsList.map((item, idx) => (
                <option key={idx} value={item.name}>
                  {item.label}
                </option>
              ))}
            </datalist>
          </div>

          {/* Categoria */}
          <div className="space-y-1.5">
            <label className="text-[10px] font-black text-muted-foreground uppercase ml-1">
              Categoria / DRE
            </label>
            <input
              type="text"
              value={categoria}
              onChange={e => setCategoria(e.target.value)}
              placeholder="Ex: Receitas de Serviços, Despesas Operacionais..."
              className="w-full px-4 py-2.5 bg-secondary border border-border rounded-xl text-sm font-semibold outline-none"
            />
          </div>
        </div>

        {/* Botoes de Acao */}
        <div className="p-5 border-t border-border bg-secondary/10 flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={handleDelete}
            className="px-3.5 py-2.5 bg-rose-500/10 text-rose-600 hover:bg-rose-500/20 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-all"
            title="Excluir Lançamento"
          >
            <Trash2 className="w-4 h-4" /> Excluir
          </button>

          <div className="flex gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2.5 bg-secondary text-muted-foreground rounded-xl text-xs font-bold hover:text-foreground transition-all"
            >
              Cancelar
            </button>
            <button
              type="button"
              onClick={handleSave}
              className="flex items-center gap-2 px-5 py-2.5 bg-primary text-primary-foreground rounded-xl text-xs font-black shadow-md hover:brightness-110 transition-all"
            >
              <Save className="w-4 h-4" /> Salvar
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
