import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const CATALOG = JSON.parse(
  readFileSync(join(__dirname, "..", "data", "fsm-tco-catalog.json"), "utf8")
);

export const DEFAULT_AVG_TICKET_BY_TRADE = {
  hvac: 950,
  plumbing: 680,
  electrical: 720,
  roofing: 4500,
  "lawn-care": 140,
  "pest-control": 195,
  cleaning: 210,
  handyman: 320,
  "garage-door": 560,
  "pool-service": 185,
};

export const DEFAULT_TEAM_INPUT = {
  trade: "hvac",
  fieldTechs: 3,
  officeStaff: 2,
  monthlyJobs: 140,
  billingCycle: "annual",
  monthlyCardVolumeUsd: 36000,
  cardPresentSharePct: 60,
  monthlyAchVolumeUsd: 9000,
  avgAchInvoiceUsd: 900,
  instantPayoutSharePct: 0,
  surchargePassThroughPct: 0,
  requireQuickBooks: "qbo",
  requireTwoWaySms: false,
  requireVehicleGpsHw: false,
  requireVoipCallTracking: false,
  requireAiReceptionist: false,
  requireMarketingSuite: false,
  androidTechCount: 2,
  includeIosHardwareReplacement: false,
  horizonYears: 1,
};

export const IOS_HARDWARE_UNIT_COST_USD = 499;

export const FSM_INPUT_LIMITS = {
  fieldTechs: { min: 1, max: 50 },
  officeStaff: { min: 0, max: 15 },
  monthlyJobs: { min: 10, max: 3000 },
  monthlyCardVolumeUsd: { min: 0, max: 500000 },
  monthlyAchVolumeUsd: { min: 0, max: 250000 },
  avgAchInvoiceUsd: { min: 50, max: 50000 },
};

export function getCatalog() {
  return CATALOG;
}

export function roundUsd(value) {
  if (!Number.isFinite(value)) return 0;
  return Math.round(value);
}

export function formatUsd(value) {
  const safe = Number.isFinite(value) ? value : 0;
  return `$${roundUsd(safe).toLocaleString("en-US")}`;
}

export function formatPct(rateDecimal, digits = 2) {
  const safe = Number.isFinite(rateDecimal) ? rateDecimal : 0;
  return `${(safe * 100).toFixed(digits)}%`;
}

function clamp(val, min, max) {
  if (!Number.isFinite(val)) return min;
  return Math.min(max, Math.max(min, val));
}

