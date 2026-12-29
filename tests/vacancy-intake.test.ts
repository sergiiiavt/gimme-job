import test from "node:test";
import assert from "node:assert/strict";
import { register } from "tsx/esm/api";

register();

const {
  buildCloudVacancySources,
  buildVacancySources,
  ensureVacancyCatalog,
  compactDashboardPayload,
  mergeVacancySourceDefaults,
  publicHttpsUrl,
  publicVacancyById,
  publicVacancies,
  publicVacancySummaries,
  sanitizeDashboardPayload,
  skippedCloudSources,
  syncVacancySources,
  upsertVacancies,
} = await import("../app/api/_vacancy-intake.ts");

class FakeD1 {
  jobs: Record<string, unknown>[] = [];
  sourceSetting: Record<string, unknown> | null = null;

  prepare(query: string) {
    const normalized = query.replace(/\s+/g, " ").trim().toLowerCase();
    const execute = (values: unknown[]) => ({
      first: async <T>() => {
        if (normalized.includes("select value_json from settings")) return this.sourceSetting as T | null;
        if (normalized.includes("select count(*) as count from jobs")) return { count: this.jobs.length } as T;
        if (normalized.includes("from jobs") && normalized.includes("where id = ?")) {
          return (this.jobs.find((entry) => entry.id === values[0]) ?? null) as T | null;
        }
        return null;
      },
      all: async <T>() => {
        if (normalized.includes("substr(description")) {
          const results = this.jobs.map((row) => ({
            ...row,
            description: String(row.description ?? "").slice(0, 360),
            description_complete: String(row.description ?? "").length <= 360 ? 1 : 0,
            reservation: /бронюванн/i.test(String(row.description ?? "")) ? 1 : 0,
          }));
          return { results: results as T[] };
        }
        if (normalized.includes("from jobs")) {
          const rows = normalized.includes("where relevant = 1")
            ? this.jobs.filter((row) => Number(row.relevant ?? 1) === 1)
            : this.jobs;
          return { results: [...rows] as T[] };
        }
        return { results: [] as T[] };
      },
      run: async () => {
        if (normalized.startsWith("update jobs set relevant =")) {
          const id = String(values[4]);
          const row = this.jobs.find((entry) => entry.id === id);
          assert.ok(row, `FakeD1 metadata target ${id} must exist`);
          Object.assign(row, {
            relevant: values[0],
            display_source: values[1],
            dedupe_url: values[2],
            dedupe_company: values[3],
          });
        } else if (normalized.startsWith("update jobs set")) {
          const id = String(values[17]);
          const row = this.jobs.find((entry) => entry.id === id);
          assert.ok(row, `FakeD1 update target ${id} must exist`);
          Object.assign(row, {
            source: values[0], external_id: values[1] ?? row.external_id, title: values[2], company: values[3],
            location: values[4], remote: values[5], url: values[6], apply_url: values[7], description: values[8],
            salary_text: values[9] ?? row.salary_text, posted_at: values[10] ?? row.posted_at,
            contact_email: values[11] ?? row.contact_email, updated_at: values[12], raw_json: values[13],
            relevant: 1, display_source: values[14], dedupe_url: values[15], dedupe_company: values[16],
          });
        } else if (normalized.startsWith("insert into jobs")) {
          const [id, fingerprint, source, externalId, title, company, location, remote, url, applyUrl, description,
            salaryText, postedAt, contactEmail, discoveredAt, updatedAt, rawJson, displaySource, dedupeUrl, dedupeCompany] = values;
          const existing = this.jobs.find((entry) => entry.fingerprint === fingerprint);
          if (existing) {
            Object.assign(existing, {
              source, external_id: externalId ?? existing.external_id, title, company, location, remote, url,
              apply_url: applyUrl, description: String(description).length > String(existing.description ?? "").length ? description : existing.description,
              salary_text: salaryText ?? existing.salary_text, posted_at: postedAt ?? existing.posted_at,
              contact_email: contactEmail ?? existing.contact_email, updated_at: updatedAt, raw_json: rawJson,
              relevant: 1, display_source: displaySource, dedupe_url: dedupeUrl, dedupe_company: dedupeCompany,
            });
          } else {
            this.jobs.push({
              id, fingerprint, source, external_id: externalId, title, company, location, remote, url,
              apply_url: applyUrl, description, salary_text: salaryText, posted_at: postedAt,
              contact_email: contactEmail, discovered_at: discoveredAt, updated_at: updatedAt,
              status: "NEW", raw_json: rawJson, relevant: 1, display_source: displaySource,
              dedupe_url: dedupeUrl, dedupe_company: dedupeCompany,
            });
          }
        }
        return {};
      },
    });

    return {
      bind: (...values: unknown[]) => execute(values),
      first: async <T>() => execute([]).first<T>(),
      all: async <T>() => execute([]).all<T>(),
    };
  }
}

