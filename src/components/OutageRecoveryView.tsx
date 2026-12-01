import React, { useMemo, useState } from 'react';
import { AlertTriangle, CheckCircle2, Flame, ShieldCheck } from 'lucide-react';
import type { RawIntervalRecord } from '../lib/erlang';
import { formatNumber } from '../lib/erlang';
import {
  DEFAULT_OUTAGE_INPUTS,
  simulateOutageCarryover,
  type OutageScenarioInputs,
} from '../lib/outageCarryover';
import { FloatingChartTip, InfoTooltip } from './InfoTooltip';

interface OutageRecoveryViewProps {
  records: RawIntervalRecord[];
  region: string;
  queue: string;
  date: string;
  product: string;
  channel: string;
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
  product,
  channel,
}) => {
  const [inputs, setInputs] = useState<OutageScenarioInputs>({ ...DEFAULT_OUTAGE_INPUTS });
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);
  const [hoverChart, setHoverChart] = useState<'backlog' | 'sl' | null>(null);
  const [mousePos, setMousePos] = useState<{ x: number; y: number } | null>(null);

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

  const makeMouseMove =
    (chart: 'backlog' | 'sl') => (e: React.MouseEvent<SVGSVGElement>) => {
      if (count === 0) return;
      const rect = e.currentTarget.getBoundingClientRect();
      const relX = ((e.clientX - rect.left) / rect.width) * W;
      if (relX < PAD.left - 8 || relX > W - PAD.right + 8) {
        setHoverIdx(null);
        setHoverChart(null);
        setMousePos(null);
        return;
      }
      const idx = Math.max(0, Math.min(count - 1, Math.round(((relX - PAD.left) / PLOT_W) * (count - 1))));
      setHoverIdx(idx);
      setHoverChart(chart);
      setMousePos({ x: e.clientX, y: e.clientY });
    };

  const handleMouseLeave = () => {
    setHoverIdx(null);
    setHoverChart(null);
    setMousePos(null);
  };

  const intervalLabels = records.map((r) => r.interval);

  return (
    <div className="space-y-5">
      {/* Header & KPI Strip */}
      <section className="bg-white border border-[#DADCE0] rounded-xl overflow-hidden">
        <div className="px-5 py-3.5 border-b border-[#E8EAED] flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-[15px] font-semibold text-[#202124]">
              Outage Backlog &amp; Queue Recovery Planner
            </h1>
            <p className="text-xs text-[#5F6368] mt-0.5">
              Tracks unanswered contacts spilling into later half-hours after an outage for {product}, {channel}, {region} ({queue}, {date}).
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setInputs({ ...DEFAULT_OUTAGE_INPUTS })}
              className="px-3 py-2 text-xs font-medium text-[#C5221F] bg-[#FCE8E6]/60 hover:bg-[#FCE8E6] border border-[#F4C7C3] rounded-lg transition-colors whitespace-nowrap"
            >
              No-Action 2h Outage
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
              Fast OT + Status Banner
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
              Heavy Outage (90m Delay)
            </button>
          </div>
        </div>

        <div className="grid grid-cols-2 xl:grid-cols-4 divide-y xl:divide-y-0 divide-[#E8EAED]">
          <InfoTooltip
            title="Peak Waiting Backlog"
            body={`Highest number of unanswered contacts piled up at the end of any 30-minute window. At shift close, ${formatNumber(summary.endingBacklogAtClose, 0)} contacts still remain waiting.`}
            accentColor="#EA4335"
            className="p-5 border-r border-[#E8EAED] hover:bg-[#F8F9FA]/70 transition-colors"
          >
            <div className="text-xs text-[#5F6368]">Peak Waiting Backlog</div>
            <div
              className={`text-2xl font-semibold font-mono tabular-nums mt-1.5 ${
                summary.peakBacklog > 15 ? 'text-[#C5221F]' : 'text-[#202124]'
              }`}
            >
              {formatNumber(summary.peakBacklog, 0)} contacts
            </div>
            <div className="text-xs font-mono tabular-nums text-[#5F6368] mt-1">
              Left at close: {formatNumber(summary.endingBacklogAtClose, 0)}, Deflected:{' '}
              {formatNumber(summary.totalDeflected, 0)}
            </div>
          </InfoTooltip>

          <InfoTooltip
            title="Full Queue Recovery Time"
            body={
              summary.recoveryInterval
                ? `First half-hour after the outage ends where the waiting backlog drops back to zero (${summary.recoveryInterval}).`
                : 'The backlog never clears before 16:00 close, meaning spillover carries into the next shift.'
            }
            accentColor={summary.recoveryInterval ? '#34A853' : '#EA4335'}
            className="p-5 xl:border-r border-[#E8EAED] hover:bg-[#F8F9FA]/70 transition-colors"
          >
            <div className="text-xs text-[#5F6368]">Queue Fully Clears At</div>
            <div
              className={`text-2xl font-semibold font-mono tabular-nums mt-1.5 ${
                summary.recoveryInterval === null ? 'text-[#C5221F]' : 'text-[#137333]'
              }`}
            >
              {summary.recoveryInterval ?? 'Not Cleared'}
            </div>
            <div className="text-xs text-[#5F6368] mt-1">
              {summary.recoveryHoursAfterOutageEnd !== null
                ? `+${formatNumber(summary.recoveryHoursAfterOutageEnd, 1)} hrs after outage ends`
                : 'Backlog still active past 16:00 close'}
            </div>
          </InfoTooltip>

          <InfoTooltip
            title="Hidden Backlog Speed Drop"
            body={`Standard Erlang C resets the queue every 30 minutes and predicts ${formatNumber(summary.naiveWeightedSl * 100, 1)}% SL. Counting real backlog lowers actual day SL to ${formatNumber(summary.effectiveWeightedSl * 100, 1)}%.`}
            accentColor="#F9AB00"
            className="p-5 border-r border-[#E8EAED] hover:bg-[#F8F9FA]/70 transition-colors"
          >
            <div className="text-xs text-[#5F6368]">Hidden Backlog SL Drop</div>
            <div className="text-2xl font-semibold font-mono tabular-nums text-[#B06000] mt-1.5">
              -{formatNumber(Math.max(0, summary.hiddenSlPenaltyPp), 1)} pp
            </div>
            <div className="text-xs font-mono tabular-nums text-[#5F6368] mt-1">
              Standard {formatNumber(summary.naiveWeightedSl * 100, 1)}% vs. Real{' '}
              {formatNumber(summary.effectiveWeightedSl * 100, 1)}%
            </div>
          </InfoTooltip>

          <InfoTooltip
            title="Lost Customers & Overtime Cost"
            body={`Estimated customers who give up waiting (${formatNumber(summary.totalAbandoned, 0)} contacts, or ${formatNumber(summary.abandonmentSharePct, 1)}% of arrivals) alongside emergency overtime pay at 1.5x normal hourly wage.`}
            accentColor="#4285F4"
            className="p-5 hover:bg-[#F8F9FA]/70 transition-colors"
          >
            <div className="text-xs text-[#5F6368]">Abandoned / Overtime Spend</div>
            <div className="text-2xl font-semibold font-mono tabular-nums text-[#202124] mt-1.5">
              {formatNumber(summary.totalAbandoned, 0)}
              <span className="text-[#DADCE0] mx-1.5">/</span>
              <span className="text-[#1A73E8]">${formatNumber(summary.totalOtCostUsd, 0)}</span>
            </div>
            <div className="text-xs font-mono tabular-nums text-[#5F6368] mt-1">
              {formatNumber(summary.abandonmentSharePct, 1)}% gave up waiting, 1.5x OT pay
            </div>
          </InfoTooltip>
        </div>
      </section>

      {/* Main Split: Left Controls + Right Dual Charts */}
      <div className="grid grid-cols-1 xl:grid-cols-[340px_1fr] gap-5 items-start">
        {/* Outage & Playbook Controls */}
        <section className="bg-white border border-[#DADCE0] rounded-xl p-5 space-y-5">
          <div className="space-y-3.5">
            <div className="flex items-center gap-2">
              <Flame className="w-4 h-4 text-[#EA4335]" aria-hidden="true" />
              <h2 className="text-sm font-semibold text-[#202124]">Outage settings</h2>
            </div>

            <div>
              <label htmlFor="outage-start" className="block text-xs font-medium text-[#3C4043] mb-1">
                Outage start time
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
                  How long outage lasts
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
                  Extra contact surge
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
                  Longer handle time during outage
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
                  Waiters who give up each 30 min
                </label>
                <span className="font-mono tabular-nums font-semibold text-[#202124]">
                  {inputs.abandonmentRatePct}%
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
              <h2 className="text-sm font-semibold text-[#202124]">Response levers</h2>
            </div>

            <div>
              <div className="flex items-center justify-between text-xs mb-1">
                <label htmlFor="outage-ot" className="font-medium text-[#3C4043]">
                  Emergency overtime agents
                </label>
                <span className="font-mono tabular-nums font-semibold text-[#137333]">
                  +{inputs.otExtraAgents} live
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
                  Time to get OT agents online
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
                  Status banner deflection
                </label>
                <span className="font-mono tabular-nums font-semibold text-[#1A73E8]">
                  {inputs.deflectionPct}% of surge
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
              <InfoTooltip
                title="Demand, Capacity & Backlog Wave"
                body="The yellow band marks the active outage. Whenever blue total demand rises above green team capacity, red unanswered contacts spill forward into the next half-hour."
                accentColor="#EA4335"
              >
                <h2 className="text-sm font-semibold text-[#202124] cursor-help">
                  Demand surge, team capacity, and backlog wave
                </h2>
              </InfoTooltip>
              <div className="flex flex-wrap items-center gap-4 text-xs text-[#5F6368]">
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-3.5 h-[2.5px] bg-[#4285F4] inline-block" aria-hidden="true" />
                  Total Demand
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-3.5 h-[2.5px] bg-[#34A853] inline-block" aria-hidden="true" />
                  Team Capacity
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-3.5 h-2.5 bg-[#EA4335]/30 border border-[#EA4335] inline-block rounded-[2px]" aria-hidden="true" />
                  Waiting Backlog
                </span>
              </div>
            </div>

            <div className="min-h-[20px] mb-2 text-xs font-mono tabular-nums text-[#5F6368] flex flex-wrap gap-x-3">
              {activeRow ? (
                <>
                  <span className="font-semibold text-[#202124]">{activeRow.interval}</span>
                  <span>New {formatNumber(activeRow.newArrivals, 0)}</span>
                  <span className="text-[#4285F4] font-semibold">
                    Total Demand {formatNumber(activeRow.totalDemand, 0)}
                  </span>
                  <span className="text-[#137333] font-semibold">
                    Capacity {formatNumber(activeRow.capacityContacts, 0)}
                  </span>
                  <span className="text-[#C5221F] font-semibold">
                    Backlog {formatNumber(activeRow.endingBacklog, 0)}
                  </span>
                </>
              ) : (
                <span className="font-sans">
                  Hover across the chart to inspect backlog spillover for any half-hour window.
                </span>
              )}
            </div>

            <svg
              viewBox={`0 0 ${W} ${H}`}
              className="w-full h-auto select-none cursor-crosshair"
              role="img"
              aria-label="Outage backlog wave comparing total demand, team capacity, and waiting backlog"
              onMouseMove={makeMouseMove('backlog')}
              onMouseLeave={handleMouseLeave}
            >
              <rect
                x={outageStartX}
                y={PAD.top}
                width={Math.max(12, outageEndX - outageStartX)}
                height={PLOT_H}
                fill="#FEF7E0"
                opacity={0.9}
              />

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

              <path
                d={linePath(
                  rows.map((r) => r.capacityContacts),
                  maxQueueAxis
                )}
                fill="none"
                stroke="#34A853"
                strokeWidth={2.25}
              />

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

            {hoverChart === 'backlog' && activeRow && (
              <FloatingChartTip
                pos={mousePos}
                title={`Interval ${activeRow.interval} - Queue Backlog`}
                accentColor={activeRow.endingBacklog >= 1 ? '#EA4335' : '#34A853'}
                lines={[
                  { label: 'New Arrivals', value: formatNumber(activeRow.newArrivals, 0) },
                  { label: 'Carry-In Waiting', value: formatNumber(activeRow.incomingBacklog, 0), colorClass: 'text-[#B06000]' },
                  { label: 'Team Capacity', value: formatNumber(activeRow.capacityContacts, 0), colorClass: 'text-[#137333]' },
                  { label: 'Still Waiting at End', value: formatNumber(activeRow.endingBacklog, 0), colorClass: activeRow.endingBacklog >= 1 ? 'text-[#C5221F]' : 'text-[#202124]' },
                ]}
                interpretation={
                  activeRow.inOutage
                    ? `Outage is active. ${activeRow.otActive ? 'Overtime staff are helping, ' : ''}unanswered contacts roll into the next 30-min slot.`
                    : activeRow.endingBacklog >= 1
                      ? 'Outage ended, but leftover backlog is still slowing down the team.'
                      : 'Queue is clear with enough capacity to serve all incoming contacts.'
                }
              />
            )}
          </section>

          {/* Chart 2: Standard Erlang C vs Real Backlog SL */}
          <section className="bg-white border border-[#DADCE0] rounded-xl p-5">
            <div className="flex flex-wrap items-baseline justify-between gap-2 mb-1.5">
              <InfoTooltip
                title="Why Standard Formulas Mislead"
                body="The dashed blue line ignores leftover callers from earlier intervals, so it looks fine the moment the outage ends. The solid red line shows the real customer wait experience."
                accentColor="#4285F4"
              >
                <h2 className="text-sm font-semibold text-[#202124] cursor-help">
                  Standard formula vs. real backlog Service Level
                </h2>
              </InfoTooltip>
              <div className="flex flex-wrap items-center gap-4 text-xs text-[#5F6368]">
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-3.5 h-0 border-t-2 border-dashed border-[#4285F4] inline-block" aria-hidden="true" />
                  Standard Erlang C
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-3.5 h-[2.5px] bg-[#EA4335] inline-block" aria-hidden="true" />
                  Real Backlog SL
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-3.5 h-0 border-t-2 border-dashed border-[#F9AB00] inline-block" aria-hidden="true" />
                  Goal ({inputs.targetSlPct}%)
                </span>
              </div>
            </div>

            <div className="min-h-[20px] mb-2 text-xs font-mono tabular-nums text-[#5F6368] flex flex-wrap gap-x-3">
              {activeRow ? (
                <>
                  <span className="font-semibold text-[#202124]">{activeRow.interval}</span>
                  <span className="text-[#1A73E8]">
                    Standard {formatNumber(activeRow.naiveErlangSl * 100, 1)}%
                  </span>
                  <span className="text-[#C5221F] font-semibold">
                    Real SL {formatNumber(activeRow.carryoverEffectiveSl * 100, 1)}%
                  </span>
                  <span>
                    Gap -{formatNumber(Math.max(0, (activeRow.naiveErlangSl - activeRow.carryoverEffectiveSl) * 100), 1)} pp
                  </span>
                </>
              ) : (
                <span className="font-sans">
                  Notice how the standard formula bounces back immediately while real SL stays low until backlog drains.
                </span>
              )}
            </div>

            <svg
              viewBox={`0 0 ${W} ${H}`}
              className="w-full h-auto select-none cursor-crosshair"
              role="img"
              aria-label="Comparison of standard Erlang C service level versus real backlog-adjusted service level"
              onMouseMove={makeMouseMove('sl')}
              onMouseLeave={handleMouseLeave}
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

              <line
                x1={PAD.left}
                y1={yPos(inputs.targetSlPct / 100, 1)}
                x2={W - PAD.right}
                y2={yPos(inputs.targetSlPct / 100, 1)}
                stroke="#F9AB00"
                strokeWidth={1.75}
                strokeDasharray="6 4"
              />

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

            {hoverChart === 'sl' && activeRow && (
              <FloatingChartTip
                pos={mousePos}
                title={`Interval ${activeRow.interval} - Real vs. Standard SL`}
                accentColor={activeRow.carryoverEffectiveSl < inputs.targetSlPct / 100 ? '#EA4335' : '#34A853'}
                lines={[
                  { label: 'Standard Formula', value: `${formatNumber(activeRow.naiveErlangSl * 100, 1)}%`, colorClass: 'text-[#1A73E8]' },
                  {
                    label: 'Real Backlog SL',
                    value: `${formatNumber(activeRow.carryoverEffectiveSl * 100, 1)}%`,
                    colorClass: activeRow.carryoverEffectiveSl < inputs.targetSlPct / 100 ? 'text-[#C5221F]' : 'text-[#137333]',
                  },
                  {
                    label: 'Blind-Spot Gap',
                    value: `-${formatNumber(Math.max(0, (activeRow.naiveErlangSl - activeRow.carryoverEffectiveSl) * 100), 1)} pp`,
                    colorClass: 'text-[#B06000]',
                  },
                ]}
                interpretation={
                  activeRow.naiveErlangSl - activeRow.carryoverEffectiveSl > 0.08
                    ? 'Big blind spot: leftover waiting contacts are still keeping real SL far below what standard calculators predict.'
                    : 'Both models agree closely here because carried-over backlog is low or cleared.'
                }
              />
            )}
          </section>

          {/* Operational Takeaway Callout */}
          <InfoTooltip
            title="Outage Recovery Verdict"
            body="Shows when the queue returns to normal and how much extra speed loss happens because unanswered contacts carry forward."
            accentColor={summary.recoveryInterval === null || summary.hiddenSlPenaltyPp > 5 ? '#EA4335' : '#34A853'}
          >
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
                    ? 'The queue does not clear before the shift closes at 16:00.'
                    : `The queue clears by ${summary.recoveryInterval} (+${formatNumber(summary.recoveryHoursAfterOutageEnd, 1)} hrs after the outage ends).`}
                </strong>{' '}
                A standard formula overstates full-day Service Level by{' '}
                <span className="font-mono font-semibold">
                  +{formatNumber(Math.max(0, summary.hiddenSlPenaltyPp), 1)} pp
                </span>{' '}
                because it ignores leftover contacts. In this test,{' '}
                <span className="font-mono font-semibold">{formatNumber(summary.totalAbandoned, 0)}</span> customers give up waiting. Try adding <strong>Emergency overtime agents</strong> or a{' '}
                <strong>Status banner</strong> to recover faster.
              </div>
            </section>
          </InfoTooltip>
        </div>
      </div>

      {/* Carryover Ledger Table */}
      <section className="bg-white border border-[#DADCE0] rounded-xl overflow-hidden">
        <div className="px-5 py-3.5 border-b border-[#E8EAED] flex items-center justify-between gap-2">
          <h2 className="text-sm font-semibold text-[#202124]">Half-hour backlog breakdown</h2>
          <span className="text-xs text-[#5F6368]">Hover any row to highlight that time slot in both charts</span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-xs border-collapse">
            <thead>
              <tr className="bg-[#F8F9FA] text-[#5F6368] border-b border-[#DADCE0]">
                <th className="py-2.5 px-3 text-left font-medium">Time</th>
                <th className="py-2.5 px-3 text-left font-medium">Status</th>
                <th className="py-2.5 px-3 text-right font-medium">New</th>
                <th className="py-2.5 px-3 text-right font-medium">Carry-In</th>
                <th className="py-2.5 px-3 text-right font-medium">Capacity</th>
                <th className="py-2.5 px-3 text-right font-medium">Answered</th>
                <th className="py-2.5 px-3 text-right font-medium">Gave Up</th>
                <th className="py-2.5 px-3 text-right font-medium">Carry-Out</th>
                <th className="py-2.5 px-3 text-right font-medium">Standard SL</th>
                <th className="py-2.5 px-3 text-right font-medium">Real SL</th>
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
                        Spillover{r.otActive ? ' + OT' : ''}
                      </span>
                    ) : (
                      <span className="text-[#5F6368]">Normal</span>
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
