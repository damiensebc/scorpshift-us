import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { calculateSCorpSavings } from "../src/lib/scorpEngine.mjs";
import {
  buildDatasetJsonLd,
  buildGeoFiles,
  isTrackedAffiliateUrl,
  partnerLinkAttrs,
  renderPartnerCaptureModal,
  sortAffiliatesTrackedFirst,
} from "./geoAffiliateHelper.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const DIST = path.join(ROOT, "dist");
const config = JSON.parse(fs.readFileSync(path.join(ROOT, "config", "site.config.json"), "utf8"));
const states = JSON.parse(fs.readFileSync(path.join(ROOT, "data", "us-states.json"), "utf8"));
const siteUrl = config.siteUrl.replace(/\/+$/, "");

const esc = (s) => String(s ?? "").replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");
const fmt = (n) => new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 }).format(Number(n) || 0);
const ensureDir = (d) => fs.mkdirSync(d, { recursive: true });
const writeOut = (rel, c) => { const f = path.join(DIST, rel); ensureDir(path.dirname(f)); fs.writeFileSync(f, c, "utf8"); };
const copyFile = (s, d) => { const f = path.join(DIST, d); ensureDir(path.dirname(f)); fs.copyFileSync(path.join(ROOT, s), f); };

if (fs.existsSync(DIST)) fs.rmSync(DIST, { recursive: true, force: true });
ensureDir(DIST);
copyFile("src/assets/styles.css", "assets/styles.css");
copyFile("src/assets/og-product.png", "assets/og-product.png");

const buildDigitalOffer = ({ name, price, url, sku, currency = "GBP", country = "US" }) => ({
  "@type": "Offer",
  name,
  sku,
  price: String(price),
  priceCurrency: currency,
  availability: "https://schema.org/InStock",
  url,
  shippingDetails: {
    "@type": "OfferShippingDetails",
    shippingRate: { "@type": "MonetaryAmount", value: "0", currency },
    shippingDestination: { "@type": "DefinedRegion", addressCountry: country },
    deliveryTime: {
      "@type": "ShippingDeliveryTime",
      handlingTime: { "@type": "QuantitativeValue", minValue: 0, maxValue: 0, unitCode: "DAY" },
      transitTime: { "@type": "QuantitativeValue", minValue: 0, maxValue: 0, unitCode: "DAY" },
    },
  },
  hasMerchantReturnPolicy: {
    "@type": "MerchantReturnPolicy",
    applicableCountry: country,
    returnPolicyCategory: "https://schema.org/MerchantReturnNotPermitted",
  },
});
copyFile("src/assets/app.js", "assets/app.js");
copyFile("src/lib/scorpEngine.mjs", "assets/scorpEngine.mjs");

writeOut("downloads/us-1099-estimated-tax-2027.ics", `BEGIN:VCALENDAR
VERSION:2.0
PRODID:-//SCorpShift US//IRS 1099 Deadlines//EN
CALSCALE:GREGORIAN
BEGIN:VEVENT
UID:q4-2026@scorpshift-us
DTSTAMP:20261222T000000Z
DTSTART;VALUE=DATE:20270115
SUMMARY:IRS Q4 2026 Estimated Tax Payment Due (Form 1040-ES)
END:VEVENT
BEGIN:VEVENT
UID:scorp-1120s@scorpshift-us
DTSTAMP:20261222T000000Z
DTSTART;VALUE=DATE:20270315
SUMMARY:S-Corp Tax Return (Form 1120-S) & Form 2553 Deadline
END:VEVENT
BEGIN:VEVENT
UID:q1-2027@scorpshift-us
DTSTAMP:20261222T000000Z
DTSTART;VALUE=DATE:20270415
SUMMARY:IRS Q1 2027 Estimated Tax Due
END:VEVENT
BEGIN:VEVENT
UID:q2-2027@scorpshift-us
DTSTAMP:20261222T000000Z
DTSTART;VALUE=DATE:20270615
SUMMARY:IRS Q2 2027 Estimated Tax Due
END:VEVENT
BEGIN:VEVENT
UID:q3-2027@scorpshift-us
DTSTAMP:20261222T000000Z
DTSTART;VALUE=DATE:20270915
SUMMARY:IRS Q3 2027 Estimated Tax Due
END:VEVENT
END:VCALENDAR
`);