export function sanitizeTeamInput(raw = {}) {
  const merged = { ...DEFAULT_TEAM_INPUT, ...raw };
  const trade = Object.prototype.hasOwnProperty.call(
    DEFAULT_AVG_TICKET_BY_TRADE,
    String(merged.trade || "").toLowerCase()
  )
    ? String(merged.trade).toLowerCase()
    : "hvac";
  const techs = Math.round(
    clamp(Number(merged.fieldTechs), FSM_INPUT_LIMITS.fieldTechs.min, FSM_INPUT_LIMITS.fieldTechs.max)
  );
  const qbo = ["none", "qbo", "qbd"].includes(String(merged.requireQuickBooks))
    ? String(merged.requireQuickBooks)
    : "qbo";
  return {
    trade,
    fieldTechs: techs,
    officeStaff: Math.round(
      clamp(Number(merged.officeStaff), FSM_INPUT_LIMITS.officeStaff.min, FSM_INPUT_LIMITS.officeStaff.max)
    ),
    monthlyJobs: Math.round(
      clamp(Number(merged.monthlyJobs), FSM_INPUT_LIMITS.monthlyJobs.min, FSM_INPUT_LIMITS.monthlyJobs.max)
    ),
    billingCycle: merged.billingCycle === "monthly" ? "monthly" : "annual",
    monthlyCardVolumeUsd: Math.round(
      clamp(
        Number(merged.monthlyCardVolumeUsd),
        FSM_INPUT_LIMITS.monthlyCardVolumeUsd.min,
        FSM_INPUT_LIMITS.monthlyCardVolumeUsd.max
      )
    ),
    cardPresentSharePct: Math.round(clamp(Number(merged.cardPresentSharePct), 0, 100)),
    monthlyAchVolumeUsd: Math.round(
      clamp(
        Number(merged.monthlyAchVolumeUsd),
        FSM_INPUT_LIMITS.monthlyAchVolumeUsd.min,
        FSM_INPUT_LIMITS.monthlyAchVolumeUsd.max
      )
    ),
    avgAchInvoiceUsd: Math.round(
      clamp(
        Number(merged.avgAchInvoiceUsd),
        FSM_INPUT_LIMITS.avgAchInvoiceUsd.min,
        FSM_INPUT_LIMITS.avgAchInvoiceUsd.max
      )
    ),
    instantPayoutSharePct: Math.round(clamp(Number(merged.instantPayoutSharePct), 0, 100)),
    surchargePassThroughPct: Math.round(clamp(Number(merged.surchargePassThroughPct), 0, 100)),
    requireQuickBooks: qbo,
    requireTwoWaySms: Boolean(merged.requireTwoWaySms),
    requireVehicleGpsHw: Boolean(merged.requireVehicleGpsHw),
    requireVoipCallTracking: Boolean(merged.requireVoipCallTracking),
    requireAiReceptionist: Boolean(merged.requireAiReceptionist),
    requireMarketingSuite: Boolean(merged.requireMarketingSuite),
    androidTechCount: Math.round(clamp(Number(merged.androidTechCount), 0, techs)),
    includeIosHardwareReplacement: Boolean(merged.includeIosHardwareReplacement),
    horizonYears: Number(merged.horizonYears) === 3 ? 3 : 1,
  };
}

function tierPriceForCycle(tier, cycle) {
  return cycle === "annual" ? tier.annualMonthlyUsd : tier.monthlyMonthlyUsd;
}

function computeRouteTierCost(tier, routes, cycle) {
  const firstRoute = tierPriceForCycle(tier, cycle);
  if (routes <= 1) return firstRoute;
  const rp = tier.routePricing;
  const discountFactor = cycle === "annual" ? 11 / 12 : 1;

  if (rp?.growthSchedule && rp.growthSchedule.length > 0) {
    let extra = 0;
    for (let r = 2; r <= routes; r++) {
      const idx = r - 2;
      const marginal =
        idx < rp.growthSchedule.length
          ? rp.growthSchedule[idx]
          : rp.growthSchedule[rp.growthSchedule.length - 1];
      extra += marginal * discountFactor;
    }
    return firstRoute + extra;
  }

  if (rp?.flatExtraRouteUsd !== undefined) {
    return firstRoute + (routes - 1) * rp.flatExtraRouteUsd * discountFactor;
  }

  let extra = 0;
  for (let r = 2; r <= routes; r++) {
    const marginal =
      r <= 3 ? (rp?.tier2to3ExtraUsd ?? 50) : (rp?.tier4PlusExtraUsd ?? 30);
    extra += marginal * discountFactor;
  }
  return firstRoute + extra;
}

function isTierFeatureEligible(vendor, tier, input) {
  if (input.requireQuickBooks === "qbo" && !tier.includesQbo) {
    const anyQbo = vendor.tiers.some((t) => t.includesQbo);
    if (anyQbo) return false;
  }
  if (input.requireQuickBooks === "qbd" && !tier.includesQbd) {
    const anyQbd = vendor.tiers.some((t) => t.includesQbd);
    if (anyQbd) return false;
  }
  if (input.requireTwoWaySms && !tier.includesTwoWaySms) {
    const anySms = vendor.tiers.some((t) => t.includesTwoWaySms);
    if (anySms) return false;
  }
  if (vendor.billingModel === "per_job_unlimited_users") {
    if (
      tier.includedMonthlyJobs !== null &&
      tier.includedMonthlyJobs !== undefined &&
      tier.includedMonthlyJobs > 0 &&
      input.monthlyJobs > tier.includedMonthlyJobs
    ) {
      return false;
    }
    if (tier.maxSeats && input.fieldTechs + input.officeStaff > tier.maxSeats) {
      return false;
    }
  }
  if (
    vendor.billingModel === "tier_seat_bucket" &&
    tier.maxSeats !== null &&
    tier.maxSeats !== undefined &&
    tier.extraSeatMonthlyUsd === 0 &&
    input.fieldTechs + input.officeStaff > tier.maxSeats
  ) {
    return false;
  }
  return true;
}

