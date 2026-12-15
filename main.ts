// main.ts — hands Twin Lanterns in: copies game/ and screenshots/ from
// this repository to the output directory and writes dossier.json with
// the kit's buildDossier. Runs on Node 22.18+ with no install step.
// Outside the grader, MAKEFUN_OUTPUT_DIR stands in for /output.

import { cpSync, existsSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { buildDossier } from "./vendor/makefun-game.ts";

const repoDir = dirname(fileURLToPath(import.meta.url));
const outputDir = process.env.MAKEFUN_OUTPUT_DIR ?? "/output";

// Start from a clean output so two runs write exactly the same bytes.
for (const name of ["game", "screenshots", "dossier.json"]) {
  const target = join(outputDir, name);
  if (existsSync(target)) rmSync(target, { recursive: true, force: true });
}
mkdirSync(outputDir, { recursive: true });

cpSync(join(repoDir, "game"), join(outputDir, "game"), { recursive: true });
cpSync(join(repoDir, "screenshots"), join(outputDir, "screenshots"), { recursive: true });

const dossier = buildDossier(outputDir, {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
});
writeFileSync(join(outputDir, "dossier.json"), dossier);

console.log(`Twin Lanterns handed in: game/, screenshots/ and dossier.json (${dossier.length} bytes) in ${outputDir}`);
