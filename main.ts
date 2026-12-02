// Nusantara Rush — hand-in program (Node 22, standard library only).
// Copies game/ and screenshots/ from beside this file into /output and writes
// /output/dossier.json with the vendored make.fun library, exactly as the kit
// asks. Outside the grader, MAKEFUN_OUTPUT_DIR stands in for /output:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
// The output directory itself is never removed (on the grader /output is a
// mount); only the entries inside it are cleared before the fresh copy.

import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// Safety: the program clears game/, screenshots/ and dossier.json inside the
// output directory, so it must never be the repository itself or one of the
// source folders it copies from.
const resolvedOut = resolve(out);
for (const forbidden of [here, join(here, 'game'), join(here, 'screenshots')]) {
  if (resolvedOut === resolve(forbidden)) {
    console.error(`main.ts: refusing to use ${out} as the output directory: it holds the entry's own files`);
    process.exit(1);
  }
}

// Clear the previous run's files from inside the output directory, but keep
// the directory itself: /output is a mount on the grader.
mkdirSync(out, { recursive: true });
for (const entry of ['game', 'screenshots', 'dossier.json']) {
  const path = join(out, entry);
  if (existsSync(path)) rmSync(path, { recursive: true, force: true });
}

cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
if (existsSync(join(here, 'screenshots'))) {
  cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });
}

// The scorer's own caps, as the kit's RULES.txt lists them: the dossier text
// is capped at 160 KiB, at most 4 screenshots of 256 KiB each, game/ at most
// 993 files and 48 MiB, paths at most 1,000 bytes.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

try {
  writeFileSync(join(out, 'dossier.json'), buildDossier(out, caps));
} catch (err) {
  if (err instanceof DossierError) {
    console.error(`main.ts: no dossier.json written: ${err.message}`);
    process.exitCode = 1;
  } else {
    throw err;
  }
}

if (process.exitCode !== 1) {
  // Verify the hand-in before reporting success: the dossier must parse,
  // game/index.html must be there, and screenshots/ must hold 3 or 4 images.
  const dossierPath = join(out, 'dossier.json');
  const dossierText = readFileSync(dossierPath, 'utf8');
  JSON.parse(dossierText);
  if (!existsSync(join(out, 'game', 'index.html'))) {
    throw new Error('main.ts: game/index.html is missing from the output');
  }
  const shots = readdirSync(join(out, 'screenshots')).filter((n) => !n.startsWith('.'));
  if (shots.length < 3 || shots.length > 4) {
    throw new Error(`main.ts: screenshots/ holds ${shots.length} images, expected 3 or 4`);
  }
  const gameFiles = readdirSync(join(out, 'game'), { recursive: true });
  console.log(
    `main.ts: Nusantara Rush handed in: ${gameFiles.length} game entries, ` +
    `${shots.length} screenshots, dossier.json ${statSync(dossierPath).size} bytes`,
  );
}
