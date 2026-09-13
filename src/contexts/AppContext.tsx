"use client";

import React, { createContext, useContext, useState, ReactNode, useEffect, useCallback, useRef } from 'react';
import type { MecanicaflowData, OrdemServico, StatusHistoryEntry, TipoTempoAudit } from '@/types/mecanicaflow';
import { ensureLatestAIModels } from '@/types/mecanicaflow';
import { initialData as sampleData } from '@/data/sampleData';
import { calculateOSDeadlineStats } from '@/lib/deadlineUtils';
import { getOverdueTasksAndParts } from '@/lib/overdueTaskManager';
import { playNotificationChime } from '@/lib/soundUtils';
import { sendSystemNotification } from '@/lib/systemNotifications';
import { useDriveAutoSync } from '@/hooks/useDriveAutoSync';
import { ensureYearlyRecurrences } from '@/utils/financialDates';
import { sanitizeAndMigrateOSNumbers, formatOSNumber } from '@/utils/osNumber';
import { auditAndSanitizeSystemData } from '@/utils/dataStandardizationEngine';
import { toast } from 'sonner';
import { differenceInMinutes, parseISO } from 'date-fns';

interface AppContextType {
  data: MecanicaflowData;
  setData: React.Dispatch<React.SetStateAction<MecanicaflowData>>;
  resetData: () => void;
  updateOSStatus: (osId: string, newStatusId: string, relato?: string) => void;
  setIntervaloNotificacaoAtrasos: (minutos: number) => void;
  syncState: 'synced' | 'syncing' | 'offline' | 'error';
  lastSyncTime: Date | null;
  justSynced: boolean;
  isDriveConfigured: boolean;
  forceSync: () => Promise<void>;
}

const AppContext = createContext<AppContextType | undefined>(undefined);

const STORAGE_KEY = 'mecanicaflow_data';

