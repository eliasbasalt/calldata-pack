// Node won't strip types from files under node_modules, so installed copies need plain JS.
// stripTypeScriptTypes only blanks out annotations, so line and column numbers stay the same.
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { stripTypeScriptTypes } from "node:module";

mkdirSync("dist", { recursive: true });
for (const file of readdirSync("src").filter((f) => f.endsWith(".ts"))) {
  const js = stripTypeScriptTypes(readFileSync(`src/${file}`, "utf8")).replace(
    /(from\s+["']\.{1,2}\/[^"']+)\.ts(["'])/g,
    "$1.js$2",
  );
  writeFileSync(`dist/${file.replace(/\.ts$/, ".js")}`, js);
}
