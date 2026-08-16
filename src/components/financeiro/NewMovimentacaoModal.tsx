import { useState, useMemo } from 'react';
import { useApp } from '@/contexts/AppContext';
import type { TipoMovimentacao, StatusMovimentacao, FormaPagamento } from '@/types/mecanicaflow';
import { X, Plus, CreditCard, Calendar, AlertCircle } from 'lucide-react';
import { toast } from 'sonner';
import { SearchableCombobox, type ComboboxOption } from '@/components/ui/SearchableCombobox';
import { calculateCreditCardDueDate } from '@/utils/creditCard';

interface Props {
  onClose: () => void;
  defaultTipo?: TipoMovimentacao;
}

const TIPOS: { key: TipoMovimentacao; label: string }[] = [
  { key: 'entrada', label: '↑ Entrada (Receber)' },
  { key: 'saida', label: '↓ Saída (Pagar)' },
  { key: 'transferencia', label: '↔ Transferência' },
];

const STATUS_OPTIONS: { key: StatusMovimentacao; label: string }[] = [
  { key: 'realizado', label: 'Realizado' },
  { key: 'previsto', label: 'Previsto' },
];

const FORMAS: FormaPagamento[] = ['dinheiro', 'pix', 'debito', 'credito', 'boleto', 'crediario'];

