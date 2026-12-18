import { readFile, writeFile } from "node:fs/promises";
import { createHash } from "node:crypto";

const OUTPUT = new URL("../data/motorsport-news.json", import.meta.url);
const MAX_STORIES = 90;
const MAX_AGE_DAYS = 21;

const FEEDS = [
  { name: "Formula 1", url: "https://www.formula1.com/en/latest/all.xml" },
  { name: "FIA", url: "https://www.fia.com/rss/news" },
  { name: "Autosport", url: "https://www.autosport.com/rss/feed/site" },
  { name: "Autosport F1", url: "https://www.autosport.com/rss/feed/f1" },\n  { name: "Autosport Formula E", url: "https://www.autosport.com/rss/feed/fe" }
];

function decodeEntities(value = "") {
  const named = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " " };
  return value
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1")
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
    .replace(/&#x([\da-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)))
    .replace(/&([a-z]+);/gi, (match, name) => named[name] ?? match);
}

function stripMarkup(value = "") {
  return decodeEntities(value)
    .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, " ")
    .replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function tagText(block, names) {
  for (const name of names) {
    const safeName = name.replace(/[^a-zA-Z0-9:._-]/g, "");
    const pattern = new RegExp("<" + safeName + "(?:\\s[^>]*)?>([\\s\\S]*?)</" + safeName + "\\s*>", "i");
    const match = block.match(pattern);
    if (match) return stripMarkup(match[1]);
  }
  return "";
}

function attribute(block, tagNames, attrNames) {
  for (const tagName of tagNames) {
    const pattern = new RegExp("<" + tagName + "\\b([^>]*)/?>", "i");
    const tag = block.match(pattern);
    if (!tag) continue;
    for (const attrName of attrNames) {
      const attrPattern = new RegExp("\\b" + attrName + "\\s*=\\s*[\"']([^\"']+)[\"']", "i");
      const value = tag[1].match(attrPattern);
      if (value) return decodeEntities(value[1]).trim();
    }
  }
  return "";
}

function extractImage(block) {
  const fromMedia = attribute(block, ["media:content", "media:thumbnail", "enclosure"], ["url", "href"]);
  if (fromMedia) return fromMedia;
  const html = tagText(block, ["description", "content:encoded", "summary"]);
  const match = html.match(/<img\b[^>]*\bsrc=["']([^"']+)["']/i);
  return match ? decodeEntities(match[1]) : "";
}

function canonicalUrl(value) {
  try {
    const url = new URL(value);
    url.hash = "";
    for (const key of [...url.searchParams.keys()]) {
      if (/^(utm_|fbclid|gclid)/i.test(key)) url.searchParams.delete(key);
    }
    return url.href;
  } catch {
    return value.trim();
  }
}

function classify(title, summary, source) {
  const text = (title + " " + summary + " " + source).toLowerCase();
  if (/formula student|formula sae|fsae|student formula/.test(text)) return "Formula Student";
  if (/motogp|moto gp|world superbike|wsbk|superbike|motorcycle grand prix/.test(text)) return "MotoGP";
  if (/wec|imsa|le mans|lemans|endurance|daytona 24|spa 24|bathurst 12/.test(text)) return "Endurance";
  if (/wrc|world rally|dakar rally|rally raid|rallycross/.test(text)) return "Rally";
  if (/formula e|formula-e|gen4|gen 4|all-electric single/.test(text)) return "Formula E";
  if (/electric racing|electric race|ev racing|battery technology|battery pack|electric powertrain/.test(text)) return "Electric Racing";
  if (/aerodynamic|aerodynamics|downforce|wind tunnel|computational fluid|\bcfd\b|chassis|suspension|tyre|tire|power unit|powertrain|brake system|vehicle dynamics|technical upgrade/.test(text)) return "Engineering";
  if (/formula 1|\bf1\b|grand prix|paddock|formula one/.test(text)) return "Formula 1";
  return "General Motorsport";
}

