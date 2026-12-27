import assert from "node:assert/strict";
import test from "node:test";
import { register } from "tsx/esm/api";

register();

const { withoutRepeatedDashboardVacancies, withoutRepeatedVacancies } = await import("../app/api/_vacancy-repeats.ts");

const OPENING = "Example Pay builds cash top-up infrastructure for banks and shops across several countries. "
  + "The product team is looking for a manual QA engineer who will test web services, integrations, payment terminals and reports, "
  + "write test cases and checklists, document defects and take part in every regression run before a release.";
const TEASER = `${OPENING.slice(0, 245)}…`;

function row(id: string, overrides: Record<string, unknown> = {}) {
  return {
    id,
    source: "Djinni",
    title: "QA Engineer (Manual)",
    company: "Example Pay",
    location: "Kyiv, Ukraine",
    description: OPENING,
    descriptionComplete: false,
    salaryText: null,
    status: "NEW",
    analysis: null,
    draft: null,
    resume: null,
    resumePdf: false,
    ...overrides,
  };
}

const teaserRow = (id: string, overrides: Record<string, unknown> = {}) => row(id, {
  source: "Robota.ua", location: "Київ", description: TEASER, descriptionComplete: true, ...overrides,
});
const ids = (jobs: Array<{ id: string }>) => jobs.map((job) => job.id);

test("a vacancy stored from two boards is listed once, with the full text", () => {
  assert.deepEqual(ids(withoutRepeatedVacancies([teaserRow("robota"), row("djinni")])), ["djinni"]);
  assert.deepEqual(ids(withoutRepeatedVacancies([row("djinni"), teaserRow("robota")])), ["djinni"]);
});

test("between two full texts the stated salary wins, then the row listed first", () => {
  const paid = row("paid", { source: "Robota.ua", salaryText: "40000–50000" });
  assert.deepEqual(ids(withoutRepeatedVacancies([row("first"), paid])), ["paid"]);
  assert.deepEqual(ids(withoutRepeatedVacancies([row("first"), row("second", { source: "DOU" })])), ["first"]);
});

test("a row the reader works with is never hidden", () => {
  for (const state of [{ status: "APPLIED" }, { analysis: { score: 70 } }, { draft: { id: "d" } }, { resume: "# CV" }, { resumePdf: true }]) {
    assert.deepEqual(ids(withoutRepeatedVacancies([row("full"), teaserRow("mine", state)])), ["mine"]);
    assert.deepEqual(ids(withoutRepeatedVacancies([teaserRow("mine", state), row("full")])), ["mine"]);
  }
  const both = [row("a", { status: "APPLIED" }), teaserRow("b", { status: "INTERESTED" })];
  assert.deepEqual(ids(withoutRepeatedVacancies(both)), ["a", "b"]);
});

test("different vacancies of one company stay separate", () => {
  const jobs = [
    row("base"),
    row("title", { title: "QA Lead" }),
    row("text", { description: "A different team tests mobile banking applications on real devices. ".repeat(5) }),
    row("city", { location: "Lviv, Ukraine" }),
    row("company", { company: "Another Pay" }),
  ];
  assert.deepEqual(ids(withoutRepeatedVacancies(jobs)), ["base", "title", "text", "city", "company"]);
});

test("rows without a known company or a usable text are left alone", () => {
  const jobs = [
    row("u1", { company: "Unknown" }), row("u2", { company: "Unknown" }),
    row("s1", { description: "Short QA text", company: "Short" }), row("s2", { description: "Short QA text", company: "Short" }),
  ];
  assert.equal(withoutRepeatedVacancies(jobs), jobs);
});

test("only the job list of a dashboard payload changes", () => {
  const payload = { jobs: [teaserRow("robota"), row("djinni")], authenticated: false };
  assert.deepEqual(withoutRepeatedDashboardVacancies(payload), { jobs: [row("djinni")], authenticated: false });
  const empty = { authenticated: false } as { jobs?: unknown; authenticated: boolean };
  assert.equal(withoutRepeatedDashboardVacancies(empty), empty);
});