export function NewMovimentacaoModal({ onClose, defaultTipo = 'entrada' }: Props) {
  const { data, setData } = useApp();
  const [tipo, setTipo] = useState<TipoMovimentacao>(defaultTipo);
  const [status, setStatus] = useState<StatusMovimentacao>('realizado');
  const [descricao, setDescricao] = useState('');
  const [valor, setValor] = useState('');
  const [dataVal, setDataVal] = useState(new Date().toISOString().split('T')[0]);
  const [formaPagamento, setFormaPagamento] = useState<FormaPagamento>('pix');
  const [contaId, setContaId] = useState(data.contasBancarias?.[0]?.id || '');
  const [contaDestinoId, setContaDestinoId] = useState('');
  const [responsavel, setResponsavel] = useState('');
  const [categoria, setCategoria] = useState('');

  const selectedConta = useMemo(() => {
    return (data.contasBancarias || []).find(c => c.id === contaId);
  }, [data.contasBancarias, contaId]);

  const hasCreditCardFeature = Boolean(
    selectedConta?.type === 'credit_card' || 
    selectedConta?.hasCreditCard || 
    (selectedConta?.limit && selectedConta.limit > 0)
  );

  const isCreditCard = formaPagamento === 'credito' || selectedConta?.type === 'credit_card';

  // Calcula data de vencimento da fatura do cartão
  const creditCardDueDate = useMemo(() => {
    if (!hasCreditCardFeature || !selectedConta) return null;
    return calculateCreditCardDueDate(
      dataVal, 
      selectedConta.closingDay || 25, 
      selectedConta.dueDay || 5
    );
  }, [hasCreditCardFeature, selectedConta, dataVal]);

  const contasOptions = useMemo<ComboboxOption[]>(() => {
    return (data.contasBancarias || []).map(c => {
      const isPureCard = c.type === 'credit_card';
      const hasCredit = c.hasCreditCard || isPureCard || Boolean(c.limit && c.limit > 0);
      const isMixed = (c.type === 'integrated' || c.hasPix || c.hasDebitCard) && hasCredit && !isPureCard;
      
      const typeLabel = isPureCard ? 'Cartão de Crédito'
        : isMixed ? 'Conta Mista (Saldo + Pix + Cartão)'
        : c.type === 'cash' ? 'Dinheiro / Caixa'
        : c.type === 'reserve' ? 'Cofre Reserva'
        : c.type === 'savings' ? 'Poupança'
        : 'Conta Corrente';

      const saldoInfo = isPureCard
        ? `Limite: R$ ${(c.limit || 0).toFixed(2)} (Fecha dia ${c.closingDay || 1})`
        : isMixed
        ? `Saldo: R$ ${(c.saldo || 0).toFixed(2)} | Limite Cartão: R$ ${(c.limit || 0).toFixed(2)}`
        : `Saldo: R$ ${(c.saldo || 0).toFixed(2)}`;

      return {
        value: c.id,
        label: c.label || c.name || c.nome || 'Conta',
        sublabel: saldoInfo,
        badge: `${c.institution || c.banco || 'Banco'} • ${typeLabel}`
      };
    });
  }, [data.contasBancarias]);

  const categoriasOptions = useMemo<ComboboxOption[]>(() => {
    return (data.planoContas || []).map(c => ({
      value: c.codigo,
      label: `${c.codigo} - ${c.nome}`,
      sublabel: c.tipo === 'receita' ? 'Receita' : c.tipo === 'despesa' ? 'Despesa' : 'Geral',
      badge: c.tipo === 'receita' ? 'Receita' : 'Despesa'
    }));
  }, [data.planoContas]);

  const handleAccountChange = (newAccId: string) => {
    setContaId(newAccId);
    const acc = data.contasBancarias?.find(c => c.id === newAccId);
    if (acc?.type === 'credit_card') {
      setFormaPagamento('credito');
    }
  };

  const salvar = () => {
    if (!descricao.trim() || !valor) { toast.error('Preencha descrição e valor'); return; }
    if (!contaId) { toast.error('Selecione uma conta para o lançamento'); return; }

    const valorNum = Number(valor);
    const contaSelecionada = data.contasBancarias?.find(c => c.id === contaId);

    setData(prev => {
      // Atualiza o saldo da conta se o status for 'realizado'
      const novasContas = (prev.contasBancarias || []).map(c => {
        if (c.id === contaId && status === 'realizado') {
          const ajuste = tipo === 'entrada' ? valorNum : -valorNum;
          return { ...c, saldo: (c.saldo || 0) + ajuste };
        }
        if (tipo === 'transferencia' && c.id === contaDestinoId && status === 'realizado') {
          return { ...c, saldo: (c.saldo || 0) + valorNum };
        }
        return c;
      });

      return {
        ...prev,
        contasBancarias: novasContas,
        movimentacoesCaixa: [...prev.movimentacoesCaixa, {
          id: crypto.randomUUID(),
          tipo,
          status,
          descricao: isCreditCard && creditCardDueDate 
            ? `${descricao} (Fatura Venc: ${creditCardDueDate.split('-').reverse().join('/')})`
            : descricao,
          valor: valorNum,
          data: dataVal,
          formaPagamento: status === 'realizado' ? formaPagamento : undefined,
          contaId,
          banco: contaSelecionada?.label || contaSelecionada?.nome,
          responsavel: responsavel || undefined,
          categoria: categoria || undefined,
        }],
      };
    });

    toast.success('Movimentação registrada e saldo atualizado!');
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-background/80 backdrop-blur-sm p-4">
      <div className="bg-card border border-border rounded-2xl w-full max-w-md shadow-2xl overflow-hidden animate-in zoom-in-95 duration-200">
        <div className="flex items-center justify-between p-5 border-b border-border bg-secondary/10">
          <h2 className="text-base font-black text-foreground">Nova Movimentação / Lançamento</h2>
          <button onClick={onClose} className="p-1 hover:bg-secondary rounded-lg"><X className="w-5 h-5 text-muted-foreground" /></button>
        </div>
        
        <div className="p-6 space-y-4 max-h-[80vh] overflow-y-auto">
          <div className="flex gap-1 bg-muted p-1 rounded-xl">
            {TIPOS.map(t => (
              <button key={t.key} onClick={() => setTipo(t.key)}
                className={`flex-1 py-2 rounded-lg text-[10px] font-black uppercase tracking-wider transition-all ${
                  tipo === t.key
                    ? t.key === 'entrada' ? 'bg-status-success text-white shadow-sm'
                      : t.key === 'saida' ? 'bg-status-danger text-white shadow-sm'
                      : 'bg-status-info text-white shadow-sm'
                    : 'text-muted-foreground hover:text-foreground'
                }`}>{t.label}</button>
            ))}
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <label className="text-[10px] font-black text-muted-foreground uppercase ml-1">Status</label>
              <select value={status} onChange={e => setStatus(e.target.value as StatusMovimentacao)}
                className="w-full px-3 py-2.5 bg-secondary border border-border rounded-xl text-xs font-bold outline-none">
                {STATUS_OPTIONS.map(s => <option key={s.key} value={s.key}>{s.label}</option>)}
              </select>
            </div>
            <div className="space-y-1.5">
              <label className="text-[10px] font-black text-muted-foreground uppercase ml-1">Data da Operação</label>
              <input type="date" value={dataVal} onChange={e => setDataVal(e.target.value)}
                className="w-full px-3 py-2.5 bg-secondary border border-border rounded-xl text-xs font-bold outline-none" />
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="text-[10px] font-black text-muted-foreground uppercase ml-1">
              {tipo === 'transferencia' ? 'Conta de Origem' : 'Conta / Cartão'}
            </label>
            <SearchableCombobox
              options={contasOptions}
              value={contaId}
              onChange={handleAccountChange}
              placeholder="Digite para buscar conta ou cartão..."
            />
          </div>

          {/* Destaque Cartão de Crédito com Data de Vencimento da Fatura */}
          {isCreditCard && (
            <div className="p-3 bg-purple-50 dark:bg-purple-950/40 border border-purple-200 dark:border-purple-800 rounded-xl space-y-1.5 text-xs text-purple-900 dark:text-purple-200">
              <div className="flex items-center gap-1.5 font-black text-purple-700 dark:text-purple-300">
                <CreditCard size={14} /> Cartão de Crédito Selecionado
              </div>
              <p className="text-[11px] leading-relaxed">
                Fechamento: <strong>Dia {selectedConta?.closingDay || 1}</strong> | Vencimento: <strong>Dia {selectedConta?.dueDay || 10}</strong>
              </p>
              {creditCardDueDate && (
                <div className="flex items-center gap-1 text-[11px] font-bold text-purple-800 dark:text-purple-200 bg-purple-100 dark:bg-purple-900/50 px-2 py-1 rounded-lg mt-1">
                  <Calendar size={12} />
                  <span>Cai na fatura de vencimento: <strong>{creditCardDueDate.split('-').reverse().join('/')}</strong></span>
                </div>
              )}
            </div>
          )}

          {tipo === 'transferencia' && (
            <div className="space-y-1.5">
              <label className="text-[10px] font-black text-muted-foreground uppercase ml-1">Conta de Destino</label>
              <SearchableCombobox
                options={contasOptions.filter(c => c.value !== contaId)}
                value={contaDestinoId}
                onChange={setContaDestinoId}
                placeholder="Digite para buscar conta de destino..."
              />
            </div>
          )}

          <div className="space-y-1.5">
            <label className="text-[10px] font-black text-muted-foreground uppercase ml-1">Plano de Contas / Categoria</label>
            <SearchableCombobox
              options={categoriasOptions}
              value={categoria}
              onChange={setCategoria}
              placeholder="Digite o código ou nome da categoria..."
              allowCustom={true}
              customBadgeText="Personalizado"
            />
          </div>

          <div className="space-y-1.5">
            <label className="text-[10px] font-black text-muted-foreground uppercase ml-1">Descrição</label>
            <input type="text" placeholder="Ex: Compra de Peças, Pagamento Aluguel, Aporte..." value={descricao} onChange={e => setDescricao(e.target.value)}
              className="w-full px-4 py-2.5 bg-secondary border border-border rounded-xl text-sm focus:ring-2 ring-primary/20 outline-none" />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <label className="text-[10px] font-black text-muted-foreground uppercase ml-1">Valor (R$)</label>
              <input type="number" step="0.01" placeholder="0.00" value={valor} onChange={e => setValor(e.target.value)}
                className="w-full px-4 py-2.5 bg-secondary border border-border rounded-xl text-sm font-mono font-bold focus:ring-2 ring-primary/20 outline-none" />
            </div>
            <div className="space-y-1.5">
              <label className="text-[10px] font-black text-muted-foreground uppercase ml-1">Forma</label>
              <select value={formaPagamento} onChange={e => setFormaPagamento(e.target.value as FormaPagamento)}
                className="w-full px-3 py-2.5 bg-secondary border border-border rounded-xl text-xs font-bold outline-none">
                {FORMAS.map(f => <option key={f} value={f} className="capitalize">{f}</option>)}
              </select>
            </div>
          </div>
        </div>

        <div className="p-5 border-t border-border bg-secondary/10 flex gap-3">
          <button onClick={onClose} className="flex-1 py-3 bg-secondary text-muted-foreground rounded-xl text-sm font-bold hover:text-foreground transition-all">Cancelar</button>
          <button onClick={salvar} className="flex-1 flex items-center justify-center gap-2 py-3 bg-primary text-white rounded-xl text-sm font-black shadow-lg shadow-primary/20 hover:scale-[1.02] active:scale-95 transition-all">
            <Plus className="w-4 h-4" /> Registrar
          </button>
        </div>
      </div>
    </div>
  );
}
