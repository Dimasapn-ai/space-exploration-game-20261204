// main.ts — hands the Halcyon Reach entry in.
//
// The game is plain static files under game/ (game/index.html plus its ES
// modules, no library, no network request). This program copies game/ and
// screenshots/ from beside this file into the output directory and writes
// output/dossier.json with the make.fun library's buildDossier, so the
// judge can read the entry.
//
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
//
// Outside the grader, MAKEFUN_OUTPUT_DIR stands in for /output.
// Runs on Node 22.18+ (the grader runs Node 22), standard library only.

import { cpSync, existsSync, lstatSync, mkdirSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const repoRoot = fileURLToPath(new URL('.', import.meta.url));
const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// The scorer's caps for this bounty: game/ at most 993 entries / 48 MiB,
// screenshots at most 4 files of 256 KiB, dossier text at most 160 KiB.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

function countEntries(dir: string): number {
  let total = 0;
  const stack = [dir];
  while (stack.length > 0) {
    const current = stack.pop()!;
    for (const entry of readdirSync(current, { withFileTypes: true })) {
      total += 1;
      if (entry.isDirectory()) stack.push(join(current, entry.name));
    }
  }
  return total;
}

function describeProblem(out: string, err: Error): string {
  // buildDossier stops at the first problem it meets; name the obvious
  // suspects beside it so a local run is diagnosable at a glance.
  const lines = [`main.ts: no dossier.json written: ${err.message}`];
  const gameDir = join(out, 'game');
  const shotsDir = join(out, 'screenshots');
  if (!existsSync(join(gameDir, 'index.html'))) {
    lines.push('  - game/index.html is missing');
  } else {
    const indexBytes = lstatSync(join(gameDir, 'index.html')).size;
    if (indexBytes > 1024 * 1024) lines.push(`  - game/index.html is ${indexBytes} bytes (max 1 MiB)`);
  }
  if (existsSync(gameDir)) {
    const entries = countEntries(gameDir);
    if (entries > 993) lines.push(`  - game/ holds ${entries} files and directories (max 993)`);
  }
  if (existsSync(shotsDir)) {
    const shots = readdirSync(shotsDir).filter((n) => !n.startsWith('.')).sort();
    if (shots.length === 0) lines.push('  - screenshots/ holds no image');
    if (shots.length > 4) lines.push(`  - screenshots/ holds ${shots.length} files (max 4)`);
    for (const name of shots) {
      const bytes = lstatSync(join(shotsDir, name)).size;
      if (bytes > 262144) lines.push(`  - screenshots/${name} is ${bytes} bytes (max 256 KiB)`);
    }
  } else {
    lines.push('  - screenshots/ is missing');
  }
  return lines.join('\n');
}

mkdirSync(outDir, { recursive: true });
cpSync(join(repoRoot, 'game'), join(outDir, 'game'), { recursive: true });
mkdirSync(join(outDir, 'screenshots'), { recursive: true });
if (existsSync(join(repoRoot, 'screenshots'))) {
  cpSync(join(repoRoot, 'screenshots'), join(outDir, 'screenshots'), { recursive: true });
}

try {
  const dossier = buildDossier(outDir, caps);
  writeFileSync(join(outDir, 'dossier.json'), dossier);
  console.log(`main.ts: wrote ${join(outDir, 'dossier.json')} (${Buffer.byteLength(dossier, 'utf8')} bytes)`);
} catch (err) {
  if (err instanceof DossierError) {
    console.error(describeProblem(outDir, err));
    process.exitCode = 1;
  } else {
    throw err;
  }
}
