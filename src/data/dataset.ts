import type { RawIntervalRecord } from '../lib/erlang';

export interface ProductMeta {
  id: string;
  name: string;
  shortName: string;
  category: string;
  volumeShare: number;   // Sum across 4 products = 1.0
  ahtFactor: number;     // Relative handle time multiplier
  costMultiplier: number; // Skill tier rate multiplier
  color: string;
  description: string;
}

export interface ChannelMeta {
  id: string;
  name: string;
  volumeShare: number;   // Base share across 4 channels = 1.0
  concurrency: number;   // Simultaneous contacts handled per agent
  ahtFactor: number;     // Session duration multiplier vs Phone
  defaultWaitSec: number;
  color: string;
  description: string;
}

export const ALL_PRODUCTS_ID = 'All Products';
export const ALL_CHANNELS_ID = 'All Channels';

export const GOOGLE_PRODUCTS: ProductMeta[] = [
  {
    id: 'Google Workspace',
    name: 'Google Workspace',
    shortName: 'Workspace',
    category: 'B2B Productivity',
    volumeShare: 0.27,
    ahtFactor: 1.12,
    costMultiplier: 1.04,
    color: '#4285F4',
    description: 'Gmail, Drive, Docs, and Meet admin support with strong weekday business peaks.',
  },
  {
    id: 'Google Cloud',
    name: 'Google Cloud',
    shortName: 'Cloud',
    category: 'Enterprise Infrastructure',
    volumeShare: 0.19,
    ahtFactor: 1.28,
    costMultiplier: 1.18,
    color: '#EA4335',
    description: 'Complex enterprise cloud cases with longer handle times and strict SLA tiers.',
  },
  {
    id: 'Google Ads',
    name: 'Google Ads',
    shortName: 'Ads',
    category: 'Advertiser Support',
    volumeShare: 0.26,
    ahtFactor: 1.02,
    costMultiplier: 1.0,
    color: '#F9AB00',
    description: 'High billing and campaign setup volume with strong Q4 seasonal lift.',
  },
  {
    id: 'Google Play & Pixel',
    name: 'Google Play & Pixel',
    shortName: 'Play & Pixel',
    category: 'Consumer & Hardware',
    volumeShare: 0.28,
    ahtFactor: 0.86,
    costMultiplier: 0.92,
    color: '#34A853',
    description: 'High-volume consumer apps and device troubleshooting with faster resolution.',
  },
];

export const SUPPORT_CHANNELS: ChannelMeta[] = [
  {
    id: 'Phone',
    name: 'Phone',
    volumeShare: 0.30,
    concurrency: 1.0,
    ahtFactor: 1.0,
    defaultWaitSec: 20,
    color: '#4285F4',
    description: 'Live voice support. One agent handles one caller at a time (1.0x concurrency).',
  },
  {
    id: 'Live Chat',
    name: 'Live Chat',
    volumeShare: 0.32,
    concurrency: 2.2,
    ahtFactor: 1.16,
    defaultWaitSec: 45,
    color: '#34A853',
    description: 'Real-time messaging where one agent handles about 2.2 chats at once.',
  },
  {
    id: 'Email',
    name: 'Email',
    volumeShare: 0.21,
    concurrency: 1.35,
    ahtFactor: 0.90,
    defaultWaitSec: 120,
    color: '#F9AB00',
    description: 'Written case support with flexible queue batching (1.35x effective throughput).',
  },
  {
    id: 'In-App Support',
    name: 'In-App Support',
    volumeShare: 0.17,
    concurrency: 1.8,
    ahtFactor: 0.78,
    defaultWaitSec: 30,
    color: '#EA4335',
    description: 'Guided help inside the product with pre-filled diagnostics (1.8x concurrency).',
  },
];

