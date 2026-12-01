import type { RawIntervalRecord } from './erlang';
import { erlangCServiceLevel } from './erlang';

export interface FrontierInputs {
  demandStressPct: number;      // -20% to +50%
  shrinkagePct: number;         // 10% to 40%
  targetSlPct: number;          // 70% to 90%
  waitSeconds: number;          // 20s
  otPremiumMultiplier: number;  // 1.25x to 2.0x for staffing above baseline
  slaPenaltyPerPpUsd: number;   // Contractual vendor penalty $ per percentage point below Target SL
  includeIndirectFriction: boolean; // Toggle indirect re-contact / CSAT friction cost ($2.50/delayed contact)
  indirectCostPerDelayedUsd: number;
}

export const DEFAULT_FRONTIER_INPUTS: FrontierInputs = {
  demandStressPct: 10,
  shrinkagePct: 25,
  targetSlPct: 80,
  waitSeconds: 20,
  otPremiumMultiplier: 1.5,
  slaPenaltyPerPpUsd: 180,
  includeIndirectFriction: true,
  indirectCostPerDelayedUsd: 2.5,
};

export interface FrontierPoint {
  staffShiftPct: number;        // -30% to +30% in 3% steps
  totalScheduledFteHours: number;
  avgScheduledAgents: number;
  weightedSl: number;           // 0..1
  slGapPp: number;              // max(0, target - achieved) in percentage points
  unstableIntervals: number;
  straightTimeCost: number;
  overtimePremiumCost: number;
  totalLaborCost: number;
  slaPenaltyCost: number;
  indirectFrictionCost: number;
  totalEconomicCost: number;
  delayedContacts: number;
}

export interface FrontierResult {
  points: FrontierPoint[];
  optimalPoint: FrontierPoint;
  baselinePoint: FrontierPoint;
  financeCutPoint: FrontierPoint; // -9% staffing (closest step to -8%/-10% Finance cut)
}

const INTERVAL_SECONDS = 1800;

export function computeCostSlaFrontier(
  records: RawIntervalRecord[],
  inputs: FrontierInputs
): FrontierResult {
  const demandMult = 1 + inputs.demandStressPct / 100;
  const shrinkFrac = inputs.shrinkagePct / 100;
  const targetSl = inputs.targetSlPct / 100;

  // Sweep from -30% to +30% in 3% increments (21 clean operating points including 0%)
  const shifts: number[] = [];
  for (let s = -30; s <= 30; s += 3) {
    shifts.push(s);
  }

  const points: FrontierPoint[] = shifts.map((staffShiftPct) => {
    const staffMult = 1 + staffShiftPct / 100;

    let totalContacts = 0;
    let eligibleContacts = 0;
    let delayedContacts = 0;
    let totalScheduledFteHours = 0;
    let totalSchedSum = 0;
    let straightTimeCost = 0;
    let overtimePremiumCost = 0;
    let unstableIntervals = 0;

    for (const r of records) {
      const concurrency = r.concurrency && r.concurrency > 0 ? r.concurrency : 1;
      const v = r.forecast_contacts * demandMult;
      const effH = r.aht_seconds / concurrency;
      const a = (v * effH) / INTERVAL_SECONDS;

      const baseSched = r.scheduled_agents;
      const sched = Math.max(1, Math.round(baseSched * staffMult));
      const avail = Math.floor(sched * (1 - shrinkFrac));

      if (a > 0 && avail <= a) unstableIntervals++;
      const sl = erlangCServiceLevel(a, avail, effH, inputs.waitSeconds);

      totalContacts += v;
      eligibleContacts += v * sl;
      delayedContacts += v * (1 - sl);
      totalScheduledFteHours += sched * 0.5;
      totalSchedSum += sched;

      const regularSched = Math.min(sched, baseSched);
      const otSched = Math.max(0, sched - baseSched);
      straightTimeCost += regularSched * r.hourly_agent_cost * 0.5;
      overtimePremiumCost += otSched * r.hourly_agent_cost * inputs.otPremiumMultiplier * 0.5;
    }

    const weightedSl = totalContacts > 0 ? eligibleContacts / totalContacts : 1;
    const slGapPp = Math.max(0, (targetSl - weightedSl) * 100);
    // Progressive quadratic penalty component for severe breaches (>10pp below target)
    const severePenalty = slGapPp > 10 ? (slGapPp - 10) * inputs.slaPenaltyPerPpUsd * 0.65 : 0;
    const slaPenaltyCost = slGapPp * inputs.slaPenaltyPerPpUsd + severePenalty;
    const indirectFrictionCost = inputs.includeIndirectFriction
      ? delayedContacts * inputs.indirectCostPerDelayedUsd
      : 0;

    const totalLaborCost = straightTimeCost + overtimePremiumCost;
    const totalEconomicCost = totalLaborCost + slaPenaltyCost + indirectFrictionCost;

    return {
      staffShiftPct,
      totalScheduledFteHours,
      avgScheduledAgents: records.length > 0 ? totalSchedSum / records.length : 0,
      weightedSl,
      slGapPp,
      unstableIntervals,
      straightTimeCost,
      overtimePremiumCost,
      totalLaborCost,
      slaPenaltyCost,
      indirectFrictionCost,
      totalEconomicCost,
      delayedContacts,
    };
  });

  let optimalPoint = points[0];
  for (const pt of points) {
    if (pt.totalEconomicCost < optimalPoint.totalEconomicCost) {
      optimalPoint = pt;
    }
  }

  const baselinePoint = points.find((p) => p.staffShiftPct === 0) ?? points[Math.floor(points.length / 2)];
  const financeCutPoint = points.find((p) => p.staffShiftPct === -9) ?? points[0];

  return {
    points,
    optimalPoint,
    baselinePoint,
    financeCutPoint,
  };
}
