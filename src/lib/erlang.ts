export interface RawIntervalRecord {
  date: string;
  region: string;
  queue: string;
  product: string;
  channel: string;
  concurrency: number; // 1.0 for Phone, >1.0 for Chat / Email / In-App
  interval: string;
  forecast_contacts: number;
  actual_contacts: number;
  aht_seconds: number;
  scheduled_agents: number;
  shrinkage: number;
  hourly_agent_cost: number;
  event: 'Regular' | 'Technical incident';
}

export interface ScenarioParams {
  demandPct: number;       // -40 to +100
  ahtPct: number;          // -35 to +80
  staffPct: number;        // -45 to +40
  shrinkagePct: number;    // 5 to 45
  targetSlPct: number;     // 60 to 95
  waitSeconds: number;     // 10 to 120
  maxOccupancyPct: number; // 70 to 95 (default 85)
}

export type DemandBasis = 'forecast' | 'actual';

export const BASELINE_PARAMS: ScenarioParams = {
  demandPct: 0,
  ahtPct: 0,
  staffPct: 0,
  shrinkagePct: 25,
  targetSlPct: 80,
  waitSeconds: 20,
  maxOccupancyPct: 85,
};

export interface CalculatedInterval extends RawIntervalRecord {
  contacts: number;
  aht: number;
  scheduled: number;
  available: number;
  erlangs: number;
  waitProb: number;
  sl: number;
  asaSeconds: number | null; // null if unstable (available <= erlangs && erlangs > 0)
  occupancy: number | null;  // null if available === 0 && erlangs > 0
  requiredAvailable: number | null;
  requiredSlOnly: number | null;
  requiredOccOnly: number;
  requiredScheduled: number | null;
  gap: number | null;
  slBreach: boolean;
  occBreach: boolean;
  unstable: boolean;
  workloadHours: number;
  scheduledCost: number;
  extraCost: number | null;
}

export interface ScenarioSummary {
  totalContacts: number;
  totalWorkloadHours: number;
  weightedSl: number;
  weightedAsaSeconds: number | null;
  avgOccupancy: number;
  peakOccupancy: number;
  avgConcurrency: number;
  totalScheduledCost: number;
  totalExtraCost: number;
  unconvergedCount: number;
  slDeficitCount: number;
  occBreachOnlyCount: number;
  gapIntervalCount: number;
  unstableCount: number;
  peakGap: number;
  intervalCount: number;
}

export interface ForecastAccuracyMetrics {
  totalForecast: number;
  totalActual: number;
  volumeDelta: number;
  biasPct: number; // (Forecast - Actual) / Actual
  wapePct: number; // sum(|F - A|) / sum(A)
}

const INTERVAL_SECONDS = 1800; // 30-minute interval

/**
 * Numerically stable Erlang C waiting probability P(wait > 0).
 * Uses recursive Erlang B intermediate so high-volume queues do not overflow.
 */
export function erlangCWaitProb(load: number, agents: number): number {
  if (load <= 0) return 0;
  if (agents <= load) return 1;
  let b = 1;
  for (let i = 1; i <= agents; i++) {
    b = (load * b) / (i + load * b);
  }
  const rho = load / agents;
  return b / (1 - rho + rho * b);
}

/**
 * Modeled Erlang C Service Level: P(wait <= thresholdSeconds).
 */
export function erlangCServiceLevel(
  load: number,
  agents: number,
  ahtSeconds: number,
  thresholdSeconds: number
): number {
  if (load <= 0) return 1;
  if (agents <= load) return 0;
  const pWait = erlangCWaitProb(load, agents);
  return 1 - pWait * Math.exp((-(agents - load) * thresholdSeconds) / ahtSeconds);
}

/**
 * Average Speed of Answer (ASA) in seconds under Erlang C.
 * Returns null when queue is unstable (agents <= load and load > 0).
 */
export function erlangCAsa(
  load: number,
  agents: number,
  ahtSeconds: number
): number | null {
  if (load <= 0) return 0;
  if (agents <= load) return null;
  const pWait = erlangCWaitProb(load, agents);
  return (pWait * ahtSeconds) / (agents - load);
}

