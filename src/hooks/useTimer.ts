import { useEffect, useState, useCallback, useRef } from 'react';

export function useTimer(initialMinutes: number, isActive: boolean) {
  const [seconds, setSeconds] = useState(initialMinutes * 60);
  const prevInitial = useRef(initialMinutes);

  useEffect(() => {
    if (prevInitial.current !== initialMinutes) {
      setSeconds(initialMinutes * 60);
      prevInitial.current = initialMinutes;
    }
  }, [initialMinutes]);

  useEffect(() => {
    if (!isActive) return;
    const interval = setInterval(() => {
      setSeconds(prev => prev + 1);
    }, 1000);
    return () => clearInterval(interval);
  }, [isActive]);

  const minutes = Math.floor(seconds / 60);

  const formatTime = useCallback((totalSec: number) => {
    const h = Math.floor(totalSec / 3600);
    const m = Math.floor((totalSec % 3600) / 60);
    const s = totalSec % 60;
    if (h > 0) return `${h}h${String(m).padStart(2, '0')}m`;
    return `${m}:${String(s).padStart(2, '0')}`;
  }, []);

  return { minutes, seconds, formatted: formatTime(seconds) };
}
