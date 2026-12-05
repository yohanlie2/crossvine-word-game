// CROSSVINE's render: the world and the draft, drawn as DOM. No game logic here —
// it reads world + input and paints the board, the rack, the score and the screens.
import { GRID_SIZE, GOAL_WORDS, MAX_STRIKES } from './config.js';
import { letterBonus } from './words.js';
import { pathCells, DIR_ACROSS } from './world.js';

export function createRenderer(world, input, el) {
  const cells = [];
  for (let r = 0; r < GRID_SIZE; r += 1) {
    cells[r] = [];
    for (let c = 0; c < GRID_SIZE; c += 1) {
      const cell = document.createElement('div');
      cell.className = 'cell';
      cell.dataset.r = r;
      cell.dataset.c = c;
      cell.addEventListener('click', () => input.clickCell(r, c));
      el.board.appendChild(cell);
      cells[r][c] = cell;
    }
  }

  /** Which rack tiles the draft has already spent, by rack index. */
  function spentRackTiles() {
    const spent = new Set();
    if (!input.anchor || input.draft.length === 0) return spent;
    const path = pathCells(input.anchor, input.dir, input.draft.length);
    if (!path) return spent;
    for (let i = 0; i < input.draft.length; i += 1) {
      if (world.grid[path[i].r][path[i].c]) continue; // a crossing letter is free
      const letter = input.draft[i];
      for (let t = 0; t < world.rack.length; t += 1) {
        if (!spent.has(t) && world.rack[t] === letter) { spent.add(t); break; }
      }
    }
    return spent;
  }

  function renderBoard() {
    const draftCells = input.draftCells();
    const check = input.draft.length >= 3 && input.anchor
      ? world.validate(input.draft.toUpperCase(), input.anchor, input.dir)
      : null;
    for (let r = 0; r < GRID_SIZE; r += 1) {
      for (let c = 0; c < GRID_SIZE; c += 1) {
        const cell = cells[r][c];
        const letter = world.grid[r][c];
        cell.className = 'cell';
        cell.textContent = letter ?? '';
        if (letter) cell.classList.add('filled');
        if (input.anchor && input.anchor.r === r && input.anchor.c === c) {
          cell.classList.add('anchor');
        }
        if (input.hintMove && input.hintMove.anchor.r === r && input.hintMove.anchor.c === c) {
          cell.classList.add('hint');
        }
        if (draftCells) {
          const at = draftCells.findIndex((p) => p.r === r && p.c === c);
          if (at >= 0 && at < input.draft.length) {
            cell.classList.add('ghost');
            cell.classList.add(check ? (check.ok ? 'ghost-ok' : 'ghost-bad') : 'ghost-mid');
            if (!letter) cell.textContent = input.draft[at];
          }
        }
      }
    }
    el.dirLabel.textContent = input.dir === DIR_ACROSS ? 'Across →' : 'Down ↓';
  }

  function renderRack() {
    const spent = spentRackTiles();
    el.rack.innerHTML = '';
    world.rack.forEach((letter, i) => {
      const tile = document.createElement('button');
      tile.className = 'tile' + (spent.has(i) ? ' spent' : '');
      const bonus = letterBonus(letter);
      tile.innerHTML = `<span class="tile-letter">${letter}</span>` +
        (bonus ? `<span class="tile-bonus">+${bonus}</span>` : '');
      tile.addEventListener('click', () => input.typeLetter(letter));
      el.rack.appendChild(tile);
    });
  }

  function renderHud() {
    el.score.textContent = world.score;
    el.wordsLeft.textContent = `${world.planted.length - 1} / ${GOAL_WORDS} words`;
    el.streak.textContent = world.streak > 1 ? `🔥 ${world.streak} in a row` : 'No streak yet';
    el.strikes.textContent = '●'.repeat(MAX_STRIKES - world.strikes) + '○'.repeat(world.strikes);
    el.strikes.classList.toggle('danger', world.strikes === MAX_STRIKES - 1);
    const mins = Math.floor(world.timeLeft / 60);
    const secs = world.timeLeft % 60;
    el.time.textContent = `${mins}:${String(secs).padStart(2, '0')}`;
    el.time.classList.toggle('danger', world.timeLeft <= 30 && !world.over);
    el.hints.textContent = `Hints: ${world.hintsLeft}`;
    el.message.textContent = world.message;
    el.message.classList.toggle('bad', world.message.includes('not in') || world.message.includes('must cross') || world.message.includes('wilted') || world.message.includes('clashes') || world.message.includes('left in') || world.message.includes('Too short') || world.message.includes('off the board') || world.message.includes('Click a square'));
    el.message.classList.toggle('good', world.message.includes('planted!') || world.message.includes('Full bloom'));
  }

  function renderAll(reason) {
    renderBoard();
    renderRack();
    renderHud();
    if (reason === 'planted' && world.lastGain > 0) {
      const pop = document.createElement('div');
      pop.className = 'gain-pop';
      pop.textContent = `+${world.lastGain}`;
      el.boardWrap.appendChild(pop);
      setTimeout(() => pop.remove(), 1400);
    }
    if (reason === 'rejected') {
      el.board.classList.remove('shake');
      void el.board.offsetWidth; // restart the shake animation
      el.board.classList.add('shake');
    }
  }

  function showScreen(name) {
    el.screenTitle.classList.toggle('hidden', name !== 'title');
    el.screenEnd.classList.toggle('hidden', name !== 'end');
    el.playArea.classList.toggle('dimmed', name !== 'play');
    if (name === 'end') {
      el.endTitle.textContent = world.won ? '🌻 FULL BLOOM!' : '🥀 THE VINE WILTED';
      const best = world.bestWord();
      el.endStats.innerHTML =
        `<div><b>${world.score}</b> points</div>` +
        `<div><b>${world.planted.length - 1}</b> words planted</div>` +
        `<div>Longest word: <b>${world.longestWord() || '—'}</b></div>` +
        `<div>Best word: <b>${best.word || '—'}</b> (+${best.points})</div>` +
        `<div>Best streak: <b>${world.bestStreak}</b></div>`;
    }
  }

  return { renderAll, showScreen };
}
