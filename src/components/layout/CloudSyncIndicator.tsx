"use client";

import React, { useState } from 'react';
import { Cloud, RefreshCw, CheckCircle2, AlertTriangle, CloudOff, ExternalLink, Settings } from 'lucide-react';
import { useApp } from '@/contexts/AppContext';
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { format } from 'date-fns';
import { ptBR } from 'date-fns/locale';

interface CloudSyncIndicatorProps {
  onOpenDriveModal: () => void;
}

export function CloudSyncIndicator({ onOpenDriveModal }: CloudSyncIndicatorProps) {
  const { syncState, lastSyncTime, justSynced, isDriveConfigured, forceSync } = useApp();
  const [isSyncingManual, setIsSyncingManual] = useState(false);

  const handleManualSync = async () => {
    setIsSyncingManual(true);
    try {
      await forceSync();
    } finally {
      setTimeout(() => setIsSyncingManual(false), 600);
    }
  };

  const isCurrentlySyncing = syncState === 'syncing' || isSyncingManual;

  return (
    <Popover>
      <PopoverTrigger asChild>
        <button
          type="button"
          className={`relative p-2 rounded-xl transition-all outline-none cursor-pointer group flex items-center justify-center ${
            justSynced
              ? 'bg-emerald-500/15 ring-2 ring-emerald-500/40 text-emerald-600 dark:text-emerald-400 scale-105 shadow-sm shadow-emerald-500/20'
              : isCurrentlySyncing
              ? 'bg-amber-500/10 text-amber-500'
              : isDriveConfigured && syncState === 'synced'
              ? 'hover:bg-secondary text-emerald-600 dark:text-emerald-400'
              : syncState === 'error'
              ? 'hover:bg-rose-500/10 text-rose-500'
              : 'hover:bg-secondary text-muted-foreground/70'
          }`}
          title={
            justSynced
              ? 'Sincronizado do Google Drive com sucesso!'
              : isCurrentlySyncing
              ? 'Sincronizando com Google Drive...'
              : isDriveConfigured
              ? 'Google Drive Conectado (Clique para detalhes)'
              : 'Google Drive Não Configurado (Clique para conectar)'
          }
        >
          {/* Ícone de Nuvem Principal */}
          {isCurrentlySyncing ? (
            <RefreshCw className="w-5 h-5 animate-spin text-amber-500" />
          ) : !isDriveConfigured ? (
            <CloudOff className="w-5 h-5 opacity-70" />
          ) : (
            <Cloud className={`w-5 h-5 transition-transform duration-300 ${justSynced ? 'scale-110' : 'group-hover:scale-105'}`} />
          )}

          {/* Ponto indicador de status discreto */}
          {isDriveConfigured && (
            <span className="absolute top-1.5 right-1.5 flex h-2 w-2">
              {justSynced && (
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
              )}
              <span
                className={`relative inline-flex rounded-full h-2 w-2 ${
                  justSynced || syncState === 'synced'
                    ? 'bg-emerald-500'
                    : isCurrentlySyncing
                    ? 'bg-amber-500'
                    : syncState === 'error'
                    ? 'bg-rose-500'
                    : 'bg-muted-foreground'
                }`}
              />
            </span>
          )}
        </button>
      </PopoverTrigger>

      <PopoverContent align="end" className="w-72 rounded-2xl border-border bg-card shadow-2xl p-4 space-y-3 z-50">
        {/* Cabeçalho */}
        <div className="flex items-center justify-between pb-2 border-b border-border">
          <div className="flex items-center gap-2">
            <div className={`p-1.5 rounded-lg ${
              isDriveConfigured ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400' : 'bg-muted text-muted-foreground'
            }`}>
              <Cloud className="w-4 h-4" />
            </div>
            <div>
              <h4 className="text-xs font-black text-foreground tracking-tight">Sincronização em Nuvem</h4>
              <p className="text-[10px] text-muted-foreground">Google Drive Multi-Usuário</p>
            </div>
          </div>
          
          <span className={`text-[9px] font-black uppercase px-2 py-0.5 rounded-full ${
            isCurrentlySyncing
              ? 'bg-amber-500/15 text-amber-600 dark:text-amber-400 border border-amber-500/30'
              : justSynced || (isDriveConfigured && syncState === 'synced')
              ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border border-emerald-500/30'
              : 'bg-muted text-muted-foreground border border-border'
          }`}>
            {isCurrentlySyncing ? 'Sincronizando' : isDriveConfigured ? 'Ativo' : 'Desconectado'}
          </span>
        </div>

        {/* Informações da Última Sincronização */}
        <div className="bg-secondary/40 rounded-xl p-3 space-y-1.5 border border-border/60">
          <div className="flex items-center justify-between text-xs">
            <span className="text-[10px] font-bold text-muted-foreground uppercase">Status:</span>
            <span className="font-extrabold text-foreground text-[11px] flex items-center gap-1">
              {isCurrentlySyncing ? (
                <>
                  <RefreshCw className="w-3 h-3 animate-spin text-amber-500" />
                  <span>Sincronizando...</span>
                </>
              ) : justSynced ? (
                <>
                  <CheckCircle2 className="w-3 h-3 text-emerald-500" />
                  <span className="text-emerald-600 dark:text-emerald-400 font-black">Atualizado Agora!</span>
                </>
              ) : isDriveConfigured ? (
                <>
                  <CheckCircle2 className="w-3 h-3 text-emerald-500" />
                  <span>Sincronizado</span>
                </>
              ) : (
                <>
                  <AlertTriangle className="w-3 h-3 text-amber-500" />
                  <span>Não Configurado</span>
                </>
              )}
            </span>
          </div>

          <div className="flex items-center justify-between text-xs">
            <span className="text-[10px] font-bold text-muted-foreground uppercase">Última Carga:</span>
            <span className="font-mono text-[10px] font-bold text-foreground">
              {lastSyncTime ? format(lastSyncTime, "HH:mm:ss 'de' dd/MM", { locale: ptBR }) : 'Pendente / Inicial'}
            </span>
          </div>
        </div>

        {/* Ações */}
        <div className="space-y-1.5 pt-1">
          {isDriveConfigured && (
            <button
              onClick={handleManualSync}
              disabled={isCurrentlySyncing}
              className="w-full py-2 px-3 bg-primary hover:bg-primary/90 text-white rounded-xl text-xs font-extrabold flex items-center justify-center gap-2 shadow-xs transition-all cursor-pointer disabled:opacity-50"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isCurrentlySyncing ? 'animate-spin' : ''}`} />
              <span>Sincronizar Agora</span>
            </button>
          )}

          <button
            onClick={onOpenDriveModal}
            className="w-full py-2 px-3 bg-secondary hover:bg-secondary/80 text-foreground rounded-xl text-xs font-bold flex items-center justify-center gap-2 transition-all cursor-pointer border border-border"
          >
            <Settings className="w-3.5 h-3.5 text-muted-foreground" />
            <span>{isDriveConfigured ? 'Configurações da Nuvem' : 'Conectar ao Google Drive'}</span>
          </button>
        </div>
      </PopoverContent>
    </Popover>
  );
}
