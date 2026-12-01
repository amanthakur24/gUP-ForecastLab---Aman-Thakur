import React, { useMemo, useState } from 'react';
import { AlertTriangle, CheckCircle2, Flame, ShieldCheck } from 'lucide-react';
import type { RawIntervalRecord } from '../lib/erlang';
import { formatNumber } from '../lib/erlang';
import {
  DEFAULT_OUTAGE_INPUTS,
  simulateOutageCarryover,
  type OutageScenarioInputs,
} from '../lib/outageCarryover';

interface OutageRecoveryViewProps {
  records: RawIntervalRecord[];
  region: string;
  queue: string;
  date: string;
}

const W = 620;
const H = 240;
const PAD = { left: 46, right: 16, top: 18, bottom: 32 };
const PLOT_W = W - PAD.left - PAD.right;
const PLOT_H = H - PAD.top - PAD.bottom;

function xPos(idx: number, count: number): number {
  if (count <= 1) return PAD.left + PLOT_W / 2;
  return PAD.left + (idx * PLOT_W) / (count - 1);
}

function yPos(val: number, maxY: number): number {
  const clamped = Math.min(maxY, Math.max(0, val));
  return PAD.top + (1 - clamped / (maxY || 1)) * PLOT_H;
}

function linePath(vals: number[], maxY: number): string {
  if (vals.length === 0) return '';
  return vals
    .map((v, i) => `${i === 0 ? 'M' : 'L'} ${xPos(i, vals.length).toFixed(2)} ${yPos(v, maxY).toFixed(2)}`)
    .join(' ');
}

function areaPath(vals: number[], maxY: number): string {
  if (vals.length === 0) return '';
  const line = linePath(vals, maxY);
  const lastX = xPos(vals.length - 1, vals.length).toFixed(2);
  const firstX = xPos(0, vals.length).toFixed(2);
  const baseY = yPos(0, maxY).toFixed(2);
  return `${line} L ${lastX} ${baseY} L ${firstX} ${baseY} Z`;
}

