import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";
import test from "node:test";
import { register } from "tsx/esm/api";

register();

const { parseRobotaUaResponse } = await import("../agent/src/sources/robotaua.ts");
const {
  areDuplicateVacancies,
  classifyJobRelevance,
  deduplicateVacancies,
  isTeaserDescription,
  withFullDescription,
} = await import("../agent/src/job-intake.ts");
const { upsertVacancies } = await import("../app/api/_vacancy-intake.ts");
const { isCutOffDescription } = await import("../app/vacancy-teaser.ts");

const INTRO = "Example Systems is an international technology company that builds connected security products for homes and offices. "
  + "The server team is looking for a Senior QA Engineer who will join the work on microservices, message queues and public APIs, ";
const FULL = `${INTRO}and own regression testing.\n\nRequirements\n${Array.from({ length: 60 }, (_, index) => `requirement${index} tooling${index} experience${index}`).join("\n")}`;
const TEASER = `${INTRO.slice(0, 225)}…`;

function vacancy(overrides: Record<string, unknown> = {}) {
  return {
    source: "rss:dou-qa",
    externalId: "dou-1",
    title: "Senior QA Engineer (Server)",
    company: "Example Systems",
    location: "Unknown",
    remote: false,
    url: "https://jobs.dou.ua/companies/example/vacancies/1/",
    applyUrl: "https://jobs.dou.ua/companies/example/vacancies/1/",
    description: FULL,
    salaryText: null,
    postedAt: "2026-11-20T00:00:00.000Z",
    contactEmail: null,
    raw: { descriptionSource: "detail-page" },
    ...overrides,
  };
}

function teaser(overrides: Record<string, unknown> = {}) {
  return vacancy({
    source: "robotaua:robotaua-qa",
    externalId: "77",
    location: "Київ",
    url: "https://robota.ua/company5/vacancy77",
    applyUrl: "https://robota.ua/company5/vacancy77",
    description: TEASER,
    postedAt: "2026-12-17T00:00:00.000Z",
    raw: { descriptionSource: "api-teaser", descriptionComplete: false },
    ...overrides,
  });
}

test("a Robota.ua teaser merges with the full text of the same vacancy on another board", () => {
  assert.equal(areDuplicateVacancies(teaser(), vacancy()), true);
  assert.equal(areDuplicateVacancies(vacancy(), teaser()), true);

  const merged = deduplicateVacancies([teaser(), vacancy()]);
  assert.equal(merged.jobs.length, 1);
  assert.equal(merged.jobs[0].description, FULL);
});

test("a shared company blurb does not merge different roles or different texts", () => {
  assert.equal(areDuplicateVacancies(teaser(), vacancy({ title: "Senior QA Engineer (Mobile)" })), false);
  assert.equal(areDuplicateVacancies(teaser(), vacancy({ description: FULL.slice(INTRO.length) })), false);
  assert.equal(areDuplicateVacancies(teaser(), vacancy({ company: "Other Systems" })), false);
});

test("a teaser is recognised even when an old row lost its completeness flag", () => {
  assert.equal(isTeaserDescription(teaser({ raw: {} })), true);
  assert.equal(isTeaserDescription(teaser({ raw: { descriptionComplete: true } })), true);
  assert.equal(isTeaserDescription(vacancy()), false);
});

test("completing a teaser copies the text and leaves everything else alone", () => {
  const completed = withFullDescription(teaser(), [teaser({ externalId: "78" }), vacancy()]);
  assert.equal(completed.description, FULL);
  assert.equal(completed.url, "https://robota.ua/company5/vacancy77");
  assert.deepEqual(completed.raw, { descriptionSource: "detail-page", descriptionComplete: true });

  const alone = teaser();
  assert.equal(withFullDescription(alone, [vacancy({ title: "QA Lead" })]), alone);
  const full = vacancy();
  assert.equal(withFullDescription(full, [vacancy()]), full);
});

/** The `jobs` columns the vacancy upsert reads and writes. */
function jobsDatabase() {
  const db = new DatabaseSync(":memory:");
  db.exec(`CREATE TABLE jobs (
    id TEXT PRIMARY KEY, fingerprint TEXT UNIQUE, source TEXT, external_id TEXT, title TEXT, company TEXT,
    location TEXT, remote INTEGER, url TEXT, apply_url TEXT, description TEXT, salary_text TEXT, posted_at TEXT,
    contact_email TEXT, discovered_at TEXT, updated_at TEXT, status TEXT, raw_json TEXT, relevant INTEGER,
    display_source TEXT, dedupe_url TEXT, dedupe_company TEXT)`);
  return db;
}

function d1(db: DatabaseSync) {
  const bind = (sql: string) => (...values: unknown[]) => ({
    async first<T>() { return (db.prepare(sql).get(...values as never[]) as T | undefined) ?? null; },
    async all<T>() { return { results: db.prepare(sql).all(...values as never[]) as T[] }; },
    async run() { return db.prepare(sql).run(...values as never[]); },
  });
  return { prepare: (sql: string) => ({ bind: bind(sql), first: <T>() => bind(sql)().first<T>(), all: <T>() => bind(sql)().all<T>() }) };
}

