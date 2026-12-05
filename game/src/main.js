// CROSSVINE: boot. Wires the world, the input and the render together, and
// stages a screenshot scene when the page is opened with ?shot=start|play|end.
import { createWorld } from './world.js';
import { createSeededWorld, stageShot } from './shots.js';
import { createInput } from './input.js';
import { createRenderer } from './render.js';

const $ = (id) => document.getElementById(id);
const el = {
  board: $('board'),
  boardWrap: $('board-wrap'),
  rack: $('rack'),
  score: $('score'),
  wordsLeft: $('words-left'),
  streak: $('streak'),
  strikes: $('strikes'),
  hints: $('hints'),
  message: $('message'),
  dirLabel: $('dir-label'),
  screenTitle: $('screen-title'),
  screenEnd: $('screen-end'),
  playArea: $('play-area'),
  endTitle: $('end-title'),
  endStats: $('end-stats'),
};

const params = new URLSearchParams(location.search);
const shot = params.get('shot');
const seed = Number(params.get('seed') ?? 1) || 1;

const world = shot ? createSeededWorld(seed) : createWorld(Math.random);
let renderer;
const input = createInput(world, {
  onChange: (reason) => renderer.renderAll(reason),
  onGameOver: () => renderer.showScreen('end'),
});
renderer = createRenderer(world, input, el);

function newRound() {
  world.reset();
  input.clearAll();
  renderer.renderAll();
  renderer.showScreen('play');
}

$('btn-start').addEventListener('click', () => renderer.showScreen('play'));
$('btn-again').addEventListener('click', newRound);
$('btn-plant').addEventListener('click', () => input.plant());
$('btn-clear').addEventListener('click', () => { input.clearDraft(); renderer.renderAll(); });
$('btn-dir').addEventListener('click', () => input.toggleDir());
$('btn-hint').addEventListener('click', () => input.useHint());
document.addEventListener('keydown', (event) => {
  if (event.target && (event.target.tagName === 'INPUT' || event.target.tagName === 'TEXTAREA')) return;
  input.onKey(event);
});

if (shot) {
  const screen = stageShot(shot, world, input);
  renderer.renderAll();
  renderer.showScreen(screen);
} else {
  renderer.renderAll();
  renderer.showScreen('title');
}
