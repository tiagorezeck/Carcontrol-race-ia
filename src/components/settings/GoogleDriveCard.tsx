"use client";

import React, { useState, useEffect } from 'react';
import { 
  Cloud, Plus, History, Settings2, RefreshCw, CheckCircle2, AlertCircle, ShieldAlert, FileSpreadsheet, ExternalLink 
} from 'lucide-react';
import { getDriveConfig, createCheckpointInDrive } from '@/services/googleDriveService';
import { GoogleDriveModal } from './GoogleDriveModal';
import { CheckpointsModal } from './CheckpointsModal';
import { useApp } from '@/contexts/AppContext';
import { toast } from 'sonner';

export function GoogleDriveCard() {
  const { data } = useApp();
  const [driveModalOpen, setDriveModalOpen] = useState(false);
  const [checkpointsModalOpen, setCheckpointsModalOpen] = useState(false);
  const [config, setConfig] = useState(getDriveConfig());
  const [creatingCheckpoint, setCreatingCheckpoint] = useState(false);

  useEffect(() => {
    setConfig(getDriveConfig());
  }, [driveModalOpen, checkpointsModalOpen]);

  const handleQuickCheckpoint = async () => {
    const currentConfig = getDriveConfig();
    if (!currentConfig.webappUrl) {
      setDriveModalOpen(true);
      toast.info("Informe a URL do WebApp do Google Apps Script para usar o Drive.");
      return;
    }

    setCreatingCheckpoint(true);
    try {
      const fileName = await createCheckpointInDrive(currentConfig.webappUrl, data);
      toast.success(`Ponto de restauração "${fileName}" criado no Google Drive!`);
      setCheckpointsModalOpen(true);
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : "Erro ao criar checkpoint.");
    } finally {
      setCreatingCheckpoint(false);
    }
  };

  const isConfigured = Boolean(config.webappUrl);
  const dateFormatted = config.lastSyncTimestamp
    ? new Date(config.lastSyncTimestamp).toLocaleString('pt-BR')
    : null;

  return (
    <>
      {/* Main Banner Card (Screenshot 1) */}
      <div className="bg-gradient-to-r from-blue-600 via-indigo-600 to-purple-600 text-white rounded-[2.5rem] p-6 sm:p-8 shadow-xl space-y-6 relative overflow-hidden">
        
        <div className="flex flex-col lg:flex-row items-start lg:items-center justify-between gap-6 relative z-10">
          
          {/* Title & Subtitle */}
          <div className="flex items-start gap-4">
            <div className="p-3.5 bg-white/15 backdrop-blur-md rounded-2xl shrink-0 shadow-inner">
              <Cloud className="w-8 h-8 text-white" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-xl sm:text-2xl font-black tracking-tight leading-tight">
                  Banco de Dados & Checkpoints no Drive
                </h2>
                <span className="px-2.5 py-0.5 bg-white/20 text-white rounded-full text-[10px] font-black uppercase tracking-wider backdrop-blur-md">
                  Motor v2.0 Enterprise
                </span>
              </div>
              <p className="text-xs sm:text-sm text-blue-100/90 mt-1 max-w-xl font-medium">
                Persistência NoSQL mestre no Google Drive com espelhamento em lote de 9 abas no Google Sheets e proteção LockService.
              </p>
            </div>
          </div>

          {/* Header Action Buttons */}
          <div className="flex flex-wrap items-center gap-2.5 w-full lg:w-auto">
            {isConfigured && (
              <a
                href={config.spreadsheetUrl || "https://drive.google.com"}
                target="_blank"
                rel="noopener noreferrer"
                className="px-4 py-2.5 bg-emerald-500 hover:bg-emerald-600 text-white rounded-2xl text-xs font-black uppercase tracking-wider flex items-center justify-center gap-2 shadow-lg transition-all cursor-pointer"
              >
                <FileSpreadsheet className="w-4 h-4" />
                <span>ABRIR PLANILHA</span>
              </a>
            )}

            <button
              onClick={handleQuickCheckpoint}
              disabled={creatingCheckpoint}
              className="px-4 py-2.5 bg-white/15 hover:bg-white/25 border border-white/20 text-white rounded-2xl text-xs font-black uppercase tracking-wider flex items-center justify-center gap-2 backdrop-blur-md transition-all cursor-pointer disabled:opacity-50"
            >
              {creatingCheckpoint ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Plus className="w-4 h-4" />}
              <span>+ PONTO DE RESTAURAÇÃO</span>
            </button>

            <button
              onClick={() => setCheckpointsModalOpen(true)}
              className="px-4 py-2.5 bg-white/15 hover:bg-white/25 border border-white/20 text-white rounded-2xl text-xs font-black uppercase tracking-wider flex items-center justify-center gap-2 backdrop-blur-md transition-all cursor-pointer shadow-sm"
            >
              <History className="w-4 h-4" />
              <span>VER CHECKPOINTS</span>
            </button>

            <button
              onClick={() => setDriveModalOpen(true)}
              className="px-5 py-2.5 bg-white text-indigo-700 hover:bg-white/90 rounded-2xl text-xs font-black uppercase tracking-wider flex items-center justify-center gap-2 shadow-lg transition-all cursor-pointer"
            >
              <Settings2 className="w-4 h-4" />
              <span>GERENCIAR DRIVE</span>
            </button>
          </div>

        </div>

        {/* Inner Status Indicator Bar */}
        <div className="bg-black/20 backdrop-blur-md border border-white/10 rounded-2xl px-5 py-3 flex items-center justify-between text-xs font-bold text-white/90">
          <div className="flex items-center gap-2">
            <span className={`w-3 h-3 rounded-full ${isConfigured ? 'bg-emerald-400 animate-pulse' : 'bg-amber-400'}`} />
            <span>
              {isConfigured ? (
                <>
                  Status: <strong className="text-emerald-300">Conectado & Sincronizado</strong>
                  {dateFormatted && <span className="opacity-80 font-normal"> (Última Sincronização: {dateFormatted})</span>}
                </>
              ) : (
                <>
                  Status: <strong className="text-amber-300">Não Configurado</strong> — Clique em GERENCIAR DRIVE para conectar sua conta.
                </>
              )}
            </span>
          </div>

          {isConfigured && config.autoSync && (
            <span className="hidden sm:inline-block px-2.5 py-1 bg-emerald-500/20 text-emerald-300 border border-emerald-400/30 rounded-lg text-[10px] font-black uppercase tracking-wider">
              Auto-Sync Ativo
            </span>
          )}
        </div>

      </div>

      {/* Modals */}
      <GoogleDriveModal 
        isOpen={driveModalOpen} 
        onClose={() => setDriveModalOpen(false)} 
        onOpenCheckpoints={() => {
          setDriveModalOpen(false);
          setCheckpointsModalOpen(true);
        }}
      />

      <CheckpointsModal 
        isOpen={checkpointsModalOpen} 
        onClose={() => setCheckpointsModalOpen(false)} 
      />
    </>
  );
}
