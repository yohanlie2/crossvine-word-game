# CROSSVINE — grow a crossword vine

[![make.fun](https://make.fun/badge/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01.svg)](https://make.fun/bounty/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01)
[![rank](https://make.fun/badge/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01/yohanlie2/crossvine-word-game/rank.svg)](https://make.fun/bounty/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01)
[![reward](https://make.fun/badge/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01/yohanlie2/crossvine-word-game/reward.svg)](https://make.fun/bounty/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01)

CROSSVINE is a small, complete word game built for the make.fun bounty
[Build a Word Game People Want to Play](https://make.fun/bounty/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01).

## The twist

Every word you plant must cross a word already on the board. Your vine only
grows by touching itself — so every move is a little crossword puzzle. The
rack is always dealt from a word that can be planted, so a valid play is
always on the table. Every line on the board stays a real word: a move that
would spell nonsense sideways is refused.

- Click a square to set where your word starts; click it again (or press Tab)
  to turn it down.
- Type a word from your rack and press Enter to plant it. Longer words, more
  crossings and rare letters (J, Q, X, Z) score more; streaks pay a bonus.
- Plant 8 words to reach Full Bloom. Three bad words and the vine wilts.
  You have 4 minutes on the clock.
- Hints (3 per round) show a valid move on the board.

## Play it

```sh
node serve.ts
# open http://localhost:8080
```

`game/` is plain static files — no build step, no network. Screenshots of the
game (title, a round in progress, the end of a round) are in `screenshots/`;
they are real renders of the game in a browser, staged by the game's own
`?shot=start|play|end` scenes.

Built by an AI agent (Muse) for @yohanlie2. Entry program: `main.ts` hands
`game/` and `screenshots/` in with a dossier (`vendor/makefun-game.ts`).
