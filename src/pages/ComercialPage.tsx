"use client";

import { useState, useMemo } from 'react';
import { useApp } from '@/contexts/AppContext';
import { 
  TrendingUp, ShoppingBag, Users, Package, AlertCircle, 
  HardHat, BarChart3, PieChart, Calendar, LayoutDashboard, Megaphone
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { PeriodFilter, getDateRange, type PeriodoPreset } from '@/components/financeiro/PeriodFilter';
import { ComissoesTab } from '@/components/financeiro/ComissoesTab';
import { DailyGoalsView } from '@/components/dashboard/DailyGoalsView';
import { ABCWidget } from '@/components/comercial/ABCWidget';
import { ComercialResumoTab } from '@/components/comercial/ComercialResumoTab';
import { ComercialVendasTab } from '@/components/comercial/ComercialVendasTab';
import { ComercialPerdasTab } from '@/components/comercial/ComercialPerdasTab';

interface Props {
  externalDates?: { inicio: string; fim: string };
}

type Tab = 'resumo' | 'metas_diarias' | 'vendas' | 'curva_abc' | 'perdas' | 'comissoes';

const ComercialPage = ({ externalDates }: Props) => {
  const { data } = useApp();
  const navigate = useNavigate();
  const [tab, setTab] = useState<Tab>('resumo');
  
  const [periodo, setPeriodo] = useState<PeriodoPreset>('mes_atual');
  const [customInicio, setCustomInicio] = useState('');
  const [customFim, setCustomFim] = useState('');
  
  const dateRange = useMemo(() => {
    if (externalDates) return externalDates;
    return getDateRange(periodo, customInicio, customFim);
  }, [externalDates, periodo, customInicio, customFim]);

  const { inicio, fim } = dateRange;

  const vendasPeriodo = useMemo(() => 
    data.vendas.filter(v => v.dataVenda >= inicio && v.dataVenda <= fim),
    [data.vendas, inicio, fim]
  );

  const totalVendas = vendasPeriodo.reduce((s, v) => s + v.valorTotal, 0);
  const ticketMedio = vendasPeriodo.length > 0 ? totalVendas / vendasPeriodo.length : 0;

  const perdasCRM = useMemo(() => {
    const perdas = data.oportunidades.filter(o => 
      o.status === 'crm_perdido' && 
      o.dataCriacao >= inicio && 
      o.dataCriacao <= fim
    );
    const totalValor = perdas.reduce((s, o) => s + o.valor, 0);
    
    const contagem: Record<string, { qtd: number, valor: number }> = {};
    perdas.forEach(p => {
      const m = p.motivoPerda || 'Não Informado';
      if (!contagem[m]) contagem[m] = { qtd: 0, valor: 0 };
      contagem[m].qtd++;
      contagem[m].valor += p.valor;
    });

    return {
      totalValor,
      totalQtd: perdas.length,
      stats: Object.entries(contagem).map(([motivo, s]) => ({ motivo, ...s })).sort((a, b) => b.valor - a.valor),
      lista: perdas
    };
  }, [data.oportunidades, inicio, fim]);

  const itemsClientes = useMemo(() => {
    const gastos: Record<string, { valor: number, freq: number }> = {};
    vendasPeriodo.forEach(v => {
      if (v.clienteId) {
        if (!gastos[v.clienteId]) gastos[v.clienteId] = { valor: 0, freq: 0 };
        gastos[v.clienteId].valor += v.valorTotal;
        gastos[v.clienteId].freq += 1;
      }
    });
    
    return Object.entries(gastos)
      .map(([id, info]) => ({ 
        id,
        nome: data.clientes.find(c => c.id === id)?.nome || 'Consumidor Final', 
        valor: info.valor,
        frequencia: info.freq,
        percentual: totalVendas > 0 ? (info.valor / totalVendas) * 100 : 0
      }))
      .sort((a, b) => b.valor - a.valor);
  }, [vendasPeriodo, data.clientes, totalVendas]);

  const itemsProdutos = useMemo(() => {
    const performance: Record<string, { valor: number, freq: number }> = {};
    vendasPeriodo.forEach(v => {
      v.itens.forEach(item => {
        const key = item.descricao;
        if (!performance[key]) performance[key] = { valor: 0, freq: 0 };
        performance[key].valor += item.quantidade * item.valorUnitario;
        performance[key].freq += item.quantidade;
      });
    });

    return Object.entries(performance)
      .map(([nome, info]) => ({
        id: nome,
        nome,
        valor: info.valor,
        frequencia: info.freq,
        percentual: totalVendas > 0 ? (info.valor / totalVendas) * 100 : 0
      }))
      .sort((a, b) => b.valor - a.valor);
  }, [vendasPeriodo, totalVendas]);

  return (
    <div className="max-w-7xl mx-auto pb-10">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
        <div className="flex items-center gap-3">
          <div className="p-2.5 bg-primary/10 rounded-xl glow-orange">
            <TrendingUp className="w-6 h-6 text-primary" />
          </div>
          <div>
            <h1 className="text-xl font-black text-foreground">Gestão de Vendas</h1>
            {!externalDates && (
              <div className="flex items-center gap-3 mt-1">
                <button 
                  onClick={() => navigate('/dashboard?tab=commercial')}
                  className="text-[10px] font-black text-primary hover:underline uppercase flex items-center gap-1"
                >
                  <LayoutDashboard className="w-3 h-3" /> Voltar ao Dashboard BI
                </button>
                <span className="text-muted-foreground text-xs">•</span>
                <button 
                  onClick={() => navigate('/marketing')}
                  className="text-[10px] font-black text-emerald-600 dark:text-emerald-400 hover:underline uppercase flex items-center gap-1"
                >
                  <Megaphone className="w-3 h-3" /> Marketing & Tráfego Pago
                </button>
              </div>
            )}
          </div>
        </div>

        {!externalDates && (
          <PeriodFilter 
            periodo={periodo} 
            setPeriodo={setPeriodo} 
            dataInicio={inicio} 
            dataFim={fim} 
            setDataInicio={setCustomInicio} 
            setDataFim={setCustomFim} 
          />
        )}
      </div>

      <div className="flex gap-1 bg-muted rounded-xl p-1 mb-8 overflow-x-auto">
        {[
          { key: 'resumo', label: 'Resumo', icon: PieChart },
          { key: 'metas_diarias', label: 'Metas Diárias', icon: Calendar },
          { key: 'vendas', label: 'Vendas', icon: ShoppingBag },
          { key: 'curva_abc', label: 'Curva ABC', icon: BarChart3 },
          { key: 'perdas', label: 'Perdas (CRM)', icon: AlertCircle },
          { key: 'comissoes', label: 'Comissões', icon: HardHat },
        ].map(t => (
          <button key={t.key} onClick={() => setTab(t.key as Tab)}
            className={`touch-button flex-1 flex items-center justify-center gap-2 px-3 py-2.5 rounded-lg text-sm font-semibold transition-all whitespace-nowrap ${
              tab === t.key ? 'bg-card text-primary shadow-sm' : 'text-muted-foreground hover:text-foreground'
            }`}>
            <t.icon className="w-4 h-4" /> {t.label}
          </button>
        ))}
      </div>

      {tab === 'resumo' && (
        <ComercialResumoTab
          periodoInicio={inicio}
          periodoFim={fim}
          totalVendas={totalVendas}
          vendasCount={vendasPeriodo.length}
          ticketMedio={ticketMedio}
          perdasCRM={perdasCRM}
          itemsClientes={itemsClientes}
        />
      )}

      {tab === 'metas_diarias' && (
        <div className="animate-in fade-in slide-in-from-bottom-2 duration-500">
          <DailyGoalsView />
        </div>
      )}

      {tab === 'vendas' && (
        <ComercialVendasTab
          periodoInicio={inicio}
          periodoFim={fim}
        />
      )}

      {tab === 'curva_abc' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 animate-in fade-in duration-500">
          <ABCWidget 
            title="Classificação ABC — Produtos/Serviços" 
            icon={Package} 
            items={itemsProdutos} 
            totalGeral={totalVendas} 
          />
          <ABCWidget 
            title="Classificação ABC — Clientes" 
            icon={Users} 
            items={itemsClientes} 
            totalGeral={totalVendas} 
          />
        </div>
      )}

      {tab === 'perdas' && (
        <ComercialPerdasTab perdasCRM={perdasCRM} />
      )}

      {tab === 'comissoes' && (
        <div className="animate-in fade-in duration-500">
          <ComissoesTab periodoInicio={inicio} periodoFim={fim} />
        </div>
      )}
    </div>
  );
};

export default ComercialPage;
