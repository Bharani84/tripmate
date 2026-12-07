import { useEffect, useState } from 'react';
/** Current time, refreshed every 30 seconds so "in 52 min" counts down. */
export function useNow() {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => { const t = setInterval(() => setNow(new Date()), 30000); return () => clearInterval(t); }, []);
  return now;
}
