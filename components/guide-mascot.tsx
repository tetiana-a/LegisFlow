"use client";
import { createPortal } from "react-dom";
import { useCallback, useEffect, useRef, useState } from "react";
import { motion, useReducedMotion } from "framer-motion";
import {
  Footprints,
  Pause,
  Play,
  Smile,
  ArrowDownRight,
  Volume2,
  VolumeX,
  X,
} from "lucide-react";
export type GuideStep =
  "start" | "run" | "loading" | "high" | "review" | "nolaw" | "error";

type Props = {
  paused: boolean;
  onPausedChange: (paused: boolean) => void;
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

const patrol = {
  uk: [
    "Пауза",
    "Бігти",
    "Жарт",
    "Я за дрібним шрифтом. Він знову ховається!",
    "Пробіг три розділи. Де тут пункт про каву?",
    "Кома втекла. Підозрюю довге речення.",
    "У мене алібі. Я весь час був у додатку.",
    "Договір на марафон. Я тренувався на примітках!",
  ],
  ru: [
    "Пауза",
    "Бежать",
    "Шутка",
    "Я за мелким шрифтом. Он опять прячется!",
    "Пробежал три раздела. Где тут пункт о кофе?",
    "Запятая сбежала. Подозреваю длинное предложение.",
    "У меня алиби. Я всё время был в приложении.",
    "Договор на марафон. Я тренировался на сносках!",
  ],
  en: [
    "Pause",
    "Run",
    "Joke",
    "Off to catch the fine print. It’s hiding again!",
    "Three sections down. Where’s the coffee clause?",
    "A comma escaped. I suspect a very long sentence.",
    "My alibi? I was in the appendix the whole time.",
    "A contract marathon! I trained on footnotes.",
  ],
  cs: [
    "Pauza",
    "Běžet",
    "Vtip",
    "Jdu po drobném písmu. Zase se schovává!",
    "Tři oddíly za mnou. Kde je článek o kávě?",
    "Čárka utekla. Podezírám dlouhou větu.",
    "Mám alibi. Celou dobu jsem byl v příloze.",
    "Smluvní maraton! Trénoval jsem na poznámkách pod čarou.",
  ],
  de: [
    "Pause",
    "Los",
    "Witz",
    "Ich suche das Kleingedruckte. Es versteckt sich wieder!",
    "Drei Abschnitte geschafft. Wo ist die Kaffeeklausel?",
    "Ein Komma ist entwischt. Ich verdächtige den langen Satz.",
    "Mein Alibi? Ich war die ganze Zeit im Anhang.",
    "Vertragsmarathon! Ich habe mit Fußnoten trainiert.",
  ],
};

// Fractions of the available viewport, leaving room for the officer.
const route = [
  [0.01, 0.22],
  [0.98, 0.83],
  [0.07, 0.97],
  [0.94, 0.04],
  [0.02, 0.58],
  [0.99, 0.53],
  [0.08, 0.03],
  [0.61, 0.96],
];
function Patrol({
  talk,
  busy,
  joke,
  onStop,
}: {
  talk: boolean;
  busy: boolean;
  joke: string;
  onStop: () => void;
}) {
  const [index, setIndex] = useState(0);
  const [moving, setMoving] = useState(false);
  const [x, y] = route[index % route.length];
  const prev = route[(index + route.length - 1) % route.length][0];
  const [duration, setDuration] = useState(0);
  useEffect(() => {
    const timer = window.setTimeout(
      () => {
        if (moving) {
          setMoving(false);
          onStop();
          return;
        }
        const [nx, ny] = route[(index + 1) % route.length];
        const distance = Math.hypot(
          (nx - x) * (innerWidth - 86),
          (ny - y) * (innerHeight - 112),
        );
        setDuration(Math.min(5600, Math.max(1600, distance / 0.32)));
        setMoving(true);
        setIndex(index + 1);
      },
      moving ? duration : index === 0 ? 850 : 4700,
    );
    return () => window.clearTimeout(timer);
  }, [index, moving, duration, x, y, onStop]);
  return createPortal(
    <div
      data-lex={moving ? "running" : "rest"}
      aria-hidden="true"
      className="pointer-events-none fixed z-50 select-none"
      style={{
        width: 74,
        height: 100,
        left: `calc((100vw - 90px) * ${x} + 8px)`,
        top: `calc((100dvh - 116px) * ${y} + 8px)`,
        transition: moving
          ? `left ${duration}ms linear, top ${duration}ms ease-in-out`
          : "none",
      }}
    >
      <div
        style={{
          transform: `scaleX(${(moving ? x < prev : x > 0.5) ? -1 : 1})`,
        }}
        className="drop-shadow-md"
      >
        <Officer talk={talk} still={false} busy={busy} running={moving} />
      </div>
      {!moving && index > 0 && joke && (
        <motion.div
          initial={{ opacity: 0, scale: 0.9 }}
          animate={{ opacity: 1, scale: 1 }}
          className="absolute rounded-2xl border border-emerald-200 bg-white px-3 py-2 text-sm font-medium leading-5 text-emerald-950 shadow-lg"
          style={{
            [x > 0.5 ? "right" : "left"]: 74,
            [y > 0.5 ? "bottom" : "top"]: 8,
            width: "min(190px, 42vw)",
          }}
        >
          {joke}
        </motion.div>
      )}
    </div>,
    document.body,
  );
}

const drama = {
  uk: [
    "Високий ризик",
    "Показати пункт",
    "Цей хід варто обміркувати ще раз.",
    "Навіть моя лупа попросила другу думку.",
    "Тут я б узяв паузу. Шаховий годинник не цокає.",
    "Знімаю кашкета перед тим, хто дочитав до цього пункту.",
  ],
  ru: [
    "Высокий риск",
    "Показать пункт",
    "Этот ход стоит обдумать ещё раз.",
    "Даже моя лупа попросила второе мнение.",
    "Я бы взял паузу. Шахматные часы не тикают.",
    "Снимаю фуражку перед тем, кто дочитал до этого пункта.",
  ],
  en: [
    "High risk",
    "Show clause",
    "This move deserves a second look.",
    "Even my magnifying glass wants a second opinion.",
    "Take your time. The chess clock is off.",
    "Hats off to anyone who read this far.",
  ],
  cs: [
    "Vysoké riziko",
    "Ukázat ustanovení",
    "Tenhle tah stojí za další úvahu.",
    "I moje lupa by ráda znala druhý názor.",
    "Dopřejme si chvilku. Šachové hodiny neběží.",
    "Smekám před každým, kdo dočetl až sem.",
  ],
  de: [
    "Hohes Risiko",
    "Klausel zeigen",
    "Dieser Zug verdient einen zweiten Blick.",
    "Sogar meine Lupe möchte eine zweite Meinung.",
    "Nur keine Eile. Die Schachuhr steht still.",
    "Hut ab vor allen, die bis hierher gelesen haben.",
  ],
};

function Surprise({
  variant,
  still,
  talk,
}: {
  variant: number;
  still: boolean;
  talk: boolean;
}) {
  const poses = [
    { y: [0, -10, 0, -4, 0], rotate: [0, 5, -4, 2, 0] },
    { x: [0, -5, 2, -3, 0], rotate: [0, -14, 8, -9, 0] },
    { y: [0, 3, -4, 2, 0], rotate: [0, 15, 12, -8, 0] },
    { x: [0, 5, -4, 2, 0], rotate: [0, 12, -12, 6, 0] },
  ];
  return (
    <motion.span
      data-reaction={variant}
      className="relative block shrink-0"
      animate={still ? {} : poses[variant]}
      transition={{ duration: 1.15, ease: "easeInOut" }}
    >
      <Officer alarm talk={talk} still={still} busy={variant === 1} />
      <span
        aria-hidden
        className="absolute right-0 top-0 rotate-12 text-xl font-black text-rose-700"
      >
        {["!", "?!", "…", "!!"][variant]}
      </span>
    </motion.span>
  );
}

export function GuideMascot({
  paused,
  onPausedChange,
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
  const [ready, setReady] = useState(false);
  const [quiet, setQuiet] = useState(false);
  const [serial, setSerial] = useState(-1);
  const [manual, setManual] = useState(false);
  const [pause, run, fun, ...jokes] = patrol[lang];
  const serious = step === "error" || step === "high";
  const high = step === "high";
  const panel = useRef<HTMLElement>(null);
  const [variant, setVariant] = useState(0);
  const [popup, setPopup] = useState(false);
  const [warning, go, ...lines] = drama[lang];
  const reaction = lines[variant];
  useEffect(() => {
    if (step === "loading")
      setVariant((prev) => (prev + 1 + Math.floor(Math.random() * 3)) % 4);
    if (step !== "high" || !open || !panel.current) {
      setPopup(false);
      return;
    }
    const rect = panel.current.getBoundingClientRect();
    if (rect.top < -40 || rect.top > innerHeight - 120) setPopup(true);
    const timer = setTimeout(() => setPopup(false), 8500);
    const dismiss = () => setPopup(false);
    window.addEventListener("scroll", dismiss, { once: true });
    return () => {
      clearTimeout(timer);
      window.removeEventListener("scroll", dismiss);
    };
  }, [step, open]);
  const floating = high && open && popup;
  const roam = !high && open && ready && !still && !paused && !quiet;
  const joke = serial < 0 ? "" : jokes[serial % jokes.length];
  const next = useCallback(() => {
    setManual(false);
    if (!serious) setSerial((n) => n + 1);
  }, [serious]);
  useEffect(() => {
    const check = () =>
      setQuiet(
        document.hidden ||
          !!document.activeElement?.matches(
            "textarea,input,[contenteditable=true]",
          ),
      );
    check();
    setReady(true);
    document.addEventListener("focusin", check);
    document.addEventListener("focusout", check);
    document.addEventListener("visibilitychange", check);
    return () => {
      document.removeEventListener("focusin", check);
      document.removeEventListener("focusout", check);
      document.removeEventListener("visibilitychange", check);
    };
  }, []);
  useEffect(() => {
    setManual(false);
    setSerial(-1);
  }, [step, lang, open, paused, quiet]);
  // Only speak jokes on request, so a patrol never interrupts spoken instructions.
  const [requested, setRequested] = useState("");
  useEffect(() => setRequested(""), [step, lang, open, voice]);
  const spoken = high
    ? [warning + ".", reaction, hint].join(" ")
    : requested && !serious
      ? requested
      : hint;
  const previousStep = useRef(step);
  useEffect(() => {
    const justFinished =
      previousStep.current === "loading" &&
      ["review", "high", "nolaw"].includes(step);
    previousStep.current = step;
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
    const line = new SpeechSynthesisUtterance(spoken);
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
    const speak = () => {
      try {
        synth.speak(line);
      } catch {
        active.current = null;
        fail();
      }
    };
    const delay = justFinished ? window.setTimeout(speak, 850) : undefined;
    if (!justFinished) speak();
    return () => {
      window.clearTimeout(delay);
      if (active.current === line) {
        active.current = null;
        synth.cancel();
        setTalk(false);
      }
    };
  }, [voice, open, spoken, locale, lang, step]);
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
      ref={panel}
      aria-label={name}
      className="mb-4 overflow-hidden rounded-3xl border border-emerald-900/10 bg-gradient-to-br from-emerald-50 via-white to-slate-50"
    >
      {floating &&
        createPortal(
          <div
            role="status"
            className="fixed right-3 top-3 z-50 flex w-[min(360px,calc(100vw-24px))] items-center gap-2 rounded-3xl border border-rose-200 bg-white p-3 shadow-xl"
          >
            <Surprise variant={variant} talk={talk} still={!!still || paused} />
            <div className="flex-1 text-sm leading-5 text-slate-800">
              <div className="flex items-center justify-between">
                <strong className="text-rose-800">{warning}</strong>
                <button
                  type="button"
                  className="p-2"
                  aria-label={closeLabel}
                  onClick={() => setPopup(false)}
                >
                  <X size={15} />
                </button>
              </div>
              {reaction}
              <button
                type="button"
                className="mt-2 block rounded-full bg-rose-900 px-3 py-2 text-xs font-medium text-white"
                onClick={() => {
                  setPopup(false);
                  point();
                }}
              >
                {go} ↗
              </button>
            </div>
          </div>,
          document.body,
        )}
      {roam && (
        <Patrol
          talk={talk}
          busy={step === "loading"}
          joke={serious ? "" : joke}
          onStop={next}
        />
      )}
      <div className="flex items-center gap-2 p-2">
        <button
          type="button"
          aria-expanded={open}
          aria-label={open ? closeLabel : showLabel}
          onClick={toggle}
          className="shrink-0 rounded-2xl focus-visible:outline-emerald-700"
        >
          {open ? (
            high && !floating ? (
              <Surprise
                variant={variant}
                talk={talk}
                still={!!still || paused}
              />
            ) : roam || floating ? (
              <span className="flex h-[100px] w-[74px] items-center justify-center text-emerald-700">
                <Footprints size={32} strokeWidth={1.5} />
              </span>
            ) : (
              <Officer
                talk={talk}
                still={!!still || paused}
                busy={step === "loading"}
              />
            )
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
              {high && (
                <span className="mb-1 block rounded-xl bg-rose-50 p-2 text-rose-950">
                  <strong className="block text-rose-800">{warning}</strong>
                  {reaction}
                </span>
              )}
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
              {!still && !high && (
                <button
                  type="button"
                  className="inline-flex items-center gap-1 py-2 text-emerald-900 hover:underline"
                  onClick={() => onPausedChange(!paused)}
                >
                  {paused ? <Play size={14} /> : <Pause size={14} />}
                  {paused ? run : pause}
                </button>
              )}
              {!serious && (
                <button
                  type="button"
                  className="inline-flex items-center gap-1 py-2 text-emerald-900 hover:underline"
                  onClick={() => {
                    setManual(true);
                    if (voice) setRequested(jokes[(serial + 1) % jokes.length]);
                    setSerial((n) => n + 1);
                  }}
                >
                  <Smile size={14} />
                  {fun}
                </button>
              )}
              {manual && !serious && (
                <p className="w-full py-1 text-sm text-emerald-800">{joke}</p>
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
  alarm = false,
  running = false,
  talk,
  still,
  busy,
}: {
  alarm?: boolean;
  running?: boolean;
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
      {[31, 47].map((cx, i) => (
        <motion.g
          key={cx}
          style={{ transformOrigin: cx + "px 78px" }}
          animate={{
            rotate: running ? [i ? 42 : -42, i ? -42 : 42, i ? 42 : -42] : 0,
          }}
          transition={{
            duration: running ? 0.42 : 0,
            repeat: running ? Infinity : 0,
            ease: "easeInOut",
          }}
        >
          <rect
            x={cx - 4.5}
            y="76"
            width="9"
            height="18"
            rx="4"
            fill="#141c55"
          />
          <ellipse cx={cx} cy="95" rx="7" ry="3.5" fill="#0b0f2e" />
        </motion.g>
      ))}
      <motion.g
        animate={{ y: still ? 0 : running ? [0, -4, 0] : [0, -2, 0] }}
        transition={{
          duration: running ? 0.21 : 3,
          repeat: still ? 0 : Infinity,
        }}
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
          animate={{
            rotate: still
              ? 0
              : running
                ? [0, -32, 0, -32, 0, 0]
                : busy
                  ? -10
                  : [0, 6, -14, 5, 0, 0],
          }}
          transition={{
            duration: running ? 0.84 : 4,
            times: running
              ? [0, 0.25, 0.5, 0.75, 0.98, 1]
              : [0, 0.09, 0.16, 0.23, 0.3, 1],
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
        {alarm && (!talk || still) ? (
          <ellipse cx="39" cy="40" rx="2.6" ry="3.1" fill="#843c35" />
        ) : talk && !still ? (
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
        {alarm && (
          <g fill="white">
            <circle cx="33.5" cy="33" r="3.5" />
            <circle cx="44.5" cy="33" r="3.5" />
            <circle cx="33.5" cy="33" r="2" fill="#182047" />
            <circle cx="44.5" cy="33" r="2" fill="#182047" />
          </g>
        )}
        <motion.g
          animate={
            alarm && !still
              ? { y: [0, -10, -6, -2, -4], rotate: [0, 12, -7, 4, -5] }
              : { y: alarm ? -4 : 0, rotate: 0 }
          }
          transition={{ duration: still ? 0 : 1.05 }}
        >
          <path d="M22 24 Q39 6 56 24 Z" fill="url(#gm-cap)" />
          <rect x="21" y="22" width="36" height="6" rx="3" fill="#0b0f2e" />
          <path d="M24 26 Q39 29 54 26 L56 28 Q39 32 22 28 Z" fill="#0b0f2e" />
          <path
            d="M39 12 l2.2 4.5 5 .7-3.6 3.5.9 5-4.5-2.4-4.5 2.4.9-5-3.6-3.5 5-.7z"
            fill="url(#gm-gold)"
          />
        </motion.g>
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
