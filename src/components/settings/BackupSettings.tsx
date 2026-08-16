"use client";

import React, { useRef, useState } from 'react';
import { useApp } from '@/contexts/AppContext';
import { initialData } from '@/data/sampleData';
import { 
  Download, Upload, FileJson, Database, 
  Users, TrendingUp, X, CheckCircle2, 
  AlertTriangle, ChevronRight, RotateCcw, Package, 
  Car, FileText, ShieldAlert, Sparkles
} from 'lucide-react';
import { toast } from 'sonner';
import type { MecanicaflowData } from '@/types/mecanicaflow';

export interface BackupStats {
  clientes: number;
  carros: number;
  ordensServico: number;
  leadsOportunidades: number;
  produtos: number;
  despesasVendas: number;
  isPartial: boolean;
  missingModules: string[];
}

/**
 * Normaliza e sanitiza os dados de um backup garantindo fallbacks seguros para chaves ausentes.
 */
function sanitizeImportData(raw: Record<string, unknown>): MecanicaflowData {
  if (!raw || typeof raw !== 'object') {
    return { ...initialData };
  }

  const result: MecanicaflowData = { ...initialData };

  result.versao = typeof raw.versao === 'string' ? raw.versao : initialData.versao;
  result.ultimoBackup = new Date().toISOString();
  result.contadorOS = typeof raw.contadorOS === 'number' ? raw.contadorOS : initialData.contadorOS;
  result.contadorPedidoCompra = typeof raw.contadorPedidoCompra === 'number' ? raw.contadorPedidoCompra : initialData.contadorPedidoCompra;

  const arrayKeys: (keyof MecanicaflowData)[] = [
    'workflowStages', 'crmStages', 'planoContas', 'origensLead',
    'automationRules', 'checklistTemplates', 'clientes', 'carros',
    'leads', 'oportunidades', 'ordensServico', 'fornecedores', 'produtos',
    'servicos', 'usuarios', 'contasBancarias', 'checkIns', 'compromissos',
    'vendas', 'compras', 'pedidosCompra', 'despesas', 'interacoesCRM',
    'cotacoes', 'propostas', 'movimentacoesCaixa', 'historicoPrecosPecas'
  ];

  const structuralConfigKeys = [
    'workflowStages', 'crmStages', 'planoContas', 
    'automationRules', 'checklistTemplates', 'usuarios', 'contasBancarias'
  ];

  arrayKeys.forEach((key) => {
    const rawVal = raw[key];
    if (Array.isArray(rawVal) && rawVal.length > 0) {
      (result as Record<string, unknown>)[key] = rawVal;
    } else if (Array.isArray(rawVal) && rawVal.length === 0) {
      if (structuralConfigKeys.includes(key)) {
        (result as Record<string, unknown>)[key] = (initialData as Record<string, unknown>)[key];
      } else {
        (result as Record<string, unknown>)[key] = [];
      }
    } else {
      (result as Record<string, unknown>)[key] = (initialData as Record<string, unknown>)[key] || [];
    }
  });

  result.configuracoesInterface = {
    ...initialData.configuracoesInterface,
    ...((raw.configuracoesInterface as Record<string, unknown>) || {})
  };

  result.oficinaConfig = {
    ...initialData.oficinaConfig,
    ...((raw.oficinaConfig as Record<string, unknown>) || {})
  };

  return result;
}

/**
 * Une inteligentemente o estado atual com os dados importados evitando duplicatas por ID.
 */