function parseFeed(xml, source) {
  const blocks = [...xml.matchAll(/<(item|entry)\b[^>]*>[\s\S]*?<\/\1\s*>/gi)].map(match => match[0]);
  return blocks.map(block => {
    const title = tagText(block, ["title"]);
    const summary = tagText(block, ["description", "content:encoded", "summary", "content"]);
    let link = tagText(block, ["link"]);
    if (!link) link = attribute(block, ["link"], ["href"]);
    const published = tagText(block, ["pubDate", "published", "updated", "dc:date", "date"]);
    const image = extractImage(block);
    if (!title || !link) return null;
    const publishedAt = published && !Number.isNaN(Date.parse(published)) ? new Date(published).toISOString() : null;
    return {
      id: createHash("sha1").update(canonicalUrl(link)).digest("hex").slice(0, 14),
      title: title.slice(0, 240),
      summary: summary.slice(0, 420),
      link: canonicalUrl(link),
      image: /^https?:\/\//i.test(image) ? image : "",
      source,
      category: classify(title, summary, source),
      publishedAt
    };
  }).filter(Boolean);
}

async function fetchFeed(feed) {
  const response = await fetch(feed.url, {
    headers: {
      "user-agent": "AI-Race-Engineer-Newsroom/1.0 (+https://github.com/pritishnandy060307-jpg/ai-race-engineer)",
      "accept": "application/rss+xml, application/atom+xml, application/xml, text/xml;q=0.9, */*;q=0.8"
    },
    signal: AbortSignal.timeout(18000)
  });
  if (!response.ok) throw new Error("HTTP " + response.status);
  const xml = await response.text();
  if (!/<(rss|feed|rdf:RDF)\b/i.test(xml)) throw new Error("Response is not a recognized RSS/Atom document");
  return parseFeed(xml, feed.name);
}

async function readExisting() {
  try {
    return JSON.parse(await readFile(OUTPUT, "utf8"));
  } catch {
    return { items: [] };
  }
}

const previous = await readExisting();
const results = await Promise.all(FEEDS.map(async feed => {
  try {
    const items = await fetchFeed(feed);
    return { name: feed.name, ok: true, count: items.length, items };
  } catch (error) {
    console.warn("[news] " + feed.name + ": " + error.message);
    return { name: feed.name, ok: false, count: 0, error: error.message, items: [] };
  }
}));

const freshItems = results.flatMap(result => result.items);
if (!freshItems.length) {
  console.error("[news] All RSS sources failed or returned no articles; preserving the existing JSON feed.");
  process.exitCode = 1;
} else {
  const cutoff = Date.now() - MAX_AGE_DAYS * 24 * 60 * 60 * 1000;
  const merged = new Map();
  for (const item of [...(previous.items || []), ...freshItems]) {
    const key = canonicalUrl(item.link);
    const time = item.publishedAt ? Date.parse(item.publishedAt) : 0;
    if (time && time < cutoff) continue;
    if (!merged.has(key) || (item.publishedAt && (!merged.get(key).publishedAt || Date.parse(item.publishedAt) > Date.parse(merged.get(key).publishedAt)))) {
      merged.set(key, item);
    }
  }
  const items = [...merged.values()]
    .sort((a, b) => (Date.parse(b.publishedAt || "") || 0) - (Date.parse(a.publishedAt || "") || 0))
    .slice(0, MAX_STORIES);

  const output = {
    lastUpdated: new Date().toISOString(),
    feeds: results.map(({ name, ok, count, error }) => ({ name, ok, count, ...(error ? { error } : {}) })),
    items
  };
  await writeFile(OUTPUT, JSON.stringify(output, null, 2) + "\n", "utf8");
  console.log("[news] Published " + items.length + " stories from " + results.filter(result => result.ok).length + "/" + FEEDS.length + " feeds.");
}
