"use client";
import { useEffect, useRef, useState } from "react";
import { motion, useReducedMotion } from "framer-motion";
import { ArrowDownRight, Volume2, VolumeX, X } from "lucide-react";
export type GuideStep =
  "start" | "run" | "loading" | "high" | "review" | "nolaw" | "error";

type Props = {
  lang: keyof typeof labels;
  step: GuideStep;
  hints: Record<GuideStep, string>;
  name: string;
  closeLabel: string;
  showLabel: string;
};

const labels = {
  en: ["en-US", "Voice", "Mute", "Show me", "Voice unavailable"],
  uk: ["uk-UA", "Озвучити", "Вимкнути звук", "Показати", "Голос недоступний"],
  ru: ["ru-RU", "Озвучить", "Выключить звук", "Показать", "Голос недоступен"],
  de: ["de-DE", "Vorlesen", "Ton aus", "Zeigen", "Stimme nicht verfügbar"],
  cs: ["cs-CZ", "Přečíst", "Ztišit", "Ukázat", "Hlas není dostupný"],
};
const targets = {
  start: "#guide-text",
  run: "#guide-run",
  loading: "",
  error: "#guide-error",
  review: "[data-guide-risk], #observations-heading",
  high: '[data-guide-risk="High"]',
  nolaw: "#guide-text",
};

