import assert from "node:assert/strict";
import { readFile, readdir } from "node:fs/promises";
import { registerHooks } from "node:module";
import test from "node:test";

const cloudflareWorkersModule = `data:text/javascript,${encodeURIComponent("export const env = globalThis.__gimmejobSeoCloudflareEnv;")}`;
const cloudflareEnv = {};
globalThis.__gimmejobSeoCloudflareEnv = cloudflareEnv;

registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier === "cloudflare:workers") return { shortCircuit: true, url: cloudflareWorkersModule };
    return nextResolve(specifier, context);
  },
});

const context = { waitUntil() {}, passThroughOnException() {} };
const ORIGIN = "https://gimme-job.com";

function publicEnv() {
  return {
    MULTI_USER_ENABLED: "true",
    APP_PASSWORD: "seo-test-password",
    DB: { prepare() { throw new Error("Public SEO routes must not query tenant storage."); } },
    ASSETS: { fetch: async () => new Response("Not found", { status: 404 }) },
  };
}

async function loadWorker() {
  const workerUrl = new URL("../dist/server/index.js", import.meta.url);
  workerUrl.searchParams.set("seo-rendered-routes-test", `${process.pid}-${Date.now()}`);
  const { default: worker } = await import(workerUrl.href);
  const env = publicEnv();
  for (const key of Object.keys(cloudflareEnv)) delete cloudflareEnv[key];
  Object.assign(cloudflareEnv, env);
  return (path, init) => worker.fetch(new Request(new URL(path, ORIGIN), init), env, context);
}

const fetchRoute = await loadWorker();

function headTag(html, pattern) {
  return html.match(pattern)?.[1];
}

function documentHead(html) {
  const head = headTag(html, /<head\b[^>]*>([\s\S]*?)<\/head>/i);
  assert.ok(head, "Expected an HTML head");
  return head;
}

// Normalized so the bare origin and the origin with "/" compare equal.
const canonicalOf = (html) => {
  const href = headTag(html, /<link[^>]+rel="canonical"[^>]+href="([^"]+)"/);
  return href === undefined ? undefined : new URL(href).toString();
};
const alternateHrefOf = (html, language) => {
  const tags = html.match(/<link\b[^>]*>/gi) ?? [];
  const tag = tags.find((link) => /\brel="alternate"/i.test(link) && new RegExp(`\\bhreflang="${language}"`, "i").test(link));
  return tag?.match(/\bhref="([^"]+)"/i)?.[1];
};
const robotsOf = (html) => headTag(html, /<meta[^>]+name="robots"[^>]+content="([^"]+)"/);
const titleOf = (html) => headTag(html, /<title>([^<]*)<\/title>/);