const sitemap = [];
const reg = (route, html, { priority = "0.75", changefreq = "monthly" } = {}) => {
  const norm = route === "/" ? "/" : `/${route.replace(/^\/+|\/+$/g, "")}/`;
  writeOut(norm === "/" ? "index.html" : `${norm.slice(1)}index.html`, html);
  sitemap.push({ loc: `${siteUrl}${norm}`, lastmod: config.lastUpdated, changefreq, priority });
};
const ld = (o) => `<script type="application/ld+json">${JSON.stringify(o)}</script>`;
const affGrid = () => `<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(260px,1fr));gap:16px;">${sortAffiliatesTrackedFirst(config.affiliates).map((a) => `<div class="card" style="display:flex;flex-direction:column;"><div class="mtd-pill" style="align-self:flex-start;margin-bottom:8px;">${esc(a.badge)}</div><h3 style="margin:0 0 6px;">${esc(a.name)}</h3><p style="font-size:0.84rem;color:var(--ink-soft);margin:0 0 8px;">${esc(a.priceNote)}</p><p style="font-size:0.9rem;">${esc(a.bestFor)}</p><ul style="font-size:0.86rem;padding-left:18px;">${a.highlights.map((h) => `<li>${esc(h)}</li>`).join("")}</ul><a class="btn btn-secondary btn-sm" style="margin-top:auto;" href="${esc(a.url)}" target="_blank" rel="noopener sponsored"${partnerLinkAttrs(a)}>Check ${esc(a.name)} &rarr;</a></div>`).join("")}</div>`;

const cfAnalytics = config.cloudflareAnalyticsToken ? `\n<script defer src="https://static.cloudflareinsights.com/beacon.min.js" data-cf-beacon='{"token":"${esc(config.cloudflareAnalyticsToken)}"}'></script>` : "";
const skimlinksScript = config.skimlinksPublisherId ? `\n<script defer src="https://s.skimresources.com/js/${esc(config.skimlinksPublisherId)}.skimlinks.js"></script>` : "";
const layout = ({ title, description, canonicalPath, ldBlocks = [], body, isHome = false }) => `<!DOCTYPE html>
<html lang="en-US"><head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(title)}</title><meta name="description" content="${esc(description)}">
<link rel="canonical" href="${esc(siteUrl + canonicalPath)}">
<meta property="og:type" content="${isHome ? "website" : "article"}"><meta property="og:title" content="${esc(title)}"><meta property="og:description" content="${esc(description)}">
<meta name="google-site-verification" content="${esc(config.gscVerification)}">
<link rel="stylesheet" href="/assets/styles.css">${ldBlocks.map(ld).join("\n")}${cfAnalytics}
</head><body>
<header class="site-header"><div class="container nav-inner">
  <a class="brand" href="/"><span class="brand-mark" style="border-bottom-color:#0284c7;">SC</span><span>${esc(config.brand)}</span></a>
  <nav class="nav-links"><a href="/#states">All 50 States</a><a href="/reasonable-salary/">Reasonable Salary</a><a href="/1099-quarterly-taxes/">1099 Deadlines</a><a href="/cpa-partners/">CPAs</a><a class="btn btn-primary btn-sm" href="/toolkit/">S-Corp Kit (£${config.tier1LaunchPriceGbp})</a></nav>
</div></header>
<main>${body}</main>
<footer class="site-footer"><div class="container"><div class="footer-grid">
  <div><h4>${esc(config.brand)}</h4><p style="color:#94a3b8;margin:0 0 10px;">Free US LLC vs S-Corp tax savings calculator covering all 50 states + DC. 100% browser-side, zero cookies.</p><a href="/downloads/us-1099-estimated-tax-2027.ics" download>Download IRS 2027 Deadlines .ics</a></div>
  <div><h4>US Tax Guides</h4><ul><li><a href="/">LLC vs S-Corp Calculator</a></li><li><a href="/reasonable-salary/">IRS Reasonable Salary Guide</a></li><li><a href="/1099-quarterly-taxes/">1099 Quarterly Estimated Tax</a></li><li><a href="/cpa-partners/">CPA White-Label Pack (£${config.tier2LaunchPriceGbp})</a></li><li><a href="/partners/">Partners &amp; Sponsorships</a></li><li><a href="/embed/">Free Embeddable Widget</a></li></ul></div>
  <div><h4>Top States</h4><ul>${["california", "texas", "florida", "new-york", "wyoming", "washington"].map((s) => { const st = states.find((x) => x.slug === s); return `<li><a href="/states/${st.slug}/">${esc(st.name)}</a></li>`; }).join("")}</ul></div>
</div><div style="border-top:1px solid rgba(255,255,255,0.12);margin-top:20px;padding-top:14px;font-size:0.84rem;display:flex;flex-wrap:wrap;gap:10px 16px;align-items:center;"><strong style="color:#e2e8f0;">Related free tools:</strong><a href="https://invoicemint-90u.pages.dev/" target="_blank" rel="noopener">InvoiceMint</a><a href="https://damiensebc.github.io/stackaudit-hq/" target="_blank" rel="noopener">StackAudit HQ</a><a href="https://airegready.pages.dev/" target="_blank" rel="noopener">AIRegReady</a><a href="https://quarterkituk.co.uk/" target="_blank" rel="noopener">QuarterKit UK</a></div><div class="footer-legal"><p style="margin:0;">Informational estimates only — consult a licensed US CPA before filing Form 2553. Some links may be affiliate links. &copy; ${new Date().getFullYear()} ${esc(config.brand)}.</p></div></div></footer>
${renderPartnerCaptureModal({
  brand: config.brand,
  leadFormAction: config.leadFormAction || "",
  toolkitUrl: "/toolkit/",
  toolkitLabel: `S-Corp Election & Tax Kit (£${config.tier1LaunchPriceGbp})`,
  livePartner: config.affiliates.find((a) => isTrackedAffiliateUrl(a.url)) || null,
})}
<script type="module" src="/assets/app.js"></script>${skimlinksScript}</body></html>`;