test("the next sync completes a teaser that was stored beside its full copy", async () => {
  const db = jobsDatabase();
  const binding = d1(db);
  // Both rows exist already: before this rule the teaser never matched.
  await upsertVacancies([teaser({ title: "QA Engineer, draft title" })], binding);
  await upsertVacancies([vacancy()], binding);
  db.prepare("UPDATE jobs SET title = ? WHERE external_id = '77'").run("Senior QA Engineer (Server)");

  await upsertVacancies([teaser()], binding);
  const rows = db.prepare("SELECT external_id, description, url FROM jobs ORDER BY external_id").all() as Array<Record<string, string>>;
  assert.equal(rows.length, 2);
  assert.ok(rows[0].description.length > 1000);
  assert.equal(rows[0].description, rows[1].description);
  assert.equal(rows[0].url, "https://robota.ua/company5/vacancy77");

  // A later sync brings the teaser again and must not cut the text back.
  await upsertVacancies([teaser()], binding);
  const again = db.prepare("SELECT description FROM jobs WHERE external_id = '77'").get() as Record<string, string>;
  assert.equal(again.description, rows[0].description);
  db.close();
});

function robotaDocument(overrides: Record<string, unknown>) {
  return parseRobotaUaResponse({
    documents: [{ id: 77, notebookId: 5, name: "QA Engineer", companyName: "Example", shortDescription: "QA…", ...overrides }],
  })[0];
}

test("Robota.ua zero salaries are treated as not stated", () => {
  assert.equal(robotaDocument({ salary: 0, salaryFrom: 0, salaryTo: 0, salaryComment: "" }).salaryText, null);
  assert.equal(robotaDocument({ salary: 22000, salaryFrom: 0, salaryTo: 0 }).salaryText, "22000");
  assert.equal(robotaDocument({ salaryFrom: 0, salaryTo: 40000 }).salaryText, "up to 40000");
  assert.equal(robotaDocument({ salaryFrom: 30000, salaryTo: 0 }).salaryText, "from 30000");
  assert.equal(robotaDocument({ salaryFrom: 30000, salaryTo: 40000 }).salaryText, "30000–40000");
});

test("line breaks the Robota.ua API dropped are restored", () => {
  const { description } = robotaDocument({
    shortDescription: "Шукаємо QA для dok.ua та Node.js проєктів на ASP.NET.Обов’язки:Тестувати API.Писати тест-кейси…",
  });
  // Domains and technology names keep their dots.
  assert.match(description, /dok\.ua та Node\.js проєктів на ASP\.NET/);
  const english = robotaDocument({ shortDescription: "Responsibilities:Assist with releases.Write test plans…" }).description;
  assert.deepEqual(english.split("\n"), ["Responsibilities", "Assist with releases.", "Write test plans…"]);
});

test("a pharmaceutical quality role is not a software-QA vacancy", () => {
  const decision = classifyJobRelevance({
    title: "Senior Quality Assurance Specialist",
    company: "Example Aesthetics",
    location: "Київ",
    description: "Assist with the integration and support of quality regulations: drug, biologics, device and/or combination products.",
    raw: { descriptionComplete: false },
  });
  assert.equal(decision.accepted, false);
  assert.equal(decision.reason, "non_software_testing_role");
});

test("the vacancy page flags only a stored Robota.ua teaser as cut off", () => {
  assert.equal(isCutOffDescription({ source: "Robota.ua", description: TEASER, descriptionComplete: true }), true);
  assert.equal(isCutOffDescription({ source: "robotaua:robotaua-qa", description: TEASER }), true);
  assert.equal(isCutOffDescription({ source: "DOU + Robota.ua", description: TEASER, descriptionComplete: false }), false);
  assert.equal(isCutOffDescription({ source: "Robota.ua", description: FULL, descriptionComplete: true }), false);
  assert.equal(isCutOffDescription({ source: "DOU", description: TEASER, descriptionComplete: true }), false);
});

test("the cleanup migration clears zero salaries and hides only the pharmaceutical row", () => {
  const db = jobsDatabase();
  const insert = db.prepare("INSERT INTO jobs (id, display_source, description, salary_text, relevant) VALUES (?, ?, ?, ?, 1)");
  insert.run("pharma", "Robota.ua", "Quality regulations: drug, Biologics, device and/or combination products.", "0–0");
  insert.run("zero", "DOU + Robota.ua", "Web QA", "0–0");
  insert.run("paid", "Robota.ua", "Web QA", "30000–45000");
  db.exec(readFileSync(new URL("../drizzle/0025_clean_robotaua_teaser_rows.sql", import.meta.url), "utf8"));
  const rows = db.prepare("SELECT id, salary_text, relevant FROM jobs ORDER BY id").all().map((row) => ({ ...row }));
  assert.deepEqual(rows, [
    { id: "paid", salary_text: "30000–45000", relevant: 1 },
    { id: "pharma", salary_text: null, relevant: 0 },
    { id: "zero", salary_text: null, relevant: 1 },
  ]);
  db.close();
});
