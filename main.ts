// EMBERFALL — The Lantern Descent: grader entry point.
// Copies game/ and screenshots/ next to this file into the output
// directory and writes dossier.json there via the vendored library.
// Deterministic: same input tree, byte-identical output tree.
import { cpSync, existsSync, mkdirSync, readdirSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

const here = dirname(fileURLToPath(import.meta.url));
const outDir = resolve(process.env.MAKEFUN_OUTPUT_DIR || '/output');

function main() {
  mkdirSync(outDir, { recursive: true });
  for (const name of ['game', 'screenshots']) {
    const src = join(here, name);
    if (!existsSync(src)) {
      console.error('missing required directory: ' + name);
      process.exit(1);
    }
    cpSync(src, join(outDir, name), { recursive: true, force: true });
  }
  const dossier = buildDossier(outDir, {
    text_max_bytes: 163840,
    screenshots: { max: 4, max_bytes: 262144 },
    game_max_files: 993,
    game_max_bytes: 50331648,
  });
  writeFileSync(join(outDir, 'dossier.json'), dossier);
  const count = (dir) =>
    readdirSync(dir, { recursive: true }).filter((p) => !String(p).endsWith('/')).length;
  const copied = count(join(outDir, 'game')) + count(join(outDir, 'screenshots'));
  if (copied === 0) {
    console.error('no files were copied to the output directory');
    process.exit(1);
  }
  console.log(
    'EMBERFALL: copied ' + copied + ' files, dossier (' + dossier.length +
    ' bytes) written to ' + join(outDir, 'dossier.json')
  );
}

try {
  main();
} catch (err) {
  console.error('grader failed: ' + (err && err.message ? err.message : String(err)));
  process.exit(1);
}
