import { createHash } from "node:crypto";
import { readdir, readFile } from "node:fs/promises";
import { spawn } from "node:child_process";
import { join, relative } from "node:path";

const generatedDirectories = [
  "generated/openapi",
  "frontend/src/api/generated",
  "backend/src/generated",
];

async function snapshot(directory) {
  const files = new Map();

  async function visit(path) {
    let entries;
    try {
      entries = await readdir(path, { withFileTypes: true });
    } catch (error) {
      if (error.code === "ENOENT") return;
      throw error;
    }

    for (const entry of entries) {
      const entryPath = join(path, entry.name);
      if (entry.isDirectory()) {
        await visit(entryPath);
      } else if (entry.isFile()) {
        const content = await readFile(entryPath);
        const key = relative(directory, entryPath).replaceAll("\\", "/");
        files.set(key, createHash("sha256").update(content).digest("hex"));
      }
    }
  }

  await visit(directory);
  return files;
}

const before = new Map();
for (const directory of generatedDirectories) {
  before.set(directory, await snapshot(directory));
}

const npmCli = process.env.npm_execpath;
if (!npmCli) {
  throw new Error("Run generate:check through npm so the npm CLI path is available.");
}

const child = spawn(process.execPath, [npmCli, "run", "generate"], {
  stdio: "inherit",
});

const exitCode = await new Promise((resolve, reject) => {
  child.once("error", reject);
  child.once("exit", (code) => resolve(code ?? 1));
});

if (exitCode !== 0) process.exit(exitCode);

let changed = false;
for (const directory of generatedDirectories) {
  const previous = before.get(directory);
  const next = await snapshot(directory);
  const paths = new Set([...previous.keys(), ...next.keys()]);
  for (const path of paths) {
    if (previous.get(path) !== next.get(path)) {
      console.error(`Generated output differs: ${join(directory, path)}`);
      changed = true;
    }
  }
}

if (changed) {
  console.error("Run `npm run generate` and commit the updated generated files.");
  process.exitCode = 1;
} else {
  console.log("Generated output is up to date.");
}
