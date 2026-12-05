// CROSSVINE's world: the grid, the rack, and the rules. No DOM here: render.js
// draws this state, input.js feeds it moves, shots.js drives it with an autopilot.
import {
  GRID_SIZE, SEED_WORD, RACK_SIZE, GOAL_WORDS, MAX_STRIKES,
  POINTS_PER_LETTER, POINTS_PER_CROSSING, STREAK_BONUS, ROUND_SECONDS,
} from './config.js';
import { WORDS, isWord, letterBonus } from './words.js';
import { mulberry32, shuffled, pick } from './random.js';

export const DIR_ACROSS = 'across';
export const DIR_DOWN = 'down';
const DIRS = [DIR_ACROSS, DIR_DOWN];
const LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';

/** The cells a word of `len` would cover from `anchor` in `dir`, or null if it leaves the board. */
export function pathCells(anchor, dir, len) {
  const cells = [];
  for (let i = 0; i < len; i += 1) {
    const r = anchor.r + (dir === DIR_DOWN ? i : 0);
    const c = anchor.c + (dir === DIR_ACROSS ? i : 0);
    if (r < 0 || r >= GRID_SIZE || c < 0 || c >= GRID_SIZE) return null;
    cells.push({ r, c });
  }
  return cells;
}

export function createWorld(rand) {
  const world = {
    rand,
    grid: [],
    rack: [],
    score: 0,
    planted: [], // { word, points, crossings } in order
    strikes: 0,
    streak: 0,
    bestStreak: 0,
    hintsLeft: 3,
    over: false,
    won: false,
    message: '',
    lastGain: 0,
    targetWord: '',
    timeLeft: ROUND_SECONDS,
  };

  /** One second of the clock. When it hits zero the round is over. */
  world.tick = (seconds) => {
    if (world.over) return;
    world.timeLeft = Math.max(0, world.timeLeft - seconds);
    if (world.timeLeft === 0) {
      world.over = true;
      world.won = false;
      world.message = "Time's up — the vine wilted.";
    }
  };

  /** Empty the board and plant the seed word across the middle row. */
  world.reset = () => {
    world.grid = Array.from({ length: GRID_SIZE }, () => Array(GRID_SIZE).fill(null));
    const row = Math.floor(GRID_SIZE / 2);
    const startCol = Math.floor((GRID_SIZE - SEED_WORD.length) / 2);
    for (let i = 0; i < SEED_WORD.length; i += 1) world.grid[row][startCol + i] = SEED_WORD[i];
    world.score = 0;
    world.planted = [{ word: SEED_WORD, points: 0, crossings: 0 }];
    world.strikes = 0;
    world.streak = 0;
    world.bestStreak = 0;
    world.hintsLeft = 3;
    world.over = false;
    world.won = false;
    world.message = 'GARDEN is planted. Click a square, type a word that crosses it.';
    world.lastGain = 0;
    world.timeLeft = ROUND_SECONDS;
    world.dealRack();
  };

  /** Every letter already on the board, as a Set. */
  world.boardLetters = () => {
    const out = new Set();
    for (const row of world.grid) for (const cell of row) if (cell) out.add(cell);
    return out;
  };

  /** All placements where `word` fits and crosses at least one planted letter. */
  world.placements = (word) => {
    const found = [];
    for (let r = 0; r < GRID_SIZE; r += 1) {
      for (let c = 0; c < GRID_SIZE; c += 1) {
        for (const dir of DIRS) {
          const cells = pathCells({ r, c }, dir, word.length);
          if (!cells) continue;
          let crossings = 0;
          let ok = true;
          for (let i = 0; i < word.length; i += 1) {
            const at = world.grid[cells[i].r][cells[i].c];
            if (at) {
              if (at !== word[i]) { ok = false; break; }
              crossings += 1;
            }
          }
          if (ok && crossings > 0) found.push({ anchor: { r, c }, dir, crossings });
        }
      }
    }
    return found;
  };

  /** Deal a fresh rack: the letters of a word that can be planted, plus spares. */
  world.dealRack = () => {
    const onBoard = world.boardLetters();
    const candidates = shuffled(
      WORDS.filter((w) => [...w].some((ch) => onBoard.has(ch)) && world.placements(w).length > 0),
      world.rand,
    );
    for (const target of candidates.slice(0, 10)) {
      const letters = [...target];
      while (letters.length < RACK_SIZE) letters.push(pick(LETTERS, world.rand));
      world.rack = shuffled(letters.slice(0, RACK_SIZE), world.rand);
      world.targetWord = target;
      // The rack is only useful when the word it came from can actually be planted.
      if (world.placements(target).some((p) => world.validate(target, p.anchor, p.dir).ok)) return;
    }
    // Fallback: a random rack (the hint finder may still find a word in it).
    world.targetWord = '';
    world.rack = shuffled(Array.from({ length: RACK_SIZE }, () => pick(LETTERS, world.rand)), world.rand);
  };

  /** The rack's letters as a count map. */
  function rackCounts() {
    const counts = {};
    for (const ch of world.rack) counts[ch] = (counts[ch] ?? 0) + 1;
    return counts;
  }

  /** The maximal run of filled letters through (r, c) in direction (dr, dc), on `g`. */
  function runString(g, r, c, dr, dc) {
    let r0 = r, c0 = c, r1 = r, c1 = c;
    while (r0 - dr >= 0 && c0 - dc >= 0 && r0 - dr < GRID_SIZE && c0 - dc < GRID_SIZE && g[r0 - dr][c0 - dc]) { r0 -= dr; c0 -= dc; }
    while (r1 + dr < GRID_SIZE && c1 + dc < GRID_SIZE && g[r1 + dr][c1 + dc]) { r1 += dr; c1 += dc; }
    let out = '';
    for (let rr = r0, cc = c0; rr <= r1 && cc <= c1; rr += dr, cc += dc) out += g[rr][cc];
    return out;
  }

  /**
   * Check a word at an anchor. Returns { ok, crossings, gain } or
   * { ok: false, reason } with a plain-language reason for the player.
   */
  world.validate = (word, anchor, dir) => {
    if (!anchor) return { ok: false, reason: 'Click a square on the board first.' };
    if (word.length < 3) return { ok: false, reason: 'Too short: a word needs at least 3 letters.' };
    if (!isWord(word)) return { ok: false, reason: `"${word}" is not in the word book.` };
    const cells = pathCells(anchor, dir, word.length);
    if (!cells) return { ok: false, reason: 'That word runs off the board.' };
    let crossings = 0;
    const counts = rackCounts();
    for (let i = 0; i < word.length; i += 1) {
      const at = world.grid[cells[i].r][cells[i].c];
      if (at) {
        if (at !== word[i]) return { ok: false, reason: `That clashes with the ${at} already there.` };
        crossings += 1;
      } else {
        if (!counts[word[i]]) return { ok: false, reason: `No ${word[i]} left in your rack.` };
        counts[word[i]] -= 1;
      }
    }
    if (crossings === 0) return { ok: false, reason: 'Every word must cross one already planted.' };
    // The board after planting: every line on it must be a real word.
    const temp = world.grid.map((row) => row.slice());
    for (let i = 0; i < word.length; i += 1) temp[cells[i].r][cells[i].c] = word[i];
    const dr = dir === DIR_DOWN ? 1 : 0;
    const dc = dir === DIR_ACROSS ? 1 : 0;
    if (runString(temp, anchor.r, anchor.c, dr, dc).length !== word.length) {
      return { ok: false, reason: 'That would join the word next to it.' };
    }
    for (let i = 0; i < word.length; i += 1) {
      if (world.grid[cells[i].r][cells[i].c]) continue; // only new letters can start a sideways line
      const side = runString(temp, cells[i].r, cells[i].c, dc, dr);
      if (side.length >= 3 && !isWord(side)) {
        return { ok: false, reason: `That would spell "${side}" sideways — every line must be a real word.` };
      }
    }
    let gain = word.length * POINTS_PER_LETTER + crossings * POINTS_PER_CROSSING;
    for (let i = 0; i < word.length; i += 1) {
      if (!world.grid[cells[i].r][cells[i].c]) gain += letterBonus(word[i]);
    }
    if (world.streak >= 1) gain += STREAK_BONUS * world.streak;
    return { ok: true, crossings, gain };
  };

  /** Plant a word the player has typed. Returns true when it was planted. */
  world.plant = (word, anchor, dir) => {
    const check = world.validate(word, anchor, dir);
    if (!check.ok) {
      world.strikes += 1;
      world.streak = 0;
      world.message = check.reason;
      world.lastGain = 0;
      if (world.strikes >= MAX_STRIKES) {
        world.over = true;
        world.won = false;
        world.message = 'Three strikes — the vine wilted.';
      }
      return false;
    }
    const cells = pathCells(anchor, dir, word.length);
    for (let i = 0; i < word.length; i += 1) world.grid[cells[i].r][cells[i].c] = word[i];
    world.score += check.gain;
    world.lastGain = check.gain;
    world.planted.push({ word, points: check.gain, crossings: check.crossings });
    world.streak += 1;
    world.bestStreak = Math.max(world.bestStreak, world.streak);
    world.message = `"${word}" planted! +${check.gain} points.`;
    if (world.planted.length - 1 >= GOAL_WORDS) {
      world.over = true;
      world.won = true;
      world.message = 'Full bloom! You planted 8 words.';
    } else {
      world.dealRack();
    }
    return true;
  };

  /** Any valid move for the current rack, or null: used by hints and the autopilot. */
  world.findMove = () => {
    for (const word of shuffled(WORDS, world.rand)) {
      for (const place of shuffled(world.placements(word), world.rand)) {
        if (world.validate(word, place.anchor, place.dir).ok) {
          return { word, anchor: place.anchor, dir: place.dir };
        }
      }
    }
    return null;
  };

  /** Spend a hint: returns a move to flash on the board, or null. */
  world.hint = () => {
    if (world.hintsLeft <= 0 || world.over) return null;
    const move = world.findMove();
    if (!move) return null;
    world.hintsLeft -= 1;
    return move;
  };

  world.wordsLeft = () => GOAL_WORDS - (world.planted.length - 1);
  world.longestWord = () => world.planted.reduce((best, p) => (p.word.length > best.length ? p.word : best), '');
  world.bestWord = () => world.planted.reduce((best, p) => (p.points > best.points ? p : best), { word: '', points: 0 });

  world.reset();
  return world;
}

/** A world driven by a seeded random source, for the screenshot scenes. */
export function createSeededWorld(seed) {
  return createWorld(mulberry32(seed));
}
