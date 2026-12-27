import assert from "node:assert/strict";
import { filterRelevantVacancies } from "../agent/src/job-intake.js";
import { extractCompanyFromHtml, isUsableCompany } from "../agent/src/sources/company.js";
import { parseDjinniListing } from "../agent/src/sources/djinni.js";
import { parseLobbyXCompany, parseLobbyXDescription, parseLobbyXListing } from "../agent/src/sources/lobbyx.js";
import { parseRobotaUaResponse } from "../agent/src/sources/robotaua.js";
import { parseDouVacancyListing, parseRssDetailDescription } from "../agent/src/sources/rss.js";
import { parseWorkUaDescription, parseWorkUaListing } from "../agent/src/sources/workua.js";

const headers = {
  accept: "text/html, application/json, application/rss+xml, application/atom+xml, text/xml, */*",
  "user-agent": "GimmeJob-Live-Smoke/1.0",
};

async function text(url: string): Promise<string> {
  const response = await fetch(url, { headers, signal: AbortSignal.timeout(20_000) });
  assert.equal(response.ok, true, `${url} returned HTTP ${response.status}`);
  return response.text();
}

async function json<T>(url: string): Promise<T> {
  const response = await fetch(url, { headers, signal: AbortSignal.timeout(20_000) });
  assert.equal(response.ok, true, `${url} returned HTTP ${response.status}`);
  return response.json() as Promise<T>;
}

function assertFullDescription(source: string, description: string): void {
  assert.ok(description.length >= 120, `${source} detail description is unexpectedly short (${description.length} chars)`);
  assert.doesNotMatch(description, /<\/?(?:div|p|li|ul|ol|h[1-6])\b/i, `${source} description still contains presentation HTML`);
  console.log(`${source}: OK, ${description.length} description chars`);
}

function assertCompany(source: string, company: string): void {
  assert.ok(isUsableCompany(company), `${source} did not expose a usable company name (received ${JSON.stringify(company)})`);
  console.log(`${source}: company OK — ${company}`);
}

const PROSE_COMPANY = /^[-–—]\s*|\s(?:is|are|was|were|provides|provide|seeking)\s|^(?:we|our|the|this)\s/i;

function assertStructuredField(source: string, field: string, present: number, total: number, minimum: number): void {
  const coverage = total === 0 ? 0 : present / total;
  assert.ok(
    coverage >= minimum,
    `${source} ${field} coverage ${(coverage * 100).toFixed(1)}% is below ${(minimum * 100).toFixed(0)}% (${present}/${total})`,
  );
  console.log(`${source}: ${field} coverage ${(coverage * 100).toFixed(1)}% (${present}/${total})`);
}

function assertCompanyCoverage(source: string, companies: string[], minimum: number): void {
  assert.ok(companies.length > 0, `${source} did not return company candidates`);
  const fabricated = companies.filter((company) => PROSE_COMPANY.test(company));
  assert.equal(
    fabricated.length,
    0,
    `${source} produced ${fabricated.length} company names that look like description prose: ${JSON.stringify(fabricated.slice(0, 5))}`,
  );
  const known = companies.filter(isUsableCompany).length;
  const coverage = known / companies.length;
  assert.ok(
    coverage >= minimum,
    `${source} company coverage ${(coverage * 100).toFixed(1)}% is below ${(minimum * 100).toFixed(0)}% (${known}/${companies.length})`,
  );
  console.log(`${source}: company coverage ${(coverage * 100).toFixed(1)}% (${known}/${companies.length})`);
}

async function smokeDou(): Promise<void> {
  const listing = await text("https://jobs.dou.ua/vacancies/?category=QA");
  const jobs = parseDouVacancyListing(listing, "rss:dou-qa");
  assert.ok(jobs.length >= 15, `DOU listing returned only ${jobs.length} parseable vacancies`);

  assertCompanyCoverage("DOU", jobs.map((job) => job.company), 0.98);
  assertStructuredField("DOU", "posted date", jobs.filter((job) => job.postedAt).length, jobs.length, 0.95);
  assertStructuredField("DOU", "numeric external id", jobs.filter((job) => /^\d+$/.test(String(job.externalId))).length, jobs.length, 1);

  const vacancy = jobs[0];
  assertFullDescription("DOU", parseRssDetailDescription(vacancy.url, await text(vacancy.url)));
  assertCompany("DOU", vacancy.company);
}

async function smokeDjinniCatalogue(label: string, query: string): Promise<void> {
  const listing = await text(`https://djinni.co/jobs/?primary_keyword=${encodeURIComponent(query)}`);
  const jobs = parseDjinniListing(listing, `djinni:${label}`);
  assert.ok(jobs.length >= 10, `Djinni ${label} listing returned only ${jobs.length} parseable vacancies`);

  const source = `Djinni ${label}`;
  assertCompanyCoverage(source, jobs.map((job) => job.company), 1);
  assertStructuredField(source, "posted date", jobs.filter((job) => job.postedAt).length, jobs.length, 1);
  assertStructuredField(source, "location", jobs.filter((job) => job.location !== "Unknown").length, jobs.length, 0.95);
  assertStructuredField(source, "full description", jobs.filter((job) => job.description.length >= 400).length, jobs.length, 0.95);
  assertFullDescription(source, jobs[0].description);
  assertCompany(source, jobs[0].company);
}