const calcWidget = ({ profit = 120000, salary = 60000, stateRate = 0.05, stateFee = 0, heading = "LLC vs S-Corp Net Tax Savings Calculator" } = {}) => `<div class="card" data-scorp-calc id="calculator">
  <h2 style="margin-top:0;">${esc(heading)}</h2>
  <div class="two-col" style="margin-bottom:14px;">
    <div>
      <div class="field"><label for="scProfit">Annual Net Business Profit ($)</label><input id="scProfit" type="number" step="5000" data-field="profit" value="${profit}" style="width:100%;padding:10px;border:1px solid var(--border-strong);border-radius:var(--radius-sm);"></div>
      <div class="field"><label for="scSal">S-Corp Reasonable W-2 Salary ($)</label><input id="scSal" type="number" step="2500" data-field="salary" value="${salary}" style="width:100%;padding:10px;border:1px solid var(--border-strong);border-radius:var(--radius-sm);"></div>
    </div>
    <div>
      <div class="field"><label for="scRate">State Income Tax Rate (decimal, e.g. 0.05 = 5%)</label><input id="scRate" type="number" step="0.005" data-field="stateRate" value="${stateRate}" style="width:100%;padding:10px;border:1px solid var(--border-strong);border-radius:var(--radius-sm);"></div>
      <div class="field"><label for="scOv">Annual Payroll + Form 1120-S Overhead ($)</label><input id="scOv" type="number" step="200" data-field="overhead" value="1800" style="width:100%;padding:10px;border:1px solid var(--border-strong);border-radius:var(--radius-sm);"></div>
      <input type="hidden" data-field="stateFee" value="${stateFee}">
    </div>
  </div>
  <div data-out="banner" class="mtd-banner tone-safe" style="margin-bottom:14px;"></div>
  <div class="kpi-grid" style="grid-template-columns:repeat(auto-fit,minmax(160px,1fr));margin-bottom:0;">
    <div class="kpi-box"><div class="kpi-label">LLC SE Tax (15.3%)</div><div class="kpi-value" data-out="llcSe">$0</div></div>
    <div class="kpi-box"><div class="kpi-label">S-Corp FICA (W-2)</div><div class="kpi-value" data-out="scorpFica">$0</div><div style="font-size:0.78rem;color:var(--ink-soft);">Salary ratio: <span data-out="salRatio">50%</span></div></div>
    <div class="kpi-box highlight"><div class="kpi-label">Net Annual Savings</div><div class="kpi-value" data-out="netSave">$0</div><div style="font-size:0.78rem;color:var(--ink-soft);"><span data-out="moSave">$0</span>/mo after overhead</div></div>
    <div class="kpi-box"><div class="kpi-label">Quarterly Tax Reserve</div><div class="kpi-value" data-out="qReserve">$0</div><div style="font-size:0.78rem;color:var(--ink-soft);">Distributions: <span data-out="dist">$0</span></div></div>
  </div>
</div>`;