function vacancy(overrides: Record<string, unknown> = {}) {
  return {
    source: "rss:dou-qa",
    externalId: "dou-1",
    title: "Senior QA Engineer",
    company: "Example Tech LLC",
    location: "Kyiv",
    remote: false,
    url: "https://jobs.dou.ua/companies/example/vacancies/1",
    applyUrl: "https://jobs.dou.ua/companies/example/vacancies/1",
    description: "Requirements\n- API testing\n- SQL\n- Playwright\n\nResponsibilities\n- Test a web application and REST services.",
    salaryText: null,
    postedAt: "2026-08-16T08:00:00.000Z",
    contactEmail: null,
    raw: {},
    ...overrides,
  };
}

test("publicHttpsUrl permits public HTTPS and blocks local/private sources", () => {
  assert.equal(publicHttpsUrl("https://jobs.dou.ua/vacancies/feeds/?search=QA"), "https://jobs.dou.ua/vacancies/feeds/?search=QA");
  assert.throws(() => publicHttpsUrl("http://jobs.dou.ua/feed"), /public HTTPS/);
  assert.throws(() => publicHttpsUrl("https://localhost/feed"), /public HTTPS/);
  assert.throws(() => publicHttpsUrl("https://127.0.0.1/feed"), /public HTTPS/);
  assert.throws(() => publicHttpsUrl("https://192.168.1.4/feed"), /public HTTPS/);
  for (const bypass of [
    "https://[::1]/feed",
    "https://[::ffff:127.0.0.1]/feed",
    "https://[fd00::1]/feed",
    "https://0.0.0.0/feed",
    "https://100.64.0.1/feed",
    "https://2130706433/feed",
    "https://0x7f.0.0.1/feed",
    "https://localhost./feed",
    "https://api.localhost/feed",
    "https://metadata.google.internal/feed",
    "https://intranet/feed",
  ]) {
    assert.throws(() => publicHttpsUrl(bypass), /public HTTPS/, bypass);
  }
  assert.equal(publicHttpsUrl("https://boards.greenhouse.io/example"), "https://boards.greenhouse.io/example");
});

test("cloud vacancy sources leave DOU to the off-platform importer and report intentional skips", () => {
  const config = {
    rss: [
      { name: "dou", url: "https://jobs.dou.ua/vacancies/feeds/?search=QA" },
      { name: "custom", url: "https://example.com/jobs.xml" },
    ],
    djinni: [{ name: "djinni", query: "QA" }],
    greenhouse: [{ name: "Acme", board: "acme" }],
    lever: [{ name: "LeverCo", board: "leverco" }],
    ashby: [{ name: "AshbyCo", board: "ashbyco" }],
    workUa: [{ name: "work", query: "QA Engineer" }],
    robotaUa: [{ name: "robota", query: "QA Engineer" }],
    lobbyX: [{ name: "lobby", query: "QA Engineer" }],
  };
  const sources = buildVacancySources(config);
  assert.deepEqual(sources.map((source) => source.name), [
    "rss:dou", "rss:custom", "djinni:djinni", "greenhouse:Acme", "lever:LeverCo", "ashby:AshbyCo", "robotaua:robota", "lobbyx:lobby",
  ]);
  assert.deepEqual(buildCloudVacancySources(config).map((source) => source.name), [
    "rss:custom", "djinni:djinni", "greenhouse:Acme", "lever:LeverCo", "ashby:AshbyCo", "robotaua:robota", "lobbyx:lobby",
  ]);
  assert.deepEqual(skippedCloudSources(config), [
    {
      source: "rss:dou",
      reason: "DOU blocks Cloudflare Worker requests (HTTP 403); DOU is refreshed by the dedicated hourly off-platform importer.",
    },
    {
      source: "workua:work",
      reason: "Direct Work.ua HTML access is blocked from cloud-hosted runners (HTTP 403); the adapter remains available for local sync only.",
    },
  ]);
});

test("upsertVacancies rejects noise, inserts QA, then merges a cross-source duplicate", async () => {
  const db = new FakeD1();
  const first = await upsertVacancies([
    vacancy(),
    vacancy({
      source: "workua:noise",
      externalId: "noise-1",
      title: "Тестувальник косметики",
      company: "Beauty Lab",
      url: "https://www.work.ua/jobs/999",
      applyUrl: "https://www.work.ua/jobs/999",
      description: "Перевірка косметичних продуктів та ароматів.",
    }),
  ], db);

  assert.equal(first.seen, 2);
  assert.equal(first.relevant, 1);
  assert.equal(first.rejected, 1);
  assert.equal(first.inserted, 1);
  assert.equal(db.jobs.length, 1);
  assert.match(String(db.jobs[0].fingerprint), /^[a-f0-9]{64}$/);

  const second = await upsertVacancies([
    vacancy({
      source: "workua:qa",
      externalId: "work-123",
      company: "Example Tech",
      url: "https://www.work.ua/jobs/123",
      applyUrl: "https://www.work.ua/jobs/123",
      description: "Requirements\n- API testing\n- SQL\n- Playwright\n\nResponsibilities\n- Test a web application and REST services.\n- Maintain regression coverage.",
    }),
  ], db);

  assert.equal(second.inserted, 0);
  assert.equal(second.updated, 1);
  assert.equal(db.jobs.length, 1);
  assert.match(String(db.jobs[0].source), /dou/);
  assert.match(String(db.jobs[0].source), /workua/);
  assert.match(String(db.jobs[0].description), /Maintain regression coverage/);
});

