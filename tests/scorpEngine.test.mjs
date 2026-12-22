import test from "node:test";
import assert from "node:assert/strict";
import { calculateSCorpSavings } from "../src/lib/scorpEngine.mjs";

test("S-Corp saves thousands in SE/FICA tax at $120k profit / $60k salary", () => {
  const r = calculateSCorpSavings({ netProfit: 120000, reasonableSalary: 60000, stateTaxRate: 0.05, annualSCorpOverhead: 1800 });
  assert.ok(r.llcSeTax > 16000);
  assert.ok(Math.abs(r.scorpFicaTax - 60000 * 0.153) < 0.01);
  assert.ok(r.netAnnualSavings > 5000);
  assert.equal(r.worthElecting, true);
});

test("Low profit does not recommend S-Corp after overhead", () => {
  const r = calculateSCorpSavings({ netProfit: 45000, reasonableSalary: 35000, annualSCorpOverhead: 2000 });
  assert.equal(r.worthElecting, false);
});

test("Distributions cap cleanly at zero when salary exceeds profit", () => {
  const r = calculateSCorpSavings({ netProfit: 50000, reasonableSalary: 80000 });
  assert.equal(r.distributions, 0);
  assert.equal(r.salary, 50000);
});