function computeTierMonthlyCost(vendor, tier, input) {
  const totalSeats = input.fieldTechs + input.officeStaff;
  const base = tierPriceForCycle(tier, input.billingCycle);

  switch (vendor.billingModel) {
    case "per_route_free_office": {
      const monthlyUsd = computeRouteTierCost(tier, input.fieldTechs, input.billingCycle);
      return { monthlyUsd, paidSeats: input.fieldTechs, ghostSeats: 0 };
    }
    case "per_job_unlimited_users":
    case "flat_unlimited_users": {
      return { monthlyUsd: base, paidSeats: totalSeats, ghostSeats: 0 };
    }
    case "per_seat_linear": {
      if (tier.includedSeats === 1 && tier.extraSeatMonthlyUsd > 0 && tier.extraSeatMonthlyUsd < base) {
        const extraUsers = Math.max(0, totalSeats - 1);
        return {
          monthlyUsd: base + extraUsers * tier.extraSeatMonthlyUsd,
          paidSeats: totalSeats,
          ghostSeats: 0,
        };
      }
      return { monthlyUsd: base * totalSeats, paidSeats: totalSeats, ghostSeats: 0 };
    }
    case "per_tech_floor_estimate": {
      const est = vendor.estimateRange;
      const perTech = est ? est.midPerTechMonthlyUsd : base;
      const floor = est ? est.monthlyFloorUsd : 1500;
      return {
        monthlyUsd: Math.max(floor, perTech * input.fieldTechs),
        paidSeats: input.fieldTechs,
        ghostSeats: 0,
      };
    }
    case "tier_seat_bucket":
    default: {
      const included = Math.max(1, tier.includedSeats);
      if (totalSeats <= included) {
        return {
          monthlyUsd: base,
          paidSeats: included,
          ghostSeats: Math.max(0, included - totalSeats),
        };
      }
      const extraSeats = totalSeats - included;
      return {
        monthlyUsd: base + extraSeats * tier.extraSeatMonthlyUsd,
        paidSeats: totalSeats,
        ghostSeats: 0,
      };
    }
  }
}

export function selectOptimalTier(vendor, input) {
  const eligible = vendor.tiers.filter((t) => isTierFeatureEligible(vendor, t, input));
  const candidates = eligible.length > 0 ? eligible : [vendor.tiers[vendor.tiers.length - 1]];

  let best = candidates[0];
  let bestCalc = computeTierMonthlyCost(vendor, best, input);
  let bestScore =
    bestCalc.monthlyUsd + (best.tierCardSurchargePct ?? 0) * input.monthlyCardVolumeUsd;

  for (let i = 1; i < candidates.length; i++) {
    const t = candidates[i];
    const calc = computeTierMonthlyCost(vendor, t, input);
    const score =
      calc.monthlyUsd + (t.tierCardSurchargePct ?? 0) * input.monthlyCardVolumeUsd;
    if (score < bestScore) {
      best = t;
      bestCalc = calc;
      bestScore = score;
    }
  }

  return { tier: best, ...bestCalc };
}

function resolveVendor(vendorOrSlug) {
  if (typeof vendorOrSlug === "object" && vendorOrSlug && vendorOrSlug.slug) {
    return vendorOrSlug;
  }
  const key = String(vendorOrSlug || "").trim().toLowerCase();
  const found = CATALOG.vendors.find(
    (v) => v.slug === key || v.id === key || v.name.toLowerCase() === key
  );
  if (!found) {
    const valid = CATALOG.vendors.map((v) => v.slug).join(", ");
    throw new Error(`Unknown FSM vendor "${vendorOrSlug}". Valid slugs: ${valid}`);
  }
  return found;
}

