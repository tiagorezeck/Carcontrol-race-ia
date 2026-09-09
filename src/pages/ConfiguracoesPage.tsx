"use client";

import { useState, useEffect, type ComponentType } from 'react';
import { useSearchParams } from 'react-router-dom';
import { 
  Settings, Building2, Zap, ShieldCheck, Package, 
  Wallet, Database, Users, ArrowRightLeft, Key, Layers,
  Kanban, FileSpreadsheet, Target, BookOpen
} from 'lucide-react';
import { useApp } from '@/contexts/AppContext';
import { EmpresaTab } from '@/components/settings/EmpresaTab';
import { AcessoTab } from '@/components/settings/AcessoTab';
import { RegrasEstoqueTab } from '@/components/settings/RegrasEstoqueTab';
import { CRMWorkflowTab } from '@/components/settings/CRMWorkflowTab';
import { WorkflowAutomationTab } from '@/components/settings/WorkflowAutomationTab';
import { WorkflowOficinaTab } from '@/components/settings/WorkflowOficinaTab';
import { ContasBancarias } from '@/components/financeiro/ContasBancarias';
import { MetasFinanceirasTab } from '@/components/financeiro/MetasFinanceirasTab';
import { PlanoContasTab } from '@/components/financeiro/PlanoContasTab';
import { MetasHubTab } from '@/components/metas/MetasHubTab';
import { BackupSettings } from '@/components/settings/BackupSettings';
import { IntegracoesTab } from '@/components/settings/IntegracoesTab';
import { ModuleImportExportTab } from '@/components/settings/ModuleImportExportTab';
import { ChecklistTab } from '@/components/settings/ChecklistTab';
import type { OficinaConfig } from '@/types/mecanicaflow';
import { DEFAULT_AI_MODELS } from '@/types/mecanicaflow';
import { toast } from 'sonner';
import { 
  validateCNPJ, normalizeCNPJ, 
  validateCEP, normalizeCEP, 
  validatePhone, normalizePhone, 
  validateEmail, normalizeEmail 
} from '@/utils/dataStandardizationEngine';

// Hook exportado necessário para outros componentes do sistema
export function useOficinaConfig() {
  const { data, setData } = useApp();
  const defaultConfig: OficinaConfig = {
    nome: 'MAZINHO CAR SERVICE',
    cnpj: '07.045.964/0001-03',
    cep: '27.333-262',
    email: 'juliano.action@gmail.com',
    ddd: '24',
    celular: '9 9989-0127',
    telefone: '(24) 99989-0127',
    whatsapp: '24999890127',
    endereco: 'Rua João Alvarenga',
    numero: '612',
    complemento: 'Cajueiro',
    bairro: 'Ponte Alta',
    cidade: 'Barra Mansa',
    codigoIbge: '3300407',
    estado: 'Rio de Janeiro',
    regimeFiscal: 'Simples Nacional',
    regimeEspecial: '',
    naturezaLegal: 'Sociedade Simples Limitada',
    naturezaTributacao: 'Isenção Parcial',
    inscMunicipal: '',
    inscEstadual: '',
    dataAbertura: '2004-07-01',
    percentualGanhoPeca: 20,
    valorHomemHora: 120,
    custoHoraProdutiva: 75,
    tipoCalculoPadrao: 'margem',
    margemObjetivoServico: 35,
    descontoMaximoPermitido: 10,
    numeroMecanicos: 3,
    horasMensaisMecanico: 176,
    eficienciaProdutivaPercentual: 85,
    despesasMaoDeObra: 18000,
    despesasOperacionais: 12000,
    horarioFuncionamento: 'Seg-Sex: 08:00 - 18:00',
    observacoesProposta: 'Proposta válida por 15 dias.',
    pixChave: '07.045.964/0001-03',
    pixNome: 'MAZINHO CAR SERVICE',
    pixCidade: 'Barra Mansa',
    geminiApiKey: '',
    openRouterApiKey: '',
    metodoEstoque: 'custo_medio',
    diasTrabalhadosSemana: [1, 2, 3, 4, 5],
    datasExcluidas: [],
    aiModels: DEFAULT_AI_MODELS
  };

  const loadedModels = data.oficinaConfig?.aiModels && data.oficinaConfig.aiModels.length > 0
    ? data.oficinaConfig.aiModels
    : DEFAULT_AI_MODELS;

  const config: OficinaConfig = { 
    ...defaultConfig, 
    ...data.oficinaConfig,
    aiModels: loadedModels
  };
  const saveConfig = (newConfig: OficinaConfig) => setData(prev => ({ ...prev, oficinaConfig: newConfig }));
  return { config, saveConfig };
}

