import assert from "node:assert/strict";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { chromium, errors } from "playwright-core";
import { LOCAL_PATH, readZip, sanitizeTrace, traceTextEntries } from "./trace-zip.mjs";

const root = new URL("../../", import.meta.url);
const publicLab = new URL("public/playwright-lab/", root);
const captures = new URL("captures/", publicLab);
const fixture = await readFile(new URL("actionability.html", publicLab), "utf8");
const { version } = JSON.parse(await readFile(new URL("node_modules/playwright-core/package.json", import.meta.url), "utf8"));
const record = process.argv.includes("--record");

const cases = {
  ready: {},
  overlay: { click: "intercepts pointer events", hover: "intercepts pointer events" },
  disabled: { click: "element is not enabled" },
  hidden: { click: "element is not visible", hover: "element is not visible" },
};
const expectedEvents = { click: "click", hover: "pointerenter" };
const fixtureOrigin = "https://playwright-lab.test";
const browser = await chromium.launch();
const runs = [];
try {
  if (record) await mkdir(captures, { recursive: true });
  for (const [scene, blockers] of Object.entries(cases)) {
    for (const action of Object.keys(expectedEvents)) {
      const context = await browser.newContext({ viewport: { width: 560, height: 350 } });
      const id = `${scene}-${action}`;
      try {
        await context.route(`${fixtureOrigin}/**`, (route) => route.fulfill({ contentType: "text/html; charset=utf-8", body: fixture }));
        if (record) await context.tracing.start({ screenshots: true, snapshots: true });
        const page = await context.newPage();
        await page.goto(`${fixtureOrigin}/actionability?scene=${scene}`);
        const target = page.getByTestId("target");
        const blocker = blockers[action];
        let error = null;
        try {
          // Keep the published capture short. Allow more browser startup jitter in CI.
          await target[action]({ timeout: record ? 1200 : 3500 });
        } catch (caught) {
          error = caught;
        }
        const event = await page.locator("#result").getAttribute("data-event");
        let log = null;
        if (blocker) {
          assert.ok(error instanceof errors.TimeoutError, `${id} should time out`);
          log = error.message.replace(/\u001b\[[\d;]*m/g, "");
          assert.ok(log.includes(blocker), `${id} missing "${blocker}" in ${log}`);
          assert.equal(event, "none", id);
        } else {
          assert.ifError(error);
          assert.equal(event, expectedEvents[action], id);
        }
        runs.push({ scene, action, event, log });
        if (record) {
          const tracePath = fileURLToPath(new URL(`${id}.zip`, captures));
          await context.tracing.stop({ path: tracePath });
          await writeFile(tracePath, sanitizeTrace(await readFile(tracePath)));
        }
        console.log(`${id}: ${blocker ?? event}`);
      } finally {
        await context.close();
      }
    }
  }
  // Behaviour the reference describes without a recording. Checked on every run, never published.
  const extraPage = (body) => `<!doctype html>${body}<p id="result" data-event="none"></p><script>
    document.querySelector("[data-testid=target]").addEventListener("click", () => { document.querySelector("#result").dataset.event = "click"; });
  </script>`;
  const claims = [
    { id: "force-overlay", scene: "overlay", act: (t) => t.click({ force: true, timeout: 1200 }), event: "none" },
    { id: "force-disabled", scene: "disabled", act: (t) => t.click({ force: true, timeout: 1200 }), immediate: true, noClick: true },
    { id: "force-hidden", scene: "hidden", act: (t) => t.click({ force: true, timeout: 1200 }), immediate: true, error: /Element is not visible/ },
    { id: "keyboard-overlay", scene: "overlay", act: (t) => t.press("Enter", { timeout: 1200 }), event: "click" },
    { id: "inert-click", body: extraPage('<div inert><button data-testid="target">Save</button></div>'), act: (t) => t.click({ timeout: 1200 }), error: /element is inert/, event: "none" },
    { id: "inert-hover", body: extraPage('<div inert><button data-testid="target">Save</button></div>'), act: (t) => t.hover({ timeout: 1200 }), error: /<body>…<\/body> intercepts pointer events/ },
    { id: "modal-click", body: extraPage('<button data-testid="target">Save</button><dialog>Modal</dialog><script>document.querySelector("dialog").showModal()</script>'), act: (t) => t.click({ timeout: 1200 }), error: /<dialog open="">Modal<\/dialog> intercepts pointer events/, event: "none" },
  ];
  for (const claim of claims) {
    const context = await browser.newContext({ viewport: { width: 560, height: 350 } });
    try {
      await context.route(`${fixtureOrigin}/**`, (route) => route.fulfill({ contentType: "text/html; charset=utf-8", body: claim.body ?? fixture }));
      const page = await context.newPage();
      await page.goto(`${fixtureOrigin}/actionability?scene=${claim.scene ?? "ready"}`);
      const started = Date.now();
      let error = null;
      try {
        await claim.act(page.getByTestId("target"));
      } catch (caught) {
        error = caught;
      }
      const elapsed = Date.now() - started;
      const event = await page.locator("#result").getAttribute("data-event");
      if (claim.error) assert.match(error?.message.replace(/\u001b\[[\d;]*m/g, "") ?? "", claim.error, claim.id);
      else assert.ifError(error);
      if (claim.event) assert.equal(event, claim.event, claim.id);
      if (claim.noClick) assert.notEqual(event, "click", claim.id);
      if (claim.immediate) assert.ok(elapsed < 1000, `${claim.id} should not wait for the timeout (took ${elapsed} ms)`);
      console.log(`${claim.id}: ${claim.error ? "fails as described" : `resolves, event ${event}`}`);
    } finally {
      await context.close();
    }
  }
  if (record) {
    const data = { version, chromium: browser.version(), recordedAt: new Date().toISOString().slice(0, 10), runs };
    await writeFile(new URL("index.json", captures), `${JSON.stringify(data, null, 2)}\n`);
  } else {
    const data = JSON.parse(await readFile(new URL("index.json", captures), "utf8"));
    assert.equal(data.version, version);
    assert.equal(data.chromium, browser.version());
    assert.equal(data.runs.length, runs.length);
    for (const run of runs) {
      const captured = data.runs.find((item) => item.scene === run.scene && item.action === run.action);
      assert.ok(captured, `Missing published capture: ${run.scene}-${run.action}`);
      assert.equal(captured.event, run.event);
      const blocker = cases[run.scene][run.action];
      if (blocker) assert.ok(captured.log?.includes(blocker));
      else assert.equal(captured.log, null);
      const trace = await readFile(new URL(`${run.scene}-${run.action}.zip`, captures));
      assert.equal(trace.subarray(0, 2).toString(), "PK", "Published capture should be a ZIP archive");
      for (const entry of traceTextEntries(readZip(trace))) {
        assert.doesNotMatch(entry.text, LOCAL_PATH, `${run.scene}-${run.action}.zip ${entry.name} contains a local absolute path`);
      }
    }
  }
} finally {
  await browser.close();
}