export function calculateVendorTco(vendorOrSlug, rawInput = {}, options = {}) {
  const vendor = resolveVendor(vendorOrSlug);
  const input = sanitizeTeamInput(rawInput);
  const totalSeats = input.fieldTechs + input.officeStaff;

  const chosen = options?.forceTierId
    ? (() => {
        const forced = vendor.tiers.find((t) => t.id === options.forceTierId) ?? vendor.tiers[0];
        return { tier: forced, ...computeTierMonthlyCost(vendor, forced, input) };
      })()
    : selectOptimalTier(vendor, input);

  const tier = chosen.tier;
  const baseSubscriptionMonthlyUsd = chosen.monthlyUsd;

  const avgTicket = DEFAULT_AVG_TICKET_BY_TRADE[input.trade] ?? 500;
  const cpShare = input.cardPresentSharePct / 100;
  const cnpShare = 1 - cpShare;
  const cardTxns =
    input.monthlyCardVolumeUsd > 0
      ? Math.max(1, Math.round(input.monthlyCardVolumeUsd / avgTicket))
      : 0;
  const tierExtraCardRate = tier.tierCardSurchargePct ?? 0;
  const blendedCardRate =
    cpShare * vendor.payments.cardPresentRatePct +
    cnpShare * vendor.payments.cardCnpRatePct +
    tierExtraCardRate;
  const cardFeeMonthlyUsd =
    input.monthlyCardVolumeUsd * blendedCardRate +
    cardTxns * vendor.payments.fixedPerTxnUsd;

  const achTxns =
    input.monthlyAchVolumeUsd > 0
      ? Math.max(1, Math.round(input.monthlyAchVolumeUsd / input.avgAchInvoiceUsd))
      : 0;
  const achPerTxnUncapped = input.avgAchInvoiceUsd * vendor.payments.achRatePct;
  const achPerTxnCapped =
    vendor.payments.achCapPerTxnUsd !== null
      ? Math.min(achPerTxnUncapped, vendor.payments.achCapPerTxnUsd)
      : achPerTxnUncapped;
  const achFeeMonthlyUsd = achTxns * achPerTxnCapped;

  const totalVolume = input.monthlyCardVolumeUsd + input.monthlyAchVolumeUsd;
  const instantPayoutFeeMonthlyUsd =
    totalVolume * (input.instantPayoutSharePct / 100) * vendor.payments.instantPayoutRatePct;

  const effectiveSurchargeShare = vendor.payments.supportsSurcharging
    ? input.surchargePassThroughPct / 100
    : 0;
  const surchargeOffsetMonthlyUsd = cardFeeMonthlyUsd * effectiveSurchargeShare;
  const netPaymentFeeMonthlyUsd = Math.max(
    0,
    cardFeeMonthlyUsd - surchargeOffsetMonthlyUsd + achFeeMonthlyUsd + instantPayoutFeeMonthlyUsd
  );

  const addonBreakdown = [];

  if (
    vendor.addons.modularBaselineMonthlyUsd &&
    vendor.addons.modularBaselineMonthlyUsd > 0 &&
    (input.requireTwoWaySms || input.requireMarketingSuite || totalSeats >= 2)
  ) {
    addonBreakdown.push({
      label: "Core modular add-ons (Booking, Portal, Reviews, Sync)",
      monthlyUsd: vendor.addons.modularBaselineMonthlyUsd,
      note: "$10/module typical contractor bundle",
    });
  }

  if (
    input.requireQuickBooks === "qbd" &&
    vendor.addons.qbdAddonMonthlyUsd !== null &&
    vendor.addons.qbdAddonMonthlyUsd > 0
  ) {
    addonBreakdown.push({
      label: "QuickBooks Desktop Sync Add-On",
      monthlyUsd: vendor.addons.qbdAddonMonthlyUsd,
    });
  }

  if (input.requireVehicleGpsHw) {
    const gpsCost = vendor.addons.vehicleGpsPerTruckMonthlyUsd * input.fieldTechs;
    if (gpsCost > 0) {
      addonBreakdown.push({
        label: vendor.addons.vehicleGpsIsThirdPartyEstimate
          ? `3rd-Party OBD-II Fleet GPS (${input.fieldTechs} trucks)`
          : `Native OBD-II Fleet GPS (${input.fieldTechs} trucks)`,
        monthlyUsd: gpsCost,
        note: vendor.addons.vehicleGpsIsThirdPartyEstimate
          ? "Vendor lacks native OBD-II hardware; modeled at $20/truck/mo"
          : undefined,
      });
    }
  }

  if (input.requireVoipCallTracking && !tier.includesVoip) {
    const extraVoipUsers = Math.max(0, totalSeats - vendor.addons.voipIncludedUsers);
    const voipCost =
      vendor.addons.voipMonthlyBaseUsd + extraVoipUsers * vendor.addons.voipExtraUserMonthlyUsd;
    if (voipCost > 0) {
      addonBreakdown.push({ label: "Integrated VoIP & Call Tracking", monthlyUsd: voipCost });
    }
  }

  if (input.requireAiReceptionist && !tier.includesAiReceptionist) {
    if (vendor.addons.aiReceptionistMonthlyUsd > 0) {
      addonBreakdown.push({
        label: "24/7 AI Receptionist / Answering",
        monthlyUsd: vendor.addons.aiReceptionistMonthlyUsd,
      });
    }
  }

  if (input.requireMarketingSuite && !tier.includesMarketingSuite) {
    if (vendor.addons.marketingSuiteMonthlyUsd > 0) {
      addonBreakdown.push({
        label: "Automated Marketing & Campaigns Suite",
        monthlyUsd: vendor.addons.marketingSuiteMonthlyUsd,
      });
    }
  }

  if (
    vendor.payments.tapHardwareMonthlyPerTechUsd > 0 &&
    input.monthlyCardVolumeUsd > 0 &&
    input.cardPresentSharePct > 0
  ) {
    addonBreakdown.push({
      label: `Tap-to-Pay / Card Reader Lease (${input.fieldTechs} techs)`,
      monthlyUsd: vendor.payments.tapHardwareMonthlyPerTechUsd * input.fieldTechs,
    });
  }

  const addonsMonthlyUsd = addonBreakdown.reduce((sum, a) => sum + a.monthlyUsd, 0);

  let oneTimeSetupUsd = 0;
  let setupRange = null;
  if (vendor.estimateRange) {
    if (input.fieldTechs < 15) setupRange = vendor.estimateRange.setupFeeSmallUsd;
    else if (input.fieldTechs < 35) setupRange = vendor.estimateRange.setupFeeMidUsd;
    else setupRange = vendor.estimateRange.setupFeeLargeUsd;
    oneTimeSetupUsd = Math.round((setupRange[0] + setupRange[1]) / 2);
  }

  const iosHardwareWarningUsd =
    vendor.iosOnlyFieldApp && input.androidTechCount > 0
      ? input.androidTechCount * IOS_HARDWARE_UNIT_COST_USD
      : 0;
  if (input.includeIosHardwareReplacement && iosHardwareWarningUsd > 0) {
    oneTimeSetupUsd += iosHardwareWarningUsd;
  }

  const monthlyRecurringSoftwareUsd = baseSubscriptionMonthlyUsd + addonsMonthlyUsd;
  const monthlyRecurringAllInUsd = monthlyRecurringSoftwareUsd + netPaymentFeeMonthlyUsd;
  const year1SoftwareAndAddonsUsd = monthlyRecurringSoftwareUsd * 12 + oneTimeSetupUsd;
  const year1AllInUsd = year1SoftwareAndAddonsUsd + netPaymentFeeMonthlyUsd * 12;
  const threeYearAllInUsd = monthlyRecurringAllInUsd * 36 + oneTimeSetupUsd;
  const horizonAllInUsd = input.horizonYears === 3 ? threeYearAllInUsd : year1AllInUsd;

  const horizonYears = input.horizonYears === 3 ? 3 : 1;
  const advertisedHorizon = Math.max(1, vendor.advertisedBaseMonthlyUsd * 12 * horizonYears);
  const hiddenFeeMultiple = Number((horizonAllInUsd / advertisedHorizon).toFixed(2));

  let estimateYear1RangeUsd = null;
  let estimateThreeYearRangeUsd = null;
  if (vendor.estimateRange && setupRange) {
    const lowSub = Math.max(
      vendor.estimateRange.monthlyFloorUsd,
      vendor.estimateRange.lowPerTechMonthlyUsd * input.fieldTechs
    );
    const highSub = Math.max(
      vendor.estimateRange.monthlyFloorUsd,
      vendor.estimateRange.highPerTechMonthlyUsd * input.fieldTechs
    );
    estimateYear1RangeUsd = [
      roundUsd((lowSub + addonsMonthlyUsd + netPaymentFeeMonthlyUsd) * 12 + setupRange[0]),
      roundUsd((highSub + addonsMonthlyUsd + netPaymentFeeMonthlyUsd) * 12 + setupRange[1]),
    ];
    estimateThreeYearRangeUsd = [
      roundUsd((lowSub + addonsMonthlyUsd + netPaymentFeeMonthlyUsd) * 36 + setupRange[0]),
      roundUsd((highSub + addonsMonthlyUsd + netPaymentFeeMonthlyUsd) * 36 + setupRange[1]),
    ];
  }

  const warnings = [];
  if (chosen.ghostSeats > 0) {
    warnings.push(
      `Paying for ${chosen.ghostSeats} unused "ghost" seat${chosen.ghostSeats > 1 ? "s" : ""} on ${tier.name} (${chosen.paidSeats}-seat bucket for ${totalSeats} active users).`
    );
  }
  if (vendor.iosOnlyFieldApp && input.androidTechCount > 0) {
    warnings.push(
      `iOS-first field app: ${input.androidTechCount} Android tech${input.androidTechCount > 1 ? "s" : ""} face limited Lite features or ~${formatUsd(iosHardwareWarningUsd)} iPhone/iPad replacement cost.`
    );
  }
  if (tier.tierCardSurchargePct && tier.tierCardSurchargePct > 0 && input.monthlyCardVolumeUsd > 3499) {
    warnings.push(
      `Free-tier +1.0% card surcharge exceeds $34.99/mo Business plan once monthly card volume tops $3,499.`
    );
  }
  if (vendor.payments.achCapPerTxnUsd === null && input.monthlyAchVolumeUsd > 0 && input.avgAchInvoiceUsd > 500) {
    const uncappedPerTxn = input.avgAchInvoiceUsd * vendor.payments.achRatePct;
    const stripeCapped = Math.min(input.avgAchInvoiceUsd * 0.008, 5);
    if (uncappedPerTxn - stripeCapped >= 10) {
      warnings.push(
        `Uncapped ${formatPct(vendor.payments.achRatePct, 1)} ACH costs ${formatUsd(uncappedPerTxn)} on a ${formatUsd(input.avgAchInvoiceUsd)} invoice vs. $5 Stripe cap.`
      );
    }
  }
  if (vendor.payments.cardCnpRatePct >= 0.038 && cnpShare > 0.25 && input.monthlyCardVolumeUsd > 0) {
    warnings.push(
      `High card-not-present / keyed rate (${formatPct(vendor.payments.cardCnpRatePct, 1)}) rapidly erases low software subscription savings.`
    );
  }
  if (vendor.contractLockMonths >= 12) {
    warnings.push(
      `Requires ${vendor.contractLockMonths}-month contract commitment with early-termination exposure.`
    );
  }

  const supportsRequestedQbd =
    input.requireQuickBooks !== "qbd" ||
    tier.includesQbd ||
    vendor.addons.qbdAddonMonthlyUsd !== null;
  if (!supportsRequestedQbd) {
    warnings.push(
      `${vendor.name} does not offer native QuickBooks Desktop two-way sync (QuickBooks Online only or export).`
    );
  }

  return {
    vendorId: vendor.id,
    vendorSlug: vendor.slug,
    vendorName: vendor.name,
    selectedTierId: tier.id,
    selectedTierName: tier.name,
    isEstimate: vendor.pricingTransparency === "quote_estimate",
    totalSeats,
    paidSeats: chosen.paidSeats,
    ghostSeats: chosen.ghostSeats,
    effectiveCostPerActiveUserUsd: Number(
      (baseSubscriptionMonthlyUsd / Math.max(1, totalSeats)).toFixed(2)
    ),
    baseSubscriptionMonthlyUsd: roundUsd(baseSubscriptionMonthlyUsd),
    addonsMonthlyUsd: roundUsd(addonsMonthlyUsd),
    addonBreakdown: addonBreakdown.map((a) => ({ ...a, monthlyUsd: roundUsd(a.monthlyUsd) })),
    cardFeeMonthlyUsd: roundUsd(cardFeeMonthlyUsd),
    achFeeMonthlyUsd: roundUsd(achFeeMonthlyUsd),
    instantPayoutFeeMonthlyUsd: roundUsd(instantPayoutFeeMonthlyUsd),
    surchargeOffsetMonthlyUsd: roundUsd(surchargeOffsetMonthlyUsd),
    netPaymentFeeMonthlyUsd: roundUsd(netPaymentFeeMonthlyUsd),
    oneTimeSetupUsd: roundUsd(oneTimeSetupUsd),
    iosHardwareWarningUsd: roundUsd(iosHardwareWarningUsd),
    monthlyRecurringSoftwareUsd: roundUsd(monthlyRecurringSoftwareUsd),
    monthlyRecurringAllInUsd: roundUsd(monthlyRecurringAllInUsd),
    year1SoftwareAndAddonsUsd: roundUsd(year1SoftwareAndAddonsUsd),
    year1AllInUsd: roundUsd(year1AllInUsd),
    threeYearAllInUsd: roundUsd(threeYearAllInUsd),
    horizonAllInUsd: roundUsd(horizonAllInUsd),
    hiddenFeeMultiple,
    estimateYear1RangeUsd,
    estimateThreeYearRangeUsd,
    warnings,
    supportsRequestedQbd,
    datasetVersion: CATALOG.version,
    sourceUrl: `https://fieldcostcheck.com/vendors/${vendor.slug}`,
  };
}

