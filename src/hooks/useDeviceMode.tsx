import { useState, useEffect } from 'react';

export type TabletViewMode = 'normal' | 'mobile';
export type EffectiveDeviceMode = 'mobile' | 'tablet' | 'desktop';

export function useDeviceMode() {
  const [windowWidth, setWindowWidth] = useState<number>(() => typeof window !== 'undefined' ? window.innerWidth : 1200);
  const [windowHeight, setWindowHeight] = useState<number>(() => typeof window !== 'undefined' ? window.innerHeight : 800);
  
  const [tabletMode, setTabletMode] = useState<TabletViewMode>(() => {
    if (typeof window === 'undefined') return 'mobile';
    const saved = localStorage.getItem('carcontrol_tablet_mode');
    return (saved === 'normal' || saved === 'mobile') ? saved : 'mobile';
  });

  useEffect(() => {
    const handleResize = () => {
      setWindowWidth(window.innerWidth);
      setWindowHeight(window.innerHeight);
    };

    window.addEventListener('resize', handleResize);
    window.addEventListener('orientationchange', handleResize);
    return () => {
      window.removeEventListener('resize', handleResize);
      window.removeEventListener('orientationchange', handleResize);
    };
  }, []);

  const isMobile = windowWidth < 768;
  const isTablet = windowWidth >= 768 && windowWidth <= 1024;
  const isDesktop = windowWidth > 1024;
  const isLandscape = windowWidth > windowHeight;

  const setTabletPreference = (mode: TabletViewMode) => {
    setTabletMode(mode);
    localStorage.setItem('carcontrol_tablet_mode', mode);
  };

  const toggleTabletMode = () => {
    const nextMode: TabletViewMode = tabletMode === 'normal' ? 'mobile' : 'normal';
    setTabletPreference(nextMode);
  };

  // Determine if the effective UX should be the mobile layout
  const isEffectiveMobile = isMobile || (isTablet && tabletMode === 'mobile');

  return {
    windowWidth,
    windowHeight,
    isMobile,
    isTablet,
    isDesktop,
    isLandscape,
    tabletMode,
    setTabletPreference,
    toggleTabletMode,
    isEffectiveMobile,
  };
}
