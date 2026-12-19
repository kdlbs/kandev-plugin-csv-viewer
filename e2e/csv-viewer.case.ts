import fs from "node:fs";
import path from "node:path";
import { expect, type Page, type Request } from "@playwright/test";
import { resetSeedRepositoryCheckout, test } from "../../fixtures/test-base";
import { createStandardProfile, GitHelper, makeGitEnv } from "../../helpers/git-helper";
import { switchMobileTaskView } from "../../helpers/mobile-task-views";
import { SessionPage } from "../../pages/session-page";

const pluginId = "kandev-plugin-csv-viewer";

async function install(page: Page) {
  await page.goto("/settings/plugins");
  await page.getByTestId("install-plugin-trigger").click();
  await page.getByTestId("install-plugin-tab-upload").click();
  await page.getByTestId("install-plugin-file-input").setInputFiles(process.env.KANDEV_CSV_ARCHIVE!);
  await page.getByTestId("install-plugin-upload-submit").click();
  await expect(page.getByTestId("install-plugin-dialog")).toBeHidden({ timeout: 30000 });
  await expect(
    page.getByTestId(`plugin-row-${pluginId}`).getByText("Active", { exact: true }),
  ).toBeVisible();
}

function largeFile() {
  const headings = Array.from({ length: 78 }, (_, index) => `Column ${index + 2}`);
  const values = Array.from({ length: 78 }, (_, index) => `sample-value-${index + 1}`).join(",");
  const records = Array.from({ length: 11000 }, (_, index) => {
    return `row-${index + 1},${values},edge-${index + 1}`;
  });
  return `Name,${headings.join(",")},Last column\n${records.join("\n")}\n`;
}

