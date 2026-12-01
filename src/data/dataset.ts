import type { RawIntervalRecord } from '../lib/erlang';

export interface CompactDataset {
  dates: string[];
  regions: string[];
  queues: string[];
  intervals: string[];
  regionCost: Record<string, number>;
  defaultShrinkage: number;
  rows: [number, number, number, number, number][]; // [forecast, actual, aht, scheduled, isIncident]
}

export interface LoadedDataset {
  dates: string[];
  datesDescending: string[];
  regions: string[];
  queues: string[];
  intervals: string[];
  incidentDates: string[];
  totalRecords: number;
  getQueueDay: (date: string, region: string, queue: string) => RawIntervalRecord[];
  hasIncidentOnDate: (date: string, region: string, queue: string) => boolean;
}

export async function loadSupportOpsDataset(): Promise<LoadedDataset> {
  const res = await fetch('/data/supportops-data.json');
  if (!res.ok) {
    throw new Error(`Failed to load dataset (HTTP ${res.status})`);
  }
  const compact: CompactDataset = await res.json();

  const { dates, regions, queues, intervals, regionCost, defaultShrinkage, rows } = compact;
  const dateIndex = new Map<string, number>(dates.map((d, i) => [d, i]));
  const regionIndex = new Map<string, number>(regions.map((r, i) => [r, i]));
  const queueIndex = new Map<string, number>(queues.map((q, i) => [q, i]));

  const R = regions.length;
  const Q = queues.length;
  const I = intervals.length;

  const incidentDateSet = new Set<string>();
  for (let dIdx = 0; dIdx < dates.length; dIdx++) {
    for (let rIdx = 0; rIdx < R; rIdx++) {
      for (let qIdx = 0; qIdx < Q; qIdx++) {
        const start = ((dIdx * R + rIdx) * Q + qIdx) * I;
        for (let iIdx = 0; iIdx < I; iIdx++) {
          if (rows[start + iIdx][4] === 1) {
            incidentDateSet.add(dates[dIdx]);
            break;
          }
        }
      }
    }
  }

  const getQueueDay = (date: string, region: string, queue: string): RawIntervalRecord[] => {
    const dIdx = dateIndex.get(date);
    const rIdx = regionIndex.get(region);
    const qIdx = queueIndex.get(queue);
    if (dIdx === undefined || rIdx === undefined || qIdx === undefined) return [];

    const start = ((dIdx * R + rIdx) * Q + qIdx) * I;
    const hourlyCost = regionCost[region] ?? 42;
    const result: RawIntervalRecord[] = [];

    for (let iIdx = 0; iIdx < I; iIdx++) {
      const [forecast_contacts, actual_contacts, aht_seconds, scheduled_agents, isIncident] =
        rows[start + iIdx];
      result.push({
        date,
        region,
        queue,
        interval: intervals[iIdx],
        forecast_contacts,
        actual_contacts,
        aht_seconds,
        scheduled_agents,
        shrinkage: defaultShrinkage,
        hourly_agent_cost: hourlyCost,
        event: isIncident === 1 ? 'Technical incident' : 'Regular',
      });
    }
    return result;
  };

  const hasIncidentOnDate = (date: string, region: string, queue: string): boolean => {
    const dayRows = getQueueDay(date, region, queue);
    return dayRows.some((r) => r.event === 'Technical incident');
  };

  return {
    dates,
    datesDescending: [...dates].reverse(),
    regions,
    queues,
    intervals,
    incidentDates: [...incidentDateSet].sort(),
    totalRecords: rows.length,
    getQueueDay,
    hasIncidentOnDate,
  };
}
