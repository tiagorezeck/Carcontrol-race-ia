import { useState, useEffect } from 'react';

export type DeviceMode = 'mobile' | 'tablet' | 'desktop';
export type DevicePreference = 'auto' | 'mobile' | 'tablet' | 'desktop';

const STORAGE_KEY = 'carcontrol_device_mode_preference';

export function useDeviceMode() {
  const [preference, setPreference] = useState<DevicePreference>(() => {
    return (localStorage.getItem(STORAGE_KEY) as DevicePreference) || 'auto';
  });

  const [windowWidth, setWindowWidth] = useState<number>(() => typeof window !== 'undefined' ? window.innerWidth : 1200);
  const [windowHeight, setWindowHeight] = useState<number>(() => typeof window !== 'undefined' ? window.innerHeight : 800);
  const [isTouchDevice, setIsTouchDevice] = useState<boolean>(false);

  useEffect(() => {
    if (typeof window === 'undefined') return;

    const checkTouch = () => {
      setIsTouchDevice('ontouchstart' in window || navigator.maxTouchPoints > 0);
    };
    checkTouch();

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

  const isLandscape = windowWidth > windowHeight;
  const isMobileScreen = windowWidth < 768;
  const isTabletScreen = windowWidth >= 768 && windowWidth <= 1024;
  const isDesktopScreen = windowWidth > 1024;

  const effectiveMode: DeviceMode = preference !== 'auto' 
    ? preference 
    : isMobileScreen 
      ? 'mobile' 
      : isTabletScreen 
        ? 'tablet' 
        : 'desktop';

  const updatePreference = (newPref: DevicePreference) => {
    setPreference(newPref);
    localStorage.setItem(STORAGE_KEY, newPref);
  };

  return {
    mode: effectiveMode,
    isMobile: effectiveMode === 'mobile',
    isTablet: effectiveMode === 'tablet',
    isDesktop: effectiveMode === 'desktop',
    isMobileOrTablet: effectiveMode === 'mobile' || effectiveMode === 'tablet',
    isLandscape,
    isTouchDevice,
    preference,
    setPreference: updatePreference,
    windowWidth,
    windowHeight
  };
}
