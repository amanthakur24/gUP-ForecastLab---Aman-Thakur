import type { RawIntervalRecord } from './erlang';
import { erlangCServiceLevel, requiredAvailableAgents } from './erlang';

export interface VendorSiteConfig {
  id: string;
  name: string;
  location: string;
  tier: 'In-House Hub' | 'BPO Partner';
  hourlyRate: number;        // USD per scheduled agent hour
  shrinkagePct: number;      // % shrinkage
  ahtMultiplier: number;     // 1.00 = baseline, 1.16 = +16% slower AHT
  minSharePct: number;       // Contractual floor %
  maxSharePct: number;       // Contractual ceiling %
  color: string;             // Google brand color hex
  textColorClass: string;    // Accessible WCAG text class
}

export const DEFAULT_VENDOR_SITES: VendorSiteConfig[] = [
  {
    id: 'us-austin',
    name: 'US Hub',
    location: 'Austin, TX',
    tier: 'In-House Hub',
    hourlyRate: 54,
    shrinkagePct: 22,
    ahtMultiplier: 1.0,
    minSharePct: 10,
    maxSharePct: 45,
    color: '#4285F4',
    textColorClass: 'text-[#1A73E8]',
  },
  {
    id: 'emea-dublin',
    name: 'EMEA Hub',
    location: 'Dublin, IE',
    tier: 'In-House Hub',
    hourlyRate: 44,
    shrinkagePct: 25,
    ahtMultiplier: 1.04,
    minSharePct: 15,
    maxSharePct: 45,
    color: '#34A853',
    textColorClass: 'text-[#137333]',
  },
  {
    id: 'bpo-manila',
    name: 'BPO Partner A',
    location: 'Manila, PH',
    tier: 'BPO Partner',
    hourlyRate: 24,
    shrinkagePct: 28,
    ahtMultiplier: 1.16,
    minSharePct: 15,
    maxSharePct: 50,
    color: '#F9AB00',
    textColorClass: 'text-[#B06000]',
  },
  {
    id: 'bpo-hyderabad',
    name: 'BPO Partner B',
    location: 'Hyderabad, IN',
    tier: 'BPO Partner',
    hourlyRate: 21,
    shrinkagePct: 30,
    ahtMultiplier: 1.22,
    minSharePct: 10,
    maxSharePct: 40,
    color: '#EA4335',
    textColorClass: 'text-[#C5221F]',
  },
];

export interface GeoMixInputs {
  shares: Record<string, number>; // site.id -> share % (sums to 100)
  volumeMultiplierPct: number;    // -20 to +60%
  bpoRampDragPct: number;         // extra +0% to +25% AHT penalty on BPO sites
  targetSlPct: number;            // 70 to 90%
  waitSeconds: number;            // e.g. 20s
  maxOccupancyPct: number;        // e.g. 85%
  enforceContractBands: boolean;
}

export interface SiteSimulationResult {
  site: VendorSiteConfig;
  sharePct: number;
  allocatedContacts: number;
  effectiveAhtSec: number;
  peakErlangs: number;
  peakRequiredAvailable: number;
  peakRequiredScheduled: number;
  totalScheduledHours: number;
  dailyLaborCost: number;
  bandPenaltyCost: number;
  totalSiteCost: number;
  costPerContact: number;
  achievedWeightedSl: number;
  bandStatus: 'In-Band' | 'Below Min' | 'Over Cap';
}

export interface GeoMixSummary {
  sites: SiteSimulationResult[];
  totalContacts: number;
  blendedAhtSec: number;
  blendedHourlyRate: number;
  blendedCostPerContact: number;
  totalLaborCost: number;
  totalBandPenaltyCost: number;
  totalDailyCost: number;
  singleRegionBaselineCost: number;
  savingsVsSingleRegion: number;
  savingsPct: number;
  peakTotalScheduledFte: number;
  blendedWeightedSl: number;
  bandBreachCount: number;
}

const INTERVAL_SECONDS = 1800;
const BAND_PENALTY_PER_PCT = 45; // Synthetic contractual breach penalty per % out-of-band per day