test("sanitizeDashboardPayload filters legacy noise and merges duplicate cards without dropping incomplete compatibility stubs", () => {
  const result = sanitizeDashboardPayload({ jobs: [
    { ...vacancy(), id: "a" },
    { ...vacancy({ source: "workua:qa", company: "Example Tech", url: "https://www.work.ua/jobs/123", applyUrl: "https://www.work.ua/jobs/123" }), id: "b" },
    { ...vacancy({ title: "Тестувальник косметики", company: "Beauty", description: "Косметика та аромати", url: "https://example.com/noise", applyUrl: "https://example.com/noise" }), id: "noise" },
    { id: "compatibility-stub" },
  ] });

  assert.equal(result.jobs.length, 2);
  const full = result.jobs.find((job) => (job as { title?: string }).title);
  assert.ok(full);
  assert.match(String((full as { source: string }).source), /DOU/);
  assert.ok(result.jobs.some((job) => (job as { id?: string }).id === "compatibility-stub"));
});

test("compact dashboard payload strips raw data, truncates descriptions, and preserves reservation filtering", () => {
  const description = `QA role with бронювання. ${"Long description. ".repeat(40)}`;
  const result = compactDashboardPayload({
    jobs: [{ ...vacancy({ description, raw: { huge: "payload" } }), id: "compact-1" }],
  }) as { jobs: Array<Record<string, unknown>> };

  assert.equal(result.jobs.length, 1);
  assert.equal(result.jobs[0].raw, undefined);
  assert.equal(result.jobs[0].reservation, true);
  assert.equal(result.jobs[0].descriptionComplete, false);
  assert.ok(String(result.jobs[0].description).length <= 361);
});

test("compacting SQL vacancy summaries preserves incomplete descriptions and full-description reservation signals", async () => {
  const db = new FakeD1();
  const description = `${"QA web application testing responsibility. ".repeat(20).trimEnd()}\nБронювання працівників.`;
  await upsertVacancies([vacancy({ source: "djinni:qa", description })], db);

  const summary = await publicVacancySummaries(db);
  assert.equal(summary.jobs[0].descriptionComplete, false);
  assert.equal(summary.jobs[0].reservation, true);
  assert.doesNotMatch(summary.jobs[0].description, /бронюванн/iu);

  const compact = compactDashboardPayload(summary);
  assert.equal(compact.jobs[0].descriptionComplete, false);
  assert.equal(compact.jobs[0].reservation, true);

  const detail = await publicVacancyById(compact.jobs[0].id, db);
  assert.ok(detail);
  assert.equal(detail.description, description);
});

test("dashboard compaction is idempotent for an incomplete preview", () => {
  const description = `${"QA web application testing responsibility. ".repeat(20).trimEnd()}\nБронювання працівників.`;
  const once = compactDashboardPayload({
    jobs: [{ ...vacancy({ description }), id: "compact-repeat" }],
  });

  assert.deepEqual(compactDashboardPayload(once), once);

  const shortPreview = {
    jobs: [{ ...vacancy({ description: "Short QA preview" }), descriptionComplete: false, reservation: true }],
  };
  const compact = compactDashboardPayload(shortPreview);
  assert.equal(compact.jobs[0].description, "Short QA preview");
  assert.equal(compact.jobs[0].descriptionComplete, false);
  assert.deepEqual(compactDashboardPayload(compact), compact);
});

test("dashboard compaction keeps short complete descriptions complete", () => {
  const description = "Test web applications and APIs.";
  const compact = compactDashboardPayload({
    jobs: [{ ...vacancy({ description }), id: "compact-short" }],
  }) as { jobs: Array<Record<string, unknown>> };

  assert.equal(compact.jobs[0].description, description);
  assert.equal(compact.jobs[0].descriptionComplete, true);
});

