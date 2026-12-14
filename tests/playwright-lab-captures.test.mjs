import assert from "node:assert/strict";
import { readdir, readFile } from "node:fs/promises";
import test from "node:test";
import { LOCAL_PATH, readZip, traceTextEntries } from "../examples/playwright-lab/trace-zip.mjs";

const captures = new URL("../public/playwright-lab/captures/", import.meta.url);

test("published Playwright traces contain no machine-local absolute paths", async () => {
  const archives = (await readdir(captures)).filter((name) => name.endsWith(".zip"));
  assert.equal(archives.length, 8, "one trace per scene and action");
  for (const archive of archives) {
    const entries = traceTextEntries(readZip(await readFile(new URL(archive, captures))));
    assert.ok(entries.some((entry) => entry.name === "trace.trace"), `${archive} has a trace`);
    for (const entry of entries) {
      assert.doesNotMatch(entry.text, LOCAL_PATH, `${archive} ${entry.name} exposes a local path`);
    }
    const stacks = entries.find((entry) => entry.name === "trace.stacks");
    if (stacks) {
      for (const file of JSON.parse(stacks.text).files) assert.match(file, /^examples\/playwright-lab\//, `${archive} stack file ${file}`);
    }
  }
});

test("the sanitizer rewrites Windows and POSIX lab paths to repository-relative ones", async () => {
  const { sanitizeTrace, writeZip } = await import("../examples/playwright-lab/trace-zip.mjs");
  const windows = String.raw`{"files":["C:\\Users\\someone\\work\\gimmejob\\examples\\playwright-lab\\actionability.mjs"],"stack":"at x (C:\\Users\\someone\\work\\gimmejob\\examples\\playwright-lab\\node_modules\\playwright-core\\lib\\coreBundle.js:12:3)\n"}`;
  const posix = String.raw`{"files":["/home/runner/work/gimme-job/gimme-job/examples/playwright-lab/actionability.mjs"]}`;
  const zip = writeZip([
    { name: "trace.stacks", time: 0, date: 33, data: Buffer.from(windows) },
    { name: "trace.trace", time: 0, date: 33, data: Buffer.from(posix) },
    { name: "resources/a.html", time: 0, date: 33, data: Buffer.from("<p>C:\\untouched</p>") },
  ]);
  const [stacks, trace, resource] = readZip(sanitizeTrace(zip)).map((entry) => entry.data.toString());
  assert.equal(stacks, String.raw`{"files":["examples/playwright-lab/actionability.mjs"],"stack":"at x (examples/playwright-lab/node_modules/playwright-core/lib/coreBundle.js:12:3)\n"}`);
  assert.equal(trace, `{"files":["examples/playwright-lab/actionability.mjs"]}`);
  assert.equal(resource, "<p>C:\\untouched</p>", "only trace text entries are rewritten");
});