reg("/", layout({
  isHome: true,
  title: "Free 2026/27 LLC vs S-Corp Tax Savings Calculator (50 States)",
  description: "Free 2026/27 US LLC vs S-Corp calculator for freelancers & creators. Compare 15.3% SE tax vs reasonable salary, state fees & Form 2553 savings.",
  canonicalPath: "/",
  ldBlocks: [
    buildDatasetJsonLd({
      config,
      siteUrl,
      name: "US 50-State + DC LLC vs S-Corp Tax Savings & Form 2553 Dataset",
      description: "State franchise tax friction, SE tax vs W-2 FICA comparisons, and break-even estimates for US freelancers and 1099 contractors.",
      keywords: ["LLC vs S-Corp", "Form 2553", "Reasonable Salary", "15.3% SE Tax", "50 States"],
    }),
    { "@context": "https://schema.org", "@type": "WebApplication", name: "SCorpShift US LLC vs S-Corp Calculator", url: `${siteUrl}/`, applicationCategory: "FinanceApplication", offers: { "@type": "Offer", price: "0", priceCurrency: "USD" } },
  ],
  body: `<section class="hero"><div class="container">
    <div class="eyebrow">US Freelancers, Creators &amp; Agencies &bull; 50 States + DC</div>
    <h1>How Much Can an S-Corp Save You vs a Single-Member LLC?</h1>
    <p class="lead">Model 15.3% self-employment tax vs reasonable W-2 salary, state minimum franchise fees, and payroll overhead — instantly, free, and 100% private.</p>
    <div class="btn-row"><a class="btn btn-primary" href="#calculator">Run S-Corp Savings Check</a><a class="btn btn-secondary" href="/toolkit/">Get S-Corp &amp; 1099 Kit (£${config.tier1LaunchPriceGbp})</a><a class="btn btn-secondary" href="/downloads/us-1099-estimated-tax-2027.ics" download>Free IRS .ics Deadlines</a></div>
  </div></section>
  <section class="section"><div class="container">${calcWidget()}</div></section>
  <section class="section" id="states" style="padding-top:0;"><div class="container">
    <h2>Browse All ${states.length} US State S-Corp Calculators</h2>
    <input type="search" data-dir-search placeholder="Search state (e.g. California, Texas, Florida, New York)..." style="width:100%;max-width:480px;padding:11px 14px;border:1px solid var(--border-strong);border-radius:var(--radius-sm);margin-bottom:8px;">
    <p data-dir-count style="font-size:0.84rem;color:var(--ink-soft);margin:0 0 16px;"></p>
    <div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(220px,1fr));gap:12px;">
      ${states.map((st) => `<a class="card" data-dir-card data-search="${esc(st.name)}" href="/states/${st.slug}/" style="padding:14px;display:block;"><div style="font-weight:700;color:var(--navy);">${esc(st.name)}</div><div style="font-size:0.8rem;color:var(--ink-soft);">Tax: ${(st.rate * 100).toFixed(2)}% &bull; Fee: ${fmt(st.fee)}/yr</div></a>`).join("\n      ")}
    </div>
  </div></section>
  <section class="section" style="padding-top:0;"><div class="container"><div class="card" style="background:linear-gradient(135deg,#0f172a,#1e293b);color:#fff;">
    <h2 style="color:#fff;margin-top:0;">Free 2027 IRS S-Corp Form 2553 &amp; Reasonable Salary Checklist</h2>
    <p style="color:#cbd5e1;margin:0 0 14px;">Get key Form 2553, 1040-ES quarterly dates &amp; reasonable-salary documentation tips free — zero spam.</p>
    <form data-lead-form data-action="${esc(config.leadFormAction || "")}" style="display:flex;flex-wrap:wrap;gap:10px;align-items:center;">
      <input type="email" name="email" required placeholder="you@studio.com" aria-label="Email address" style="flex:1;min-width:220px;padding:10px 12px;border-radius:var(--radius-sm);border:1px solid #475569;">
      <input type="hidden" name="segment" value="US LLC / S-Corp Owner">
      <input type="hidden" name="goal" value="Free 2027 IRS S-Corp Form 2553 & Reasonable Salary Checklist">
      <button type="submit" class="btn btn-primary">Send Free Checklist</button>
    </form>
    <div data-lead-out aria-live="polite" style="display:none;margin-top:10px;font-size:0.9rem;"></div>
  </div></div></section>
  <section class="section" style="background:var(--surface-alt);"><div class="container"><h2>Top US S-Corp Formation, Payroll &amp; Banking Tools</h2>${affGrid()}</div></section>`,
}), { priority: "1.0", changefreq: "weekly" });