function smartMergeData(current: MecanicaflowData, rawImport: Record<string, unknown>): MecanicaflowData {
  const sanitizedImport = sanitizeImportData(rawImport);
  const result: MecanicaflowData = { ...current };

  result.contadorOS = Math.max(current.contadorOS || 0, sanitizedImport.contadorOS || 0);
  result.contadorPedidoCompra = Math.max(current.contadorPedidoCompra || 0, sanitizedImport.contadorPedidoCompra || 0);

  const listKeys: (keyof MecanicaflowData)[] = [
    'clientes', 'carros', 'leads', 'oportunidades', 'ordensServico',
    'fornecedores', 'produtos', 'servicos', 'usuarios', 'contasBancarias',
    'checkIns', 'compromissos', 'vendas', 'compras', 'pedidosCompra',
    'despesas', 'interacoesCRM', 'cotacoes', 'propostas', 'movimentacoesCaixa',
    'historicoPrecosPecas', 'workflowStages', 'crmStages', 'planoContas',
    'automationRules', 'checklistTemplates'
  ];

  listKeys.forEach((key) => {
    const currentList = Array.isArray(result[key]) ? (result[key] as Record<string, unknown>[]) : [];
    const rawVal = rawImport[key];
    const importList = Array.isArray(rawVal) ? (rawVal as Record<string, unknown>[]) : [];

    if (importList.length === 0) return;

    if (key === 'planoContas') {
      const existingCodes = new Set(currentList.map(item => item.codigo));
      const newItems = importList.filter(item => item && item.codigo && !existingCodes.has(item.codigo));
      (result as Record<string, unknown>)[key] = [...currentList, ...newItems];
    } else {
      const existingIds = new Set(currentList.map(item => item?.id).filter(Boolean));
      const newItems = importList.filter(item => item && item.id && !existingIds.has(item.id));
      (result as Record<string, unknown>)[key] = [...currentList, ...newItems];
    }
  });

  if (Array.isArray(rawImport.origensLead)) {
    const existingOrigens = new Set(result.origensLead || []);
    (rawImport.origensLead as string[]).forEach((o: string) => {
      if (typeof o === 'string' && !existingOrigens.has(o)) {
        result.origensLead.push(o);
      }
    });
  }

  if (rawImport.oficinaConfig && typeof rawImport.oficinaConfig === 'object') {
    result.oficinaConfig = { ...result.oficinaConfig, ...(rawImport.oficinaConfig as Record<string, unknown>) };
  }
  if (rawImport.configuracoesInterface && typeof rawImport.configuracoesInterface === 'object') {
    result.configuracoesInterface = { ...result.configuracoesInterface, ...(rawImport.configuracoesInterface as Record<string, unknown>) };
  }

  result.ultimoBackup = new Date().toISOString();

  return result;
}

/**
 * Analisa o arquivo importado para apresentar uma pré-visualização detalhada.
 */
function analyzeBackup(raw: Record<string, unknown>): BackupStats {
  const getLen = (k: string) => Array.isArray(raw?.[k]) ? (raw[k] as unknown[]).length : 0;
  const stats: BackupStats = {
    clientes: getLen('clientes'),
    carros: getLen('carros'),
    ordensServico: getLen('ordensServico'),
    leadsOportunidades: getLen('leads') + getLen('oportunidades'),
    produtos: getLen('produtos'),
    despesasVendas: getLen('despesas') + getLen('vendas'),
    isPartial: false,
    missingModules: []
  };

  const coreModules = [
    { key: 'clientes', label: 'Clientes' },
    { key: 'carros', label: 'Frota' },
    { key: 'ordensServico', label: 'Ordens de Serviço' },
    { key: 'leads', label: 'Leads CRM' },
    { key: 'planoContas', label: 'Plano de Contas' }
  ];

  coreModules.forEach(mod => {
    if (!Array.isArray(raw?.[mod.key])) {
      stats.missingModules.push(mod.label);
    }
  });

  stats.isPartial = stats.missingModules.length > 0;

  return stats;
}

