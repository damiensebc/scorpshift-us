import { calculateSCorpSavings } from "./scorpEngine.mjs";

const fmt = (n) => new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 }).format(Number(n) || 0);
const esc = (s) => String(s).replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");

function initCalc(root) {
  const f = (k) => root.querySelector(`[data-field="${k}"]`);
  const set = (k, v) => { const el = root.querySelector(`[data-out="${k}"]`); if (el) el.textContent = v; };
  const pEl = f("profit"), sEl = f("salary"), stEl = f("stateRate"), ovEl = f("overhead"), feeEl = f("stateFee");
  const render = () => {
    const r = calculateSCorpSavings({
      netProfit: Number(pEl?.value || 120000),
      reasonableSalary: Number(sEl?.value || 60000),
      stateTaxRate: Number(stEl?.value || 0.05),
      annualSCorpOverhead: Number(ovEl?.value || 1800),
      stateAnnualFee: Number(feeEl?.value || 0),
    });
    set("llcSe", fmt(r.llcSeTax));
    set("scorpFica", fmt(r.scorpFicaTax));
    set("grossSave", fmt(r.grossFicaSavings));
    set("netSave", fmt(r.netAnnualSavings));
    set("moSave", fmt(r.monthlySavings));
    set("dist", fmt(r.distributions));
    set("salRatio", `${r.recommendedSalaryRatio}%`);
    set("overheadTotal", fmt(r.totalOverhead));
    set("qReserve", fmt(r.quarterlyEstimatedReserve));
    const b = root.querySelector('[data-out="banner"]');
    if (b) {
      b.className = `mtd-banner tone-${r.worthElecting ? "safe" : "warning"}`;
      b.innerHTML = r.worthElecting
        ? `<div class="mtd-pill">S-Corp Election Recommended</div><p>Electing S-Corp (Form 2553) saves an estimated <strong>${fmt(r.netAnnualSavings)}/yr</strong> (<strong>${fmt(r.monthlySavings)}/mo</strong>) AFTER payroll &amp; state overhead.</p>`
        : `<div class="mtd-pill">Stay Single-Member LLC (For Now)</div><p>Estimated net S-Corp savings (${fmt(r.netAnnualSavings)}/yr) are under $2,500 after compliance costs. Re-evaluate once net profit passes ~$80k–$95k.</p>`;
    }
  };
  [pEl, sEl, stEl, ovEl, feeEl].forEach((el) => { if (el) { el.addEventListener("input", render); el.addEventListener("change", render); } });
  render();
}

function initFilter() {
  const input = document.querySelector("[data-dir-search]"), cards = document.querySelectorAll("[data-dir-card]"), count = document.querySelector("[data-dir-count]");
  if (!input || !cards.length) return;
  const run = () => { const q = input.value.trim().toLowerCase(); let n = 0; cards.forEach((c) => { const ok = !q || (c.dataset.search || "").toLowerCase().includes(q); c.classList.toggle("hidden", !ok); if (ok) n++; }); if (count) count.textContent = `Showing ${n} of ${cards.length} states`; };
  input.addEventListener("input", run); run();
}

function initCopy() {
  document.querySelectorAll("[data-copy-target]").forEach((btn) => { btn.addEventListener("click", async () => { const t = document.getElementById(btn.dataset.copyTarget); if (!t) return; try { await navigator.clipboard.writeText(t.textContent || ""); } catch {} const o = btn.textContent; btn.textContent = "Copied!"; setTimeout(() => { btn.textContent = o; }, 1400); }); });
}

function initLeadForms() {
  document.querySelectorAll("[data-lead-form]").forEach((form) => {
    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      const email = (form.querySelector('[name="email"]')?.value || "").trim();
      const segment = form.querySelector('[name="segment"]')?.value || "";
      const goal = form.querySelector('[name="goal"]')?.value || "Free Checklist";
      const out = form.querySelector("[data-lead-out]");
      const btn = form.querySelector('button[type="submit"]');
      if (!email || !email.includes("@")) {
        if (out) { out.style.display = "block"; out.innerHTML = `<span style="color:#fca5a5;">Please enter a valid email address.</span>`; }
        return;
      }
      const action = (form.dataset.action || "").trim();
      const payload = { email, segment, goal, source: window.location.href };
      if (btn) btn.disabled = true;
      try {
        if (action) {
          const resp = await fetch(action, {
            method: "POST",
            headers: { "Content-Type": "application/json", Accept: "application/json" },
            body: JSON.stringify(payload),
          });
          if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
        }
        if (out) {
          out.style.display = "block";
          out.innerHTML = `<span style="color:#86efac;"><strong>Thanks!</strong> We registered <strong>${esc(email)}</strong> for ${esc(goal)}.</span>`;
        }
        form.reset();
      } catch {
        if (out) { out.style.display = "block"; out.innerHTML = `<span style="color:#fca5a5;">Could not submit right now. Please try again shortly.</span>`; }
      } finally {
        if (btn) btn.disabled = false;
      }
    });
  });
}

document.querySelectorAll("[data-scorp-calc]").forEach(initCalc);
initFilter();
initCopy();
initLeadForms();
