import React, { useState } from 'react';
import type { CalculatedInterval } from '../lib/erlang';
import { formatNumber, formatSigned } from '../lib/erlang';
import { FloatingChartTip, InfoTooltip } from './InfoTooltip';

interface ChartsProps {
  baseline: CalculatedInterval[];
  scenario: CalculatedInterval[];
  targetSlPct: number;
  maxOccupancyPct: number;
  activeIndex: number | null;
  onHoverIndex: (idx: number | null) => void;
}

const W = 640;
const H = 250;
const PAD = { left: 46, right: 16, top: 18, bottom: 34 };
const PLOT_W = W - PAD.left - PAD.right;
const PLOT_H = H - PAD.top - PAD.bottom;

function xPos(index: number, count: number): number {
  if (count <= 1) return PAD.left + PLOT_W / 2;
  return PAD.left + (index * PLOT_W) / (count - 1);
}

function yPos(value: number, maxY: number): number {
  const clamped = Math.min(maxY, Math.max(0, value));
  return PAD.top + (1 - clamped / (maxY || 1)) * PLOT_H;
}

function buildPath(values: number[], maxY: number): string {
  if (values.length === 0) return '';
  return values
    .map((v, i) => `${i === 0 ? 'M' : 'L'} ${xPos(i, values.length).toFixed(2)} ${yPos(v, maxY).toFixed(2)}`)
    .join(' ');
}

