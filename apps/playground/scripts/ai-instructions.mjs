/**
 * Writes the application's INSTRUCTIONS FOR AN AI AGENT into `doc/ai/`
 * (doc/ADR/0032-ai-instructions.md): `instructions.md` — how a page works,
 * the rules, the recipes and the catalog — and `catalog.json`, the catalog
 * as data. Both are made from the application's registries, so they are
 * written by this script and never by hand.
 *
 *   pnpm ai:instructions          write the files
 *   pnpm ai:instructions --check  fail when a file on disk is not what would be written
 *
 * `--check` is part of `pnpm check`: a widget, an action or a setting changed
 * without the instructions written again fails the build.
 */
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { withHost } from "./host.mjs";

const folder = fileURLToPath(new URL("../../../doc/ai/", import.meta.url));
const check = process.argv.includes("--check");

const files = await withHost(async (load) => (await load("/src/ai/build.ts")).instructionFiles());

const onDisk = async (name) => readFile(`${folder}${name}`, "utf8").catch(() => undefined);

if (check) {
  const stale = [];
  for (const [name, text] of Object.entries(files)) {
    if ((await onDisk(name)) !== text) stale.push(name);
  }
  if (stale.length > 0) {
    console.error(`doc/ai is out of date: ${stale.join(", ")}. Run "pnpm ai:instructions" and commit what it writes.`);
    process.exit(1);
  }
  console.log(`doc/ai is up to date (${Object.keys(files).join(", ")}).`);
} else {
  await mkdir(folder, { recursive: true });
  for (const [name, text] of Object.entries(files)) {
    await writeFile(`${folder}${name}`, text);
    console.log(`wrote doc/ai/${name} (${text.length} characters)`);
  }
}
