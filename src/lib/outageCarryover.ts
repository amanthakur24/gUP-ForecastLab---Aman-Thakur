import type { RawIntervalRecord } from './erlang';
import { erlangCServiceLevel } from './erlang';

export interface OutageScenarioInputs {
  outageStartIdx: number;      // 0..12 (index into 16 intervals)
  durationIntervals: number;   // 1..8 half-hour intervals (0.5h to 4h)
  volumeSpikePct: number;      // 20..220% spike during outage
  ahtInflationPct: number;     // 0..60% AHT increase during outage
  abandonmentRatePct: number;  // 5..45% of excess backlog abandons per interval
  otExtraAgents: number;       // 0..14 emergency available agents added during response
  mobilizationLagIntervals: number; // 0..4 intervals after outage starts before OT arrives
  deflectionPct: number;       // 0..45% of outage spike deflected via status banner / AI
  targetSlPct: number;         // e.g. 80%
  waitSeconds: number;         // e.g. 20s
}

export const DEFAULT_OUTAGE_INPUTS: OutageScenarioInputs = {
  outageStartIdx: 4,           // 10:00
  durationIntervals: 4,        // 2.0 hours (10:00-12:00)
  volumeSpikePct: 110,
  ahtInflationPct: 25,
  abandonmentRatePct: 18,
  otExtraAgents: 0,
  mobilizationLagIntervals: 1,
  deflectionPct: 0,
  targetSlPct: 80,
  waitSeconds: 20,
};

export interface OutageIntervalRow {
  interval: string;
  index: number;
  inOutage: boolean;
  otActive: boolean;
  baseContacts: number;
  newArrivals: number;
  deflectedContacts: number;
  incomingBacklog: number;
  totalDemand: number;
  effectiveAhtSec: number;
  availableAgents: number;
  capacityContacts: number;
  servedContacts: number;
  abandonedContacts: number;
  endingBacklog: number;
  naiveErlangSl: number;
  carryoverEffectiveSl: number;
  otCostUsd: number;
}

export interface OutageSummary {
  rows: OutageIntervalRow[];
  totalNewArrivals: number;
  totalDeflected: number;
  totalServed: number;
  totalAbandoned: number;
  abandonmentSharePct: number;
  peakBacklog: number;
  endingBacklogAtClose: number;
  recoveryInterval: string | null; // First interval after outage end where backlog clears (< 1)
  recoveryHoursAfterOutageEnd: number | null;
  naiveWeightedSl: number;
  effectiveWeightedSl: number;
  hiddenSlPenaltyPp: number; // Naive SL minus Carryover SL
  totalOtCostUsd: number;
  intervalsBelowTarget: number;
}

const INTERVAL_SECONDS = 1800;
const SURGE_MAX_UTILIZATION = 0.94; // Under outage pressure, agents sustain ~94% max throughput
const OT_PREMIUM_MULTIPLIER = 1.5;