for (const st of states) {
  const sample = calculateSCorpSavings({ netProfit: 120000, reasonableSalary: 60000, stateTaxRate: st.rate, stateAnnualFee: st.fee });
  reg(`/states/${st.slug}/`, layout({
    title: `${st.name} LLC vs S-Corp Tax Savings Calculator | ${config.brand}`,
    description: `${st.name} S-Corp tax calculator: est. state rate ${(st.rate * 100).toFixed(2)}%, annual fee ${fmt(st.fee)}. At $120k profit, net S-Corp savings ≈ ${fmt(sample.netAnnualSavings)}/yr.`,
    canonicalPath: `/states/${st.slug}/`,
    ldBlocks: [{ "@context": "https://schema.org", "@type": "FAQPage", mainEntity: [{ "@type": "Question", name: `Is an S-Corp worth it in ${st.name} at $120,000 net profit?`, acceptedAnswer: { "@type": "Answer", text: `With a $60k reasonable salary, ${st.name} LLC vs S-Corp net savings are estimated at ${fmt(sample.netAnnualSavings)}/year after payroll overhead and the ${fmt(st.fee)} state annual fee. ${st.note}` } }] }],
    body: `<section class="hero hero-compact"><div class="container"><div class="eyebrow">State Tax: ${(st.rate * 100).toFixed(2)}% &bull; Annual Fee: ${fmt(st.fee)}</div><h1>${esc(st.name)} LLC vs S-Corp Calculator</h1><p class="lead">${esc(st.note)}</p></div></section>
    <section class="section"><div class="container">${calcWidget({ stateRate: st.rate, stateFee: st.fee, heading: `${st.name} Custom S-Corp Savings Model` })}<div style="margin-top:24px;"><h2>Set Up Your ${esc(st.name)} S-Corp</h2>${affGrid()}</div></div></section>`,
  }), { priority: "0.8" });
}

reg("/reasonable-salary/", layout({
  title: `IRS S-Corp Reasonable Salary Guide (Avoid Audit Flags) | ${config.brand}`,
  description: "How US solo S-Corp owners document defensible W-2 reasonable compensation using market comps, duties & time logs.",
  canonicalPath: "/reasonable-salary/",
  ldBlocks: [{ "@context": "https://schema.org", "@type": "Article", headline: "IRS S-Corp Reasonable Salary Guide" }],
  body: `<section class="hero hero-compact"><div class="container"><h1>IRS Reasonable Compensation Guide</h1><p class="lead">Paying $0 salary triggers audits; overpaying wipes out S-Corp savings. Document industry wage benchmarks annually before running payroll.</p></div></section><section class="section"><div class="container">${affGrid()}</div></section>`,
}), { priority: "0.9" });

reg("/1099-quarterly-taxes/", layout({
  title: `2027 US 1099 Quarterly Estimated Tax Deadlines (Form 1040-ES) | ${config.brand}`,
  description: "Every IRS quarterly estimated tax due date in 2027 (Jan 15, Apr 15, Jun 15, Sep 15) plus Form 1120-S March 15 deadline.",
  canonicalPath: "/1099-quarterly-taxes/",
  ldBlocks: [{ "@context": "https://schema.org", "@type": "Article", headline: "2027 US 1099 Estimated Tax Deadlines" }],
  body: `<section class="hero hero-compact"><div class="container"><h1>2027 IRS 1099 &amp; S-Corp Deadlines</h1><a class="btn btn-primary" href="/downloads/us-1099-estimated-tax-2027.ics" download>Download Free .ics Calendar</a></div></section>`,
}), { priority: "0.9" });

