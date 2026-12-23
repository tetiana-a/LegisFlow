export type PieceType = "k" | "q" | "r" | "b" | "n" | "p";
export type Piece = {
  id: number;
  type: PieceType;
  white: boolean;
  x: number;
  y: number;
  gone?: boolean;
};

const DIAGONAL = [[1, 1], [1, -1], [-1, 1], [-1, -1]];
const STRAIGHT = [[1, 0], [-1, 0], [0, 1], [0, -1]];
const KNIGHT = [[1, 2], [2, 1], [-1, 2], [-2, 1], [1, -2], [2, -1], [-1, -2], [-2, -1]];
const STEPS = { k: [...DIAGONAL, ...STRAIGHT], q: [...DIAGONAL, ...STRAIGHT], r: STRAIGHT, b: DIAGONAL, n: KNIGHT };

/** Empty squares a piece can reach. Pawns are left out: nothing roams with them. */
export function reachable(piece: Piece, others: Piece[], cols: number, rows: number) {
  if (piece.type === "p") return [];
  const range = piece.type === "k" || piece.type === "n" ? 1 : Infinity;
  const squares: [number, number][] = [];
  for (const [dx, dy] of STEPS[piece.type]) {
    for (let n = 1; n <= range; n++) {
      const x = piece.x + dx * n;
      const y = piece.y + dy * n;
      if (x < 0 || y < 0 || x >= cols || y >= rows) break;
      if (others.some((p) => p !== piece && !p.gone && p.x === x && p.y === y)) break;
      squares.push([x, y]);
    }
  }
  return squares;
}

// Morphy v Duke of Brunswick and Count Isouard, Paris 1858 ("Opera Game"). One entry per half-move.
export const OPERA_GAME =
  "e2e4 e7e5 g1f3 d7d6 d2d4 c8g4 d4e5 g4f3 d1f3 d6e5 f1c4 g8f6 f3b3 d8e7 b1c3 c7c6 c1g5 b7b5 c3b5 c6b5 c4b5 b8d7 e1c1 a8d8 d1d7 d8d7 h1d1 e7e6 b5d7 f6d7 b3b8 d7b8 d1d8".split(" ");

export function parseMove(move: string) {
  const [fx, fy, tx, ty] = [...move].map((c, i) => (i % 2 ? 8 - Number(c) : c.charCodeAt(0) - 97));
  return { fx, fy, tx, ty };
}

function startPosition(): Piece[] {
  return [0, 1, 6, 7].flatMap((y) =>
    [..."rnbqkbnr"].map((type, x) => ({
      id: y * 8 + x,
      type: (y === 0 || y === 7 ? type : "p") as PieceType,
      white: y > 1,
      x,
      y,
    })),
  );
}

/** Every position of the game, start included. Piece ids and order stay stable, so CSS can animate between them. */
export function replay(game: string[]): Piece[][] {
  const positions = [startPosition()];
  for (const move of game) {
    const { fx, fy, tx, ty } = parseMove(move);
    const before = positions[positions.length - 1];
    const castling = before.some((p) => !p.gone && p.type === "k" && p.x === fx && p.y === fy) && Math.abs(tx - fx) === 2;
    positions.push(
      before.map((p) => {
        if (p.gone) return p;
        if (p.x === fx && p.y === fy) return { ...p, x: tx, y: ty };
        if (p.x === tx && p.y === ty) return { ...p, gone: true };
        if (castling && p.y === fy && p.x === (tx > fx ? 7 : 0)) return { ...p, x: (fx + tx) / 2 };
        return p;
      }),
    );
  }
  return positions;
}