export function evaluateGeoMix(
  records: RawIntervalRecord[],
  sites: VendorSiteConfig[],
  inputs: GeoMixInputs
): GeoMixSummary {
  const volFactor = 1 + inputs.volumeMultiplierPct / 100;
  const targetSl = inputs.targetSlPct / 100;
  const maxOcc = inputs.maxOccupancyPct / 100;

  // Normalize to a realistic multi-site enterprise pool (~600 contacts/interval across 4 hubs)
  // so both All-Products and single Product+Channel views avoid small-queue integer rounding noise.
  const avgIntervalContacts =
    records.length > 0
      ? records.reduce((s, r) => s + r.forecast_contacts, 0) / records.length
      : 40;
  const GLOBAL_POOL_SCALE = Math.max(4, Math.min(36, Math.round(600 / Math.max(12, avgIntervalContacts))));
  const IN_HOUSE_BENCHMARK_RATE = 49; // Avg Austin ($54) & Dublin ($44) in-house rate
  const IN_HOUSE_BENCHMARK_SHRINK = 0.235;

  const rawTotalShare = sites.reduce((sum, s) => sum + (inputs.shares[s.id] ?? 0), 0);
  const normFactor = rawTotalShare > 0 ? 100 / rawTotalShare : 1;

  // Baseline comparison: 100% staffed in-house (US/EMEA benchmark rate $49/hr, 23.5% shrinkage, 1.0x AHT)
  let singleRegionBaselineCost = 0;
  for (const r of records) {
    const concurrency = r.concurrency && r.concurrency > 0 ? r.concurrency : 1;
    const v = r.forecast_contacts * GLOBAL_POOL_SCALE * volFactor;
    const effH = r.aht_seconds / concurrency;
    const a = (v * effH) / INTERVAL_SECONDS;
    const req = requiredAvailableAgents(a, effH, targetSl, inputs.waitSeconds, maxOcc).total ?? Math.ceil(a / maxOcc);
    const sched = Math.ceil(req / (1 - IN_HOUSE_BENCHMARK_SHRINK));
    singleRegionBaselineCost += sched * IN_HOUSE_BENCHMARK_RATE * 0.5;
  }

  const siteResults: SiteSimulationResult[] = sites.map((site) => {
    const sharePct = (inputs.shares[site.id] ?? 0) * normFactor;
    const shareFrac = sharePct / 100;
    const effectiveMult =
      site.tier === 'BPO Partner'
        ? site.ahtMultiplier * (1 + inputs.bpoRampDragPct / 100)
        : site.ahtMultiplier;
    const shrinkFrac = site.shrinkagePct / 100;

    let allocatedContacts = 0;
    let totalWeightedAht = 0;
    let peakErlangs = 0;
    let peakRequiredAvailable = 0;
    let peakRequiredScheduled = 0;
    let totalScheduledHours = 0;
    let eligibleContacts = 0;

    for (const r of records) {
      const concurrency = r.concurrency && r.concurrency > 0 ? r.concurrency : 1;
      const v = r.forecast_contacts * GLOBAL_POOL_SCALE * volFactor * shareFrac;
      const h = r.aht_seconds * effectiveMult;
      const effH = h / concurrency;
      const a = (v * effH) / INTERVAL_SECONDS;

      allocatedContacts += v;
      totalWeightedAht += v * h;
      peakErlangs = Math.max(peakErlangs, a);

      const reqAvail =
        v <= 0
          ? 0
          : (requiredAvailableAgents(a, effH, targetSl, inputs.waitSeconds, maxOcc).total ??
              Math.ceil(a / maxOcc));
      const reqSched = reqAvail === 0 ? 0 : Math.ceil(reqAvail / (1 - shrinkFrac));
      const actualAvail = Math.floor(reqSched * (1 - shrinkFrac));
      const sl = v <= 0 ? 1 : erlangCServiceLevel(a, Math.max(actualAvail, reqAvail), effH, inputs.waitSeconds);

      eligibleContacts += v * sl;
      peakRequiredAvailable = Math.max(peakRequiredAvailable, reqAvail);
      peakRequiredScheduled = Math.max(peakRequiredScheduled, reqSched);
      totalScheduledHours += reqSched * 0.5;
    }

    const dailyLaborCost = totalScheduledHours * site.hourlyRate;
    let bandStatus: 'In-Band' | 'Below Min' | 'Over Cap' = 'In-Band';
    let bandOverage = 0;
    if (sharePct < site.minSharePct - 0.05) {
      bandStatus = 'Below Min';
      bandOverage = site.minSharePct - sharePct;
    } else if (sharePct > site.maxSharePct + 0.05) {
      bandStatus = 'Over Cap';
      bandOverage = sharePct - site.maxSharePct;
    }

    const bandPenaltyCost = inputs.enforceContractBands ? bandOverage * BAND_PENALTY_PER_PCT : 0;
    const totalSiteCost = dailyLaborCost + bandPenaltyCost;

    return {
      site,
      sharePct,
      allocatedContacts,
      effectiveAhtSec: allocatedContacts > 0 ? totalWeightedAht / allocatedContacts : 0,
      peakErlangs,
      peakRequiredAvailable,
      peakRequiredScheduled,
      totalScheduledHours,
      dailyLaborCost,
      bandPenaltyCost,
      totalSiteCost,
      costPerContact: allocatedContacts > 0 ? totalSiteCost / allocatedContacts : 0,
      achievedWeightedSl: allocatedContacts > 0 ? eligibleContacts / allocatedContacts : 1,
      bandStatus,
    };
  });

  const totalContacts = siteResults.reduce((s, r) => s + r.allocatedContacts, 0);
  const totalLaborCost = siteResults.reduce((s, r) => s + r.dailyLaborCost, 0);
  const totalBandPenaltyCost = siteResults.reduce((s, r) => s + r.bandPenaltyCost, 0);
  const totalDailyCost = totalLaborCost + totalBandPenaltyCost;
  const totalSchedHours = siteResults.reduce((s, r) => s + r.totalScheduledHours, 0);
  const blendedAhtSec =
    totalContacts > 0
      ? siteResults.reduce((s, r) => s + r.allocatedContacts * r.effectiveAhtSec, 0) / totalContacts
      : 0;
  const blendedWeightedSl =
    totalContacts > 0
      ? siteResults.reduce((s, r) => s + r.allocatedContacts * r.achievedWeightedSl, 0) / totalContacts
      : 1;
  const peakTotalScheduledFte = siteResults.reduce((s, r) => s + r.peakRequiredScheduled, 0);
  const savingsVsSingleRegion = singleRegionBaselineCost - totalDailyCost;

  return {
    sites: siteResults,
    totalContacts,
    blendedAhtSec,
    blendedHourlyRate: totalSchedHours > 0 ? totalLaborCost / totalSchedHours : 0,
    blendedCostPerContact: totalContacts > 0 ? totalDailyCost / totalContacts : 0,
    totalLaborCost,
    totalBandPenaltyCost,
    totalDailyCost,
    singleRegionBaselineCost,
    savingsVsSingleRegion,
    savingsPct:
      singleRegionBaselineCost > 0 ? (savingsVsSingleRegion / singleRegionBaselineCost) * 100 : 0,
    peakTotalScheduledFte,
    blendedWeightedSl,
    bandBreachCount: siteResults.filter((r) => r.bandStatus !== 'In-Band').length,
  };
}

