import { useState, useEffect, useCallback } from 'react';
import type { MecanicaFlowData } from '@/types/mecanicaflow';
import { initialData } from '@/data/sampleData';

const STORAGE_KEY = 'mecanicaflow_data';

export function useLocalStorage() {
  const [data, setData] = useState<MecanicaFlowData>(() => {
    try {
      const stored = localStorage.getItem(STORAGE_KEY);
      if (stored) {
        const parsed = JSON.parse(stored);
        // Merge with initialData to fill missing keys from newer versions
        return { ...initialData, ...parsed };
      }
    } catch (e) {
      console.error('Erro ao carregar dados:', e);
    }
    return initialData;
  });

  // Auto-save
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
    } catch (e) {
      console.error('Erro ao salvar dados:', e);
    }
  }, [data]);

  const exportBackup = useCallback(() => {
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `mecanicaflow_backup_${new Date().toISOString().split('T')[0]}.json`;
    a.click();
    URL.revokeObjectURL(url);
    setData(prev => ({ ...prev, ultimoBackup: new Date().toISOString() }));
  }, [data]);

  const importBackup = useCallback((file: File) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        const imported = JSON.parse(e.target?.result as string) as MecanicaFlowData;
        if (imported.versao) {
          setData(imported);
        }
      } catch (err) {
        console.error('Arquivo inválido:', err);
      }
    };
    reader.readAsText(file);
  }, []);

  const resetData = useCallback(() => {
    setData(initialData);
  }, []);

  return { data, setData, exportBackup, importBackup, resetData };
}