test("sitemap.xml and robots.txt come from the canonical Next metadata routes", async () => {
  const sitemap = await fetchRoute("/sitemap.xml");
  assert.equal(sitemap.status, 200);
  const xml = await sitemap.text();
  assert.match(xml, /<loc>https:\/\/gimme-job\.com\/learn\/qa-fundamentals<\/loc>/);
  assert.match(xml, /<loc>https:\/\/gimme-job\.com\/learn\/git<\/loc>/);
  assert.match(xml, /<loc>https:\/\/gimme-job\.com\/interview\/sql\?question=relational-versus-nonrelational-databases<\/loc>/);
  assert.match(xml, /<loc>https:\/\/gimme-job\.com\/uk\/interview\?question=severity-versus-priority<\/loc>/);
  assert.doesNotMatch(xml, /<loc>https:\/\/gimme-job\.com\/about<\/loc>/);
  assert.doesNotMatch(xml, /<loc>https:\/\/gimme-job\.com\/learn\/strategy<\/loc>/);

  const robots = await fetchRoute("/robots.txt");
  assert.equal(robots.status, 200);
  const text = await robots.text();
  assert.match(text, /Disallow: \/api\//);
  assert.match(text, /Sitemap: https:\/\/gimme-job\.com\/sitemap\.xml/);
  assert.doesNotMatch(text, /Disallow: \/workspace/);
});

test("Playwright Lab fixture documents remain usable but do not enter the search index", async () => {
  const folder = new URL("../dist/client/playwright-lab/", import.meta.url);
  const pages = (await readdir(folder)).filter((file) => file.endsWith(".html"));
  assert.ok(pages.length >= 2);
  const robots = await (await fetchRoute("/robots.txt")).text();
  assert.doesNotMatch(robots, /Disallow: \/playwright-lab/);
  const sitemap = await (await fetchRoute("/sitemap.xml")).text();
  for (const file of pages) {
    const html = await readFile(new URL(file, folder), "utf8");
    assert.equal(robotsOf(html), "noindex, follow", file);
    assert.doesNotMatch(sitemap, new RegExp(`/playwright-lab/${file}`));
  }
});

test("plain-HTTP production requests redirect permanently to HTTPS", async () => {
  const response = await fetchRoute("http://gimme-job.com/interview?question=severity-versus-priority");
  assert.equal(response.status, 301);
  assert.equal(response.headers.get("location"), `${ORIGIN}/interview?question=severity-versus-priority`);
});

test("interview question pages are self-canonical, bilingual, and titled by the question", async () => {
  const response = await fetchRoute("/interview/generic-qa?question=relational-versus-nonrelational-databases");
  assert.equal(response.status, 200);
  const html = await response.text();
  assert.equal(canonicalOf(html), `${ORIGIN}/interview/sql?question=relational-versus-nonrelational-databases`);
  assert.equal(alternateHrefOf(html, "uk"), `${ORIGIN}/uk/interview/sql?question=relational-versus-nonrelational-databases`);
  assert.doesNotMatch(titleOf(html) ?? "", /General QA Interview Questions/);
  assert.match(html, /"@type":"BreadcrumbList"/);

  const ukrainian = await fetchRoute("/uk/interview/sql?question=relational-versus-nonrelational-databases");
  assert.equal(ukrainian.status, 200);
  assert.equal(canonicalOf(await ukrainian.text()), `${ORIGIN}/uk/interview/sql?question=relational-versus-nonrelational-databases`);
});

test("Ukrainian interview pages link the social profiles and let readers share one question", async () => {
  const question = await (await fetchRoute("/uk/interview?question=severity-versus-priority")).text();
  assert.match(question, /<nav aria-label="Поділитися питанням"/);
  assert.match(question, /href="https:\/\/t\.me\/share\/url\?url=https%3A%2F%2Fgimme-job\.com%2Fuk%2Finterview%3Fquestion%3Dseverity-versus-priority%26utm_source%3Dtelegram%26utm_medium%3Dshare/);
  assert.match(question, /href="https:\/\/www\.threads\.com\/intent\/post\?text=/);
  assert.match(question, /href="https:\/\/www\.linkedin\.com\/sharing\/share-offsite\/\?url=/);
  for (const profile of ["https://www.instagram.com/gimmejob_qa/", "https://www.threads.com/@gimmejob_qa", "https://www.youtube.com/@gimmejob_qa"]) {
    assert.ok(question.includes(`href="${profile}"`), profile);
  }

  // The list view has no single question to share, but still points at the profiles.
  const list = await (await fetchRoute("/uk/interview/sql")).text();
  assert.doesNotMatch(list, /aria-label="Поділитися питанням"/);
  assert.match(list, /<aside aria-label="GimmeJob у соцмережах"/);

  const home = await (await fetchRoute("/")).text();
  assert.match(home, /"sameAs":\["https:\/\/www\.instagram\.com\/gimmejob_qa\/","https:\/\/www\.threads\.com\/@gimmejob_qa","https:\/\/www\.youtube\.com\/@gimmejob_qa"\]/);
});

test("unknown questions and learning sections return 404 instead of indexable soft pages", async () => {
  for (const path of [
    "/interview?question=unknown-question",
    "/interview/python?question=unknown-question",
    "/uk/interview?question=relational-versus-nonrelational-databases",
    "/learn/does-not-exist",
  ]) {
    const response = await fetchRoute(path);
    assert.equal(response.status, 404, `${path} should be a 404`);
  }
});

test("duplicate and placeholder pages declare the right canonical and robots policy", async () => {
  const expectations = [
    ["/about", "/", undefined],
    ["/learn", "/", undefined],
    ["/interview/generic-qa", "/interview", undefined],
    ["/learn/qa-fundamentals", "/learn/qa-fundamentals", undefined],
    ["/learn/networking", "/learn/networking", undefined],
    ["/learn/docker", "/learn/docker", undefined],
    ["/learn/git", "/learn/git", undefined],
    // Without its track the page opens the track's first chapter, so this is not the topic page.
    ["/learn/automation?topic=desktop-automation-ci", "/learn/automation", undefined],
    ["/learn/strategy", "/learn/strategy", "noindex, follow"],
  ];
  for (const [path, canonicalPath, robots] of expectations) {
    const html = await (await fetchRoute(path)).text();
    assert.equal(canonicalOf(html), new URL(canonicalPath, ORIGIN).toString(), `${path} canonical`);
    if (robots) assert.equal(robotsOf(html), robots, `${path} robots`);
    else assert.equal(robotsOf(html), "index, follow", `${path} robots`);
    assert.match(html, /<meta[^>]+property="og:image"[^>]+content="https:\/\/gimme-job\.com\/og-image\.png"/);
  }
});

test("the home page carries the site defaults and a large social preview", async () => {
  const head = documentHead(await (await fetchRoute("/")).text());
  assert.equal(titleOf(head), "GimmeJob | QA Interview Questions, Learning &amp; Career Tools");
  assert.equal(canonicalOf(head), ORIGIN + "/");
  assert.equal(robotsOf(head), "index, follow");
  assert.match(head, /<meta[^>]+property="og:image"[^>]+content="https:\/\/gimme-job\.com\/og-image\.png"/);
  assert.match(head, /<meta[^>]+name="twitter:card"[^>]+content="summary_large_image"/);
});

test("search and social crawlers receive canonical and language links in the head", async () => {
  const googlebot = "Mozilla/5.0 (Linux; Android 6.0.1; Nexus 5X Build/MMB29P) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)";
  const facebook = "facebookexternalhit/1.1 (+http://www.facebook.com/externalhit_uatext.php)";
  const question = "/interview/python?question=py-std-pytest-fixtures-and-scope";
  const ukrainianQuestion = "/uk" + question;
  for (const [agent, path] of [[googlebot, question], [googlebot, ukrainianQuestion], [facebook, ukrainianQuestion]]) {
    const taggedPath = path + "&utm_source=threads&utm_medium=organic_social&utm_campaign=qa_launch";
    const response = await fetchRoute(taggedPath, { headers: { "user-agent": agent } });
    assert.equal(response.status, 200, path);
    const head = documentHead(await response.text());
    assert.equal(canonicalOf(head), ORIGIN + path);
    assert.equal(alternateHrefOf(head, "en"), ORIGIN + question);
    assert.equal(alternateHrefOf(head, "uk"), ORIGIN + ukrainianQuestion);
    assert.equal(alternateHrefOf(head, "x-default"), ORIGIN + question);
    const image = path.startsWith("/uk/") ? "og-image-uk" : "og-image";
    assert.match(head, new RegExp(`<meta[^>]+property="og:image"[^>]+content="https://gimme-job\\.com/${image}\\.png"`));
  }

  for (const path of ["/learn/git?topic=conflict-resolution", "/reference/qa-fundamentals"]) {
    const response = await fetchRoute(path, { headers: { "user-agent": googlebot } });
    assert.equal(response.status, 200, path);
    assert.equal(canonicalOf(documentHead(await response.text())), ORIGIN + path);
  }
});

test("Git learning is public, marked for review and renders the requested chapter", async () => {
  const response = await fetchRoute("/learn/git?topic=conflict-resolution&section=resolve-the-example-deliberately");
  assert.equal(response.status, 200);
  const html = await response.text();
  assert.match(html, /Review required/);
  assert.match(html, /Resolve conflicts without losing intent/);
  assert.match(html, /id="resolve-the-example-deliberately"/);
  assert.match(html, /Git &amp; collaboration/);
  assert.doesNotMatch(html, /This learning track is under construction/);
});

test("every learning topic in the sitemap renders that topic under its own canonical", async () => {
  const xml = await (await fetchRoute("/sitemap.xml")).text();
  const topicUrls = [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)]
    .map((match) => match[1].replaceAll("&amp;", "&"))
    .filter((url) => new URL(url).pathname.startsWith("/learn/") && new URL(url).searchParams.has("topic"));
  assert.ok(topicUrls.length > 0, "the sitemap lists learning topic pages");

  for (const url of topicUrls) {
    const { pathname, search } = new URL(url);
    const response = await fetchRoute(`${pathname}${search}`);
    assert.equal(response.status, 200, url);
    const html = (await response.text()).replaceAll("&amp;", "&");
    assert.equal(canonicalOf(html), url, `${url} is self-canonical`);
    assert.equal(robotsOf(html), "index, follow", `${url} is indexable`);
    // The page opened this topic rather than its section's default: the active contents link is the topic's own.
    const activeContentsLink = html.match(/<a\b[^>]*aria-current="location"[^>]*>/)?.[0].match(/href="([^"]+)"/)?.[1];
    assert.ok(activeContentsLink?.startsWith(`${pathname}${search}#`), `${url} renders its own topic (active contents link: ${activeContentsLink})`);
  }
});

test("duplicate default topics keep their contents and canonicalize to section roots", async () => {
  const aliases = [
    "/learn/qa-fundamentals?topic=qa-testing-fundamentals",
    "/learn/git?topic=foundations",
    "/learn/programming?topic=getting-started&track=python",
    "/learn/testing-tools?topic=chrome-devtools",
    "/learn/cloud-devops?topic=infrastructure-as-code",
    "/learn/docker?topic=foundations",
    "/learn/metrics-estimation?topic=measurement-foundations",
    "/learn/performance?topic=foundations",
    "/learn/api?topic=http-foundations",
    "/learn/networking?topic=protocols-and-transports",
    "/learn/data?topic=sql-foundations&track=sql",
    "/learn/embedded?topic=foundations",
    "/learn/observability?topic=observability-for-qa",
    "/learn/automation?topic=automation-foundations&track=foundations",
    "/learn/agentic?topic=how-agents-work",
    "/learn/llm?topic=generative-ai-overview",
    "/learn/certifications?topic=exam-plan&track=ct-ai-v2",
  ];
  const sitemap = (await (await fetchRoute("/sitemap.xml")).text()).replaceAll("&amp;", "&");
  const contentsLink = (html) => html.match(/<a\b[^>]*aria-current="location"[^>]*>/)?.[0].match(/href="([^"]+)"/)?.[1];
  for (const alias of aliases) {
    const root = alias.split("?")[0];
    assert.ok(sitemap.includes(`<loc>${ORIGIN}${root}</loc>`), root);
    assert.ok(!sitemap.includes(`<loc>${ORIGIN}${alias}</loc>`), alias);
    const response = await fetchRoute(alias);
    assert.equal(response.status, 200, alias);
    const html = (await response.text()).replaceAll("&amp;", "&");
    const rootHtml = (await (await fetchRoute(root)).text()).replaceAll("&amp;", "&");
    assert.equal(canonicalOf(html), ORIGIN + root, alias);
    assert.equal(canonicalOf(rootHtml), ORIGIN + root, root);
    assert.ok(contentsLink(html)?.startsWith(`${alias}#`), alias);
    assert.equal(new URL(contentsLink(html), ORIGIN).hash, new URL(contentsLink(rootHtml), ORIGIN).hash, `${alias} and ${root} open the same first section`);
    const selectedTopic = (body) => body.match(/<a\b[^>]*class="kb-subnav-link active"[^>]*href="([^"]+)"/)?.[1];
    assert.equal(selectedTopic(html), alias, `${alias} selects the default topic`);
    assert.equal(selectedTopic(rootHtml), alias, `${root} selects the same topic`);
  }
});

