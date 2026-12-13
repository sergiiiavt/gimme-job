import assert from "node:assert/strict";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { chromium, errors } from "playwright-core";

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
          await target[action]({ timeout: 1200 });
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
        if (record) await context.tracing.stop({ path: fileURLToPath(new URL(`${id}.zip`, captures)) });
        console.log(`${id}: ${blocker ?? event}`);
      } finally {
        await context.close();
      }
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
    }
  }
} finally {
  await browser.close();
}