/**
 * Constrained simplex grid search (step 5%) finding the minimum-cost compliant geo-mix
 * across the 4 global support sites.
 */
export function findOptimalGeoMix(
  records: RawIntervalRecord[],
  sites: VendorSiteConfig[],
  baseInputs: Omit<GeoMixInputs, 'shares'>
): Record<string, number> {
  if (sites.length !== 4) {
    return Object.fromEntries(sites.map((s) => [s.id, Math.round(100 / sites.length)]));
  }

  const [s0, s1, s2, s3] = sites;
  const min0 = baseInputs.enforceContractBands ? s0.minSharePct : 0;
  const max0 = baseInputs.enforceContractBands ? s0.maxSharePct : 100;
  const min1 = baseInputs.enforceContractBands ? s1.minSharePct : 0;
  const max1 = baseInputs.enforceContractBands ? s1.maxSharePct : 100;
  const min2 = baseInputs.enforceContractBands ? s2.minSharePct : 0;
  const max2 = baseInputs.enforceContractBands ? s2.maxSharePct : 100;
  const min3 = baseInputs.enforceContractBands ? s3.minSharePct : 0;
  const max3 = baseInputs.enforceContractBands ? s3.maxSharePct : 100;

  let bestCost = Infinity;
  let bestShares: Record<string, number> = {
    [s0.id]: 15,
    [s1.id]: 15,
    [s2.id]: 35,
    [s3.id]: 35,
  };

  for (let a = min0; a <= max0; a += 5) {
    for (let b = min1; b <= max1; b += 5) {
      for (let c = min2; c <= max2; c += 5) {
        const d = 100 - a - b - c;
        if (d < min3 || d > max3) continue;
        const candidate = { [s0.id]: a, [s1.id]: b, [s2.id]: c, [s3.id]: d };
        const res = evaluateGeoMix(records, sites, { ...baseInputs, shares: candidate });
        if (res.totalDailyCost < bestCost) {
          bestCost = res.totalDailyCost;
          bestShares = candidate;
        }
      }
    }
  }

  return bestShares;
}