export const InteractiveCharts: React.FC<ChartsProps> = ({
  baseline,
  scenario,
  targetSlPct,
  maxOccupancyPct,
  activeIndex,
  onHoverIndex,
}) => {
  const [hoverChart, setHoverChart] = useState<'sl' | 'load' | null>(null);
  const [mousePos, setMousePos] = useState<{ x: number; y: number } | null>(null);

  if (scenario.length === 0) {
    return (
      <div className="border border-[#DADCE0] bg-white rounded-xl p-6 text-sm text-[#5F6368]">
        No interval records found for the selected filters.
      </div>
    );
  }

  const count = scenario.length;
  const targetRatio = targetSlPct / 100;
  const occRatio = maxOccupancyPct / 100;

  const baseSlVals = baseline.map((r) => r.sl);
  const scenSlVals = scenario.map((r) => r.sl);

  const loadVals = scenario.map((r) => r.erlangs);
  const availVals = scenario.map((r) => r.available);
  const effCapVals = scenario.map((r) => r.available * occRatio);
  const peakLoadAxis = Math.max(
    4,
    Math.ceil(Math.max(...loadVals, ...availVals, ...scenario.map((r) => r.requiredAvailable ?? 0)) * 1.15)
  );

  const activeBase = activeIndex !== null ? baseline[activeIndex] : null;
  const activeScen = activeIndex !== null ? scenario[activeIndex] : null;

  const makeMouseMove =
    (chart: 'sl' | 'load') => (e: React.MouseEvent<SVGSVGElement>) => {
      const rect = e.currentTarget.getBoundingClientRect();
      const relX = ((e.clientX - rect.left) / rect.width) * W;
      if (relX < PAD.left - 8 || relX > W - PAD.right + 8) {
        onHoverIndex(null);
        setHoverChart(null);
        setMousePos(null);
        return;
      }
      const ratio = (relX - PAD.left) / PLOT_W;
      const idx = Math.max(0, Math.min(count - 1, Math.round(ratio * (count - 1))));
      onHoverIndex(idx);
      setHoverChart(chart);
      setMousePos({ x: e.clientX, y: e.clientY });
    };

  const handleMouseLeave = () => {
    onHoverIndex(null);
    setHoverChart(null);
    setMousePos(null);
  };

  return (
    <div className="grid grid-cols-1 xl:grid-cols-2 gap-5">
      {/* Chart 1: Service Level by Interval */}
      <section className="border border-[#DADCE0] bg-white rounded-xl p-5 flex flex-col">
        <div className="flex flex-wrap items-baseline justify-between gap-2 mb-1.5">
          <InfoTooltip
            title="Service Level by Time Slot"
            body="Shows the percent of customer contacts answered within your target wait time for every 30-minute window. Points inside the light red zone miss the SLA goal."
            accentColor="#4285F4"
          >
            <h2 className="text-[15px] font-semibold text-[#202124] cursor-help">
              Service level by 30-min interval
            </h2>
          </InfoTooltip>
          <div className="flex items-center gap-4 text-xs text-[#5F6368]">
            <span className="inline-flex items-center gap-1.5">
              <span className="w-3.5 h-0.5 bg-[#9AA0A6] inline-block" aria-hidden="true" />
              Baseline
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-3.5 h-[2.5px] bg-[#4285F4] inline-block" aria-hidden="true" />
              Scenario
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-3.5 h-0 border-t-2 border-dashed border-[#F9AB00] inline-block" aria-hidden="true" />
              Goal ({targetSlPct}%)
            </span>
          </div>
        </div>

        <div className="min-h-[22px] mb-2 text-xs font-mono tabular-nums text-[#5F6368] flex flex-wrap items-center gap-x-3 gap-y-1">
          {activeScen && activeBase ? (
            <>
              <span className="font-semibold text-[#202124]">{activeScen.interval}</span>
              <span>Base {formatNumber(activeBase.sl * 100, 1)}%</span>
              <span className={activeScen.slBreach ? 'text-[#C5221F] font-semibold' : 'text-[#1A73E8] font-semibold'}>
                Scenario {formatNumber(activeScen.sl * 100, 1)}%
              </span>
              <span>{formatSigned((activeScen.sl - activeBase.sl) * 100, 1, ' pp')}</span>
              <span>
                Wait {activeScen.asaSeconds === null ? 'Overloaded' : `${formatNumber(activeScen.asaSeconds, 0)}s`}
              </span>
            </>
          ) : (
            <span className="font-sans text-[#5F6368]">
              Move mouse across the chart to see a quick plain-English readout for any half-hour.
            </span>
          )}
        </div>

        <svg
          viewBox={`0 0 ${W} ${H}`}
          className="w-full h-auto select-none cursor-crosshair"
          role="img"
          aria-label="Service level by half-hour interval comparing baseline, scenario, and target goal"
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

          <rect
            x={PAD.left}
            y={yPos(targetRatio, 1)}
            width={PLOT_W}
            height={yPos(0, 1) - yPos(targetRatio, 1)}
            fill="#FCE8E6"
            opacity={0.4}
          />

          {scenario.map((row, idx) =>
            idx % 3 === 0 || idx === count - 1 ? (
              <text
                key={row.interval}
                x={xPos(idx, count)}
                y={H - 10}
                textAnchor="middle"
                className="fill-[#5F6368] text-[11px]"
                style={{ fontFamily: 'var(--font-mono)' }}
              >
                {row.interval}
              </text>
            ) : null
          )}

          <line
            x1={PAD.left}
            y1={yPos(targetRatio, 1)}
            x2={W - PAD.right}
            y2={yPos(targetRatio, 1)}
            stroke="#F9AB00"
            strokeWidth={1.75}
            strokeDasharray="6 4"
          />

          <path
            d={buildPath(baseSlVals, 1)}
            fill="none"
            stroke="#9AA0A6"
            strokeWidth={2}
            strokeLinecap="round"
            strokeLinejoin="round"
          />

          <path
            d={buildPath(scenSlVals, 1)}
            fill="none"
            stroke="#4285F4"
            strokeWidth={2.75}
            strokeLinecap="round"
            strokeLinejoin="round"
          />

          {scenario.map((row, idx) =>
            row.slBreach ? (
              <circle
                key={`sl-breach-${row.interval}`}
                cx={xPos(idx, count)}
                cy={yPos(row.sl, 1)}
                r={3.5}
                fill="#EA4335"
                stroke="#FFFFFF"
                strokeWidth={1.5}
              />
            ) : null
          )}

          {activeIndex !== null && activeScen && activeBase && (
            <g>
              <line
                x1={xPos(activeIndex, count)}
                y1={PAD.top}
                x2={xPos(activeIndex, count)}
                y2={H - PAD.bottom}
                stroke="#5F6368"
                strokeWidth={1}
                strokeDasharray="3 3"
              />
              <circle
                cx={xPos(activeIndex, count)}
                cy={yPos(activeBase.sl, 1)}
                r={4}
                fill="#9AA0A6"
                stroke="#FFFFFF"
                strokeWidth={1.5}
              />
              <circle
                cx={xPos(activeIndex, count)}
                cy={yPos(activeScen.sl, 1)}
                r={5}
                fill={activeScen.slBreach ? '#EA4335' : '#4285F4'}
                stroke="#FFFFFF"
                strokeWidth={2}
              />
            </g>
          )}
        </svg>

        {hoverChart === 'sl' && activeScen && activeBase && (
          <FloatingChartTip
            pos={mousePos}
            title={`Interval ${activeScen.interval} - Service Level`}
            accentColor={activeScen.slBreach ? '#EA4335' : '#4285F4'}
            lines={[
              { label: 'Baseline SL', value: `${formatNumber(activeBase.sl * 100, 1)}%` },
              {
                label: 'Scenario SL',
                value: `${formatNumber(activeScen.sl * 100, 1)}%`,
                colorClass: activeScen.slBreach ? 'text-[#C5221F]' : 'text-[#137333]',
              },
              {
                label: 'Average Wait',
                value: activeScen.asaSeconds === null ? 'Overloaded' : `${formatNumber(activeScen.asaSeconds, 0)} sec`,
              },
              {
                label: 'Contacts',
                value: formatNumber(activeScen.contacts, 0),
              },
            ]}
            interpretation={
              activeScen.unstable
                ? 'Queue is overloaded. Incoming work exceeds available agents, so wait times keep growing.'
                : activeScen.slBreach
                  ? `Below your ${targetSlPct}% goal. Add about ${Math.max(1, (activeScen.requiredAvailable ?? activeScen.available + 1) - activeScen.available)} more live agents to hit target.`
                  : `Healthy window. Team meets the ${targetSlPct}% speed goal with comfortable buffer.`
            }
          />
        )}
      </section>

      {/* Chart 2: Workload vs Available Agents */}
      <section className="border border-[#DADCE0] bg-white rounded-xl p-5 flex flex-col">
        <div className="flex flex-wrap items-baseline justify-between gap-2 mb-1.5">
          <InfoTooltip
            title="Workload vs. Live Agents"
            body="Compares incoming workload (in Erlangs, adjusted for chat/app multi-tasking) against live agents on the queue. When the blue line rises above green, callers back up."
            accentColor="#34A853"
          >
            <h2 className="text-[15px] font-semibold text-[#202124] cursor-help">
              Workload vs. live agents
            </h2>
          </InfoTooltip>
          <div className="flex items-center gap-4 text-xs text-[#5F6368]">
            <span className="inline-flex items-center gap-1.5">
              <span className="w-3.5 h-[2.5px] bg-[#4285F4] inline-block" aria-hidden="true" />
              Workload (Erlangs)
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-3.5 h-[2.5px] bg-[#34A853] inline-block" aria-hidden="true" />
              Live agents
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-3.5 h-0 border-t-2 border-dashed border-[#F9AB00] inline-block" aria-hidden="true" />
              {maxOccupancyPct}% burnout cap
            </span>
          </div>
        </div>

        <div className="min-h-[22px] mb-2 text-xs font-mono tabular-nums text-[#5F6368] flex flex-wrap items-center gap-x-3 gap-y-1">
          {activeScen ? (
            <>
              <span className="font-semibold text-[#202124]">{activeScen.interval}</span>
              <span className="text-[#1A73E8] font-semibold">Load {formatNumber(activeScen.erlangs, 2)} E</span>
              <span className="text-[#137333] font-semibold">Live {activeScen.available}</span>
              <span>Need {activeScen.requiredAvailable ?? '-'}</span>
              <span className={activeScen.occBreach ? 'text-[#B06000] font-semibold' : ''}>
                Busy {activeScen.occupancy === null ? '>100%' : `${formatNumber(activeScen.occupancy * 100, 0)}%`}
              </span>
            </>
          ) : (
            <span className="font-sans text-[#5F6368]">
              Keep the blue workload line under the yellow burnout cap for steady agent pacing.
            </span>
          )}
        </div>

        <svg
          viewBox={`0 0 ${W} ${H}`}
          className="w-full h-auto select-none cursor-crosshair"
          role="img"
          aria-label="Workload in Erlangs versus available live agents and burnout ceiling by half-hour interval"
          onMouseMove={makeMouseMove('load')}
          onMouseLeave={handleMouseLeave}
        >
          {[0, 0.25, 0.5, 0.75, 1].map((frac) => {
            const val = peakLoadAxis * frac;
            const y = yPos(val, peakLoadAxis);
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

          {scenario.map((row, idx) =>
            idx % 3 === 0 || idx === count - 1 ? (
              <text
                key={row.interval}
                x={xPos(idx, count)}
                y={H - 10}
                textAnchor="middle"
                className="fill-[#5F6368] text-[11px]"
                style={{ fontFamily: 'var(--font-mono)' }}
              >
                {row.interval}
              </text>
            ) : null
          )}

          <path
            d={buildPath(effCapVals, peakLoadAxis)}
            fill="none"
            stroke="#F9AB00"
            strokeWidth={1.6}
            strokeDasharray="5 4"
          />

          <path
            d={buildPath(availVals, peakLoadAxis)}
            fill="none"
            stroke="#34A853"
            strokeWidth={2.5}
            strokeLinecap="round"
            strokeLinejoin="round"
          />

          <path
            d={buildPath(loadVals, peakLoadAxis)}
            fill="none"
            stroke="#4285F4"
            strokeWidth={2.75}
            strokeLinecap="round"
            strokeLinejoin="round"
          />

          {scenario.map((row, idx) =>
            row.unstable ? (
              <circle
                key={`unstable-${row.interval}`}
                cx={xPos(idx, count)}
                cy={yPos(row.erlangs, peakLoadAxis)}
                r={4}
                fill="#EA4335"
                stroke="#FFFFFF"
                strokeWidth={1.5}
              />
            ) : null
          )}

          {activeIndex !== null && activeScen && (
            <g>
              <line
                x1={xPos(activeIndex, count)}
                y1={PAD.top}
                x2={xPos(activeIndex, count)}
                y2={H - PAD.bottom}
                stroke="#5F6368"
                strokeWidth={1}
                strokeDasharray="3 3"
              />
              <circle
                cx={xPos(activeIndex, count)}
                cy={yPos(activeScen.available, peakLoadAxis)}
                r={4.5}
                fill="#34A853"
                stroke="#FFFFFF"
                strokeWidth={1.5}
              />
              <circle
                cx={xPos(activeIndex, count)}
                cy={yPos(activeScen.erlangs, peakLoadAxis)}
                r={5}
                fill={activeScen.unstable ? '#EA4335' : '#4285F4'}
                stroke="#FFFFFF"
                strokeWidth={2}
              />
            </g>
          )}
        </svg>

        {hoverChart === 'load' && activeScen && (
          <FloatingChartTip
            pos={mousePos}
            title={`Interval ${activeScen.interval} - Team Load`}
            accentColor={activeScen.unstable ? '#EA4335' : activeScen.occBreach ? '#F9AB00' : '#34A853'}
            lines={[
              { label: 'Workload', value: `${formatNumber(activeScen.erlangs, 2)} Erlangs`, colorClass: 'text-[#1A73E8]' },
              { label: 'Live Agents', value: `${activeScen.available} agents`, colorClass: 'text-[#137333]' },
              { label: 'Needed for Goal', value: activeScen.requiredAvailable !== null ? `${activeScen.requiredAvailable} agents` : '-' },
              {
                label: 'Agent Busy Rate',
                value: activeScen.occupancy === null ? '>100%' : `${formatNumber(activeScen.occupancy * 100, 0)}%`,
                colorClass: activeScen.occBreach ? 'text-[#B06000]' : 'text-[#202124]',
              },
            ]}
            interpretation={
              activeScen.unstable
                ? 'Red zone: more work is arriving than live agents can finish, causing instant backlog.'
                : activeScen.occBreach
                  ? `Agents are working above the ${maxOccupancyPct}% burnout cap. Sustained high busy rates raise attrition.`
                  : activeScen.concurrency > 1.05
                    ? `Balanced load. Channel multi-tasking (${formatNumber(activeScen.concurrency, 2)}x concurrency) helps agents absorb volume.`
                    : 'Balanced load. Live agents stay below the burnout cap with room for brief surges.'
            }
          />
        )}
      </section>
    </div>
  );
};
