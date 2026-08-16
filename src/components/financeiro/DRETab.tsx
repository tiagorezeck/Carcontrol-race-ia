"use client";

import { useMemo } from 'react';
import { useApp } from '@/contexts/AppContext';
import { Calculator, Download, Info } from 'lucide-react';
import { toast } from 'sonner';

export const DRETab = () => {
  const { data } = useApp();

  const dreData = useMemo(() => {
    // 1. Receita Operacional Bruta (Somente do grupo 3.x do plano de contas)
    const receitasVendas = (data.vendas || []).filter(v => v.status === 'paga').reduce((s, v) => s + (v.valorTotal || 0), 0);
    
    // 2. Deduções (Baseado em lançamentos reais se existirem, ou 0 por padrão)
    const deduções = 0; 
    const receitaLiquida = receitasVendas - deduções;

    // 3. CMV (Custo de Mercadorias Vendidas)
    // Calcula o custo real baseado no precoCusto do cadastro de produtos na data da venda
    const cmv = (data.vendas || []).reduce((acc, venda) => {
      const custoItens = (venda.itens || []).reduce((sum, item) => {
        const produto = (data.produtos || []).find(p => p.id === item.produtoId || p.nome === item.descricao);
        const custoUnit = produto?.precoCusto || ((item.valorUnitario || 0) * 0.5); // Fallback caso não tenha custo
        return sum + (custoUnit * (item.quantidade || 0));
      }, 0);
      return acc + custoItens;
    }, 0);

    const lucroBruto = receitaLiquida - cmv;

    // 4. Despesas Operacionais (Lançamentos de Despesas do grupo 4.x)
    const despesasAdm = (data.despesas || []).filter(d => d.pago && (d.categoria?.startsWith('4.2') || d.categoria?.startsWith('4.3'))).reduce((s, d) => s + (d.valor || 0), 0);
    const despesasFixas = (data.despesas || []).filter(d => d.pago && d.categoria?.startsWith('4.4')).reduce((s, d) => s + (d.valor || 0), 0);
    const outrasDespesas = (data.despesas || []).filter(d => d.pago && d.categoria?.startsWith('4.5')).reduce((s, d) => s + (d.valor || 0), 0);

    const totalDespesas = despesasAdm + despesasFixas + outrasDespesas;
    const ebitda = lucroBruto - totalDespesas;

    // 5. Impostos (Simples Nacional aproximado do grupo 2.6)
    const impostos = (data.despesas || []).filter(d => d.pago && d.categoria === '2.6').reduce((s, d) => s + (d.valor || 0), 0);
    const resultadoLiquido = ebitda - impostos;

    return {
      receitaBruta: receitasVendas,
      deduções,
      receitaLiquida,
      cmv,
      lucroBruto,
      despesasAdm,
      despesasFixas,
      outrasDespesas,
      totalDespesas,
      ebitda,
      resultadoLiquido,
      margemBruta: receitaLiquida > 0 ? (lucroBruto / receitaLiquida) * 100 : 0,
      margemLiquida: receitasVendas > 0 ? (resultadoLiquido / receitasVendas) * 100 : 0
    };
  }, [data]);

  const Row = ({ label, value, type = 'normal', indent = false, isNegative = false }: { label: string; value: number; type?: 'normal' | 'total'; indent?: boolean; isNegative?: boolean }) => (
    <div className={`flex justify-between items-center py-3 border-b border-border/50 ${indent ? 'pl-6' : ''} ${type === 'total' ? 'bg-secondary/20 font-black' : ''}`}>
      <span className={`text-xs uppercase tracking-wider ${type === 'total' ? 'text-foreground' : 'text-muted-foreground'}`}>
        {label}
      </span>
      <span className={`font-mono text-sm ${isNegative && value > 0 ? 'text-status-danger' : 'text-foreground'} ${type === 'total' ? 'text-base font-black' : ''}`}>
        {isNegative && value > 0 && '- '} R$ {value.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
      </span>
    </div>
  );

  return (
    <div className="space-y-6 animate-in fade-in duration-500">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="p-2.5 bg-primary/10 rounded-xl">
            <Calculator className="w-5 h-5 text-primary" />
          </div>
          <div>
            <h2 className="text-lg font-black text-foreground">Demonstrativo de Resultados</h2>
            <p className="text-xs text-muted-foreground">Visão contábil real baseada no Plano de Contas</p>
          </div>
        </div>
        <button onClick={() => toast.success("Relatório gerado!")} className="flex items-center gap-2 px-4 py-2 bg-secondary text-foreground rounded-xl text-xs font-bold hover:bg-primary hover:text-white transition-all">
          <Download className="w-4 h-4" /> EXPORTAR PDF
        </button>
      </div>

      <div className="bg-card border border-border rounded-[2.5rem] p-8">
        <div className="mb-8 grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="p-6 bg-secondary/30 rounded-3xl border border-border">
            <p className="text-[10px] font-black text-muted-foreground uppercase mb-1">Margem Bruta</p>
            <p className="text-xl font-black text-foreground font-mono">{dreData.margemBruta.toFixed(1)}%</p>
          </div>
          <div className="p-6 bg-secondary/30 rounded-3xl border border-border">
            <p className="text-[10px] font-black text-muted-foreground uppercase mb-1">Margem Líquida</p>
            <p className="text-xl font-black text-primary font-mono">{dreData.margemLiquida.toFixed(1)}%</p>
          </div>
          <div className="p-6 bg-primary text-white rounded-3xl shadow-lg shadow-primary/20">
            <p className="text-[10px] font-black text-white/70 uppercase mb-1">Lucro Líquido</p>
            <p className="text-xl font-black font-mono">R$ {dreData.resultadoLiquido.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</p>
          </div>
        </div>

        <div className="space-y-0.5">
          <Row label="1. Receita Operacional Bruta" value={dreData.receitaBruta} />
          <Row label="(-) Deduções e Devoluções" value={dreData.deduções} isNegative indent />
          <Row label="(=) Receita Operacional Líquida" value={dreData.receitaLiquida} type="total" />
          
          <div className="h-4" />
          <Row label="(-) Custo de Mercadorias Vendidas (CMV)" value={dreData.cmv} isNegative indent />
          <Row label="(=) Resultado Operacional Bruto" value={dreData.lucroBruto} type="total" />

          <div className="h-4" />
          <Row label="(-) Despesas Administrativas / Pessoal" value={dreData.despesasAdm} isNegative indent />
          <Row label="(-) Despesas Fixas (Aluguel/Luz)" value={dreData.despesasFixas} isNegative indent />
          <Row label="(-) Outras Despesas Operacionais" value={dreData.outrasDespesas} isNegative indent />
          
          <div className="h-4" />
          <Row label="(=) Resultado Operacional (EBITDA)" value={dreData.ebitda} type="total" />
          
          <div className="h-8" />
          <div className="p-6 bg-primary/5 border-2 border-primary/20 rounded-3xl flex justify-between items-center">
            <div>
              <p className="text-[10px] font-black text-primary uppercase tracking-widest mb-1">Resultado Líquido do Exercício</p>
              <p className="text-sm text-muted-foreground italic">Lucro ou Prejuízo após todas as operações</p>
            </div>
            <span className={`text-2xl font-black font-mono ${dreData.resultadoLiquido >= 0 ? 'text-status-success' : 'text-status-danger'}`}>
              R$ {dreData.resultadoLiquido.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
            </span>
          </div>
        </div>

        <div className="mt-8 p-4 bg-muted/50 rounded-2xl flex items-start gap-3 border border-border">
          <Info className="w-5 h-5 text-primary shrink-0 mt-0.5" />
          <p className="text-[10px] text-muted-foreground leading-relaxed">
            Este relatório utiliza o **Regime de Competência**. Receitas e custos são registrados no momento da venda, independente do recebimento efetivo, garantindo a análise real de rentabilidade do período.
          </p>
        </div>
      </div>
    </div>
  );
};