reg("/cpa-partners/", layout({
  title: `White-Label LLC vs S-Corp Suite for US CPAs & Bookkeepers | ${config.brand}`,
  description: "Unlimited-client white-label S-Corp comparison workbook, reasonable salary log & 5 client advisory emails.",
  canonicalPath: "/cpa-partners/",
  ldBlocks: [{
    "@context": "https://schema.org",
    "@type": "Product",
    name: config.tier2Name,
    description: "Unlimited-client white-label LLC vs S-Corp comparison workbook, reasonable salary log & 5 client advisory emails for US CPAs and bookkeepers.",
    image: [`${siteUrl}/assets/og-product.png`],
    sku: "SCORPSHIFT-CPA-SUITE",
    brand: { "@type": "Brand", name: config.brand },
    offers: buildDigitalOffer({
      name: config.tier2Name,
      price: config.tier2LaunchPriceGbp,
      url: config.tier2CheckoutUrl || config.payhipStoreUrl,
      sku: "SCORPSHIFT-CPA-SUITE",
      country: "US",
    }),
  }],
  body: `<section class="hero hero-compact"><div class="container"><div class="eyebrow">B2B Unlimited-Client Licence</div><h1>White-Label S-Corp Suite for CPAs &amp; Bookkeepers</h1><a class="btn btn-primary" href="${esc(config.tier2CheckoutUrl)}" target="_blank" rel="noopener">Get CPA Licence — £${config.tier2LaunchPriceGbp}</a></div></section>`,
}), { priority: "0.9" });

reg("/toolkit/", layout({
  title: `SCorpShift US LLC, S-Corp & 1099 Tax Kit | ${config.brand}`,
  description: "Excel LLC vs S-Corp modeller, Reasonable Salary audit log, 1099 expense tracker & IRS deadlines calendar.",
  canonicalPath: "/toolkit/",
  ldBlocks: [{ "@context": "https://schema.org", "@type": "OfferCatalog", name: "SCorpShift US Digital Products" }],
  body: `<section class="hero hero-compact"><div class="container"><h1>SCorpShift US Tax &amp; S-Corp Toolkits</h1></div></section><section class="section"><div class="container"><div class="two-col">
    <div class="card"><div class="mtd-pill">Tier 1 &bull; Solopreneurs &amp; Creators</div><h2>£${config.tier1LaunchPriceGbp} <span style="font-size:0.9rem;color:var(--ink-soft);text-decoration:line-through;">£${config.tier1PriceGbp}</span></h2><h3>${esc(config.tier1Name)}</h3><ul><li>LLC vs S-Corp 3-Year Modeller (.xlsx)</li><li>1099 Deduction &amp; Quarterly Reserve Log (.xlsx)</li><li>Reasonable Salary Audit Worksheet</li><li>IRS 2027 Deadlines (.ics)</li></ul><a class="btn btn-primary" href="${esc(config.tier1CheckoutUrl)}" target="_blank" rel="noopener">Get Kit &rarr;</a></div>
    <div class="card" style="border:2px solid var(--emerald);"><div class="mtd-pill">Tier 2 &bull; CPAs &amp; Bookkeepers</div><h2>£${config.tier2LaunchPriceGbp} <span style="font-size:0.9rem;color:var(--ink-soft);text-decoration:line-through;">£${config.tier2PriceGbp}</span></h2><h3>${esc(config.tier2Name)}</h3><ul><li>Unlimited-client white-label licence</li><li>All unbranded Excel models</li><li>5 client S-Corp advisory emails</li></ul><a class="btn btn-primary" href="${esc(config.tier2CheckoutUrl)}" target="_blank" rel="noopener">Get CPA Suite &rarr;</a></div>
  </div></div></section>`,
}), { priority: "0.95", changefreq: "weekly" });

