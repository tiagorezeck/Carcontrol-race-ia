"use client";

import { useState, useEffect, useMemo } from 'react';
import { useSearchParams } from 'react-router-dom';
import { 
  PieChart, LayoutDashboard, TrendingUp, Wrench, 
  Target, BarChart3, ShieldAlert, HeartHandshake,
  BarChart, ChevronDown, 
  Receipt, Megaphone, Users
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
import { MarketingRadarTab } from '@/components/dashboard/MarketingRadarTab';
import { AIInsightCard, SelectedIndicatorInfo } from '@/components/dashboard/AIInsightCard';
import { DailySalesGoalsView } from '@/components/metas/DailySalesGoalsView';

// Filtro de Período
import { PeriodFilter, getDateRange, type PeriodoPreset } from '@/components/financeiro/PeriodFilter';

// Componentes de Gestão
import ComercialPage from './ComercialPage';
import FinanceiroPage from './FinanceiroPage';

type DashboardTab = 'executive' | 'commercial' | 'financial' | 'operational' | 'metas' | 'marketing' | 'posvenda' | 'garantias';
type ViewMode = 'bi' | 'management';

export default function DashboardPage() {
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

  // Verificadores de ativo para os menus dropdown
  const isComercialActive = activeTab === 'commercial' || activeTab === 'posvenda';
  const isProdutividadeActive = activeTab === 'operational' || activeTab === 'garantias';
  const isFinanceiroActive = activeTab === 'financial';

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

        {/* REORGANIZAÇÃO DOS BOTÕES DO INTELLIGENCE HUB */}
        <div className="w-full lg:flex-1 flex bg-muted/40 p-1.5 rounded-2xl border border-border/50 shadow-inner overflow-x-auto scrollbar-none items-center justify-between gap-1.5">
          
          {/* 1. Estratégico */}
          <button
            onClick={() => handleTabChange('executive')}
            className={`flex-1 min-w-max flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl text-[9px] font-black uppercase tracking-wider transition-all text-center ${
              activeTab === 'executive' 
                ? 'bg-card text-foreground shadow-sm scale-[1.01]' 
                : 'text-muted-foreground hover:bg-secondary hover:text-foreground'
            }`}
          >
            <LayoutDashboard className={`w-3.5 h-3.5 ${activeTab === 'executive' ? 'text-primary' : ''}`} />
            Estratégico
          </button>

          {/* 2. Meta */}
          <button
            onClick={() => handleTabChange('metas')}
            className={`flex-1 min-w-max flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl text-[9px] font-black uppercase tracking-wider transition-all text-center ${
              activeTab === 'metas' 
                ? 'bg-card text-foreground shadow-sm scale-[1.01]' 
                : 'text-muted-foreground hover:bg-secondary hover:text-foreground'
            }`}
          >
            <Target className={`w-3.5 h-3.5 ${activeTab === 'metas' ? 'text-amber-500' : ''}`} />
            Meta
          </button>

          {/* 3. Marketing */}
          <button
            onClick={() => handleTabChange('marketing')}
            className={`flex-1 min-w-max flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl text-[9px] font-black uppercase tracking-wider transition-all text-center ${
              activeTab === 'marketing' 
                ? 'bg-card text-foreground shadow-sm scale-[1.01]' 
                : 'text-muted-foreground hover:bg-secondary hover:text-foreground'
            }`}
          >
            <Megaphone className={`w-3.5 h-3.5 ${activeTab === 'marketing' ? 'text-purple-500' : ''}`} />
            Marketing
          </button>

          {/* 4. Comercial (Dropdown com Pós-Vendas abaixo de Gestão) */}
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <button
                className={`flex-1 min-w-max flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl text-[9px] font-black uppercase tracking-wider transition-all text-center outline-none ${
                  isComercialActive 
                    ? 'bg-card text-foreground shadow-sm scale-[1.01]' 
                    : 'text-muted-foreground hover:bg-secondary hover:text-foreground'
                }`}
              >
                <Target className={`w-3.5 h-3.5 ${isComercialActive ? 'text-blue-500' : ''}`} />
                Comercial
                {activeTab === 'commercial' && (
                  <span className="text-[8px] opacity-60 ml-1">({viewMode === 'bi' ? 'Radar' : 'Gestão'})</span>
                )}
                {activeTab === 'posvenda' && (
                  <span className="text-[8px] opacity-60 ml-1">(Pós-Vendas)</span>
                )}
                <ChevronDown className="w-3 h-3 opacity-50 ml-0.5" />
              </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="start" className="w-56 rounded-xl border-border shadow-xl p-1">
              <DropdownMenuItem 
                onClick={() => handleTabChange('commercial', 'bi')}
                className={`rounded-lg p-2.5 cursor-pointer flex items-center gap-3 text-[10px] font-bold uppercase tracking-widest ${activeTab === 'commercial' && viewMode === 'bi' ? 'bg-primary/10 text-primary' : ''}`}
              >
                <BarChart className="w-4 h-4 text-blue-500" /> 
                <div className="flex flex-col">
                  <span>Radar de Indicadores</span>
                  <span className="text-[8px] opacity-50 font-normal">Análise BI e Insights</span>
                </div>
              </DropdownMenuItem>
              <DropdownMenuItem 
                onClick={() => handleTabChange('commercial', 'management')}
                className={`rounded-lg p-2.5 cursor-pointer flex items-center gap-3 text-[10px] font-bold uppercase tracking-widest ${activeTab === 'commercial' && viewMode === 'management' ? 'bg-primary/10 text-primary' : ''}`}
              >
                <TrendingUp className="w-4 h-4 text-emerald-500" />
                <div className="flex flex-col">
                  <span>Gestão e Operação</span>
                  <span className="text-[8px] opacity-50 font-normal">Vendas, ABC e Metas</span>
                </div>
              </DropdownMenuItem>
              {/* Pós-Vendas na Lista do Comercial */}
              <DropdownMenuItem 
                onClick={() => handleTabChange('posvenda', 'bi')}
                className={`rounded-lg p-2.5 cursor-pointer flex items-center gap-3 text-[10px] font-bold uppercase tracking-widest ${activeTab === 'posvenda' ? 'bg-primary/10 text-primary' : ''}`}
              >
                <HeartHandshake className="w-4 h-4 text-pink-500" />
                <div className="flex flex-col">
                  <span>Pós-Vendas</span>
                  <span className="text-[8px] opacity-50 font-normal">Retenção e Satisfação</span>
                </div>
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>

          {/* 5. Produtividade */}
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <button
                className={`flex-1 min-w-max flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl text-[9px] font-black uppercase tracking-wider transition-all text-center outline-none ${
                  isProdutividadeActive 
                    ? 'bg-card text-foreground shadow-sm scale-[1.01]' 
                    : 'text-muted-foreground hover:bg-secondary hover:text-foreground'
                }`}
              >
                <Wrench className={`w-3.5 h-3.5 ${isProdutividadeActive ? 'text-orange-500' : ''}`} />
                Produtividade
                {activeTab === 'operational' && (
                  <span className="text-[8px] opacity-60 ml-1">(Oficina & RH)</span>
                )}
                {activeTab === 'garantias' && (
                  <span className="text-[8px] opacity-60 ml-1">(Garantias)</span>
                )}
                <ChevronDown className="w-3 h-3 opacity-50 ml-0.5" />
              </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="start" className="w-56 rounded-xl border-border shadow-xl p-1">
              <DropdownMenuItem 
                onClick={() => handleTabChange('operational', 'bi')}
                className={`rounded-lg p-2.5 cursor-pointer flex items-center gap-3 text-[10px] font-bold uppercase tracking-widest ${activeTab === 'operational' ? 'bg-primary/10 text-primary' : ''}`}
              >
                <Users className="w-4 h-4 text-orange-500" /> 
                <div className="flex flex-col">
                  <span>Produtividade & RH</span>
                  <span className="text-[8px] opacity-50 font-normal">Oficina, Time e Absenteísmo</span>
                </div>
              </DropdownMenuItem>
              {/* Garantias na Lista do Produtividade */}
              <DropdownMenuItem 
                onClick={() => handleTabChange('garantias', 'bi')}
                className={`rounded-lg p-2.5 cursor-pointer flex items-center gap-3 text-[10px] font-bold uppercase tracking-widest ${activeTab === 'garantias' ? 'bg-primary/10 text-primary' : ''}`}
              >
                <ShieldAlert className="w-4 h-4 text-rose-500" />
                <div className="flex flex-col">
                  <span>Garantias</span>
                  <span className="text-[8px] opacity-50 font-normal">Indicadores de Re-work</span>
                </div>
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>

          {/* 6. Financeiro */}
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <button
                className={`flex-1 min-w-max flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl text-[9px] font-black uppercase tracking-wider transition-all text-center outline-none ${
                  isFinanceiroActive 
                    ? 'bg-card text-foreground shadow-sm scale-[1.01]' 
                    : 'text-muted-foreground hover:bg-secondary hover:text-foreground'
                }`}
              >
                <BarChart3 className={`w-3.5 h-3.5 ${isFinanceiroActive ? 'text-emerald-500' : ''}`} />
                Financeiro
                {isFinanceiroActive && (
                  <span className="text-[8px] opacity-60 ml-1">({viewMode === 'bi' ? 'Radar' : 'Gestão'})</span>
                )}
                <ChevronDown className="w-3 h-3 opacity-50 ml-0.5" />
              </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="start" className="w-56 rounded-xl border-border shadow-xl p-1">
              <DropdownMenuItem 
                onClick={() => handleTabChange('financial', 'bi')}
                className={`rounded-lg p-2.5 cursor-pointer flex items-center gap-3 text-[10px] font-bold uppercase tracking-widest ${activeTab === 'financial' && viewMode === 'bi' ? 'bg-primary/10 text-primary' : ''}`}
              >
                <BarChart className="w-4 h-4 text-emerald-500" /> 
                <div className="flex flex-col">
                  <span>Radar de Indicadores</span>
                  <span className="text-[8px] opacity-50 font-normal">Análise BI e Insights</span>
                </div>
              </DropdownMenuItem>
              <DropdownMenuItem 
                onClick={() => handleTabChange('financial', 'management')}
                className={`rounded-lg p-2.5 cursor-pointer flex items-center gap-3 text-[10px] font-bold uppercase tracking-widest ${activeTab === 'financial' && viewMode === 'management' ? 'bg-primary/10 text-primary' : ''}`}
              >
                <Receipt className="w-4 h-4 text-primary" />
                <div className="flex flex-col">
                  <span>Gestão e Operação</span>
                  <span className="text-[8px] opacity-50 font-normal">Fluxo, DRE e Contas</span>
                </div>
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>

        </div>
      </div>

      {/* ÁREA DE CONTEÚDO */}
      <div className="space-y-6">
        {viewMode === 'bi' && (
          <AIInsightCard 
            activeTab={activeTab} 
            tabLabel={
              activeTab === 'operational' ? 'Produtividade & RH' :
              activeTab === 'posvenda' ? 'Pós-Vendas & Retenção' :
              activeTab === 'commercial' ? 'Comercial' :
              activeTab === 'financial' ? 'Financeiro' :
              activeTab === 'executive' ? 'Estratégico' :
              activeTab === 'marketing' ? 'Marketing' :
              activeTab === 'garantias' ? 'Garantias' : 'Metas'
            } 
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
          {activeTab === 'marketing' && <MarketingRadarTab />}
          {activeTab === 'garantias' && <WarrantyInsightTab />}
        </div>
      </div>
    </div>
  );
}
