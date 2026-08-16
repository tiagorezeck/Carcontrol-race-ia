import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { 
  Plus, Flag, LayoutGrid, List, 
  Volume2, VolumeX, Maximize2, Search, Sun, Moon, X
} from 'lucide-react';
import { ActiveTab } from '@/types/cometRace';
import { NotificationBell } from '@/components/layout/NotificationBell';
import { cometAudio } from '@/utils/cometAudio';

interface CometHeaderProps {
  activeTab: ActiveTab;
  setActiveTab: (tab: ActiveTab) => void;
  onOpenNewVehicleModal: () => void;
  searchTerm: string;
  setSearchTerm: (term: string) => void;
  soundEnabled: boolean;
  setSoundEnabled: (sound: boolean) => void;
  isLightMode: boolean;
  setIsLightMode: (mode: boolean) => void;
}

export const CometHeader: React.FC<CometHeaderProps> = ({
  activeTab,
  setActiveTab,
  onOpenNewVehicleModal,
  searchTerm,
  setSearchTerm,
  soundEnabled,
  setSoundEnabled,
  isLightMode,
  setIsLightMode,
}) => {
  const navigate = useNavigate();
  const [timeStr, setTimeStr] = useState('');

  useEffect(() => {
    const updateTime = () => {
      const now = new Date();
      const options: Intl.DateTimeFormatOptions = {
        weekday: 'short',
        day: '2-digit',
        month: 'short',
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
        hour12: false
      };
      const formatted = now.toLocaleDateString('pt-BR', options);
      setTimeStr(formatted);
    };

    updateTime();
    const interval = setInterval(updateTime, 1000);
    return () => clearInterval(interval);
  }, []);

  const toggleFullscreen = () => {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen().catch(() => {});
    } else {
      if (document.exitFullscreen) {
        document.exitFullscreen().catch(() => {});
      }
    }
  };

  return (
    <header className={`sticky top-0 z-50 w-full shrink-0 min-h-[52px] px-3 py-2 border-b flex flex-nowrap items-center justify-between gap-2.5 text-xs select-none shadow-xl overflow-x-auto whitespace-nowrap transition-colors duration-200 ${
      isLightMode 
        ? 'bg-white border-slate-200 text-slate-800' 
        : 'bg-[#090d16] border-slate-800 text-slate-100'
    }`}>
      {/* 1. Left Group: Brand, Live Clock, Search Bar */}
      <div className="flex items-center gap-2 shrink-0">
        {/* Brand */}
        <div className="p-1.5 bg-gradient-to-r from-orange-500 to-amber-500 text-slate-950 rounded-lg shadow flex items-center justify-center shrink-0">
          <Flag className="w-3.5 h-3.5 fill-slate-950 stroke-none" />
        </div>
        <div className="flex items-center gap-1 shrink-0">
          <span className={`font-black text-xs sm:text-sm tracking-wider italic ${isLightMode ? 'text-slate-900' : 'text-white'}`}>
            COMET
          </span>
          <span className="bg-amber-500/20 text-amber-500 border border-amber-500/50 text-[9px] font-black px-1.5 py-0.5 rounded tracking-wider uppercase">
            RACE CONTROL™
          </span>
        </div>

        {/* Live Clock Pill */}
        <div className={`flex items-center gap-1.5 border px-2.5 py-1 rounded-lg text-xs font-mono tracking-wide shadow-inner shrink-0 ${
          isLightMode 
            ? 'bg-slate-100 border-slate-300 text-amber-700' 
            : 'bg-[#101524] border-slate-800 text-amber-400'
        }`}>
          <div className="w-2 h-2 rounded-full bg-amber-500 animate-ping" />
          <span>{timeStr || 'seg., 10 de ago. 20:30:19'}</span>
        </div>

        {/* Search Bar */}
        <div className="relative w-36 sm:w-44 lg:w-52 shrink-0">
          <Search className={`w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 ${isLightMode ? 'text-slate-500' : 'text-slate-400'}`} />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Pesquisar placa..."
            className={`w-full border text-xs rounded-lg pl-8 pr-2.5 py-1.5 focus:outline-none transition-colors ${
              isLightMode
                ? 'bg-slate-100 border-slate-300 text-slate-800 placeholder-slate-400 focus:border-amber-500'
                : 'bg-[#101524] border-slate-800 text-slate-100 placeholder-slate-500 focus:border-amber-500'
            }`}
          />
        </div>
      </div>

      {/* 2. Right Group: Novo Veículo, Tabs (Race Control, Kanban, Lista), Sino, Som, Tema, Fullscreen, Fechar */}
      <div className="flex items-center gap-2 shrink-0">
        {/* + Novo Veículo */}
        <button
          onClick={onOpenNewVehicleModal}
          className="flex items-center gap-1.5 bg-gradient-to-r from-orange-500 to-amber-500 text-slate-950 hover:from-orange-400 hover:to-amber-400 font-black text-xs px-3 py-1.5 rounded-lg shadow transition-all active:scale-95 shrink-0"
        >
          <Plus className="w-3.5 h-3.5 stroke-[3]" />
          <span>Novo Veículo</span>
        </button>

        {/* View Switcher Tabs: Race Control | Kanban | Lista */}
        <div className={`flex items-center border p-0.5 rounded-lg shrink-0 ${
          isLightMode ? 'bg-slate-100 border-slate-300' : 'bg-[#101524] border-slate-800'
        }`}>
          <button
            onClick={() => setActiveTab('race-control')}
            className={`flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-bold transition-all ${
              activeTab === 'race-control'
                ? 'bg-gradient-to-r from-orange-500 to-amber-500 text-slate-950 shadow'
                : isLightMode ? 'text-slate-600 hover:text-slate-900' : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <Flag className="w-3.5 h-3.5" />
            <span>Race Control</span>
          </button>
          <button
            onClick={() => setActiveTab('kanban')}
            className={`flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-bold transition-all ${
              activeTab === 'kanban'
                ? 'bg-gradient-to-r from-orange-500 to-amber-500 text-slate-950 shadow'
                : isLightMode ? 'text-slate-600 hover:text-slate-900' : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <LayoutGrid className="w-3.5 h-3.5" />
            <span>Kanban</span>
          </button>
          <button
            onClick={() => setActiveTab('flow-platform')}
            className={`flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-bold transition-all ${
              activeTab === 'flow-platform'
                ? 'bg-gradient-to-r from-orange-500 to-amber-500 text-slate-950 shadow'
                : isLightMode ? 'text-slate-600 hover:text-slate-900' : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <List className="w-3.5 h-3.5" />
            <span>Lista</span>
          </button>
        </div>

        {/* Notification Bell (Sino de Notificações) */}
        <div className="flex items-center shrink-0">
          <NotificationBell />
        </div>

        {/* Audio Mute/Unmute */}
        <button
          onClick={() => {
            const nextVal = !soundEnabled;
            setSoundEnabled(nextVal);
            cometAudio.setMuted(!nextVal);
            if (nextVal) {
              cometAudio.playEngineRev();
            }
          }}
          className={`p-1.5 border rounded-lg transition-colors shrink-0 ${
            isLightMode
              ? 'bg-slate-100 border-slate-300 hover:border-slate-400 text-slate-700'
              : 'bg-[#101524] border-slate-800 hover:border-slate-700 text-slate-300 hover:text-white'
          }`}
          title={soundEnabled ? 'Som ativado' : 'Som mutado'}
        >
          {soundEnabled ? (
            <Volume2 className="w-4 h-4 text-amber-500" />
          ) : (
            <VolumeX className="w-4 h-4 text-slate-400" />
          )}
        </button>

        {/* Light / Dark Mode */}
        <button
          onClick={() => setIsLightMode(!isLightMode)}
          className={`p-1.5 border rounded-lg transition-all flex items-center gap-1 text-xs font-bold shrink-0 ${
            isLightMode
              ? 'bg-amber-100 border-amber-300 text-amber-800 hover:bg-amber-200'
              : 'bg-[#101524] border-slate-800 text-slate-300 hover:text-amber-400'
          }`}
          title={isLightMode ? 'Alternar para Modo Escuro' : 'Alternar para Modo Claro'}
        >
          {isLightMode ? (
            <Moon className="w-4 h-4 text-indigo-600" />
          ) : (
            <Sun className="w-4 h-4 text-amber-400" />
          )}
        </button>

        {/* Fullscreen */}
        <button
          onClick={toggleFullscreen}
          className={`p-1.5 border rounded-lg transition-colors shrink-0 ${
            isLightMode
              ? 'bg-slate-100 border-slate-300 hover:border-slate-400 text-slate-700'
              : 'bg-[#101524] border-slate-800 hover:border-slate-700 text-slate-300 hover:text-white'
          }`}
          title="Tela Cheia"
        >
          <Maximize2 className="w-4 h-4" />
        </button>

        {/* Voltar / Fechar */}
        <button
          onClick={() => navigate('/')}
          className="p-1.5 bg-red-500/10 hover:bg-red-500/20 text-red-500 border border-red-500/30 rounded-lg transition-all shrink-0"
          title="Fechar e voltar ao sistema"
        >
          <X className="w-4 h-4" />
        </button>
      </div>
    </header>
  );
};

