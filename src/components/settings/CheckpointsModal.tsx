"use client";

import React, { useState, useEffect } from 'react';
import { 
  History, Plus, RefreshCw, X, Database, Check, Clock, FileJson, AlertCircle 
} from 'lucide-react';
import { 
  getDriveConfig, 
  listDriveFiles, 
  createCheckpointInDrive, 
  setDriveFileAsRoot,
  type DriveFileInfo 
} from '@/services/googleDriveService';
import { useApp } from '@/contexts/AppContext';
import { toast } from 'sonner';

interface CheckpointsModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export function CheckpointsModal({ isOpen, onClose }: CheckpointsModalProps) {
  const { data, setData } = useApp();
  const [files, setFiles] = useState<DriveFileInfo[]>([]);
  const [loading, setLoading] = useState(false);
  const [creating, setCreating] = useState(false);
  const [selecting, setSelecting] = useState<string | null>(null);

  const fetchFiles = async () => {
    const config = getDriveConfig();
    if (!config.webappUrl) return;

    setLoading(true);
    try {
      const list = await listDriveFiles(config.webappUrl);
      setFiles(list);
    } catch (err: unknown) {
      toast.error("Erro ao carregar lista de checkpoints do Drive.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (isOpen) {
      fetchFiles();
    }
  }, [isOpen]);

  const handleCreateCheckpoint = async () => {
    const config = getDriveConfig();
    if (!config.webappUrl) {
      toast.error("Configure a URL do WebApp do Drive primeiro.");
      return;
    }

    setCreating(true);
    try {
      const fileName = await createCheckpointInDrive(config.webappUrl, data);
      toast.success(`Ponto de restauração "${fileName}" criado no Google Drive!`);
      await fetchFiles();
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : "Erro ao criar checkpoint.");
    } finally {
      setCreating(false);
    }
  };

  const handleSelectCheckpoint = async (fileName: string) => {
    const config = getDriveConfig();
    if (!config.webappUrl) return;

    if (!confirm(`Deseja alterar o Banco Raiz Oficial para "${fileName}"? Isso substituirá o estado ativo no Google Drive.`)) {
      return;
    }

    setSelecting(fileName);
    try {
      const newContent = await setDriveFileAsRoot<Record<string, unknown>>(config.webappUrl, fileName);
      if (newContent) {
        setData(prev => ({ ...prev, ...(newContent as object) }));
        toast.success(`Banco de dados alterado para ${fileName} com sucesso!`);
        await fetchFiles();
      }
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : "Erro ao alterar banco raiz.");
    } finally {
      setSelecting(null);
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-in fade-in duration-200">
      <div className="bg-card border border-border w-full max-w-2xl rounded-[2.5rem] shadow-2xl p-6 sm:p-8 space-y-6 relative overflow-hidden animate-in zoom-in-95 duration-200">
        
        {/* Header */}
        <div className="flex items-center justify-between pb-4 border-b border-border">
          <div className="flex items-center gap-3">
            <div className="p-3 bg-primary/10 text-primary rounded-2xl">
              <History className="w-6 h-6" />
            </div>
            <div>
              <h2 className="text-xl font-black text-foreground tracking-tight">Pontos de Restauração</h2>
              <p className="text-xs text-muted-foreground">Gerenciamento seguro de checkpoints do Drive</p>
            </div>
          </div>
          <button 
            onClick={onClose}
            className="p-2 text-muted-foreground hover:text-foreground hover:bg-secondary rounded-full transition-all cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Action Box: Criar Novo Checkpoint */}
        <div className="bg-primary/5 border border-primary/20 rounded-3xl p-5 flex flex-col sm:flex-row items-center justify-between gap-4">
          <div>
            <h3 className="font-black text-sm uppercase text-foreground tracking-wider">Criar Novo Ponto de Restauração</h3>
            <p className="text-xs text-muted-foreground mt-0.5">Duplica o estado atual no Google Drive sem interromper o Banco Raiz.</p>
          </div>
          <button
            onClick={handleCreateCheckpoint}
            disabled={creating}
            className="w-full sm:w-auto px-6 py-3 bg-primary hover:bg-primary/90 text-white rounded-2xl text-xs font-black uppercase tracking-wider flex items-center justify-center gap-2 shadow-md transition-all shrink-0 cursor-pointer disabled:opacity-50"
          >
            {creating ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Plus className="w-4 h-4" />}
            <span>+ CRIAR CHECKPOINT</span>
          </button>
        </div>

        {/* Section: Arquivos no Drive */}
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-black uppercase text-muted-foreground tracking-wider">
              Arquivos no Drive ({files.length})
            </span>
            <button
              onClick={fetchFiles}
              disabled={loading}
              className="text-xs font-bold text-primary hover:underline flex items-center gap-1.5 cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              <span>Atualizar Lista</span>
            </button>
          </div>

          {loading ? (
            <div className="py-12 text-center space-y-2">
              <RefreshCw className="w-8 h-8 text-primary animate-spin mx-auto" />
              <p className="text-xs text-muted-foreground font-medium">Buscando checkpoints no Google Drive...</p>
            </div>
          ) : files.length === 0 ? (
            <div className="bg-secondary/40 border border-dashed border-border rounded-3xl p-8 text-center space-y-2">
              <FileJson className="w-10 h-10 text-muted-foreground mx-auto" />
              <p className="text-sm font-bold text-muted-foreground">Nenhum arquivo de checkpoint encontrado no Drive.</p>
              <p className="text-xs text-muted-foreground/80">Clique em "+ CRIAR CHECKPOINT" para gerar uma cópia de segurança.</p>
            </div>
          ) : (
            <div className="max-h-72 overflow-y-auto space-y-3 pr-1 scrollbar-thin">
              {files.map((file) => {
                const dateStr = new Date(file.lastUpdated).toLocaleString('pt-BR');
                const sizeKb = (file.size / 1024).toFixed(1);

                return (
                  <div
                    key={file.id}
                    className={`border rounded-2xl p-4 flex items-center justify-between gap-3 transition-all ${
                      file.isRoot
                        ? 'bg-emerald-500/5 border-emerald-500/30'
                        : 'bg-card border-border hover:border-primary/40'
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      <div className={`p-2.5 rounded-xl ${file.isRoot ? 'bg-emerald-500/10 text-emerald-600' : 'bg-secondary text-primary'}`}>
                        <Database className="w-5 h-5" />
                      </div>
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="font-bold text-sm text-foreground">{file.name}</span>
                          {file.isRoot && (
                            <>
                              <span className="px-2 py-0.5 bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 text-[10px] font-black uppercase rounded-md">
                                BANCO RAIZ
                              </span>
                              <span className="px-2 py-0.5 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 text-[10px] font-black uppercase rounded-md flex items-center gap-1">
                                <Check className="w-3 h-3" /> ATIVO
                              </span>
                            </>
                          )}
                        </div>
                        <p className="text-[11px] text-muted-foreground flex items-center gap-2 mt-0.5">
                          <Clock className="w-3 h-3 inline" />
                          <span>{dateStr} • {sizeKb} KB</span>
                        </p>
                      </div>
                    </div>

                    {!file.isRoot && (
                      <button
                        onClick={() => handleSelectCheckpoint(file.name)}
                        disabled={selecting === file.name}
                        className="px-4 py-2 bg-foreground text-background hover:opacity-90 rounded-xl text-xs font-black uppercase tracking-wider transition-all shrink-0 cursor-pointer"
                      >
                        {selecting === file.name ? 'Carregando...' : 'SELECIONAR'}
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>

      </div>
    </div>
  );
}