test("installed CSV viewer opens large files and jumps to their last page", async ({
  testPage: page,
  apiClient,
  backend,
  seedData,
}, testInfo) => {
  test.setTimeout(120000);
  page.setDefaultTimeout(15000);
  const mobile = testInfo.project.name === "mobile-chrome";
  const repo = path.join(backend.tmpDir, "repos", "e2e-repo");
  const external = path.join(backend.tmpDir, "outside.csv");
  let reads = 0;
  const observeRead = (request: Request) => {
    if (/file-previews\/[^/]+\/read/.test(request.url())) reads++;
  };
  await install(page);
  try {
    resetSeedRepositoryCheckout(seedData, backend.tmpDir);
    fs.writeFileSync(path.join(repo, "small.csv"), 'Name,Count\n"Paper, clips",00123\n');
    fs.writeFileSync(path.join(repo, "large.csv"), largeFile());
    fs.writeFileSync(path.join(repo, "invalid.csv"), 'first,second\n"unfinished');
    fs.writeFileSync(path.join(repo, "over-limit.csv"), "x".repeat(65537));
    fs.writeFileSync(external, 'name,count\noutside,123\n');
    fs.symlinkSync(external, path.join(repo, "external.csv"));
    const git = new GitHelper(repo, makeGitEnv(backend.tmpDir));
    git.stageAll();
    git.commit("add CSV preview fixtures");
    const profile = await createStandardProfile(apiClient, "CSV viewer test");
    const task = await apiClient.createTaskWithAgent(seedData.workspaceId, "CSV viewer test", profile.id, {
      workflow_id: seedData.workflowId,
      workflow_step_id: seedData.startStepId,
      repository_ids: [seedData.repositoryId],
    });
    await expect.poll(async () => {
      const environment = await apiClient.getTaskEnvironment(task.id);
      return [environment?.worktree_path, environment?.workspace_path, ...(environment?.repos ?? []).map(
        (entry) => entry.worktree_path,
      )].some((root) => root && fs.existsSync(path.join(root, "large.csv")));
    }, { timeout: 30000 }).toBe(true);

    await page.goto(`/t/${task.id}`);
    const session = new SessionPage(page);
    await session.waitForLoad();
    await session.waitForChatIdle();
    if (mobile) await switchMobileTaskView(page, "Files");
    const chooseFile = async (name: string) => {
      await (await session.fileTree.waitForFileTreeNode(name)).click();
    };
    const closeOnPhone = async () => {
      if (mobile) await page.getByRole("button", { name: "Close", exact: true }).click();
    };
    const viewer = page.getByTestId("csv-viewer");
    const edit = page.getByTestId("file-editor-content").locator(".cm-content:visible, .monaco-editor:visible .view-lines");
    await chooseFile("small.csv");
    await expect(viewer).toHaveCount(0);
    if (!mobile) {
      await expect(edit).toBeVisible();
      await edit.click();
      await page.keyboard.press("End");
      await page.keyboard.type(" edited");
    }
    await page.getByRole("button", { name: "Open with", exact: true }).click();
    await expect(viewer.getByRole("cell", { name: "Paper, clips", exact: true })).toBeVisible();
    await expect(viewer.getByRole("cell", { name: "00123", exact: true })).toBeVisible();
    await viewer.getByRole("checkbox", { name: "First row is header" }).click();
    await expect(viewer.getByRole("cell", { name: "Name", exact: true })).toBeVisible();
    await page.getByRole("button", { name: "Open as text", exact: true }).click();
    if (!mobile) await expect(edit).toContainText("edited");
    await closeOnPhone();

    await chooseFile("large.csv");
    await expect(viewer.getByRole("cell", { name: "row-1", exact: true })).toBeVisible({ timeout: 30000 });
    await viewer.getByRole("button", { name: "Next", exact: true }).click();
    await expect(viewer.getByRole("cell", { name: "row-26", exact: true })).toBeVisible();
    const pageField = viewer.getByRole("textbox", { name: "Page", exact: true });
    const go = viewer.getByRole("button", { name: "Go", exact: true });
    await pageField.fill("440");
    await go.click();
    await expect(viewer.getByRole("cell", { name: "row-11000", exact: true })).toHaveCount(1);
    await page.getByTestId("plugin-file-preview").screenshot({ path: testInfo.outputPath("csv-viewer.png") });
    const scroll = viewer.getByRole("region", { name: "CSV table" });
    if (mobile) {
      const goBox = (await go.boundingBox())!;
      expect(goBox.height).toBeGreaterThanOrEqual(44);
      expect(goBox.width).toBeGreaterThanOrEqual(44);
      expect(await scroll.evaluate((element) => element.scrollWidth > element.clientWidth)).toBe(true);
      await viewer.getByRole("cell", { name: "edge-11000", exact: true }).scrollIntoViewIfNeeded();
      expect(await scroll.evaluate((element) => element.scrollLeft)).toBeGreaterThan(0);
    } else {
      expect(await page.evaluate(() => matchMedia("(pointer: fine)").matches)).toBe(true);
      await viewer.evaluate((element) => { element.style.maxInlineSize = "390px"; });
      const goBox = (await go.boundingBox())!;
      expect(goBox.height).toBeGreaterThanOrEqual(44);
      expect(goBox.width).toBeGreaterThanOrEqual(44);
      await viewer.evaluate((element) => { element.style.removeProperty("max-inline-size"); });
    }
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    await closeOnPhone();

    await chooseFile("invalid.csv");
    await page.getByRole("button", { name: "Open with", exact: true }).click();
    await expect(viewer.getByRole("alert")).toHaveText("This file contains malformed CSV.");
    await closeOnPhone();

    await chooseFile("over-limit.csv");
    await page.getByRole("button", { name: "Open with", exact: true }).click();
    await expect(viewer.getByRole("alert")).toHaveText("A record exceeds the 64 KiB limit.");
    await closeOnPhone();

    page.on("request", observeRead);
    await chooseFile("external.csv");
    const dialog = page.getByRole("dialog");
    await expect(dialog.getByText(external, { exact: true })).toBeVisible();
    await dialog.getByRole("button", { name: "Cancel", exact: true }).click();
    expect(reads).toBe(0);
    await page.getByRole("button", { name: "Retry preview", exact: true }).click();
    await dialog.getByRole("button", { name: "Preview once", exact: true }).click();
    await expect(viewer.getByRole("cell", { name: "outside", exact: true })).toBeVisible();
    expect(reads).toBe(1);

    expect((await apiClient.rawRequest("POST", `/api/plugins/${pluginId}/disable`)).ok).toBe(true);
    // The Settings action pairs the disable request with this browser unload.
    await page.evaluate((id) => {
      const host = (window as Window & {
        __KANDEV_E2E_PLUGIN_HOST__?: { unloadPlugin: (plugin: string) => void };
      }).__KANDEV_E2E_PLUGIN_HOST__;
      if (!host) throw new Error("Missing Kandev browser test host");
      host.unloadPlugin(id);
    }, pluginId);
    await expect(viewer).toHaveCount(0);
    if (mobile) await closeOnPhone();
    else await session.showSessionContext();

    await page.goto("/settings/plugins");
    const row = page.getByTestId(`plugin-row-${pluginId}`);
    await expect(row.getByText("Disabled", { exact: true })).toBeVisible();
    await row.getByRole("button", { name: "Enable", exact: true }).click();
    await expect(row.getByText("Active", { exact: true })).toBeVisible();

    await page.goto(`/t/${task.id}`);
    if (mobile) await switchMobileTaskView(page, "Files");
    await chooseFile("large.csv");
    await expect(viewer.getByRole("cell", { name: "row-1", exact: true })).toBeVisible({ timeout: 30000 });
  } finally {
    page.off("request", observeRead);
    await apiClient.rawRequest("DELETE", `/api/plugins/${pluginId}`).catch(() => undefined);
    resetSeedRepositoryCheckout(seedData, backend.tmpDir);
    fs.rmSync(external, { force: true });
  }
});
