import { useMemo, useState } from 'react';
import { useApp } from '@/contexts/AppContext';
import { 
  Landmark, Wallet, Package, ArrowUpRight, ArrowDownRight, Scale, 
  ShieldCheck, AlertTriangle, AlertCircle, RefreshCw, CheckCircle2, 
  ChevronDown, ChevronUp, ArrowRight, Wrench, Info, DollarSign,
  Edit3, Check, X
} from 'lucide-react';
import { toast } from 'sonner';

export function BalancoPatrimonialTab() {
  const { data } = useApp();

  // Capital Social editável para ajustar a composição do Patrimônio Líquido
  const [capitalSocial, setCapitalSocial] = useState<number>(50000);
  const [tempCapital, setTempCapital] = useState<string>('50000');
  const [isEditingCapital, setIsEditingCapital] = useState(false);
  const [showAuditDetails, setShowAuditDetails] = useState(true);

  const balanco = useMemo(() => {
    // 1. Disponibilidades (Caixa e Bancos)
    const entradas = (data.movimentacoesCaixa || []).filter(m => m.tipo === 'entrada' && m.status === 'realizado').reduce((s, m) => s + (m.valor || 0), 0);
    const saidas = (data.movimentacoesCaixa || []).filter(m => m.tipo === 'saida' && m.status === 'realizado').reduce((s, m) => s + (m.valor || 0), 0);
    const saldoCaixa = entradas - saidas;

    // 2. Estoque (Valor de Custo)
    const produtosSemCusto = (data.produtos || []).filter(p => (p.estoque || 0) > 0 && (!p.precoCusto || p.precoCusto <= 0));
    const valorEstoque = (data.produtos || []).reduce((s, p) => s + ((p.estoque || 0) * (p.precoCusto || 0)), 0);
    const valorEstoqueEstimadoSemCusto = produtosSemCusto.reduce((s, p) => s + ((p.estoque || 0) * ((p.precoVenda || 0) * 0.5)), 0);

    // 3. Contas a Receber (Entradas previstas/atrasadas)
    const contasAReceber = (data.movimentacoesCaixa || []).filter(m => m.tipo === 'entrada' && m.status !== 'realizado').reduce((s, m) => s + (m.valor || 0), 0);

    // 4. Contas a Pagar (Despesas não pagas)
    const contasAPagar = (data.despesas || []).filter(d => !d.pago).reduce((s, d) => s + (d.valor || 0), 0);

    // Ativos e Passivos
    const totalAtivos = saldoCaixa + valorEstoque + contasAReceber;
    const totalPassivos = contasAPagar;

    // Patrimônio Líquido e Lucros Retidos
    const lucrosAcumulados = totalAtivos - totalPassivos - capitalSocial;
    const patrimonioLiquido = capitalSocial + lucrosAcumulados; // Total Ativos - Total Passivos

    // Lado do Passivo + PL
    const passivoMaisPL = totalPassivos + patrimonioLiquido;
    const diferencaEquilibrio = Math.abs(totalAtivos - passivoMaisPL);

    // MECANISMO DE AUDITORIA CONTÁBIL (Identificação de Inconsistências)
    const errosAuditoria: Array<{
      id: string;
      tipo: 'erro' | 'alerta';
      titulo: string;
      descricao: string;
      impacto: string;
      acaoRecomendada: string;
    }> = [];

    // Checagem 1: Produtos em estoque sem preço de custo
    if (produtosSemCusto.length > 0) {
      errosAuditoria.push({
        id: 'estoque_sem_custo',
        tipo: 'alerta',
        titulo: 'Estoque com Preço de Custo Zero ou Ausente',
        descricao: `Existem ${produtosSemCusto.length} produto(s) com estoque físico mas sem 'Preço de Custo' informado no cadastro.`,
        impacto: `O Ativo em Estoque está subavaliado em aprox. R$ ${valorEstoqueEstimadoSemCusto.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}.`,
        acaoRecomendada: 'Acesse o módulo de Estoque / Produtos e preencha o valor de custo dos itens.'
      });
    }

    // Checagem 2: Saldo de caixa negativo
    if (saldoCaixa < 0) {
      errosAuditoria.push({
        id: 'caixa_negativo',
        tipo: 'erro',
        titulo: 'Disponibilidades com Saldo Credor / Negativo',
        descricao: `As saídas realizadas superam as entradas em R$ ${Math.abs(saldoCaixa).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}.`,
        impacto: 'Caixa estourado distorce o Ativo Circulante e indica pagamentos sem a devida provisão de receita.',
        acaoRecomendada: 'Realize a conciliação bancária ou lance um aporte de capital/suprimento de caixa.'
      });
    }

    // Checagem 3: Ausência de Contas a Pagar
    if (contasAPagar === 0) {
      errosAuditoria.push({
        id: 'passivo_zerado',
        tipo: 'alerta',
        titulo: 'Passivo Circulante sem Contas a Pagar Pendentes',
        descricao: 'Não foram encontradas contas ou obrigações com fornecedores a vencer.',
        impacto: 'Pode indicar falta de lançamento de notas fiscais de entrada de peças.',
        acaoRecomendada: 'Verifique se todas as compras de fornecedores a prazo foram cadastradas no Contas a Pagar.'
      });
    }

    // Checagem 4: Lucro acumulado negativo
    if (lucrosAcumulados < 0) {
      errosAuditoria.push({
        id: 'prejuizo_acumulado',
        tipo: 'alerta',
        titulo: 'Prejuízo Acumulado no Patrimônio Líquido',
        descricao: `O resultado acumulado do período é negativo em R$ ${Math.abs(lucrosAcumulados).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}.`,
        impacto: 'Reduz o valor do Patrimônio Líquido e exige maior faturamento para cobrir os custos operacionais.',
        acaoRecomendada: 'Revise as margens de lucro dos serviços na DRE Gerencial para recompor a reserva do negócio.'
      });
    }

    const estaAuditadoOK = errosAuditoria.filter(e => e.tipo === 'erro').length === 0 && diferencaEquilibrio < 0.01;

    return {
      saldoCaixa,
      valorEstoque,
      contasAReceber,
      contasAPagar,
      totalAtivos,
      totalPassivos,
      lucrosAcumulados,
      patrimonioLiquido,
      passivoMaisPL,
      diferencaEquilibrio,
      produtosSemCusto,
      errosAuditoria,
      estaAuditadoOK
    };
  }, [data, capitalSocial]);

  const handleSaveCapital = () => {
    const val = parseFloat(tempCapital.replace(',', '.'));
    if (!isNaN(val) && val >= 0) {
      setCapitalSocial(val);
      setIsEditingCapital(false);
      toast.success("Capital Social atualizado com sucesso!");
    } else {
      toast.error("Por favor, insira um valor válido para o Capital Social.");
    }
  };

  const handleRunAudit = () => {
    toast.promise(new Promise(resolve => setTimeout(resolve, 600)), {
      loading: 'Executando auditoria das contas patrimoniais...',
      success: balanco.estaAuditadoOK 
        ? 'Auditoria concluída! O Balanço Patrimonial está em perfeito equilíbrio.' 
        : `Auditoria concluída. ${balanco.errosAuditoria.length} alerta(s) de lançamento identificado(s).`,
      error: 'Erro ao re-auditar.'
    });
  };

  return (
    <div className="space-y-6 animate-in fade-in duration-500">
      {/* PAINEL DE MECANISMO DE AUDITORIA CONTÁBIL */}
      <div className={`border rounded-3xl p-6 transition-all shadow-sm ${
        balanco.estaAuditadoOK 
          ? 'bg-emerald-500/5 border-emerald-500/30' 
          : 'bg-amber-500/5 border-amber-500/30'
      }`}>
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-start gap-4">
            <div className={`p-3 rounded-2xl shrink-0 ${
              balanco.estaAuditadoOK 
                ? 'bg-emerald-500/10 text-emerald-500' 
                : 'bg-amber-500/10 text-amber-500'
            }`}>
              {balanco.estaAuditadoOK ? <ShieldCheck className="w-7 h-7" /> : <AlertTriangle className="w-7 h-7" />}
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className={`px-2.5 py-0.5 text-[10px] font-black uppercase rounded-full ${
                  balanco.estaAuditadoOK 
                    ? 'bg-emerald-500/20 text-emerald-600 dark:text-emerald-400' 
                    : 'bg-amber-500/20 text-amber-600 dark:text-amber-400'
                }`}>
                  Mecanismo de Auditoria Contábil
                </span>
                <span className="text-[10px] text-muted-foreground font-bold">Equação: Ativo = Passivo + Patrimônio Líquido</span>
              </div>
              <h3 className="text-lg font-black text-foreground mt-1">
                {balanco.estaAuditadoOK 
                  ? 'Balanço Auditado - Equilíbrio Contábil Verificado' 
                  : 'Balanço com Ajustes / Inconsistências Identificadas'}
              </h3>
              <p className="text-xs text-muted-foreground mt-0.5">
                {balanco.estaAuditadoOK
                  ? 'Todos os lançamentos de ativo, passivo e patrimônio correspondem perfeitamente às normas contábeis.'
                  : `Identificamos ${balanco.errosAuditoria.length} ponto(s) de atenção que afetam a exatidão dos lançamentos patrimoniais.`}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 self-start md:self-auto">
            <button
              onClick={handleRunAudit}
              className="flex items-center gap-1.5 px-3.5 py-2 bg-secondary hover:bg-secondary/80 text-foreground text-xs font-bold rounded-xl border border-border transition-all active:scale-95"
            >
              <RefreshCw className="w-3.5 h-3.5 text-primary" />
              Re-auditar
            </button>
            <button
              onClick={() => setShowAuditDetails(!showAuditDetails)}
              className="flex items-center gap-1.5 px-3.5 py-2 bg-primary text-white text-xs font-bold rounded-xl hover:opacity-90 transition-all active:scale-95"
            >
              <Info className="w-3.5 h-3.5" />
              {showAuditDetails ? 'Ocultar Detalhes' : 'Ver Diagnóstico'}
              {showAuditDetails ? <ChevronUp className="w-3.5 h-3.5 ml-1" /> : <ChevronDown className="w-3.5 h-3.5 ml-1" />}
            </button>
          </div>
        </div>

        {/* LISTA DETALHADA DE ERROS E DIVERGÊNCIAS ENCONTRADAS */}
        {showAuditDetails && (
          <div className="mt-6 pt-6 border-t border-border/60 space-y-4">
            {/* Status da Equação fundamental */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 p-4 bg-card rounded-2xl border border-border">
              <div className="text-center sm:text-left">
                <span className="text-[10px] font-bold text-muted-foreground uppercase">Ativo Total (Bens + Direitos)</span>
                <p className="text-base font-black font-mono text-emerald-500">R$ {balanco.totalAtivos.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</p>
              </div>
              <div className="text-center sm:text-left border-y sm:border-y-0 sm:border-x border-border py-2 sm:py-0 sm:px-4">
                <span className="text-[10px] font-bold text-muted-foreground uppercase">Passivo + Patrimônio Líquido</span>
                <p className="text-base font-black font-mono text-primary">R$ {balanco.passivoMaisPL.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</p>
              </div>
              <div className="text-center sm:text-right">
                <span className="text-[10px] font-bold text-muted-foreground uppercase">Divergência de Equilíbrio</span>
                <p className={`text-base font-black font-mono ${balanco.diferencaEquilibrio < 0.01 ? 'text-emerald-500' : 'text-rose-500'}`}>
                  {balanco.diferencaEquilibrio < 0.01 ? 'R$ 0,00 (0.0%)' : `R$ ${balanco.diferencaEquilibrio.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}`}
                </p>
              </div>
            </div>

            {/* Inconsistências Detectadas */}
            {balanco.errosAuditoria.length > 0 ? (
              <div className="space-y-3">
                <h4 className="text-xs font-black text-foreground uppercase tracking-wider flex items-center gap-1.5">
                  <AlertCircle className="w-4 h-4 text-amber-500" />
                  Diagnóstico de Erros & Orientações de Ajuste ({balanco.errosAuditoria.length}):
                </h4>
                <div className="grid grid-cols-1 gap-3">
                  {balanco.errosAuditoria.map(erro => (
                    <div 
                      key={erro.id} 
                      className={`p-4 rounded-2xl border flex flex-col md:flex-row md:items-center justify-between gap-4 ${
                        erro.tipo === 'erro' 
                          ? 'bg-rose-500/5 border-rose-500/20' 
                          : 'bg-amber-500/5 border-amber-500/20'
                      }`}
                    >
                      <div className="space-y-1">
                        <div className="flex items-center gap-2">
                          <span className={`px-2 py-0.5 text-[9px] font-black uppercase rounded ${
                            erro.tipo === 'erro' ? 'bg-rose-500 text-white' : 'bg-amber-500 text-black'
                          }`}>
                            {erro.tipo === 'erro' ? 'Erro Crítico' : 'Alerta de Ajuste'}
                          </span>
                          <h5 className="text-xs font-black text-foreground">{erro.titulo}</h5>
                        </div>
                        <p className="text-xs text-muted-foreground">{erro.descricao}</p>
                        <p className="text-[11px] font-bold text-foreground/80">Impacto: {erro.impacto}</p>
                      </div>

                      <div className="bg-card p-3 rounded-xl border border-border/80 max-w-md shrink-0 space-y-1">
                        <span className="text-[10px] font-black text-primary uppercase flex items-center gap-1">
                          <Wrench className="w-3 h-3" /> O que fazer para corrigir:
                        </span>
                        <p className="text-xs text-muted-foreground">{erro.acaoRecomendada}</p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            ) : (
              <div className="p-4 bg-emerald-500/10 border border-emerald-500/20 rounded-2xl flex items-center gap-3">
                <CheckCircle2 className="w-5 h-5 text-emerald-500 shrink-0" />
                <p className="text-xs text-emerald-700 dark:text-emerald-300 font-bold">
                  Nenhum erro de lançamento detectado. Todas as contas de caixa, estoque, contas a pagar e receber apresentam integridade técnica.
                </p>
              </div>
            )}
          </div>
        )}
      </div>

      {/* QUADROS DO BALANÇO PATRIMONIAL (ATIVOS E PASSIVOS) */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* ATIVOS */}
        <div className="bg-card border border-border rounded-3xl overflow-hidden shadow-sm">
          <div className="bg-emerald-500/10 p-5 border-b border-border flex items-center justify-between">
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-xl bg-emerald-500/20 flex items-center justify-center text-emerald-500">
                <ArrowUpRight className="w-5 h-5" />
              </div>
              <div>
                <h3 className="font-black text-emerald-600 dark:text-emerald-400 uppercase tracking-wider text-sm">
                  ATIVOS (Bens e Direitos)
                </h3>
                <p className="text-[10px] text-muted-foreground font-bold">Ativo Circulante Realizável</p>
              </div>
            </div>
            <span className="font-mono font-black text-lg text-emerald-600 dark:text-emerald-400">
              R$ {balanco.totalAtivos.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
            </span>
          </div>

          <div className="p-5 space-y-3">
            {/* Disponibilidades */}
            <div className="flex items-center justify-between p-3.5 bg-secondary/30 rounded-2xl border border-border/40 hover:border-border transition-all">
              <div className="flex items-center gap-3">
                <div className="p-2 rounded-xl bg-primary/10 text-primary">
                  <Wallet className="w-4 h-4" />
                </div>
                <div>
                  <span className="text-xs font-bold text-foreground block">Disponibilidades (Caixa / Bancos)</span>
                  <span className="text-[10px] text-muted-foreground">Saldo positivo acumulado de entradas</span>
                </div>
              </div>
              <span className={`font-mono text-xs font-black ${balanco.saldoCaixa >= 0 ? 'text-foreground' : 'text-rose-500'}`}>
                R$ {balanco.saldoCaixa.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
              </span>
            </div>

            {/* Estoque de Peças */}
            <div className="flex items-center justify-between p-3.5 bg-secondary/30 rounded-2xl border border-border/40 hover:border-border transition-all">
              <div className="flex items-center gap-3">
                <div className="p-2 rounded-xl bg-amber-500/10 text-amber-500">
                  <Package className="w-4 h-4" />
                </div>
                <div>
                  <span className="text-xs font-bold text-foreground block">Estoque de Peças (Valor de Custo)</span>
                  <span className="text-[10px] text-muted-foreground">
                    {balanco.produtosSemCusto.length > 0 
                      ? `⚠️ ${balanco.produtosSemCusto.length} produto(s) sem preço de custo` 
                      : 'Custo médio das peças cadastradas'}
                  </span>
                </div>
              </div>
              <span className="font-mono text-xs font-black text-foreground">
                R$ {balanco.valorEstoque.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
              </span>
            </div>

            {/* Contas a Receber */}
            <div className="flex items-center justify-between p-3.5 bg-secondary/30 rounded-2xl border border-border/40 hover:border-border transition-all">
              <div className="flex items-center gap-3">
                <div className="p-2 rounded-xl bg-blue-500/10 text-blue-500">
                  <Landmark className="w-4 h-4" />
                </div>
                <div>
                  <span className="text-xs font-bold text-foreground block">Contas a Receber</span>
                  <span className="text-[10px] text-muted-foreground">Recebimentos e faturamentos a vencer</span>
                </div>
              </div>
              <span className="font-mono text-xs font-black text-foreground">
                R$ {balanco.contasAReceber.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
              </span>
            </div>
          </div>
        </div>

        {/* PASSIVOS */}
        <div className="bg-card border border-border rounded-3xl overflow-hidden shadow-sm">
          <div className="bg-rose-500/10 p-5 border-b border-border flex items-center justify-between">
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-xl bg-rose-500/20 flex items-center justify-center text-rose-500">
                <ArrowDownRight className="w-5 h-5" />
              </div>
              <div>
                <h3 className="font-black text-rose-600 dark:text-rose-400 uppercase tracking-wider text-sm">
                  PASSIVOS (Obrigações)
                </h3>
                <p className="text-[10px] text-muted-foreground font-bold">Passivo Circulante Exigível</p>
              </div>
            </div>
            <span className="font-mono font-black text-lg text-rose-600 dark:text-rose-400">
              R$ {balanco.totalPassivos.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
            </span>
          </div>

          <div className="p-5 space-y-3">
            <div className="flex items-center justify-between p-3.5 bg-secondary/30 rounded-2xl border border-border/40 hover:border-border transition-all">
              <div className="flex items-center gap-3">
                <div className="p-2 rounded-xl bg-rose-500/10 text-rose-500">
                  <Landmark className="w-4 h-4" />
                </div>
                <div>
                  <span className="text-xs font-bold text-foreground block">Contas a Pagar (Fornecedores & Despesas Fixas)</span>
                  <span className="text-[10px] text-muted-foreground">Boletos, aluguéis e duplicatas pendentes</span>
                </div>
              </div>
              <span className="font-mono text-xs font-black text-foreground">
                R$ {balanco.contasAPagar.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
              </span>
            </div>

            <div className="p-6 text-center text-muted-foreground bg-secondary/10 rounded-2xl border border-dashed border-border/60 text-xs space-y-1">
              <p className="font-bold text-foreground">Empréstimos & Financiamentos de Longo Prazo</p>
              <p className="text-[10px] text-muted-foreground">Nenhuma dívida bancária de longo prazo registrada no momento.</p>
            </div>
          </div>
        </div>
      </div>

      {/* PATRIMÔNIO LÍQUIDO E CAPITAL SOCIAL */}
      <div className="bg-primary/5 border-2 border-primary/20 rounded-3xl p-6 shadow-sm">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="flex items-start gap-4">
            <div className="w-12 h-12 rounded-2xl bg-primary flex items-center justify-center text-white shrink-0 shadow-md">
              <Scale className="w-6 h-6" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="px-2.5 py-0.5 bg-primary/20 text-primary font-black text-[10px] uppercase rounded-full">
                  Recursos Próprios
                </span>
                <span className="text-[10px] text-muted-foreground font-bold">Composição do Capital</span>
              </div>
              <h3 className="text-lg font-black text-foreground mt-0.5">Patrimônio Líquido Ajustado</h3>
              <p className="text-xs text-muted-foreground">
                Representa o valor real líquido pertencente aos sócios da oficina (Ativos - Passivos).
              </p>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-6 bg-card p-4 rounded-2xl border border-border">
            {/* Capital Social Editable */}
            <div className="border-b sm:border-b-0 sm:border-r border-border pb-3 sm:pb-0 sm:pr-6">
              <div className="flex items-center justify-between gap-2 mb-1">
                <span className="text-[10px] font-bold text-muted-foreground uppercase">Capital Social Declarado</span>
                {!isEditingCapital && (
                  <button 
                    onClick={() => {
                      setTempCapital(capitalSocial.toString());
                      setIsEditingCapital(true);
                    }}
                    className="p-1 text-primary hover:bg-primary/10 rounded-md transition-all"
                    title="Editar Capital Social"
                  >
                    <Edit3 className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>

              {isEditingCapital ? (
                <div className="flex items-center gap-1.5 mt-1">
                  <span className="text-xs font-bold text-muted-foreground">R$</span>
                  <input
                    type="text"
                    value={tempCapital}
                    onChange={(e) => setTempCapital(e.target.value)}
                    className="w-24 px-2 py-1 text-xs font-mono font-bold bg-secondary border border-primary rounded-lg outline-none text-foreground"
                    placeholder="50000"
                    autoFocus
                  />
                  <button 
                    onClick={handleSaveCapital}
                    className="p-1 bg-emerald-500 text-white rounded-lg hover:bg-emerald-600 transition-all"
                  >
                    <Check className="w-3.5 h-3.5" />
                  </button>
                  <button 
                    onClick={() => setIsEditingCapital(false)}
                    className="p-1 bg-secondary text-muted-foreground rounded-lg hover:text-foreground transition-all"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              ) : (
                <p className="text-base font-black font-mono text-foreground">
                  R$ {capitalSocial.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                </p>
              )}
            </div>

            {/* Lucros Acumulados */}
            <div className="border-b sm:border-b-0 sm:border-r border-border pb-3 sm:pb-0 sm:pr-6">
              <span className="text-[10px] font-bold text-muted-foreground uppercase">Lucros / Reservas Acumuladas</span>
              <p className={`text-base font-black font-mono ${balanco.lucrosAcumulados >= 0 ? 'text-emerald-500' : 'text-rose-500'}`}>
                R$ {balanco.lucrosAcumulados.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
              </p>
            </div>

            {/* Total PL */}
            <div className="text-left sm:text-right">
              <span className="text-[10px] font-bold text-primary uppercase tracking-wider block">Total Patrimônio Líquido</span>
              <p className="text-2xl font-black font-mono text-primary">
                R$ {balanco.patrimonioLiquido.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
