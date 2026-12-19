import { useEffect, useRef, useState } from "react";

const key = "legisflow.chime";
export function useReviewChime() {
  const [enabled, setEnabled] = useState(true);
  const [unavailable, setUnavailable] = useState(false);
  const context = useRef<AudioContext | null>(null);
  const muted = useRef(false);
  useEffect(() => {
    try {
      muted.current = localStorage.getItem(key) === "off";
      setEnabled(!muted.current);
    } catch {
      /* session only */
    }
    setUnavailable(!window.AudioContext);
    return () => {
      void context.current?.close().catch(() => {});
      context.current = null;
    };
  }, []);
  function toggle() {
    muted.current = !muted.current;
    setEnabled(!muted.current);
    if (!muted.current) arm();
    try {
      localStorage.setItem(key, muted.current ? "off" : "on");
    } catch {
      /* session only */
    }
  }
  // The browser needs a user gesture before the network request.
  function arm() {
    if (muted.current || unavailable) return;
    try {
      const ctx = context.current ?? (context.current = new AudioContext());
      if (ctx.state !== "running")
        void ctx.resume().catch(() => setUnavailable(true));
    } catch {
      setUnavailable(true);
    }
  }
  function finish() {
    const ctx = context.current;
    if (!ctx || muted.current || ctx.state !== "running") return;
    try {
      // Soft felt attack, a quiet overtone and a short, neutral open fifth.
      const start = ctx.currentTime + 0.015;
      for (const [hz, delay, peak] of [
        [392, 0, 0.074],
        [587.33, 0.16, 0.056],
        [783.99, 0.31, 0.033],
      ]) {
        for (const [ratio, level, decay] of [
          [1, 1, 0.75],
          [2.003, 0.12, 0.32],
        ]) {
          const note = ctx.createOscillator(),
            gain = ctx.createGain(),
            t = start + delay;
          note.frequency.value = hz * ratio;
          gain.gain.setValueAtTime(0, t);
          gain.gain.linearRampToValueAtTime(peak * level, t + 0.022);
          gain.gain.exponentialRampToValueAtTime(0.00001, t + decay);
          note.connect(gain).connect(ctx.destination);
          note.onended = () => {
            note.disconnect();
            gain.disconnect();
          };
          note.start(t);
          note.stop(t + decay + 0.02);
        }
      }
    } catch {
      setUnavailable(true);
    }
  }
  return { enabled, unavailable, toggle, arm, finish };
}
