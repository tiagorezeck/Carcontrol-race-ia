"use client";

import React, { useRef, useState, type ComponentType } from 'react';
import { useApp } from '@/contexts/AppContext';
import { 
  MODULE_DEFINITIONS, exportModuleFile, exportAllModulesAsZip, 
  getEnrichedRowsForModule, normalizeImportedRows,
  type ModuleType, type ModuleDefinition 
} from '@/lib/moduleImportExportEngine';
import { 
  FileSpreadsheet, Download, Upload, Wrench, Package, 
  CheckSquare, Users, Car, Building, Wallet, TrendingUp, 
  FileText, CheckCircle2, AlertTriangle, X, RefreshCw, Sparkles,
  ArrowDownCircle, Calendar, DollarSign, Clock, Archive, Loader2
} from 'lucide-react';
import { toast } from 'sonner';
import * as XLSX from 'xlsx';

const ICON_MAP: Record<string, ComponentType<{ className?: string }>> = {
  Calendar,
  Clock,
  TrendingUp,
  Car,
  Wrench,
  Package,
  CheckSquare,
  Users,
  Building,
  FileSpreadsheet,
  Wallet,
  FileText,
  ArrowDownCircle,
  DollarSign
};

export function ModuleImportExportTab() {
  const { data, setData } = useApp();
  const [selectedModule, setSelectedModule] = useState<ModuleType>('agenda');
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [previewModule, setPreviewModule] = useState<ModuleDefinition | null>(null);
  const [previewRows, setPreviewRows] = useState<Record<string, unknown>[]>([]);
  const [fileName, setFileName] = useState<string>('');

  // Estado de exportação do pacote ZIP completo
  const [isZipping, setIsZipping] = useState<boolean>(false);
  const [zipProgress, setZipProgress] = useState<{ current: number; total: number; name: string } | null>(null);

  // Filtros de período (Ano e Mês) para Fluxo de Caixa / Relatórios
  const [filterYear, setFilterYear] = useState<string>('todos');
  const [filterMonth, setFilterMonth] = useState<string>('todos');

  const currentDef = MODULE_DEFINITIONS[selectedModule];
  const IconComponent = ICON_MAP[currentDef?.iconName] || FileSpreadsheet;

  // Obter contagem de registros atuais enriquecidos do módulo
  const getModuleCount = (modDef: ModuleDefinition) => {
    return getEnrichedRowsForModule(modDef, data, filterYear, filterMonth).length;
  };

  // Tratar Download do Sistema Completo em ZIP com todas as planilhas individuais em .xlsx
  const handleDownloadAllZip = async () => {
    try {
      setIsZipping(true);
      setZipProgress({ current: 1, total: Object.keys(MODULE_DEFINITIONS).length, name: 'Iniciando compilação...' });
      
      await exportAllModulesAsZip(
        data, 
        filterYear, 
        filterMonth, 
        (current, total, name) => {
          setZipProgress({ current, total, name });
        }
      );

      toast.success("Pasta ZIP gerada com sucesso contendo todos os módulos em formato .xlsx!");
    } catch (err) {
      console.error(err);
      toast.error("Erro ao gerar o pacote ZIP com todos os módulos.");
    } finally {
      setIsZipping(false);
      setZipProgress(null);
    }
  };

  // Tratar Seleção de Arquivo (CSV ou XLSX)
  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setFileName(file.name);
    const reader = new FileReader();

    reader.onload = (evt) => {
      try {
        const buffer = evt.target?.result as ArrayBuffer;
        const workbook = XLSX.read(buffer, { type: 'array' });
        const sheetName = workbook.SheetNames[0];
        const sheet = workbook.Sheets[sheetName];
        const jsonRows = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet);

        if (!jsonRows || jsonRows.length === 0) {
          toast.error("A planilha selecionada está vazia ou inacessível.");
          return;
        }

        setPreviewModule(currentDef);
        setPreviewRows(jsonRows);
        toast.success(`${jsonRows.length} linhas lidas com sucesso do arquivo "${file.name}"!`);
      } catch {
        toast.error("Erro ao ler o arquivo. Certifique-se de ser um formato CSV ou XLSX válido.");
        setPreviewRows([]);
        setPreviewModule(null);
      }
    };

    reader.readAsArrayBuffer(file);
    e.target.value = '';
  };

  // Executar Importação dos Dados
  const handleApplyImport = (mode: 'replace' | 'merge') => {
    if (!previewModule || previewRows.length === 0) return;

    try {
      const normalizedItems = normalizeImportedRows(previewModule.id, previewRows);

      setData(prev => {
        // Tratamento para Painel do Pátio (Atualiza ou cria OSs com slots de pátio)
        if (previewModule.id === 'painelPatio') {
          const currentOS = [...(prev.ordensServico || [])];
          normalizedItems.forEach((item) => {
            const raw = item as Record<string, unknown>;
            const num = Number(raw.numero);
            const foundIdx = currentOS.findIndex(o => o.numero === num);
            if (foundIdx >= 0) {
              currentOS[foundIdx] = {
                ...currentOS[foundIdx],
                boxSlot: String(raw.boxSlot || currentOS[foundIdx].boxSlot || 'Pátio'),
                statusId: String(raw.statusId || currentOS[foundIdx].statusId),
                prioridade: (raw.prioridade || currentOS[foundIdx].prioridade) as typeof currentOS[0]['prioridade'],
                mecanicoId: String(raw.mecanicoId || currentOS[foundIdx].mecanicoId || ''),
                previsaoEntrega: String(raw.previsaoEntrega || currentOS[foundIdx].previsaoEntrega || ''),
                observacoes: String(raw.observacoes || currentOS[foundIdx].observacoes || '')
              };
            }
          });
          return { ...prev, ordensServico: currentOS };
        }

        // Tratamento para Agenda de Tarefas
        if (previewModule.id === 'agendaTarefas') {
          const currentOS = [...(prev.ordensServico || [])];
          normalizedItems.forEach((t) => {
            const taskItem = t as Record<string, unknown>;
            const osNum = Number(taskItem.osNumero);
            const os = currentOS.find(o => o.numero === osNum);
            if (os && Array.isArray(os.itens) && os.itens.length > 0) {
              const firstItem = os.itens[0];
              const existingTasks = firstItem.tasks || [];
              firstItem.tasks = [
                ...existingTasks,
                {
                  id: String(taskItem.id || `task_${Date.now()}`),
                  label: String(taskItem.tarefaNome || 'Tarefa'),
                  completed: String(taskItem.status).toLowerCase() === 'concluída' || String(taskItem.status).toLowerCase() === 'concluida',
                  completedAt: String(taskItem.dataConclusao || '') || undefined
                }
              ];
            }
          });
          return { ...prev, ordensServico: currentOS };
        }

        // Padrão genérico de importação por chave de dados
        const key = previewModule.dataKey;
        const currentList = Array.isArray(prev[key]) ? (prev[key] as Record<string, unknown>[]) : [];

        let finalList: unknown[] = [];

        if (mode === 'replace') {
          finalList = normalizedItems;
        } else {
          // Mesclar mantendo os existentes e prevenindo duplicados por ID / Código
          const existingIds = new Set(currentList.map(item => item?.id || item?.codigo).filter(Boolean));
          const newUniqueItems = normalizedItems.filter((item) => {
            const typedItem = item as Record<string, unknown>;
            const checkId = typedItem?.id || typedItem?.codigo;
            return checkId ? !existingIds.has(checkId) : true;
          });
          finalList = [...currentList, ...newUniqueItems];
        }

        return {
          ...prev,
          [key]: finalList
        };
      });

      toast.success(
        mode === 'replace'
          ? `Módulo "${previewModule.title}" atualizado com ${normalizedItems.length} registros!`
          : `Dados mesclados no módulo "${previewModule.title}".`
      );

      // Limpar preview
      setPreviewModule(null);
      setPreviewRows([]);
      setFileName('');
    } catch {
      toast.error("Erro ao processar e salvar os registros importados.");
    }
  };

  return (
    <div className="space-y-6">
      {/* BANNER PRINCIPAL COM CHAMADO/SISTEMA PARA BAIXAR PACOTE ZIP */}
      <div className="bg-gradient-to-r from-card via-card to-primary/5 border border-border rounded-3xl p-6 shadow-sm flex flex-col lg:flex-row items-start lg:items-center justify-between gap-6">
        <div className="flex items-start sm:items-center gap-4">
          <div className="p-3.5 bg-primary/10 text-primary rounded-2xl glow-orange shrink-0">
            <FileSpreadsheet className="w-7 h-7" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-lg sm:text-xl font-black text-foreground uppercase tracking-tight">
                Exportação e Importação por Módulo (CSV / XLSX)
              </h2>
              <span className="text-[10px] font-black uppercase tracking-wider text-primary bg-primary/10 border border-primary/20 px-2.5 py-0.5 rounded-full">
                15 Módulos
              </span>
            </div>
            <p className="text-xs text-muted-foreground mt-1 max-w-2xl">
              Exporte e importe individualmente cada base de dados (Agenda, Tarefas, CRM, Pátio, Serviços, Peças, Clientes) ou baixe o pacote completo com todas as planilhas padronizadas em um único arquivo ZIP.
            </p>
          </div>
        </div>

        {/* CHAMADO DO SISTEMA: BOTÃO PARA BAIXAR TODOS OS ARQUIVOS COMPACTADOS EM ZIP */}
        <div className="w-full lg:w-auto shrink-0">
          <button
            type="button"
            onClick={handleDownloadAllZip}
            disabled={isZipping}
            className="w-full sm:w-auto px-6 py-3.5 bg-primary hover:bg-primary/90 text-white rounded-2xl font-black text-xs uppercase tracking-wider transition-all shadow-lg shadow-primary/25 hover:shadow-primary/40 flex items-center justify-center gap-3 cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed group"
            title="Gera e baixa um arquivo ZIP contendo cada módulo salvo como Carcontrol_[Nome_do_Modulo]_[DD-MM-YYYY].xlsx"
          >
            {isZipping ? (
              <>
                <Loader2 className="w-5 h-5 animate-spin" />
                <span>
                  {zipProgress ? `Gerando ${zipProgress.current}/${zipProgress.total}: ${zipProgress.name}...` : 'Criando Pacote ZIP...'}
                </span>
              </>
            ) : (
              <>
                <Archive className="w-5 h-5 transition-transform group-hover:scale-110" />
                <div className="text-left">
                  <span className="block leading-tight">Baixar Sistema Completo (.ZIP)</span>
                  <span className="block text-[10px] font-bold text-white/80 lowercase">todos os 15 arquivos individuais em .xlsx</span>
                </div>
                <Download className="w-4 h-4 ml-1 opacity-80" />
              </>
            )}
          </button>
        </div>
      </div>

      {/* GRADE DE SELEÇÃO DOS MÓDULOS */}
      <div className="space-y-2">
        <div className="flex items-center justify-between px-1">
          <span className="text-xs font-black uppercase tracking-wider text-muted-foreground">
            Selecione o Módulo para Exportar / Importar Planilhas:
          </span>
          <span className="text-[11px] text-muted-foreground font-medium">
            Padrão de Download: <strong className="text-foreground">Carcontrol_[Módulo]_[DD-MM-YYYY].xlsx</strong>
          </span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-2.5">
          {(Object.keys(MODULE_DEFINITIONS) as ModuleType[]).map((mKey) => {
            const mod = MODULE_DEFINITIONS[mKey];
            const Icon = ICON_MAP[mod.iconName] || FileSpreadsheet;
            const count = getModuleCount(mod);
            const isSelected = selectedModule === mKey;

            return (
              <button
                key={mKey}
                onClick={() => setSelectedModule(mKey)}
                className={`p-3.5 rounded-2xl border transition-all text-left flex flex-col justify-between h-28 cursor-pointer relative group ${
                  isSelected
                    ? 'bg-primary text-white border-primary shadow-lg shadow-primary/20 scale-[1.02]'
                    : 'bg-card border-border hover:border-primary/40 hover:bg-secondary/50 text-foreground'
                }`}
              >
                <div className="flex items-center justify-between w-full">
                  <div className={`p-2 rounded-xl transition-transform group-hover:scale-105 ${isSelected ? 'bg-white/20 text-white' : 'bg-primary/10 text-primary'}`}>
                    <Icon className="w-4 h-4" />
                  </div>
                  <span className={`text-[10px] font-black px-2 py-0.5 rounded-full ${isSelected ? 'bg-white/20 text-white' : 'bg-secondary text-primary border border-primary/20'}`}>
                    {count}
                  </span>
                </div>

                <div>
                  <span className="block font-black text-xs uppercase tracking-tight line-clamp-1">
                    {mod.title}
                  </span>
                  <span className={`block text-[10px] truncate ${isSelected ? 'text-white/80' : 'text-muted-foreground'}`}>
                    {mod.fileLabel}
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* PAINEL DE AÇÕES DO MÓDULO SELECIONADO */}
      <div className="bg-card border border-border rounded-3xl p-6 shadow-sm space-y-6">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-4 border-b border-border">
          <div className="flex items-center gap-3">
            <div className="p-3 bg-primary/10 text-primary rounded-2xl">
              <IconComponent className="w-6 h-6" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-base font-black text-foreground uppercase tracking-tight">
                  {currentDef.title}
                </h3>
                <span className="px-2.5 py-0.5 rounded-full text-[10px] font-black bg-primary/10 text-primary border border-primary/20">
                  {getModuleCount(currentDef)} cadastros atuais
                </span>
              </div>
              <p className="text-xs text-muted-foreground mt-0.5">
                {currentDef.description}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* BOTÃO MODELO VAZIO (TEMPLATE) */}
            <div className="flex items-center bg-secondary/80 rounded-xl p-1 border border-border">
              <span className="text-[10px] font-black uppercase text-muted-foreground px-2">Modelo:</span>
              <button
                type="button"
                onClick={() => exportModuleFile([], currentDef, 'xlsx', true)}
                className="px-2.5 py-1 bg-card hover:bg-primary hover:text-white text-foreground rounded-lg text-xs font-bold transition-all shadow-xs flex items-center gap-1 cursor-pointer"
                title="Baixar planilha modelo preenchida com cabeçalhos e exemplos (.xlsx)"
              >
                <Download className="w-3.5 h-3.5" /> .XLSX
              </button>
              <button
                type="button"
                onClick={() => exportModuleFile([], currentDef, 'csv', true)}
                className="px-2.5 py-1 hover:bg-primary hover:text-white text-foreground rounded-lg text-xs font-bold transition-all flex items-center gap-1 cursor-pointer"
                title="Baixar planilha modelo (.csv)"
              >
                <Download className="w-3.5 h-3.5" /> .CSV
              </button>
            </div>

            {/* BOTÃO EXPORTAR DADOS ATUAIS */}
            <div className="flex items-center bg-primary/10 rounded-xl p-1 border border-primary/20">
              <span className="text-[10px] font-black uppercase text-primary px-2">Exportar Atual:</span>
              <button
                type="button"
                onClick={() => exportModuleFile(getEnrichedRowsForModule(currentDef, data, filterYear, filterMonth), currentDef, 'xlsx', false)}
                className="px-2.5 py-1 bg-primary text-white hover:bg-primary/90 rounded-lg text-xs font-bold transition-all shadow-xs flex items-center gap-1 cursor-pointer"
                title="Exportar todos os dados atuais deste módulo em .xlsx formatado"
              >
                <Download className="w-3.5 h-3.5" /> .XLSX
              </button>
              <button
                type="button"
                onClick={() => exportModuleFile(getEnrichedRowsForModule(currentDef, data, filterYear, filterMonth), currentDef, 'csv', false)}
                className="px-2.5 py-1 hover:bg-primary/20 text-primary rounded-lg text-xs font-bold transition-all flex items-center gap-1 cursor-pointer"
                title="Exportar todos os dados atuais deste módulo em .csv"
              >
                <Download className="w-3.5 h-3.5" /> .CSV
              </button>
            </div>
          </div>
        </div>

        {/* FILTRO DE PERÍODO (EXCLUSIVO PARA FLUXO DE CAIXA) */}
        {selectedModule === 'movimentacoesCaixa' && (
          <div className="bg-primary/5 border border-primary/20 rounded-2xl p-4 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
            <div className="flex items-center gap-2">
              <div className="p-2 bg-primary/10 text-primary rounded-xl">
                <Calendar className="w-4 h-4" />
              </div>
              <div>
                <span className="text-xs font-black uppercase text-foreground block">
                  Filtrar Período de Extração (Ano & Meses)
                </span>
                <span className="text-[11px] text-muted-foreground">
                  Selecione o ano e mês desejado para extrair ou importar o extrato do fluxo de caixa.
                </span>
              </div>
            </div>

            <div className="flex items-center gap-3 w-full sm:w-auto">
              {/* Seleção de Ano */}
              <div className="flex items-center gap-1.5 bg-card border border-border rounded-xl px-2.5 py-1.5">
                <span className="text-[10px] font-black uppercase text-muted-foreground">Ano:</span>
                <select
                  value={filterYear}
                  onChange={(e) => setFilterYear(e.target.value)}
                  className="bg-transparent font-bold text-xs text-foreground focus:outline-none cursor-pointer"
                >
                  <option value="todos">Todos os Anos</option>
                  <option value="2026">2026</option>
                  <option value="2025">2025</option>
                  <option value="2024">2024</option>
                  <option value="2023">2023</option>
                </select>
              </div>

              {/* Seleção de Mês */}
              <div className="flex items-center gap-1.5 bg-card border border-border rounded-xl px-2.5 py-1.5">
                <span className="text-[10px] font-black uppercase text-muted-foreground">Mês:</span>
                <select
                  value={filterMonth}
                  onChange={(e) => setFilterMonth(e.target.value)}
                  className="bg-transparent font-bold text-xs text-foreground focus:outline-none cursor-pointer"
                >
                  <option value="todos">Todos os Meses</option>
                  <option value="01">01 - Janeiro</option>
                  <option value="02">02 - Fevereiro</option>
                  <option value="03">03 - Março</option>
                  <option value="04">04 - Abril</option>
                  <option value="05">05 - Maio</option>
                  <option value="06">06 - Junho</option>
                  <option value="07">07 - Julho</option>
                  <option value="08">08 - Agosto</option>
                  <option value="09">09 - Setembro</option>
                  <option value="10">10 - Outubro</option>
                  <option value="11">11 - Novembro</option>
                  <option value="12">12 - Dezembro</option>
                </select>
              </div>
            </div>
          </div>
        )}

        {/* ÁREA DE IMPORTAÇÃO DE ARQUIVO */}
        <div className="p-8 border-2 border-dashed border-primary/30 hover:border-primary/60 rounded-3xl bg-secondary/10 hover:bg-secondary/30 transition-all text-center space-y-4">
          <div className="w-12 h-12 bg-primary/10 text-primary rounded-2xl flex items-center justify-center mx-auto shadow-sm">
            <Upload className="w-6 h-6 animate-bounce" />
          </div>
          <div>
            <h4 className="font-black text-sm uppercase text-foreground">Importar Planilha em {currentDef.title}</h4>
            <p className="text-xs text-muted-foreground mt-1 max-w-lg mx-auto">
              Selecione seu arquivo <strong>.XLSX</strong> ou <strong>.CSV</strong> preenchido. Você poderá visualizar todos os registros antes de confirmar.
            </p>
          </div>

          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="px-6 py-3 bg-primary text-white hover:bg-primary/90 rounded-2xl text-xs font-black uppercase tracking-wider transition-all shadow-md inline-flex items-center gap-2 cursor-pointer"
          >
            <Upload className="w-4 h-4" /> Escolher Arquivo (.xlsx / .csv)
          </button>
          <input
            type="file"
            ref={fileInputRef}
            onChange={handleFileSelect}
            accept=".xlsx, .xls, .csv"
            className="hidden"
          />
        </div>

        {/* ESTRUTURA E CAMPOS ACEITOS PELO MÓDULO */}
        <div className="bg-secondary/30 rounded-2xl p-4 border border-border space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-black uppercase tracking-wider text-muted-foreground">
              Colunas aceitas nesta planilha:
            </span>
            <span className="text-[10px] text-muted-foreground font-mono">
              {currentDef.headers.length} colunas
            </span>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {currentDef.headers.map(h => (
              <span key={h} className="text-xs font-mono font-bold bg-card border border-border px-2.5 py-1 rounded-lg text-foreground">
                {h}
              </span>
            ))}
          </div>
        </div>
      </div>

      {/* MODAL / PAINEL DE PRÉ-VISUALIZAÇÃO DA IMPORTAÇÃO */}
      {previewModule && previewRows.length > 0 && (
        <div className="fixed inset-0 z-[120] bg-background/80 backdrop-blur-md p-4 sm:p-6 flex justify-center items-center animate-in fade-in duration-200">
          <div className="bg-card border-2 border-primary/30 rounded-3xl shadow-2xl w-full max-w-5xl max-h-[90vh] overflow-hidden flex flex-col">
            {/* CABEÇALHO DO PREVIEW */}
            <div className="p-5 bg-card border-b border-border flex items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <div className="p-2.5 bg-primary/10 text-primary rounded-2xl">
                  <CheckCircle2 className="w-6 h-6" />
                </div>
                <div>
                  <h3 className="font-black text-foreground uppercase tracking-tight text-base">
                    Pré-Visualização do Arquivo: {fileName}
                  </h3>
                  <p className="text-xs text-muted-foreground">
                    Módulo Alvo: <strong className="text-primary">{previewModule.title}</strong> — <strong>{previewRows.length} registros</strong> detectados.
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => { setPreviewModule(null); setPreviewRows([]); }}
                className="p-2 hover:bg-secondary rounded-xl text-muted-foreground hover:text-foreground cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* TABELA DE PRÉ-VISUALIZAÇÃO */}
            <div className="p-4 flex-1 overflow-auto border-b border-border bg-secondary/10">
              <div className="border border-border rounded-2xl overflow-hidden bg-card">
                <table className="w-full text-xs text-left border-collapse">
                  <thead>
                    <tr className="bg-secondary/60 border-b border-border text-muted-foreground font-black uppercase text-[10px] tracking-wider">
                      <th className="p-3">#</th>
                      {previewModule.headers.map(h => (
                        <th key={h} className="p-3 whitespace-nowrap">{h}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border font-medium">
                    {previewRows.slice(0, 30).map((row, idx) => (
                      <tr key={idx} className="hover:bg-secondary/30 transition-colors">
                        <td className="p-3 font-mono text-[10px] text-muted-foreground">{idx + 1}</td>
                        {previewModule.headers.map(h => {
                          const val = row[h] !== undefined ? String(row[h]) : '';
                          return (
                            <td key={h} className="p-3 max-w-xs truncate text-foreground">
                              {val || <span className="text-muted-foreground italic text-[10px]">-</span>}
                            </td>
                          );
                        })}
                      </tr>
                    ))}
                  </tbody>
                </table>
                {previewRows.length > 30 && (
                  <div className="p-3 text-center text-xs text-muted-foreground bg-secondary/20 font-bold">
                    ... e mais {previewRows.length - 30} registros listados no arquivo.
                  </div>
                )}
              </div>
            </div>

            {/* AÇÕES DE CONFIRMAÇÃO */}
            <div className="p-5 bg-card flex flex-col sm:flex-row items-center justify-between gap-4">
              <div className="text-xs text-muted-foreground flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 text-amber-500 shrink-0" />
                <span>Escolha se deseja substituir totalmente ou somar aos cadastros atuais.</span>
              </div>

              <div className="flex items-center gap-3 w-full sm:w-auto">
                <button
                  type="button"
                  onClick={() => handleApplyImport('merge')}
                  className="flex-1 sm:flex-none px-5 py-3 bg-secondary hover:bg-secondary/80 text-foreground border border-border rounded-xl text-xs font-black uppercase tracking-wider transition-all flex items-center justify-center gap-2 cursor-pointer"
                >
                  <RefreshCw className="w-4 h-4" />
                  Mesclar com Existentes
                </button>

                <button
                  type="button"
                  onClick={() => handleApplyImport('replace')}
                  className="flex-1 sm:flex-none px-6 py-3 bg-primary text-white hover:bg-primary/90 rounded-xl text-xs font-black uppercase tracking-wider transition-all shadow-md flex items-center justify-center gap-2 cursor-pointer"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  Substituir Todos do Módulo
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
