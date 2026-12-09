// Netlify Function: projde web podniku a vrátí, co na něm je a co mu chybí.
// Volání: /.netlify/functions/prover?url=https://www.example.cz
import { lookup } from "node:dns/promises";
import net from "node:net";

const PRIVATE = [/^0\./, /^10\./, /^127\./, /^169\.254\./, /^172\.(1[6-9]|2\d|3[01])\./, /^192\.168\./, /^100\.(6[4-9]|[7-9]\d|1[01]\d|12[0-7])\./, /^::1$/, /^f[cd]/i, /^fe80/i, /^::ffff:(10|127|192\.168|169\.254)\./i];
const isPrivate = ip => PRIVATE.some(r => r.test(ip));

async function safeTarget(raw) {
  let u;
  try { u = new URL(raw); } catch { return null; }
  if (!/^https?:$/.test(u.protocol) || u.username || u.password) return null;
  if (u.port && !["80", "443", ""].includes(u.port)) return null;
  const h = u.hostname.toLowerCase();
  if (!h.includes(".") || h.endsWith(".local") || h.endsWith(".internal") || net.isIP(h)) return null;
  try {
    const addrs = await lookup(h, { all: true });
    if (!addrs.length || addrs.some(a => isPrivate(a.address))) return null;
  } catch { return null; }
  return u;
}

async function getPage(start) {
  let url = start, res;
  for (let i = 0; i < 5; i++) {
    const safe = await safeTarget(url.toString());
    if (!safe) throw new Error("blocked");
    res = await fetch(safe, { redirect: "manual", signal: AbortSignal.timeout(8000), headers: { "user-agent": "Mozilla/5.0 (compatible; NajdiKlientyBot/1.0)", "accept": "text/html" } });
    if (res.status >= 300 && res.status < 400 && res.headers.get("location")) { url = new URL(res.headers.get("location"), safe); continue; }
    break;
  }
  const reader = res.body.getReader(); let size = 0; const chunks = [];
  while (true) { const { done, value } = await reader.read(); if (done) break; size += value.length; chunks.push(value); if (size > 1_500_000) { reader.cancel(); break; } }
  const html = new TextDecoder("utf-8").decode(Buffer.concat(chunks.map(c => Buffer.from(c))));
  return { html, finalUrl: url.toString(), status: res.status };
}

export function analyze(html, finalUrl, ms) {
  const h = html.toLowerCase();
  const links = [...h.matchAll(/href\s*=\s*["']([^"']+)["']/g)].map(m => m[1]);
  const has = re => links.some(l => re.test(l));
  const fb = has(/facebook\.com\/(?!sharer|share|dialog|plugins|tr\b|login)/), ig = has(/instagram\.com\/(?!p\/|explore)/), tt = has(/tiktok\.com\/@/), yt = has(/youtube\.com\/(@|channel|c\/|user)/);
  const soc = fb || ig || tt || yt;
  const shop = /shoptet|upgates|woocommerce|eshop-rychle|fastcentrik|shopsys|prestashop|data-product-id|add[-_]to[-_]cart|do košíku|vložit do košíku|přidat do košíku/.test(h) || has(/\/(kosik|cart|eshop|e-shop|obchod)(\/|$|\?)/);
  const rez = /reservio|bookio|reservanto|noona|simplybook|calendly|previo|booking\.com|bookingengine|rezervační systém|online rezervac|rezervovat online|objednat se online|objednejte se online/.test(h);
  const sw = /klientsk[áé] zón|zákaznick[ýé] (portál|účet)|můj účet|objednávkov[ýé] systém|online objednávk|rozvoz|wolt\.com|foodora|damejidlo|login|přihlásit/.test(h);
  const https = finalUrl.startsWith("https://");
  const viewport = /<meta[^>]+name=["']viewport/.test(h);
  const desc = /<meta[^>]+name=["']description["'][^>]+content=["'][^"']{20,}/.test(h);
  const title = (html.match(/<title[^>]*>([^<]*)<\/title>/i) || [, ""])[1].trim();
  const builderM = h.match(/webnode|wix\.com|wixstatic|estranky|websnadno|mozello|webgarden|simplesite|webooker|jimdo|webflow|squarespace|unas\.cz/);
  const builder = builderM ? builderM[0].replace(/\.com|static/, "").replace("wix", "Wix").replace("webnode", "Webnode").replace("estranky", "eStránky").replace("websnadno", "WebSnadno") : null;
  const years = [...h.matchAll(/(?:©|&copy;|copyright)\s*(?:\d{4}\s*[-–]\s*)?(20\d\d)/g)].map(m => +m[1]);
  const year = years.length ? Math.max(...years) : null;
  const tel = has(/^tel:/), mail = has(/^mailto:/), form = /<form/.test(h);
  const issues = [], good = [];
  if (!https) issues.push("Web nemá zabezpečené připojení (HTTPS), prohlížeč ho označí jako nezabezpečený.");
  if (!viewport) issues.push("Web není přizpůsobený pro mobil, na telefonu se zobrazí zmenšeně.");
  if (builder) issues.push("Web běží na šablonovém systému " + builder + ", vypadá obecně a hůř se v něm hledá.");
  if (year && year < new Date().getFullYear() - 2) issues.push("Na webu je naposledy rok " + year + ", nejspíš ho nikdo neaktualizuje.");
  if (!desc) issues.push("Chybí popis stránky pro Google, ve výsledcích hledání vypadá hůř.");
  if (!title) issues.push("Stránka nemá název, v záložce prohlížeče a na Googlu je prázdná.");
  if (ms > 3500) issues.push("Web se načítal " + (ms / 1000).toFixed(1).replace(".", ",") + " s, lidé na mobilu často odejdou dřív.");
  if (!soc) issues.push("Na webu není odkaz na Facebook ani Instagram.");
  if (!tel && !mail && !form) issues.push("Na úvodní stránce chybí klikací telefon, e-mail i kontaktní formulář.");
  if (soc) good.push("Odkazuje na sociální sítě: " + [fb && "Facebook", ig && "Instagram", tt && "TikTok", yt && "YouTube"].filter(Boolean).join(", ") + ".");
  if (shop) good.push("Má e-shop nebo online objednávky zboží.");
  if (rez) good.push("Má online rezervace.");
  if (https && viewport && !builder) good.push("Web je zabezpečený a funguje na mobilu.");
  return { ok: true, soc, shop, rez, sw, https, mobile: viewport, builder, year, ms, issues, good, final: finalUrl };
}

export default async (req) => {
  const raw = new URL(req.url).searchParams.get("url") || "";
  const json = (o, st = 200) => new Response(JSON.stringify(o), { status: st, headers: { "content-type": "application/json; charset=utf-8", "cache-control": "public, max-age=86400" } });
  const start = await safeTarget(raw.startsWith("http") ? raw : "https://" + raw);
  if (!start) return json({ ok: false, error: "Neplatná adresa" }, 400);
  const t0 = Date.now();
  try {
    const { html, finalUrl, status } = await getPage(start);
    if (status >= 400) return json({ ok: false, error: "Web vrátil chybu " + status, issues: ["Web při otevření vrací chybu " + status + ", možná nefunguje."] });
    return json(analyze(html, finalUrl, Date.now() - t0));
  } catch (e) {
    return json({ ok: false, error: "Web se nepodařilo otevřít", issues: ["Web se nepodařilo otevřít do 8 sekund, možná nefunguje."] });
  }
};