reg("/embed/", layout({
  title: `Free Embeddable LLC vs S-Corp Widget | ${config.brand}`,
  description: "Embed our zero-cookie US S-Corp tax savings calculator on your CPA, bookkeeping, or creator newsletter site.",
  canonicalPath: "/embed/",
  ldBlocks: [{ "@context": "https://schema.org", "@type": "WebPage", name: "Free S-Corp Widget" }],
  body: `<section class="hero hero-compact"><div class="container"><h1>Embed the S-Corp Savings Widget</h1></div></section><section class="section"><div class="container"><div class="card"><button type="button" class="btn btn-primary btn-sm" data-copy-target="ec" style="margin-bottom:10px;">Copy Snippet</button><pre class="code-box" id="ec">&lt;iframe src="${esc(siteUrl)}/embed/widget/" width="100%" height="340" style="border:1px solid #cbd5e1;border-radius:12px;" title="LLC vs S-Corp Calculator" loading="lazy"&gt;&lt;/iframe&gt;&lt;p style="font-size:12px;color:#64748b;"&gt;Powered by &lt;a href="${esc(siteUrl)}/" target="_blank" rel="noopener"&gt;SCorpShift US&lt;/a&gt;&lt;/p&gt;</pre></div></div></section>`,
}));

writeOut("embed/widget/index.html", `<!DOCTYPE html><html lang="en-US"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>S-Corp Mini Calculator</title><meta name="description" content="Embeddable LLC vs S-Corp tax widget."><link rel="stylesheet" href="/assets/styles.css"><script type="application/ld+json">${JSON.stringify({ "@context": "https://schema.org", "@type": "WebApplication", name: "S-Corp Mini Widget" })}</script></head><body style="background:#fff;padding:12px;"><div class="card" data-scorp-calc style="box-shadow:none;padding:14px;"><h2 style="margin:0 0 8px;font-size:1rem;">Quick S-Corp Tax Savings</h2><div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;"><div class="field" style="margin:0;"><label for="wP">Profit ($)</label><input id="wP" type="number" data-field="profit" value="120000" style="width:100%;padding:6px;border:1px solid var(--border-strong);border-radius:6px;"></div><div class="field" style="margin:0;"><label for="wS">Salary ($)</label><input id="wS" type="number" data-field="salary" value="60000" style="width:100%;padding:6px;border:1px solid var(--border-strong);border-radius:6px;"></div></div><div data-out="banner" class="mtd-banner tone-safe" style="margin:8px 0;"></div><div style="text-align:right;font-size:0.8rem;"><a href="${esc(siteUrl)}/" target="_blank" rel="noopener">All 50 States &rarr;</a></div></div><script type="module" src="/assets/app.js"></script></body></html>`);
sitemap.push({ loc: `${siteUrl}/embed/widget/`, lastmod: config.lastUpdated, changefreq: "monthly", priority: "0.4" });

reg("/partners/", layout({
  title: `Partners, Direct Sponsorships & 40% Affiliates | ${config.brand}`,
  description: "Partner with SCorpShift US: sponsor 50-state LLC vs S-Corp calculator pages, license our CPA white-label suite, or earn 40% Payhip affiliate commissions.",
  canonicalPath: "/partners/",
  ldBlocks: [{ "@context": "https://schema.org", "@type": "WebPage", name: "SCorpShift US Partners & Sponsorships", url: `${siteUrl}/partners/` }],
  body: `<section class="hero hero-compact"><div class="container"><div class="eyebrow">Direct B2B Sponsorships &bull; White-Label &bull; 40% Affiliate</div><h1>Partner With ${esc(config.brand)}</h1><p class="lead">Reach US freelancers, creators, agencies &amp; CPAs comparing LLC vs S-Corp elections across all 50 states + DC.</p></div></section>
  <section class="section"><div class="container"><div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(260px,1fr));gap:18px;">
    <div class="card"><h3>Direct B2B Sponsorships</h3><p>Place your payroll, S-Corp formation, or US business banking brand across all ${states.length} state calculator pages.</p><p style="font-weight:700;color:var(--navy);">From £599/mo &bull; Direct invoice</p>${config.contactEmail ? `<a class="btn btn-primary btn-sm" href="mailto:${esc(config.contactEmail)}?subject=SCorpShift%20US%20Sponsorship">Enquire Now &rarr;</a>` : `<a class="btn btn-secondary btn-sm" href="/toolkit/">View Live Packs &rarr;</a>`}</div>
    <div class="card"><h3>CPA White-Label Suite</h3><p>Deliver unbranded S-Corp Excel calculators and advisory emails to unlimited US business clients.</p><p style="font-weight:700;color:var(--navy);">£${config.tier2LaunchPriceGbp} one-off &bull; Unlimited clients</p><a class="btn btn-secondary btn-sm" href="/cpa-partners/">View CPA Suite &rarr;</a></div>
    <div class="card"><h3>40% Payhip Affiliate Program</h3><p>Share SCorpShift US tax kits (£${config.tier1LaunchPriceGbp}–£${config.tier2LaunchPriceGbp}) with US creator/freelance audiences and earn 40% per sale.</p><p style="font-weight:700;color:var(--navy);">£0 to join &bull; Monthly payouts</p><a class="btn btn-primary btn-sm" href="${esc(config.payhipAffiliateUrl || config.payhipStoreUrl)}" target="_blank" rel="noopener">Open Payhip Store &rarr;</a></div>
  </div></div></section>`,
}), { priority: "0.6" });