test("public vacancy summaries use compact SQL fields while detail keeps the full description", async () => {
  const db = new FakeD1();
  const description = `Requirements\n- QA\n- бронювання\n${"Detailed responsibility. ".repeat(40)}`;
  await upsertVacancies([vacancy({ description })], db);

  const summary = await publicVacancySummaries(db);
  assert.equal(summary.jobs.length, 1);
  assert.equal(summary.jobs[0].reservation, true);
  assert.equal(summary.jobs[0].descriptionComplete, false);
  assert.ok(summary.jobs[0].description.length <= 360);
  assert.deepEqual(summary.jobs[0].raw, {});

  const detail = await publicVacancyById(summary.jobs[0].id, db);
  assert.ok(detail);
  assert.equal(detail.description, description.trim());
});

test("publicVacancies returns sanitized stored rows", async () => {
  const db = new FakeD1();
  await upsertVacancies([vacancy()], db);
  const result = await publicVacancies(db);
  assert.equal(result.jobs.length, 1);
  assert.equal(result.jobs[0].source, "DOU");
  assert.equal(result.jobs[0].title, "Senior QA Engineer");
  assert.ok(result.generatedAt);
});

test("empty configured source lists make production sync deterministic without external fetches", async () => {
  const db = new FakeD1();
  db.sourceSetting = { value_json: JSON.stringify({ rss: [], djinni: [], greenhouse: [], lever: [], ashby: [], workUa: [], robotaUa: [], lobbyX: [] }) };
  const result = await syncVacancySources(db);
  assert.deepEqual(result, { seen: 0, relevant: 0, rejected: 0, duplicates: 0, inserted: 0, updated: 0, accepted: 0, errors: [], skipped: [] });
});

test("configured sources returning zero parseable vacancies fail the sync", { concurrency: false }, async () => {
  const db = new FakeD1();
  db.sourceSetting = { value_json: JSON.stringify({
    rss: [],
    djinni: [{ name: "empty-djinni", query: "QA" }],
    greenhouse: [],
    lever: [],
    ashby: [],
    workUa: [],
    robotaUa: [],
    lobbyX: [],
  }) };
  const originalFetch = globalThis.fetch;
  globalThis.fetch = (async () => new Response("<html><body>No job metadata</body></html>", { status: 200 })) as typeof fetch;

  try {
    await assert.rejects(
      () => syncVacancySources(db),
      /Vacancy sync collected nothing.*zero parseable vacancies/i,
    );
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("configured Work.ua is reported as skipped rather than failing cloud sync", async () => {
  const db = new FakeD1();
  db.sourceSetting = { value_json: JSON.stringify({ rss: [], djinni: [], greenhouse: [], lever: [], ashby: [], workUa: [{ name: "work", query: "QA" }], robotaUa: [], lobbyX: [] }) };
  const result = await syncVacancySources(db);
  assert.equal(result.errors.length, 0);
  assert.equal(result.skipped.length, 1);
  assert.equal(result.skipped[0].source, "workua:work");
  assert.match(result.skipped[0].reason, /HTTP 403/);
});

test("ensureVacancyCatalog does not resync a non-empty catalog", async () => {
  const db = new FakeD1();
  db.jobs.push({ id: "existing" });
  await ensureVacancyCatalog(db);
  assert.equal(db.jobs.length, 1);
});

test("mergeVacancySourceDefaults adds current source defaults without overwriting unrelated configured arrays", () => {
  const result = mergeVacancySourceDefaults({ sources: { workUa: [{ name: "custom", query: "SDET" }] } }) as {
    sources: {
      workUa: unknown[];
      djinni: Array<{ name: string; query: string }>;
      robotaUa: Array<{ name: string; query: string }>;
    };
  };
  assert.deepEqual(result.sources.workUa, [{ name: "custom", query: "SDET" }]);
  assert.deepEqual(result.sources.djinni, [
    { name: "djinni-qa", query: "QA" },
    { name: "djinni-qa-automation", query: "QA Automation" },
  ]);
  assert.deepEqual(result.sources.robotaUa, [{ name: "robotaua-qa", query: "QA Engineer" }]);
});

test("Lobby X is collected only when it is configured explicitly", () => {
  const names = (config: Record<string, unknown>) => buildCloudVacancySources(config).map((source) => source.name);
  assert.equal(names({}).some((name) => name.startsWith("lobbyx:")), false);
  assert.ok(names({}).includes("robotaua:robotaua-qa"));
  assert.ok(names({ lobbyX: [{ name: "lobby", query: "QA" }] }).includes("lobbyx:lobby"));
});

test("mergeVacancySourceDefaults upgrades the legacy one-query Djinni default", () => {
  const result = mergeVacancySourceDefaults({
    sources: { djinni: [{ name: "djinni-qa", query: "QA" }] },
  }) as { sources: { djinni: Array<{ name: string; query: string }> } };

  assert.deepEqual(result.sources.djinni, [
    { name: "djinni-qa", query: "QA" },
    { name: "djinni-qa-automation", query: "QA Automation" },
  ]);
});
