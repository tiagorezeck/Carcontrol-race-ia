"use client";

import { useState, useEffect, useMemo } from 'react';
import { useSearchParams } from 'react-router-dom';
import { 
  PieChart, LayoutDashboard, TrendingUp, Wrench, 
  Target, BarChart3, ShieldAlert, HeartHandshake,
  BarChart, ChevronDown, 
  Receipt
} from 'lucide-react';

// UI Components
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

// Tabs de BI
import { ExecutiveTab } from '@/components/dashboard/ExecutiveTab';
import { OperationalTab } from '@/components/dashboard/OperationalTab';
import { CommercialRadarTab } from '@/components/dashboard/CommercialRadarTab';
import { FinancialInsightTab } from '@/components/dashboard/FinancialInsightTab';
import { RetentionInsightTab } from '@/components/dashboard/RetentionInsightTab';
import { WarrantyInsightTab } from '@/components/dashboard/WarrantyInsightTab';
import { AIInsightCard, SelectedIndicatorInfo } from '@/components/dashboard/AIInsightCard';
import { DailySalesGoalsView } from '@/components/metas/DailySalesGoalsView';

// Filtro de Período
import { PeriodFilter, getDateRange, type PeriodoPreset } from '@/components/financeiro/PeriodFilter';

// Componentes de Gestão
import ComercialPage from './ComercialPage';
import FinanceiroPage from './FinanceiroPage';

type DashboardTab = 'executive' | 'commercial' | 'financial' | 'operational' | 'metas' | 'posvenda' | 'garantias';
type ViewMode = 'bi' | 'management';

const TABS = [
  { id: 'executive', label: 'Estratégico', icon: LayoutDashboard, color: 'text-primary' },
  { id: 'commercial', label: 'Comercial', icon: Target, color: 'text-blue-500', hasSub: true },
  { id: 'financial', label: 'Financeiro', icon: BarChart3, color: 'text-emerald-500', hasSub: true },
  { id: 'operational', label: 'Operacional', icon: Wrench, color: 'text-orange-500' },
  { id: 'metas', label: 'Metas', icon: Target, color: 'text-amber-500' },
  { id: 'posvenda', label: 'Pós-Vendas', icon: HeartHandshake, color: 'text-purple-500' },
  { id: 'garantias', label: 'Garantias', icon: ShieldAlert, color: 'text-status-danger' },
];

