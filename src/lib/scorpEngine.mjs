/**
 * US LLC (Sole Prop / Schedule C) vs S-Corp (Form 1120-S) Tax Savings Engine
 * Models Self-Employment tax (15.3% on 92.35% net up to SS wage base + 2.9% Medicare + 0.9% Add'l Medicare)
 * vs S-Corp Reasonable W-2 Salary FICA + Pass-Through Distributions + compliance overhead + state fee.
 */

export const SS_WAGE_BASE = 184500;
export const SE_NET_FACTOR = 0.9235;
export const SS_RATE = 0.124;
export const MEDICARE_RATE = 0.029;
export const ADDITIONAL_MEDICARE_THRESHOLD = 200000;
export const ADDITIONAL_MEDICARE_RATE = 0.009;

export function calculateSCorpSavings({
  netProfit = 120000,
  reasonableSalary = 60000,
  stateTaxRate = 0.05,
  annualSCorpOverhead = 1800,
  stateAnnualFee = 0,
} = {}) {
  const profit = Math.max(0, Number(netProfit) || 0);
  const salary = Math.min(profit, Math.max(0, Number(reasonableSalary) || 0));
  const distributions = Math.max(0, profit - salary);

  // 1) LLC / Sole Prop Schedule C SE Tax
  const seTaxable = profit * SE_NET_FACTOR;
  const llcSsTax = Math.min(seTaxable, SS_WAGE_BASE) * SS_RATE;
  const llcMedicare = seTaxable * MEDICARE_RATE + Math.max(0, seTaxable - ADDITIONAL_MEDICARE_THRESHOLD) * ADDITIONAL_MEDICARE_RATE;
  const llcSeTax = llcSsTax + llcMedicare;

  // 2) S-Corp FICA (Employer + Employee combined on W-2 reasonable salary only)
  const scorpSsTax = Math.min(salary, SS_WAGE_BASE) * SS_RATE;
  const scorpMedicare = salary * MEDICARE_RATE + Math.max(0, salary - ADDITIONAL_MEDICARE_THRESHOLD) * ADDITIONAL_MEDICARE_RATE;
  const scorpFicaTax = scorpSsTax + scorpMedicare;

  const grossFicaSavings = Math.max(0, llcSeTax - scorpFicaTax);
  const totalOverhead = Math.max(0, Number(annualSCorpOverhead) || 0) + Math.max(0, Number(stateAnnualFee) || 0);
  const netAnnualSavings = grossFicaSavings - totalOverhead;

  // Indicative state income tax (same base profit approx) & QBI 20% on distributions
  const stateIncomeTaxEst = profit * Math.max(0, Number(stateTaxRate) || 0);
  const qbiDeductionEst = distributions * 0.2;

  return {
    profit,
    salary,
    distributions,
    llcSeTax,
    scorpFicaTax,
    grossFicaSavings,
    totalOverhead,
    netAnnualSavings,
    monthlySavings: netAnnualSavings / 12,
    stateIncomeTaxEst,
    qbiDeductionEst,
    quarterlyEstimatedReserve: (llcSeTax * 0.8 + stateIncomeTaxEst + profit * 0.22) / 4,
    worthElecting: netAnnualSavings > 2500,
    recommendedSalaryRatio: profit > 0 ? Math.round((salary / profit) * 100) : 0,
  };
}