export function calculateAllVendors(rawInput = {}, vendorSlugs = null) {
  const input = sanitizeTeamInput(rawInput);
  const selected =
    Array.isArray(vendorSlugs) && vendorSlugs.length > 0 && !vendorSlugs.includes("all")
      ? vendorSlugs.map((slug) => resolveVendor(slug))
      : CATALOG.vendors;

  const ranked = selected
    .map((v) => calculateVendorTco(v, input))
    .sort((a, b) => a.horizonAllInUsd - b.horizonAllInUsd);

  const lowest = ranked[0]?.horizonAllInUsd ?? 0;

  return {
    datasetVersion: CATALOG.version,
    updatedAt: CATALOG.updatedAt,
    input,
    count: ranked.length,
    rankings: ranked.map((r, idx) => ({
      rank: idx + 1,
      ...r,
      deltaVsLowestHorizonUsd: r.horizonAllInUsd - lowest,
    })),
    sourceUrl: "https://fieldcostcheck.com/compare",
  };
}

export function calculatePaybackHoursPerTech(
  monthlySoftwareAndAddonsUsd,
  fieldTechs,
  hourlyMedianWageUsd = 29.33,
  burdenMultiplier = 2.8
) {
  const safeTechs = Math.max(1, Number(fieldTechs) || 1);
  const safeWage = Math.max(10, Number(hourlyMedianWageUsd) || 29.33);
  const billableRateUsd = Math.round(safeWage * burdenMultiplier);
  const perTechMonthlyCost = Number(monthlySoftwareAndAddonsUsd) / safeTechs;
  const hoursPerTechPerMonth = Number((perTechMonthlyCost / Math.max(1, billableRateUsd)).toFixed(2));
  const minutesPerTechPerWeek = Math.round((hoursPerTechPerMonth / 4.33) * 60);
  return {
    billableRateUsd,
    hoursPerTechPerMonth,
    minutesPerTechPerWeek,
  };
}