export const OutageRecoveryView: React.FC<OutageRecoveryViewProps> = ({
  records,
  region,
  queue,
  date,
}) => {
  const [inputs, setInputs] = useState<OutageScenarioInputs>({ ...DEFAULT_OUTAGE_INPUTS });
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);

  const summary = useMemo(() => simulateOutageCarryover(records, inputs), [records, inputs]);
  const rows = summary.rows;
  const count = rows.length;

  const update = <K extends keyof OutageScenarioInputs>(key: K, val: OutageScenarioInputs[K]) => {
    setInputs((prev) => ({ ...prev, [key]: val }));
  };

  const maxQueueAxis = Math.max(
    10,
    Math.ceil(
      Math.max(
        ...rows.map((r) => Math.max(r.totalDemand, r.capacityContacts, r.endingBacklog)),
        1
      ) * 1.15
    )
  );

  const outageStartX = xPos(Math.min(inputs.outageStartIdx, Math.max(0, count - 1)), count);
  const outageEndIndex = Math.min(inputs.outageStartIdx + inputs.durationIntervals - 1, Math.max(0, count - 1));
  const outageEndX = xPos(outageEndIndex, count);
  const recoveryIdx = summary.recoveryInterval
    ? rows.findIndex((r) => r.interval === summary.recoveryInterval)
    : -1;

  const activeRow = hoverIdx !== null ? rows[hoverIdx] : null;

  const handleMouseMove = (e: React.MouseEvent<SVGSVGElement>) => {
    if (count === 0) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const relX = ((e.clientX - rect.left) / rect.width) * W;
    if (relX < PAD.left - 8 || relX > W - PAD.right + 8) {
      setHoverIdx(null);
      return;
    }
    const idx = Math.max(0, Math.min(count - 1, Math.round(((relX - PAD.left) / PLOT_W) * (count - 1))));
    setHoverIdx(idx);
  };

  const intervalLabels = records.map((r) => r.interval);

  return (
    <div className="space-y-5">
      {/* Header & KPI Strip */}
      <section className="bg-white border border-[#DADCE0] rounded-xl overflow-hidden">
        <div className="px-5 py-3.5 border-b border-[#E8EAED] flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-[15px] font-semibold text-[#202124]">
              Cross-Interval Backlog Carryover &amp; Outage Recovery
            </h1>
            <p className="text-xs text-[#5F6368] mt-0.5">
              Non-stationary queue hangover model seeded from {region} · {queue} · {date}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setInputs({ ...DEFAULT_OUTAGE_INPUTS })}
              className="px-3 py-2 text-xs font-medium text-[#C5221F] bg-[#FCE8E6]/60 hover:bg-[#FCE8E6] border border-[#F4C7C3] rounded-lg transition-colors whitespace-nowrap"
            >
              Unmitigated 2h Outage
            </button>
            <button
              type="button"
              onClick={() =>
                setInputs({
                  ...DEFAULT_OUTAGE_INPUTS,
                  otExtraAgents: 5,
                  mobilizationLagIntervals: 1,
                  deflectionPct: 25,
                })
              }
              className="px-3 py-2 text-xs font-semibold text-white bg-[#34A853] hover:bg-[#2D8E47] rounded-lg transition-colors whitespace-nowrap"
            >
              Rapid OT + Banner Playbook
            </button>
            <button
              type="button"
              onClick={() =>
                setInputs({
                  ...DEFAULT_OUTAGE_INPUTS,
                  volumeSpikePct: 165,
                  durationIntervals: 5,
                  ahtInflationPct: 35,
                  otExtraAgents: 3,
                  mobilizationLagIntervals: 3,
                  deflectionPct: 10,
                })
              }
              className="px-3 py-2 text-xs font-medium text-[#3C4043] bg-white hover:bg-[#F8F9FA] border border-[#DADCE0] rounded-lg transition-colors whitespace-nowrap"
            >
              Severe Outage (90m Lag)
            </button>
          </div>
        </div>

        <div className="grid grid-cols-2 xl:grid-cols-4 divide-y xl:divide-y-0 divide-[#E8EAED]">
          <div className="p-5 border-r border-[#E8EAED]">
            <div className="text-xs text-[#5F6368]">Peak Carried-Over Backlog</div>
            <div
              className={`text-2xl font-semibold font-mono tabular-nums mt-1.5 ${
                summary.peakBacklog > 15 ? 'text-[#C5221F]' : 'text-[#202124]'
              }`}
            >
              {formatNumber(summary.peakBacklog, 0)} contacts
            </div>
            <div className="text-xs font-mono tabular-nums text-[#5F6368] mt-1">
              Close backlog: {formatNumber(summary.endingBacklogAtClose, 0)} · Deflected:{' '}
              {formatNumber(summary.totalDeflected, 0)}
            </div>
          </div>

          <div className="p-5 xl:border-r border-[#E8EAED]">
            <div className="text-xs text-[#5F6368]">Full Queue Recovery Time</div>
            <div
              className={`text-2xl font-semibold font-mono tabular-nums mt-1.5 ${
                summary.recoveryInterval === null ? 'text-[#C5221F]' : 'text-[#137333]'
              }`}
            >
              {summary.recoveryInterval ?? 'Unrecovered'}
            </div>
            <div className="text-xs text-[#5F6368] mt-1">
              {summary.recoveryHoursAfterOutageEnd !== null
                ? `+${formatNumber(summary.recoveryHoursAfterOutageEnd, 1)}h after outage resolves`
                : 'Backlog still active past 16:00 close'}
            </div>
          </div>

          <div className="p-5 border-r border-[#E8EAED]">
            <div className="text-xs text-[#5F6368]">Hidden Carryover SL Risk</div>
            <div className="text-2xl font-semibold font-mono tabular-nums text-[#B06000] mt-1.5">
              −{formatNumber(Math.max(0, summary.hiddenSlPenaltyPp), 1)} pp
            </div>
            <div className="text-xs font-mono tabular-nums text-[#5F6368] mt-1">
              Naive {formatNumber(summary.naiveWeightedSl * 100, 1)}% vs. Actual{' '}
              {formatNumber(summary.effectiveWeightedSl * 100, 1)}%
            </div>
          </div>

          <div className="p-5">
            <div className="text-xs text-[#5F6368]">Abandoned Contacts · OT Spend</div>
            <div className="text-2xl font-semibold font-mono tabular-nums text-[#202124] mt-1.5">
              {formatNumber(summary.totalAbandoned, 0)}
              <span className="text-[#DADCE0] mx-1.5">/</span>
              <span className="text-[#1A73E8]">${formatNumber(summary.totalOtCostUsd, 0)}</span>
            </div>
            <div className="text-xs font-mono tabular-nums text-[#5F6368] mt-1">
              {formatNumber(summary.abandonmentSharePct, 1)}% abandon share · 1.5× OT rate
            </div>
          </div>
        </div>
      </section>

      {/* Main Split: Left Controls + Right Dual Charts */}
      <div className="grid grid-cols-1 xl:grid-cols-[340px_1fr] gap-5 items-start">
        {/* Outage & Playbook Controls */}
        <section className="bg-white border border-[#DADCE0] rounded-xl p-5 space-y-5">
          <div className="space-y-3.5">
            <div className="flex items-center gap-2">
              <Flame className="w-4 h-4 text-[#EA4335]" aria-hidden="true" />
              <h2 className="text-sm font-semibold text-[#202124]">Outage shock parameters</h2>
            </div>

            <div>
              <label htmlFor="outage-start" className="block text-xs font-medium text-[#3C4043] mb-1">
                Outage start interval
              </label>
              <select
                id="outage-start"
                value={inputs.outageStartIdx}
                onChange={(e) => update('outageStartIdx', Number(e.target.value))}
                className="w-full h-9 px-3 text-xs font-mono bg-white border border-[#DADCE0] rounded-lg text-[#202124] focus:outline-none focus:ring-2 focus:ring-[#4285F4]/30 focus:border-[#4285F4]"
              >
                {intervalLabels.slice(0, Math.max(1, intervalLabels.length - 2)).map((lbl, i) => (
                  <option key={lbl} value={i}>
                    {lbl}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <div className="flex items-center justify-between text-xs mb-1">
                <label htmlFor="outage-dur" className="font-medium text-[#3C4043]">
                  Outage duration
                </label>
                <span className="font-mono tabular-nums font-semibold text-[#C5221F]">
                  {(inputs.durationIntervals * 0.5).toFixed(1)} hrs
                </span>
              </div>
              <input
                id="outage-dur"
                type="range"
                min={1}
                max={8}
                step={1}
                value={inputs.durationIntervals}
                onChange={(e) => update('durationIntervals', Number(e.target.value))}
                className="wfm-slider"
              />
            </div>

            <div>
              <div className="flex items-center justify-between text-xs mb-1">
                <label htmlFor="outage-spike" className="font-medium text-[#3C4043]">
                  Outage arrival spike
                </label>
                <span className="font-mono tabular-nums font-semibold text-[#C5221F]">
                  +{inputs.volumeSpikePct}%
                </span>
              </div>
              <input
                id="outage-spike"
                type="range"
                min={20}
                max={220}
                step={10}
                value={inputs.volumeSpikePct}
                onChange={(e) => update('volumeSpikePct', Number(e.target.value))}
                className="wfm-slider"
              />
            </div>

            <div>
              <div className="flex items-center justify-between text-xs mb-1">
                <label htmlFor="outage-aht" className="font-medium text-[#3C4043]">
                  Outage AHT inflation
                </label>
                <span className="font-mono tabular-nums font-semibold text-[#B06000]">
                  +{inputs.ahtInflationPct}%
                </span>
              </div>
              <input
                id="outage-aht"
                type="range"
                min={0}
                max={60}
                step={5}
                value={inputs.ahtInflationPct}
                onChange={(e) => update('ahtInflationPct', Number(e.target.value))}
                className="wfm-slider"
              />
            </div>

            <div>
              <div className="flex items-center justify-between text-xs mb-1">
                <label htmlFor="outage-aband" className="font-medium text-[#3C4043]">
                  Backlog abandonment rate
                </label>
                <span className="font-mono tabular-nums font-semibold text-[#202124]">
                  {inputs.abandonmentRatePct}% / 30m
                </span>
              </div>
              <input
                id="outage-aband"
                type="range"
                min={5}
                max={45}
                step={1}
                value={inputs.abandonmentRatePct}
                onChange={(e) => update('abandonmentRatePct', Number(e.target.value))}
                className="wfm-slider"
              />
            </div>
          </div>

          <div className="pt-4 border-t border-[#E8EAED] space-y-3.5">
            <div className="flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-[#34A853]" aria-hidden="true" />
              <h2 className="text-sm font-semibold text-[#202124]">Recovery intervention playbook</h2>
            </div>

            <div>
              <div className="flex items-center justify-between text-xs mb-1">
                <label htmlFor="outage-ot" className="font-medium text-[#3C4043]">
                  Emergency OT / Flex agents
                </label>
                <span className="font-mono tabular-nums font-semibold text-[#137333]">
                  +{inputs.otExtraAgents} avail.
                </span>
              </div>
              <input
                id="outage-ot"
                type="range"
                min={0}
                max={14}
                step={1}
                value={inputs.otExtraAgents}
                onChange={(e) => update('otExtraAgents', Number(e.target.value))}
                className="wfm-slider"
              />
            </div>

            <div>
              <div className="flex items-center justify-between text-xs mb-1">
                <label htmlFor="outage-lag" className="font-medium text-[#3C4043]">
                  OT mobilization lag
                </label>
                <span className="font-mono tabular-nums font-semibold text-[#202124]">
                  {inputs.mobilizationLagIntervals * 30} min
                </span>
              </div>
              <input
                id="outage-lag"
                type="range"
                min={0}
                max={4}
                step={1}
                value={inputs.mobilizationLagIntervals}
                onChange={(e) => update('mobilizationLagIntervals', Number(e.target.value))}
                className="wfm-slider"
              />
            </div>

            <div>
              <div className="flex items-center justify-between text-xs mb-1">
                <label htmlFor="outage-deflect" className="font-medium text-[#3C4043]">
                  Status banner / AI deflection
                </label>
                <span className="font-mono tabular-nums font-semibold text-[#1A73E8]">
                  {inputs.deflectionPct}% of spike
                </span>
              </div>
              <input
                id="outage-deflect"
                type="range"
                min={0}
                max={45}
                step={5}
                value={inputs.deflectionPct}
                onChange={(e) => update('deflectionPct', Number(e.target.value))}
                className="wfm-slider"
              />
            </div>
          </div>
        </section>

        {/* Right Charts + Callout */}
        <div className="space-y-5">
          {/* Chart 1: Backlog Hangover & Throughput Wave */}
          <section className="bg-white border border-[#DADCE0] rounded-xl p-5">
            <div className="flex flex-wrap items-baseline justify-between gap-2 mb-1.5">
              <h2 className="text-sm font-semibold text-[#202124]">
                Demand surge, service capacity &amp; carried-over backlog wave
              </h2>
              <div className="flex flex-wrap items-center gap-4 text-xs text-[#5F6368]">
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-3.5 h-[2.5px] bg-[#4285F4] inline-block" aria-hidden="true" />
                  Total Demand
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-3.5 h-[2.5px] bg-[#34A853] inline-block" aria-hidden="true" />
                  Capacity
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-3.5 h-2.5 bg-[#EA4335]/30 border border-[#EA4335] inline-block rounded-[2px]" aria-hidden="true" />
                  Ending Backlog
                </span>
              </div>
            </div>

            <div className="min-h-[20px] mb-2 text-xs font-mono tabular-nums text-[#5F6368] flex flex-wrap gap-x-3">
              {activeRow ? (
                <>
                  <span className="font-semibold text-[#202124]">{activeRow.interval}</span>
                  <span>Arrivals {formatNumber(activeRow.newArrivals, 0)}</span>
                  <span className="text-[#4285F4] font-semibold">
                    Total Demand {formatNumber(activeRow.totalDemand, 0)}
                  </span>
                  <span className="text-[#137333] font-semibold">
                    Cap {formatNumber(activeRow.capacityContacts, 0)}
                  </span>
                  <span className="text-[#C5221F] font-semibold">
                    End Backlog {formatNumber(activeRow.endingBacklog, 0)}
                  </span>
                </>
              ) : (
                <span className="font-sans">
                  Shaded amber window marks active outage; green line marks full backlog clearance.
                </span>
              )}
            </div>

            <svg
              viewBox={`0 0 ${W} ${H}`}
              className="w-full h-auto select-none"
              role="img"
              aria-label="Outage backlog carryover wave comparing total demand, service capacity, and ending backlog"
              onMouseMove={handleMouseMove}
              onMouseLeave={() => setHoverIdx(null)}
            >
              {/* Outage duration background highlight */}
              <rect
                x={outageStartX}
                y={PAD.top}
                width={Math.max(12, outageEndX - outageStartX)}
                height={PLOT_H}
                fill="#FEF7E0"
                opacity={0.9}
              />

              {/* Horizontal gridlines */}
              {[0, 0.25, 0.5, 0.75, 1].map((frac) => {
                const val = maxQueueAxis * frac;
                const y = yPos(val, maxQueueAxis);
                return (
                  <g key={frac}>
                    <line
                      x1={PAD.left}
                      y1={y}
                      x2={W - PAD.right}
                      y2={y}
                      stroke="#E8EAED"
                      strokeDasharray={frac === 0 ? undefined : '3 4'}
                    />
                    <text
                      x={PAD.left - 8}
                      y={y + 4}
                      textAnchor="end"
                      className="fill-[#5F6368] text-[11px]"
                      style={{ fontFamily: 'var(--font-mono)' }}
                    >
                      {Math.round(val)}
                    </text>
                  </g>
                );
              })}

              {/* X-axis ticks */}
              {rows.map((r, i) =>
                i % 3 === 0 || i === count - 1 ? (
                  <text
                    key={r.interval}
                    x={xPos(i, count)}
                    y={H - 9}
                    textAnchor="middle"
                    className="fill-[#5F6368] text-[11px]"
                    style={{ fontFamily: 'var(--font-mono)' }}
                  >
                    {r.interval}
                  </text>
                ) : null
              )}

              {/* Recovery clearance marker */}
              {recoveryIdx >= 0 && (
                <g>
                  <line
                    x1={xPos(recoveryIdx, count)}
                    y1={PAD.top}
                    x2={xPos(recoveryIdx, count)}
                    y2={H - PAD.bottom}
                    stroke="#34A853"
                    strokeWidth={1.75}
                    strokeDasharray="4 3"
                  />
                  <text
                    x={Math.min(W - PAD.right - 4, xPos(recoveryIdx, count) + 5)}
                    y={PAD.top + 12}
                    className="fill-[#137333] text-[10px] font-semibold"
                  >
                    Cleared {rows[recoveryIdx].interval}
                  </text>
                </g>
              )}

              {/* Ending backlog shaded area */}
              <path
                d={areaPath(
                  rows.map((r) => r.endingBacklog),
                  maxQueueAxis
                )}
                fill="#EA4335"
                opacity={0.18}
              />
              <path
                d={linePath(
                  rows.map((r) => r.endingBacklog),
                  maxQueueAxis
                )}
                fill="none"
                stroke="#EA4335"
                strokeWidth={2.25}
              />

              {/* Capacity line */}
              <path
                d={linePath(
                  rows.map((r) => r.capacityContacts),
                  maxQueueAxis
                )}
                fill="none"
                stroke="#34A853"
                strokeWidth={2.25}
              />

              {/* Total demand (new + carryover) */}
              <path
                d={linePath(
                  rows.map((r) => r.totalDemand),
                  maxQueueAxis
                )}
                fill="none"
                stroke="#4285F4"
                strokeWidth={2.75}
              />

              {hoverIdx !== null && activeRow && (
                <g>
                  <line
                    x1={xPos(hoverIdx, count)}
                    y1={PAD.top}
                    x2={xPos(hoverIdx, count)}
                    y2={H - PAD.bottom}
                    stroke="#5F6368"
                    strokeWidth={1}
                    strokeDasharray="3 3"
                  />
                  <circle
                    cx={xPos(hoverIdx, count)}
                    cy={yPos(activeRow.totalDemand, maxQueueAxis)}
                    r={4.5}
                    fill="#4285F4"
                    stroke="#FFFFFF"
                    strokeWidth={1.5}
                  />
                  <circle
                    cx={xPos(hoverIdx, count)}
                    cy={yPos(activeRow.endingBacklog, maxQueueAxis)}
                    r={4.5}
                    fill="#EA4335"
                    stroke="#FFFFFF"
                    strokeWidth={1.5}
                  />
                </g>
              )}
            </svg>
          </section>

          {/* Chart 2: Naive Erlang C vs Carryover-Adjusted SL */}
          <section className="bg-white border border-[#DADCE0] rounded-xl p-5">
            <div className="flex flex-wrap items-baseline justify-between gap-2 mb-1.5">
              <h2 className="text-sm font-semibold text-[#202124]">
                Why standard Erlang C misleads: Naive vs. Carryover-adjusted SL
              </h2>
              <div className="flex flex-wrap items-center gap-4 text-xs text-[#5F6368]">
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-3.5 h-0 border-t-2 border-dashed border-[#4285F4] inline-block" aria-hidden="true" />
                  Naive Erlang C (Memoryless)
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-3.5 h-[2.5px] bg-[#EA4335] inline-block" aria-hidden="true" />
                  Carryover-Adjusted SL
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-3.5 h-0 border-t-2 border-dashed border-[#F9AB00] inline-block" aria-hidden="true" />
                  Target ({inputs.targetSlPct}%)
                </span>
              </div>
            </div>

            <div className="min-h-[20px] mb-2 text-xs font-mono tabular-nums text-[#5F6368] flex flex-wrap gap-x-3">
              {activeRow ? (
                <>
                  <span className="font-semibold text-[#202124]">{activeRow.interval}</span>
                  <span className="text-[#1A73E8]">
                    Naive SL {formatNumber(activeRow.naiveErlangSl * 100, 1)}%
                  </span>
                  <span className="text-[#C5221F] font-semibold">
                    Carryover SL {formatNumber(activeRow.carryoverEffectiveSl * 100, 1)}%
                  </span>
                  <span>
                    Gap −{formatNumber(Math.max(0, (activeRow.naiveErlangSl - activeRow.carryoverEffectiveSl) * 100), 1)} pp
                  </span>
                </>
              ) : (
                <span className="font-sans">
                  Notice how Naive Erlang C rebounds immediately after the outage while real carryover SL stays depressed.
                </span>
              )}
            </div>

            <svg
              viewBox={`0 0 ${W} ${H}`}
              className="w-full h-auto select-none"
              role="img"
              aria-label="Comparison of naive memoryless Erlang C service level versus carryover-adjusted service level"
              onMouseMove={handleMouseMove}
              onMouseLeave={() => setHoverIdx(null)}
            >
              {[0, 0.25, 0.5, 0.75, 1].map((tick) => {
                const y = yPos(tick, 1);
                return (
                  <g key={tick}>
                    <line
                      x1={PAD.left}
                      y1={y}
                      x2={W - PAD.right}
                      y2={y}
                      stroke="#E8EAED"
                      strokeDasharray={tick === 0 ? undefined : '3 4'}
                    />
                    <text
                      x={PAD.left - 8}
                      y={y + 4}
                      textAnchor="end"
                      className="fill-[#5F6368] text-[11px]"
                      style={{ fontFamily: 'var(--font-mono)' }}
                    >
                      {Math.round(tick * 100)}%
                    </text>
                  </g>
                );
              })}

              {rows.map((r, i) =>
                i % 3 === 0 || i === count - 1 ? (
                  <text
                    key={r.interval}
                    x={xPos(i, count)}
                    y={H - 9}
                    textAnchor="middle"
                    className="fill-[#5F6368] text-[11px]"
                    style={{ fontFamily: 'var(--font-mono)' }}
                  >
                    {r.interval}
                  </text>
                ) : null
              )}

              {/* Target SL */}
              <line
                x1={PAD.left}
                y1={yPos(inputs.targetSlPct / 100, 1)}
                x2={W - PAD.right}
                y2={yPos(inputs.targetSlPct / 100, 1)}
                stroke="#F9AB00"
                strokeWidth={1.75}
                strokeDasharray="6 4"
              />

              {/* Naive Erlang C SL */}
              <path
                d={linePath(
                  rows.map((r) => r.naiveErlangSl),
                  1
                )}
                fill="none"
                stroke="#4285F4"
                strokeWidth={2}
                strokeDasharray="5 4"
              />

              {/* Carryover-adjusted SL */}
              <path
                d={linePath(
                  rows.map((r) => r.carryoverEffectiveSl),
                  1
                )}
                fill="none"
                stroke="#EA4335"
                strokeWidth={2.75}
              />

              {hoverIdx !== null && activeRow && (
                <g>
                  <line
                    x1={xPos(hoverIdx, count)}
                    y1={PAD.top}
                    x2={xPos(hoverIdx, count)}
                    y2={H - PAD.bottom}
                    stroke="#5F6368"
                    strokeWidth={1}
                    strokeDasharray="3 3"
                  />
                  <circle
                    cx={xPos(hoverIdx, count)}
                    cy={yPos(activeRow.naiveErlangSl, 1)}
                    r={4}
                    fill="#4285F4"
                    stroke="#FFFFFF"
                    strokeWidth={1.5}
                  />
                  <circle
                    cx={xPos(hoverIdx, count)}
                    cy={yPos(activeRow.carryoverEffectiveSl, 1)}
                    r={4.5}
                    fill="#EA4335"
                    stroke="#FFFFFF"
                    strokeWidth={1.5}
                  />
                </g>
              )}
            </svg>
          </section>

          {/* Operational Takeaway Callout */}
          <section
            className={`border rounded-xl p-4 flex items-start gap-3 text-xs leading-relaxed ${
              summary.recoveryInterval === null || summary.hiddenSlPenaltyPp > 5
                ? 'bg-[#FCE8E6]/60 border-[#F4C7C3] text-[#7A1C16]'
                : 'bg-[#E6F4EA]/60 border-[#CEEAD6] text-[#135327]'
            }`}
          >
            {summary.recoveryInterval === null || summary.hiddenSlPenaltyPp > 5 ? (
              <AlertTriangle className="w-4 h-4 text-[#C5221F] shrink-0 mt-0.5" aria-hidden="true" />
            ) : (
              <CheckCircle2 className="w-4 h-4 text-[#137333] shrink-0 mt-0.5" aria-hidden="true" />
            )}
            <div>
              <strong className="font-semibold">
                {summary.recoveryInterval === null
                  ? 'Queue does not recover before shift close.'
                  : `Queue clears by ${summary.recoveryInterval} (+${formatNumber(summary.recoveryHoursAfterOutageEnd, 1)}h post-outage).`}
              </strong>{' '}
              Standard memoryless Erlang C overstates weighted day SL by{' '}
              <span className="font-mono font-semibold">
                +{formatNumber(Math.max(0, summary.hiddenSlPenaltyPp), 1)} pp
              </span>{' '}
              because it drops unserved contacts at each half-hour boundary. Under this scenario,{' '}
              <span className="font-mono font-semibold">{formatNumber(summary.totalAbandoned, 0)}</span> contacts
              abandon during peak congestion. Test adding <strong>Emergency OT agents</strong> or{' '}
              <strong>Status Banner Deflection</strong> to compress recovery lag.
            </div>
          </section>
        </div>
      </div>

      {/* Carryover Ledger Table */}
      <section className="bg-white border border-[#DADCE0] rounded-xl overflow-hidden">
        <div className="px-5 py-3.5 border-b border-[#E8EAED] flex items-center justify-between gap-2">
          <h2 className="text-sm font-semibold text-[#202124]">Interval backlog carryover ledger</h2>
          <span className="text-xs text-[#5F6368]">Hover rows to inspect interval trajectories above</span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-xs border-collapse">
            <thead>
              <tr className="bg-[#F8F9FA] text-[#5F6368] border-b border-[#DADCE0]">
                <th className="py-2.5 px-3 text-left font-medium">Time</th>
                <th className="py-2.5 px-3 text-left font-medium">State</th>
                <th className="py-2.5 px-3 text-right font-medium">Arrivals</th>
                <th className="py-2.5 px-3 text-right font-medium">Carry-In</th>
                <th className="py-2.5 px-3 text-right font-medium">Capacity</th>
                <th className="py-2.5 px-3 text-right font-medium">Served</th>
                <th className="py-2.5 px-3 text-right font-medium">Abandoned</th>
                <th className="py-2.5 px-3 text-right font-medium">Carry-Out</th>
                <th className="py-2.5 px-3 text-right font-medium">Naive SL</th>
                <th className="py-2.5 px-3 text-right font-medium">Carryover SL</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E8EAED] font-mono tabular-nums">
              {rows.map((r, idx) => (
                <tr
                  key={r.interval}
                  onMouseEnter={() => setHoverIdx(idx)}
                  onMouseLeave={() => setHoverIdx(null)}
                  className={`transition-colors ${
                    hoverIdx === idx
                      ? 'bg-[#E8F0FE]/70'
                      : r.inOutage
                        ? 'bg-[#FEF7E0]/45 hover:bg-[#FEF7E0]/80'
                        : 'hover:bg-[#F8F9FA]'
                  }`}
                >
                  <td className="py-2.5 px-3 text-left font-semibold text-[#202124]">{r.interval}</td>
                  <td className="py-2.5 px-3 text-left font-sans text-[11px]">
                    {r.inOutage ? (
                      <span className="font-semibold text-[#C5221F]">
                        Outage{r.otActive ? ' + OT' : ''}
                      </span>
                    ) : r.incomingBacklog >= 1 ? (
                      <span className="font-medium text-[#B06000]">
                        Hangover{r.otActive ? ' + OT' : ''}
                      </span>
                    ) : (
                      <span className="text-[#5F6368]">Nominal</span>
                    )}
                  </td>
                  <td className="py-2.5 px-3 text-right text-[#202124]">{formatNumber(r.newArrivals, 0)}</td>
                  <td className="py-2.5 px-3 text-right text-[#B06000]">
                    {r.incomingBacklog >= 0.5 ? formatNumber(r.incomingBacklog, 0) : '0'}
                  </td>
                  <td className="py-2.5 px-3 text-right text-[#137333]">{formatNumber(r.capacityContacts, 0)}</td>
                  <td className="py-2.5 px-3 text-right text-[#3C4043]">{formatNumber(r.servedContacts, 0)}</td>
                  <td className="py-2.5 px-3 text-right text-[#C5221F]">
                    {r.abandonedContacts >= 0.5 ? formatNumber(r.abandonedContacts, 0) : '0'}
                  </td>
                  <td
                    className={`py-2.5 px-3 text-right font-semibold ${
                      r.endingBacklog >= 1 ? 'text-[#C5221F]' : 'text-[#5F6368]'
                    }`}
                  >
                    {r.endingBacklog >= 0.5 ? formatNumber(r.endingBacklog, 0) : '0'}
                  </td>
                  <td className="py-2.5 px-3 text-right text-[#1A73E8]">
                    {formatNumber(r.naiveErlangSl * 100, 1)}%
                  </td>
                  <td
                    className={`py-2.5 px-3 text-right font-semibold ${
                      r.carryoverEffectiveSl < inputs.targetSlPct / 100 ? 'text-[#C5221F]' : 'text-[#137333]'
                    }`}
                  >
                    {formatNumber(r.carryoverEffectiveSl * 100, 1)}%
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
};