const DashboardPage = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  
  const tabParam = searchParams.get('tab') as DashboardTab;
  const viewParam = searchParams.get('view') as ViewMode;

  const [activeTab, setActiveTab] = useState<DashboardTab>(tabParam || 'executive');
  const [viewMode, setViewMode] = useState<ViewMode>(viewParam || 'bi');
  const [selectedIndicator, setSelectedIndicator] = useState<SelectedIndicatorInfo | null>(null);

  const [periodo, setPeriodo] = useState<PeriodoPreset>('mes_atual');
  const [customInicio, setCustomInicio] = useState('');
  const [customFim, setCustomFim] = useState('');
  
  const { inicio, fim } = useMemo(() => 
    getDateRange(periodo, customInicio, customFim), 
    [periodo, customInicio, customFim]
  );

  useEffect(() => {
    if (tabParam && tabParam !== activeTab) {
      setActiveTab(tabParam);
      setSelectedIndicator(null);
    }
    if (viewParam && viewParam !== viewMode) setViewMode(viewParam);
  }, [tabParam, viewParam, activeTab, viewMode]);

  const handleTabChange = (id: DashboardTab, mode: ViewMode = 'bi') => {
    setActiveTab(id);
    setViewMode(mode);
    setSelectedIndicator(null);
    setSearchParams({ tab: id, view: mode });
  };

  return (
    <div className="max-w-[1600px] mx-auto pb-16 space-y-6 animate-in fade-in duration-500">
      
      {/* HEADER E NAVEGAÇÃO PRINCIPAL */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex items-center gap-3 shrink-0">
          <div className="flex items-center gap-2.5 shrink-0">
            <div className="w-9 h-9 bg-primary/10 rounded-xl flex items-center justify-center glow-orange shrink-0">
              <PieChart className="w-4.5 h-4.5 text-primary" />
            </div>
            <div className="hidden sm:block shrink-0">
              <h1 className="text-base font-black text-foreground tracking-tight italic leading-none whitespace-nowrap">INTELLIGENCE HUB</h1>
              <p className="text-[9px] font-bold text-muted-foreground uppercase tracking-wider whitespace-nowrap">Controle Estratégico</p>
            </div>
          </div>

          <div className="border-l border-border pl-3 hidden sm:block shrink-0">
            <PeriodFilter 
              periodo={periodo} 
              setPeriodo={setPeriodo} 
              dataInicio={inicio} 
              dataFim={fim} 
              setDataInicio={setCustomInicio} 
              setDataFim={setCustomFim} 
            />
          </div>
        </div>

        {/* LISTA DE ABAS REORGANIZADA */}
        <div className="flex bg-muted/40 p-1 rounded-2xl border border-border/50 shadow-inner overflow-x-auto scrollbar-none items-center gap-1">
          {TABS.map(tab => {
            const isActive = activeTab === tab.id;

            if (tab.hasSub) {
              const labelSub = viewMode === 'bi' ? 'Radar' : 'Gestão';
              return (
                <DropdownMenu key={tab.id}>
                  <DropdownMenuTrigger asChild>
                    <button
                      className={`flex items-center gap-1.5 px-3 py-2 rounded-xl text-[9px] font-black uppercase tracking-wider transition-all whitespace-nowrap outline-none ${
                        isActive 
                          ? 'bg-card text-foreground shadow-sm scale-[1.02]' 
                          : 'text-muted-foreground hover:bg-secondary hover:text-foreground'
                      }`}
                    >
                      <tab.icon className={`w-3.5 h-3.5 ${isActive ? tab.color : ''}`} />
                      {tab.label}
                      {isActive && <span className="text-[8px] opacity-60 ml-1">({labelSub})</span>}
                      <ChevronDown className="w-3 h-3 opacity-50 ml-0.5" />
                    </button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="start" className="w-52 rounded-xl border-border shadow-xl p-1">
                    <DropdownMenuItem 
                      onClick={() => handleTabChange(tab.id as DashboardTab, 'bi')}
                      className={`rounded-lg p-2.5 cursor-pointer flex items-center gap-3 text-[10px] font-bold uppercase tracking-widest ${isActive && viewMode === 'bi' ? 'bg-primary/10 text-primary' : ''}`}
                    >
                      <BarChart className="w-4 h-4" /> 
                      <div className="flex flex-col">
                        <span>Radar de Indicadores</span>
                        <span className="text-[8px] opacity-50 font-normal">Análise BI e Insights</span>
                      </div>
                    </DropdownMenuItem>
                    <DropdownMenuItem 
                      onClick={() => handleTabChange(tab.id as DashboardTab, 'management')}
                      className={`rounded-lg p-2.5 cursor-pointer flex items-center gap-3 text-[10px] font-bold uppercase tracking-widest ${isActive && viewMode === 'management' ? 'bg-primary/10 text-primary' : ''}`}
                    >
                      {tab.id === 'financial' ? <Receipt className="w-4 h-4" /> : <TrendingUp className="w-4 h-4" />}
                      <div className="flex flex-col">
                        <span>Gestão e Operação</span>
                        <span className="text-[8px] opacity-50 font-normal">
                          {tab.id === 'financial' ? 'Fluxo, DRE e Contas' : 'Vendas, ABC e Metas'}
                        </span>
                      </div>
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              );
            }

            return (
              <button
                key={tab.id}
                onClick={() => handleTabChange(tab.id as DashboardTab)}
                className={`flex items-center gap-1.5 px-3 py-2 rounded-xl text-[9px] font-black uppercase tracking-wider transition-all whitespace-nowrap ${
                  isActive 
                    ? 'bg-card text-foreground shadow-sm scale-[1.02]' 
                    : 'text-muted-foreground hover:bg-secondary hover:text-foreground'
                }`}
              >
                <tab.icon className={`w-3.5 h-3.5 ${isActive ? tab.color : ''}`} />
                {tab.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* ÁREA DE CONTEÚDO */}
      <div className="space-y-6">
        {viewMode === 'bi' && (
          <AIInsightCard 
            activeTab={activeTab} 
            tabLabel={TABS.find(t => t.id === activeTab)?.label || ''} 
            dataToAnalyze={{}}
            selectedIndicator={selectedIndicator}
            onClearSelection={() => setSelectedIndicator(null)}
          />
        )}

        <div className="min-h-[60vh]">
          {activeTab === 'executive' && (
            <ExecutiveTab 
              selectedIndicatorId={selectedIndicator?.id}
              onSelectIndicator={setSelectedIndicator}
            />
          )}
          {activeTab === 'operational' && <OperationalTab />}
          {activeTab === 'metas' && <DailySalesGoalsView />}
          
          {activeTab === 'commercial' && (
            viewMode === 'bi' 
              ? <CommercialRadarTab /> 
              : <ComercialPage externalDates={{ inicio, fim }} />
          )}
          
          {activeTab === 'financial' && (
            viewMode === 'bi' 
              ? <FinancialInsightTab /> 
              : <FinanceiroPage externalDates={{ inicio, fim }} />
          )}

          {activeTab === 'posvenda' && <RetentionInsightTab />}
          {activeTab === 'garantias' && <WarrantyInsightTab />}
        </div>
      </div>
    </div>
  );
};

export default DashboardPage;