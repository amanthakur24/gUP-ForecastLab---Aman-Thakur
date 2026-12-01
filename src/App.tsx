import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  BookOpen,
  CheckCircle2,
  Download,
  Layers,
  RotateCcw,
  SlidersHorizontal,
  TrendingUp,
} from 'lucide-react';
import {
  ALL_CHANNELS_ID,
  ALL_PRODUCTS_ID,
  loadSupportOpsDataset,
  type LoadedDataset,
} from './data/dataset';
import {
  BASELINE_PARAMS,
  calculateIntervals,
  computeForecastAccuracy,
  formatNumber,
  formatSigned,
  summariseScenario,
  type DemandBasis,
  type ScenarioParams,
} from './lib/erlang';
import { InteractiveCharts } from './components/InteractiveCharts';
import { ModelAuditView } from './components/ModelAuditView';
import { ExecutiveSummaryView, type WorkspaceTab } from './components/ExecutiveSummaryView';
import { VendorGeoMixView } from './components/VendorGeoMixView';
import { OutageRecoveryView } from './components/OutageRecoveryView';
import { CostFrontierView } from './components/CostFrontierView';
import { DemoGuideView } from './components/DemoGuideView';
import { InfoTooltip } from './components/InfoTooltip';

interface SliderConfig {
  key: keyof ScenarioParams;
  label: string;
  min: number;
  max: number;
  step: number;
  unit: string;
  signed?: boolean;
}

const SLIDERS: SliderConfig[] = [
  { key: 'demandPct', label: 'Volume change', min: -40, max: 100, step: 1, unit: '%', signed: true },
  { key: 'ahtPct', label: 'Handle time change', min: -35, max: 80, step: 1, unit: '%', signed: true },
  {
    key: 'staffPct',
    label: 'Scheduled staff',
    min: -45,
    max: 40,
    step: 1,
    unit: '%',
    signed: true,
  },
  { key: 'shrinkagePct', label: 'Shrinkage (off-queue)', min: 5, max: 45, step: 1, unit: '%' },
  { key: 'targetSlPct', label: 'Service level goal', min: 60, max: 95, step: 1, unit: '%' },
  { key: 'waitSeconds', label: 'Answer speed goal', min: 10, max: 120, step: 5, unit: 's' },
  { key: 'maxOccupancyPct', label: 'Max busy cap', min: 70, max: 95, step: 1, unit: '%' },
];

const NAV_TABS: { id: WorkspaceTab; label: string; activeColor: string }[] = [
  { id: 'readme', label: 'Executive Summary', activeColor: '#4285F4' },
  { id: 'simulator', label: 'Simulator', activeColor: '#4285F4' },
  { id: 'geomix', label: 'Vendor Geo-Mix', activeColor: '#34A853' },
  { id: 'outage', label: 'Outage Recovery', activeColor: '#EA4335' },
  { id: 'frontier', label: 'Cost-SLA Frontier', activeColor: '#F9AB00' },
  { id: 'audit', label: 'Model Audit', activeColor: '#5F6368' },
];

const DEFAULT_DATE = '2026-12-01';