export function BackupSettings() {
  const { data, setData, resetData } = useApp();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [pendingData, setPendingData] = useState<Record<string, unknown> | null>(null);
  const [backupStats, setBackupStats] = useState<BackupStats | null>(null);

  const handleExportFull = () => {
    try {
      const exportData = { ...data, ultimoBackup: new Date().toISOString() };
      const blob = new Blob([JSON.stringify(exportData, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      
      const now = new Date();
      const day = String(now.getDate()).padStart(2, '0');
      const month = String(now.getMonth() + 1).padStart(2, '0');
      const year = now.getFullYear();
      const dataBrasileira = `${day}-${month}-${year}`;
      const downloadName = `Carcontrol_Dados_${dataBrasileira}.json`;

      link.download = downloadName;
      link.click();
      URL.revokeObjectURL(url);
      
      toast.success(`Clonagem total gerada com sucesso (${downloadName})!`);
    } catch (e) {
      toast.error("Erro ao gerar arquivo de clonagem total.");
    }
  };

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      try {
        const content = event.target?.result as string;
        const parsed = JSON.parse(content);

        if (typeof parsed !== 'object' || parsed === null) {
          throw new Error("Conteúdo inválido.");
        }

        const stats = analyzeBackup(parsed);
        setBackupStats(stats);
        setPendingData(parsed);

        toast.info("Arquivo de backup validado com sucesso!");
      } catch (err) {
        toast.error("Arquivo JSON inválido ou corrompido.");
        setPendingData(null);
        setBackupStats(null);
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const applyImport = (mode: 'merge' | 'replace') => {
    if (!pendingData) return;

    if (mode === 'replace') {
      if (backupStats?.isPartial) {
        const confirmPartial = confirm(
          `ATENÇÃO: Este arquivo é um BACKUP PARCIAL! (Módulos ausentes: ${backupStats.missingModules.join(', ')}).\n\n` +
          `Substituir tudo irá REINICIAR esses módulos ausentes com os dados padrão do sistema.\n\n` +
          `Deseja realmente continuar?`
        );
        if (!confirmPartial) return;
      }

      const sanitized = sanitizeImportData(pendingData);
      
      localStorage.setItem('mecanicaflow_data', JSON.stringify(sanitized));
      setData(sanitized);
      
      toast.success("CLONAGEM CONCLUÍDA! O sistema foi restaurado com sucesso.");
      
      setTimeout(() => window.location.reload(), 1200);
    } else {
      const merged = smartMergeData(data, pendingData);
      
      localStorage.setItem('mecanicaflow_data', JSON.stringify(merged));
      setData(merged);

      toast.success("Dados mesclados com sucesso sem duplicar registros existentes!");
    }

    setPendingData(null);
    setBackupStats(null);
  };

  // Contadores do sistema atual
  const contadoresAtuais = {
    clientes: data.clientes?.length || 0,
    veiculos: data.carros?.length || 0,
    os: data.ordensServico?.length || 0,
    leads: (data.leads?.length || 0) + (data.oportunidades?.length || 0),
    produtos: data.produtos?.length || 0,
    financeiro: (data.vendas?.length || 0) + (data.despesas?.length || 0)
  };

  return (
    <div className="space-y-6 animate-in fade-in duration-500">
      <div className="flex items-center gap-3">
        <div className="p-2 bg-primary/10 rounded-lg">
          <Database className="w-5 h-5 text-primary" />
        </div>
        <div>
          <h2 className="text-lg font-black text-foreground">Clonagem e Backup Geral do Sistema</h2>
          <p className="text-xs text-muted-foreground">Exporte um clone completo com todos os dados e configurações ou restaure um backup em arquivo JSON.</p>
        </div>
      </div>

      {/* Card Principal: CLONAGEM TOTAL */}
      <div className="bg-gradient-to-br from-card to-secondary/30 border-2 border-primary/40 rounded-3xl p-6 sm:p-8 shadow-xl relative overflow-hidden">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="space-y-3 max-w-2xl">
            <div className="inline-flex items-center gap-2 px-3 py-1 bg-primary/10 text-primary rounded-full text-[11px] font-black uppercase tracking-wider">
              <Sparkles className="w-3.5 h-3.5" />
              Backup Completo • Formato JSON
            </div>
            <h3 className="text-xl sm:text-2xl font-black text-foreground tracking-tight">
              CLONAGEM TOTAL (Sistema Inteiro)
            </h3>
            <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
              Gera uma cópia fiel de 100% da base de dados do CARCONTROL: Clientes, Frota de Veículos, Ordens de Serviço, Fotos, Funil de Vendas (CRM), Pátio Kanban, Estoque, Fornecedores, Plano de Contas, Configurações e Financeiro.
            </p>
            
            {/* Resumo do Volume Atual de Dados */}
            <div className="pt-2 flex flex-wrap gap-2 text-[11px]">
              <span className="px-2.5 py-1 bg-background/80 border border-border rounded-lg font-bold text-foreground">
                👥 {contadoresAtuais.clientes} Clientes
              </span>
              <span className="px-2.5 py-1 bg-background/80 border border-border rounded-lg font-bold text-foreground">
                🚗 {contadoresAtuais.veiculos} Veículos
              </span>
              <span className="px-2.5 py-1 bg-background/80 border border-border rounded-lg font-bold text-foreground">
                📋 {contadoresAtuais.os} Ordens de Serviço
              </span>
              <span className="px-2.5 py-1 bg-background/80 border border-border rounded-lg font-bold text-foreground">
                📦 {contadoresAtuais.produtos} Produtos/Peças
              </span>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row lg:flex-col gap-3 shrink-0">
            <button 
              onClick={handleExportFull} 
              className="flex items-center justify-center gap-2 px-6 py-4 bg-primary text-white rounded-2xl text-xs font-black hover:bg-primary/90 transition-all shadow-lg shadow-primary/20 hover:scale-[1.02] active:scale-[0.98]"
            >
              <Download className="w-4 h-4" /> 
              EXPORTAR CLONAGEM TOTAL
            </button>
            <button 
              onClick={() => fileInputRef.current?.click()} 
              className="flex items-center justify-center gap-2 px-6 py-4 bg-card border border-border hover:border-primary/50 text-foreground rounded-2xl text-xs font-black transition-all hover:bg-secondary active:scale-[0.98]"
            >
              <Upload className="w-4 h-4 text-primary" /> 
              RESTAURAR BACKUP (JSON)
            </button>
          </div>
        </div>
      </div>

      {pendingData && backupStats && (
        <div className="bg-primary/5 border-2 border-primary/20 rounded-[2.5rem] p-6 sm:p-8 animate-in zoom-in-95 duration-300 space-y-6">
           <div className="flex items-start justify-between">
              <div className="flex items-center gap-4">
                 <div className="p-4 bg-primary text-white rounded-2xl shadow-xl"><FileJson className="w-7 h-7" /></div>
                 <div>
                    <h3 className="text-xl font-black text-foreground">Backup Pronto para Aplicação</h3>
                    <p className="text-xs text-muted-foreground">Confira os itens detectados no arquivo antes de continuar.</p>
                 </div>
              </div>
              <button onClick={() => { setPendingData(null); setBackupStats(null); }} className="p-2 hover:bg-secondary rounded-full text-muted-foreground hover:text-foreground">
                <X className="w-5 h-5" />
              </button>
           </div>

           {/* Painel de Estatísticas / Resumo de Itens Encontrados */}
           <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-3">
              <div className="bg-card border border-border/80 rounded-2xl p-3 text-center shadow-sm">
                 <Users className="w-4 h-4 mx-auto mb-1 text-primary" />
                 <span className="block text-lg font-black text-foreground">{backupStats.clientes}</span>
                 <span className="text-[10px] font-bold text-muted-foreground uppercase">Clientes</span>
              </div>
              <div className="bg-card border border-border/80 rounded-2xl p-3 text-center shadow-sm">
                 <Car className="w-4 h-4 mx-auto mb-1 text-primary" />
                 <span className="block text-lg font-black text-foreground">{backupStats.carros}</span>
                 <span className="text-[10px] font-bold text-muted-foreground uppercase">Veículos</span>
              </div>
              <div className="bg-card border border-border/80 rounded-2xl p-3 text-center shadow-sm">
                 <FileText className="w-4 h-4 mx-auto mb-1 text-primary" />
                 <span className="block text-lg font-black text-foreground">{backupStats.ordensServico}</span>
                 <span className="text-[10px] font-bold text-muted-foreground uppercase">Ordens Serv.</span>
              </div>
              <div className="bg-card border border-border/80 rounded-2xl p-3 text-center shadow-sm">
                 <TrendingUp className="w-4 h-4 mx-auto mb-1 text-primary" />
                 <span className="block text-lg font-black text-foreground">{backupStats.leadsOportunidades}</span>
                 <span className="text-[10px] font-bold text-muted-foreground uppercase">Leads/CRM</span>
              </div>
              <div className="bg-card border border-border/80 rounded-2xl p-3 text-center shadow-sm">
                 <Package className="w-4 h-4 mx-auto mb-1 text-primary" />
                 <span className="block text-lg font-black text-foreground">{backupStats.produtos}</span>
                 <span className="text-[10px] font-bold text-muted-foreground uppercase">Produtos</span>
              </div>
              <div className="bg-card border border-border/80 rounded-2xl p-3 text-center shadow-sm">
                 <Database className="w-4 h-4 mx-auto mb-1 text-primary" />
                 <span className="block text-lg font-black text-foreground">{backupStats.despesasVendas}</span>
                 <span className="text-[10px] font-bold text-muted-foreground uppercase">Financeiro</span>
              </div>
           </div>

           {/* Alerta caso seja um backup parcial */}
           {backupStats.isPartial && (
              <div className="bg-amber-500/10 border border-amber-500/30 rounded-2xl p-4 flex items-start gap-3 text-amber-600 dark:text-amber-400">
                 <ShieldAlert className="w-5 h-5 shrink-0 mt-0.5" />
                 <div className="text-xs">
                    <p className="font-black uppercase tracking-wide">Atenção: Backup Parcial Detectado</p>
                    <p className="mt-0.5 text-muted-foreground">
                       Este arquivo contém apenas alguns módulos. Módulos ausentes: <strong className="text-foreground">{backupStats.missingModules.join(', ')}</strong>.
                       Recomendamos a opção <strong>"Mesclar com Atual"</strong> para preservar seus outros dados.
                    </p>
                 </div>
              </div>
           )}

           <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <button onClick={() => applyImport('merge')} className="flex flex-col items-center gap-3 p-6 bg-card border border-border rounded-[2rem] hover:border-primary transition-all group text-left shadow-sm">
                 <ChevronRight className="w-8 h-8 text-primary group-hover:translate-x-1 transition-transform" />
                 <div className="text-center">
                    <p className="font-black text-sm uppercase text-foreground">Mesclar com Atual (Recomendado)</p>
                    <p className="text-[10px] text-muted-foreground mt-1">Soma os novos dados aos existentes sem apagar nada e sem duplicar cadastros.</p>
                 </div>
              </button>
              <button onClick={() => applyImport('replace')} className="flex flex-col items-center gap-3 p-6 bg-card border border-border rounded-[2rem] hover:border-status-danger transition-all group shadow-sm">
                 <AlertTriangle className="w-8 h-8 text-status-danger group-hover:scale-110 transition-transform" />
                 <div className="text-center">
                    <p className="font-black text-sm uppercase text-status-danger">Substituir Tudo (CLONAR)</p>
                    <p className="text-[10px] text-muted-foreground mt-1">Substitui os dados deste navegador deixando-o idêntico ao backup carregado.</p>
                 </div>
              </button>
           </div>
        </div>
      )}

      <input type="file" ref={fileInputRef} onChange={handleFileSelect} className="hidden" accept=".json" />

      <div className="bg-status-danger/5 border border-status-danger/20 rounded-[2.5rem] p-8 flex flex-col sm:flex-row items-center justify-between gap-6">
         <div className="flex items-center gap-4">
            <div className="p-3 bg-status-danger/10 text-status-danger rounded-2xl"><RotateCcw className="w-6 h-6" /></div>
            <div>
               <h3 className="font-black text-foreground uppercase text-sm">Reset do Sistema</h3>
               <p className="text-[10px] text-muted-foreground">Retorna o sistema ao estado original (limpa o LocalStorage).</p>
            </div>
         </div>
         <button onClick={resetData} className="px-8 py-4 bg-status-danger text-white rounded-2xl font-black text-xs hover:opacity-90 transition-all shadow-lg shadow-status-danger/20">APAGAR TUDO</button>
      </div>
    </div>
  );
}