test("English interview lists render a complete crawlable question preview in the initial HTML", async () => {
  const sitemap = await (await fetchRoute("/sitemap.xml")).text();
  const expected = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map((match) => new URL(match[1].replaceAll("&amp;", "&")));
  for (const path of ["/interview", "/interview/sql", "/interview/ai-llm", "/interview/python"]) {
    const html = await (await fetchRoute(path)).text();
    assert.match(html, /<h1>[^<]+(?:interview questions|interview knowledge base)<\/h1>/i, path);
    const preview = html.match(/<section aria-label="Browse interview questions"[^>]*>([\s\S]*?)<\/section>/)?.[1];
    assert.ok(preview, path);
    const links = [...preview.matchAll(/href="([^"]+\?question=[^"]+)"/g)].map((match) => match[1]);
    assert.ok(links.length > 0, `${path}: ${links.length} questions`);
    assert.deepEqual(new Set(links), new Set(expected.filter((url) => url.pathname === path && url.searchParams.has("question")).map((url) => url.pathname + url.search)));
    assert.equal(new Set(links).size, links.length);
    assert.ok(links.every((link) => link.startsWith(`${path}?question=`)), path);
    assert.ok(preview.includes(`href="/uk${path}"`));
    assert.ok(preview.includes('href="/interview/automation"'));
    const detail = await fetchRoute(links[0]);
    assert.equal(detail.status, 200);
    assert.equal(canonicalOf(await detail.text()), ORIGIN + links[0]);
  }
});