type ConfigTab = 'empresa' | 'metas' | 'kanban' | 'checklists' | 'estoque' | 'contas' | 'automation' | 'acesso' | 'integracoes' | 'dados';

const MENU_ITEMS: { key: ConfigTab; label: string; icon: ComponentType<{ className?: string }>; desc: string }[] = [
  { key: 'empresa', label: 'Empresa', icon: Building2, desc: 'Dados e logo' },
  { key: 'metas', label: 'Meta', icon: Target, desc: 'Oficina, Time & Finanças' },
  { key: 'kanban', label: 'Kanban', icon: Kanban, desc: 'Oficina e CRM' },
  { key: 'checklists', label: 'Checklist', icon: Layers, desc: 'Modelos de Inspeção' },
  { key: 'estoque', label: 'Estoque', icon: Package, desc: 'Regras Custos' },
  { key: 'contas', label: 'Finanças', icon: Wallet, desc: 'Bancos e Saldos' },
  { key: 'automation', label: 'Automações', icon: ArrowRightLeft, desc: 'Sincronia Fluxos' },
  { key: 'acesso', label: 'Permissões', icon: ShieldCheck, desc: 'Níveis Acesso' },
  { key: 'integracoes', label: 'Integração', icon: Key, desc: 'APIs, LLMs e Drive' },
  { key: 'dados', label: 'Dados', icon: Database, desc: 'Backup e Planilhas' },
];

