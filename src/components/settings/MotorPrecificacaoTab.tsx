import React, { useState } from 'react';
import { 
  Calculator, DollarSign, Clock, Percent, ShieldAlert,
  HelpCircle, ChevronRight, Sliders, Info, Sparkles, AlertCircle,
  X, Bot, ArrowUpRight, TrendingUp
} from 'lucide-react';
import type { OficinaConfig } from '@/types/mecanicaflow';

interface MotorPrecificacaoTabProps {
  form: OficinaConfig;
  setForm: React.Dispatch<React.SetStateAction<OficinaConfig>>;
}

export function MotorPrecificacaoTab({ form, setForm }: MotorPrecificacaoTabProps) {
  const [showAdvanced, setShowAdvanced] = useState(false);
  const [activeEntenda, setActiveEntenda] = useState<'custo' | 'preco' | 'margem' | 'desconto' | null>(null);

  const custoHora = form.custoHoraProdutiva || 75;
  const precoHora = form.valorHomemHora || 120;
  const margemServico = form.margemObjetivoServico || 35;
  const descontoMax = form.descontoMaximoPermitido || 10;
  const margemPeca = form.percentualGanhoPeca || 20;

  // Variáveis de Custo e Capacidade Produtiva (ETAPA 3)
  const numMecanicos = form.numeroMecanicos || 3;
  const horasMecanico = form.horasMensaisMecanico || 176;
  const eficiencia = form.eficienciaProdutivaPercentual || 85;
  const despMaoObra = form.despesasMaoDeObra || 18000;
  const despOperacional = form.despesasOperacionais || 12000;

  const horasProdutivasTotal = (numMecanicos * horasMecanico) * (eficiencia / 100);
  const custoTotalMensal = despMaoObra + despOperacional;
  const custoHoraCalculado = horasProdutivasTotal > 0 ? custoTotalMensal / horasProdutivasTotal : 0;

  // Cálculos de Preço Mínimo e Margens Base da Oficina
  const precoMinimoHora = precoHora * (1 - descontoMax / 100);
  const diferencaHora = precoHora - custoHora;
  const margemBrutaHoraPercentual = precoHora > 0 ? ((diferencaHora / precoHora) * 100).toFixed(1) : '0';

  // Estado local do Simulador
  const [simTempo, setSimTempo] = useState<number>(2.5);
  const [simPecas, setSimPecas] = useState<number>(450);
  const [simInsumos, setSimInsumos] = useState<number>(30);
  const [simTerceiros, setSimTerceiros] = useState<number>(0);
  const [simDesconto, setSimDesconto] = useState<number>(0);

  // Cálculos da Simulação em Tempo Real
  const simMaoDeObra = simTempo * precoHora;
  const simCustoMaoObra = simTempo * custoHora;
  const simPrecoPecas = simPecas * (1 + margemPeca / 100);
  const simCustoTotal = simCustoMaoObra + simPecas + simInsumos + simTerceiros;
  const simPrecoRecomendado = simMaoDeObra + simPrecoPecas + simInsumos + simTerceiros;
  const simPrecoComDesconto = simPrecoRecomendado * (1 - simDesconto / 100);
  const simResultadoBruto = simPrecoComDesconto - simCustoTotal;
  const simMargemEfetiva = simPrecoComDesconto > 0 ? (simResultadoBruto / simPrecoComDesconto) * 100 : 0;
  const simAbaixoDoMinimo = simDesconto > descontoMax;

  return (
    <div className="space-y-6 animate-in slide-in-from-right-2 duration-300">
      {/* PAINEL RESUMIDO DOS INDICADORES DO MOTOR (REGRA 30) */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <div className="p-4 bg-card border border-border rounded-2xl shadow-2xs">
          <span className="text-[10px] font-black uppercase text-muted-foreground tracking-widest block">Custo da Hora</span>
          <span className="text-lg font-mono font-black text-foreground">R$ {custoHora.toFixed(2)}</span>
          <span className="text-[10px] text-muted-foreground block mt-0.5">Estimativa Operacional</span>
        </div>

        <div className="p-4 bg-card border border-border rounded-2xl shadow-2xs">
          <span className="text-[10px] font-black uppercase text-emerald-600 tracking-widest block">Hora Técnica</span>
          <span className="text-lg font-mono font-black text-emerald-600">R$ {precoHora.toFixed(2)}</span>
          <span className="text-[10px] text-emerald-600/80 block mt-0.5">Valor de Venda OS</span>
        </div>

        <div className="p-4 bg-card border border-border rounded-2xl shadow-2xs">
          <span className="text-[10px] font-black uppercase text-amber-600 tracking-widest block">Margem Objetivo</span>
          <span className="text-lg font-mono font-black text-amber-600">{margemServico}%</span>
          <span className="text-[10px] text-amber-600/80 block mt-0.5">Resultado Alvo</span>
        </div>

        <div className="p-4 bg-card border border-border rounded-2xl shadow-2xs">
          <span className="text-[10px] font-black uppercase text-rose-600 tracking-widest block">Preço Mínimo Hora</span>
          <span className="text-lg font-mono font-black text-rose-600">R$ {precoMinimoHora.toFixed(2)}</span>
          <span className="text-[10px] text-rose-600/80 block mt-0.5">Com Desc. Máx ({descontoMax}%)</span>
        </div>
      </div>

      {/* Banner de Apresentação e Visão do Proprietário */}
      <div className="p-6 bg-gradient-to-r from-primary/10 via-primary/5 to-transparent border border-primary/20 rounded-3xl space-y-4">
        <div className="flex items-center justify-between flex-wrap gap-4">
          <div className="flex items-center gap-3">
            <div className="p-3 bg-primary text-white rounded-2xl shadow-lg shadow-primary/20">
              <Calculator className="w-6 h-6" />
            </div>
            <div>
              <h3 className="text-base font-black text-foreground uppercase tracking-wide flex items-center gap-2">
                Motor de Precificação CarControl
                <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-primary/20 text-primary border border-primary/30">
                  Estrutura Gerencial
                </span>
              </h3>
              <p className="text-xs text-muted-foreground mt-0.5">
                Defina o preço da hora, margens e preços mínimos sem complicações financeiras.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setShowAdvanced(!showAdvanced)}
            className="px-4 py-2 bg-card border border-border hover:border-primary/40 text-foreground rounded-2xl text-xs font-bold transition-all flex items-center gap-2 shadow-xs"
          >
            <Sliders className="w-4 h-4 text-primary" />
            {showAdvanced ? 'Ocultar Avançado' : 'Configurações Avançadas'}
          </button>
        </div>

        {/* Resumo Dinâmico em Linguagem Simples */}
        <div className="p-4 bg-card/80 backdrop-blur-xs border border-border rounded-2xl flex items-start gap-3">
          <Sparkles className="w-5 h-5 text-amber-500 shrink-0 mt-0.5" />
          <div className="text-xs text-foreground space-y-1">
            <span className="font-black uppercase tracking-wider text-primary block">Análise de Formação de Preço Atual:</span>
            <p>
              Sua hora técnica custa aproximadamente <strong className="text-foreground font-mono">R$ {custoHora.toFixed(2)}</strong> para ser produzida e é cobrada a <strong className="text-foreground font-mono">R$ {precoHora.toFixed(2)}</strong> do cliente. 
              Isso gera um resultado bruto de <strong className="text-emerald-600 font-mono">R$ {diferencaHora.toFixed(2)}/h ({margemBrutaHoraPercentual}%)</strong> antes dos custos indiretos.
            </p>
          </div>
        </div>
      </div>

      {/* PAINEL DE 4 PERGUNTAS ESSENCIAIS (EXPERIÊNCIA INICIAL DO DONO) */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        {/* PERGUNTA 1: Custo da Hora */}
        <div className="p-5 bg-card border border-border hover:border-primary/30 rounded-3xl space-y-3 transition-all relative">
          <div className="flex items-center justify-between">
            <label className="text-xs font-black uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
              <Clock className="w-4 h-4 text-blue-500" />
              1. Quanto custa produzir uma hora?
            </label>
            <button
              type="button"
              onClick={() => setActiveEntenda(activeEntenda === 'custo' ? null : 'custo')}
              className="text-[10px] font-bold text-primary hover:underline flex items-center gap-1 bg-primary/10 px-2 py-0.5 rounded-md"
            >
              <HelpCircle className="w-3 h-3" /> Entenda
            </button>
          </div>

          <div className="relative">
            <span className="absolute left-4 top-1/2 -translate-y-1/2 text-sm font-bold text-muted-foreground">R$</span>
            <input
              type="number"
              step="0.01"
              value={form.custoHoraProdutiva !== undefined ? form.custoHoraProdutiva : 75}
              onChange={e => setForm({ ...form, custoHoraProdutiva: Number(e.target.value) })}
              className="w-full pl-11 pr-4 py-3 bg-secondary/40 border border-border rounded-2xl text-base font-mono font-black text-foreground focus:ring-2 ring-primary/20 outline-none"
              placeholder="75.00"
            />
          </div>
          <p className="text-[11px] text-muted-foreground">
            Sua estimativa interna de despesa operacional para manter a oficina aberta por 1 hora.
          </p>
        </div>

        {/* PERGUNTA 2: Valor Cobrado por Hora */}
        <div className="p-5 bg-card border border-border hover:border-primary/30 rounded-3xl space-y-3 transition-all relative">
          <div className="flex items-center justify-between">
            <label className="text-xs font-black uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
              <DollarSign className="w-4 h-4 text-emerald-500" />
              2. Quanto você cobra por hora?
            </label>
            <button
              type="button"
              onClick={() => setActiveEntenda(activeEntenda === 'preco' ? null : 'preco')}
              className="text-[10px] font-bold text-emerald-600 hover:underline flex items-center gap-1 bg-emerald-500/10 px-2 py-0.5 rounded-md"
            >
              <HelpCircle className="w-3 h-3" /> Entenda
            </button>
          </div>

          <div className="relative">
            <span className="absolute left-4 top-1/2 -translate-y-1/2 text-sm font-bold text-emerald-600">R$</span>
            <input
              type="number"
              step="0.01"
              value={form.valorHomemHora !== undefined ? form.valorHomemHora : 120}
              onChange={e => setForm({ ...form, valorHomemHora: Number(e.target.value) })}
              className="w-full pl-11 pr-4 py-3 bg-secondary/40 border border-border rounded-2xl text-base font-mono font-black text-foreground focus:ring-2 ring-primary/20 outline-none"
              placeholder="120.00"
            />
          </div>
          <p className="text-[11px] text-muted-foreground">
            Valor de venda da mão de obra utilizado em orçamentos e Ordens de Serviço.
          </p>
        </div>

        {/* PERGUNTA 3: Margem Objetivo */}
        <div className="p-5 bg-card border border-border hover:border-primary/30 rounded-3xl space-y-3 transition-all relative">
          <div className="flex items-center justify-between">
            <label className="text-xs font-black uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
              <Percent className="w-4 h-4 text-amber-500" />
              3. Qual margem deseja buscar em serviços?
            </label>
            <button
              type="button"
              onClick={() => setActiveEntenda(activeEntenda === 'margem' ? null : 'margem')}
              className="text-[10px] font-bold text-amber-600 hover:underline flex items-center gap-1 bg-amber-500/10 px-2 py-0.5 rounded-md"
            >
              <HelpCircle className="w-3 h-3" /> Entenda
            </button>
          </div>

          <div className="relative">
            <input
              type="number"
              value={form.margemObjetivoServico !== undefined ? form.margemObjetivoServico : 35}
              onChange={e => setForm({ ...form, margemObjetivoServico: Number(e.target.value) })}
              className="w-full pl-4 pr-10 py-3 bg-secondary/40 border border-border rounded-2xl text-base font-mono font-black text-foreground focus:ring-2 ring-primary/20 outline-none"
              placeholder="35"
            />
            <span className="absolute right-4 top-1/2 -translate-y-1/2 text-sm font-bold text-muted-foreground">%</span>
          </div>
          <p className="text-[11px] text-muted-foreground">
            Percentual do preço final destinado à margem líquida recomendada da oficina.
          </p>
        </div>

        {/* PERGUNTA 4: Desconto Máximo Permitido / Preço Mínimo */}
        <div className="p-5 bg-card border border-border hover:border-primary/30 rounded-3xl space-y-3 transition-all relative">
          <div className="flex items-center justify-between">
            <label className="text-xs font-black uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
              <ShieldAlert className="w-4 h-4 text-rose-500" />
              4. Qual o desconto máximo permitido?
            </label>
            <button
              type="button"
              onClick={() => setActiveEntenda(activeEntenda === 'desconto' ? null : 'desconto')}
              className="text-[10px] font-bold text-rose-600 hover:underline flex items-center gap-1 bg-rose-500/10 px-2 py-0.5 rounded-md"
            >
              <HelpCircle className="w-3 h-3" /> Entenda
            </button>
          </div>

          <div className="relative">
            <input
              type="number"
              value={form.descontoMaximoPermitido !== undefined ? form.descontoMaximoPermitido : 10}
              onChange={e => setForm({ ...form, descontoMaximoPermitido: Number(e.target.value) })}
              className="w-full pl-4 pr-10 py-3 bg-secondary/40 border border-border rounded-2xl text-base font-mono font-black text-foreground focus:ring-2 ring-primary/20 outline-none"
              placeholder="10"
            />
            <span className="absolute right-4 top-1/2 -translate-y-1/2 text-sm font-bold text-muted-foreground">%</span>
          </div>
          <p className="text-[11px] text-muted-foreground">
            Limite para não ferir o preço mínimo e evitar prejuízos na execução de serviços.
          </p>
        </div>
      </div>

      {/* MODAL / POPOVER DO MODO EXPLICATIVO CONTEXTUAL (REGRA 8 E 9) */}
      {activeEntenda && (
        <div className="p-5 bg-primary/10 border-2 border-primary/30 rounded-3xl space-y-3 animate-in zoom-in-95 duration-200">
          <div className="flex items-center justify-between">
            <span className="text-xs font-black uppercase text-primary tracking-wider flex items-center gap-2">
              <Info className="w-4 h-4 text-primary" />
              Modo Explicativo Contextual Dinâmico
            </span>
            <button
              type="button"
              onClick={() => setActiveEntenda(null)}
              className="p-1 hover:bg-primary/20 rounded-full text-muted-foreground hover:text-foreground"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="text-xs text-foreground space-y-2">
            {activeEntenda === 'custo' && (
              <>
                <p>
                  <strong>Custo da Hora Produtiva:</strong> É uma estimativa de quanto sua oficina gasta para produzir uma hora de trabalho. Não é necessariamente o valor cobrado do cliente.
                </p>
                <div className="p-3 bg-card border border-border rounded-xl text-muted-foreground font-mono">
                  <strong>Exemplo Dinâmico:</strong> Se sua oficina gasta R$ 30.000/mês e possui 400 horas produtivas, o custo aproximado é R$ 75,00/h. Seu custo atual está configurado em <strong>R$ {custoHora.toFixed(2)}/h</strong>.
                </div>
              </>
            )}

            {activeEntenda === 'preco' && (
              <>
                <p>
                  <strong>Preço da Hora Técnica:</strong> É o valor comercial de venda por hora cobrado do cliente em orçamentos de serviços.
                </p>
                <div className="p-3 bg-card border border-border rounded-xl text-muted-foreground font-mono">
                  <strong>Análise da Sua Oficina:</strong> Sua hora custa R$ {custoHora.toFixed(2)} e está sendo vendida por R$ {precoHora.toFixed(2)}. Existe uma diferença de <strong>R$ {diferencaHora.toFixed(2)}/h</strong> entre custo e preço antes dos impostos.
                </div>
              </>
            )}

            {activeEntenda === 'margem' && (
              <>
                <p>
                  <strong>Margem de Lucro Objetivo:</strong> Percentual do preço final de venda que representa o lucro líquido desejado da empresa sobre os serviços.
                </p>
                <div className="p-3 bg-card border border-border rounded-xl text-muted-foreground font-mono">
                  <strong>Margem x Markup:</strong> Sua margem atual de <strong>{margemServico}%</strong> significa que a cada R$ 100,00 cobrados em um serviço, R$ {margemServico},00 representam a margem planejada.
                </div>
              </>
            )}

            {activeEntenda === 'desconto' && (
              <>
                <p>
                  <strong>Desconto Máximo e Preço Mínimo:</strong> A trava de desconto protege sua margem de prejuízos causados por concessões excessivas no balcão.
                </p>
                <div className="p-3 bg-card border border-border rounded-xl text-muted-foreground font-mono">
                  <strong>Preço Mínimo Calculado:</strong> Com {descontoMax}% de desconto máximo, o preço mínimo por hora técnica para não ferir a trava é de <strong>R$ {precoMinimoHora.toFixed(2)}/h</strong>.
                </div>
              </>
            )}
          </div>
        </div>
      )}

      {/* SIMULADOR DE PRECIFICAÇÃO EM TEMPO REAL (ETAPA 7) */}
      <div className="p-6 bg-card border border-border rounded-3xl space-y-5 shadow-xs">
        <div className="flex items-center justify-between flex-wrap gap-3 border-b border-border pb-4">
          <div className="flex items-center gap-2.5">
            <div className="p-2 bg-emerald-500/10 text-emerald-600 rounded-xl">
              <Calculator className="w-5 h-5" />
            </div>
            <div>
              <h4 className="text-sm font-black text-foreground uppercase tracking-wider">
                Simulador de Formação de Preços de Serviço
              </h4>
              <p className="text-[11px] text-muted-foreground">
                Sua simulação não altera suas configurações permanentes da oficina.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <span className="text-[10px] font-bold text-emerald-600 bg-emerald-500/10 px-2.5 py-1 rounded-full border border-emerald-500/20">
              Modo de Simulação Ativo
            </span>
          </div>
        </div>

        {/* CONTROLES DO SIMULADOR */}
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-3 text-xs">
          <div className="space-y-1">
            <label className="text-[10px] font-bold uppercase text-muted-foreground">Tempo Padrão (h)</label>
            <input
              type="number"
              step="0.5"
              value={simTempo}
              onChange={e => setSimTempo(Number(e.target.value))}
              className="w-full bg-secondary/50 border border-border rounded-xl px-3 py-2 font-mono font-bold text-foreground outline-none focus:ring-2 ring-primary/20"
            />
          </div>

          <div className="space-y-1">
            <label className="text-[10px] font-bold uppercase text-muted-foreground">Custo Peças (R$)</label>
            <input
              type="number"
              value={simPecas}
              onChange={e => setSimPecas(Number(e.target.value))}
              className="w-full bg-secondary/50 border border-border rounded-xl px-3 py-2 font-mono font-bold text-foreground outline-none focus:ring-2 ring-primary/20"
            />
          </div>

          <div className="space-y-1">
            <label className="text-[10px] font-bold uppercase text-muted-foreground">Insumos (R$)</label>
            <input
              type="number"
              value={simInsumos}
              onChange={e => setSimInsumos(Number(e.target.value))}
              className="w-full bg-secondary/50 border border-border rounded-xl px-3 py-2 font-mono font-bold text-foreground outline-none focus:ring-2 ring-primary/20"
            />
          </div>

          <div className="space-y-1">
            <label className="text-[10px] font-bold uppercase text-muted-foreground">Terceiros (R$)</label>
            <input
              type="number"
              value={simTerceiros}
              onChange={e => setSimTerceiros(Number(e.target.value))}
              className="w-full bg-secondary/50 border border-border rounded-xl px-3 py-2 font-mono font-bold text-foreground outline-none focus:ring-2 ring-primary/20"
            />
          </div>

          <div className="space-y-1">
            <label className="text-[10px] font-bold uppercase text-muted-foreground">Desconto Teste (%)</label>
            <input
              type="number"
              value={simDesconto}
              onChange={e => setSimDesconto(Number(e.target.value))}
              className="w-full bg-secondary/50 border border-border rounded-xl px-3 py-2 font-mono font-bold text-foreground outline-none focus:ring-2 ring-primary/20"
            />
          </div>
        </div>

        {/* RESULTADO DA COMPOSIÇÃO DE PREÇO */}
        <div className="p-4 bg-secondary/40 border border-border rounded-2xl grid grid-cols-1 md:grid-cols-4 gap-4 items-center">
          <div>
            <span className="text-[10px] font-bold uppercase text-muted-foreground block">Mão de Obra ({simTempo}h x R$ {precoHora})</span>
            <span className="text-sm font-mono font-black text-foreground">R$ {simMaoDeObra.toFixed(2)}</span>
            <span className="text-[10px] text-muted-foreground block">Custo: R$ {simCustoMaoObra.toFixed(2)}</span>
          </div>

          <div>
            <span className="text-[10px] font-bold uppercase text-muted-foreground block">Peças ({margemPeca}% mark-up)</span>
            <span className="text-sm font-mono font-black text-foreground">R$ {simPrecoPecas.toFixed(2)}</span>
            <span className="text-[10px] text-muted-foreground block">Custo: R$ {simPecas.toFixed(2)}</span>
          </div>

          <div>
            <span className="text-[10px] font-bold uppercase text-muted-foreground block">Custo Total de Execução</span>
            <span className="text-sm font-mono font-black text-rose-600">R$ {simCustoTotal.toFixed(2)}</span>
            <span className="text-[10px] text-muted-foreground block">MO + Peças + Insumos + Terceiros</span>
          </div>

          <div className="p-3 bg-emerald-500/10 border border-emerald-500/20 rounded-xl text-right">
            <span className="text-[10px] font-black uppercase text-emerald-600 block">Preço Final Sugerido</span>
            <span className="text-lg font-mono font-black text-emerald-600">
              R$ {simPrecoComDesconto.toFixed(2)}
            </span>
            <span className="text-[10px] font-bold text-emerald-700 block">
              Lucro Bruto: R$ {simResultadoBruto.toFixed(2)} ({simMargemEfetiva.toFixed(1)}%)
            </span>
          </div>
        </div>

        {/* ALERTAS INTELIGENTES DO SIMULADOR */}
        {simAbaixoDoMinimo && (
          <div className="p-3 bg-rose-500/10 border border-rose-500/20 rounded-xl flex items-center gap-2 text-rose-600 text-xs font-bold">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>🔴 Atenção: O desconto de {simDesconto}% ultrapassa o limite configurado ({descontoMax}%) e reduz a margem esperada abaixo do mínimo!</span>
          </div>
        )}
      </div>
      {showAdvanced && (
        <div className="p-6 bg-secondary/30 border border-border rounded-3xl space-y-6 animate-in fade-in duration-200">
          <div className="flex items-center gap-2">
            <Info className="w-5 h-5 text-primary" />
            <h4 className="text-xs font-black text-foreground uppercase tracking-widest">
              Motor de Custo da Hora & Capacidade Produtiva
            </h4>
          </div>

          {/* CAPACIDADE PRODUTIVA: HORAS DISPONÍVEIS -> PRODUTIVAS -> FATURÁVEIS */}
          <div className="p-5 bg-card border border-border rounded-2xl space-y-4">
            <div className="flex items-center justify-between border-b border-border pb-3">
              <span className="text-xs font-black uppercase text-foreground flex items-center gap-2">
                <Clock className="w-4 h-4 text-blue-500" />
                1. Capacidade Produtiva Operacional
              </span>
              <span className="text-[10px] font-bold text-primary bg-primary/10 px-2 py-0.5 rounded-md font-mono">
                {numMecanicos * horasMecanico}h Teóricas / {(numMecanicos * horasMecanico * (eficiencia / 100)).toFixed(0)}h Produtivas
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
              <div className="space-y-1.5">
                <label className="text-[10px] font-bold uppercase text-muted-foreground">Nº de Mecânicos / Produtivos</label>
                <input
                  type="number"
                  value={numMecanicos}
                  onChange={e => setForm({ ...form, numeroMecanicos: Number(e.target.value) })}
                  className="w-full bg-secondary/50 border border-border rounded-xl px-3 py-2 font-mono font-bold text-foreground outline-none focus:ring-2 ring-primary/20"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-[10px] font-bold uppercase text-muted-foreground">Horas Mensais por Mecânico</label>
                <input
                  type="number"
                  value={horasMecanico}
                  onChange={e => setForm({ ...form, horasMensaisMecanico: Number(e.target.value) })}
                  className="w-full bg-secondary/50 border border-border rounded-xl px-3 py-2 font-mono font-bold text-foreground outline-none focus:ring-2 ring-primary/20"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-[10px] font-bold uppercase text-muted-foreground">Eficiência Produtiva (%)</label>
                <input
                  type="number"
                  value={eficiencia}
                  onChange={e => setForm({ ...form, eficienciaProdutivaPercentual: Number(e.target.value) })}
                  className="w-full bg-secondary/50 border border-border rounded-xl px-3 py-2 font-mono font-bold text-foreground outline-none focus:ring-2 ring-primary/20"
                />
              </div>
            </div>

            {/* Funil visual de Capacidade */}
            <div className="p-3 bg-secondary/40 border border-border rounded-xl grid grid-cols-3 gap-2 text-center text-[10px]">
              <div>
                <span className="text-muted-foreground block font-medium">CAPACIDADE</span>
                <strong className="text-foreground font-mono text-xs">{(numMecanicos * horasMecanico)}h/mês</strong>
              </div>
              <div>
                <span className="text-muted-foreground block font-medium">PRODUÇÃO ({eficiencia}%)</span>
                <strong className="text-blue-600 font-mono text-xs">{(numMecanicos * horasMecanico * (eficiencia / 100)).toFixed(1)}h/mês</strong>
              </div>
              <div>
                <span className="text-muted-foreground block font-medium">FATURAMENTO ALVO</span>
                <strong className="text-emerald-600 font-mono text-xs">R$ {((numMecanicos * horasMecanico * (eficiencia / 100)) * precoHora).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</strong>
              </div>
            </div>
          </div>

          {/* ESTRUTURA DE CUSTOS DA HORA */}
          <div className="p-5 bg-card border border-border rounded-2xl space-y-4">
            <div className="flex items-center justify-between border-b border-border pb-3">
              <span className="text-xs font-black uppercase text-foreground flex items-center gap-2">
                <DollarSign className="w-4 h-4 text-emerald-500" />
                2. Estrutura de Custos Mensais da Oficina
              </span>
              <span className="text-[10px] font-bold text-emerald-600 bg-emerald-500/10 px-2 py-0.5 rounded-md font-mono">
                Total: R$ {(despMaoObra + despOperacional).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}/mês
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
              <div className="space-y-1.5">
                <label className="text-[10px] font-bold uppercase text-muted-foreground">Mão de Obra Direta (Salários + Encargos)</label>
                <div className="relative">
                  <span className="absolute left-3 top-1/2 -translate-y-1/2 text-xs font-bold text-muted-foreground">R$</span>
                  <input
                    type="number"
                    value={despMaoObra}
                    onChange={e => setForm({ ...form, despesasMaoDeObra: Number(e.target.value) })}
                    className="w-full bg-secondary/50 border border-border rounded-xl pl-9 pr-3 py-2 font-mono font-bold text-foreground outline-none focus:ring-2 ring-primary/20"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="text-[10px] font-bold uppercase text-muted-foreground">Estrutura Operacional (Aluguel, Energia, Água, Sistemas)</label>
                <div className="relative">
                  <span className="absolute left-3 top-1/2 -translate-y-1/2 text-xs font-bold text-muted-foreground">R$</span>
                  <input
                    type="number"
                    value={despOperacional}
                    onChange={e => setForm({ ...form, despesasOperacionais: Number(e.target.value) })}
                    className="w-full bg-secondary/50 border border-border rounded-xl pl-9 pr-3 py-2 font-mono font-bold text-foreground outline-none focus:ring-2 ring-primary/20"
                  />
                </div>
              </div>
            </div>

            {/* Resultado do Custo da Hora Calculado */}
            <div className="p-4 bg-primary/10 border border-primary/20 rounded-xl flex items-center justify-between flex-wrap gap-3">
              <div>
                <span className="text-[10px] font-black uppercase tracking-wider text-primary block">Custo Calculado por Hora Produtiva:</span>
                <span className="text-lg font-mono font-black text-foreground">
                  R$ {custoHoraCalculado.toFixed(2)}/h
                </span>
                <span className="text-[11px] text-muted-foreground block">
                  (R$ {(despMaoObra + despOperacional).toLocaleString()} ÷ {(numMecanicos * horasMecanico * (eficiencia / 100)).toFixed(1)} horas produtivas)
                </span>
              </div>

              <button
                type="button"
                onClick={() => setForm({ ...form, custoHoraProdutiva: Number(custoHoraCalculado.toFixed(2)) })}
                className="px-3.5 py-2 bg-primary text-white rounded-xl text-xs font-bold shadow-sm hover:bg-primary/90 transition-all"
              >
                Aplicar R$ {custoHoraCalculado.toFixed(2)} como Custo Oficial
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
            <div className="p-4 bg-card border border-border rounded-2xl space-y-2">
              <span className="font-bold text-foreground block">Método Padrão de Precificação</span>
              <div className="flex items-center gap-3 pt-1">
                <label className="flex items-center gap-1.5 cursor-pointer font-medium">
                  <input
                    type="radio"
                    name="tipoCalculo"
                    value="margem"
                    checked={(form.tipoCalculoPadrao || 'margem') === 'margem'}
                    onChange={() => setForm({ ...form, tipoCalculoPadrao: 'margem' })}
                    className="accent-primary"
                  />
                  Margem sobre Venda
                </label>
                <label className="flex items-center gap-1.5 cursor-pointer font-medium">
                  <input
                    type="radio"
                    name="tipoCalculo"
                    value="markup"
                    checked={form.tipoCalculoPadrao === 'markup'}
                    onChange={() => setForm({ ...form, tipoCalculoPadrao: 'markup' })}
                    className="accent-primary"
                  />
                  Markup sobre Custo
                </label>
              </div>
            </div>

            <div className="p-4 bg-card border border-border rounded-2xl space-y-2">
              <span className="font-bold text-foreground block">Ganho Padrão em Peças</span>
              <p className="text-muted-foreground text-[11px]">
                Mark-up objetivo aplicado sobre a aquisição de autopeças de fornecedores externos: 
                <strong className="text-foreground ml-1 font-mono">{margemPeca}%</strong>
              </p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