/**
 * Finds minimum integer available agents satisfying:
 *  (1) Service Level >= targetSL
 *  (2) Occupancy (load / agents) <= maxOccupancy
 */
export function requiredAvailableAgents(
  load: number,
  ahtSeconds: number,
  targetSl: number,
  thresholdSeconds: number,
  maxOccupancy: number
): { total: number | null; slOnly: number | null; occOnly: number } {
  if (load <= 0) {
    return { total: 0, slOnly: 0, occOnly: 0 };
  }

  const occOnly = Math.max(Math.floor(load) + 1, Math.ceil(load / maxOccupancy));
  const maxSearch = Math.max(2500, Math.ceil(load * 2.5) + 400);

  let slOnly: number | null = null;
  let total: number | null = null;

  for (let n = Math.floor(load) + 1; n <= maxSearch; n++) {
    if (slOnly === null && erlangCServiceLevel(load, n, ahtSeconds, thresholdSeconds) >= targetSl) {
      slOnly = n;
    }
    if (
      slOnly !== null &&
      n >= occOnly &&
      load / n <= maxOccupancy &&
      erlangCServiceLevel(load, n, ahtSeconds, thresholdSeconds) >= targetSl
    ) {
      total = n;
      break;
    }
  }

  return { total, slOnly, occOnly };
}

export function calculateIntervals(
  records: RawIntervalRecord[],
  params: ScenarioParams,
  isScenario: boolean,
  basis: DemandBasis = 'forecast'
): CalculatedInterval[] {
  return records.map((r) => {
    const baseContacts = basis === 'actual' ? r.actual_contacts : r.forecast_contacts;
    const contacts = baseContacts * (isScenario ? 1 + params.demandPct / 100 : 1);
    const aht = r.aht_seconds * (isScenario ? 1 + params.ahtPct / 100 : 1);
    const concurrency = Math.max(1, r.concurrency || 1);

    const shrinkage = isScenario ? params.shrinkagePct / 100 : r.shrinkage;
    const targetSl = (isScenario ? params.targetSlPct : BASELINE_PARAMS.targetSlPct) / 100;
    const waitSeconds = isScenario ? params.waitSeconds : BASELINE_PARAMS.waitSeconds;
    const maxOccupancy = (isScenario ? params.maxOccupancyPct : BASELINE_PARAMS.maxOccupancyPct) / 100;

    const scheduled = Math.max(
      0,
      Math.round(r.scheduled_agents * (isScenario ? 1 + params.staffPct / 100 : 1))
    );
    const available = Math.floor(scheduled * (1 - shrinkage));
    // Channel concurrency scales effective agent workload: A = (V * H) / (1800 * concurrency)
    const effectiveAht = aht / concurrency;
    const erlangs = (contacts * effectiveAht) / INTERVAL_SECONDS;

    const unstable = erlangs > 0 && available <= erlangs;
    const waitProb = erlangCWaitProb(erlangs, available);
    const sl = erlangCServiceLevel(erlangs, available, effectiveAht, waitSeconds);
    const asaSeconds = erlangCAsa(erlangs, available, effectiveAht);
    const occupancy =
      erlangs === 0 ? 0 : available > 0 ? Math.min(1, erlangs / available) : null;

    const req = requiredAvailableAgents(erlangs, effectiveAht, targetSl, waitSeconds, maxOccupancy);
    const requiredAvailable = req.total;
    const requiredScheduled =
      requiredAvailable === null ? null : Math.ceil(requiredAvailable / (1 - shrinkage));
    const gap = requiredAvailable === null ? null : Math.max(0, requiredAvailable - available);

    const slBreach = sl < targetSl;
    const occBreach =
      erlangs > 0 && (available === 0 || erlangs / available > maxOccupancy);

    const workloadHours = (contacts * effectiveAht) / 3600;
    const scheduledCost = scheduled * r.hourly_agent_cost * 0.5;
    const extraCost =
      requiredScheduled === null
        ? null
        : Math.max(0, requiredScheduled - scheduled) * r.hourly_agent_cost * 0.5;

    return {
      ...r,
      contacts,
      aht,
      scheduled,
      available,
      erlangs,
      waitProb,
      sl,
      asaSeconds,
      occupancy,
      requiredAvailable,
      requiredSlOnly: req.slOnly,
      requiredOccOnly: req.occOnly,
      requiredScheduled,
      gap,
      slBreach,
      occBreach,
      unstable,
      workloadHours,
      scheduledCost,
      extraCost,
    };
  });
}

