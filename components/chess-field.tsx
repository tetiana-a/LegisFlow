"use client";

import { useEffect, useRef, useState } from "react";
import type { CSSProperties } from "react";
import { useReducedMotion } from "framer-motion";
import { OPERA_GAME, parseMove, reachable, replay } from "@/lib/chess";
import type { Piece, PieceType } from "@/lib/chess";

// Original silhouettes in a 60x100 box, standing on y=98.
const BASE = "M10 98V92Q10 88 15 87V84Q16 80 20 79H40Q44 80 45 84V87Q50 88 50 92V98Z";
const SHAPES: Record<PieceType, string> = {
  p: "M19 80Q27 71 26 60H34Q33 71 41 80ZM20 61Q20 56 24 56H36Q40 56 40 61ZM19.5 46a10.5 10.5 0 1 0 21 0a10.5 10.5 0 1 0-21 0Z",
  r: "M18 80Q24 68 23 48H37Q36 68 42 80ZM17 49L15.5 30H22V35H27V30H33V35H38V30H44.5L43 49Z",
  n: "M18 80C17 65 30 59 29 49L22 53Q16 56 12.5 50Q11 46 14 42L22 31L23 23L29 27Q45 30 46 51Q47 67 42 80ZM24 37a2 2 0 1 0 .1 0Z",
  b: "M18 80Q27 66 26 47H34Q33 66 42 80ZM19 48Q19 43 23 43H37Q41 43 41 48ZM30 17C41 25 42 35 36 43H24C18 35 19 25 30 17ZM26.5 14a3.5 3.5 0 1 0 7 0a3.5 3.5 0 1 0-7 0Z",
  q: "M17 80Q27 62 25 38H35Q33 62 43 80ZM18 39Q18 34 22 34H38Q42 34 42 39ZM21 34L14 14L22 22L25 10L30 20L35 10L38 22L46 14L39 34ZM27 8a3 3 0 1 0 6 0a3 3 0 1 0-6 0Z",
  k: "M17 80Q27 62 25 38H35Q33 62 43 80ZM18 39Q18 34 22 34H38Q42 34 42 39ZM21 34L16 18Q30 11 44 18L39 34ZM28.2 0H31.8V4H36V7.6H31.8V14H28.2V7.6H24V4H28.2Z",
};

function Silhouette({ type }: { type: PieceType }) {
  return (
    <svg viewBox="0 0 60 100" focusable="false">
      <path d={BASE} />
      <path d={SHAPES[type]} />
    </svg>
  );
}

const place = (x: number, y: number) => ({ "--x": x, "--y": y }) as CSSProperties;

/** Quiet board behind the whole page: pieces roam it with legal moves only. */
export function ChessField({ paused }: { paused: boolean }) {
  const SQUARE = 64;
  const field = useRef<HTMLDivElement>(null);
  const [pieces, setPieces] = useState<Piece[]>([]);
  const [moved, setMoved] = useState(-1);
  const still = useReducedMotion();

  useEffect(() => {
    const el = field.current!;
    const fill = () => {
      const cols = Math.ceil(el.clientWidth / SQUARE);
      const rows = Math.ceil(el.clientHeight / SQUARE);
      setPieces((old) => {
        const next = old.filter((p) => p.x < cols && p.y < rows);
        let id = Math.max(-1, ...next.map((p) => p.id));
        while (next.length < (cols * rows) / 9) {
          const x = Math.floor(Math.random() * cols);
          const y = Math.floor(Math.random() * rows);
          if (next.some((p) => p.x === x && p.y === y)) continue;
          id++;
          next.push({ id, type: (["r", "n", "b", "q", "n", "k"] as const)[id % 6], white: id % 2 === 0, x, y });
        }
        return next;
      });
    };
    const observer = new ResizeObserver(fill);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (paused || still || !pieces.length) return;
    const timer = setTimeout(() => {
      const el = field.current!;
      const cols = Math.ceil(el.clientWidth / SQUARE);
      const rows = Math.ceil(el.clientHeight / SQUARE);
      const piece = pieces[Math.floor(Math.random() * pieces.length)];
      const squares = reachable(piece, pieces, cols, rows).filter(
        ([x, y]) => Math.max(Math.abs(x - piece.x), Math.abs(y - piece.y)) <= 5,
      );
      const [x, y] = squares[Math.floor(Math.random() * squares.length)] ?? [piece.x, piece.y];
      setMoved(piece.id);
      setPieces(pieces.map((p) => (p === piece ? { ...p, x, y } : p)));
    }, 1100);
    return () => clearTimeout(timer);
  }, [pieces, paused, still]);

  return (
    <div ref={field} aria-hidden="true" className="lex-field">
      {pieces.map((p) => (
        <div key={p.id} className="lex-roamer" data-white={p.white} data-moved={p.id === moved} style={place(p.x, p.y)}>
          <Silhouette type={p.type} />
        </div>
      ))}
    </div>
  );
}

const POSITIONS = replay(OPERA_GAME);
const LAST = OPERA_GAME.length;

/** The hero board: replays the 1858 Opera Game up to checkmate, then sets itself up again. */
export function ChessGame({ paused }: { paused: boolean }) {
  const [ply, setPly] = useState(0);
  const still = useReducedMotion();
  const mate = ply === LAST;

  useEffect(() => {
    if (paused || still) return;
    const timer = setTimeout(() => setPly(mate ? 0 : ply + 1), mate ? 6500 : 1900);
    return () => clearTimeout(timer);
  }, [ply, mate, paused, still]);

  const move = ply ? parseMove(OPERA_GAME[ply - 1]) : null;
  return (
    <div aria-hidden="true" className="lex-stage">
      <svg width="0" height="0" className="absolute" focusable="false">
        <defs>
          <linearGradient id="lex-ivory">
            <stop offset="0" stopColor="#efe6d2" />
            <stop offset=".32" stopColor="#fffdf8" />
            <stop offset="1" stopColor="#c5b38e" />
          </linearGradient>
          <linearGradient id="lex-green">
            <stop offset="0" stopColor="#1d5247" />
            <stop offset=".32" stopColor="#4f8d7e" />
            <stop offset="1" stopColor="#0d2f29" />
          </linearGradient>
        </defs>
      </svg>
      <div className="lex-board">
        {move && (
          <>
            <i className="lex-mark" style={place(move.fx, move.fy)} />
            <i key={ply} className="lex-mark lex-mark-to" style={place(move.tx, move.ty)} />
          </>
        )}
        {POSITIONS[ply].map((p) => (
          <div
            key={p.id}
            className="lex-man"
            data-type={p.type}
            data-white={p.white}
            data-gone={!!p.gone}
            data-moved={!!move && !p.gone && p.x === move.tx && p.y === move.ty}
            data-mated={mate && p.type === "k" && !p.white}
            style={place(p.x, p.y)}
          >
            <div className="lex-lift">
              <Silhouette type={p.type} />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
