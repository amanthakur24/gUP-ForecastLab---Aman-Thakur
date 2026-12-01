import React, { useMemo, useState } from 'react';
import { AlertTriangle, CheckCircle2, Scale } from 'lucide-react';
import type { RawIntervalRecord } from '../lib/erlang';
import { formatNumber, formatSigned } from '../lib/erlang';
import {
  computeCostSlaFrontier,
  DEFAULT_FRONTIER_INPUTS,
  type FrontierInputs,
  type FrontierPoint,
} from '../lib/costFrontier';

interface CostFrontierViewProps {
  records: RawIntervalRecord[];
  region: string;
  queue: string;
  date: string;
}

const W = 680;
const H = 275;
const PAD = { left: 58, right: 50, top: 22, bottom: 36 };
const PLOT_W = W - PAD.left - PAD.right;
const PLOT_H = H - PAD.top - PAD.bottom;

export const CostFrontierView: React.FC<CostFrontierViewProps> = ({
  records,
  region,
  queue,
  date,
}) => {
  const [inputs, setInputs] = useState<FrontierInputs>({ ...DEFAULT_FRONTIER_INPUTS });
  const [selectedShiftPct, setSelectedShiftPct] = useState<number>(-9); // Default to Finance -9% cut to make trade-off immediately vivid!

  const frontier = useMemo(() => computeCostSlaFrontier(records, inputs), [records, inputs]);
  const points = frontier.points;

  const selectedPoint = useMemo(
    () => points.find((p) => p.staffShiftPct === selectedShiftPct) ?? frontier.baselinePoint,
    [points, selectedShiftPct, frontier.baselinePoint]
  );

  // Marginal cost per +1 pp SL around selected point
  const marginalCostPerPp = useMemo(() => {
    const idx = points.findIndex((p) => p.staffShiftPct === selectedPoint.staffShiftPct);
    const next = points[idx + 1];
    if (!next) return null;
    const dSlPp = (next.weightedSl - selectedPoint.weightedSl) * 100;
    if (dSlPp < 0.05) return null;
    const dLabor = next.totalLaborCost - selectedPoint.totalLaborCost;
    return dLabor / dSlPp;
  }, [points, selectedPoint]);

  const update = <K extends keyof FrontierInputs>(key: K, val: FrontierInputs[K]) => {
    setInputs((prev) => ({ ...prev, [key]: val }));
  };

  const maxCostAxis = Math.max(
    500,
    Math.ceil(Math.max(...points.map((p) => p.totalEconomicCost), 1) * 1.12 / 100) * 100
  );

  const xPos = (idx: number) =>
    points.length <= 1 ? PAD.left + PLOT_W / 2 : PAD.left + (idx * PLOT_W) / (points.length - 1);
  const yCost = (usd: number) => PAD.top + (1 - Math.min(maxCostAxis, Math.max(0, usd)) / maxCostAxis) * PLOT_H;
  const ySl = (sl: number) => PAD.top + (1 - Math.min(1, Math.max(0, sl))) * PLOT_H;

  const pathFor = (vals: number[], yFn: (v: number) => number) =>
    vals.map((v, i) => `${i === 0 ? 'M' : 'L'} ${xPos(i).toFixed(2)} ${yFn(v).toFixed(2)}`).join(' ');

  const optIdx = points.findIndex((p) => p.staffShiftPct === frontier.optimalPoint.staffShiftPct);
  const selIdx = points.findIndex((p) => p.staffShiftPct === selectedPoint.staffShiftPct);

  const handleChartInteraction = (e: React.MouseEvent<SVGSVGElement>) => {
    if (points.length === 0) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const relX = ((e.clientX - rect.left) / rect.width) * W;
    const clamped = Math.max(PAD.left, Math.min(W - PAD.right, relX));
    const idx = Math.max(
      0,
      Math.min(points.length - 1, Math.round(((clamped - PAD.left) / PLOT_W) * (points.length - 1)))
    );
    setSelectedShiftPct(points[idx].staffShiftPct);
  };

  const comparisonScenarios: { label: string; tag: string; point: FrontierPoint }[] = [
    { label: 'Finance Cut (−9%)', tag: 'Budget push', point: frontier.financeCutPoint },
    { label: 'Current Baseline (0%)', tag: 'Status quo', point: frontier.baselinePoint },
    {
      label: `Economic Optimum (${frontier.optimalPoint.staffShiftPct > 0 ? '+' : ''}${frontier.optimalPoint.staffShiftPct}%)`,
      tag: 'Min total cost',
      point: frontier.optimalPoint,
    },
    {
      label: `Selected (${selectedPoint.staffShiftPct > 0 ? '+' : ''}${selectedPoint.staffShiftPct}%)`,
      tag: 'Cursor',
      point: selectedPoint,
    },
  ];
  const maxBarCost = Math.max(...comparisonScenarios.map((c) => c.point.totalEconomicCost), 1);

  const diffFromOptUsd = selectedPoint.totalEconomicCost - frontier.optimalPoint.totalEconomicCost;

  return (
    <div className="space-y-5">
      {/* Header & Executive KPI Strip */}
      <section className="bg-white border border-[#DADCE0] rounded-xl overflow-hidden">
        <div className="px-5 py-3.5 border-b border-[#E8EAED] flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-[15px] font-semibold text-[#202124]">
              Cost–SLA Trade-Off Frontier &amp; Vendor Penalty Modeler
            </h1>
            <p className="text-xs text-[#5F6368] mt-0.5">
              Parametric sweep (−30% to +30% staffing) seeded from {region} · {queue} · {date}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setSelectedShiftPct(frontier.optimalPoint.staffShiftPct)}
              className="px-3.5 py-2 text-xs font-semibold text-[#202124] bg-[#FBBC05] hover:bg-[#F9AB00] rounded-lg transition-colors whitespace-nowrap"
            >
              Snap to Economic Optimum ({frontier.optimalPoint.staffShiftPct > 0 ? '+' : ''}
              {frontier.optimalPoint.staffShiftPct}%)
            </button>
            <button
              type="button"
              onClick={() => setSelectedShiftPct(-9)}
              className="px-3 py-2 text-xs font-medium text-[#3C4043] bg-white hover:bg-[#F8F9FA] border border-[#DADCE0] rounded-lg transition-colors whitespace-nowrap"
            >
              Test Finance Cut (−9%)
            </button>
            <button
              type="button"
              onClick={() => {
                setInputs({ ...DEFAULT_FRONTIER_INPUTS });
                setSelectedShiftPct(0);
              }}
              className="px-3 py-2 text-xs font-medium text-[#3C4043] bg-white hover:bg-[#F8F9FA] border border-[#DADCE0] rounded-lg transition-colors whitespace-nowrap"
            >
              Baseline (0%)
            </button>
          </div>
        </div>

        <div className="grid grid-cols-2 xl:grid-cols-4 divide-y xl:divide-y-0 divide-[#E8EAED]">
          <div className="p-5 border-r border-[#E8EAED]">
            <div className="text-xs text-[#5F6368]">Economic Optimum (Knee of Curve)</div>
            <div className="text-2xl font-semibold font-mono tabular-nums text-[#B06000] mt-1.5">
              {frontier.optimalPoint.staffShiftPct > 0 ? '+' : ''}
              {frontier.optimalPoint.staffShiftPct}% staffing
            </div>
            <div className="text-xs font-mono tabular-nums text-[#5F6368] mt-1">
              Min total cost ${formatNumber(frontier.optimalPoint.totalEconomicCost, 0)} · SL{' '}
              {formatNumber(frontier.optimalPoint.weightedSl * 100, 1)}%
            </div>
          </div>

          <div className="p-5 xl:border-r border-[#E8EAED]">
            <div className="text-xs text-[#5F6368]">
              Selected Point ({selectedPoint.staffShiftPct > 0 ? '+' : ''}
              {selectedPoint.staffShiftPct}%) Total Cost
            </div>
            <div
              className={`text-2xl font-semibold font-mono tabular-nums mt-1.5 ${
                diffFromOptUsd > 50 ? 'text-[#C5221F]' : 'text-[#137333]'
              }`}
            >
              ${formatNumber(selectedPoint.totalEconomicCost, 0)}
            </div>
            <div className="text-xs font-mono tabular-nums text-[#5F6368] mt-1">
              {diffFromOptUsd <= 1
                ? 'At minimum total economic cost'
                : `+$${formatNumber(diffFromOptUsd, 0)} above economic optimum`}
            </div>
          </div>

          <div className="p-5 border-r border-[#E8EAED]">
            <div className="text-xs text-[#5F6368]">Selected Modeled SL · Penalty</div>
            <div
              className={`text-2xl font-semibold font-mono tabular-nums mt-1.5 ${
                selectedPoint.slGapPp > 0 ? 'text-[#C5221F]' : 'text-[#137333]'
              }`}
            >
              {formatNumber(selectedPoint.weightedSl * 100, 1)}%
              <span className="text-[#DADCE0] mx-1.5">/</span>
              <span className="text-[#202124]">${formatNumber(selectedPoint.slaPenaltyCost, 0)}</span>
            </div>
            <div className="text-xs font-mono tabular-nums text-[#5F6368] mt-1">
              {selectedPoint.slGapPp > 0
                ? `${formatNumber(selectedPoint.slGapPp, 1)} pp below ${inputs.targetSlPct}% target`
                : `Meets ${inputs.targetSlPct}% SLA target ($0 penalty)`}
            </div>
          </div>

          <div className="p-5">
            <div className="text-xs text-[#5F6368]">Marginal Labor Cost per +1 pp SL</div>
            <div className="text-2xl font-semibold font-mono tabular-nums text-[#1A73E8] mt-1.5">
              {marginalCostPerPp !== null ? `$${formatNumber(marginalCostPerPp, 0)}/pp` : 'Saturated'}
            </div>
            <div className="text-xs text-[#5F6368] mt-1">
              {marginalCostPerPp !== null
                ? `Next +3% staff step vs. $${inputs.slaPenaltyPerPpUsd}/pp penalty`
                : 'SL near 100% ceiling (diminishing returns)'}
            </div>
          </div>
        </div>
      </section>

      {/* Main Split: Controls + Frontier Chart */}
      <div className="grid grid-cols-1 xl:grid-cols-[340px_1fr] gap-5 items-start">
        {/* Controls */}
        <section className="bg-white border border-[#DADCE0] rounded-xl p-5 space-y-4">
          <div className="flex items-center gap-2">
            <Scale className="w-4 h-4 text-[#1A73E8]" aria-hidden="true" />
            <h2 className="text-sm font-semibold text-[#202124]">Economic &amp; contract parameters</h2>
          </div>

          <div>
            <div className="flex items-center justify-between text-xs mb-1">
              <label htmlFor="fr-cursor" className="font-medium text-[#202124]">
                Inspect staffing shift (cursor)
              </label>
              <span className="font-mono tabular-nums font-semibold text-[#1A73E8]">
                {selectedPoint.staffShiftPct > 0 ? '+' : ''}
                {selectedPoint.staffShiftPct}%
              </span>
            </div>
            <input
              id="fr-cursor"
              type="range"
              min={-30}
              max={30}
              step={3}
              value={selectedPoint.staffShiftPct}
              onChange={(e) => setSelectedShiftPct(Number(e.target.value))}
              className="wfm-slider"
            />
          </div>

          <div>
            <div className="flex items-center justify-between text-xs mb-1">
              <label htmlFor="fr-demand" className="font-medium text-[#3C4043]">
                Demand stress overlay
              </label>
              <span className="font-mono tabular-nums font-semibold text-[#C5221F]">
                {inputs.demandStressPct > 0 ? '+' : ''}
                {inputs.demandStressPct}%
              </span>
            </div>
            <input
              id="fr-demand"
              type="range"
              min={-20}
              max={45}
              step={5}
              value={inputs.demandStressPct}
              onChange={(e) => update('demandStressPct', Number(e.target.value))}
              className="wfm-slider"
            />
          </div>

          <div>
            <div className="flex items-center justify-between text-xs mb-1">
              <label htmlFor="fr-penalty" className="font-medium text-[#3C4043]">
                Contractual SLA penalty ($/pp)
              </label>
              <span className="font-mono tabular-nums font-semibold text-[#B06000]">
                ${inputs.slaPenaltyPerPpUsd}/pp
              </span>
            </div>
            <input
              id="fr-penalty"
              type="range"
              min={0}
              max={450}
              step={20}
              value={inputs.slaPenaltyPerPpUsd}
              onChange={(e) => update('slaPenaltyPerPpUsd', Number(e.target.value))}
              className="wfm-slider"
            />
          </div>

          <div>
            <div className="flex items-center justify-between text-xs mb-1">
              <label htmlFor="fr-ot" className="font-medium text-[#3C4043]">
                Overtime rate multiplier (&gt;0% staff)
              </label>
              <span className="font-mono tabular-nums font-semibold text-[#202124]">
                {inputs.otPremiumMultiplier.toFixed(2)}×
              </span>
            </div>
            <input
              id="fr-ot"
              type="range"
              min={1.25}
              max={2.0}
              step={0.05}
              value={inputs.otPremiumMultiplier}
              onChange={(e) => update('otPremiumMultiplier', Number(e.target.value))}
              className="wfm-slider"
            />
          </div>

          <div>
            <div className="flex items-center justify-between text-xs mb-1">
              <label htmlFor="fr-target" className="font-medium text-[#3C4043]">
                Contractual Target SL
              </label>
              <span className="font-mono tabular-nums font-semibold text-[#202124]">
                {inputs.targetSlPct}%
              </span>
            </div>
            <input
              id="fr-target"
              type="range"
              min={70}
              max={90}
              step={1}
              value={inputs.targetSlPct}
              onChange={(e) => update('targetSlPct', Number(e.target.value))}
              className="wfm-slider"
            />
          </div>

          <label className="flex items-center justify-between gap-3 pt-2 border-t border-[#E8EAED] cursor-pointer">
            <span className="text-xs font-medium text-[#3C4043]">
              Include indirect re-contact friction ($2.50/delayed)
            </span>
            <input
              type="checkbox"
              checked={inputs.includeIndirectFriction}
              onChange={(e) => update('includeIndirectFriction', e.target.checked)}
              className="w-4 h-4 accent-[#1A73E8] rounded"
            />
          </label>
        </section>

        {/* Right Dual Visualizations */}
        <div className="space-y-5">
          {/* Interactive Dual-Axis Frontier Curve */}
          <section className="bg-white border border-[#DADCE0] rounded-xl p-5">
            <div className="flex flex-wrap items-baseline justify-between gap-2 mb-1.5">
              <h2 className="text-sm font-semibold text-[#202124]">
                Total economic cost vs. modeled Service Level frontier
              </h2>
              <div className="flex flex-wrap items-center gap-4 text-xs text-[#5F6368]">
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-3.5 h-[2.5px] bg-[#EA4335] inline-block" aria-hidden="true" />
                  Total Economic Cost ($)
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-3.5 h-0 border-t-2 border-dashed border-[#4285F4] inline-block" aria-hidden="true" />
                  Labor Only ($)
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-3.5 h-[2.5px] bg-[#34A853] inline-block" aria-hidden="true" />
                  Modeled SL (%)
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-full bg-[#FBBC05] border border-[#B06000] inline-block" aria-hidden="true" />
                  Optimum
                </span>
              </div>
            </div>

            <div className="min-h-[20px] mb-2 text-xs font-mono tabular-nums text-[#5F6368] flex flex-wrap gap-x-3">
              <span className="font-semibold text-[#202124]">
                Selected {selectedPoint.staffShiftPct > 0 ? '+' : ''}
                {selectedPoint.staffShiftPct}%
              </span>
              <span className="text-[#1A73E8]">Labor ${formatNumber(selectedPoint.totalLaborCost, 0)}</span>
              <span className="text-[#C5221F] font-semibold">
                Total ${formatNumber(selectedPoint.totalEconomicCost, 0)}
              </span>
              <span className="text-[#137333] font-semibold">
                SL {formatNumber(selectedPoint.weightedSl * 100, 1)}%
              </span>
              <span className="font-sans text-[#5F6368]">(Click anywhere on chart to move cursor)</span>
            </div>

            <svg
              viewBox={`0 0 ${W} ${H}`}
              className="w-full h-auto select-none cursor-crosshair"
              role="img"
              aria-label="Cost versus service level frontier sweeping staffing from minus 30 percent to plus 30 percent"
              onClick={handleChartInteraction}
            >
              {/* Left Y-Axis (Cost $) and Right Y-Axis (SL %) */}
              {[0, 0.25, 0.5, 0.75, 1].map((frac) => {
                const usd = maxCostAxis * frac;
                const y = yCost(usd);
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
                      className="fill-[#5F6368] text-[10px]"
                      style={{ fontFamily: 'var(--font-mono)' }}
                    >
                      ${Math.round(usd).toLocaleString('en-US')}
                    </text>
                    <text
                      x={W - PAD.right + 8}
                      y={y + 4}
                      textAnchor="start"
                      className="fill-[#137333] text-[10px]"
                      style={{ fontFamily: 'var(--font-mono)' }}
                    >
                      {Math.round(frac * 100)}%
                    </text>
                  </g>
                );
              })}

              {/* X-axis ticks */}
              {points.map((p, i) =>
                i % 4 === 0 || p.staffShiftPct === 0 ? (
                  <text
                    key={p.staffShiftPct}
                    x={xPos(i)}
                    y={H - 10}
                    textAnchor="middle"
                    className="fill-[#5F6368] text-[10px]"
                    style={{ fontFamily: 'var(--font-mono)' }}
                  >
                    {p.staffShiftPct > 0 ? `+${p.staffShiftPct}%` : `${p.staffShiftPct}%`}
                  </text>
                ) : null
              )}

              {/* Selected cursor vertical guide */}
              {selIdx >= 0 && (
                <line
                  x1={xPos(selIdx)}
                  y1={PAD.top}
                  x2={xPos(selIdx)}
                  y2={H - PAD.bottom}
                  stroke="#4285F4"
                  strokeWidth={1.5}
                  strokeDasharray="3 3"
                />
              )}

              {/* Labor-only cost curve */}
              <path
                d={pathFor(
                  points.map((p) => p.totalLaborCost),
                  yCost
                )}
                fill="none"
                stroke="#4285F4"
                strokeWidth={2}
                strokeDasharray="5 4"
              />

              {/* Total Economic Cost U-curve */}
              <path
                d={pathFor(
                  points.map((p) => p.totalEconomicCost),
                  yCost
                )}
                fill="none"
                stroke="#EA4335"
                strokeWidth={2.75}
              />

              {/* Modeled SL curve (right axis) */}
              <path
                d={pathFor(
                  points.map((p) => p.weightedSl),
                  ySl
                )}
                fill="none"
                stroke="#34A853"
                strokeWidth={2.5}
              />

              {/* Economic Optimum marker */}
              {optIdx >= 0 && (
                <g>
                  <circle
                    cx={xPos(optIdx)}
                    cy={yCost(frontier.optimalPoint.totalEconomicCost)}
                    r={6.5}
                    fill="#FBBC05"
                    stroke="#202124"
                    strokeWidth={2}
                  />
                  <text
                    x={xPos(optIdx)}
                    y={Math.max(PAD.top + 10, yCost(frontier.optimalPoint.totalEconomicCost) - 12)}
                    textAnchor="middle"
                    className="fill-[#202124] text-[10px] font-semibold"
                  >
                    Optimum ({frontier.optimalPoint.staffShiftPct > 0 ? '+' : ''}
                    {frontier.optimalPoint.staffShiftPct}%)
                  </text>
                </g>
              )}

              {/* Selected Cursor dots */}
              {selIdx >= 0 && (
                <g>
                  <circle
                    cx={xPos(selIdx)}
                    cy={yCost(selectedPoint.totalEconomicCost)}
                    r={5}
                    fill="#EA4335"
                    stroke="#FFFFFF"
                    strokeWidth={2}
                  />
                  <circle
                    cx={xPos(selIdx)}
                    cy={ySl(selectedPoint.weightedSl)}
                    r={5}
                    fill="#34A853"
                    stroke="#FFFFFF"
                    strokeWidth={2}
                  />
                </g>
              )}
            </svg>
          </section>

          {/* Stacked Cost Composition Comparison */}
          <section className="bg-white border border-[#DADCE0] rounded-xl p-5 space-y-4">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h2 className="text-sm font-semibold text-[#202124]">
                Cost anatomy across key executive postures
              </h2>
              <div className="flex flex-wrap items-center gap-3.5 text-xs text-[#5F6368]">
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-[2px] bg-[#4285F4]" aria-hidden="true" />
                  Straight-Time
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-[2px] bg-[#34A853]" aria-hidden="true" />
                  Overtime
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-[2px] bg-[#EA4335]" aria-hidden="true" />
                  SLA Penalty
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-[2px] bg-[#FBBC05]" aria-hidden="true" />
                  Re-contact Friction
                </span>
              </div>
            </div>

            <div className="space-y-3">
              {comparisonScenarios.map((item) => {
                const p = item.point;
                const wBase = (p.straightTimeCost / maxBarCost) * 100;
                const wOt = (p.overtimePremiumCost / maxBarCost) * 100;
                const wPen = (p.slaPenaltyCost / maxBarCost) * 100;
                const wFric = (p.indirectFrictionCost / maxBarCost) * 100;
                return (
                  <div
                    key={item.label}
                    className="grid grid-cols-[175px_1fr_105px] items-center gap-3 text-xs"
                  >
                    <div>
                      <div className="font-semibold text-[#202124] truncate">{item.label}</div>
                      <div className="text-[11px] text-[#5F6368] font-mono tabular-nums">
                        SL {formatNumber(p.weightedSl * 100, 1)}%
                      </div>
                    </div>
                    <div className="h-6 bg-[#F1F3F4] rounded overflow-hidden flex">
                      <div
                        style={{ width: `${wBase}%` }}
                        className="h-full bg-[#4285F4]"
                        title={`Straight-Time: $${formatNumber(p.straightTimeCost, 0)}`}
                      />
                      <div
                        style={{ width: `${wOt}%` }}
                        className="h-full bg-[#34A853]"
                        title={`Overtime: $${formatNumber(p.overtimePremiumCost, 0)}`}
                      />
                      <div
                        style={{ width: `${wPen}%` }}
                        className="h-full bg-[#EA4335]"
                        title={`SLA Penalty: $${formatNumber(p.slaPenaltyCost, 0)}`}
                      />
                      <div
                        style={{ width: `${wFric}%` }}
                        className="h-full bg-[#FBBC05]"
                        title={`Indirect Friction: $${formatNumber(p.indirectFrictionCost, 0)}`}
                      />
                    </div>
                    <div className="text-right font-mono tabular-nums font-semibold text-[#202124]">
                      ${formatNumber(p.totalEconomicCost, 0)}
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Dynamic Finance vs Ops Callout */}
            <div
              className={`border rounded-lg p-3.5 flex items-start gap-2.5 text-xs leading-relaxed ${
                frontier.financeCutPoint.totalEconomicCost > frontier.optimalPoint.totalEconomicCost + 50
                  ? 'bg-[#FEF7E0]/70 border-[#FDD663] text-[#5E3A00]'
                  : 'bg-[#E6F4EA]/70 border-[#CEEAD6] text-[#135327]'
              }`}
            >
              {frontier.financeCutPoint.totalEconomicCost > frontier.optimalPoint.totalEconomicCost + 50 ? (
                <AlertTriangle className="w-4 h-4 text-[#B06000] shrink-0 mt-0.5" aria-hidden="true" />
              ) : (
                <CheckCircle2 className="w-4 h-4 text-[#137333] shrink-0 mt-0.5" aria-hidden="true" />
              )}
              <div>
                <strong>Finance vs. Operations Verdict:</strong> A −9% vendor labor cut saves{' '}
                <span className="font-mono font-semibold">
                  ${formatNumber(Math.max(0, frontier.baselinePoint.totalLaborCost - frontier.financeCutPoint.totalLaborCost), 0)}
                </span>{' '}
                in direct wages, but drops modeled SL to{' '}
                <span className="font-mono font-semibold">
                  {formatNumber(frontier.financeCutPoint.weightedSl * 100, 1)}%
                </span>{' '}
                and triggers{' '}
                <span className="font-mono font-semibold">
                  ${formatNumber(frontier.financeCutPoint.slaPenaltyCost + frontier.financeCutPoint.indirectFrictionCost, 0)}
                </span>{' '}
                in SLA penalties &amp; re-contact friction—netting{' '}
                <span className="font-mono font-semibold">
                  {formatSigned(
                    frontier.financeCutPoint.totalEconomicCost - frontier.optimalPoint.totalEconomicCost,
                    0,
                    ' USD'
                  )}
                </span>{' '}
                versus operating at the economic optimum ({frontier.optimalPoint.staffShiftPct > 0 ? '+' : ''}
                {frontier.optimalPoint.staffShiftPct}% staffing).
              </div>
            </div>
          </section>
        </div>
      </div>

      {/* Clickable Sweep Table */}
      <section className="bg-white border border-[#DADCE0] rounded-xl overflow-hidden">
        <div className="px-5 py-3.5 border-b border-[#E8EAED] flex items-center justify-between gap-2">
          <h2 className="text-sm font-semibold text-[#202124]">Frontier operating points (click any row to inspect)</h2>
          <span className="text-xs text-[#5F6368]">21 parametric staffing steps</span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-xs border-collapse">
            <thead>
              <tr className="bg-[#F8F9FA] text-[#5F6368] border-b border-[#DADCE0]">
                <th className="py-2.5 px-3 text-left font-medium">Staff Shift</th>
                <th className="py-2.5 px-3 text-right font-medium">Avg Sched.</th>
                <th className="py-2.5 px-3 text-right font-medium">Modeled SL</th>
                <th className="py-2.5 px-3 text-right font-medium">Straight-Time</th>
                <th className="py-2.5 px-3 text-right font-medium">Overtime</th>
                <th className="py-2.5 px-3 text-right font-medium">SLA Penalty</th>
                <th className="py-2.5 px-3 text-right font-medium">Friction</th>
                <th className="py-2.5 px-3 text-right font-medium">Total Economic</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E8EAED] font-mono tabular-nums">
              {points.map((p) => {
                const isOpt = p.staffShiftPct === frontier.optimalPoint.staffShiftPct;
                const isSel = p.staffShiftPct === selectedPoint.staffShiftPct;
                return (
                  <tr
                    key={p.staffShiftPct}
                    onClick={() => setSelectedShiftPct(p.staffShiftPct)}
                    className={`cursor-pointer transition-colors ${
                      isSel
                        ? 'bg-[#E8F0FE]'
                        : isOpt
                          ? 'bg-[#FEF7E0]/60 hover:bg-[#FEF7E0]'
                          : 'hover:bg-[#F8F9FA]'
                    }`}
                  >
                    <td className="py-2 px-3 text-left font-semibold text-[#202124]">
                      {p.staffShiftPct > 0 ? `+${p.staffShiftPct}%` : `${p.staffShiftPct}%`}
                      {isOpt && (
                        <span className="font-sans text-[11px] font-semibold text-[#B06000] ml-2">
                          Optimum
                        </span>
                      )}
                    </td>
                    <td className="py-2 px-3 text-right text-[#3C4043]">{formatNumber(p.avgScheduledAgents, 1)}</td>
                    <td
                      className={`py-2 px-3 text-right font-semibold ${
                        p.slGapPp > 0 ? 'text-[#C5221F]' : 'text-[#137333]'
                      }`}
                    >
                      {formatNumber(p.weightedSl * 100, 1)}%
                    </td>
                    <td className="py-2 px-3 text-right text-[#3C4043]">${formatNumber(p.straightTimeCost, 0)}</td>
                    <td className="py-2 px-3 text-right text-[#137333]">
                      {p.overtimePremiumCost > 0 ? `$${formatNumber(p.overtimePremiumCost, 0)}` : '$0'}
                    </td>
                    <td className="py-2 px-3 text-right text-[#C5221F]">
                      {p.slaPenaltyCost > 0 ? `$${formatNumber(p.slaPenaltyCost, 0)}` : '$0'}
                    </td>
                    <td className="py-2 px-3 text-right text-[#B06000]">
                      ${formatNumber(p.indirectFrictionCost, 0)}
                    </td>
                    <td className="py-2 px-3 text-right font-semibold text-[#202124]">
                      ${formatNumber(p.totalEconomicCost, 0)}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
};