const ConfiguracoesPage = () => {
  const [searchParams] = useSearchParams();
  const initialTab = (searchParams.get('tab') as ConfigTab) || 'empresa';
  const [activeTab, setActiveTab] = useState<ConfigTab>(initialTab);
  const [kanbanSubTab, setKanbanSubTab] = useState<'oficina' | 'crm'>('oficina');
  const [dadosSubTab, setDadosSubTab] = useState<'modulos' | 'backup'>('modulos');
  const [financasSubTab, setFinancasSubTab] = useState<'contas' | 'plano'>('contas');

  useEffect(() => {
    const tabParam = searchParams.get('tab');
    if (tabParam === 'drive') {
      setActiveTab('integracoes');
    } else if (tabParam === 'integracoes_dados') {
      setActiveTab('dados');
    } else if (tabParam === 'metas' || tabParam === 'metas_financeiras') {
      setActiveTab('metas');
    } else if (tabParam === 'plano_contas') {
      setActiveTab('contas');
      setFinancasSubTab('plano');
    } else if (tabParam && ['empresa', 'metas', 'kanban', 'automation', 'checklists', 'acesso', 'estoque', 'contas', 'integracoes', 'dados'].includes(tabParam)) {
      setActiveTab(tabParam as ConfigTab);
    }
  }, [searchParams]);

  const { config, saveConfig } = useOficinaConfig();
  const [form, setForm] = useState<OficinaConfig>(config);

  const handleSaveConfig = () => {
    if (activeTab === 'empresa') {
      if (form.cnpj?.trim()) {
        const cnpjCheck = validateCNPJ(form.cnpj, true);
        if (!cnpjCheck.valid) {
          toast.error(cnpjCheck.error || 'CNPJ da empresa inválido.');
          return;
        }
      }
      if (form.cep?.trim()) {
        const cepCheck = validateCEP(form.cep, true);
        if (!cepCheck.valid) {
          toast.error(cepCheck.error || 'CEP da empresa inválido.');
          return;
        }
      }
      if (form.celular?.trim()) {
        const phoneCheck = validatePhone(form.celular, true);
        if (!phoneCheck.valid) {
          toast.error(phoneCheck.error || 'Celular da empresa inválido.');
          return;
        }
      }
      if (form.email?.trim()) {
        const emailCheck = validateEmail(form.email, false);
        if (!emailCheck.valid) {
          toast.error(emailCheck.error || 'E-mail da empresa inválido.');
          return;
        }
      }
    }

    const normalizedForm: OficinaConfig = {
      ...form,
      cnpj: form.cnpj?.trim() ? normalizeCNPJ(form.cnpj) : form.cnpj,
      cep: form.cep?.trim() ? normalizeCEP(form.cep) : form.cep,
      celular: form.celular?.trim() ? normalizePhone(form.celular) : form.celular,
      telefone: form.telefone?.trim() ? normalizePhone(form.telefone) : form.telefone,
      email: form.email?.trim() ? normalizeEmail(form.email) : form.email,
    };
    saveConfig(normalizedForm);
    toast.success('Configurações salvas e dados padronizados com sucesso!');
  };

  return (
    <div className="max-w-7xl mx-auto pb-12 space-y-6">
      <div className="flex items-center gap-3">
        <div className="p-3 bg-primary/10 rounded-2xl glow-orange">
          <Settings className="w-7 h-7 text-primary" />
        </div>
        <div>
          <h1 className="text-2xl font-black text-foreground tracking-tight">Configurações</h1>
          <p className="text-sm text-muted-foreground">O motor do seu sistema em um só lugar</p>
        </div>
      </div>

      <div className="bg-card border border-border rounded-3xl p-1.5 sm:p-2 shadow-sm w-full">
        <nav className="grid grid-cols-2 sm:grid-cols-5 lg:grid-cols-10 gap-1.5 w-full">
          {MENU_ITEMS.map((item) => (
            <button
              key={item.key}
              onClick={() => setActiveTab(item.key)}
              className={`w-full flex flex-col items-center justify-center gap-1.5 py-3 px-1.5 rounded-2xl transition-all group cursor-pointer text-center ${
                activeTab === item.key 
                  ? 'bg-primary text-white shadow-md shadow-primary/20 scale-[1.02]' 
                  : 'text-muted-foreground hover:bg-secondary hover:text-foreground'
              }`}
            >
              <item.icon className={`w-5 h-5 transition-transform group-hover:scale-110 ${activeTab === item.key ? 'text-white' : 'text-primary'}`} />
              <span className="text-[10px] font-black uppercase tracking-wider text-center truncate max-w-full">
                {item.label}
              </span>
            </button>
          ))}
        </nav>
      </div>

      <div className="animate-in fade-in slide-in-from-bottom-4 duration-500">
        {activeTab === 'empresa' && <EmpresaTab form={form} setForm={setForm} onSave={handleSaveConfig} />}
        {activeTab === 'metas' && <MetasHubTab />}

        {/* TAB KANBAN UNIFICADO */}
        {activeTab === 'kanban' && (
          <div className="space-y-6">
            <div className="flex items-center gap-2 p-1.5 bg-card border border-border rounded-2xl w-fit shadow-2xs">
              <button
                type="button"
                onClick={() => setKanbanSubTab('oficina')}
                className={`px-4 py-2.5 rounded-xl text-xs font-black uppercase tracking-wider transition-all flex items-center gap-2 cursor-pointer ${
                  kanbanSubTab === 'oficina'
                    ? 'bg-primary text-white shadow-md'
                    : 'text-muted-foreground hover:bg-secondary hover:text-foreground'
                }`}
              >
                <Zap className="w-4 h-4" />
                <span>Fluxo da Oficina</span>
              </button>

              <button
                type="button"
                onClick={() => setKanbanSubTab('crm')}
                className={`px-4 py-2.5 rounded-xl text-xs font-black uppercase tracking-wider transition-all flex items-center gap-2 cursor-pointer ${
                  kanbanSubTab === 'crm'
                    ? 'bg-primary text-white shadow-md'
                    : 'text-muted-foreground hover:bg-secondary hover:text-foreground'
                }`}
              >
                <Users className="w-4 h-4" />
                <span>Funil Comercial</span>
              </button>
            </div>

            {kanbanSubTab === 'oficina' ? <WorkflowOficinaTab /> : <CRMWorkflowTab />}
          </div>
        )}

        {activeTab === 'automation' && <WorkflowAutomationTab />}
        {activeTab === 'acesso' && <AcessoTab />}
        {activeTab === 'checklists' && <ChecklistTab />}
        {activeTab === 'estoque' && <RegrasEstoqueTab />}
        
        {/* TAB FINANÇAS: CONTAS E PLANO DE CONTAS COM ATALHO PARA METAS */}
        {activeTab === 'contas' && (
          <div className="space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div className="flex flex-wrap items-center gap-2 p-1.5 bg-card border border-border rounded-2xl w-fit shadow-2xs">
                <button
                  type="button"
                  onClick={() => setFinancasSubTab('contas')}
                  className={`px-4 py-2.5 rounded-xl text-xs font-black uppercase tracking-wider transition-all flex items-center gap-2 cursor-pointer ${
                    financasSubTab === 'contas'
                      ? 'bg-primary text-white shadow-md'
                      : 'text-muted-foreground hover:bg-secondary hover:text-foreground'
                  }`}
                >
                  <Wallet className="w-4 h-4" />
                  <span>Bancos & Cartões</span>
                </button>

                <button
                  type="button"
                  onClick={() => setFinancasSubTab('plano')}
                  className={`px-4 py-2.5 rounded-xl text-xs font-black uppercase tracking-wider transition-all flex items-center gap-2 cursor-pointer ${
                    financasSubTab === 'plano'
                      ? 'bg-primary text-white shadow-md'
                      : 'text-muted-foreground hover:bg-secondary hover:text-foreground'
                  }`}
                >
                  <BookOpen className="w-4 h-4" />
                  <span>Plano de Contas</span>
                </button>
              </div>

              <button
                type="button"
                onClick={() => setActiveTab('metas')}
                className="px-4 py-2.5 bg-primary/10 hover:bg-primary text-primary hover:text-white border border-primary/20 rounded-2xl text-xs font-black uppercase tracking-wider flex items-center gap-2 transition-all cursor-pointer shadow-xs"
              >
                <Target className="w-4 h-4" />
                <span>🎯 Acessar Central de Metas</span>
              </button>
            </div>

            {financasSubTab === 'contas' && <ContasBancarias />}
            {financasSubTab === 'plano' && <PlanoContasTab />}
          </div>
        )}

        {/* TAB INTEGRAÇÃO */}
        {activeTab === 'integracoes' && <IntegracoesTab />}

        {/* TAB DADOS */}
        {activeTab === 'dados' && (
          <div className="space-y-6">
            <div className="flex flex-wrap items-center gap-2 p-1.5 bg-card border border-border rounded-2xl w-fit shadow-2xs">
              <button
                type="button"
                onClick={() => setDadosSubTab('modulos')}
                className={`px-4 py-2.5 rounded-xl text-xs font-black uppercase tracking-wider transition-all flex items-center gap-2 cursor-pointer ${
                  dadosSubTab === 'modulos'
                    ? 'bg-primary text-white shadow-md'
                    : 'text-muted-foreground hover:bg-secondary hover:text-foreground'
                }`}
              >
                <FileSpreadsheet className="w-4 h-4" />
                <span>Importar/Exportar Módulos (CSV/XLSX)</span>
              </button>

              <button
                type="button"
                onClick={() => setDadosSubTab('backup')}
                className={`px-4 py-2.5 rounded-xl text-xs font-black uppercase tracking-wider transition-all flex items-center gap-2 cursor-pointer ${
                  dadosSubTab === 'backup'
                    ? 'bg-primary text-white shadow-md'
                    : 'text-muted-foreground hover:bg-secondary hover:text-foreground'
                }`}
              >
                <Database className="w-4 h-4" />
                <span>Segurança & Backup JSON</span>
              </button>
            </div>

            {dadosSubTab === 'modulos' && <ModuleImportExportTab />}
            {dadosSubTab === 'backup' && <BackupSettings />}
          </div>
        )}
      </div>
    </div>
  );
};

export default ConfiguracoesPage;
