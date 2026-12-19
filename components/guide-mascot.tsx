"use client";

import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { X } from "lucide-react";

export type GuideStep = "start" | "run" | "loading" | "high" | "review" | "nolaw";

type Props = {
  step: GuideStep;
  hints: Record<GuideStep, string>;
  name: string;
  closeLabel: string;
  showLabel: string;
};

// Spots along the bottom edge (percent of viewport width) so the guide never covers the panels.
const SPOTS = [6, 46, 82];

/** Friendly animated guide: hops between spots and explains the next step. */
export function GuideMascot({ step, hints, name, closeLabel, showLabel }: Props) {
  const [spot, setSpot] = useState(SPOTS.length - 1);
  const [open, setOpen] = useState(true);

  useEffect(() => {
    const id = setInterval(() => setSpot((s) => (s + 1) % SPOTS.length), 9000);
    return () => clearInterval(id);
  }, []);

  useEffect(() => setOpen(true), [step]); // a new step re-opens the bubble

  const onRight = SPOTS[spot] > 50;

  return (
    <motion.aside
      aria-label={name}
      className="pointer-events-none fixed bottom-4 z-50 hidden md:block"
      initial={false}
      animate={{ left: `${SPOTS[spot]}vw` }}
      transition={{ type: "spring", stiffness: 60, damping: 14 }}
      style={{ x: onRight ? "-60%" : "0%" }}
    >
      <div className={`flex items-end gap-2 ${onRight ? "flex-row-reverse" : ""}`}>
        <motion.button
          type="button"
          onClick={() => setOpen((o) => !o)}
          aria-label={open ? closeLabel : showLabel}
          aria-expanded={open}
          className="pointer-events-auto relative focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-zinc-900 rounded-full"
          animate={{ y: [0, -22, 0, -8, 0] }}
          transition={{ duration: 1.6, repeat: Infinity, repeatDelay: 1.2, ease: "easeOut" }}
          whileHover={{ scale: 1.08, rotate: onRight ? -4 : 4 }}
        >
          <Officer facingLeft={onRight} />
        </motion.button>

        <AnimatePresence mode="wait">
          {open && (
            <motion.div
              key={step}
              role="status"
              aria-live="polite"
              initial={{ opacity: 0, y: 10, scale: 0.92 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 6, scale: 0.95 }}
              transition={{ type: "spring", stiffness: 320, damping: 24 }}
              className="pointer-events-auto mb-14 max-w-[260px] rounded-2xl border border-black/5 bg-white/95 p-3.5 pr-8 text-[13px] font-light leading-5 text-zinc-800 shadow-[0_18px_50px_rgba(15,23,42,0.14)] backdrop-blur-xl"
            >
              <div className="mb-1 text-[10px] font-medium uppercase tracking-[0.22em] text-indigo-600">{name}</div>
              {hints[step]}
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label={closeLabel}
                className="absolute right-2 top-2 rounded-full p-1 text-zinc-400 hover:bg-zinc-100 hover:text-zinc-700"
              >
                <X className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </motion.aside>
  );
}

/** Small officer drawn in SVG with gradients and a ground shadow for a 3D look. No real agency insignia. */
function Officer({ facingLeft }: { facingLeft: boolean }) {
  return (
    <svg width="78" height="104" viewBox="0 0 78 104" aria-hidden="true" style={{ transform: facingLeft ? "scaleX(-1)" : undefined }}>
      <defs>
        <radialGradient id="gm-skin" cx="40%" cy="35%" r="70%">
          <stop offset="0%" stopColor="#ffe3cf" />
          <stop offset="100%" stopColor="#f0b48f" />
        </radialGradient>
        <linearGradient id="gm-uniform" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#4f6bff" />
          <stop offset="100%" stopColor="#1e2a78" />
        </linearGradient>
        <linearGradient id="gm-cap" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#2b3a99" />
          <stop offset="100%" stopColor="#141c55" />
        </linearGradient>
        <linearGradient id="gm-gold" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#ffe48a" />
          <stop offset="100%" stopColor="#d49a1f" />
        </linearGradient>
      </defs>
      <ellipse cx="39" cy="99" rx="20" ry="4" fill="rgba(15,23,42,0.16)" />
      {/* legs */}
      <rect x="27" y="76" width="9" height="18" rx="4" fill="#141c55" />
      <rect x="42" y="76" width="9" height="18" rx="4" fill="#141c55" />
      <ellipse cx="31" cy="95" rx="7" ry="3.5" fill="#0b0f2e" />
      <ellipse cx="47" cy="95" rx="7" ry="3.5" fill="#0b0f2e" />
      {/* body */}
      <rect x="18" y="46" width="42" height="36" rx="14" fill="url(#gm-uniform)" />
      <path d="M33 47 L39 58 L45 47" fill="#e8ecff" />
      <path d="M37 52 L39 62 L41 52 Z" fill="#141c55" />
      <circle cx="51" cy="58" r="4.5" fill="url(#gm-gold)" />
      <rect x="18" y="72" width="42" height="5" rx="2" fill="#0b0f2e" />
      {/* waving arm */}
      <rect x="57" y="40" width="8" height="22" rx="4" fill="url(#gm-uniform)" transform="rotate(-28 61 51)" />
      <circle cx="68" cy="38" r="5" fill="url(#gm-skin)" />
      <rect x="12" y="50" width="8" height="22" rx="4" fill="url(#gm-uniform)" />
      {/* head */}
      <circle cx="39" cy="32" r="15" fill="url(#gm-skin)" />
      <circle cx="33.5" cy="33" r="1.9" fill="#1f2937" />
      <circle cx="44.5" cy="33" r="1.9" fill="#1f2937" />
      <circle cx="34.1" cy="32.4" r="0.6" fill="#fff" />
      <circle cx="45.1" cy="32.4" r="0.6" fill="#fff" />
      <path d="M34 39 Q39 43 44 39" stroke="#9a3d2a" strokeWidth="1.6" fill="none" strokeLinecap="round" />
      <circle cx="30" cy="38" r="2.2" fill="#ff9aa2" opacity="0.5" />
      <circle cx="48" cy="38" r="2.2" fill="#ff9aa2" opacity="0.5" />
      {/* cap */}
      <path d="M22 24 Q39 6 56 24 Z" fill="url(#gm-cap)" />
      <rect x="21" y="22" width="36" height="6" rx="3" fill="#0b0f2e" />
      <path d="M24 27 Q39 33 56 27 L58 30 Q39 37 22 30 Z" fill="#0b0f2e" />
      <path d="M39 12 l2.2 4.5 5 .7-3.6 3.5.9 5-4.5-2.4-4.5 2.4.9-5-3.6-3.5 5-.7z" fill="url(#gm-gold)" />
    </svg>
  );
}