export function simulateOutageCarryover(
  records: RawIntervalRecord[],
  inputs: OutageScenarioInputs
): OutageSummary {
  const outageEndIdx = inputs.outageStartIdx + inputs.durationIntervals; // exclusive
  const otStartIdx = inputs.outageStartIdx + inputs.mobilizationLagIntervals;
  const targetSl = inputs.targetSlPct / 100;
  const abandFrac = inputs.abandonmentRatePct / 100;

  let carryBacklog = 0;
  const rows: OutageIntervalRow[] = [];

  for (let i = 0; i < records.length; i++) {
    const r = records[i];
    const inOutage = i >= inputs.outageStartIdx && i < outageEndIdx;

    // Outage adds spike arrivals; deflection banner trims only the surge increment
    const rawSpike = inOutage ? r.forecast_contacts * (inputs.volumeSpikePct / 100) : 0;
    const deflectedContacts = rawSpike * (inputs.deflectionPct / 100);
    const newArrivals = r.forecast_contacts + (rawSpike - deflectedContacts);

    // Outage AHT inflation decays smoothly for 1 interval after outage ends
    const postOutageTail = !inOutage && i === outageEndIdx ? 0.4 : 0;
    const effectiveAhtSec =
      r.aht_seconds * (1 + (inOutage ? 1 : postOutageTail) * (inputs.ahtInflationPct / 100));

    const baseAvail = Math.floor(r.scheduled_agents * (1 - r.shrinkage));
    // OT activates once mobilized and stays active while in outage or while backlog remains
    const otActive = inputs.otExtraAgents > 0 && i >= otStartIdx && (inOutage || carryBacklog >= 1);
    const otAvail = otActive ? inputs.otExtraAgents : 0;
    const availableAgents = baseAvail + otAvail;

    const incomingBacklog = carryBacklog;
    const totalDemand = newArrivals + incomingBacklog;

    const concurrency = r.concurrency && r.concurrency > 0 ? r.concurrency : 1;
    const effAhtPerAgent = effectiveAhtSec / concurrency;

    // Physical throughput ceiling in 30 minutes (accounting for channel concurrency)
    const capacityContacts = (availableAgents * INTERVAL_SECONDS * SURGE_MAX_UTILIZATION) / effAhtPerAgent;
    const servedContacts = Math.min(totalDemand, capacityContacts);
    const excessUnserved = Math.max(0, totalDemand - servedContacts);

    const abandonedContacts = excessUnserved * abandFrac;
    const endingBacklog = Math.max(0, excessUnserved - abandonedContacts);

    // 1. Naive memoryless Erlang C (ignores incoming backlog)
    const naiveErlangs = (newArrivals * effAhtPerAgent) / INTERVAL_SECONDS;
    const naiveErlangSl = erlangCServiceLevel(naiveErlangs, availableAgents, effAhtPerAgent, inputs.waitSeconds);

    // 2. Carryover-adjusted effective SL (accounts for backlog occupying agents + abandoned contacts failing SL)
    const effectiveErlangs = (totalDemand * effAhtPerAgent) / INTERVAL_SECONDS;
    let carryoverEffectiveSl = erlangCServiceLevel(
      effectiveErlangs,
      availableAgents,
      effAhtPerAgent,
      inputs.waitSeconds
    );
    // If backlog exists at start or end of interval, contacts queued behind backlog wait > threshold
    if (totalDemand > 0 && (incomingBacklog > 0.5 || endingBacklog > 0.5)) {
      const backlogDrag = Math.max(0, 1 - (incomingBacklog + abandonedContacts) / totalDemand);
      carryoverEffectiveSl = Math.min(carryoverEffectiveSl, backlogDrag * 0.85);
    }

    const otScheduledEquiv = otAvail > 0 ? Math.ceil(otAvail / (1 - r.shrinkage)) : 0;
    const otCostUsd = otScheduledEquiv * r.hourly_agent_cost * OT_PREMIUM_MULTIPLIER * 0.5;

    rows.push({
      interval: r.interval,
      index: i,
      inOutage,
      otActive,
      baseContacts: r.forecast_contacts,
      newArrivals,
      deflectedContacts,
      incomingBacklog,
      totalDemand,
      effectiveAhtSec,
      availableAgents,
      capacityContacts,
      servedContacts,
      abandonedContacts,
      endingBacklog,
      naiveErlangSl,
      carryoverEffectiveSl,
      otCostUsd,
    });

    carryBacklog = endingBacklog;
  }

  // Find exact recovery interval (first interval >= outageEndIdx where endingBacklog < 1)
  let recoveryIdx: number | null = null;
  for (let i = Math.min(outageEndIdx, rows.length - 1); i < rows.length; i++) {
    if (rows[i].endingBacklog < 1) {
      recoveryIdx = i;
      break;
    }
  }

  const totalNewArrivals = rows.reduce((s, r) => s + r.newArrivals, 0);
  const totalDeflected = rows.reduce((s, r) => s + r.deflectedContacts, 0);
  const totalServed = rows.reduce((s, r) => s + r.servedContacts, 0);
  const totalAbandoned = rows.reduce((s, r) => s + r.abandonedContacts, 0);
  const peakBacklog = rows.reduce((m, r) => Math.max(m, r.endingBacklog, r.incomingBacklog), 0);
  const endingBacklogAtClose = rows.length > 0 ? rows[rows.length - 1].endingBacklog : 0;

  const naiveWeightedSl =
    totalNewArrivals > 0
      ? rows.reduce((s, r) => s + r.newArrivals * r.naiveErlangSl, 0) / totalNewArrivals
      : 1;
  const effectiveWeightedSl =
    totalNewArrivals > 0
      ? rows.reduce((s, r) => s + r.newArrivals * r.carryoverEffectiveSl, 0) / totalNewArrivals
      : 1;

  return {
    rows,
    totalNewArrivals,
    totalDeflected,
    totalServed,
    totalAbandoned,
    abandonmentSharePct: totalNewArrivals > 0 ? (totalAbandoned / totalNewArrivals) * 100 : 0,
    peakBacklog,
    endingBacklogAtClose,
    recoveryInterval: recoveryIdx !== null ? rows[recoveryIdx].interval : null,
    recoveryHoursAfterOutageEnd:
      recoveryIdx !== null ? Math.max(0, (recoveryIdx - outageEndIdx + 1) * 0.5) : null,
    naiveWeightedSl,
    effectiveWeightedSl,
    hiddenSlPenaltyPp: (naiveWeightedSl - effectiveWeightedSl) * 100,
    totalOtCostUsd: rows.reduce((s, r) => s + r.otCostUsd, 0),
    intervalsBelowTarget: rows.filter((r) => r.carryoverEffectiveSl < targetSl).length,
  };
}