export function GuideMascot({
  lang,
  step,
  hints,
  name,
  closeLabel,
  showLabel,
}: Props) {
  const [open, setOpen] = useState(true);
  const [voice, setVoice] = useState(false);
  const [talk, setTalk] = useState(false);
  const [failed, setFailed] = useState(false);
  const active = useRef<SpeechSynthesisUtterance | null>(null);
  const still = useReducedMotion();
  useEffect(() => setFailed(false), [lang, open]);
  const [locale, listen, mute, show, unavailable] = labels[lang];
  const hint = hints[step];
  useEffect(() => {
    if (!voice || !open) return;
    setFailed(false);
    const fail = () => {
      setFailed(true);
      setVoice(false);
    };
    if (!window.speechSynthesis || !window.SpeechSynthesisUtterance) {
      fail();
      return;
    }
    const synth = window.speechSynthesis;
    const line = new SpeechSynthesisUtterance(hint);
    line.lang = locale;
    const local = synth
      .getVoices()
      .find((v) => v.localService && v.lang.split(/[-_]/)[0] === lang);
    if (local) line.voice = local;
    active.current = line;
    line.onstart = () => {
      if (active.current === line) setTalk(true);
    };
    line.onend = () => {
      if (active.current === line) {
        active.current = null;
        setTalk(false);
      }
    };
    line.onerror = () => {
      if (active.current === line) {
        active.current = null;
        setTalk(false);
        fail();
      }
    };
    try {
      synth.speak(line);
    } catch {
      active.current = null;
      fail();
    }
    return () => {
      if (active.current === line) {
        active.current = null;
        synth.cancel();
        setTalk(false);
      }
    };
  }, [voice, open, hint, locale, lang]);
  function toggle() {
    setVoice(false);
    setOpen(!open);
  }
  function point() {
    const el = document.querySelector<HTMLElement>(targets[step]);
    if (!el) return;
    el.focus({ preventScroll: true });
    el.scrollIntoView({
      block: "center",
      behavior: still ? "instant" : "smooth",
    });
    if (!still)
      el.animate(
        [
          { boxShadow: "0 0 0 4px #10b98177" },
          { boxShadow: "0 0 0 0 transparent" },
        ],
        { duration: 1400 },
      );
  }
  return (
    <aside
      aria-label={name}
      className="mb-4 overflow-hidden rounded-3xl border border-emerald-900/10 bg-gradient-to-br from-emerald-50 via-white to-slate-50"
    >
      <div className="flex items-center gap-2 p-2">
        <button
          type="button"
          aria-expanded={open}
          aria-label={open ? closeLabel : showLabel}
          onClick={toggle}
          className="shrink-0 rounded-2xl focus-visible:outline-emerald-700"
        >
          {open ? (
            <Officer talk={talk} still={!!still} busy={step === "loading"} />
          ) : (
            <span className="flex items-center gap-2 px-2 py-1 text-xs font-medium text-emerald-900">
              <span aria-hidden>✦</span>
              {name} · {showLabel}
            </span>
          )}
        </button>
        {open && (
          <div className="min-w-0 flex-1">
            <div className="flex items-center justify-between">
              <strong className="text-[11px] uppercase tracking-widest text-emerald-800">
                {name}
              </strong>
              <button
                type="button"
                aria-label={closeLabel}
                className="rounded-full p-2 text-slate-600 hover:bg-slate-100"
                onClick={toggle}
              >
                <X size={15} />
              </button>
            </div>
            <p
              role="status"
              aria-atomic="true"
              className="pr-1 text-sm leading-5 text-slate-800"
            >
              {hint}
            </p>
            <div className="mt-1 flex flex-wrap items-center gap-x-2 text-xs font-medium">
              <button
                type="button"
                onClick={() => setVoice(!voice)}
                aria-pressed={voice}
                className="inline-flex items-center gap-1 rounded-full bg-emerald-900 px-3 py-2 text-white hover:bg-emerald-800"
              >
                {voice ? <VolumeX size={14} /> : <Volume2 size={14} />}
                {voice ? mute : listen}
              </button>
              {targets[step] && (
                <button
                  type="button"
                  onClick={point}
                  className="inline-flex items-center gap-1 rounded-full px-1 py-2 text-emerald-900 hover:underline"
                >
                  {show}
                  <ArrowDownRight size={14} />
                </button>
              )}
              {failed && (
                <span role="alert" className="text-amber-900">
                  {unavailable}
                </span>
              )}
            </div>
          </div>
        )}
      </div>
    </aside>
  );
}
/** Small officer drawn in SVG with gradients and a ground shadow for a 3D look. No real agency insignia. */
function Officer({
  talk,
  still,
  busy,
}: {
  talk: boolean;
  still: boolean;
  busy: boolean;
}) {
  return (
    <svg width="74" height="100" viewBox="0 0 78 104" aria-hidden="true">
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
      <motion.g
        animate={{ y: still ? 0 : [0, -2, 0] }}
        transition={{ duration: 3, repeat: Infinity }}
      >
        <rect
          x="18"
          y="46"
          width="42"
          height="36"
          rx="14"
          fill="url(#gm-uniform)"
        />
        <path d="M33 47 L39 58 L45 47" fill="#e8ecff" />
        <path d="M37 52 L39 62 L41 52 Z" fill="#141c55" />
        <circle cx="51" cy="58" r="4.5" fill="url(#gm-gold)" />
        <rect x="18" y="72" width="42" height="5" rx="2" fill="#0b0f2e" />
        <motion.g
          style={{ transformOrigin: "59px 60px" }}
          animate={{ rotate: still ? 0 : busy ? -10 : [0, 6, -14, 5, 0, 0] }}
          transition={{
            duration: 4,
            times: [0, 0.09, 0.16, 0.23, 0.3, 1],
            repeat: Infinity,
          }}
        >
          <rect
            x="57"
            y="40"
            width="8"
            height="22"
            rx="4"
            fill="url(#gm-uniform)"
            transform="rotate(25 61 51)"
          />
          <circle cx="67" cy="39" r="5" fill="url(#gm-skin)" />
        </motion.g>
        <rect
          x="12"
          y="50"
          width="8"
          height="22"
          rx="4"
          fill="url(#gm-uniform)"
        />
        {/* head */}
        <circle cx="39" cy="32" r="15" fill="url(#gm-skin)" />
        <motion.g
          style={{ transformOrigin: "39px 33px" }}
          animate={{ scaleY: still ? 1 : [1, 1, 0.08, 1, 1] }}
          transition={{
            duration: 4.7,
            times: [0, 0.68, 0.7, 0.72, 1],
            repeat: Infinity,
          }}
        >
          <circle cx="33.5" cy="33" r="1.9" fill="#1f2937" />
          <circle cx="44.5" cy="33" r="1.9" fill="#1f2937" />
          <circle cx="34.1" cy="32.4" r="0.6" fill="#fff" />
          <circle cx="45.1" cy="32.4" r="0.6" fill="#fff" />
        </motion.g>
        {talk && !still ? (
          <motion.ellipse
            cx="39"
            cy="40"
            rx="3.6"
            ry="2"
            fill="#843c35"
            animate={{ scaleY: [0.35, 1.3, 0.5] }}
            transition={{ duration: 0.31, repeat: Infinity }}
          />
        ) : (
          <path
            d="M34 39 Q39 43 44 39"
            stroke="#9a3d2a"
            strokeWidth="1.6"
            fill="none"
            strokeLinecap="round"
          />
        )}
        <circle cx="30" cy="38" r="2.2" fill="#ff9aa2" opacity="0.5" />
        <circle cx="48" cy="38" r="2.2" fill="#ff9aa2" opacity="0.5" />
        {/* cap */}
        <path d="M22 24 Q39 6 56 24 Z" fill="url(#gm-cap)" />
        <rect x="21" y="22" width="36" height="6" rx="3" fill="#0b0f2e" />
        <path d="M24 26 Q39 29 54 26 L56 28 Q39 32 22 28 Z" fill="#0b0f2e" />
        <path
          d="M39 12 l2.2 4.5 5 .7-3.6 3.5.9 5-4.5-2.4-4.5 2.4.9-5-3.6-3.5 5-.7z"
          fill="url(#gm-gold)"
        />
        {busy && (
          <g stroke="#192958" strokeWidth="2.4">
            <path d="M53 40l9 10" />
            <circle cx="46" cy="33" r="10" fill="#a5f3fc" fillOpacity=".35" />
          </g>
        )}
      </motion.g>
    </svg>
  );
}
