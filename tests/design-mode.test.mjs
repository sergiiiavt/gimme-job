import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { runInNewContext } from "node:vm";
import { DEFAULT_DESIGN_MODE, DESIGN_OPTIONS, DESIGN_STORAGE_KEY, designModeBootstrap } from "../app/design-mode.ts";

const sharedDesignSelector = String.raw`html:is\(\[data-design="new"\], \[data-design="technical"\]\)`;

async function read(path) {
  return readFile(new URL(`../${path}`, import.meta.url), "utf8");
}

test("bootstraps all saved designs and falls back when storage is unavailable or invalid", () => {
  assert.deepEqual(DESIGN_OPTIONS.map(({ value }) => value), ["old", "new", "technical"]);
  assert.equal(DESIGN_OPTIONS.find(({ value }) => value === "technical").label, "Neo");

  const boot = (getItem) => {
    const dataset = {};
    runInNewContext(designModeBootstrap, {
      document: { documentElement: { dataset } },
      window: { localStorage: { getItem } },
    });
    return dataset.design;
  };
  for (const { value } of DESIGN_OPTIONS) {
    assert.equal(boot((key) => key === DESIGN_STORAGE_KEY ? value : null), value);
  }
  assert.equal(boot(() => "unsupported"), DEFAULT_DESIGN_MODE);
  assert.equal(boot(() => null), DEFAULT_DESIGN_MODE);
  assert.equal(boot(() => { throw new Error("Storage is disabled"); }), DEFAULT_DESIGN_MODE);
});

test("design switcher is compact, persistent and non-floating", async () => {
  const [switcher, css] = await Promise.all([
    read("app/design-mode-switcher.tsx"),
    read("app/new-design.css"),
  ]);

  assert.match(switcher, /DESIGN_OPTIONS\.map/);
  assert.match(switcher, /localStorage\.setItem/);
  assert.match(switcher, /aria-pressed/);
  assert.match(css, /\.kb-design-switcher-slot/);
  assert.match(css, /\.design-mode-switcher button\s*\{[^}]*min-height:\s*28px/);
  assert.doesNotMatch(css, /\.design-mode-switcher[\s\S]{0,240}position:\s*fixed/);
});

test("New and Technical share page-aware sizing without geometry overrides", async () => {
  const css = await read("app/new-design.css");

  for (const selector of [".vacancy-table-head", ".iq-lang-toggle button", ".about-tech-overview-heading h1"]) {
    assert.match(css, new RegExp(`${sharedDesignSelector} \\.${selector.slice(1)}`));
  }
  assert.match(css, /prefers-reduced-motion/);

  assert.doesNotMatch(css, new RegExp(String.raw`${sharedDesignSelector} button,\s*${sharedDesignSelector} input`));
  assert.doesNotMatch(css, new RegExp(String.raw`${sharedDesignSelector} \.kb-main\s*\{[^}]*margin-left`));
  assert.doesNotMatch(css, new RegExp(String.raw`${sharedDesignSelector} \.kb-navigation\s*\{[^}]*width:`));
});

test("page families own their new-design density rules", async () => {
  const paths = [
    "app/qa-fundamentals-page.module.css",
    "app/playgrounds/databases/database-playground.module.css",
    "app/playgrounds/websocket/websocket-playground.module.css",
    "app/ai-assistant/learning-path-advisor.module.css",
    "app/ai-assistant/execution-trace.module.css",
    "app/quick-reference-page.module.css",
    "app/interview-question-deep-link.module.css",
    "app/about-site-enhancements.module.css",
    "app/games/games.module.css",
    "app/agentic-learning-page.module.css",
    "app/learning-document-ui.module.css",
    "app/istqb-ai-mock-exam.module.css",
    "app/istqb-ai-official-sample-companion.module.css",
    "app/learning-video.module.css",
    "app/executable-python-block.module.css",
  ];

  for (const path of paths) {
    const source = await read(path);
    assert.match(source, new RegExp(String.raw`:global\(${sharedDesignSelector}\)`), path);
  }
});


test("shared learning track switchers use two columns with a centered odd final option", async () => {
  const globals = await read("app/globals.css");

  assert.match(globals, /\.kb-subnav-switch \{[^}]*display:\s*grid;[^}]*grid-template-columns:\s*repeat\(2, minmax\(0, 1fr\)\)/s);
  assert.match(globals, /\.kb-subnav-switch > button:last-child:nth-child\(odd\):not\(:first-child\) \{[^}]*grid-column:\s*1 \/ -1;[^}]*justify-self:\s*center;[^}]*width:\s*calc\(50% - 3px\)/s);
});


test("new design keeps learning topic clusters subtly separated", async () => {
  const css = await read("app/new-design.css");

  assert.match(css, new RegExp(String.raw`${sharedDesignSelector} \.kb-navigation \.kb-learning-cluster \{[^}]*border:\s*1px solid [^;]+;[^}]*border-left:\s*2px solid [^;]+;[^}]*border-radius:\s*5px`));
  for (const tone of ["foundation", "ai", "build", "systems", "infra", "governance"]) {
    assert.match(css, new RegExp(`kb-learning-cluster-${tone}[^}]*border-left-color:`));
  }
});
