"use client";

import { useState, useEffect } from 'react';
import { Download, X, Smartphone, Monitor } from 'lucide-react';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

export function PWAInstallPrompt() {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [showPrompt, setShowPrompt] = useState(false);

  useEffect(() => {
    const handler = (e: Event) => {
      // Impede o mini-infobar padrão do Chrome no mobile
      e.preventDefault();
      // Guarda o evento para disparar depois
      setDeferredPrompt(e as BeforeInstallPromptEvent);
      // Mostra nosso popup customizado
      setShowPrompt(true);
    };

    window.addEventListener('beforeinstallprompt', handler);

    return () => window.removeEventListener('beforeinstallprompt', handler);
  }, []);

  const handleInstall = async () => {
    if (!deferredPrompt) return;

    // Mostra o prompt nativo
    deferredPrompt.prompt();

    // Espera a escolha do usuário
    const { outcome } = await deferredPrompt.userChoice;
    console.log(`Usuário escolheu: ${outcome}`);

    // Limpa o prompt
    setDeferredPrompt(null);
    setShowPrompt(false);
  };

  if (!showPrompt) return null;

  return (
    <div className="fixed bottom-6 left-6 right-6 z-[100] sm:left-auto sm:w-96 animate-in slide-in-from-bottom-8 duration-500">
      <div className="bg-card border-2 border-primary/20 rounded-[2rem] shadow-2xl p-6 relative overflow-hidden">
        {/* Efeito de brilho */}
        <div className="absolute -right-4 -top-4 w-24 h-24 bg-primary/10 rounded-full blur-2xl" />
        
        <button 
          onClick={() => setShowPrompt(false)}
          className="absolute top-4 right-4 p-1 hover:bg-secondary rounded-full text-muted-foreground transition-colors"
        >
          <X className="w-4 h-4" />
        </button>

        <div className="flex items-start gap-4">
          <div className="w-12 h-12 rounded-2xl bg-primary flex items-center justify-center text-white shadow-lg shadow-primary/20 flex-shrink-0">
            <Download className="w-6 h-6" />
          </div>
          <div className="flex-1 pr-6">
            <h3 className="text-sm font-black text-foreground leading-tight">Instalar CARCONTROL</h3>
            <p className="text-[11px] text-muted-foreground mt-1 leading-relaxed">
              Acesse o sistema mais rápido e use como um aplicativo nativo no seu dispositivo.
            </p>
          </div>
        </div>

        <div className="mt-6 flex gap-3">
          <button 
            onClick={() => setShowPrompt(false)}
            className="flex-1 py-3 bg-secondary text-muted-foreground rounded-xl text-xs font-bold hover:text-foreground transition-colors"
          >
            AGORA NÃO
          </button>
          <button 
            onClick={handleInstall}
            className="flex-1 py-3 bg-primary text-white rounded-xl text-xs font-black shadow-lg shadow-primary/20 hover:scale-[1.02] active:scale-95 transition-all flex items-center justify-center gap-2"
          >
            INSTALAR APP
          </button>
        </div>
      </div>
    </div>
  );
}