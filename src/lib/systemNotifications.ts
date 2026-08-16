/**
 * Sistema de Notificações do Navegador / Sistema e Badge do Ícone (Soluções 2 e 3)
 */

export function isNotificationSupported(): boolean {
  return typeof window !== 'undefined' && 'Notification' in window;
}

export function getNotificationPermission(): NotificationPermission | 'unsupported' {
  if (!isNotificationSupported()) return 'unsupported';
  return Notification.permission;
}

export async function requestNotificationPermission(): Promise<NotificationPermission | 'unsupported'> {
  if (!isNotificationSupported()) return 'unsupported';
  try {
    const permission = await Notification.requestPermission();
    if (permission === 'granted') {
      sendSystemNotification({
        title: '🔔 Notificações Ativadas!',
        body: 'Você receberá alertas de atrasos, SLA e lembretes diretamente na tela do seu dispositivo.',
        tag: 'boas-vindas',
      });
    }
    return permission;
  } catch (e) {
    console.error('Erro ao solicitar permissão de notificação:', e);
    return Notification.permission;
  }
}

export async function sendSystemNotification({
  title,
  body,
  tag,
  dataUrl,
}: {
  title: string;
  body: string;
  tag?: string;
  dataUrl?: string;
}): Promise<boolean> {
  if (!isNotificationSupported()) return false;
  if (Notification.permission !== 'granted') return false;

  try {
    // 1. Tentar enviar via Service Worker (Melhor para celular / PWA / tela de bloqueio)
    if ('serviceWorker' in navigator) {
      const reg = await navigator.serviceWorker.getRegistration();
      if (reg && reg.showNotification) {
        await reg.showNotification(title, {
          body,
          icon: '/favicon.svg',
          badge: '/favicon.svg',
          tag: tag || 'mecanicaflow-notif',
          data: { url: dataUrl || '/' },
          vibrate: [200, 100, 200, 100, 200],
          renotify: true,
        } as NotificationOptions);
        return true;
      }
    }

    // 2. Fallback para objeto Notification nativo da janela
    const notif = new Notification(title, {
      body,
      icon: '/favicon.svg',
      tag: tag || 'mecanicaflow-notif',
      data: { url: dataUrl || '/' },
    });

    notif.onclick = () => {
      window.focus();
      if (dataUrl) {
        window.location.hash = dataUrl;
      }
      notif.close();
    };

    return true;
  } catch (e) {
    console.error('Erro ao disparar notificação do sistema:', e);
    return false;
  }
}

interface NavigatorWithBadge extends Navigator {
  setAppBadge?: (count?: number) => Promise<void>;
  clearAppBadge?: () => Promise<void>;
}

/**
 * Atualiza o número no badge do ícone do aplicativo na tela do celular/computador (App Badge API)
 */
export function updateAppBadge(count: number): void {
  if (typeof navigator === 'undefined') return;

  try {
    const nav = navigator as NavigatorWithBadge;
    if (nav.setAppBadge && nav.clearAppBadge) {
      if (count > 0) {
        nav.setAppBadge(count).catch(() => {});
      } else {
        nav.clearAppBadge().catch(() => {});
      }
    }
  } catch (e) {
    // Ignora em plataformas sem suporte à App Badge API
  }
}
