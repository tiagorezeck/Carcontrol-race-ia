"use client";

import React, { useState, useEffect } from 'react';
import { 
  Cloud, Folder, Check, X, Copy, Download, Upload, 
  History, Share2, RefreshCw, Code2, ShieldCheck, Zap, ExternalLink,
  AlertTriangle, CheckCircle2, HelpCircle, Info, FileSpreadsheet,
  Key, Lock, Eye, EyeOff, Shield
} from 'lucide-react';
import { 
  getDriveConfig, 
  saveDriveConfig, 
  cleanWebAppUrl, 
  validateWebAppUrl,
  fetchFromGoogleDrive, 
  pushToGoogleDrive, 
  connectAndSyncDrive,
  testGoogleDriveConnection,
  createShareableAppUrl,
  updateScriptApiSecret,
  GOOGLE_APPS_SCRIPT_CODE
} from '@/services/googleDriveService';
import { useApp } from '@/contexts/AppContext';
import { toast } from 'sonner';

interface GoogleDriveModalProps {
  isOpen: boolean;
  onClose: () => void;
  onOpenCheckpoints: () => void;
}

export function GoogleDriveModal({ isOpen, onClose, onOpenCheckpoints }: GoogleDriveModalProps) {
  const { data, setData } = useApp();
  const [webappUrl, setWebappUrl] = useState('');
  const [apiSecret, setApiSecret] = useState('');
  const [showSecret, setShowSecret] = useState(false);
  const [autoSync, setAutoSync] = useState(true);
  const [lastSync, setLastSync] = useState<number | undefined>(undefined);
  const [loading, setLoading] = useState(false);
  const [testing, setTesting] = useState(false);
  const [updatingSecret, setUpdatingSecret] = useState(false);
  const [diagnosticResult, setDiagnosticResult] = useState<{
    tested: boolean;
    success?: boolean;
    message?: string;
  }>({ tested: false });

  useEffect(() => {
    if (isOpen) {
      const config = getDriveConfig();
      setWebappUrl(config.webappUrl || '');
      setApiSecret(config.apiSecret || '');
      setAutoSync(config.autoSync !== false);
      setLastSync(config.lastSyncTimestamp);
      setDiagnosticResult({ tested: false });
    }
  }, [isOpen]);

  const handleConnectAndSync = async () => {
    const validation = validateWebAppUrl(webappUrl);
    if (!validation.isValid) {
      toast.error(validation.error || "Informe a URL do WebApp do Google Apps Script.");
      return;
    }

    // Salva URL e Token no config
    saveDriveConfig({ 
      webappUrl: validation.cleanedUrl, 
      apiSecret: apiSecret.trim() 
    });

    setLoading(true);
    setDiagnosticResult({ tested: false });
    try {
      const res = await connectAndSyncDrive(validation.cleanedUrl, data);
      if (res.remoteData) {
        setData(res.remoteData);
      }
      setLastSync(Date.now());
      setDiagnosticResult({
        tested: true,
        success: true,
        message: res.message
      });
      toast.success(res.message);
    } catch (err: unknown) {
      const errMsg = err instanceof Error ? err.message : "Erro ao conectar com o Google Drive.";
      setDiagnosticResult({
        tested: true,
        success: false,
        message: errMsg
      });
      toast.error(errMsg);
    } finally {
      setLoading(false);
    }
  };

  const handleTestConnection = async () => {
    const validation = validateWebAppUrl(webappUrl);
    if (!validation.isValid) {
      toast.error(validation.error || "Informe a URL do WebApp primeiro.");
      return;
    }

    saveDriveConfig({ apiSecret: apiSecret.trim() });

    setTesting(true);
    try {
      const testRes = await testGoogleDriveConnection(validation.cleanedUrl, apiSecret.trim());
      setDiagnosticResult({
        tested: true,
        success: testRes.success,
        message: testRes.message
      });
      if (testRes.success) {
        toast.success(testRes.message);
      } else {
        toast.error(testRes.message);
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Erro no teste de conexão.";
      setDiagnosticResult({
        tested: true,
        success: false,
        message: msg
      });
      toast.error(msg);
    } finally {
      setTesting(false);
    }
  };

  const handleSyncSecretToScript = async () => {
    const validation = validateWebAppUrl(webappUrl);
    if (!validation.isValid) {
      toast.error("Informe e conecte a URL do WebApp primeiro.");
      return;
    }

    setUpdatingSecret(true);
    try {
      const res = await updateScriptApiSecret(validation.cleanedUrl, apiSecret.trim());
      toast.success(res.message);
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : "Falha ao sincronizar chave secreta.");
    } finally {
      setUpdatingSecret(false);
    }
  };

  const handleManualPull = async () => {
    const validation = validateWebAppUrl(webappUrl);
    if (!validation.isValid) {
      toast.error("Por favor, conecte a URL do WebApp primeiro.");
      return;
    }

    saveDriveConfig({ apiSecret: apiSecret.trim() });
    setLoading(true);
    try {
      const remoteData = await fetchFromGoogleDrive<Record<string, unknown>>(validation.cleanedUrl);
      if (remoteData) {
        saveDriveConfig({ 
          webappUrl: validation.cleanedUrl, 
          apiSecret: apiSecret.trim(),
          autoSync: true, 
          syncStatus: 'synced', 
          lastSyncTimestamp: Date.now() 
        });
        setData(prev => ({ ...prev, ...(remoteData as object) }));
        setLastSync(Date.now());
        toast.success("☁️ Banco raiz baixado do Google Drive com sucesso!");
      } else {
        toast.info("O banco de dados ainda está vazio no Drive. Clique em 'SUBIR BANCO RAIZ' para inicializá-lo.");
      }
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : "Erro ao baixar banco do Google Drive.");
    } finally {
      setLoading(false);
    }
  };

  const handlePushToDrive = async () => {
    const validation = validateWebAppUrl(webappUrl);
    if (!validation.isValid) {
      toast.error("Por favor, informe e conecte a URL do Drive primeiro.");
      return;
    }

    saveDriveConfig({ apiSecret: apiSecret.trim() });
    setLoading(true);
    try {
      const res = await pushToGoogleDrive(validation.cleanedUrl, data);
      setLastSync(res.timestamp);
      toast.success("📤 Banco de dados e planilhas atualizados no seu Google Drive com sucesso!");
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : "Erro ao enviar banco de dados.");
    } finally {
      setLoading(false);
    }
  };

  const handleToggleAutoSync = () => {
    const nextVal = !autoSync;
    setAutoSync(nextVal);
    saveDriveConfig({ autoSync: nextVal });
    if (nextVal) {
      toast.success("Auto-Sync Ativado! O sistema salvará alterações automaticamente no Drive.");
    } else {
      toast.info("Auto-Sync Desativado.");
    }
  };

  const handleCopyLink = () => {
    if (!webappUrl) {
      toast.error("Conecte a URL do WebApp primeiro para gerar o link de compartilhamento.");
      return;
    }
    const shareUrl = createShareableAppUrl(webappUrl);
    navigator.clipboard.writeText(shareUrl);
    toast.success("📋 Link de acesso direto copiado! Cole no navegador do celular ou outro computador.");
  };

  const handleCopyCode = () => {
    navigator.clipboard.writeText(GOOGLE_APPS_SCRIPT_CODE);
    toast.success("📋 Código do Apps Script v2.0 Enterprise copiado para a área de transferência!");
  };

  const handleDownloadGsFile = () => {
    try {
      const blob = new Blob([GOOGLE_APPS_SCRIPT_CODE], { type: 'text/javascript;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', 'Código.gs');
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
      toast.success("💾 Arquivo 'Código.gs' baixado! Você pode abri-lo no Bloco de Notas ou colar diretamente no Google.");
    } catch {
      toast.error("Erro ao gerar download do arquivo.");
    }
  };

  if (!isOpen) return null;

  const dateFormatted = lastSync 
    ? new Date(lastSync).toLocaleString('pt-BR')
    : 'Nunca sincronizado';

  const currentDriveConfig = getDriveConfig();

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-in fade-in duration-200">
      <div className="bg-card border border-border w-full max-w-3xl rounded-[2.5rem] shadow-2xl p-6 sm:p-8 space-y-6 relative max-h-[92vh] overflow-y-auto scrollbar-thin animate-in zoom-in-95 duration-200">
        
        {/* Header */}
        <div className="flex items-center justify-between pb-4 border-b border-border">
          <div className="flex items-center gap-3">
            <div className="p-3 bg-primary/10 text-primary rounded-2xl">
              <Cloud className="w-6 h-6" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-xl font-black text-foreground tracking-tight">Banco de Dados no Google Drive</h2>
                <span className="px-2 py-0.5 bg-blue-500/10 text-blue-600 dark:text-blue-400 border border-blue-500/20 rounded-md text-[10px] font-black uppercase tracking-wider">
                  Motor v2.0 Enterprise
                </span>
              </div>
              <p className="text-xs text-muted-foreground">Persistência NoSQL mestre no Drive + Espelhamento em Lote no Sheets + LockService</p>
            </div>
          </div>
          <button 
            onClick={onClose}
            className="p-2 text-muted-foreground hover:text-foreground hover:bg-secondary rounded-full transition-all cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Folder / Status Box */}
        <div className="bg-secondary/40 border border-border rounded-3xl p-5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="p-3 bg-amber-500/10 text-amber-600 rounded-2xl shrink-0">
              <Folder className="w-6 h-6" />
            </div>
            <div>
              <h3 className="font-black text-sm text-foreground flex flex-wrap items-center gap-2">
                <span>Pasta: CARCONTROL_SYS / CARCONTROL_SYS.json</span>
              </h3>
              <p className="text-xs text-muted-foreground mt-0.5">
                Última Sincronização: <strong className="text-foreground">{dateFormatted}</strong>
              </p>
              <div className="flex flex-wrap items-center gap-2 mt-2">
                <span className="px-2 py-0.5 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 rounded-md text-[9px] font-black uppercase">
                  9 Abas Espelhadas em Sheets
                </span>
                <span className="px-2 py-0.5 bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 rounded-md text-[9px] font-black uppercase">
                  CacheService &lt;100ms
                </span>
                <span className="px-2 py-0.5 bg-purple-500/10 text-purple-600 dark:text-purple-400 rounded-md text-[9px] font-black uppercase">
                  LockService 30s
                </span>
              </div>
            </div>
          </div>

          <button
            onClick={handleToggleAutoSync}
            className={`px-4 py-2 rounded-2xl text-xs font-black uppercase tracking-wider flex items-center gap-2 transition-all cursor-pointer shrink-0 ${
              autoSync
                ? 'bg-emerald-500/15 text-emerald-600 border border-emerald-500/30'
                : 'bg-muted text-muted-foreground border border-border'
            }`}
          >
            <ShieldCheck className="w-4 h-4" />
            <span>{autoSync ? 'Auto-Sync ATIVADO' : 'Auto-Sync DESATIVADO'}</span>
          </button>
        </div>

        {/* Connected Shortcuts (If WebApp URL is present) */}
        {webappUrl && (
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="bg-emerald-500/5 border border-emerald-500/20 rounded-3xl p-4 flex flex-col justify-between gap-3">
              <div>
                <span className="font-black text-xs uppercase text-emerald-600 dark:text-emerald-400 flex items-center gap-1.5">
                  <FileSpreadsheet className="w-4 h-4" />
                  <span>Google Sheets</span>
                </span>
                <span className="text-[10px] text-muted-foreground block mt-1">
                  Visualize Ordens de Serviço, Clientes, Peças e Financeiro em tempo real.
                </span>
              </div>
              <a
                href={currentDriveConfig.spreadsheetUrl || "https://drive.google.com"}
                target="_blank"
                rel="noopener noreferrer"
                className="px-3.5 py-2 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl text-[11px] font-black uppercase tracking-wider flex items-center justify-center gap-1.5 transition-all cursor-pointer shadow-sm text-center"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                <span>ABRIR PLANILHA</span>
              </a>
            </div>

            <div className="bg-indigo-500/5 border border-indigo-500/20 rounded-3xl p-4 flex flex-col justify-between gap-3">
              <div>
                <span className="font-black text-xs uppercase text-indigo-600 dark:text-indigo-400 flex items-center gap-1.5">
                  <History className="w-4 h-4" />
                  <span>Restauração</span>
                </span>
                <span className="text-[10px] text-muted-foreground block mt-1">
                  Gere pontos manuais de restauração com foto das planilhas no Drive.
                </span>
              </div>
              <button
                onClick={onOpenCheckpoints}
                className="px-3.5 py-2 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl text-[11px] font-black uppercase tracking-wider flex items-center justify-center gap-1.5 transition-all cursor-pointer shadow-sm"
              >
                <History className="w-3.5 h-3.5" />
                <span>CHECKPOINTS</span>
              </button>
            </div>

            <div className="bg-sky-500/5 border border-sky-500/20 rounded-3xl p-4 flex flex-col justify-between gap-3">
              <div>
                <span className="font-black text-xs uppercase text-sky-600 dark:text-sky-400 flex items-center gap-1.5">
                  <Share2 className="w-4 h-4" />
                  <span>Outros Aparelhos</span>
                </span>
                <span className="text-[10px] text-muted-foreground block mt-1">
                  Copie o link pronto para abrir no celular da oficina já conectado.
                </span>
              </div>
              <button
                onClick={handleCopyLink}
                className="px-3.5 py-2 bg-foreground text-background hover:opacity-90 rounded-xl text-[11px] font-black uppercase tracking-wider flex items-center justify-center gap-1.5 transition-all cursor-pointer shadow-sm"
              >
                <Share2 className="w-3.5 h-3.5" />
                <span>COPIAR LINK</span>
              </button>
            </div>
          </div>
        )}

        {/* WebApp URL & API Secret Section */}
        <div className="bg-card border border-border rounded-3xl p-5 space-y-4 shadow-xs">
          {/* Campo 1: WebApp URL */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <label className="text-xs font-black uppercase tracking-wider text-foreground block flex items-center gap-1.5">
                <span>URL do WebApp (Google Apps Script)</span>
              </label>
              {webappUrl && (
                <button
                  onClick={handleTestConnection}
                  disabled={testing || loading}
                  className="text-[11px] font-bold text-primary hover:underline inline-flex items-center gap-1 cursor-pointer"
                >
                  {testing ? <RefreshCw className="w-3 h-3 animate-spin" /> : <Zap className="w-3 h-3" />}
                  <span>Testar Conexão / Ping</span>
                </button>
              )}
            </div>

            <div className="flex flex-col sm:flex-row items-stretch gap-2">
              <input
                type="text"
                value={webappUrl}
                onChange={(e) => setWebappUrl(e.target.value)}
                placeholder="https://script.google.com/macros/s/.../exec"
                className="flex-1 bg-secondary/50 border border-border rounded-2xl px-4 py-3 text-xs font-mono text-foreground focus:outline-hidden focus:ring-2 focus:ring-primary"
              />
              <button
                onClick={handleConnectAndSync}
                disabled={loading}
                className="px-6 py-3 bg-primary hover:bg-primary/90 text-white rounded-2xl text-xs font-black uppercase tracking-wider flex items-center justify-center gap-2 shadow-md transition-all shrink-0 cursor-pointer disabled:opacity-50"
              >
                {loading ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Zap className="w-4 h-4" />}
                <span>CONECTAR & SINCRONIZAR</span>
              </button>
            </div>
          </div>

          {/* Campo 2: API Secret / Token de Proteção */}
          <div className="space-y-2 pt-2 border-t border-border/60">
            <div className="flex items-center justify-between">
              <label className="text-xs font-black uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
                <Key className="w-3.5 h-3.5 text-primary" />
                <span>Token de Segurança / API Secret (Opcional)</span>
              </label>
              {apiSecret && (
                <span className="text-[10px] font-bold text-emerald-600 dark:text-emerald-400 flex items-center gap-1">
                  <Shield className="w-3 h-3" />
                  <span>Proteção Ativa</span>
                </span>
              )}
            </div>

            <div className="flex flex-col sm:flex-row items-stretch gap-2">
              <div className="relative flex-1">
                <input
                  type={showSecret ? "text" : "password"}
                  value={apiSecret}
                  onChange={(e) => setApiSecret(e.target.value)}
                  placeholder="Defina uma senha secreta para proteger o script (ex: oficina_secreta_2026)"
                  className="w-full bg-secondary/50 border border-border rounded-2xl px-4 py-2.5 pr-10 text-xs font-mono text-foreground focus:outline-hidden focus:ring-2 focus:ring-primary"
                />
                <button
                  type="button"
                  onClick={() => setShowSecret(!showSecret)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground cursor-pointer"
                >
                  {showSecret ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>

              {webappUrl && (
                <button
                  onClick={handleSyncSecretToScript}
                  disabled={updatingSecret || loading}
                  className="px-4 py-2.5 bg-secondary hover:bg-secondary/80 text-foreground border border-border rounded-2xl text-[11px] font-black uppercase tracking-wider flex items-center justify-center gap-1.5 transition-all shrink-0 cursor-pointer disabled:opacity-50"
                  title="Configura esta chave secreta diretamente no ScriptProperties do Apps Script"
                >
                  {updatingSecret ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <Lock className="w-3.5 h-3.5 text-primary" />}
                  <span>SINCRONIZAR NO SCRIPT</span>
                </button>
              )}
            </div>
            <p className="text-[10px] text-muted-foreground">
              Se você definir um token, o Google Apps Script rejeitará qualquer requisição não autorizada com HTTP 401. Deixe em branco se preferir acesso público aberto.
            </p>
          </div>

          {/* Diagnostic Result Banner */}
          {diagnosticResult.tested && (
            <div className={`p-3.5 rounded-2xl border text-xs flex items-start gap-2.5 transition-all ${
              diagnosticResult.success
                ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-700 dark:text-emerald-300'
                : 'bg-rose-500/10 border-rose-500/30 text-rose-700 dark:text-rose-300'
            }`}>
              {diagnosticResult.success ? (
                <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-600 mt-0.5" />
              ) : (
                <AlertTriangle className="w-4 h-4 shrink-0 text-rose-600 mt-0.5" />
              )}
              <div className="space-y-1">
                <strong className="font-bold block">
                  {diagnosticResult.success ? 'Conexão Confirmada!' : 'Falha na Conexão'}
                </strong>
                <p className="text-[11px] leading-relaxed whitespace-pre-line opacity-90">
                  {diagnosticResult.message}
                </p>
              </div>
            </div>
          )}
        </div>

        {/* Manual Actions Row */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <button
            onClick={handleManualPull}
            disabled={loading}
            className="py-3 px-4 bg-indigo-600 hover:bg-indigo-700 text-white rounded-2xl text-xs font-black uppercase tracking-wider flex items-center justify-center gap-2 shadow-sm transition-all cursor-pointer disabled:opacity-50"
          >
            <Download className="w-4 h-4" />
            <span>BAIXAR BANCO RAIZ DO DRIVE</span>
          </button>

          <button
            onClick={handlePushToDrive}
            disabled={loading}
            className="py-3 px-4 bg-emerald-600 hover:bg-emerald-700 text-white rounded-2xl text-xs font-black uppercase tracking-wider flex items-center justify-center gap-2 shadow-sm transition-all cursor-pointer disabled:opacity-50"
          >
            <Upload className="w-4 h-4" />
            <span>SUBIR BANCO RAIZ PARA O DRIVE</span>
          </button>
        </div>

        {/* Code Box: Código do Apps Script v2.0 Enterprise */}
        <div className="border border-border rounded-3xl overflow-hidden bg-slate-950 text-slate-100 p-4 sm:p-5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-800">
            <div className="flex items-center gap-2">
              <Code2 className="w-4 h-4 text-primary" />
              <span className="text-xs font-black uppercase tracking-wider text-slate-300">
                Código Apps Script v2.0 Enterprise (CarControl)
              </span>
            </div>
            <div className="flex items-center gap-2">
              <button
                onClick={handleDownloadGsFile}
                className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl text-[10px] font-black uppercase flex items-center gap-1.5 transition-all cursor-pointer shadow-sm"
                title="Baixar o arquivo Código.gs diretamente para seu computador"
              >
                <Download className="w-3.5 h-3.5" />
                <span>BAIXAR CÓDIGO.GS</span>
              </button>
              <a
                href="https://script.google.com/home/start"
                target="_blank"
                rel="noopener noreferrer"
                className="px-3 py-1.5 bg-blue-600 hover:bg-blue-500 text-white rounded-xl text-[10px] font-black uppercase flex items-center gap-1.5 transition-all cursor-pointer shadow-sm"
                title="Abrir o Google Apps Script em uma nova aba"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                <span>ABRIR GOOGLE SCRIPT</span>
              </a>
              <button
                onClick={handleCopyCode}
                className="px-3 py-1.5 bg-primary text-white hover:bg-primary/90 rounded-xl text-[10px] font-black uppercase flex items-center gap-1.5 transition-all cursor-pointer shadow-sm"
              >
                <Copy className="w-3.5 h-3.5" />
                <span>COPIAR CÓDIGO</span>
              </button>
            </div>
          </div>

          {/* Links diretos de atalho para o Google Script */}
          <div className="flex flex-wrap items-center gap-2 pt-0.5">
            <span className="text-[11px] text-slate-400 font-semibold">Acesso rápido:</span>
            <a
              href="https://script.new"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 px-2.5 py-1 bg-slate-900 hover:bg-slate-800 text-blue-400 hover:text-blue-300 border border-slate-700 rounded-lg text-[11px] font-bold transition-all shadow-xs"
            >
              <ExternalLink className="w-3 h-3" />
              <span>script.new (Criar Novo Projeto)</span>
            </a>
            <a
              href="https://script.google.com/home/start"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 px-2.5 py-1 bg-slate-900 hover:bg-slate-800 text-emerald-400 hover:text-emerald-300 border border-slate-700 rounded-lg text-[11px] font-bold transition-all shadow-xs"
            >
              <ExternalLink className="w-3 h-3" />
              <span>script.google.com (Painel de Projetos)</span>
            </a>
          </div>

          <div className="p-3 bg-amber-500/10 border border-amber-500/30 rounded-xl flex items-start gap-2.5 text-xs text-amber-300">
            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-amber-400" />
            <p className="leading-snug">
              <strong>Atenção ao colar no Google Apps Script:</strong> No editor do script, pressione <kbd className="px-1.5 py-0.5 bg-black/40 rounded border border-amber-500/40 text-[10px] font-mono">Ctrl + A</kbd> e <strong>apague completamente</strong> qualquer texto anterior (inclusive o <code>function myFunction()</code> inicial) para não gerar erros de sintaxe ao salvar.
            </p>
          </div>

          <p className="text-[11px] text-slate-400 leading-relaxed">
            Abra <a href="https://script.new" target="_blank" rel="noopener noreferrer" className="text-blue-400 hover:text-blue-300 underline font-bold inline-flex items-center gap-0.5">script.new <ExternalLink className="w-3 h-3 inline" /></a>, cole este código completo e implante como <strong className="text-slate-200">App da Web</strong> (Executar como: <em>Eu</em>; Quem pode acessar: <strong className="text-emerald-400">Qualquer pessoa</strong>). Em seguida, cole a URL gerada acima para sincronizar seu banco instantaneamente.
          </p>

          <pre className="p-3.5 bg-slate-900/90 rounded-xl text-[10px] font-mono text-emerald-400 overflow-x-auto max-h-48 scrollbar-thin border border-slate-800/80">
            {GOOGLE_APPS_SCRIPT_CODE}
          </pre>
        </div>

      </div>
    </div>
  );
}