// Product-specific channel preference weights (normalized per product so each product has realistic channel mix)
const PRODUCT_CHANNEL_AFFINITY: Record<string, Record<string, number>> = {
  'Google Workspace': { Phone: 0.28, 'Live Chat': 0.34, Email: 0.24, 'In-App Support': 0.14 },
  'Google Cloud': { Phone: 0.34, 'Live Chat': 0.24, Email: 0.30, 'In-App Support': 0.12 },
  'Google Ads': { Phone: 0.33, 'Live Chat': 0.35, Email: 0.18, 'In-App Support': 0.14 },
  'Google Play & Pixel': { Phone: 0.22, 'Live Chat': 0.33, Email: 0.16, 'In-App Support': 0.29 },
};

// Product-specific queue weights (e.g., Cloud skews Technical, Ads skews Billing)
const PRODUCT_QUEUE_AFFINITY: Record<string, Record<string, number>> = {
  'Google Workspace': { 'Account access': 1.12, Billing: 0.92, Technical: 1.02 },
  'Google Cloud': { 'Account access': 0.74, Billing: 0.88, Technical: 1.38 },
  'Google Ads': { 'Account access': 1.05, Billing: 1.24, Technical: 0.78 },
  'Google Play & Pixel': { 'Account access': 1.09, Billing: 0.96, Technical: 0.88 },
};

export interface ChannelBreakdownItem {
  channel: ChannelMeta;
  forecastContacts: number;
  actualContacts: number;
  sharePct: number;
  avgAhtSec: number;
  effectiveWorkloadHours: number;
}

export interface ProductBreakdownItem {
  product: ProductMeta;
  forecastContacts: number;
  actualContacts: number;
  sharePct: number;
  avgAhtSec: number;
  estimatedDailyCost: number;
}

export interface CompactDataset {
  dates: string[];
  regions: string[];
  queues: string[];
  intervals: string[];
  products?: string[];
  channels?: string[];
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
  products: ProductMeta[];
  channels: ChannelMeta[];
  incidentDates: string[];
  latestDate: string;
  firstDate: string;
  latestIncidentDate: string;
  dayCount: number;
  baseRecords: number;
  totalGranularSlices: number;
  getQueueDay: (
    date: string,
    region: string,
    queue: string,
    product?: string,
    channel?: string
  ) => RawIntervalRecord[];
  getChannelBreakdown: (
    date: string,
    region: string,
    queue: string,
    product: string
  ) => ChannelBreakdownItem[];
  getProductBreakdown: (
    date: string,
    region: string,
    queue: string,
    channel: string
  ) => ProductBreakdownItem[];
  hasIncidentOnDate: (date: string, region: string, queue: string) => boolean;
}

