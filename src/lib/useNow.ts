import { useEffect, useState } from 'react';
import { Platform } from 'react-native';

/**
 * Current time, so "in 5 min" counts down. It flips right as each minute starts, and again the moment
 * the app comes back on screen: phones pause timers in the background, so without that the screen
 * could show the minute from before the phone was locked (e.g. "in 1 min" for a reminder already gone).
 */
export function useNow() {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    let t: ReturnType<typeof setTimeout>;
    const tick = () => {
      clearTimeout(t);
      const d = new Date();
      setNow(d);
      t = setTimeout(tick, 60000 - (d.getSeconds() * 1000 + d.getMilliseconds()) + 50);
    };
    tick();
    const web = Platform.OS === 'web' && typeof document !== 'undefined';
    const back = () => { if (!web || document.visibilityState === 'visible') tick(); };
    if (web) {
      document.addEventListener('visibilitychange', back);
      window.addEventListener('focus', back);
      window.addEventListener('pageshow', back);
    }
    return () => {
      clearTimeout(t);
      if (web) {
        document.removeEventListener('visibilitychange', back);
        window.removeEventListener('focus', back);
        window.removeEventListener('pageshow', back);
      }
    };
  }, []);
  return now;
}
