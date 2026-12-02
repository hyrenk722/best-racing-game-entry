import { buildDossier } from "./vendor/makefun-game.ts";
import {
  cpSync,
  existsSync,
  mkdirSync,
  readdirSync,
  statSync,
  writeFileSync,
} from "node:fs";
import { join } from "node:path";

const repoRoot = import.meta.dirname;
const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? "/output";

const DOSSIER_CAPS = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

function validate(): void {
  const gameDir = join(repoRoot, "game");
  const shotsDir = join(repoRoot, "screenshots");
  if (!existsSync(join(gameDir, "index.html"))) {
    throw new Error("validate: game/index.html is missing");
  }
  if (!existsSync(gameDir)) {
    throw new Error("validate: game/ is missing");
  }
  if (!existsSync(shotsDir)) {
    throw new Error("validate: screenshots/ is missing");
  }
  const shots = readdirSync(shotsDir).filter((name) => !name.startsWith("."));
  if (shots.length < 3 || shots.length > 4) {
    throw new Error(
      `validate: screenshots/ must hold 3 or 4 images, found ${shots.length}`,
    );
  }
  for (const name of shots) {
    const size = statSync(join(shotsDir, name)).size;
    if (size > 262144) {
      throw new Error(`validate: screenshot ${name} is ${size} bytes, over 262144`);
    }
  }
  const gameEntries = readdirSync(gameDir);
  if (gameEntries.length === 0) {
    throw new Error("validate: game/ is empty");
  }
}

function check_gate(): void {
  validate();
}

function build(): void {
  check_gate();
  mkdirSync(outDir, { recursive: true });
  cpSync(join(repoRoot, "game"), join(outDir, "game"), { recursive: true });
  cpSync(join(repoRoot, "screenshots"), join(outDir, "screenshots"), {
    recursive: true,
  });
  const dossier = buildDossier(repoRoot, DOSSIER_CAPS);
  writeFileSync(join(outDir, "dossier.json"), dossier);
}

build();