export default function App() {
  const [dataset, setDataset] = useState<LoadedDataset | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [activeTab, setActiveTab] = useState<WorkspaceTab>('readme');
  const [lastStakeholderTab, setLastStakeholderTab] = useState<WorkspaceTab>('readme');
  const [region, setRegion] = useState<string>('EMEA');
  const [queue, setQueue] = useState<string>('Account access');
  const [product, setProduct] = useState<string>(ALL_PRODUCTS_ID);
  const [channel, setChannel] = useState<string>(ALL_CHANNELS_ID);
  const [date, setDate] = useState<string>(DEFAULT_DATE);
  const [basis, setBasis] = useState<DemandBasis>('forecast');
  const [params, setParams] = useState<ScenarioParams>({ ...BASELINE_PARAMS });
  const [activeIntervalIdx, setActiveIntervalIdx] = useState<number | null>(null);

  const openTab = (tab: WorkspaceTab) => {
    if (tab !== 'guide') {
      setLastStakeholderTab(tab);
    }
    setActiveTab(tab);
  };

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.shiftKey && e.key.toLowerCase() === 'g') {
        const tag = (e.target as HTMLElement | null)?.tagName;
        if (tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA') return;
        e.preventDefault();
        setActiveTab((prev) => (prev === 'guide' ? lastStakeholderTab : 'guide'));
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [lastStakeholderTab]);

  useEffect(() => {
    let cancelled = false;
    loadSupportOpsDataset()
      .then((loaded) => {
        if (cancelled) return;
        setDataset(loaded);
        setDate(loaded.latestDate);
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        setLoadError(err instanceof Error ? err.message : 'Unable to load scenario dataset.');
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const records = useMemo(() => {
    if (!dataset) return [];
    return dataset.getQueueDay(date, region, queue, product, channel);
  }, [dataset, date, region, queue, product, channel]);

  const productBreakdown = useMemo(() => {
    if (!dataset) return [];
    return dataset.getProductBreakdown(date, region, queue, channel);
  }, [dataset, date, region, queue, channel]);

  const channelBreakdown = useMemo(() => {
    if (!dataset) return [];
    return dataset.getChannelBreakdown(date, region, queue, product);
  }, [dataset, date, region, queue, product]);

  const isIncidentDay = useMemo(
    () => records.some((r) => r.event === 'Technical incident'),
    [records]
  );

  const baselineRows = useMemo(
    () => calculateIntervals(records, BASELINE_PARAMS, false, basis),
    [records, basis]
  );

  const scenarioRows = useMemo(
    () => calculateIntervals(records, params, true, basis),
    [records, params, basis]
  );

  const baselineSummary = useMemo(() => summariseScenario(baselineRows), [baselineRows]);
  const scenarioSummary = useMemo(() => summariseScenario(scenarioRows), [scenarioRows]);
  const accuracy = useMemo(() => computeForecastAccuracy(records), [records]);

  const isEdited = useMemo(
    () =>
      params.demandPct !== BASELINE_PARAMS.demandPct ||
      params.ahtPct !== BASELINE_PARAMS.ahtPct ||
      params.staffPct !== BASELINE_PARAMS.staffPct ||
      params.shrinkagePct !== BASELINE_PARAMS.shrinkagePct ||
      params.targetSlPct !== BASELINE_PARAMS.targetSlPct ||
      params.waitSeconds !== BASELINE_PARAMS.waitSeconds ||
      params.maxOccupancyPct !== BASELINE_PARAMS.maxOccupancyPct,
    [params]
  );

  const policyEdited =
    params.targetSlPct !== BASELINE_PARAMS.targetSlPct ||
    params.waitSeconds !== BASELINE_PARAMS.waitSeconds ||
    params.maxOccupancyPct !== BASELINE_PARAMS.maxOccupancyPct;

  const updateParam = (key: keyof ScenarioParams, value: number) => {
    setParams((prev) => ({ ...prev, [key]: value }));
  };

  const applyPreset = (patch: Partial<ScenarioParams>) => {
    setParams({ ...BASELINE_PARAMS, ...patch });
  };

  const handleJumpToIncident = () => {
    setQueue('Technical');
    setDate(dataset?.latestIncidentDate ?? '2026-11-18');
    if (activeTab === 'readme' || activeTab === 'guide') openTab('simulator');
  };

  const handleExportCsv = () => {
    if (scenarioRows.length === 0) return;
    const headers = [
      'date',
      'region',
      'queue',
      'product',
      'channel',
      'concurrency',
      'event',
      'basis',
      'interval',
      'base_contacts',
      'scenario_contacts',
      'aht_seconds',
      'offered_erlangs',
      'scheduled_agents',
      'available_agents',
      'required_available_agents',
      'required_scheduled_agents',
      'occupancy_pct',
      'asa_seconds',
      'modeled_sl_pct',
      'capacity_gap_agents',
      'workload_hours',
      'scheduled_cost_usd',
      'supplemental_cost_usd',
    ];
    const csvLines = [
      headers.join(','),
      ...scenarioRows.map((r, i) =>
        [
          r.date,
          r.region,
          `"${r.queue}"`,
          `"${r.product}"`,
          `"${r.channel}"`,
          r.concurrency.toFixed(2),
          `"${r.event}"`,
          basis,
          r.interval,
          baselineRows[i]?.contacts.toFixed(1) ?? '',
          r.contacts.toFixed(1),
          r.aht.toFixed(1),
          r.erlangs.toFixed(3),
          r.scheduled,
          r.available,
          r.requiredAvailable ?? '',
          r.requiredScheduled ?? '',
          r.occupancy === null ? 'OVERLOADED' : (r.occupancy * 100).toFixed(1),
          r.asaSeconds === null ? 'OVERLOADED' : r.asaSeconds.toFixed(1),
          (r.sl * 100).toFixed(2),
          r.gap ?? '',
          r.workloadHours.toFixed(2),
          r.scheduledCost.toFixed(2),
          r.extraCost === null ? '' : r.extraCost.toFixed(2),
        ].join(',')
      ),
    ];
    const blob = new Blob([csvLines.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    const slug = `${region}_${product}_${channel}_${queue}_${date}`
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '_');
    link.download = `supportops_${slug}.csv`;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const slDeltaPp = (scenarioSummary.weightedSl - baselineSummary.weightedSl) * 100;
  const demandDeltaPct =
    baselineSummary.totalContacts > 0
      ? (scenarioSummary.totalContacts / baselineSummary.totalContacts - 1) * 100
      : 0;
  const workloadDeltaHrs = scenarioSummary.totalWorkloadHours - baselineSummary.totalWorkloadHours;
  const costDeltaUsd = scenarioSummary.totalScheduledCost - baselineSummary.totalScheduledCost;

  const needsIntervention =
    scenarioSummary.slDeficitCount > 0 ||
    scenarioSummary.occBreachOnlyCount > 0 ||
    scenarioSummary.weightedSl < params.targetSlPct / 100;

  const showCompactContextBar =
    dataset !== null &&
    (activeTab === 'geomix' ||
      activeTab === 'outage' ||
      activeTab === 'frontier' ||
      activeTab === 'audit');

  return (
    <div className="min-h-screen flex flex-col bg-[#F8F9FA] text-[#202124]">
      {/* Subtle 3px Google 4-Color Top Brand Hairline */}
      <div className="grid grid-cols-4 h-[3px] w-full shrink-0" aria-hidden="true">
        <div className="bg-[#4285F4]" />
        <div className="bg-[#EA4335]" />
        <div className="bg-[#FBBC05]" />
        <div className="bg-[#34A853]" />
      </div>

      {/* Strict 3-Zone Top Bar */}
      <header className="sticky top-0 z-20 bg-white border-b border-[#DADCE0] px-5 lg:px-8 h-16 flex items-center justify-between gap-6">
        <a
          href="#top"
          onClick={(e) => {
            e.preventDefault();
            openTab('readme');
          }}
          className="inline-flex items-center gap-2.5 text-[16px] font-bold tracking-tight text-[#202124] whitespace-nowrap shrink-0"
        >
          <svg
            width="24"
            height="24"
            viewBox="0 0 48 48"
            aria-hidden="true"
            className="w-6 h-6 shrink-0"
          >
            <path
              fill="#4285F4"
              d="M43.6 24.5c0-1.4-.1-2.6-.4-3.9H24v7.5h11a9.5 9.5 0 0 1-4.1 6.2v5.1h6.7c3.9-3.6 6-8.9 6-14.9z"
            />
            <path
              fill="#34A853"
              d="M24 44c5.5 0 10.2-1.8 13.6-4.9l-6.7-5.1a12.3 12.3 0 0 1-18.4-6.5H5.6v5.3A20 20 0 0 0 24 44z"
            />
            <path
              fill="#FBBC05"
              d="M12.5 27.5a12.2 12.2 0 0 1 0-7V15H5.6a20 20 0 0 0 0 18l6.9-5.5z"
            />
            <path
              fill="#EA4335"
              d="M24 11.8c3 0 5.7 1 7.8 3l5.9-5.9C34.1 5.5 29.4 4 24 4A20 20 0 0 0 5.6 15l6.9 5.5A12.2 12.2 0 0 1 24 11.8z"
            />
          </svg>
          <span>SupportOps Decision Lab</span>
        </a>

        <nav
          className="flex items-center gap-5 overflow-x-auto no-scrollbar h-full"
          aria-label="Primary workspace navigation"
        >
          {NAV_TABS.map((tab) => {
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => openTab(tab.id)}
                style={{ borderBottomColor: active ? tab.activeColor : 'transparent' }}
                className={`h-full inline-flex items-center border-b-[2.5px] text-[13px] font-medium transition-colors whitespace-nowrap shrink-0 ${
                  active ? 'text-[#202124] font-semibold' : 'text-[#5F6368] hover:text-[#202124]'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </nav>

        <div className="flex items-center shrink-0">
          <button
            type="button"
            onClick={handleExportCsv}
            disabled={scenarioRows.length === 0}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-[#1A73E8] hover:bg-[#1557B0] disabled:opacity-40 rounded-lg transition-colors whitespace-nowrap shrink-0"
          >
            <Download className="w-3.5 h-3.5" aria-hidden="true" />
            Export CSV
          </button>
        </div>
      </header>

      {/* Main Workspace */}
      <div className="flex-1 w-full max-w-[1520px] mx-auto px-5 lg:px-8 py-6">
        {loadError ? (
          <div className="border border-[#F4C7C3] bg-[#FCE8E6] rounded-xl p-6 text-sm text-[#C5221F]">
            <div className="font-semibold">Unable to load SupportOps dataset</div>
            <p className="mt-1">{loadError}</p>
          </div>
        ) : !dataset ? (
          <div className="space-y-4 animate-pulse">
            <div className="h-44 bg-white border border-[#DADCE0] rounded-xl" />
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
              <div className="h-64 bg-white border border-[#DADCE0] rounded-xl" />
              <div className="h-64 bg-white border border-[#DADCE0] rounded-xl" />
              <div className="h-64 bg-white border border-[#DADCE0] rounded-xl" />
            </div>
          </div>
        ) : activeTab === 'readme' ? (
          <ExecutiveSummaryView
            baseRecords={dataset.baseRecords}
            totalGranularSlices={dataset.totalGranularSlices}
            dayCount={dataset.dayCount}
            firstDate={dataset.firstDate}
            latestDate={dataset.latestDate}
            onNavigateTab={openTab}
          />
        ) : activeTab === 'guide' ? (
          <DemoGuideView
            latestDate={dataset.latestDate}
            latestIncidentDate={dataset.latestIncidentDate}
            onNavigateTab={openTab}
            onExitGuide={() => setActiveTab(lastStakeholderTab)}
          />
        ) : activeTab === 'simulator' ? (
          <div className="grid grid-cols-1 lg:grid-cols-[310px_minmax(0,1fr)] gap-6 items-start">
            {/* Left Control Rail for Core Simulator */}
            <aside className="space-y-5">
              {/* Operating Context Panel */}
              <section className="border border-[#DADCE0] bg-white rounded-xl p-5">
                <div className="flex items-center justify-between mb-4">
                  <h2 className="text-sm font-semibold text-[#202124]">Queue filters</h2>
                  <span className="text-xs text-[#5F6368] font-mono tabular-nums">
                    ${records[0]?.hourly_agent_cost ?? 42}/hr
                  </span>
                </div>

                <div className="space-y-3">
                  <div>
                    <label
                      htmlFor="product-select"
                      className="block text-xs font-medium text-[#3C4043] mb-1"
                    >
                      Google product
                    </label>
                    <select
                      id="product-select"
                      value={product}
                      onChange={(e) => setProduct(e.target.value)}
                      className="w-full h-9 px-3 text-sm bg-white border border-[#DADCE0] rounded-lg text-[#202124] focus:outline-none focus:ring-2 focus:ring-[#4285F4]/30 focus:border-[#4285F4]"
                    >
                      <option value={ALL_PRODUCTS_ID}>All 4 Google Products</option>
                      {dataset.products.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.name}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label
                      htmlFor="channel-select"
                      className="block text-xs font-medium text-[#3C4043] mb-1"
                    >
                      Contact channel
                    </label>
                    <select
                      id="channel-select"
                      value={channel}
                      onChange={(e) => setChannel(e.target.value)}
                      className="w-full h-9 px-3 text-sm bg-white border border-[#DADCE0] rounded-lg text-[#202124] focus:outline-none focus:ring-2 focus:ring-[#4285F4]/30 focus:border-[#4285F4]"
                    >
                      <option value={ALL_CHANNELS_ID}>All 4 Contact Channels</option>
                      {dataset.channels.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.name} ({c.concurrency}x)
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="grid grid-cols-2 gap-2.5">
                    <div>
                      <label
                        htmlFor="region-select"
                        className="block text-xs font-medium text-[#3C4043] mb-1"
                      >
                        Region
                      </label>
                      <select
                        id="region-select"
                        value={region}
                        onChange={(e) => setRegion(e.target.value)}
                        className="w-full h-9 px-2.5 text-sm bg-white border border-[#DADCE0] rounded-lg text-[#202124] focus:outline-none focus:ring-2 focus:ring-[#4285F4]/30 focus:border-[#4285F4]"
                      >
                        {dataset.regions.map((r) => (
                          <option key={r} value={r}>
                            {r}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label
                        htmlFor="queue-select"
                        className="block text-xs font-medium text-[#3C4043] mb-1"
                      >
                        Support queue
                      </label>
                      <select
                        id="queue-select"
                        value={queue}
                        onChange={(e) => setQueue(e.target.value)}
                        className="w-full h-9 px-2.5 text-sm bg-white border border-[#DADCE0] rounded-lg text-[#202124] focus:outline-none focus:ring-2 focus:ring-[#4285F4]/30 focus:border-[#4285F4]"
                      >
                        {dataset.queues.map((q) => (
                          <option key={q} value={q}>
                            {q}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <label
                        htmlFor="date-select"
                        className="block text-xs font-medium text-[#3C4043]"
                      >
                        Date
                      </label>
                      {!isIncidentDay && (
                        <button
                          type="button"
                          onClick={handleJumpToIncident}
                          className="text-[11px] font-semibold text-[#1A73E8] hover:underline"
                        >
                          Jump to incident day
                        </button>
                      )}
                    </div>
                    <select
                      id="date-select"
                      value={date}
                      onChange={(e) => setDate(e.target.value)}
                      className="w-full h-9 px-3 text-sm font-mono bg-white border border-[#DADCE0] rounded-lg text-[#202124] focus:outline-none focus:ring-2 focus:ring-[#4285F4]/30 focus:border-[#4285F4]"
                    >
                      {dataset.datesDescending.map((d) => {
                        const inc = dataset.hasIncidentOnDate(d, region, queue);
                        return (
                          <option key={d} value={d}>
                            {d}
                            {inc ? ' - Technical incident' : ''}
                          </option>
                        );
                      })}
                    </select>
                  </div>

                  <div>
                    <span className="block text-xs font-medium text-[#3C4043] mb-1">
                      Demand source
                    </span>
                    <div className="grid grid-cols-2 gap-1 p-1 bg-[#F1F3F4] rounded-lg">
                      <button
                        type="button"
                        onClick={() => setBasis('forecast')}
                        className={`py-1.5 px-2.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                          basis === 'forecast'
                            ? 'bg-white text-[#202124] shadow-xs'
                            : 'text-[#5F6368] hover:text-[#202124]'
                        }`}
                      >
                        Forecast
                      </button>
                      <button
                        type="button"
                        onClick={() => setBasis('actual')}
                        className={`py-1.5 px-2.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                          basis === 'actual'
                            ? 'bg-white text-[#202124] shadow-xs'
                            : 'text-[#5F6368] hover:text-[#202124]'
                        }`}
                      >
                        Actuals
                      </button>
                    </div>
                  </div>
                </div>
              </section>

              {/* What-If Levers Panel */}
              <section className="border border-[#DADCE0] bg-white rounded-xl p-5">
                <div className="flex items-center justify-between mb-4">
                  <div className="flex items-center gap-2">
                    <SlidersHorizontal className="w-4 h-4 text-[#1A73E8]" aria-hidden="true" />
                    <h2 className="text-sm font-semibold text-[#202124]">What-if controls</h2>
                  </div>
                  <button
                    type="button"
                    onClick={() => applyPreset({})}
                    disabled={!isEdited}
                    className="inline-flex items-center gap-1 text-xs font-medium text-[#5F6368] hover:text-[#202124] disabled:opacity-40"
                  >
                    <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                    Reset
                  </button>
                </div>

                <div className="space-y-4">
                  {SLIDERS.map((s) => {
                    const val = params[s.key];
                    const changed = val !== BASELINE_PARAMS[s.key];
                    return (
                      <div key={s.key}>
                        <div className="flex items-center justify-between text-xs mb-1.5">
                          <label htmlFor={`slider-${s.key}`} className="font-medium text-[#3C4043]">
                            {s.label}
                          </label>
                          <span
                            className={`font-mono tabular-nums font-semibold ${
                              changed ? 'text-[#1A73E8]' : 'text-[#202124]'
                            }`}
                          >
                            {s.signed && val > 0 ? '+' : ''}
                            {val}
                            {s.unit}
                          </span>
                        </div>
                        <input
                          id={`slider-${s.key}`}
                          type="range"
                          min={s.min}
                          max={s.max}
                          step={s.step}
                          value={val}
                          onChange={(e) => updateParam(s.key, Number(e.target.value))}
                          className="wfm-slider"
                        />
                      </div>
                    );
                  })}
                </div>

                <div className="mt-5 pt-4 border-t border-[#E8EAED]">
                  <div className="text-xs font-medium text-[#5F6368] mb-2.5">Quick presets</div>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => applyPreset({ demandPct: 30, ahtPct: 12 })}
                      className="px-3 py-2 text-xs font-medium text-[#3C4043] bg-[#F8F9FA] hover:bg-[#E8F0FE] hover:text-[#1A73E8] border border-[#DADCE0] rounded-lg transition-colors text-left whitespace-nowrap truncate"
                    >
                      Launch shock
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        applyPreset({ demandPct: 10, ahtPct: 5, staffPct: -20, shrinkagePct: 32 })
                      }
                      className="px-3 py-2 text-xs font-medium text-[#3C4043] bg-[#F8F9FA] hover:bg-[#FCE8E6] hover:text-[#C5221F] border border-[#DADCE0] rounded-lg transition-colors text-left whitespace-nowrap truncate"
                    >
                      Staff shortage
                    </button>
                    <button
                      type="button"
                      onClick={() => applyPreset({ ahtPct: -18 })}
                      className="px-3 py-2 text-xs font-medium text-[#3C4043] bg-[#F8F9FA] hover:bg-[#E6F4EA] hover:text-[#137333] border border-[#DADCE0] rounded-lg transition-colors text-left whitespace-nowrap truncate"
                    >
                      Faster handle time
                    </button>
                    <button
                      type="button"
                      onClick={() => applyPreset({ demandPct: 25, ahtPct: 10, shrinkagePct: 30 })}
                      className="px-3 py-2 text-xs font-medium text-[#3C4043] bg-[#F8F9FA] hover:bg-[#FEF7E0] hover:text-[#B06000] border border-[#DADCE0] rounded-lg transition-colors text-left whitespace-nowrap truncate"
                    >
                      Outage surge
                    </button>
                  </div>
                </div>
              </section>
            </aside>

            {/* Right Main Viewport for Core Simulator */}
            <main className="min-w-0 space-y-5">
              {/* Quiet Context Strip */}
              <div className="flex flex-wrap items-center justify-between gap-3 px-1">
                <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-[#5F6368]">
                  <span className="font-semibold text-[#202124]">{product}</span>
                  <span aria-hidden="true">/</span>
                  <span className="font-semibold text-[#1A73E8]">{channel}</span>
                  <span aria-hidden="true">/</span>
                  <span className="font-medium text-[#3C4043]">{region} ({queue})</span>
                  <span aria-hidden="true">/</span>
                  <span className="font-mono tabular-nums">{date} (08:00-16:00)</span>
                  <span aria-hidden="true">/</span>
                  <span className="font-mono tabular-nums">
                    {formatNumber(scenarioSummary.avgConcurrency, 2)}x concurrency
                  </span>
                  {isIncidentDay && (
                    <>
                      <span aria-hidden="true">/</span>
                      <span className="inline-flex items-center gap-1 font-semibold text-[#B06000]">
                        <AlertTriangle className="w-3.5 h-3.5" aria-hidden="true" />
                        Technical incident day
                      </span>
                    </>
                  )}
                </div>

                <div className="text-xs font-medium text-[#5F6368]">
                  {isEdited ? (
                    <span className="text-[#1A73E8] font-semibold">
                      Custom what-if scenario ({basis === 'actual' ? 'Actuals' : 'Forecast'})
                    </span>
                  ) : (
                    <span>Baseline plan ({basis === 'actual' ? 'Actuals' : 'Forecast'})</span>
                  )}
                </div>
              </div>

              {/* Executive Decision Snapshot with Hover Tooltips */}
              <section className="border border-[#DADCE0] bg-white rounded-xl overflow-hidden">
                <div className="px-5 py-3.5 border-b border-[#E8EAED] flex flex-wrap items-center justify-between gap-2">
                  <h1 className="text-[15px] font-semibold text-[#202124]">
                    Daily staffing snapshot (hover any tile for quick meaning)
                  </h1>
                  <span className="text-xs text-[#5F6368]">
                    Goal: {params.targetSlPct}% in {params.waitSeconds}s, Max busy {params.maxOccupancyPct}%
                  </span>
                </div>

                <div className="grid grid-cols-2 xl:grid-cols-4 divide-y xl:divide-y-0 divide-[#E8EAED]">
                  <InfoTooltip
                    title="Total Customer Contacts"
                    body={`Total contacts arriving between 08:00 and 16:00 for ${product} (${channel}). Change is ${formatSigned(demandDeltaPct, 1, '%')} compared to your baseline plan.`}
                    accentColor="#4285F4"
                    className="p-5 border-r border-[#E8EAED] hover:bg-[#F8F9FA]/70 transition-colors cursor-help"
                  >
                    <div className="text-xs text-[#5F6368]">
                      {basis === 'actual' ? 'Actual contacts' : 'Forecasted contacts'}
                    </div>
                    <div className="text-2xl font-semibold font-mono tabular-nums text-[#202124] mt-1.5">
                      {formatNumber(scenarioSummary.totalContacts)}
                    </div>
                    <div className="text-xs font-mono tabular-nums text-[#5F6368] mt-1">
                      {formatSigned(demandDeltaPct, 1, '%')} vs. baseline
                    </div>
                  </InfoTooltip>

                  <InfoTooltip
                    title="Modeled Service Level"
                    body={`Percent of customers answered within ${params.waitSeconds} seconds across the day. ${
                      scenarioSummary.weightedSl < params.targetSlPct / 100
                        ? `Currently below your ${params.targetSlPct}% target.`
                        : `Currently meeting your ${params.targetSlPct}% speed target.`
                    }`}
                    accentColor={scenarioSummary.weightedSl < params.targetSlPct / 100 ? '#EA4335' : '#34A853'}
                    className="p-5 xl:border-r border-[#E8EAED] hover:bg-[#F8F9FA]/70 transition-colors cursor-help"
                  >
                    <div className="text-xs text-[#5F6368]">Service level</div>
                    <div
                      className={`text-2xl font-semibold font-mono tabular-nums mt-1.5 ${
                        scenarioSummary.weightedSl < params.targetSlPct / 100
                          ? 'text-[#C5221F]'
                          : 'text-[#137333]'
                      }`}
                    >
                      {formatNumber(scenarioSummary.weightedSl * 100, 1)}%
                    </div>
                    <div className="text-xs font-mono tabular-nums text-[#5F6368] mt-1">
                      {formatSigned(slDeltaPp, 1, ' pp')}{' '}
                      {policyEdited ? 'vs. 80/20 base' : 'vs. base'}, Wait{' '}
                      {scenarioSummary.weightedAsaSeconds === null
                        ? 'Overloaded'
                        : `${formatNumber(scenarioSummary.weightedAsaSeconds, 0)}s`}
                    </div>
                  </InfoTooltip>

                  <InfoTooltip
                    title="Total Agent Workload Hours"
                    body={`Total hours of agent time required to handle all contacts, adjusted for ${formatNumber(scenarioSummary.avgConcurrency, 2)}x channel multi-tasking concurrency.`}
                    accentColor="#4285F4"
                    className="p-5 border-r border-[#E8EAED] hover:bg-[#F8F9FA]/70 transition-colors cursor-help"
                  >
                    <div className="text-xs text-[#5F6368]">Agent workload</div>
                    <div className="text-2xl font-semibold font-mono tabular-nums text-[#202124] mt-1.5">
                      {formatNumber(scenarioSummary.totalWorkloadHours, 1)} h
                    </div>
                    <div className="text-xs font-mono tabular-nums text-[#5F6368] mt-1">
                      {formatSigned(workloadDeltaHrs, 1, ' h')} vs. baseline
                    </div>
                  </InfoTooltip>

                  <InfoTooltip
                    title="Scheduled Daily Wage Cost"
                    body={`Total regular daily wages for all scheduled staff on this queue at $${records[0]?.hourly_agent_cost ?? 42}/hr before any emergency overtime.`}
                    accentColor="#34A853"
                    className="p-5 hover:bg-[#F8F9FA]/70 transition-colors cursor-help"
                  >
                    <div className="text-xs text-[#5F6368]">Scheduled labor cost</div>
                    <div className="text-2xl font-semibold font-mono tabular-nums text-[#202124] mt-1.5">
                      ${formatNumber(scenarioSummary.totalScheduledCost)}
                    </div>
                    <div className="text-xs font-mono tabular-nums text-[#5F6368] mt-1">
                      {costDeltaUsd === 0
                        ? 'Same as baseline'
                        : `${costDeltaUsd > 0 ? '+' : '-'}$${formatNumber(Math.abs(costDeltaUsd))} vs. baseline`}
                    </div>
                  </InfoTooltip>
                </div>

                <div className="grid grid-cols-2 xl:grid-cols-4 border-t border-[#E8EAED] divide-y xl:divide-y-0 divide-[#E8EAED]">
                  <InfoTooltip
                    title="Windows Missing Speed Goal"
                    body={`Count of 30-minute intervals where Service Level falls under ${params.targetSlPct}%. Overloaded windows mean incoming work is higher than live agents.`}
                    accentColor={scenarioSummary.slDeficitCount > 0 ? '#EA4335' : '#34A853'}
                    className="p-5 border-r border-[#E8EAED] hover:bg-[#F8F9FA]/70 transition-colors cursor-help"
                  >
                    <div className="text-xs text-[#5F6368]">Windows under goal</div>
                    <div
                      className={`text-2xl font-semibold font-mono tabular-nums mt-1.5 ${
                        scenarioSummary.slDeficitCount > 0 ? 'text-[#C5221F]' : 'text-[#202124]'
                      }`}
                    >
                      {scenarioSummary.slDeficitCount}/{scenarioSummary.intervalCount}
                    </div>
                    <div className="text-xs text-[#5F6368] mt-1">
                      {scenarioSummary.unstableCount > 0
                        ? `${scenarioSummary.unstableCount} overloaded (load >= live staff)`
                        : scenarioSummary.occBreachOnlyCount > 0
                          ? `+${scenarioSummary.occBreachOnlyCount} over ${params.maxOccupancyPct}% busy cap`
                          : 'All windows stable'}
                    </div>
                  </InfoTooltip>

                  <InfoTooltip
                    title="Peak Missing Live Agents"
                    body={`Largest single half-hour shortage of live agents needed to meet both your ${params.targetSlPct}% speed goal and your ${params.maxOccupancyPct}% burnout cap.`}
                    accentColor={scenarioSummary.peakGap > 0 ? '#EA4335' : '#34A853'}
                    className="p-5 xl:border-r border-[#E8EAED] hover:bg-[#F8F9FA]/70 transition-colors cursor-help"
                  >
                    <div className="text-xs text-[#5F6368]">Peak staff shortage</div>
                    <div
                      className={`text-2xl font-semibold font-mono tabular-nums mt-1.5 ${
                        scenarioSummary.peakGap > 0 ? 'text-[#C5221F]' : 'text-[#202124]'
                      }`}
                    >
                      {scenarioSummary.peakGap} agents
                    </div>
                    <div className="text-xs text-[#5F6368] mt-1">
                      {scenarioSummary.gapIntervalCount} of {scenarioSummary.intervalCount} windows need help
                    </div>
                  </InfoTooltip>

                  <InfoTooltip
                    title="Extra Budget Needed to Fix Gaps"
                    body={`Estimated straight-time wage cost to add enough extra scheduled staff (accounting for ${params.shrinkagePct}% shrinkage) to close every gap today.`}
                    accentColor="#F9AB00"
                    className="p-5 border-r border-[#E8EAED] hover:bg-[#F8F9FA]/70 transition-colors cursor-help"
                  >
                    <div className="text-xs text-[#5F6368]">Extra cost to fix gaps</div>
                    <div className="text-2xl font-semibold font-mono tabular-nums text-[#202124] mt-1.5">
                      ${formatNumber(scenarioSummary.totalExtraCost)}
                      {scenarioSummary.unconvergedCount > 0 ? '+' : ''}
                    </div>
                    <div className="text-xs text-[#5F6368] mt-1">
                      {scenarioSummary.unconvergedCount > 0
                        ? `${scenarioSummary.unconvergedCount} window(s) hit solver limit`
                        : 'Straight-time shift top-up'}
                    </div>
                  </InfoTooltip>

                  <InfoTooltip
                    title="Peak Busy Rate & Forecast Error"
                    body={`Peak Busy % shows the busiest half-hour for agents (above ${params.maxOccupancyPct}% risks burnout). Forecast WAPE (${formatNumber(accuracy.wapePct, 1)}%) shows how close the forecast was to actuals.`}
                    accentColor={scenarioSummary.peakOccupancy > params.maxOccupancyPct / 100 ? '#F9AB00' : '#4285F4'}
                    className="p-5 hover:bg-[#F8F9FA]/70 transition-colors cursor-help"
                  >
                    <div className="text-xs text-[#5F6368]">Peak busy / Forecast error</div>
                    <div
                      className={`text-2xl font-semibold font-mono tabular-nums mt-1.5 ${
                        scenarioSummary.peakOccupancy > params.maxOccupancyPct / 100
                          ? 'text-[#B06000]'
                          : 'text-[#202124]'
                      }`}
                    >
                      {formatNumber(scenarioSummary.peakOccupancy * 100, 0)}%
                      <span className="text-[#DADCE0] mx-1.5">/</span>
                      <span className="text-[#3C4043]">{formatNumber(accuracy.wapePct, 1)}%</span>
                    </div>
                    <div className="text-xs text-[#5F6368] mt-1">
                      Avg busy {formatNumber(scenarioSummary.avgOccupancy * 100, 0)}%, Actuals{' '}
                      {formatNumber(accuracy.totalActual)}
                    </div>
                  </InfoTooltip>
                </div>
              </section>

              {/* Interactive Google Product & Support Contact Channel Mix Breakdown */}
              <section className="border border-[#DADCE0] bg-white rounded-xl p-5">
                <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
                  <div className="flex items-center gap-2">
                    <Layers className="w-4 h-4 text-[#1A73E8]" aria-hidden="true" />
                    <h2 className="text-[14px] font-semibold text-[#202124]">
                      Product &amp; contact channel mix (hover for details, click any bar to filter)
                    </h2>
                  </div>
                  {(product !== ALL_PRODUCTS_ID || channel !== ALL_CHANNELS_ID) && (
                    <button
                      type="button"
                      onClick={() => {
                        setProduct(ALL_PRODUCTS_ID);
                        setChannel(ALL_CHANNELS_ID);
                      }}
                      className="text-xs font-semibold text-[#1A73E8] hover:underline"
                    >
                      Show all products &amp; channels
                    </button>
                  )}
                </div>

                <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
                  {/* 4 Google Products Mix */}
                  <div>
                    <div className="flex items-center justify-between text-xs mb-2">
                      <span className="font-semibold text-[#202124]">By Google product</span>
                      <span className="text-[#5F6368]">Active: {product}</span>
                    </div>
                    <div className="h-8 w-full rounded-lg overflow-hidden flex border border-[#DADCE0]">
                      {productBreakdown.map((item) => {
                        const isSelected = product === item.product.id;
                        const dimmed = product !== ALL_PRODUCTS_ID && !isSelected;
                        return (
                          <InfoTooltip
                            key={item.product.id}
                            title={`${item.product.name} (${formatNumber(item.sharePct, 0)}% of volume)`}
                            body={`${item.product.description} Today: ${formatNumber(item.forecastContacts)} contacts, avg handle ${formatNumber(item.avgAhtSec, 0)}s. Click to filter by this product.`}
                            accentColor={item.product.color}
                            style={{ width: `${item.sharePct}%` }}
                            className="h-full"
                          >
                            <button
                              type="button"
                              onClick={() =>
                                setProduct((prev) =>
                                  prev === item.product.id ? ALL_PRODUCTS_ID : item.product.id
                                )
                              }
                              style={{
                                backgroundColor: item.product.color,
                                opacity: dimmed ? 0.35 : 1,
                              }}
                              className="w-full h-full flex items-center justify-center text-[11px] font-mono font-semibold text-white transition-opacity cursor-pointer px-1 overflow-hidden"
                            >
                              {item.sharePct >= 14 ? `${Math.round(item.sharePct)}%` : ''}
                            </button>
                          </InfoTooltip>
                        );
                      })}
                    </div>
                    <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-[11px] text-[#5F6368]">
                      {productBreakdown.map((item) => {
                        const active = product === item.product.id;
                        return (
                          <button
                            key={item.product.id}
                            type="button"
                            onClick={() =>
                              setProduct((prev) =>
                                prev === item.product.id ? ALL_PRODUCTS_ID : item.product.id
                              )
                            }
                            className={`inline-flex items-center gap-1.5 hover:text-[#202124] ${
                              active ? 'font-semibold text-[#1A73E8]' : ''
                            }`}
                          >
                            <span
                              className="w-2 h-2 rounded-full"
                              style={{ backgroundColor: item.product.color }}
                              aria-hidden="true"
                            />
                            <span>{item.product.shortName}</span>
                            <span className="font-mono tabular-nums">({formatNumber(item.sharePct, 0)}%)</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* 4 Contact Channels Mix */}
                  <div>
                    <div className="flex items-center justify-between text-xs mb-2">
                      <span className="font-semibold text-[#202124]">By support contact channel</span>
                      <span className="text-[#5F6368]">Active: {channel}</span>
                    </div>
                    <div className="h-8 w-full rounded-lg overflow-hidden flex border border-[#DADCE0]">
                      {channelBreakdown.map((item) => {
                        const isSelected = channel === item.channel.id;
                        const dimmed = channel !== ALL_CHANNELS_ID && !isSelected;
                        return (
                          <InfoTooltip
                            key={item.channel.id}
                            title={`${item.channel.name} (${formatNumber(item.sharePct, 0)}% share, ${item.channel.concurrency}x concurrency)`}
                            body={`${item.channel.description} Today: ${formatNumber(item.forecastContacts)} contacts, avg handle ${formatNumber(item.avgAhtSec, 0)}s. Click to filter by this channel.`}
                            accentColor={item.channel.color}
                            style={{ width: `${item.sharePct}%` }}
                            className="h-full"
                          >
                            <button
                              type="button"
                              onClick={() =>
                                setChannel((prev) =>
                                  prev === item.channel.id ? ALL_CHANNELS_ID : item.channel.id
                                )
                              }
                              style={{
                                backgroundColor: item.channel.color,
                                opacity: dimmed ? 0.35 : 1,
                              }}
                              className="w-full h-full flex items-center justify-center text-[11px] font-mono font-semibold text-white transition-opacity cursor-pointer px-1 overflow-hidden"
                            >
                              {item.sharePct >= 14 ? `${Math.round(item.sharePct)}%` : ''}
                            </button>
                          </InfoTooltip>
                        );
                      })}
                    </div>
                    <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-[11px] text-[#5F6368]">
                      {channelBreakdown.map((item) => {
                        const active = channel === item.channel.id;
                        return (
                          <button
                            key={item.channel.id}
                            type="button"
                            onClick={() =>
                              setChannel((prev) =>
                                prev === item.channel.id ? ALL_CHANNELS_ID : item.channel.id
                              )
                            }
                            className={`inline-flex items-center gap-1.5 hover:text-[#202124] ${
                              active ? 'font-semibold text-[#1A73E8]' : ''
                            }`}
                          >
                            <span
                              className="w-2 h-2 rounded-full"
                              style={{ backgroundColor: item.channel.color }}
                              aria-hidden="true"
                            />
                            <span>{item.channel.name}</span>
                            <span className="font-mono tabular-nums">
                              ({formatNumber(item.sharePct, 0)}%, {item.channel.concurrency}x)
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>
              </section>

              {/* Synchronized Dual Charts */}
              <InteractiveCharts
                baseline={baselineRows}
                scenario={scenarioRows}
                targetSlPct={params.targetSlPct}
                maxOccupancyPct={params.maxOccupancyPct}
                activeIndex={activeIntervalIdx}
                onHoverIndex={setActiveIntervalIdx}
              />

              {/* Recommended Leadership Response */}
              <InfoTooltip
                title="Action Recommendation"
                body="Plain-English staffing verdict based on your current sliders, showing whether you have enough live agents to hit speed and burnout goals."
                accentColor={needsIntervention ? '#EA4335' : '#34A853'}
              >
                <section
                  className={`border rounded-xl p-5 ${
                    needsIntervention
                      ? 'bg-[#FCE8E6]/65 border-[#F4C7C3]'
                      : 'bg-[#E6F4EA]/65 border-[#CEEAD6]'
                  }`}
                >
                  <div className="flex items-start gap-3">
                    {needsIntervention ? (
                      <AlertTriangle
                        className="w-5 h-5 text-[#C5221F] shrink-0 mt-0.5"
                        aria-hidden="true"
                      />
                    ) : (
                      <CheckCircle2
                        className="w-5 h-5 text-[#137333] shrink-0 mt-0.5"
                        aria-hidden="true"
                      />
                    )}
                    <div className="space-y-1.5 text-sm">
                      <h2
                        className={`font-semibold ${
                          needsIntervention ? 'text-[#7A1C16]' : 'text-[#135327]'
                        }`}
                      >
                        {needsIntervention
                          ? 'Action needed: add staff or lower demand'
                          : 'Plan looks healthy: speed and burnout goals are met'}
                      </h2>
                      <p className={needsIntervention ? 'text-[#7A1C16]/90' : 'text-[#135327]/90'}>
                        {needsIntervention ? (
                          <>
                            <strong className="font-mono tabular-nums">
                              {scenarioSummary.slDeficitCount}
                            </strong>{' '}
                            of {scenarioSummary.intervalCount} half-hour windows miss your{' '}
                            {params.targetSlPct}% speed goal
                            {scenarioSummary.occBreachOnlyCount > 0
                              ? `, and ${scenarioSummary.occBreachOnlyCount} more window(s) push agents over the ${params.maxOccupancyPct}% busy cap`
                              : ''}
                            . The biggest gap is{' '}
                            <strong className="font-mono tabular-nums">
                              {scenarioSummary.peakGap} live agents
                            </strong>
                            , costing about{' '}
                            <strong className="font-mono tabular-nums">
                              ${formatNumber(scenarioSummary.totalExtraCost)}
                            </strong>{' '}
                            in extra straight-time wages today.
                            {scenarioSummary.unstableCount > 0 && (
                              <>
                                {' '}
                                <strong>
                                  {scenarioSummary.unstableCount} window(s) are overloaded (work exceeds live agents)
                                </strong>
                                , so prioritize shifting cross-trained staff, voluntary overtime, or
                                deflecting volume to chat or in-app self-help.
                              </>
                            )}
                          </>
                        ) : (
                          <>
                            Every half-hour window meets both your speed goal and your agent burnout
                            limit (peak busy rate{' '}
                            <span className="font-mono tabular-nums font-medium">
                              {formatNumber(scenarioSummary.peakOccupancy * 100, 0)}%
                            </span>
                            ). Keep a small buffer for forecast swings (day forecast error is{' '}
                            <span className="font-mono tabular-nums font-medium">
                              {formatNumber(accuracy.wapePct, 1)}%
                            </span>
                            ) or lend extra staff to busier queues.
                          </>
                        )}
                      </p>
                      <p className="text-xs text-[#5F6368] pt-1">
                        Note: Costs here use regular straight-time pay. Open{' '}
                        <button
                          type="button"
                          onClick={() => openTab('outage')}
                          className="font-semibold text-[#1A73E8] hover:underline"
                        >
                          Outage Recovery
                        </button>{' '}
                        or{' '}
                        <button
                          type="button"
                          onClick={() => openTab('frontier')}
                          className="font-semibold text-[#1A73E8] hover:underline"
                        >
                          Cost-SLA Frontier
                        </button>{' '}
                        to test backlog spillover, 1.5x overtime, and SLA miss penalties.
                      </p>
                    </div>
                  </div>
                </section>
              </InfoTooltip>

              {/* Interval-Level Operational Plan Table */}
              <section className="border border-[#DADCE0] bg-white rounded-xl overflow-hidden">
                <div className="px-5 py-3.5 border-b border-[#E8EAED] flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <TrendingUp className="w-4 h-4 text-[#1A73E8]" aria-hidden="true" />
                    <h2 className="text-[15px] font-semibold text-[#202124]">
                      Half-hour staffing breakdown
                    </h2>
                  </div>
                  <span className="text-xs text-[#5F6368]">
                    Hover any row to highlight that window on both charts above
                  </span>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-xs border-collapse">
                    <thead>
                      <tr className="bg-[#F8F9FA] text-[#5F6368] border-b border-[#DADCE0]">
                        <th className="py-2.5 px-3 text-left font-medium whitespace-nowrap">Time</th>
                        <th className="py-2.5 px-3 text-right font-medium whitespace-nowrap">Base</th>
                        <th className="py-2.5 px-3 text-right font-medium whitespace-nowrap">Scenario</th>
                        <th className="py-2.5 px-3 text-right font-medium whitespace-nowrap">AHT (s)</th>
                        <th className="py-2.5 px-3 text-right font-medium whitespace-nowrap">Workload</th>
                        <th className="py-2.5 px-3 text-right font-medium whitespace-nowrap">Live</th>
                        <th className="py-2.5 px-3 text-right font-medium whitespace-nowrap">Needed</th>
                        <th className="py-2.5 px-3 text-right font-medium whitespace-nowrap">Busy %</th>
                        <th className="py-2.5 px-3 text-right font-medium whitespace-nowrap">Wait</th>
                        <th className="py-2.5 px-3 text-right font-medium whitespace-nowrap">Service Level</th>
                        <th className="py-2.5 px-3 text-right font-medium whitespace-nowrap">Gap</th>
                        <th className="py-2.5 px-3 text-right font-medium whitespace-nowrap">Extra Cost</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E8EAED] font-mono tabular-nums">
                      {scenarioRows.map((row, idx) => {
                        const isHovered = activeIntervalIdx === idx;
                        const occDrivenOnly = !row.slBreach && row.occBreach;
                        return (
                          <tr
                            key={row.interval}
                            onMouseEnter={() => setActiveIntervalIdx(idx)}
                            onMouseLeave={() => setActiveIntervalIdx(null)}
                            className={`transition-colors ${
                              isHovered
                                ? 'bg-[#E8F0FE]/80'
                                : row.unstable
                                  ? 'bg-[#FCE8E6]/40 hover:bg-[#FCE8E6]/75'
                                  : 'hover:bg-[#F8F9FA]'
                            }`}
                          >
                            <td className="py-2.5 px-3 text-left font-semibold text-[#202124]">
                              {row.interval}
                            </td>
                            <td className="py-2.5 px-3 text-right text-[#5F6368]">
                              {formatNumber(baselineRows[idx]?.contacts, 0)}
                            </td>
                            <td className="py-2.5 px-3 text-right font-medium text-[#202124]">
                              {formatNumber(row.contacts, 0)}
                            </td>
                            <td className="py-2.5 px-3 text-right text-[#5F6368]">
                              {formatNumber(row.aht, 0)}
                            </td>
                            <td className="py-2.5 px-3 text-right text-[#3C4043]">
                              {formatNumber(row.erlangs, 2)}
                            </td>
                            <td className="py-2.5 px-3 text-right text-[#202124]">{row.available}</td>
                            <td className="py-2.5 px-3 text-right text-[#3C4043]">
                              {row.requiredAvailable ?? '-'}
                              {occDrivenOnly && (
                                <span
                                  className="font-sans text-[10px] text-[#B06000] ml-1"
                                  title="Extra staff needed to stay under the busy burnout cap"
                                >
                                  (cap)
                                </span>
                              )}
                            </td>
                            <td
                              className={`py-2.5 px-3 text-right ${
                                row.occBreach ? 'text-[#B06000] font-semibold' : 'text-[#5F6368]'
                              }`}
                            >
                              {row.occupancy === null
                                ? '>100%'
                                : `${formatNumber(row.occupancy * 100, 0)}%`}
                            </td>
                            <td
                              className={`py-2.5 px-3 text-right ${
                                row.unstable ? 'text-[#C5221F] font-semibold' : 'text-[#5F6368]'
                              }`}
                            >
                              {row.asaSeconds === null
                                ? 'Overloaded'
                                : `${formatNumber(row.asaSeconds, 0)}s`}
                            </td>
                            <td
                              className={`py-2.5 px-3 text-right font-semibold ${
                                row.slBreach ? 'text-[#C5221F]' : 'text-[#137333]'
                              }`}
                            >
                              {formatNumber(row.sl * 100, 1)}%
                            </td>
                            <td
                              className={`py-2.5 px-3 text-right font-semibold ${
                                (row.gap ?? 0) > 0 ? 'text-[#C5221F]' : 'text-[#9AA0A6]'
                              }`}
                            >
                              {row.gap === null ? '-' : row.gap > 0 ? `+${row.gap}` : '0'}
                            </td>
                            <td className="py-2.5 px-3 text-right text-[#3C4043]">
                              {row.extraCost === null
                                ? '-'
                                : row.extraCost > 0
                                  ? `$${formatNumber(row.extraCost)}`
                                  : '$0'}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </section>
            </main>
          </div>
        ) : (
          /* Full-Width Workspace for Geo-Mix, Outage Recovery, Cost-SLA Frontier & Model Audit */
          <div className="space-y-5">
            {showCompactContextBar && (
              <div className="bg-white border border-[#DADCE0] rounded-xl px-5 py-3 flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-2.5">
                  <span className="text-xs font-semibold text-[#5F6368]">Active slice:</span>
                  <select
                    aria-label="Google Product"
                    value={product}
                    onChange={(e) => setProduct(e.target.value)}
                    className="h-8 px-2.5 text-xs font-medium bg-white border border-[#DADCE0] rounded-md text-[#202124] focus:outline-none focus:border-[#4285F4]"
                  >
                    <option value={ALL_PRODUCTS_ID}>All 4 Products</option>
                    {dataset.products.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name}
                      </option>
                    ))}
                  </select>
                  <select
                    aria-label="Contact Channel"
                    value={channel}
                    onChange={(e) => setChannel(e.target.value)}
                    className="h-8 px-2.5 text-xs font-medium bg-white border border-[#DADCE0] rounded-md text-[#202124] focus:outline-none focus:border-[#4285F4]"
                  >
                    <option value={ALL_CHANNELS_ID}>All 4 Channels</option>
                    {dataset.channels.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name} ({c.concurrency}x)
                      </option>
                    ))}
                  </select>
                  <select
                    aria-label="Region"
                    value={region}
                    onChange={(e) => setRegion(e.target.value)}
                    className="h-8 px-2.5 text-xs font-medium bg-white border border-[#DADCE0] rounded-md text-[#202124] focus:outline-none focus:border-[#4285F4]"
                  >
                    {dataset.regions.map((r) => (
                      <option key={r} value={r}>
                        {r}
                      </option>
                    ))}
                  </select>
                  <select
                    aria-label="Queue"
                    value={queue}
                    onChange={(e) => setQueue(e.target.value)}
                    className="h-8 px-2.5 text-xs font-medium bg-white border border-[#DADCE0] rounded-md text-[#202124] focus:outline-none focus:border-[#4285F4]"
                  >
                    {dataset.queues.map((q) => (
                      <option key={q} value={q}>
                        {q}
                      </option>
                    ))}
                  </select>
                  <select
                    aria-label="Operating date"
                    value={date}
                    onChange={(e) => setDate(e.target.value)}
                    className="h-8 px-2.5 text-xs font-mono bg-white border border-[#DADCE0] rounded-md text-[#202124] focus:outline-none focus:border-[#4285F4]"
                  >
                    {dataset.datesDescending.map((d) => {
                      const inc = dataset.hasIncidentOnDate(d, region, queue);
                      return (
                        <option key={d} value={d}>
                          {d}
                          {inc ? ' - Incident' : ''}
                        </option>
                      );
                    })}
                  </select>
                  {isIncidentDay ? (
                    <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#B06000]">
                      <AlertTriangle className="w-3.5 h-3.5" aria-hidden="true" />
                      Incident day
                    </span>
                  ) : (
                    <button
                      type="button"
                      onClick={handleJumpToIncident}
                      className="text-xs font-semibold text-[#1A73E8] hover:underline whitespace-nowrap"
                    >
                      Load incident ({dataset.latestIncidentDate})
                    </button>
                  )}
                </div>
                <div className="text-xs text-[#5F6368] font-mono tabular-nums">
                  ${records[0]?.hourly_agent_cost ?? 42}/hr, {formatNumber(scenarioSummary.avgConcurrency, 2)}x concurrency
                </div>
              </div>
            )}

            {activeTab === 'geomix' && (
              <VendorGeoMixView
                records={records}
                region={region}
                queue={queue}
                date={date}
                product={product}
                channel={channel}
              />
            )}

            {activeTab === 'outage' && (
              <OutageRecoveryView
                records={records}
                region={region}
                queue={queue}
                date={date}
                product={product}
                channel={channel}
              />
            )}

            {activeTab === 'frontier' && (
              <CostFrontierView
                records={records}
                region={region}
                queue={queue}
                date={date}
                product={product}
                channel={channel}
              />
            )}

            {activeTab === 'audit' && (
              <ModelAuditView
                records={records}
                accuracy={accuracy}
                region={region}
                queue={queue}
                date={date}
                product={product}
                channel={channel}
                latestIncidentDate={dataset.latestIncidentDate}
                baseRecords={dataset.baseRecords}
                totalGranularSlices={dataset.totalGranularSlices}
                onJumpToIncident={handleJumpToIncident}
              />
            )}
          </div>
        )}
      </div>

      {/* Quiet Footer with Discreet Presenter Guide Button */}
      <footer className="border-t border-[#DADCE0] bg-white px-5 lg:px-8 py-4 text-xs text-[#5F6368]">
        <div className="max-w-[1520px] mx-auto flex flex-wrap items-center justify-between gap-3">
          <span>
            SupportOps Decision Lab | Authored by{' '}
            <strong className="text-[#202124] font-medium">Aman Thakur</strong> | Independent
            portfolio demo, synthetic data only, not affiliated with Google
          </span>
          <div className="flex flex-wrap items-center gap-4">
            <span className="font-mono tabular-nums">
              {dataset
                ? `${dataset.totalGranularSlices.toLocaleString('en-US')} product-channel slices, ${dataset.dayCount} days (${dataset.firstDate} to ${dataset.latestDate})`
                : 'Loading dataset...'}
            </span>
            <button
              type="button"
              onClick={() =>
                setActiveTab((prev) => (prev === 'guide' ? lastStakeholderTab : 'guide'))
              }
              title="Open discreet Presenter & Demo Guide (Shift+G)"
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md border text-[11px] font-medium transition-colors whitespace-nowrap ${
                activeTab === 'guide'
                  ? 'border-[#4285F4] bg-[#E8F0FE] text-[#1A73E8]'
                  : 'border-transparent text-[#80868B] hover:text-[#3C4043] hover:border-[#DADCE0] hover:bg-[#F8F9FA]'
              }`}
            >
              <BookOpen className="w-3 h-3" aria-hidden="true" />
              {activeTab === 'guide' ? 'Close Guide' : 'Presenter Guide'}
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
}
