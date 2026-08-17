import { useState } from 'react';
import { useApp } from '@/contexts/AppContext';
import { BookOpen, Landmark, Target } from 'lucide-react';
import type { FinancialAccount, MovimentacaoCaixa, Despesa } from '@/types/mecanicaflow';
import { toast } from 'sonner';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { PlanoContasTab } from '@/components/financeiro/PlanoContasTab';
import { MetasFinanceirasTab } from '@/components/financeiro/MetasFinanceirasTab';
import { AccountsView } from './AccountsView';
import { CreditCardInvoiceModal } from './CreditCardInvoiceModal';
import { BankReconciliationView } from './BankReconciliationView';

export function ContasBancarias() {
  const { data, setData } = useApp();
  const [isPlanoContasOpen, setIsPlanoContasOpen] = useState(false);
  const [isMetasOpen, setIsMetasOpen] = useState(false);
  const [isReconciliationOpen, setIsReconciliationOpen] = useState(false);
  const [invoiceAccount, setInvoiceAccount] = useState<FinancialAccount | null>(null);

  const handleSaveAccount = (account: FinancialAccount) => {
    setData(prev => {
      const existing = [...(prev.contasBancarias || [])];
      const index = existing.findIndex(c => c.id === account.id);
      if (index >= 0) {
        existing[index] = {
          ...existing[index],
          ...account,
          label: account.label || account.name || account.nome || '',
          name: account.label || account.name || account.nome || '',
          nome: account.label || account.name || account.nome || '',
          institution: account.institution || account.banco || '',
          banco: account.institution || account.banco || '',
          saldo: account.initialBalance ?? account.saldo ?? 0
        };
      } else {
        existing.push({
          ...account,
          label: account.label || account.name || account.nome || '',
          name: account.label || account.name || account.nome || '',
          nome: account.label || account.name || account.nome || '',
          institution: account.institution || account.banco || '',
          banco: account.institution || account.banco || '',
          saldo: account.initialBalance ?? account.saldo ?? 0
        });
      }
      return { ...prev, contasBancarias: existing };
    });
    toast.success(`Conta "${account.label || account.nome}" salva com sucesso!`);
  };

  const handleRemoveAccount = (id: string) => {
    setData(prev => ({
      ...prev,
      contasBancarias: (prev.contasBancarias || []).filter(c => c.id !== id)
    }));
    toast.success("Conta removida.");
  };

  // Adiciona transação (usado na conciliação ou fatura do cartão)
  const handleAddTransaction = (tx: Partial<MovimentacaoCaixa>) => {
    const newTxId = 'mov_' + Date.now() + '_' + Math.random().toString(36).substring(2, 6);
    const newMov: MovimentacaoCaixa = {
      id: newTxId,
      tipo: tx.tipo || 'saida',
      descricao: tx.descricao || 'Movimentação Bancária',
      valor: Number(tx.valor) || 0,
      data: tx.data || new Date().toISOString().split('T')[0],
      categoria: tx.categoria || 'Despesas Gerais',
      formaPagamento: (tx.formaPagamento || 'pix') as MovimentacaoCaixa['formaPagamento'],
      contaId: tx.contaId || tx.toAccountId,
      toAccountId: tx.toAccountId || tx.contaId,
      status: 'confirmado'
    };

    setData(prev => {
      const updatedMovs = [newMov, ...(prev.movimentacoesCaixa || [])];
      let updatedDespesas = prev.despesas || [];

      // Se for saída, sincroniza com despesas para relatórios de DRE / Contas a Pagar
      if (newMov.tipo === 'saida') {
        const newDespesa: Despesa = {
          id: 'desp_' + newTxId,
          descricao: newMov.descricao,
          valor: newMov.valor,
          categoria: newMov.categoria || 'Geral',
          dataVencimento: newMov.data,
          dataPagamento: newMov.data,
          pago: true,
          formaPagamento: newMov.formaPagamento
        };
        updatedDespesas = [newDespesa, ...updatedDespesas];
      }

      return {
        ...prev,
        movimentacoesCaixa: updatedMovs,
        despesas: updatedDespesas
      };
    });
  };

  // Liquidação de Fatura de Cartão
  const handlePayInvoice = ({
    accountId,
    debitAccountId,
    amount,
    paymentDate,
    cycleLabel
  }: {
    accountId: string;
    debitAccountId: string;
    amount: number;
    paymentDate: string;
    cycleLabel: string;
  }) => {
    const targetAcc = (data.contasBancarias || []).find(a => a.id === accountId);
    const debitAcc = (data.contasBancarias || []).find(a => a.id === debitAccountId);
    const accLabel = targetAcc?.label || targetAcc?.nome || 'Cartão de Crédito';

    // Cria a saída na conta de débito
    const settlementMov: MovimentacaoCaixa = {
      id: 'pay_inv_' + Date.now(),
      tipo: 'saida',
      descricao: `Pagamento de ${cycleLabel} - ${accLabel}`,
      valor: amount,
      data: paymentDate,
      categoria: 'Tarifas Bancárias e Juros',
      formaPagamento: 'debito',
      contaId: debitAccountId,
      toAccountId: debitAccountId,
      status: 'confirmado'
    };

    setData(prev => {
      const updatedMovs = [settlementMov, ...(prev.movimentacoesCaixa || [])];
      return {
        ...prev,
        movimentacoesCaixa: updatedMovs
      };
    });
  };

  // Prepara movimentações para o cálculo em tempo real
  const transacoesFormatadas = (data.movimentacoesCaixa || []).map(m => ({
    id: m.id,
    type: m.tipo as 'entrada' | 'saida' | 'transferencia',
    status: m.status,
    amount: m.valor,
    valor: m.valor,
    date: m.data,
    data: m.data,
    toAccountId: m.contaId,
    contaId: m.contaId,
    description: m.descricao,
    paymentMethod: m.formaPagamento,
    category: m.categoria
  }));

  return (
    <div className="space-y-6">
      <AccountsView
        accounts={data.contasBancarias || []}
        onSaveAccount={handleSaveAccount}
        onRemoveAccount={handleRemoveAccount}
        transactions={transacoesFormatadas}
        onOpenPlanoContas={() => setIsPlanoContasOpen(true)}
        onOpenMetasFinanceiras={() => setIsMetasOpen(true)}
        onOpenInvoice={acc => setInvoiceAccount(acc)}
        onOpenReconciliation={() => setIsReconciliationOpen(true)}
      />

      {/* Modal de Fatura do Cartão de Crédito */}
      {invoiceAccount && (
        <CreditCardInvoiceModal
          isOpen={Boolean(invoiceAccount)}
          onClose={() => setInvoiceAccount(null)}
          account={invoiceAccount}
          movimentacoes={data.movimentacoesCaixa || []}
          onAddTransaction={handleAddTransaction}
          onPayInvoice={handlePayInvoice}
          allAccounts={data.contasBancarias || []}
        />
      )}

      {/* Modal de Conciliação Bancária OFX / CSV */}
      <Dialog open={isReconciliationOpen} onOpenChange={setIsReconciliationOpen}>
        <DialogContent className="max-w-5xl max-h-[92vh] overflow-y-auto p-6 bg-slate-50 dark:bg-slate-950">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-xl font-black">
              <Landmark className="w-5 h-5 text-indigo-600" /> Conciliação Bancária Inteligente
            </DialogTitle>
          </DialogHeader>
          <div className="pt-2">
            <BankReconciliationView
              accounts={data.contasBancarias || []}
              transactions={data.movimentacoesCaixa || []}
              onAddTransaction={handleAddTransaction}
            />
          </div>
        </DialogContent>
      </Dialog>

      {/* Modal do Plano de Contas */}
      <Dialog open={isPlanoContasOpen} onOpenChange={setIsPlanoContasOpen}>
        <DialogContent className="max-w-5xl max-h-[90vh] overflow-y-auto p-6">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-xl font-black">
              <BookOpen className="w-5 h-5 text-primary" /> Plano de Contas
            </DialogTitle>
          </DialogHeader>
          <div className="pt-2">
            <PlanoContasTab />
          </div>
        </DialogContent>
      </Dialog>

      {/* Modal de Gestão de Metas Financeiras & Fechamento de Mês */}
      <Dialog open={isMetasOpen} onOpenChange={setIsMetasOpen}>
        <DialogContent className="max-w-6xl max-h-[92vh] overflow-y-auto p-6">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-xl font-black">
              <Target className="w-5 h-5 text-primary" /> Gestão de Metas Financeiras & Fechamento
            </DialogTitle>
          </DialogHeader>
          <div className="pt-2">
            <MetasFinanceirasTab />
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}

export default ContasBancarias;

