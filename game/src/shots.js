// The screenshot scenes behind ?shot=start|play|end. Each one plays the real rules
// forward from a fresh world, steered by the same move finder the hint button uses,
// so the frame is what a short game really looks like — and the same seed always
// gives the same frame. No scene edits the picture afterwards.
import { createSeededWorld } from './world.js';
import { WORDS } from './words.js';
import { shuffled } from './random.js';
import { pathCells } from './world.js';

/** Play valid moves until `count` words are planted (or no move exists). */
function autopilot(world, count) {
  for (let step = 0; step < 40 && world.planted.length - 1 < count && !world.over; step += 1) {
    const move = world.findMove();
    if (!move) break;
    world.plant(move.word, move.anchor, move.dir);
  }
}

/**
 * A valid move whose word shows the most ghost letters: the liveliest draft
 * for the play screenshot. Scans a few words in seeded order and keeps the
 * move covering the most empty cells.
 */
function showiestMove(world) {
  let best = null;
  let bestEmpty = -1;
  let checked = 0;
  for (const word of shuffled(WORDS, world.rand)) {
    if (checked >= 6) break;
    for (const place of world.placements(word)) {
      if (!world.validate(word, place.anchor, place.dir).ok) continue;
      checked += 1;
      const cells = pathCells(place.anchor, place.dir, word.length);
      const empty = cells.filter((p) => !world.grid[p.r][p.c]).length;
      if (empty > bestEmpty) {
        bestEmpty = empty;
        best = { word, anchor: place.anchor, dir: place.dir };
      }
      if (checked >= 6) break;
    }
  }
  return best;
}

/**
 * Set `world` to the named scene and prepare `input` for it. Returns the
 * screen to show over it: 'title', 'play' or 'end'.
 */
export function stageShot(name, world, input) {
  world.reset();
  if (name === 'play') {
    autopilot(world, 3);
    world.timeLeft = 134; // 2:14 left, mid-round
    // Stage one word in progress: the valid move with the most ghost letters.
    const move = showiestMove(world) ?? world.findMove();
    if (move) {
      input.anchor = move.anchor;
      input.dir = move.dir;
      input.draft = move.word;
      input.hintMove = move;
    }
    return 'play';
  }
  if (name === 'feedback') {
    autopilot(world, 2);
    world.timeLeft = 187; // 3:07 left
    // One bad word, already struck: the message and the lost strike show.
    world.plant('ZZZ', { r: 4, c: 1 }, 'across');
    // And another bad word, typed but not yet planted: red ghost letters.
    input.anchor = { r: 2, c: 3 };
    input.dir = 'across';
    input.draft = 'QXZ';
    return 'play';
  }
  if (name === 'end') {
    autopilot(world, 8);
    world.timeLeft = 47; // finished with 0:47 to spare
    return 'end';
  }
  return 'title';
}

/** A seeded world for the scenes; the live game uses Math.random instead. */
export { createSeededWorld };
