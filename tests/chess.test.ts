import { describe, expect, it } from 'vitest';
import { OPERA_GAME, parseMove, reachable, replay } from '@/lib/chess';

const positions = replay(OPERA_GAME);
const at = (ply: number, x: number, y: number) => positions[ply].find((p) => !p.gone && p.x === x && p.y === y);

describe('Opera Game replay', () => {
  it.each(OPERA_GAME.map((move, ply) => [ply, move] as const))('ply %i (%s) follows the rules', (ply, move) => {
    const { fx, fy, tx, ty } = parseMove(move);
    const piece = at(ply, fx, fy)!;
    const target = at(ply, tx, ty);
    expect(piece.white).toBe(ply % 2 === 0);
    if (target) expect(target.white).toBe(!piece.white);
    if (move === 'e1c1') {
      expect(at(ply + 1, 3, 7)?.type).toBe('r');
      return;
    }
    if (piece.type === 'p') {
      const forward = (ty - fy) * (piece.white ? -1 : 1);
      if (target) expect([Math.abs(tx - fx), forward]).toEqual([1, 1]);
      else {
        expect(tx).toBe(fx);
        expect(forward === 1 || (forward === 2 && fy === (piece.white ? 6 : 1))).toBe(true);
      }
      return;
    }
    const others = positions[ply].filter((p) => p !== target);
    expect(reachable(piece, others, 8, 8)).toContainEqual([tx, ty]);
  });

  it('ends with 17.Rd8# and never puts two pieces on one square', () => {
    expect(at(33, 3, 0)).toMatchObject({ type: 'r', white: true });
    expect(at(33, 4, 0)).toMatchObject({ type: 'k', white: false });
    for (const position of positions) {
      const live = position.filter((p) => !p.gone).map((p) => `${p.x},${p.y}`);
      expect(new Set(live).size).toBe(live.length);
    }
  });
});
