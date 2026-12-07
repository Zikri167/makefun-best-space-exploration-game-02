// The Cartographer's Wake — hand-in program (Node 22, standard library only).
// The game lives beside this file in game/ as plain static files a desktop
// browser plays offline. This program copies game/ and screenshots/ into the
// output directory (/output in the grader, MAKEFUN_OUTPUT_DIR locally) and
// writes dossier.json there with the vendored make.fun library, so the judge
// reads exactly the files the browser would load. Two runs write identical
// bytes: the copy is a straight recursive copy and the dossier builder is
// deterministic over the copied tree.
//
// Local check:  mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { lstatSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const repoRoot = fileURLToPath(new URL('.', import.meta.url));
const outputDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

mkdirSync(outputDir, { recursive: true });
cpSync(join(repoRoot, 'game'), join(outputDir, 'game'), { recursive: true });
mkdirSync(join(outputDir, 'screenshots'), { recursive: true });
if (existsSync(join(repoRoot, 'screenshots'))) {
  cpSync(join(repoRoot, 'screenshots'), join(outputDir, 'screenshots'), { recursive: true });
}

// The scorer's caps, mirrored so a local run refuses what the gate would
// refuse: at most 4 screenshots of 256 KiB, at most 993 entries and 48 MiB
// under game/, paths under game/ at most 1000 bytes, dossier text capped at
// 160 KiB.
const gateCaps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

try {
  const dossier = buildDossier(outputDir, gateCaps);
  writeFileSync(join(outputDir, 'dossier.json'), dossier);
  console.log('dossier.json written to ' + outputDir + ' (' + dossier.length + ' bytes)');
} catch (err) {
  if (!(err instanceof DossierError)) throw err;
  console.error('main.ts: no dossier.json written: ' + err.message);
  for (const problem of describeHandInProblems(outputDir)) {
    console.error('  ' + problem);
  }
  process.exitCode = 1;
}

/**
 * Plain-language list of hand-in problems a local run can spot before the
 * gate does: screenshot count, size and naming; game/ entry count and
 * total size; index.html presence and size. buildDossier stops at its
 * first refusal, so this walk names every problem at once.
 */
function describeHandInProblems(dir: string): string[] {
  const problems: string[] = [];
  const shotsDir = join(dir, 'screenshots');
  if (!existsSync(shotsDir)) {
    problems.push('screenshots/ is missing (it holds 3-4 PNG or JPEG renders, first by name the cover)');
  } else {
    const shots = readdirSync(shotsDir).filter((name) => !name.startsWith('.')).sort();
    if (shots.length < 3 || shots.length > 4) {
      problems.push('screenshots/ holds ' + shots.length + ' image(s); the gate wants 3 or 4');
    }
    for (const name of shots) {
      const size = lstatSync(join(shotsDir, name)).size;
      if (size > 262144) problems.push('screenshots/' + name + ' is ' + size + ' bytes (max 262144)');
      if (!/^[A-Za-z0-9_][A-Za-z0-9._-]{0,127}$/.test(name)) {
        problems.push('screenshots/' + name + ': names are letters, digits and . _ -, never starting with . or -');
      }
    }
  }
  const gameDir = join(dir, 'game');
  if (!existsSync(gameDir)) {
    problems.push('game/ is missing (the static game, index.html at its root)');
    return problems;
  }
  let entries = 0;
  let totalBytes = 0;
  let indexBytes = -1;
  const stack = [''];
  while (stack.length > 0) {
    const rel = stack.pop() as string;
    for (const entry of readdirSync(rel === '' ? gameDir : join(gameDir, rel), { withFileTypes: true })) {
      const path = rel === '' ? entry.name : rel + '/' + entry.name;
      entries += 1;
      if (entry.isDirectory()) stack.push(path);
      else if (entry.isFile()) {
        const size = lstatSync(join(gameDir, path)).size;
        totalBytes += size;
        if (path === 'index.html') indexBytes = size;
      } else {
        problems.push('game/' + path + ' is not a plain file (no symlinks or special files)');
      }
    }
  }
  if (entries > 993) problems.push('game/ has ' + entries + ' files and directories (max 993)');
  if (totalBytes > 50331648) problems.push('game/ totals ' + totalBytes + ' bytes (max 50331648)');
  if (indexBytes === -1) problems.push('game/index.html is missing');
  else if (indexBytes > 1048576) problems.push('game/index.html is ' + indexBytes + ' bytes (max 1048576)');
  return problems;
}