export function summariseScenario(rows: CalculatedInterval[]): ScenarioSummary {
  const totalContacts = rows.reduce((sum, r) => sum + r.contacts, 0);
  const totalWorkloadHours = rows.reduce((sum, r) => sum + r.workloadHours, 0);
  const eligibleContacts = rows.reduce((sum, r) => sum + r.contacts * r.sl, 0);
  const weightedSl = totalContacts > 0 ? eligibleContacts / totalContacts : 1;

  const hasUnstable = rows.some((r) => r.unstable);
  const weightedAsaSeconds = hasUnstable
    ? null
    : totalContacts > 0
      ? rows.reduce((sum, r) => sum + r.contacts * (r.asaSeconds ?? 0), 0) / totalContacts
      : 0;

  const totalErlangs = rows.reduce((sum, r) => sum + r.erlangs, 0);
  const totalAvail = rows.reduce((sum, r) => sum + r.available, 0);
  const avgOccupancy = totalAvail > 0 ? Math.min(1, totalErlangs / totalAvail) : totalErlangs > 0 ? 1 : 0;
  const peakOccupancy = rows.reduce(
    (max, r) => Math.max(max, r.occupancy === null ? 1 : r.occupancy),
    0
  );
  const avgConcurrency =
    rows.length > 0 ? rows.reduce((sum, r) => sum + r.concurrency, 0) / rows.length : 1;

  const totalScheduledCost = rows.reduce((sum, r) => sum + r.scheduledCost, 0);
  const unconvergedCount = rows.filter((r) => r.extraCost === null).length;
  const totalExtraCost = rows.reduce((sum, r) => sum + (r.extraCost ?? 0), 0);

  const slDeficitCount = rows.filter((r) => r.slBreach).length;
  const occBreachOnlyCount = rows.filter((r) => !r.slBreach && r.occBreach).length;
  const gapIntervalCount = rows.filter((r) => (r.gap ?? 0) > 0 || r.gap === null).length;
  const unstableCount = rows.filter((r) => r.unstable).length;
  const peakGap = rows.reduce((max, r) => Math.max(max, r.gap ?? 0), 0);

  return {
    totalContacts,
    totalWorkloadHours,
    weightedSl,
    weightedAsaSeconds,
    avgOccupancy,
    peakOccupancy,
    avgConcurrency,
    totalScheduledCost,
    totalExtraCost,
    unconvergedCount,
    slDeficitCount,
    occBreachOnlyCount,
    gapIntervalCount,
    unstableCount,
    peakGap,
    intervalCount: rows.length,
  };
}

export function computeForecastAccuracy(rows: RawIntervalRecord[]): ForecastAccuracyMetrics {
  const totalForecast = rows.reduce((sum, r) => sum + r.forecast_contacts, 0);
  const totalActual = rows.reduce((sum, r) => sum + r.actual_contacts, 0);
  const absError = rows.reduce((sum, r) => sum + Math.abs(r.forecast_contacts - r.actual_contacts), 0);

  return {
    totalForecast,
    totalActual,
    volumeDelta: totalForecast - totalActual,
    biasPct: totalActual > 0 ? ((totalForecast - totalActual) / totalActual) * 100 : 0,
    wapePct: totalActual > 0 ? (absError / totalActual) * 100 : 0,
  };
}

export function formatNumber(val: number | null | undefined, decimals = 0): string {
  if (val === null || val === undefined || !Number.isFinite(val)) return '-';
  return val.toLocaleString('en-US', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });
}

export function formatSigned(val: number, decimals = 1, suffix = ''): string {
  if (!Number.isFinite(val)) return '-';
  const sign = val > 0 ? '+' : val < 0 ? '-' : '';
  return `${sign}${formatNumber(Math.abs(val), decimals)}${suffix}`;
}
