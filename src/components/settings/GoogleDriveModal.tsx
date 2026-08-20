"use client";

import React, { useState, useEffect } from 'react';
import { 
  Cloud, Folder, Check, X, Copy, Download, Upload, 
  History, Share2, RefreshCw, Code2, ShieldCheck, Zap, ExternalLink,
  AlertTriangle, CheckCircle2, HelpCircle, Info, FileSpreadsheet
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
  const [autoSync, setAutoSync] = useState(true);
  const [lastSync, setLastSync] = useState<number | undefined>(undefined);
  const [loading, setLoading] = useState(false);
  const [testing, setTesting] = useState(false);
  const [diagnosticResult, setDiagnosticResult] = useState<{
    tested: boolean;
    success?: boolean;
    message?: string;
  }>({ tested: false });

  useEffect(() => {
    if (isOpen) {
      const config = getDriveConfig();
      setWebappUrl(config.webappUrl || '');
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

    setTesting(true);
    try {
      const testRes = await testGoogleDriveConnection(validation.cleanedUrl);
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

  const handleManualPull = async () => {
    const validation = validateWebAppUrl(webappUrl);
    if (!validation.isValid) {
      toast.error("Por favor, conecte a URL do WebApp primeiro.");
      return;
    }

    setLoading(true);
    try {
      const remoteData = await fetchFromGoogleDrive<Record<string, unknown>>(validation.cleanedUrl);
      if (remoteData) {
        saveDriveConfig({ webappUrl: validation.cleanedUrl, autoSync: true, syncStatus: 'synced', lastSyncTimestamp: Date.now() });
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

    setLoading(true);
    try {
      const res = await pushToGoogleDrive(validation.cleanedUrl, data);
      setLastSync(res.timestamp);
      toast.success("📤 Banco de dados enviado e salvo com sucesso no seu Google Drive!");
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
    toast.success("📋 Código do Apps Script copiado para a área de transferência!");
  };

  if (!isOpen) return null;

  const dateFormatted = lastSync 
    ? new Date(lastSync).toLocaleString('pt-BR')
    : 'Nunca sincronizado';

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
              <h2 className="text-xl font-black text-foreground tracking-tight">Banco de Dados no Google Drive</h2>
              <p className="text-xs text-muted-foreground">Sincronização em nuvem e pontos de restauração automáticos</p>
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
            <div className="p-3 bg-amber-500/10 text-amber-600 rounded-2xl">
              <Folder className="w-6 h-6" />
            </div>
            <div>
              <h3 className="font-black text-sm text-foreground flex items-center gap-2">
                <span>Pasta: CarControl_Data / carcontrol_db.json</span>
              </h3>
              <p className="text-xs text-muted-foreground mt-0.5">
                Última Sincronização: <strong className="text-foreground">{dateFormatted}</strong>
              </p>
            </div>
          </div>

          <button
            onClick={handleToggleAutoSync}
            className={`px-4 py-2 rounded-2xl text-xs font-black uppercase tracking-wider flex items-center gap-2 transition-all cursor-pointer ${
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
                <span className="font-black text-xs uppercase text-emerald-600 dark:text-emerald-400 block flex items-center gap-1.5">
                  <FileSpreadsheet className="w-4 h-4" />
                  <span>Google Sheets</span>
                </span>
                <span className="text-[10px] text-muted-foreground block mt-1">
                  Abra as planilhas e tabelas do banco diretamente no Google.
                </span>
              </div>
              <a
                href={getDriveConfig().spreadsheetUrl || "https://drive.google.com"}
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
                <span className="font-black text-xs uppercase text-indigo-600 dark:text-indigo-400 block flex items-center gap-1.5">
                  <History className="w-4 h-4" />
                  <span>Restauração</span>
                </span>
                <span className="text-[10px] text-muted-foreground block mt-1">
                  Gere cópias duplicadas do banco ou restaure versões anteriores.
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
                <span className="font-black text-xs uppercase text-sky-600 dark:text-sky-400 block flex items-center gap-1.5">
                  <Share2 className="w-4 h-4" />
                  <span>Outros Aparelhos</span>
                </span>
                <span className="text-[10px] text-muted-foreground block mt-1">
                  Copie este link para abrir conectado em celulares ou outros PCs.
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

        {/* Passo a Passo Visual para Configuração */}
        <div className="bg-blue-500/5 border border-blue-500/20 rounded-3xl p-5 space-y-4">
          <div className="flex items-center gap-2 text-blue-600 dark:text-blue-400 font-black text-xs uppercase tracking-wider">
            <Info className="w-4 h-4" />
            <span>Passo a Passo Rápido (3 Minutos)</span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
            <div className="bg-card/70 border border-border/70 rounded-2xl p-3.5 space-y-1.5">
              <div className="flex items-center gap-2">
                <span className="w-5 h-5 rounded-full bg-blue-600 text-white flex items-center justify-center font-bold text-[10px]">1</span>
                <strong className="font-bold text-foreground">Criar Script</strong>
              </div>
              <p className="text-[11px] text-muted-foreground leading-relaxed">
                Clique no botão <strong>COPIAR CÓDIGO</strong> abaixo e abra <a href="https://script.new" target="_blank" rel="noopener noreferrer" className="text-blue-500 underline font-bold">script.new</a> para colar o código no editor.
              </p>
            </div>

            <div className="bg-card/70 border border-border/70 rounded-2xl p-3.5 space-y-1.5">
              <div className="flex items-center gap-2">
                <span className="w-5 h-5 rounded-full bg-blue-600 text-white flex items-center justify-center font-bold text-[10px]">2</span>
                <strong className="font-bold text-foreground">Implantar WebApp</strong>
              </div>
              <p className="text-[11px] text-muted-foreground leading-relaxed">
                Clique em <strong>Implantar &gt; Nova implantação</strong>. No ícone de engrenagem, selecione <strong>App da Web</strong>.
              </p>
            </div>

            <div className="bg-card/70 border border-border/70 rounded-2xl p-3.5 space-y-1.5">
              <div className="flex items-center gap-2">
                <span className="w-5 h-5 rounded-full bg-blue-600 text-white flex items-center justify-center font-bold text-[10px]">3</span>
                <strong className="font-bold text-foreground">Acesso & URL</strong>
              </div>
              <p className="text-[11px] text-muted-foreground leading-relaxed">
                Em <em>Quem pode acessar</em> selecione <strong className="text-emerald-600 dark:text-emerald-400">Qualquer pessoa</strong>. Conclua, copie a URL gerada (termina em <code className="text-primary font-mono font-bold">/exec</code>) e cole abaixo!
              </p>
            </div>
          </div>
        </div>

        {/* WebApp URL Input Section */}
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <label className="text-xs font-black uppercase tracking-wider text-muted-foreground block">
              URL do WebApp do Apps Script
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

        {/* Code Box: Código do Apps Script */}
        <div className="border border-border rounded-3xl overflow-hidden bg-slate-950 text-slate-100 p-4 sm:p-5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-800">
            <div className="flex items-center gap-2">
              <Code2 className="w-4 h-4 text-primary" />
              <span className="text-xs font-black uppercase tracking-wider text-slate-300">
                Código Atualizado do Apps Script
              </span>
            </div>
            <div className="flex items-center gap-2">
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

          <p className="text-[11px] text-slate-400 leading-relaxed">
            Abra <a href="https://script.new" target="_blank" rel="noopener noreferrer" className="text-blue-400 hover:text-blue-300 underline font-bold inline-flex items-center gap-0.5">script.new <ExternalLink className="w-3 h-3 inline" /></a>, cole este código e implante como <strong className="text-slate-200">App da Web</strong> com acesso para <strong className="text-emerald-400">Qualquer pessoa</strong>. Em seguida, cole a URL gerada acima para sincronizar seu banco instantaneamente.
          </p>

          <pre className="p-3.5 bg-slate-900/90 rounded-xl text-[10px] font-mono text-emerald-400 overflow-x-auto max-h-48 scrollbar-thin border border-slate-800/80">
            {GOOGLE_APPS_SCRIPT_CODE}
          </pre>
        </div>

      </div>
    </div>
  );
}
