import { copyFile } from "node:fs/promises";
import { build } from "esbuild";

await build({
  entryPoints: ["src/bundle.js", "src/worker.js"],
  outdir: ".build/ui",
  bundle: true,
  format: "esm",
  target: "es2022",
});
await copyFile("src/viewer.css", ".build/ui/viewer.css");
