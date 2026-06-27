import { createContext, useContext, useState, useRef, useCallback } from 'react';

const SoundContext = createContext(null);

function createTone(ctx, type, frequency, duration, volume = 0.5) {
  try {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.type = type;
    osc.frequency.setValueAtTime(frequency, ctx.currentTime);
    gain.gain.setValueAtTime(0, ctx.currentTime);
    gain.gain.linearRampToValueAtTime(volume, ctx.currentTime + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + duration);
    osc.start(ctx.currentTime);
    osc.stop(ctx.currentTime + duration + 0.05);
  } catch { /* ignore */ }
}

const SOUNDS = {
  selectDay(ctx, v) {
    createTone(ctx, 'sine', 440, 0.14, v * 0.4);
    setTimeout(() => createTone(ctx, 'sine', 554, 0.12, v * 0.35), 90);
  },
  selectSlot(ctx, v) {
    createTone(ctx, 'sine', 523, 0.10, v * 0.38);
    setTimeout(() => createTone(ctx, 'sine', 659, 0.14, v * 0.42), 70);
  },
  success(ctx, v) {
    [[0, 392], [90, 523], [180, 659]].forEach(([d, f]) =>
      setTimeout(() => createTone(ctx, 'sine', f, 0.20, v * 0.5), d)
    );
  },
  error(ctx, v) {
    createTone(ctx, 'sawtooth', 196, 0.22, v * 0.38);
    setTimeout(() => createTone(ctx, 'sawtooth', 147, 0.18, v * 0.3), 130);
  },
  confirm(ctx, v) {
    [[0, 330], [100, 440], [200, 554], [320, 880]].forEach(([d, f]) =>
      setTimeout(() => createTone(ctx, 'sine', f, 0.18, v * 0.48), d)
    );
  },
};

export function SoundProvider({ children }) {
  const [enabled, setEnabled] = useState(() => {
    try { return JSON.parse(localStorage.getItem('padel_sound') ?? 'true'); }
    catch { return true; }
  });
  const volume = 0.5;
  const audioCtxRef = useRef(null);

  // Ensures AudioContext exists and is running — awaits resume if suspended
  const getResumedCtx = useCallback(async () => {
    if (!audioCtxRef.current) {
      audioCtxRef.current = new (window.AudioContext || window.webkitAudioContext)();
    }
    const ctx = audioCtxRef.current;
    if (ctx.state === 'suspended') {
      await ctx.resume();
    }
    return ctx;
  }, []);

  // play() is async but callers don't need to await it
  const play = useCallback(async (soundName) => {
    if (!enabled) return;
    try {
      const ctx = await getResumedCtx();
      SOUNDS[soundName]?.(ctx, volume);
    } catch { /* AudioContext not supported or blocked */ }
  }, [enabled, volume, getResumedCtx]);

  const toggleSound = () => {
    setEnabled(prev => {
      const next = !prev;
      localStorage.setItem('padel_sound', JSON.stringify(next));
      return next;
    });
  };

  return (
    <SoundContext.Provider value={{ enabled, toggleSound, play }}>
      {children}
    </SoundContext.Provider>
  );
}

export const useSound = () => {
  const ctx = useContext(SoundContext);
  if (!ctx) throw new Error('useSound must be used within SoundProvider');
  return ctx;
};
