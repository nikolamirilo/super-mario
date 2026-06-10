import { describe, expect, it } from 'vitest';
import { FLAT_SCREEN, LEGEND, LEVELS } from '../src/levels';
import { LEVEL_COUNT, ROWS } from '../src/config';

describe('level data integrity', () => {
  it('has exactly the configured number of levels', () => {
    expect(LEVELS).toHaveLength(LEVEL_COUNT);
  });

  it('screen builder produces 17x20 screens', () => {
    expect(FLAT_SCREEN).toHaveLength(ROWS);
    FLAT_SCREEN.forEach((row) => expect(row).toHaveLength(20));
  });

  LEVELS.forEach((lvl, i) => {
    describe(`level ${i + 1}: ${lvl.name}`, () => {
      it('has 17 rows of equal width', () => {
        expect(lvl.map).toHaveLength(ROWS);
        const w = lvl.map[0].length;
        expect(w).toBeGreaterThanOrEqual(120);
        lvl.map.forEach((row) => expect(row).toHaveLength(w));
      });

      it('uses only legend characters', () => {
        for (const row of lvl.map) {
          for (const ch of row) {
            expect(LEGEND.has(ch), `unknown char "${ch}"`).toBe(true);
          }
        }
      });

      it('has exactly one player start', () => {
        const count = lvl.map.join('').split('1').length - 1;
        expect(count).toBe(1);
      });

      it('has exactly one goal flag', () => {
        const count = lvl.map.join('').split('G').length - 1;
        expect(count).toBe(1);
      });

      it('player start has solid ground below', () => {
        let sr = -1;
        let sc = -1;
        lvl.map.forEach((row, r) => {
          const c = row.indexOf('1');
          if (c >= 0) {
            sr = r;
            sc = c;
          }
        });
        const solid = new Set(['X', '#', 'I', '(', ')', '[', ']', 'W', 'c', 'r', 'D', 'B', '?', 'M', '*', 'k', '-']);
        let grounded = false;
        for (let r = sr + 1; r < ROWS; r++) {
          if (solid.has(lvl.map[r][sc])) {
            grounded = true;
            break;
          }
        }
        expect(grounded).toBe(true);
      });

      it('goal flag has solid ground below', () => {
        let gr = -1;
        let gc = -1;
        lvl.map.forEach((row, r) => {
          const c = row.indexOf('G');
          if (c >= 0) {
            gr = r;
            gc = c;
          }
        });
        const solid = new Set(['X', '#', 'I']);
        let grounded = false;
        for (let r = gr + 1; r < ROWS; r++) {
          if (solid.has(lvl.map[r][gc])) {
            grounded = true;
            break;
          }
        }
        expect(grounded).toBe(true);
      });

      it('pipe tiles come in left/right pairs', () => {
        lvl.map.forEach((row) => {
          for (let c = 0; c < row.length; c++) {
            const ch = row[c];
            if (ch === '(' || ch === 'W') expect(row[c + 1]).toBe(')');
            if (ch === '[') expect(row[c + 1]).toBe(']');
          }
        });
      });

      it('warp pipes come in pairs', () => {
        const count = lvl.map.join('').split('W').length - 1;
        expect(count % 2).toBe(0);
      });

      it('has a sane timer and config', () => {
        expect(lvl.time).toBeGreaterThanOrEqual(120);
        if (lvl.water !== undefined) {
          expect(lvl.water).toBeGreaterThanOrEqual(0);
          expect(lvl.water).toBeLessThan(ROWS);
        }
        if (lvl.friction !== undefined) {
          expect(lvl.friction).toBeGreaterThan(0);
          expect(lvl.friction).toBeLessThanOrEqual(1);
        }
      });
    });
  });

  it('level 10 has a boss and a gate', () => {
    const map10 = LEVELS[9].map.join('');
    expect(map10.includes('R')).toBe(true);
    expect(map10.includes('D')).toBe(true);
  });

  it('checkpoints exist in every level except the shortest ones', () => {
    LEVELS.forEach((lvl) => {
      const hasCheckpoint = lvl.map.join('').includes('C');
      // every level in this game ships a checkpoint except the boss castle
      if (lvl.map[0].length >= 160) expect(hasCheckpoint).toBe(true);
    });
  });
});