function getLocalTodayIso(): string {
  const now = new Date();
  const yyyy = now.getFullYear();
  const mm = String(now.getMonth() + 1).padStart(2, '0');
  const dd = String(now.getDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
}

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function extendThroughTodayIfNeeded(compact: CompactDataset): CompactDataset {
  const todayIso = getLocalTodayIso();
  const lastStatic = compact.dates[compact.dates.length - 1];
  if (!lastStatic || todayIso <= lastStatic) {
    return compact;
  }

  const { regions, queues, intervals } = compact;
  const R = regions.length;
  const Q = queues.length;
  const I = intervals.length;

  const dates = [...compact.dates];
  const rows = [...compact.rows];

  const dowPools: Record<number, number[]> = { 0: [], 1: [], 2: [], 3: [], 4: [], 5: [], 6: [] };
  const sampleStart = Math.max(0, compact.dates.length - 35);
  for (let di = sampleStart; di < compact.dates.length; di++) {
    const dow = new Date(`${compact.dates[di]}T12:00:00Z`).getUTCDay();
    dowPools[dow].push(di);
  }

  const cur = new Date(`${lastStatic}T12:00:00Z`);
  cur.setUTCDate(cur.getUTCDate() + 1);
  const end = new Date(`${todayIso}T12:00:00Z`);

  let added = 0;
  while (cur <= end && added < 365) {
    const iso = cur.toISOString().slice(0, 10);
    const dow = cur.getUTCDay();
    const rng = mulberry32(20261202 + added * 6151);
    const pool = dowPools[dow].length > 0 ? dowPools[dow] : [compact.dates.length - 1];
    const tplDayIdx = pool[Math.floor(rng() * pool.length)];

    dates.push(iso);

    for (let rIdx = 0; rIdx < R; rIdx++) {
      for (let qIdx = 0; qIdx < Q; qIdx++) {
        const tplStart = ((tplDayIdx * R + rIdx) * Q + qIdx) * I;
        for (let iIdx = 0; iIdx < I; iIdx++) {
          const [tFc, tAct, tAht, tSched] = compact.rows[tplStart + iIdx];
          const fc = Math.max(4, Math.round(tFc * (0.96 + rng() * 0.08)));
          const aht = Math.round(tAht * (0.97 + rng() * 0.06));
          const ratio = tFc > 0 ? tAct / tFc : 1;
          const act = Math.max(3, Math.round(fc * (0.5 * ratio + 0.5 * (0.92 + rng() * 0.16))));
          const sched = Math.max(4, Math.round(tSched + (rng() > 0.85 ? 1 : rng() < 0.15 ? -1 : 0)));
          rows.push([fc, act, aht, sched, 0]);
        }
      }
    }

    cur.setUTCDate(cur.getUTCDate() + 1);
    added++;
  }

  return { ...compact, dates, rows };
}

/**
 * Deterministic cell generator for a single (Product x Channel) slice from a base interval row.
 * Scale factor 3.6x represents multi-product enterprise pool so individual Product+Channel slices
 * maintain realistic contact counts and staffing numbers.
 */
function buildSingleProductChannelSlice(
  baseRow: [number, number, number, number, number],
  date: string,
  region: string,
  queue: string,
  interval: string,
  baseHourlyCost: number,
  shrinkage: number,
  product: ProductMeta,
  channel: ChannelMeta
): RawIntervalRecord {
  const [baseFc, baseAct, baseAht, baseSched, isIncident] = baseRow;
  const MULTI_PRODUCT_POOL_SCALE = 3.2;

  // Compute normalized product weight for this queue
  const rawProdWeights = GOOGLE_PRODUCTS.map(
    (p) => p.volumeShare * (PRODUCT_QUEUE_AFFINITY[p.id]?.[queue] ?? 1)
  );
  const sumProdWeight = rawProdWeights.reduce((a, b) => a + b, 0);
  const prodIdx = GOOGLE_PRODUCTS.findIndex((p) => p.id === product.id);
  const normProdWeight = rawProdWeights[prodIdx] / (sumProdWeight || 1);

  const chanWeight = PRODUCT_CHANNEL_AFFINITY[product.id]?.[channel.id] ?? channel.volumeShare;

  // Deterministic micro-variance per product+channel+interval
  const hash =
    date.charCodeAt(date.length - 1) * 31 +
    interval.charCodeAt(1) * 17 +
    prodIdx * 13 +
    SUPPORT_CHANNELS.findIndex((c) => c.id === channel.id) * 7;
  const microWave = 0.95 + ((hash % 11) / 100);

  const sliceMult = MULTI_PRODUCT_POOL_SCALE * normProdWeight * chanWeight * microWave;

  const forecast_contacts = Math.max(2, Math.round(baseFc * sliceMult));
  const actual_contacts = Math.max(2, Math.round(baseAct * sliceMult));
  const aht_seconds = Math.round(baseAht * product.ahtFactor * channel.ahtFactor);

  // Halfin-Whitt square-root staffing calibration so each slice starts near ~84-89% baseline SL
  const sliceEffErlangs = (forecast_contacts * (aht_seconds / channel.concurrency)) / 1800;
  const targetAvail = Math.max(
    2,
    Math.ceil(sliceEffErlangs + 1.05 * Math.sqrt(Math.max(0.5, sliceEffErlangs)) + 0.5)
  );
  const scheduled_agents = Math.max(3, Math.ceil(targetAvail / (1 - shrinkage)));

  return {
    date,
    region,
    queue,
    product: product.id,
    channel: channel.id,
    concurrency: channel.concurrency,
    interval,
    forecast_contacts,
    actual_contacts,
    aht_seconds,
    scheduled_agents,
    shrinkage,
    hourly_agent_cost: Math.round(baseHourlyCost * product.costMultiplier),
    event: isIncident === 1 ? 'Technical incident' : 'Regular',
  };
}

export async function loadSupportOpsDataset(): Promise<LoadedDataset> {
  const res = await fetch('/data/supportops-data.json');
  if (!res.ok) {
    throw new Error(`Failed to load dataset (HTTP ${res.status})`);
  }
  const rawCompact: CompactDataset = await res.json();
  const compact = extendThroughTodayIfNeeded(rawCompact);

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

  const sortedIncidents = [...incidentDateSet].sort();

  const getRawDayRows = (date: string, region: string, queue: string) => {
    const dIdx = dateIndex.get(date);
    const rIdx = regionIndex.get(region);
    const qIdx = queueIndex.get(queue);
    if (dIdx === undefined || rIdx === undefined || qIdx === undefined) return null;
    const start = ((dIdx * R + rIdx) * Q + qIdx) * I;
    return {
      start,
      hourlyCost: regionCost[region] ?? 42,
    };
  };

  const getQueueDay = (
    date: string,
    region: string,
    queue: string,
    product = ALL_PRODUCTS_ID,
    channel = ALL_CHANNELS_ID
  ): RawIntervalRecord[] => {
    const lookup = getRawDayRows(date, region, queue);
    if (!lookup) return [];

    const selectedProducts =
      product === ALL_PRODUCTS_ID
        ? GOOGLE_PRODUCTS
        : GOOGLE_PRODUCTS.filter((p) => p.id === product);
    const selectedChannels =
      channel === ALL_CHANNELS_ID
        ? SUPPORT_CHANNELS
        : SUPPORT_CHANNELS.filter((c) => c.id === channel);

    const result: RawIntervalRecord[] = [];

    for (let iIdx = 0; iIdx < I; iIdx++) {
      const baseRow = rows[lookup.start + iIdx];
      const interval = intervals[iIdx];

      if (selectedProducts.length === 1 && selectedChannels.length === 1) {
        result.push(
          buildSingleProductChannelSlice(
            baseRow,
            date,
            region,
            queue,
            interval,
            lookup.hourlyCost,
            defaultShrinkage,
            selectedProducts[0],
            selectedChannels[0]
          )
        );
        continue;
      }

      // Aggregate exact additive slices across selected products and channels
      let fcSum = 0;
      let actSum = 0;
      let weightedAhtNum = 0;
      let weightedEffAhtNum = 0;
      let schedSum = 0;
      let costNum = 0;
      let isInc = false;

      for (const p of selectedProducts) {
        for (const c of selectedChannels) {
          const s = buildSingleProductChannelSlice(
            baseRow,
            date,
            region,
            queue,
            interval,
            lookup.hourlyCost,
            defaultShrinkage,
            p,
            c
          );
          fcSum += s.forecast_contacts;
          actSum += s.actual_contacts;
          weightedAhtNum += s.forecast_contacts * s.aht_seconds;
          weightedEffAhtNum += s.forecast_contacts * (s.aht_seconds / s.concurrency);
          schedSum += s.scheduled_agents;
          costNum += s.scheduled_agents * s.hourly_agent_cost;
          if (s.event === 'Technical incident') isInc = true;
        }
      }

      const avgAht = fcSum > 0 ? weightedAhtNum / fcSum : baseRow[2];
      const effConcurrency =
        weightedEffAhtNum > 0 ? weightedAhtNum / weightedEffAhtNum : 1;
      // Square-root staffing law on pooled workload keeps baseline SL realistic (~84-89%) across pooled slices
      const pooledEffErlangs = (fcSum * (avgAht / effConcurrency)) / 1800;
      const pooledTargetAvail = Math.max(
        3,
        Math.ceil(pooledEffErlangs / 0.86 + 0.55 * Math.sqrt(Math.max(1, pooledEffErlangs)))
      );
      const pooledSched = Math.max(4, Math.ceil(pooledTargetAvail / (1 - defaultShrinkage)));

      result.push({
        date,
        region,
        queue,
        product,
        channel,
        concurrency: Number(effConcurrency.toFixed(2)),
        interval,
        forecast_contacts: fcSum,
        actual_contacts: actSum,
        aht_seconds: Math.round(avgAht),
        scheduled_agents: pooledSched,
        shrinkage: defaultShrinkage,
        hourly_agent_cost: schedSum > 0 ? Math.round(costNum / schedSum) : lookup.hourlyCost,
        event: isInc ? 'Technical incident' : 'Regular',
      });
    }

    return result;
  };

  const getChannelBreakdown = (
    date: string,
    region: string,
    queue: string,
    product: string
  ): ChannelBreakdownItem[] => {
    const items = SUPPORT_CHANNELS.map((ch) => {
      const dayRows = getQueueDay(date, region, queue, product, ch.id);
      const fc = dayRows.reduce((s, r) => s + r.forecast_contacts, 0);
      const act = dayRows.reduce((s, r) => s + r.actual_contacts, 0);
      const ahtNum = dayRows.reduce((s, r) => s + r.forecast_contacts * r.aht_seconds, 0);
      const effHours = dayRows.reduce(
        (s, r) => s + (r.forecast_contacts * (r.aht_seconds / ch.concurrency)) / 3600,
        0
      );
      return {
        channel: ch,
        forecastContacts: fc,
        actualContacts: act,
        sharePct: 0,
        avgAhtSec: fc > 0 ? ahtNum / fc : 0,
        effectiveWorkloadHours: effHours,
      };
    });
    const totalFc = items.reduce((s, x) => s + x.forecastContacts, 0);
    return items.map((x) => ({
      ...x,
      sharePct: totalFc > 0 ? (x.forecastContacts / totalFc) * 100 : 0,
    }));
  };

  const getProductBreakdown = (
    date: string,
    region: string,
    queue: string,
    channel: string
  ): ProductBreakdownItem[] => {
    const items = GOOGLE_PRODUCTS.map((prod) => {
      const dayRows = getQueueDay(date, region, queue, prod.id, channel);
      const fc = dayRows.reduce((s, r) => s + r.forecast_contacts, 0);
      const act = dayRows.reduce((s, r) => s + r.actual_contacts, 0);
      const ahtNum = dayRows.reduce((s, r) => s + r.forecast_contacts * r.aht_seconds, 0);
      const cost = dayRows.reduce((s, r) => s + r.scheduled_agents * r.hourly_agent_cost * 0.5, 0);
      return {
        product: prod,
        forecastContacts: fc,
        actualContacts: act,
        sharePct: 0,
        avgAhtSec: fc > 0 ? ahtNum / fc : 0,
        estimatedDailyCost: cost,
      };
    });
    const totalFc = items.reduce((s, x) => s + x.forecastContacts, 0);
    return items.map((x) => ({
      ...x,
      sharePct: totalFc > 0 ? (x.forecastContacts / totalFc) * 100 : 0,
    }));
  };

  const hasIncidentOnDate = (date: string, region: string, queue: string): boolean => {
    const lookup = getRawDayRows(date, region, queue);
    if (!lookup) return false;
    for (let iIdx = 0; iIdx < I; iIdx++) {
      if (rows[lookup.start + iIdx][4] === 1) return true;
    }
    return false;
  };

  return {
    dates,
    datesDescending: [...dates].reverse(),
    regions,
    queues,
    intervals,
    products: GOOGLE_PRODUCTS,
    channels: SUPPORT_CHANNELS,
    incidentDates: sortedIncidents,
    firstDate: dates[0] ?? '2026-06-01',
    latestDate: dates[dates.length - 1] ?? '2026-12-01',
    latestIncidentDate: sortedIncidents[sortedIncidents.length - 1] ?? '2026-11-18',
    dayCount: dates.length,
    baseRecords: rows.length,
    totalGranularSlices: rows.length * GOOGLE_PRODUCTS.length * SUPPORT_CHANNELS.length,
    getQueueDay,
    getChannelBreakdown,
    getProductBreakdown,
    hasIncidentOnDate,
  };
}
