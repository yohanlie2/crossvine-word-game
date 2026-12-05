// CROSSVINE's input: clicks and keys, turned into moves. It owns the draft —
// the word the player is spelling, its anchor cell and its direction — and
// hands finished words to the world. render.js draws the draft as ghost letters.
import { DIR_ACROSS, DIR_DOWN, pathCells } from './world.js';

export function createInput(world, hooks) {
  const input = {
    anchor: null, // { r, c } or null
    dir: DIR_ACROSS,
    draft: '',
    hintMove: null,
  };

  /** The board cells the draft would cover, or null when it runs off the board. */
  input.draftCells = () => {
    if (!input.anchor) return null;
    return pathCells(input.anchor, input.dir, Math.max(input.draft.length, 1));
  };

  input.clearDraft = () => {
    input.draft = '';
    input.hintMove = null;
  };

  input.clearAll = () => {
    input.anchor = null;
    input.dir = DIR_ACROSS;
    input.clearDraft();
  };

  /** Click a board cell: pick it as the anchor, click it again to turn the word. */
  input.clickCell = (r, c) => {
    if (world.over) return;
    if (input.anchor && input.anchor.r === r && input.anchor.c === c) {
      input.dir = input.dir === DIR_ACROSS ? DIR_DOWN : DIR_ACROSS;
    } else {
      input.anchor = { r, c };
      input.dir = DIR_ACROSS;
      input.draft = '';
    }
    input.hintMove = null;
    hooks.onChange();
  };

  /** Type a letter: it lands on the next cell of the word's path. */
  input.typeLetter = (letter) => {
    if (world.over || !input.anchor) return;
    if (input.draft.length >= 9) return;
    input.draft += letter;
    hooks.onChange();
  };

  input.backspace = () => {
    input.draft = input.draft.slice(0, -1);
    hooks.onChange();
  };

  input.toggleDir = () => {
    input.dir = input.dir === DIR_ACROSS ? DIR_DOWN : DIR_ACROSS;
    hooks.onChange();
  };

  /** Enter: plant the draft, or shake the board when it cannot be planted. */
  input.plant = () => {
    if (world.over || !input.anchor || input.draft.length === 0) return;
    const word = input.draft.toUpperCase();
    const ok = world.plant(word, input.anchor, input.dir);
    input.clearAll();
    hooks.onChange(ok ? 'planted' : 'rejected');
    if (world.over) hooks.onGameOver();
  };

  /** A hint: the world finds a move and the draft shows it, ready to plant. */
  input.useHint = () => {
    if (world.over) return;
    const move = world.hint();
    if (!move) {
      world.message = world.hintsLeft <= 0 ? 'No hints left this round.' : 'No move found — try another square.';
      hooks.onChange();
      return;
    }
    input.anchor = move.anchor;
    input.dir = move.dir;
    input.draft = move.word;
    input.hintMove = move;
    hooks.onChange();
  };

  input.onKey = (event) => {
    if (world.over) return;
    if (event.key === 'Enter') { input.plant(); return; }
    if (event.key === 'Backspace') { input.backspace(); return; }
    if (event.key === 'Escape') { input.clearAll(); hooks.onChange(); return; }
    if (event.key === 'Tab' || event.key === ' ') { event.preventDefault(); input.toggleDir(); return; }
    if (/^[a-zA-Z]$/.test(event.key)) input.typeLetter(event.key.toUpperCase());
  };

  return input;
}
