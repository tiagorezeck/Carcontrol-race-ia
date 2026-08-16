import { useEffect, useState, useRef } from 'react';
import { 
  getDriveConfig, 
  saveDriveConfig, 
  cleanWebAppUrl, 
  fetchFromGoogleDrive, 
  pushToGoogleDrive,
  smartMergeMultiUser
} from '@/services/googleDriveService';
import type { MecanicaflowData } from '@/types/mecanicaflow';
import { toast } from 'sonner';

export function useDriveAutoSync(
  currentState: MecanicaflowData, 
  onDataLoaded: (newState: MecanicaflowData) => void
) {
  const [syncState, setSyncState] = useState<'synced' | 'syncing' | 'offline' | 'error'>('offline');
  const [lastSyncTime, setLastSyncTime] = useState<Date | null>(null);
  const [justSynced, setJustSynced] = useState(false);
  const [isConfigured, setIsConfigured] = useState(false);
  
  const isSyncingRef = useRef(false);
  const lastStateJsonRef = useRef(JSON.stringify(currentState));
  const justSyncedTimeoutRef = useRef<NodeJS.Timeout | null>(null);

  const currentStateRef = useRef(currentState);
  currentStateRef.current = currentState;

  const onDataLoadedRef = useRef(onDataLoaded);
  onDataLoadedRef.current = onDataLoaded;

  const triggerJustSyncedEffect = () => {
    setJustSynced(true);
    if (justSyncedTimeoutRef.current) clearTimeout(justSyncedTimeoutRef.current);
    justSyncedTimeoutRef.current = setTimeout(() => {
      setJustSynced(false);
    }, 2800);
  };

  // 1. Sincronização Inicial (Verifica se há parâmetro ?driveUrl na URL do navegador)
  useEffect(() => {
    const initSync = async () => {
      if (typeof window === 'undefined') return;
      
      const urlParams = new URLSearchParams(window.location.search);
      const paramDriveUrl = urlParams.get('driveUrl') || urlParams.get('syncUrl');
      
      let targetUrl = '';
      if (paramDriveUrl) {
        targetUrl = cleanWebAppUrl(paramDriveUrl);
        saveDriveConfig({ webappUrl: targetUrl, autoSync: true });
        
        // Limpa a URL do navegador mantendo a aplicação limpa
        const cleanBrowserUrl = window.location.pathname;
        window.history.replaceState({}, document.title, cleanBrowserUrl);
        toast.success("🔗 URL do Google Drive configurada automaticamente pelo link!");
      } else {
        const driveConfig = getDriveConfig();
        targetUrl = driveConfig.webappUrl;
      }

      if (!targetUrl) {
        setIsConfigured(false);
        setSyncState('offline');
        return;
      }

      setIsConfigured(true);
      setSyncState('syncing');
      try {
        const remoteData = await fetchFromGoogleDrive<Record<string, unknown>>(targetUrl);
        if (remoteData) {
          const merged = smartMergeMultiUser(currentStateRef.current, remoteData);
          onDataLoadedRef.current(merged);
          setSyncState('synced');
          setLastSyncTime(new Date());
          triggerJustSyncedEffect();
        }
      } catch (err: unknown) {
        console.warn("Sem conexão inicial com o Drive:", err);
        setSyncState('offline');
      }
    };

    initSync();
  }, []);

  // Função auxiliar de busca e sincronização
  const fetchLatest = async () => {
    const config = getDriveConfig();
    setIsConfigured(Boolean(config.webappUrl && config.autoSync));
    if (!config.webappUrl || !config.autoSync || config.isReadOnly || isSyncingRef.current) return;

    try {
      isSyncingRef.current = true;
      setSyncState('syncing');
      const remoteData = await fetchFromGoogleDrive<Record<string, unknown>>(config.webappUrl);
      if (remoteData) {
        const merged = smartMergeMultiUser(currentStateRef.current, remoteData);
        const newJson = JSON.stringify(merged);
        
        if (newJson !== lastStateJsonRef.current) {
          lastStateJsonRef.current = newJson;
          onDataLoadedRef.current(merged);
          triggerJustSyncedEffect();
        }
        setSyncState('synced');
        setLastSyncTime(new Date());
      }
    } catch {
      setSyncState('offline');
    } finally {
      isSyncingRef.current = false;
    }
  };

  // 2. Polling Multi-Usuário a cada 6 segundos (Discreto sem mensagens pop-up invasivas)
  useEffect(() => {
    const interval = setInterval(fetchLatest, 6000);
    return () => clearInterval(interval);
  }, []);

  // 3. Salvar alterações locais no Drive
  const saveDataToDrive = async (updatedState: MecanicaflowData) => {
    const config = getDriveConfig();
    setIsConfigured(Boolean(config.webappUrl && config.autoSync));
    if (config.webappUrl && config.autoSync && !config.isReadOnly) {
      setSyncState('syncing');
      try {
        const result = await pushToGoogleDrive(config.webappUrl, updatedState);
        if (result.mergedData) {
          const merged = smartMergeMultiUser(updatedState, result.mergedData as Record<string, unknown>);
          onDataLoaded(merged);
        }
        setSyncState('synced');
        setLastSyncTime(new Date());
        triggerJustSyncedEffect();
      } catch {
        setSyncState('error');
      }
    }
  };

  // 4. Auto-Push quando o estado local é alterado pelo usuário (Debounce 2.5s)
  const saveTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const isFirstRender = useRef(true);

  useEffect(() => {
    if (isFirstRender.current) {
      isFirstRender.current = false;
      return;
    }

    const config = getDriveConfig();
    if (!config.webappUrl || !config.autoSync || config.isReadOnly) return;

    const currentJson = JSON.stringify(currentState);
    if (currentJson === lastStateJsonRef.current) return;

    if (saveTimeoutRef.current) {
      clearTimeout(saveTimeoutRef.current);
    }

    saveTimeoutRef.current = setTimeout(() => {
      lastStateJsonRef.current = currentJson;
      saveDataToDrive(currentState);
    }, 2500);

    return () => {
      if (saveTimeoutRef.current) clearTimeout(saveTimeoutRef.current);
    };
  }, [currentState]);

  return { 
    syncState, 
    lastSyncTime, 
    justSynced, 
    isConfigured, 
    forceSync: fetchLatest, 
    saveDataToDrive 
  };
}
