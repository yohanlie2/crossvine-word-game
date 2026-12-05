// CROSSVINE — a word game for the make.fun bounty
// "Build a Word Game People Want to Play".
//
// The game itself is the static site under game/ (game/index.html and its ES
// modules, no libraries, no network): a 9x9 crossword vine where every word
// you plant must cross a word already on the board, with a 4-minute clock, a
// rack of letter tiles, streak bonuses and three strikes. This file is only
// the hand-in: it copies game/ and screenshots/ from beside it into the
// output directory and writes the dossier.json the judge reads, using the
// vendored make.fun library. Run it locally with MAKEFUN_OUTPUT_DIR set:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
// and serve the game itself with `node serve.ts` (http://localhost:8080).

import { cpSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { lstatSync, readdirSync } from 'node:fs';
import { join as joinPath } from 'node:path';
import { fileURLToPath as urlToPath } from 'node:url';
import {
  buildDossier,
  DOSSIER_MAX_BYTES,
  DOSSIER_MAX_IMAGES,
  DossierError,
  GAME_PATH_MAX_BYTES,
  INDEX_HTML_MAX_BYTES,
  type DossierCaps,
} from './vendor/makefun-game.ts';

// Where the game lives, and where the hand-in goes. The grader runs this
// with /output as the destination; locally MAKEFUN_OUTPUT_DIR stands in.
const repoDir = urlToPath(new URL('.', import.meta.url));
const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// The scorer's caps, from the bounty's gate: only text_max_bytes shapes the
// dossier's bytes; the rest refuse an entry the scorer would refuse (more
// than 4 screenshots or one over 256 KiB; more than 993 files in game/ or
// 48 MiB of game files in all, or a path under game/ over 1000 bytes: game/
// counts beside /output's own 1000-entry cap, its screenshots/ and
// dossier.json).
const caps: DossierCaps = {
  text_max_bytes: 160 * 1024,
  screenshots: { max: 4, max_bytes: 256 * 1024 },
  game_max_files: 993, // 1000 minus the entries /output adds beside game/
  game_max_bytes: 48 * 1024 * 1024,
  game_path_max_bytes: 1000,
};

function stageFiles(): void {
  mkdirSync(outDir, { recursive: true });
  cpSync(joinPath(repoDir, 'game'), joinPath(outDir, 'game'), { recursive: true });
  const shots = joinPath(repoDir, 'screenshots');
  if (existsSync(shots)) {
    mkdirSync(joinPath(outDir, 'screenshots'), { recursive: true });
    cpSync(shots, joinPath(outDir, 'screenshots'), { recursive: true });
  }
}

try {
  stageFiles();
  writeFileSync(joinPath(outDir, 'dossier.json'), buildDossier(outDir, caps));
} catch (err) {
  if (!(err instanceof DossierError)) throw err;
  // buildDossier stops at its first refusal; list every one, so a local run
  // says what to fix before the entry is submitted. The grader keeps a run's
  // output from you, so a local run (above) is where you read this.
  for (const line of listRefusals(outDir)) console.error(`  ${line}`);
  console.error(`main.ts: no dossier.json written: ${err.message}`);
  process.exitCode = 1;
}

// ---- every refusal at once, in the entry's own words ----
//
// buildDossier refuses at the first problem it meets, so its own error names
// only one thing. These helpers walk the same directories and report all of
// them, so one local run shows everything to fix.

function fmt(n: number): string {
  return n.toLocaleString('en-US');
}

function isDirectory(path: string): boolean {
  try {
    return lstatSync(path).isDirectory();
  } catch {
    return false;
  }
}

/** Every entry under `dir`: files with their sizes, directories, and links or special files. */
function walkDir(dir: string): { files: { rel: string; bytes: number }[]; dirs: string[]; odd: string[] } {
  const files: { rel: string; bytes: number }[] = [];
  const dirs: string[] = [];
  const odd: string[] = [];
  const pending = [''];
  while (pending.length > 0) {
    const rel = pending.pop()!;
    let entries;
    try {
      entries = readdirSync(rel === '' ? dir : joinPath(dir, rel), { withFileTypes: true });
    } catch {
      odd.push(rel === '' ? '(root)' : rel);
      continue;
    }
    for (const e of entries) {
      const p = rel === '' ? e.name : `${rel}/${e.name}`;
      if (e.isDirectory()) {
        dirs.push(p);
        pending.push(p);
      } else if (e.isFile()) {
        files.push({ rel: p, bytes: lstatSync(joinPath(dir, p)).size });
      } else {
        odd.push(p);
      }
    }
  }
  return { files, dirs, odd };
}

/** The first 8 bytes of a file, or null when it cannot be read. */
function headBytes(path: string): Buffer | null {
  try {
    return readFileSync(path).subarray(0, 8);
  } catch {
    return null;
  }
}

function listRefusals(out: string): string[] {
  const problems: string[] = [];
  const gameDir = joinPath(out, 'game');
  if (!isDirectory(gameDir)) {
    problems.push('dossier: game/ is missing or not a directory (it holds the static files, index.html at its root)');
    return problems;
  }
  const tree = walkDir(gameDir);
  const maxEntries = caps.game_max_files ?? Infinity;
  const maxBytes = caps.game_max_bytes ?? Infinity;
  const maxPath = caps.game_path_max_bytes ?? GAME_PATH_MAX_BYTES;
  const entries = tree.files.length + tree.dirs.length;
  if (entries > maxEntries) {
    problems.push(`dossier cap: game/ has ${fmt(entries)} files and directories (max ${fmt(maxEntries)})`);
  }
  const total = tree.files.reduce((sum, f) => sum + f.bytes, 0);
  if (total > maxBytes) {
    const biggest = [...tree.files].sort((a, b) => b.bytes - a.bytes).slice(0, 3);
    problems.push(
      `dossier cap: game/'s files come to ${fmt(total)} bytes (max ${fmt(maxBytes)}); the largest: ${biggest.map((f) => `game/${f.rel} (${fmt(f.bytes)} bytes)`).join(', ')}`,
    );
  }
  for (const f of tree.files) {
    if (Buffer.byteLength(f.rel) > maxPath) {
      problems.push(`dossier cap: game/${f.rel} is a path of ${fmt(Buffer.byteLength(f.rel))} bytes (max ${fmt(maxPath)})`);
    }
  }
  for (const p of tree.odd) {
    problems.push(`dossier: game/${p} is a symbolic link or special file (game/ holds plain files and directories only)`);
  }
  const index = tree.files.find((f) => f.rel === 'index.html');
  if (tree.dirs.includes('index.html')) {
    problems.push('dossier: game/index.html is a directory, not the page');
  } else if (index === undefined) {
    problems.push('dossier: game/index.html is missing (the page a browser opens, at game/\'s root)');
  } else if (index.bytes > INDEX_HTML_MAX_BYTES) {
    problems.push(`dossier cap: game/index.html is ${fmt(index.bytes)} bytes (max ${fmt(INDEX_HTML_MAX_BYTES)})`);
  }

  const shotsDir = joinPath(out, 'screenshots');
  const maxShots = Math.min(caps.screenshots?.max ?? DOSSIER_MAX_IMAGES, DOSSIER_MAX_IMAGES);
  const maxShot = Math.min(caps.screenshots?.max_bytes ?? DOSSIER_MAX_BYTES, DOSSIER_MAX_BYTES);
  if (!isDirectory(shotsDir)) {
    problems.push('dossier: screenshots/ is missing or not a directory (it holds your PNG or JPEG screenshots, the first by name the cover)');
    return problems;
  }
  let shots: string[];
  try {
    shots = readdirSync(shotsDir, { withFileTypes: true })
      .filter((e) => e.isFile() && !e.name.startsWith('.'))
      .map((e) => e.name)
      .sort();
  } catch {
    problems.push('dossier: screenshots/ cannot be read');
    return problems;
  }
  if (shots.length === 0) problems.push('dossier: screenshots/ holds no image (the first by name is the cover)');
  if (shots.length > maxShots) {
    problems.push(`dossier cap: screenshots/ has ${fmt(shots.length)} files (max ${fmt(maxShots)}): ${shots.join(', ')}`);
  }
  const pngMagic = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  for (const name of shots) {
    const path = joinPath(shotsDir, name);
    if (!/^[A-Za-z0-9_][A-Za-z0-9._-]{0,127}$/.test(name)) {
      problems.push(`dossier: screenshots/${name}: a name is letters, digits and . _ -, 1 to 128 characters, not starting with . or -`);
    }
    const bytes = lstatSync(path).size;
    if (bytes > maxShot) {
      problems.push(`dossier cap: screenshots/${name} is ${fmt(bytes)} bytes (max ${fmt(maxShot)})`);
    }
    const head = headBytes(path);
    const isPng = head !== null && head.equals(pngMagic);
    const isJpeg = head !== null && head[0] === 0xff && head[1] === 0xd8 && head[2] === 0xff;
    if (!isPng && !isJpeg) {
      problems.push(`dossier: screenshots/${name} is neither a PNG nor a JPEG (screenshots/ holds only the images)`);
    }
  }
  return problems;
}