export function calculateUpgradeBreakevenRevenue(deltaYear1CostUsd, grossMarginPct = 45) {
  const margin = clamp(Number(grossMarginPct), 5, 90) / 100;
  if (deltaYear1CostUsd <= 0) return 0;
  return roundUsd(deltaYear1CostUsd / margin);
}

export function calculateUpgradeBreakeven({
  fromVendor = "jobber",
  toVendor = "servicetitan",
  grossMarginPct = 45,
  hourlyMedianWageUsd = 29.33,
  burdenMultiplier = 2.8,
  teamInput = {},
} = {}) {
  const input = sanitizeTeamInput(teamInput);
  const fromRes = calculateVendorTco(fromVendor, input);
  const toRes = calculateVendorTco(toVendor, input);
  const deltaYear1AllInUsd = toRes.year1AllInUsd - fromRes.year1AllInUsd;
  const deltaMonthlySoftwareUsd =
    toRes.monthlyRecurringSoftwareUsd - fromRes.monthlyRecurringSoftwareUsd;
  const requiredAnnualIncrementalRevenueUsd = calculateUpgradeBreakevenRevenue(
    deltaYear1AllInUsd,
    grossMarginPct
  );
  const payback = calculatePaybackHoursPerTech(
    Math.max(0, deltaMonthlySoftwareUsd),
    input.fieldTechs,
    hourlyMedianWageUsd,
    burdenMultiplier
  );

  return {
    datasetVersion: CATALOG.version,
    fromVendor: {
      slug: fromRes.vendorSlug,
      name: fromRes.vendorName,
      tier: fromRes.selectedTierName,
      year1AllInUsd: fromRes.year1AllInUsd,
      threeYearAllInUsd: fromRes.threeYearAllInUsd,
    },
    toVendor: {
      slug: toRes.vendorSlug,
      name: toRes.vendorName,
      tier: toRes.selectedTierName,
      year1AllInUsd: toRes.year1AllInUsd,
      threeYearAllInUsd: toRes.threeYearAllInUsd,
    },
    deltaYear1AllInUsd,
    deltaThreeYearAllInUsd: toRes.threeYearAllInUsd - fromRes.threeYearAllInUsd,
    grossMarginPct: clamp(Number(grossMarginPct), 5, 90),
    requiredAnnualIncrementalRevenueUsd,
    incrementalPaybackPerTech: payback,
    sourceUrl: "https://fieldcostcheck.com/calculators",
  };
}

