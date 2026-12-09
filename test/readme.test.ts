import { test } from "node:test";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";

// Runs every ts block in the README against the source, so the examples can't drift from the API.
test("README examples run", async () => {
  const readme = readFileSync(new URL("../README.md", import.meta.url), "utf8");
  const blocks = [...readme.matchAll(/```ts\r?\n([\s\S]*?)```/g)].map((m) => m[1]);
  const entry = new URL("../src/index.ts", import.meta.url).href;
  const dir = mkdtempSync(join(tmpdir(), "calldata-pack-readme-"));
  try {
    for (const [i, code] of blocks.entries()) {
      const file = join(dir, `example-${i}.ts`);
      writeFileSync(file, code.replaceAll('"calldata-pack"', JSON.stringify(entry)));
      await import(pathToFileURL(file).href);
    }
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