async function smokeDjinni(): Promise<void> {
  await smokeDjinniCatalogue("manual", "QA");
  await smokeDjinniCatalogue("automation", "QA Automation");
}

async function smokeWorkUa(): Promise<void> {
  const html = await text("https://www.work.ua/en/jobs/?search=QA%20Engineer");
  const listings = parseWorkUaListing(html);
  assert.ok(listings.length > 0, "Work.ua search returned no parseable vacancies");
  assertCompanyCoverage("Work.ua", listings.map((listing) => listing.company), 0.8);
  const relevant = filterRelevantVacancies(listings.map((listing) => ({
    source: "workua:smoke", externalId: listing.url, title: listing.title, company: listing.company,
    location: listing.location, remote: false, url: listing.url, applyUrl: listing.url,
    description: listing.description, salaryText: null, postedAt: null, contactEmail: null,
  })));
  const vacancy = relevant.jobs[0] ?? listings[0];
  const detailHtml = await text(vacancy.url);
  assertFullDescription("Work.ua", parseWorkUaDescription(detailHtml));
  assertCompany("Work.ua detail", vacancy.company || extractCompanyFromHtml(vacancy.url, detailHtml));
}

async function smokeRobotaUa(): Promise<void> {
  const payload = await json<unknown>("https://api.rabota.ua/vacancy/search?keyWords=QA%20Engineer&count=20&page=0");
  const jobs = parseRobotaUaResponse(payload, "smoke");
  assert.ok(jobs.length > 0, "Robota.ua API returned no parseable vacancies");
  assertCompanyCoverage("Robota.ua", jobs.map((job) => job.company), 0.9);
  const relevant = filterRelevantVacancies(jobs).jobs;
  assert.ok(relevant.length > 0, "Robota.ua API returned no relevant software-QA vacancy in the smoke sample");
  const vacancy = relevant[0];
  assertCompany("Robota.ua", vacancy.company);
  assert.ok(vacancy.description.length > 0, "Robota.ua returned an empty teaser");
  console.log(`Robota.ua: OK, teaser-only source (${vacancy.description.length} chars), detail pages remain blocked`);
}

async function smokeLobbyX(): Promise<void> {
  const items = await json<Array<{ id: number; date: string | null; link: string; title: { rendered: string } }>>(
    "https://thelobbyx.com/wp-json/wp/v2/tors?search=QA%20Engineer&tors-status=84&per_page=20",
  );
  const listings = parseLobbyXListing(items);
  assert.ok(listings.length > 0, "Lobby X API returned no parseable vacancies");
  let lastError: unknown = null;
  for (const listing of listings.slice(0, 5)) {
    try {
      const html = await text(listing.url);
      const description = parseLobbyXDescription(html);
      if (description.length >= 120) {
        assertFullDescription("Lobby X", description);
        const company = parseLobbyXCompany(listing.url, html);
        if (company === "Unknown") console.log("Lobby X: company not structurally published; kept as Unknown");
        else assertCompany("Lobby X", company);
        return;
      }
    } catch (error) {
      lastError = error;
    }
  }
  throw lastError instanceof Error ? lastError : new Error("Lobby X detail pages did not yield a complete description");
}

async function main(): Promise<void> {
  const includeLocalWorkUa = process.argv.includes("--include-local-workua");
  const checks: Array<[string, () => Promise<void>]> = [
    ["DOU", smokeDou],
    ["Djinni", smokeDjinni],
    ["Robota.ua", smokeRobotaUa],
  ];
  if (process.argv.includes("--include-lobbyx")) checks.push(["Lobby X", smokeLobbyX]);
  else console.log("Lobby X: SKIPPED; the source is off by default because it refuses the Worker with HTTP 403. Use --include-lobbyx to probe it explicitly.");
  if (includeLocalWorkUa) checks.splice(2, 0, ["Work.ua (local-only)", smokeWorkUa]);
  else console.log("Work.ua: SKIPPED in cloud smoke; direct HTML access returned HTTP 403 from a GitHub-hosted runner. Use --include-local-workua from a local network to probe it explicitly.");

  const failures: string[] = [];
  for (const [name, check] of checks) {
    try { await check(); }
    catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      failures.push(`${name}: ${message}`);
      console.error(`${name}: FAILED — ${message}`);
    }
  }

  if (failures.length) throw new Error(`Live vacancy smoke test failed:\n${failures.join("\n")}`);
  console.log("All cloud-safe live vacancy source smoke checks passed.");
}

await main();