export function listFsmVendors(tradeFilter = "all") {
  const trade = String(tradeFilter || "all").toLowerCase();
  const vendors = CATALOG.vendors
    .filter((v) => trade === "all" || (v.strongTrades || []).includes(trade))
    .map((v) => ({
      slug: v.slug,
      name: v.name,
      billingModel: v.billingModel,
      billingModelLabel: v.billingModelLabel,
      pricingTransparency: v.pricingTransparency,
      advertisedBaseMonthlyUsd: v.advertisedBaseMonthlyUsd,
      officeSeatsFree: v.officeSeatsFree,
      iosOnlyFieldApp: v.iosOnlyFieldApp,
      contractLockMonths: v.contractLockMonths,
      cardPresentPct: Number((v.payments.cardPresentRatePct * 100).toFixed(2)),
      cardCnpPct: Number((v.payments.cardCnpRatePct * 100).toFixed(2)),
      achPct: Number((v.payments.achRatePct * 100).toFixed(2)),
      achCapPerTxnUsd: v.payments.achCapPerTxnUsd,
      hiddenFeeHeadline: v.hiddenFeeHeadline,
      strongTrades: v.strongTrades,
      tierCount: v.tiers.length,
      url: `https://fieldcostcheck.com/vendors/${v.slug}`,
    }));

  return {
    datasetVersion: CATALOG.version,
    updatedAt: CATALOG.updatedAt,
    indexName: CATALOG.indexName,
    count: vendors.length,
    supportedTrades: Object.keys(DEFAULT_AVG_TICKET_BY_TRADE),
    vendors,
    sourceUrl: "https://fieldcostcheck.com/vendors",
  };
}
