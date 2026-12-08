// Hand-in script for Tiny Cup: Floodlight Champions.
// Copies the playable game and its four renders into the output
// folder, then asks the vendored make.fun library to seal them
// into a dossier the scorer can read.

import { cpSync, mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

const scriptFolder = dirname(fileURLToPath(import.meta.url));

const handInCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

function copyIntoOutput(outputFolder, folderName) {
  cpSync(join(scriptFolder, folderName), join(outputFolder, folderName), { recursive: true, force: true });
}

function sealHandIn() {
  const requested = process.env.MAKEFUN_OUTPUT_DIR || '/output';
  const outputFolder = resolve(requested);
  mkdirSync(outputFolder, { recursive: true });
  copyIntoOutput(outputFolder, 'game');
  copyIntoOutput(outputFolder, 'screenshots');
  const dossierBytes = buildDossier(outputFolder, handInCaps);
  writeFileSync(join(outputFolder, 'dossier.json'), dossierBytes);
  console.log(`Tiny Cup hand-in complete — dossier.json written to ${outputFolder} (${dossierBytes.length} bytes)`);
}
try {
  sealHandIn();
} catch (problem) {
  const message = problem instanceof Error ? problem.message : String(problem);
  console.error(`hand-in refused: ${message}`);
  process.exit(1);
}
