import { useEffect, useRef, useState } from 'react';
import { Platform } from 'react-native';

// Free speech-to-text using the browser's built-in recogniser (Safari, Chrome, Edge).
// No account, no key, no cost. On the native app builds this reports `supported: false`
// and the mic button is hidden; the keyboard's own mic still works there.

type Rec = {
  lang: string; continuous: boolean; interimResults: boolean;
  start(): void; stop(): void; abort(): void;
  onresult: ((e: any) => void) | null; onerror: ((e: any) => void) | null; onend: (() => void) | null;
};

function recogniser(): (new () => Rec) | null {
  if (Platform.OS !== 'web' || typeof window === 'undefined') return null;
  const w = window as any;
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

/**
 * `onPhrase` gets each finished phrase (the recogniser closes one at every pause).
 * `live` is the words heard so far in the current phrase, for showing as you speak.
 */
export function useDictation(onPhrase: (text: string) => void) {
  const Ctor = recogniser();
  const rec = useRef<Rec | null>(null);
  const cb = useRef(onPhrase);
  cb.current = onPhrase;
  const [on, setOn] = useState(false);
  const [live, setLive] = useState('');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => () => rec.current?.abort(), []);

  const start = () => {
    if (!Ctor || rec.current) return;
    const r = new Ctor();
    r.lang = (typeof navigator !== 'undefined' && navigator.language) || 'en-US';
    r.continuous = true;
    r.interimResults = true;
    const done = new Set<number>(); // Safari can resend a finished result; only use each once.
    r.onresult = (e) => {
      let interim = '';
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const res = e.results[i], text = res[0]?.transcript ?? '';
        if (res.isFinal) { if (!done.has(i)) { done.add(i); if (text.trim()) cb.current(text); } }
        else interim += text;
      }
      setLive(interim.trim());
    };
    r.onerror = (e) => {
      const code = e?.error;
      if (code === 'not-allowed' || code === 'service-not-allowed') setError('Microphone is blocked. Allow it for this site in your browser settings.');
      else if (code === 'no-speech') setError("Didn't hear anything. Tap the mic and try again.");
      else if (code !== 'aborted') setError('Voice input stopped. Tap the mic to try again.');
    };
    r.onend = () => { rec.current = null; setOn(false); setLive(''); };
    setError(null);
    try { r.start(); rec.current = r; setOn(true); } catch { setError('Voice input is not available here.'); }
  };
  const stop = () => rec.current?.stop();

  return { supported: !!Ctor, on, live, error, start, stop, toggle: () => (on ? stop() : start()) };
}
