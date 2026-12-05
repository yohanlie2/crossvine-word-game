// CROSSVINE: the rules, in one place. Every other file reads these numbers, so a
// balance change is a one-line edit here and never a hunt through the game.
export const GRID_SIZE = 9;
export const SEED_WORD = 'GARDEN';
export const RACK_SIZE = 7;
export const GOAL_WORDS = 8;
export const MAX_STRIKES = 3;
export const MIN_WORD = 3;
export const HINTS_PER_ROUND = 3;
export const ROUND_SECONDS = 240;

export const POINTS_PER_LETTER = 10;
export const POINTS_PER_CROSSING = 15;
export const STREAK_BONUS = 10;

// Rare letters pay extra when planted from the rack.
export const LETTER_BONUS = {
  J: 12, Q: 12, X: 12, Z: 12,
  K: 8,
  F: 5, H: 5, V: 5, W: 5, Y: 5,
};

// The colours of the garden: deep leaf green, cream tiles, gold for rare letters.
export const COLORS = {
  board: '#1d4a2e',
  boardDark: '#143522',
  tile: '#f7f0dc',
  tileText: '#2b3a24',
  gold: '#e9b44c',
  leaf: '#7ec850',
  red: '#e25f4b',
};