test("unpublished sidebar topics remain buttons with accessible selection, not crawlable links", async () => {
  const html = await (await fetchRoute("/learn/api?topic=graphql")).text();
  const activeButton = html.match(/<button\b[^>]*aria-current="page"[^>]*aria-pressed="true"[^>]*>[\s\S]*?<\/button>/)?.[0];
  assert.ok(activeButton, "the selected placeholder declares both current and pressed states");
  assert.match(activeButton, /GraphQL/);
  assert.doesNotMatch(html, /<a\b[^>]*href="\/learn\/api\?topic=graphql"/);
  const nonSelectedButton = html.match(/<button\b[^>]*aria-pressed="false"[^>]*>\s*<span>gRPC &amp; Protocol Buffers<\/span>/)?.[0];
  assert.ok(nonSelectedButton, "unselected placeholder declares its inactive state");
  assert.doesNotMatch(nonSelectedButton, /aria-current=/);
});

test("published learning topics are crawlable from the initial sidebar HTML", async () => {
  for (const [path, target] of [
    ["/learn/git", "/learn/git?topic=conflict-resolution"],
    ["/learn/docker", "/learn/docker?topic=networking"],
    ["/learn/programming?topic=getting-started&track=python", "/learn/programming?topic=getting-started&track=python"],
  ]) {
    const html = (await (await fetchRoute(path)).text()).replaceAll("&amp;", "&");
    const links = [...html.matchAll(/<a\b[^>]*class="kb-subnav-link[^"]*"[^>]*href="([^"]+)"/g)].map((match) => match[1]);
    assert.ok(links.includes(target), `${path} links to ${target}`);
  }
});

// Node has no HTMLRewriter; this stand-in applies `<html>` attribute changes the way the Workers runtime does.
class HtmlAttributeRewriter {
  #handlers = [];
  on(selector, handler) {
    this.#handlers.push([selector, handler]);
    return this;
  }
  transform(response) {
    const attributes = new Map();
    for (const [selector, handler] of this.#handlers) {
      if (selector === "html") handler.element({ setAttribute: (name, value) => attributes.set(name, value) });
    }
    const { readable, writable } = new TransformStream();
    response.text().then(async (html) => {
      const rewritten = html.replace(/<html\b([^>]*)>/i, (_tag, existing) => {
        let rest = existing;
        for (const [name, value] of attributes) {
          const attribute = new RegExp(`\\s${name}="[^"]*"`, "i");
          rest = attribute.test(rest) ? rest.replace(attribute, ` ${name}="${value}"`) : `${rest} ${name}="${value}"`;
        }
        return `<html${rest}>`;
      });
      const writer = writable.getWriter();
      await writer.write(new TextEncoder().encode(rewritten));
      await writer.close();
    });
    return new Response(readable, response);
  }
}

test("learning pages opened with ?lang=uk render in Ukrainian only when that view is written in Ukrainian", async () => {
  globalThis.HTMLRewriter = HtmlAttributeRewriter;
  try {
    // Social previews are what the Ukrainian title is for; crawlers get the metadata in the initial head.
    const facebook = "facebookexternalhit/1.1 (+http://www.facebook.com/externalhit_uatext.php)";
    const render = async (path) => {
      const response = await fetchRoute(path, { headers: { "user-agent": facebook } });
      assert.equal(response.status, 200, path);
      const html = await response.text();
      const head = documentHead(html);
      return {
        lang: headTag(html, /<html\b[^>]*\blang="([^"]+)"/i),
        title: titleOf(head),
        ogTitle: headTag(head, /<meta[^>]+property="og:title"[^>]+content="([^"]*)"/),
        ogLocale: headTag(head, /<meta[^>]+property="og:locale"[^>]+content="([^"]*)"/),
        canonical: canonicalOf(head),
      };
    };
    const cyrillic = /[А-Яа-яІіЇїЄєҐґ]/;

    for (const [path, canonicalPath] of [
      ["/learn/llm?lang=uk", "/learn/llm"],
      ["/learn/llm?topic=generative-ai-overview&lang=uk", "/learn/llm"],
      ["/learn/git?topic=conflict-resolution&lang=uk&utm_source=threads", "/learn/git?topic=conflict-resolution"],
    ]) {
      const english = await render(canonicalPath);
      const ukrainian = await render(path);
      assert.equal(english.lang, "en", `${canonicalPath} stays English`);
      assert.equal(ukrainian.lang, "uk", `${path} declares Ukrainian`);
      assert.match(ukrainian.title ?? "", cyrillic, `${path} has a Ukrainian <title>`);
      assert.equal(ukrainian.ogTitle, ukrainian.title, `${path} og:title matches <title>`);
      assert.notEqual(ukrainian.title, english.title);
      assert.equal(ukrainian.ogLocale, "uk_UA");
      assert.equal(ukrainian.canonical, ORIGIN + canonicalPath, `${path} keeps its language-neutral canonical`);
    }

    // No Ukrainian text, or several catalogs behind one section: nothing changes.
    for (const path of ["/learn/data", "/learn/cloud-devops", "/learn/automation", "/learn/git"]) {
      const english = await render(path);
      const requested = await render(`${path}?lang=uk`);
      assert.deepEqual(requested, english, `${path}?lang=uk renders the English document`);
      assert.equal(requested.lang, "en");
    }
  } finally {
    delete globalThis.HTMLRewriter;
  }
});