export function AppProvider({ children }: { children: ReactNode }) {
  const [data, setData] = useState<MecanicaflowData>(() => {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (stored) {
      try {
        const parsed = JSON.parse(stored);
        const rawOSList = Array.isArray(parsed.ordensServico) ? parsed.ordensServico : (sampleData.ordensServico || []);
        const sanitizedOSList = sanitizeAndMigrateOSNumbers(rawOSList);

        const combinedData: MecanicaflowData = {
          ...sampleData,
          ...parsed,
          vendas: Array.isArray(parsed.vendas) ? parsed.vendas : (sampleData.vendas || []),
          despesas: Array.isArray(parsed.despesas) ? parsed.despesas : (sampleData.despesas || []),
          movimentacoesCaixa: Array.isArray(parsed.movimentacoesCaixa) ? parsed.movimentacoesCaixa : (sampleData.movimentacoesCaixa || []),
          contasBancarias: Array.isArray(parsed.contasBancarias) ? parsed.contasBancarias : (sampleData.contasBancarias || []),
          planoContas: Array.isArray(parsed.planoContas) ? parsed.planoContas : (sampleData.planoContas || []),
          produtos: Array.isArray(parsed.produtos) ? parsed.produtos : (sampleData.produtos || []),
          servicos: Array.isArray(parsed.servicos) ? parsed.servicos : (sampleData.servicos || []),
          ordensServico: sanitizedOSList,
          clientes: Array.isArray(parsed.clientes) ? parsed.clientes : (sampleData.clientes || []),
          veiculos: Array.isArray(parsed.veiculos) ? parsed.veiculos : (sampleData.veiculos || []),
          fornecedores: Array.isArray(parsed.fornecedores) ? parsed.fornecedores : (sampleData.fornecedores || []),
          favorecidos: Array.isArray(parsed.favorecidos) && parsed.favorecidos.length > 0 
            ? parsed.favorecidos 
            : (Array.isArray(parsed.destinatarios) && parsed.destinatarios.length > 0 ? parsed.destinatarios : (sampleData.favorecidos || [])),
          destinatarios: Array.isArray(parsed.favorecidos) && parsed.favorecidos.length > 0 
            ? parsed.favorecidos 
            : (Array.isArray(parsed.destinatarios) && parsed.destinatarios.length > 0 ? parsed.destinatarios : (sampleData.destinatarios || [])),
          compras: Array.isArray(parsed.compras) ? parsed.compras : (sampleData.compras || []),
          usuarios: Array.isArray(parsed.usuarios) ? parsed.usuarios : (sampleData.usuarios || []),
          tarefas: Array.isArray(parsed.tarefas) ? parsed.tarefas : (sampleData.tarefas || []),
          oportunidadesCRM: Array.isArray(parsed.oportunidadesCRM) ? parsed.oportunidadesCRM : (sampleData.oportunidadesCRM || []),
          comissoesVendedores: Array.isArray(parsed.comissoesVendedores) ? parsed.comissoesVendedores : (sampleData.comissoesVendedores || []),
          campanhasMarketing: Array.isArray(parsed.campanhasMarketing) ? parsed.campanhasMarketing : (sampleData.campanhasMarketing || []),
          linksMarketing: Array.isArray(parsed.linksMarketing) ? parsed.linksMarketing : (sampleData.linksMarketing || []),
          sugestoesIAMarketing: Array.isArray(parsed.sugestoesIAMarketing) ? parsed.sugestoesIAMarketing : (sampleData.sugestoesIAMarketing || []),
          cotacoesAvulsas: Array.isArray(parsed.cotacoesAvulsas) ? parsed.cotacoesAvulsas : (sampleData.cotacoesAvulsas || []),
          contadorCotacaoAvulsa: typeof parsed.contadorCotacaoAvulsa === 'number' ? parsed.contadorCotacaoAvulsa : 0,
          oficinaConfig: {
            ...sampleData.oficinaConfig,
            ...(parsed.oficinaConfig || {}),
            aiModels: ensureLatestAIModels(parsed.oficinaConfig?.aiModels || sampleData.oficinaConfig?.aiModels)
          },
          configuracoesInterface: {
            atalhosCabecalho: parsed.configuracoesInterface?.atalhosCabecalho || sampleData.configuracoesInterface.atalhosCabecalho,
            modulosAtivos: parsed.configuracoesInterface?.modulosAtivos?.length 
              ? (parsed.configuracoesInterface.modulosAtivos.includes('marketing') 
                  ? parsed.configuracoesInterface.modulosAtivos 
                  : [...parsed.configuracoesInterface.modulosAtivos, 'marketing'])
              : sampleData.configuracoesInterface.modulosAtivos
          }
        };

        const audited = auditAndSanitizeSystemData(combinedData);
        return audited.sanitizedData;
      } catch (e) {
        console.error("Erro ao carregar dados do localStorage", e);
        return auditAndSanitizeSystemData(sampleData).sanitizedData;
      }
    }
    return auditAndSanitizeSystemData(sampleData).sanitizedData;
  });

  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  }, [data]);

  // Garante a provisão das recorrencias anuais
  useEffect(() => {
    setData(prev => {
      const updated = ensureYearlyRecurrences(prev);
      return updated === prev ? prev : updated;
    });
  }, []);

  // Sincronização em tempo real Multi-Usuário no Google Drive
  const { syncState, lastSyncTime, justSynced, isDriveConfigured, forceSync } = useDriveAutoSync(data, setData);

  const updateOSStatus = useCallback((osId: string, newStatusId: string, relato?: string) => {
    setData(prev => {
      const osIndex = prev.ordensServico.findIndex(o => o.id === osId);
      if (osIndex === -1) return prev;

      const now = new Date().toISOString();
      const currentOS = prev.ordensServico[osIndex];
      const oldStatusId = currentOS.statusId;

      if (oldStatusId === newStatusId) return prev;

      // 1. Classificação do Tipo de Tempo
      const getTipoTempo = (sid: string): TipoTempoAudit => {
        if (sid === 'wf_execucao' || sid === 'wf_testes') return 'andamento';
        if (sid === 'wf_finalizado' || sid === 'st6') return 'concluido';
        return 'parado';
      };

      const tipoNovo = getTipoTempo(newStatusId);

      // 2. Atualizar histórico e encerrar etapa anterior
      const updatedHistory: StatusHistoryEntry[] = [...(currentOS.historicoStatus || [])];
      
      if (updatedHistory.length > 0) {
        const lastIndex = updatedHistory.length - 1;
        const lastEntry = updatedHistory[lastIndex];
        
        // Calcula quanto tempo ficou no status que está saindo
        const minSpent = differenceInMinutes(new Date(now), parseISO(lastEntry.data));
        
        updatedHistory[lastIndex] = {
          ...lastEntry,
          dataFim: now,
          tempoPermanenciaMinutos: minSpent
        };
      }

      // Adiciona a nova entrada com o relato do mecânico
      updatedHistory.push({
        statusId: newStatusId,
        data: now,
        tipoTempo: tipoNovo,
        relato: relato || (updatedHistory.length === 0 ? 'Abertura da OS' : undefined)
      });

      // 3. Lógica de Tempos Reais e Timer de Mão de Obra
      let dataInicioReal = currentOS.dataInicioReal;
      let dataFimReal = currentOS.dataFimReal;
      let tempoDecorrido = currentOS.tempoDecorrido;

      // Se o status anterior era "Andamento", somamos o tempo ao total acumulado de mão de obra
      const lastEntryBefore = updatedHistory[updatedHistory.length - 2];
      if (lastEntryBefore && lastEntryBefore.tipoTempo === 'andamento') {
        tempoDecorrido += lastEntryBefore.tempoPermanenciaMinutos || 0;
      }

      if (tipoNovo === 'andamento' && !dataInicioReal) {
        dataInicioReal = now;
      }

      if (tipoNovo === 'concluido') {
        dataFimReal = now;
      }

      // Resolve any pending blocks when status changes
      let updatedBloqueios = currentOS.bloqueios;
      if (currentOS.bloqueios && currentOS.bloqueios.some(b => !b.resolvido)) {
        updatedBloqueios = currentOS.bloqueios.map(b => b.resolvido ? b : {
          ...b,
          resolvido: true,
          dataResolucao: now,
          observacaoResolucao: relato || 'Liberado automaticamente ao mover estágio'
        });
      }

      const updatedOS: OrdemServico = {
        ...currentOS,
        statusId: newStatusId,
        historicoStatus: updatedHistory,
        bloqueios: updatedBloqueios,
        dataInicioReal,
        dataFimReal,
        tempoDecorrido,
        timerAtivo: tipoNovo === 'andamento',
        dataFinalizacao: tipoNovo === 'concluido' ? now : currentOS.dataFinalizacao
      };

      const newOSList = [...prev.ordensServico];
      newOSList[osIndex] = updatedOS;

      return { ...prev, ordensServico: newOSList };
    });
  }, []);

  const lastRecurrenceAlertRef = useRef<number>(Date.now());

  const setIntervaloNotificacaoAtrasos = useCallback((minutos: number) => {
    setData(prev => ({
      ...prev,
      oficinaConfig: {
        ...prev.oficinaConfig,
        intervaloNotificacaoAtrasosMinutos: minutos,
        notificacaoAtrasosAtiva: minutos > 0
      }
    }));
    if (minutos > 0) {
      toast.success(`⚡ Alerta Recorrente configurado para repetir a cada ${minutos} minutos!`);
    } else {
      toast.info("Alertas de atrasos recorrentes desativados.");
    }
  }, []);

  useEffect(() => {
    const interval = setInterval(() => {
      setData(prev => {
        let mudou = false;
        const novasOS = prev.ordensServico.map(os => {
          if (os.statusId === 'wf_finalizado' || os.statusId === 'st6' || os.statusId === 'wf_cancelado') return os;

          const stats = calculateOSDeadlineStats(os);
          if (!stats) return os;

          const update = { ...os };

          if (stats.status === 'atencao' && !os.notificado70) {
            const formattedOS = formatOSNumber(os.numero);
            toast.warning(`SLA 70%: OS #${formattedOS} próxima do prazo!`, {
              description: `Faltam ${stats.minutosRestantes} min.`,
              duration: 8000,
            });
            sendSystemNotification({
              title: `⚠️ SLA CRÍTICO: OS #${formattedOS}`,
              body: `Faltam apenas ${stats.minutosRestantes} minutos para o término do prazo!`,
              tag: `sla-70-${os.id}`,
              dataUrl: `/checkin?os=${os.id}`
            });
            update.notificado70 = true;
            mudou = true;
          }

          if (stats.status === 'vencido' && !os.notificado100) {
            const formattedOS = formatOSNumber(os.numero);
            toast.error(`SLA VENCIDO: OS #${formattedOS} está atrasada!`, {
              duration: 10000,
            });
            sendSystemNotification({
              title: `🚨 SLA VENCIDO: OS #${formattedOS}`,
              body: `O prazo de entrega da OS #${formattedOS} expirou!`,
              tag: `sla-100-${os.id}`,
              dataUrl: `/checkin?os=${os.id}`
            });
            update.notificado100 = true;
            mudou = true;
          }

          return mudou ? update : os;
        });

        if (mudou) return { ...prev, ordensServico: novasOS };
        return prev;
      });

      // --- VERIFICAÇÃO RECORRENTE DE TAREFAS / PEÇAS ATRASADAS ---
      const config = data.oficinaConfig || {};
      const intervalMinutos = config.intervaloNotificacaoAtrasosMinutos ?? 10; // Padrão: 10 minutos
      const estaAtivo = config.notificacaoAtrasosAtiva !== false && intervalMinutos > 0;

      if (estaAtivo) {
        const agoraMs = Date.now();
        const decorridoMin = (agoraMs - lastRecurrenceAlertRef.current) / (1000 * 60);

        if (decorridoMin >= intervalMinutos) {
          const atrasos = getOverdueTasksAndParts(data);
          if (atrasos.length > 0) {
            lastRecurrenceAlertRef.current = agoraMs;
            const pecasCount = atrasos.filter(a => a.categoria === 'pedir_peca').length;

            playNotificationChime();

            const msgDestaque = pecasCount > 0 
              ? `Existem ${atrasos.length} pendência(s) na agenda, incluindo ${pecasCount} peça(s) a pedir!` 
              : `Existem ${atrasos.length} tarefa(s) ou agendamento(s) em atraso!`;

            toast.warning(`🚨 LEMBRETE RECORRENTE (${intervalMinutos} min)`, {
              description: `${msgDestaque} Não deixe de conferir na Agenda de Tarefas.`,
              duration: 12000,
            });

            sendSystemNotification({
              title: `🚨 LEMBRETE RECORRENTE (${intervalMinutos} min)`,
              body: msgDestaque,
              tag: 'lembrete-recorrente',
              dataUrl: '/agenda'
            });
          }
        }
      }
    }, 30000); // Executa checagem a cada 30 segundos

    return () => clearInterval(interval);
  }, [data]);

  const resetData = () => {
    if (confirm("Isso apagará TODOS os dados permanentemente. Continuar?")) {
      localStorage.removeItem(STORAGE_KEY);
      setData(sampleData);
      window.location.reload();
    }
  };

  return (
    <AppContext.Provider value={{ 
      data, 
      setData, 
      resetData, 
      updateOSStatus, 
      setIntervaloNotificacaoAtrasos,
      syncState,
      lastSyncTime,
      justSynced,
      isDriveConfigured,
      forceSync
    }}>
      {children}
    </AppContext.Provider>
  );
}

export function useApp() {
  const context = useContext(AppContext);
  if (context === undefined) {
    throw new Error('useApp must be used within an AppProvider');
  }
  return context;
}