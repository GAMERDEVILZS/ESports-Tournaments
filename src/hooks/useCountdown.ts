import { useEffect, useState } from 'react';

export interface CountdownState {
  hours: number;
  minutes: number;
  seconds: number;
  totalSeconds: number;
  isLive: boolean;
  isUnlockWindow: boolean;
  formatted: string;
}

export function useCountdown(targetTimestamp: number): CountdownState {
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    const timer = window.setInterval(() => {
      setNow(Date.now());
    }, 1000);
    return () => window.clearInterval(timer);
  }, []);

  const diffMs = Math.max(0, targetTimestamp - now);
  const totalSeconds = Math.floor(diffMs / 1000);
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;

  const pad = (n: number) => n.toString().padStart(2, '0');
  const formatted =
    totalSeconds === 0
      ? 'Live Now'
      : hours > 0
      ? `${pad(hours)}h ${pad(minutes)}m ${pad(seconds)}s`
      : `${pad(minutes)}m ${pad(seconds)}s`;

  return {
    hours,
    minutes,
    seconds,
    totalSeconds,
    isLive: totalSeconds === 0,
    isUnlockWindow: totalSeconds <= 15 * 60,
    formatted,
  };
}
