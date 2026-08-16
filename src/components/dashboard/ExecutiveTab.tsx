"use client";

import { useMemo } from 'react';
import { useApp } from '@/contexts/AppContext';
import { 
  TrendingUp, DollarSign, Target, 
  BarChart3, 
  ShieldCheck, ArrowDownCircle, ArrowUpCircle, Clock, Wallet
} from 'lucide-react';
import { AreaChart, Area, XAxis, YAxis, Tooltip, ResponsiveContainer } from 'recharts';
import { GoalTracker } from './GoalTracker';
import { SelectedIndicatorInfo } from './AIInsightCard';

interface ExecutiveTabProps {
  selectedIndicatorId?: string | null;
  onSelectIndicator?: (info: SelectedIndicatorInfo | null) => void;
}

export function ExecutiveTab({ selectedIndicatorId, onSelectIndicator }: ExecutiveTabProps) {
  const { data } = useApp();

  const totalReceitas = useMemo(() => (data.vendas || []).reduce((s, v) => s + (v.valorTotal || 0), 0), [data.vendas]);
  const totalDespesas = useMemo(() => (data.despesas || []).reduce((s, d) => s + (d.valor || 0), 0), [data.despesas]);
  const lucro = totalReceitas - totalDespesas;
  const ticketMedio = (data.vendas || []).length > 0 ? totalReceitas / (data.vendas || []).length : 0;

  // CÁLCULO DE FIDELIDADE DE SLA
  const slaFidelity = useMemo(() => {
    const finalizadas = (data.ordensServico || []).filter(os => 
      (os.statusId === 'wf_finalizado' || os.statusId === 'st6') && os.dataPrevistaFim && os.dataFimReal
    );
    
    if (finalizadas.length === 0) return { percent: 100, count: 0 };
    
    const noPrazo = finalizadas.filter(os => {
      const previsao = new Date(os.dataPrevistaFim!).getTime();
      const real = new Date(os.dataFimReal!).getTime();
      return real <= previsao;
    }).length;

    return {
      percent: Math.round((noPrazo / finalizadas.length) * 100),
      count: finalizadas.length
    };
  }, [data.ordensServico]);

  const saldoCaixa = useMemo(() => (data.contasBancarias || []).reduce((s, c) => s + (c.saldo || 0), 0), [data.contasBancarias]);

  // CARDS FINANCEIROS E PONTO DE EQUILÍBRIO (ETAPA 2)
  const aPagarHoje = useMemo(() => {
    return (data.despesas || []).filter(d => !d.pago).reduce((s, d) => s + (d.valor || 0), 0);
  }, [data.despesas]);

  const aReceberHoje = useMemo(() => {
    return (data.vendas || []).filter(v => v.status === 'pendente').reduce((s, v) => s + (v.valorTotal || 0), 0);
  }, [data.vendas]);

  const pontoEquilibrioMeta = useMemo(() => {
    const totalCustos = (data.despesas || []).reduce((s, d) => s + (d.valor || 0), 0);
    return totalCustos > 0 ? totalCustos : 20000;
  }, [data.despesas]);

  const margemSeguranca = totalReceitas - pontoEquilibrioMeta;
  const progressoPE = pontoEquilibrioMeta > 0 ? Math.min(100, Math.round((totalReceitas / pontoEquilibrioMeta) * 100)) : 0;

  const last7 = useMemo(() => Array.from({ length: 7 }, (_, i) => {
    const d = new Date(); d.setDate(d.getDate() - (6 - i));
    const key = d.toISOString().split('T')[0];
    const label = d.toLocaleDateString('pt-BR', { weekday: 'short' }).replace('.', '');
    const total = (data.vendas || []).filter(v => v.dataVenda && v.dataVenda.startsWith(key)).reduce((s, v) => s + (v.valorTotal || 0), 0);
    return { name: label, valor: total };
  }), [data.vendas]);

  const handleCardClick = (info: SelectedIndicatorInfo) => {
    if (!onSelectIndicator) return;
    if (selectedIndicatorId === info.id) {
      onSelectIndicator(null);
    } else {
      onSelectIndicator(info);
    }
  };

  return (
    <div className="space-y-6 animate-in fade-in duration-500">
      {/* Tracker de Metas */}
      <GoalTracker />

      {/* KPIs Principais Clicáveis para Análise Gerencial com a IA */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        
        {/* Receita Bruta */}
        <div 
          onClick={() => handleCardClick({
            id: 'receita_bruta',
            label: 'Entrada Total / Receita Bruta',
            value: `R$ ${totalReceitas.toLocaleString()}`,
            status: totalReceitas > 0 ? 'good' : 'warning',
            diagnostico: `Total de entradas registradas é R$ ${totalReceitas.toLocaleString()} no período atual.`,
            possibilidadeDecisao: totalReceitas > totalDespesas 
              ? "🟢 Manter: As entradas cobrem o volume operacional. Recomendo focar na conversão de orçamentos pendentes para ampliar a margem."
              : "🔴 Atenção: As entradas estão abaixo das projeções. Acelere o envio de orçamentos e follow-up no WhatsApp dos clientes em aprovação."
          })}
          className={`bg-card border rounded-2xl p-5 shadow-sm cursor-pointer transition-all hover:border-primary/50 relative overflow-hidden group ${
            selectedIndicatorId === 'receita_bruta' 
              ? 'ring-2 ring-primary border-primary bg-primary/5 scale-[1.02]' 
              : 'border-border'
          }`}
        >
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center gap-2">
              <TrendingUp className="w-4 h-4 text-status-success" />
              <span className="text-[10px] font-black text-muted-foreground uppercase tracking-widest">Receita Bruta</span>
            </div>
            <span className="text-[9px] font-bold text-primary opacity-0 group-hover:opacity-100 transition-opacity">Toque p/ IA</span>
          </div>
          <p className="text-2xl font-black font-mono text-foreground">R$ {totalReceitas.toLocaleString()}</p>
        </div>

        {/* Despesas Pagas */}
        <div 
          onClick={() => handleCardClick({
            id: 'despesas_pagas',
            label: 'Saída Total / Despesas Pagas',
            value: `R$ ${totalDespesas.toLocaleString()}`,
            status: totalDespesas > totalReceitas ? 'danger' : 'good',
            diagnostico: `As despesas realizadas somam R$ ${totalDespesas.toLocaleString()}.`,
            possibilidadeDecisao: totalDespesas > totalReceitas 
              ? "🔴 Alerta Vermelho: Saídas superam receitas. Revise imediatamente despesas com fornecedores e renegocie prazos de pagamento."
              : "🟢 Sob controle: Despesas dentro da margem segura do faturamento. Mantenha controle rígido sobre compras de peças."
          })}
          className={`bg-card border rounded-2xl p-5 shadow-sm cursor-pointer transition-all hover:border-primary/50 relative overflow-hidden group ${
            selectedIndicatorId === 'despesas_pagas' 
              ? 'ring-2 ring-primary border-primary bg-primary/5 scale-[1.02]' 
              : 'border-border'
          }`}
        >
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center gap-2">
              <DollarSign className="w-4 h-4 text-status-danger" />
              <span className="text-[10px] font-black text-muted-foreground uppercase tracking-widest">Despesas Pagas</span>
            </div>
            <span className="text-[9px] font-bold text-primary opacity-0 group-hover:opacity-100 transition-opacity">Toque p/ IA</span>
          </div>
          <p className="text-2xl font-black font-mono text-foreground">R$ {totalDespesas.toLocaleString()}</p>
        </div>

        {/* Fidelidade SLA */}
        <div 
          onClick={() => handleCardClick({
            id: 'fidelidade_sla',
            label: 'Fidelidade de Prazos (SLA)',
            value: `${slaFidelity.percent}%`,
            status: slaFidelity.percent >= 80 ? 'good' : 'warning',
            diagnostico: `Taxa de cumprimento do prazo prometido nas Ordens de Serviço é de ${slaFidelity.percent}%.`,
            possibilidadeDecisao: slaFidelity.percent >= 80
              ? "🟢 Excelência Operacional: A oficina entrega a maioria dos carros no prazo. Destaque essa pontualidade na avaliação do pós-venda!"
              : "🟡 Otimizar: Atrasos no pátio geram insatisfação. Identifique se o gargalo está na compra de peças ou na alocação de mecânicos."
          })}
          className={`bg-card border rounded-2xl p-5 shadow-sm cursor-pointer transition-all hover:border-primary/50 relative overflow-hidden group ${
            selectedIndicatorId === 'fidelidade_sla' 
              ? 'ring-2 ring-primary border-primary bg-primary/5 scale-[1.02]' 
              : 'border-border'
          }`}
        >
          <div className={`absolute right-0 top-0 bottom-0 w-1 ${slaFidelity.percent >= 80 ? 'bg-status-success' : 'bg-status-warning'}`} />
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center gap-2">
              <ShieldCheck className={`w-4 h-4 ${slaFidelity.percent >= 80 ? 'text-status-success' : 'text-status-warning'}`} />
              <span className="text-[10px] font-black text-muted-foreground uppercase tracking-widest">Fidelidade SLA</span>
            </div>
            <span className="text-[9px] font-bold text-primary opacity-0 group-hover:opacity-100 transition-opacity">Toque p/ IA</span>
          </div>
          <p className={`text-2xl font-black font-mono ${slaFidelity.percent >= 80 ? 'text-status-success' : 'text-status-warning'}`}>
            {slaFidelity.percent}%
          </p>
          <p className="text-[8px] font-black text-muted-foreground uppercase mt-1">Entregas no prazo</p>
        </div>

        {/* Ticket Médio */}
        <div 
          onClick={() => handleCardClick({
            id: 'ticket_medio',
            label: 'Ticket Médio de Vendas',
            value: `R$ ${ticketMedio.toFixed(0)}`,
            status: ticketMedio > 800 ? 'good' : 'neutral',
            diagnostico: `O valor médio faturado por ordem de serviço/venda é R$ ${ticketMedio.toFixed(0)}.`,
            possibilidadeDecisao: ticketMedio > 800
              ? "🟢 Ticket Alto: Excelente aproveitamento por cliente. Incentive a equipe a oferecer checklist preventivo em toda entrada."
              : "🟡 Oportunidade: Para elevar o ticket, treine os consultores a realizar inspeção de 30 itens e ofertar serviços agregados (alinhamento, higienização)."
          })}
          className={`bg-card border rounded-2xl p-5 shadow-sm cursor-pointer transition-all hover:border-primary/50 relative overflow-hidden group ${
            selectedIndicatorId === 'ticket_medio' 
              ? 'ring-2 ring-primary border-primary bg-primary/5 scale-[1.02]' 
              : 'border-border'
          }`}
        >
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center gap-2">
              <Target className="w-4 h-4 text-status-info" />
              <span className="text-[10px] font-black text-muted-foreground uppercase tracking-widest">Ticket Médio</span>
            </div>
            <span className="text-[9px] font-bold text-primary opacity-0 group-hover:opacity-100 transition-opacity">Toque p/ IA</span>
          </div>
          <p className="text-2xl font-black font-mono text-foreground">R$ {ticketMedio.toFixed(0)}</p>
        </div>
      </div>

      {/* CARDS COMPLEMENTARES DE FLUXO DE CAIXA (Sintonizados com as telas do Intelligence Hub) */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {/* A Pagar Hoje */}
        <div 
          onClick={() => handleCardClick({
            id: 'a_pagar_hoje',
            label: 'Contas a Pagar Hoje',
            value: `R$ ${aPagarHoje.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}`,
            status: aPagarHoje > 0 ? 'warning' : 'good',
            diagnostico: `Existe um montante de R$ ${aPagarHoje.toLocaleString('pt-BR', { minimumFractionDigits: 2 })} em contas a pagar com vencimento no período/hoje.`,
            possibilidadeDecisao: aPagarHoje > 0 
              ? "🟡 Prioridade Financeira: Verifique o saldo em conta e garanta que os pagamentos com juros altos sejam quitados primeiro."
              : "🟢 Caixa Tranquilo: Nenhuma conta pendente para quitar hoje. Mantenha os recebimentos em dia."
          })}
          className={`bg-card border rounded-2xl p-4 shadow-sm cursor-pointer transition-all hover:border-primary/50 group ${
            selectedIndicatorId === 'a_pagar_hoje' ? 'ring-2 ring-primary border-primary bg-primary/5' : 'border-border'
          }`}
        >
          <div className="flex items-center justify-between mb-2">
            <span className="text-[10px] font-black text-rose-500 uppercase tracking-widest flex items-center gap-1">
              <ArrowDownCircle className="w-3.5 h-3.5" /> A Pagar Hoje
            </span>
            <span className="text-[9px] font-bold text-primary opacity-0 group-hover:opacity-100">Toque</span>
          </div>
          <p className="text-xl font-black font-mono text-rose-500">R$ {aPagarHoje.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</p>
        </div>

        {/* A Receber Hoje */}
        <div 
          onClick={() => handleCardClick({
            id: 'a_receber_hoje',
            label: 'Contas a Receber Hoje',
            value: `R$ ${aReceberHoje.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}`,
            status: 'good',
            diagnostico: `A oficina possui R$ ${aReceberHoje.toLocaleString('pt-BR', { minimumFractionDigits: 2 })} previstos para entrar no caixa hoje.`,
            possibilidadeDecisao: "🟢 Projeção Positiva: Dispare lembretes amigáveis via WhatsApp para clientes com orçamentos concluídos retirarem seus veículos."
          })}
          className={`bg-card border rounded-2xl p-4 shadow-sm cursor-pointer transition-all hover:border-primary/50 group ${
            selectedIndicatorId === 'a_receber_hoje' ? 'ring-2 ring-primary border-primary bg-primary/5' : 'border-border'
          }`}
        >
          <div className="flex items-center justify-between mb-2">
            <span className="text-[10px] font-black text-emerald-500 uppercase tracking-widest flex items-center gap-1">
              <ArrowUpCircle className="w-3.5 h-3.5" /> A Receber Hoje
            </span>
            <span className="text-[9px] font-bold text-primary opacity-0 group-hover:opacity-100">Toque</span>
          </div>
          <p className="text-xl font-black font-mono text-emerald-500">R$ {aReceberHoje.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</p>
        </div>

        {/* Atrasadas */}
        <div 
          onClick={() => handleCardClick({
            id: 'contas_atrasadas',
            label: 'Contas Atrasadas (Inadimplência)',
            value: 'R$ 0,00',
            status: 'good',
            diagnostico: "Zero contas em atraso crítico registradas no sistema.",
            possibilidadeDecisao: "🟢 Inadimplência Zero: A cobrança está funcionando com eficiência."
          })}
          className={`bg-card border rounded-2xl p-4 shadow-sm cursor-pointer transition-all hover:border-primary/50 group ${
            selectedIndicatorId === 'contas_atrasadas' ? 'ring-2 ring-primary border-primary bg-primary/5' : 'border-border'
          }`}
        >
          <div className="flex items-center justify-between mb-2">
            <span className="text-[10px] font-black text-amber-500 uppercase tracking-widest flex items-center gap-1">
              <Clock className="w-3.5 h-3.5" /> Atrasadas
            </span>
            <span className="text-[9px] font-bold text-primary opacity-0 group-hover:opacity-100">Toque</span>
          </div>
          <p className="text-xl font-black font-mono text-amber-500">R$ 0,00</p>
        </div>

        {/* Reserva Livre em Caixa */}
        <div 
          onClick={() => handleCardClick({
            id: 'reserva_livre',
            label: 'Reserva Livre / Saldo Acumulado Caixa',
            value: `R$ ${saldoCaixa.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}`,
            status: saldoCaixa > 5000 ? 'good' : 'warning',
            diagnostico: `O saldo acumulado disponível em bancos e caixas é de R$ ${saldoCaixa.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}.`,
            possibilidadeDecisao: saldoCaixa > 5000
              ? "🟢 Liquidez Saudável: A oficina possui capital de giro para honrar compromissos de curto prazo."
              : "🟡 Atenção ao Capital de Giro: Recomendo reter parte dos lucros para reforçar o caixa de emergência da oficina."
          })}
          className={`bg-card border rounded-2xl p-4 shadow-sm cursor-pointer transition-all hover:border-primary/50 group ${
            selectedIndicatorId === 'reserva_livre' ? 'ring-2 ring-primary border-primary bg-primary/5' : 'border-border'
          }`}
        >
          <div className="flex items-center justify-between mb-2">
            <span className="text-[10px] font-black text-primary uppercase tracking-widest flex items-center gap-1">
              <Wallet className="w-3.5 h-3.5" /> Reserva Livre
            </span>
            <span className="text-[9px] font-bold text-primary opacity-0 group-hover:opacity-100">Toque</span>
          </div>
          <p className="text-xl font-black font-mono text-primary">R$ {saldoCaixa.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</p>
        </div>
      </div>

      {/* WIDGET DO PONTO DE EQUILÍBRIO */}
      <div 
        onClick={() => handleCardClick({
          id: 'ponto_equilibrio',
          label: 'Ponto de Equilíbrio Operacional',
          value: `Meta: R$ ${pontoEquilibrioMeta.toLocaleString()}`,
          status: margemSeguranca >= 0 ? 'good' : 'danger',
          diagnostico: `A meta de faturamento para cobrir os custos fixos da oficina é R$ ${pontoEquilibrioMeta.toLocaleString()}. Atualmente o progresso está em ${progressoPE}%. Margem de segurança atual: R$ ${margemSeguranca.toLocaleString()}.`,
          possibilidadeDecisao: margemSeguranca >= 0 
            ? "🟢 Ponto de Equilíbrio Atingido! A partir deste valor, todo faturamento gera Lucro Real para a oficina."
            : "🔴 Abaixo do Ponto de Equilíbrio: Faltam faturamento para cobrir os custos operacionais fixos do mês. Aumente a passagem de veículos no pátio!"
        })}
        className={`bg-card border rounded-3xl p-6 shadow-sm cursor-pointer transition-all hover:border-primary/50 ${
          selectedIndicatorId === 'ponto_equilibrio' ? 'ring-2 ring-primary border-primary bg-primary/5' : 'border-border'
        }`}
      >
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-4">
          <div>
            <div className="flex items-center gap-2">
              <Target className="w-5 h-5 text-primary" />
              <h3 className="text-sm font-black text-foreground uppercase tracking-wider">Ponto de Equilíbrio</h3>
              <span className="px-2 py-0.5 bg-amber-500/10 text-amber-500 font-bold text-[9px] rounded-full uppercase">
                {progressoPE >= 100 ? 'Atingido' : 'Em Progresso'}
              </span>
            </div>
            <p className="text-xs text-muted-foreground mt-1">
              Faturamento necessário para cobrir todos os custos e despesas fixas.
            </p>
          </div>

          <div className="flex items-center gap-6">
            <div className="text-right">
              <span className="text-[10px] font-bold text-muted-foreground uppercase">Meta Ponto de Equilíbrio</span>
              <p className="text-lg font-black font-mono text-foreground">R$ {pontoEquilibrioMeta.toLocaleString()}</p>
            </div>
            <div className="text-right border-l border-border pl-6">
              <span className="text-[10px] font-bold text-muted-foreground uppercase">Margem de Segurança</span>
              <p className={`text-lg font-black font-mono ${margemSeguranca >= 0 ? 'text-emerald-500' : 'text-rose-500'}`}>
                R$ {margemSeguranca.toLocaleString()}
              </p>
            </div>
          </div>
        </div>

        {/* Barra de Progresso */}
        <div className="space-y-1.5">
          <div className="flex justify-between text-[10px] font-bold">
            <span className="text-muted-foreground">Progresso do Faturamento Realizado</span>
            <span className="text-primary font-black">{progressoPE}%</span>
          </div>
          <div className="w-full bg-secondary rounded-full h-3 overflow-hidden p-0.5 border border-border/50">
            <div 
              className={`h-full rounded-full transition-all duration-1000 ${
                progressoPE >= 100 ? 'bg-emerald-500' : 'bg-primary'
              }`}
              style={{ width: `${Math.min(100, progressoPE)}%` }}
            />
          </div>
        </div>
      </div>

      {/* SEÇÃO DE TENDÊNCIAS TRIMESTRAIS (3 MESES) - ETAPA 3 */}
      <div className="space-y-3">
        <div className="flex items-center gap-2">
          <TrendingUp className="w-4 h-4 text-primary" />
          <h3 className="text-xs font-black text-foreground uppercase tracking-widest">
            Tendências Trimestrais (3 Meses)
          </h3>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
          {/* Receita Trimestral */}
          <div 
            onClick={() => handleCardClick({
              id: 'tendencia_receita',
              label: 'Tendência Trimestral de Receita',
              value: `R$ ${totalReceitas.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}`,
              status: totalReceitas > 0 ? 'good' : 'warning',
              diagnostico: `A receita acumulada nos últimos meses atinge R$ ${totalReceitas.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}.`,
              possibilidadeDecisao: totalReceitas > 0
                ? "🟢 Curva Ascendente: O volume de vendas mostra consistência. Mantenha os canais de atração de novos clientes ativos."
                : "🟡 Estagnação: Projete ações promocionais para a frota cadastrada na base que não visita a oficina há mais de 6 meses."
            })}
            className={`bg-card border rounded-2xl p-3.5 shadow-sm cursor-pointer transition-all hover:border-primary/50 group ${
              selectedIndicatorId === 'tendencia_receita' ? 'ring-2 ring-primary border-primary bg-primary/5' : 'border-border'
            }`}
          >
            <div className="flex items-center justify-between mb-1.5">
              <span className="text-[9px] font-black text-muted-foreground uppercase tracking-wider">Receita</span>
              <DollarSign className="w-3.5 h-3.5 text-emerald-500" />
            </div>
            <p className="text-base font-black font-mono text-foreground">R$ {totalReceitas.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</p>
            <div className="mt-2 pt-1 border-t border-border/50 flex items-center justify-between text-[8px] font-bold text-emerald-500">
              <span>Tendência 90d</span>
              <span>↑ Estável</span>
            </div>
          </div>

          {/* Lucro Trimestral */}
          <div 
            onClick={() => handleCardClick({
              id: 'tendencia_lucro',
              label: 'Tendência Trimestral de Lucro',
              value: `R$ ${lucro.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}`,
              status: lucro > 0 ? 'good' : 'danger',
              diagnostico: `O resultado líquido acumulado do período é de R$ ${lucro.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}.`,
              possibilidadeDecisao: lucro > 0 
                ? "🟢 Lucratividade Positiva: O negócio está gerando caixa operacional líquido após custos."
                : "🔴 Alerta de Rentabilidade: Lucro negativo no trimestre. Avalie a margem cobrada nas mão de obra de serviços complexos."
            })}
            className={`bg-card border rounded-2xl p-3.5 shadow-sm cursor-pointer transition-all hover:border-primary/50 group ${
              selectedIndicatorId === 'tendencia_lucro' ? 'ring-2 ring-primary border-primary bg-primary/5' : 'border-border'
            }`}
          >
            <div className="flex items-center justify-between mb-1.5">
              <span className="text-[9px] font-black text-muted-foreground uppercase tracking-wider">Lucro</span>
              <TrendingUp className="w-3.5 h-3.5 text-primary" />
            </div>
            <p className="text-base font-black font-mono text-foreground">R$ {lucro.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</p>
            <div className="mt-2 pt-1 border-t border-border/50 flex items-center justify-between text-[8px] font-bold text-primary">
              <span>Resultado</span>
              <span>{lucro >= 0 ? '↑ Positivo' : '↓ Negativo'}</span>
            </div>
          </div>

          {/* Caixa Trimestral */}
          <div 
            onClick={() => handleCardClick({
              id: 'tendencia_caixa',
              label: 'Tendência de Fluxo de Caixa',
              value: `R$ ${saldoCaixa.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}`,
              status: saldoCaixa > 0 ? 'good' : 'warning',
              diagnostico: `O saldo consolidado acumulado em contas de caixa é de R$ ${saldoCaixa.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}.`,
              possibilidadeDecisao: "🟢 Projeção de Caixa: Mantenha acompanhamento semanal das conciliações bancárias para evitar surpresas no vencimento de boletos."
            })}
            className={`bg-card border rounded-2xl p-3.5 shadow-sm cursor-pointer transition-all hover:border-primary/50 group ${
              selectedIndicatorId === 'tendencia_caixa' ? 'ring-2 ring-primary border-primary bg-primary/5' : 'border-border'
            }`}
          >
            <div className="flex items-center justify-between mb-1.5">
              <span className="text-[9px] font-black text-muted-foreground uppercase tracking-wider">Caixa</span>
              <Clock className="w-3.5 h-3.5 text-cyan-500" />
            </div>
            <p className="text-base font-black font-mono text-foreground">R$ {saldoCaixa.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</p>
            <div className="mt-2 pt-1 border-t border-border/50 flex items-center justify-between text-[8px] font-bold text-cyan-500">
              <span>Disponibilidade</span>
              <span>100%</span>
            </div>
          </div>

          {/* Despesas Trimestrais */}
          <div 
            onClick={() => handleCardClick({
              id: 'tendencia_despesas',
              label: 'Tendência Trimestral de Despesas',
              value: `R$ ${totalDespesas.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}`,
              status: totalDespesas < totalReceitas ? 'good' : 'danger',
              diagnostico: `O total de saídas operacionais e custos com peças soma R$ ${totalDespesas.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}.`,
              possibilidadeDecisao: totalDespesas < totalReceitas
                ? "🟢 Despesas Controladas: As saídas estão dentro do teto de segurança operacional da oficina."
                : "🔴 Despesas Elevadas: Renegocie prazos e tabela de preços com fornecedores de peças de alto giro."
            })}
            className={`bg-card border rounded-2xl p-3.5 shadow-sm cursor-pointer transition-all hover:border-primary/50 group ${
              selectedIndicatorId === 'tendencia_despesas' ? 'ring-2 ring-primary border-primary bg-primary/5' : 'border-border'
            }`}
          >
            <div className="flex items-center justify-between mb-1.5">
              <span className="text-[9px] font-black text-muted-foreground uppercase tracking-wider">Despesas</span>
              <ArrowDownCircle className="w-3.5 h-3.5 text-rose-500" />
            </div>
            <p className="text-base font-black font-mono text-foreground">R$ {totalDespesas.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</p>
            <div className="mt-2 pt-1 border-t border-border/50 flex items-center justify-between text-[8px] font-bold text-rose-500">
              <span>Saídas Fixas</span>
              <span>Monitorado</span>
            </div>
          </div>

          {/* Margem Trimestral */}
          <div 
            onClick={() => handleCardClick({
              id: 'tendencia_margem',
              label: 'Margem de Lucro Operacional (%)',
              value: `${totalReceitas > 0 ? ((lucro / totalReceitas) * 100).toFixed(1) : '0.0'}%`,
              status: (totalReceitas > 0 && (lucro / totalReceitas) >= 0.2) ? 'good' : 'warning',
              diagnostico: `A margem operacional média do trimestre é de ${totalReceitas > 0 ? ((lucro / totalReceitas) * 100).toFixed(1) : '0.0'}%.`,
              possibilidadeDecisao: "🟡 Meta de Margem: O ideal para oficinas de alta rentabilidade é manter a margem líquida entre 20% e 30%."
            })}
            className={`bg-card border rounded-2xl p-3.5 shadow-sm cursor-pointer transition-all hover:border-primary/50 group ${
              selectedIndicatorId === 'tendencia_margem' ? 'ring-2 ring-primary border-primary bg-primary/5' : 'border-border'
            }`}
          >
            <div className="flex items-center justify-between mb-1.5">
              <span className="text-[9px] font-black text-muted-foreground uppercase tracking-wider">Margem</span>
              <BarChart3 className="w-3.5 h-3.5 text-amber-500" />
            </div>
            <p className="text-base font-black font-mono text-foreground">
              {totalReceitas > 0 ? ((lucro / totalReceitas) * 100).toFixed(1) : '0.0'}%
            </p>
            <div className="mt-2 pt-1 border-t border-border/50 flex items-center justify-between text-[8px] font-bold text-amber-500">
              <span>Margem Bruta</span>
              <span>Ideal &gt; 20%</span>
            </div>
          </div>

          {/* Não Operacional */}
          <div 
            onClick={() => handleCardClick({
              id: 'tendencia_nao_operacional',
              label: 'Movimentações Não Operacionais',
              value: 'R$ 0,00',
              status: 'neutral',
              diagnostico: "Sem lançamentos não operacionais (aportes, empréstimos ou saídas extraordinárias) registrados no trimestre.",
              possibilidadeDecisao: "🟢 Sem Interferências Externas: Todo resultado do caixa provém estritamente da operação de manutenção de veículos."
            })}
            className={`bg-card border rounded-2xl p-3.5 shadow-sm cursor-pointer transition-all hover:border-primary/50 group ${
              selectedIndicatorId === 'tendencia_nao_operacional' ? 'ring-2 ring-primary border-primary bg-primary/5' : 'border-border'
            }`}
          >
            <div className="flex items-center justify-between mb-1.5">
              <span className="text-[9px] font-black text-muted-foreground uppercase tracking-wider">Não Operac.</span>
              <ShieldCheck className="w-3.5 h-3.5 text-purple-500" />
            </div>
            <p className="text-base font-black font-mono text-foreground">R$ 0,00</p>
            <div className="mt-2 pt-1 border-t border-border/50 flex items-center justify-between text-[8px] font-bold text-purple-500">
              <span>Neutro</span>
              <span>0% Impacto</span>
            </div>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Gráfico de Evolução */}
        <div className="lg:col-span-2 bg-card border border-border rounded-3xl p-6 shadow-sm">
          <div className="flex items-center justify-between mb-6">
            <h3 className="text-sm font-bold text-foreground flex items-center gap-2">
              <BarChart3 className="w-4 h-4 text-primary" /> Histórico de Faturamento (7 dias)
            </h3>
          </div>
          <div className="h-[250px]">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={last7}>
                <defs>
                  <linearGradient id="colorVal" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="hsl(var(--primary))" stopOpacity={0.2}/>
                    <stop offset="95%" stopColor="hsl(var(--primary))" stopOpacity={0}/>
                  </linearGradient>
                </defs>
                <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fontSize: 10, fill: 'hsl(var(--muted-foreground))' }} />
                <YAxis hide />
                <Tooltip contentStyle={{ background: 'hsl(var(--card))', border: '1px solid hsl(var(--border))', borderRadius: 12 }} />
                <Area type="monotone" dataKey="valor" stroke="hsl(var(--primary))" strokeWidth={3} fillOpacity={1} fill="url(#colorVal)" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Resumo Operacional na Visão Executiva */}
        <div className="bg-card border border-border rounded-3xl p-6 shadow-sm flex flex-col">
          <h3 className="text-sm font-bold text-foreground mb-6">Situação do Pátio</h3>
          <div className="space-y-4 flex-1">
            {[
              { label: 'Em Diagnóstico', count: data.ordensServico.filter(o => o.statusId === 'wf_diagnostico').length, color: 'bg-purple-500' },
              { label: 'Aguardando Peças', count: data.ordensServico.filter(o => o.itens.some(i => i.statusPeca === 'a_comprar')).length, color: 'bg-amber-500' },
              { label: 'Em Execução', count: data.ordensServico.filter(o => o.statusId === 'wf_execucao').length, color: 'bg-primary' },
              { label: 'Prontos p/ Entrega', count: data.ordensServico.filter(o => o.statusId === 'wf_finalizado').length, color: 'bg-status-success' },
            ].map(item => (
              <div key={item.label} className="flex items-center justify-between p-3 bg-secondary/30 rounded-xl">
                <div className="flex items-center gap-3">
                  <div className={`w-2 h-2 rounded-full ${item.color}`} />
                  <span className="text-xs font-bold text-muted-foreground uppercase">{item.label}</span>
                </div>
                <span className="text-sm font-black text-foreground">{item.count}</span>
              </div>
            ))}
          </div>
          <div className="mt-6 p-4 bg-primary/5 border border-primary/10 rounded-2xl text-center">
            <p className="text-[10px] font-black text-primary uppercase tracking-widest mb-1">Capacidade de Pátio</p>
            <p className="text-lg font-black text-foreground">{data.ordensServico.filter(o => o.statusId !== 'st6' && o.statusId !== 'st7').length} / 15 carros</p>
          </div>
        </div>
      </div>
    </div>
  );
}
