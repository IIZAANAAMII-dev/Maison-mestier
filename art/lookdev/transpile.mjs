// node art/lookdev/transpile.mjs <serve-root>
// Prepares the static root used by the plate renderer (render.html): transpiles the shared stand module
// (components/trace/hero/stand-v4.ts) to plain ES modules and links three.js and this folder.
//   <root>/gen/stand-v4.js   the module, imports "three" and "three/examples/jsm/…" (import map in render.html)
//   <root>/gen/paths.js      M_PATH from components/graphics/paths.ts
//   <root>/three, <root>/node_modules, <root>/lookdev   symlinks
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import ts from "typescript";

const here = path.dirname(fileURLToPath(import.meta.url));
const repo = path.resolve(here, "../..");
const root = path.resolve(process.argv[2] || "serve");
fs.mkdirSync(path.join(root, "gen"), { recursive: true });
const link = (target, name) => { const p = path.join(root, name); try { fs.unlinkSync(p); } catch {} fs.symlinkSync(target, p); };
link(path.join(repo, "node_modules/three"), "three");
link(path.join(repo, "node_modules"), "node_modules");
link(here, "lookdev");
// STAND_SRC=<file.ts> transpiles a working copy of the stand module instead of the repository's (look development)
const compile = (src, out, rewrite = {}) => {
  const file = src.endsWith("stand-v4.ts") && process.env.STAND_SRC ? path.resolve(process.env.STAND_SRC) : path.join(repo, src);
  const code = fs.readFileSync(file, "utf8");
  let js = ts.transpileModule(code, { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 } }).outputText;
  for (const [from, to] of Object.entries(rewrite)) js = js.split(`"${from}"`).join(`"${to}"`);
  fs.writeFileSync(path.join(root, "gen", out), js);
};
compile("components/trace/hero/stand-v4.ts", "stand-v4.js");
compile("components/graphics/paths.ts", "paths.js");
// the laboratoire renderer, for the stand-alone test page (lab.html)
compile("components/trace/hero/stage.ts", "stage.js", { "../../graphics/paths": "./paths.js", "./stand-v4": "./stand-v4.js" });
compile("components/trace/hero/replier.ts", "replier.js");
console.log("transpiled into", root);
