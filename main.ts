// EMBER LEDGER — hand-in program (Node 22, standard library only, run as `node main.ts`).
//
// The game itself is game/: static files a desktop browser opens offline (index.html, style.css
// and plain scripts under game/src/, one job per file; no build step, no network; it also runs
// straight from file://). This program copies game/ and
// screenshots/ into the output directory and writes dossier.json there with the vendored
// make.fun library, so the judge reads exactly what the scorer would rebuild.
//
//   MAKEFUN_OUTPUT_DIR=out node main.ts      (defaults to /output inside the grader)

import { cpSync, existsSync, mkdirSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const root = fileURLToPath(new URL('.', import.meta.url));
const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

/** The scorer's caps (its gate.json); only text_max_bytes shapes the dossier, the rest refuse. */
const CAPS: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

function copyEntry(): void {
  mkdirSync(outDir, { recursive: true });
  cpSync(join(root, 'game'), join(outDir, 'game'), { recursive: true });
  mkdirSync(join(outDir, 'screenshots'), { recursive: true });
  const shots = join(root, 'screenshots');
  if (existsSync(shots)) cpSync(shots, join(outDir, 'screenshots'), { recursive: true });
}

/** Plain-words problems with screenshots/, so a local run explains a refusal before submitting. */
function screenshotProblems(): string[] {
  const dir = join(outDir, 'screenshots');
  const problems: string[] = [];
  let names: string[] = [];
  try {
    names = readdirSync(dir).filter((n) => !n.startsWith('.') && statSync(join(dir, n)).isFile()).sort();
  } catch {
    return ['screenshots/ cannot be read'];
  }
  const max = CAPS.screenshots!.max;
  const maxBytes = CAPS.screenshots!.max_bytes;
  if (names.length === 0) problems.push('screenshots/ holds no image (3 or 4 PNG/JPEG renders, the first by name is the cover)');
  if (names.length > max) problems.push(`screenshots/ holds ${names.length} files, at most ${max} allowed`);
  for (const name of names) {
    const bytes = statSync(join(dir, name)).size;
    if (bytes > maxBytes) problems.push(`screenshots/${name} is ${bytes} bytes, over ${maxBytes}`);
    if (!/\.(png|jpe?g)$/i.test(name)) problems.push(`screenshots/${name} is not named as a PNG or JPEG`);
  }
  return problems;
}

copyEntry();
try {
  writeFileSync(join(outDir, 'dossier.json'), buildDossier(outDir, CAPS));
  console.log(`EMBER LEDGER handed in to ${outDir} (game/, screenshots/, dossier.json).`);
} catch (err) {
  if (!(err instanceof DossierError)) throw err;
  const extra = screenshotProblems();
  console.error(`main.ts: no dossier.json written: ${err.message}${err.limit ? ` (cap: ${err.limit})` : ''}`);
  for (const line of extra) console.error(`  ${line}`);
  process.exitCode = 1;
}
