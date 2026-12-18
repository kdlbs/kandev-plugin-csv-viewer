import { execFileSync, spawnSync } from "node:child_process";
import { copyFileSync, existsSync, mkdtempSync, rmSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("..", import.meta.url));
const host = process.env.KANDEV_HOST_SOURCE;
if (!host) throw new Error("Set KANDEV_HOST_SOURCE to the compatible Kandev checkout.");
const web = path.resolve(host, "apps/web");
const packageName = execFileSync("make", ["--no-print-directory", "-s", "package-file"], {
  cwd: root,
  encoding: "utf8",
}).trim();
const archive = path.join(root, packageName);
if (!existsSync(archive)) throw new Error("Run make verify-package-host before the package smoke test.");

const smokeEnv = Object.fromEntries(
  Object.entries(process.env).filter(([key]) => !/^(?:KANDEV_|AGENTCTL_)/.test(key)),
);
smokeEnv.KANDEV_SERVER_HOST = "127.0.0.1";
smokeEnv.KANDEV_CSV_ARCHIVE = archive;

const directory = mkdtempSync(path.join(web, "e2e/tests/csv-package-"));
try {
  for (const [project, name] of [
    ["chromium", "csv-viewer.spec.ts"],
    ["mobile-chrome", "mobile-csv-viewer.spec.ts"],
  ]) {
    if (process.env.KANDEV_CSV_PROJECT && project !== process.env.KANDEV_CSV_PROJECT) continue;
    const target = path.join(directory, name);
    copyFileSync(path.join(root, "e2e/csv-viewer.case.ts"), target);
    const result = spawnSync("pnpm", [
      "e2e:run", "--host", "--no-build", "--shards", "1", "--project", project,
      path.relative(path.join(web, "e2e"), target),
      "--", `--output=${path.join(root, ".build", "browser", project)}`,
    ], {
      cwd: web,
      env: smokeEnv,
      stdio: "inherit",
    });
    if (result.error) throw result.error;
    if (result.status !== 0) process.exitCode = result.status ?? 1;
  }
} finally {
  rmSync(directory, { recursive: true, force: true });
}