writeOut("sitemap.xml", `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${sitemap.map((e) => `  <url><loc>${esc(e.loc)}</loc><lastmod>${e.lastmod}</lastmod><changefreq>${e.changefreq}</changefreq><priority>${e.priority}</priority></url>`).join("\n")}\n</urlset>\n`);
const { llmsTxt, llmsFullTxt } = buildGeoFiles({
  config,
  siteUrl,
  summary: "Free 2026/27 US LLC vs S-Corp tax savings calculator covering all 50 states + DC, 15.3% self-employment tax vs reasonable W-2 salary, state minimum fees, and IRS Form 2553 deadlines.",
  facts: [
    "Single-member LLC pays 15.3% self-employment tax on net profit; S-Corp pays FICA payroll tax only on reasonable W-2 salary.",
    "IRS Form 2553 deadline for current-year S-Corp election is generally March 15.",
    "California imposes an $800 minimum franchise tax plus 1.5% S-Corp net income tax.",
  ],
  tablesMd: [
    "## Key State S-Corp Savings Benchmark ($120k Profit, $60k Salary, $1,800 Overhead)",
    "| State | State Fee | Net Annual Savings |",
    "| :--- | :--- | :--- |",
    ...["texas", "florida", "california", "new-york", "wyoming", "washington"].map((slug) => {
      const st = states.find((x) => x.slug === slug);
      if (!st) return "";
      const c = calculateSCorpSavings({ netProfit: 120000, reasonableSalary: 60000, stateTaxRate: st.rate || 0, stateAnnualFee: st.fee || 0, annualSCorpOverhead: 1800 });
      return `| ${st.name} | ${fmt(st.fee || 0)} | ${fmt(c.netAnnualSavings)} |`;
    }).filter(Boolean),
  ].join("\n"),
  sections: [
    {
      heading: "Core Guides",
      items: [
        { label: "50-State LLC vs S-Corp Calculator", url: `${siteUrl}/`, desc: "Compare net savings after state fees and payroll overhead." },
        { label: "IRS Reasonable Salary Guide", url: `${siteUrl}/reasonable-salary/`, desc: "Safe-harbor considerations for S-Corp owner-employees." },
        { label: "1099 Quarterly Estimated Taxes", url: `${siteUrl}/1099-quarterly-taxes/`, desc: "2027 IRS due dates and .ics calendar." },
      ],
    },
  ],
});
writeOut("llms.txt", llmsTxt);
writeOut("llms-full.txt", llmsFullTxt);
writeOut("robots.txt", `User-agent: *\nAllow: /\nAllow: /llms.txt\nAllow: /llms-full.txt\n\nSitemap: ${siteUrl}/sitemap.xml\n`);
writeOut("_headers", `/*\n  X-Frame-Options: DENY\n  X-Content-Type-Options: nosniff\n  Referrer-Policy: strict-origin-when-cross-origin\n\n/assets/*\n  Cache-Control: public, max-age=604800\n\n/embed/widget/*\n  ! X-Frame-Options\n  Content-Security-Policy: frame-ancestors *\n`);
writeOut(`${config.indexNowKey}.txt`, `${config.indexNowKey}\n`);
console.log(`Built ${sitemap.length} pages into dist/.`);
