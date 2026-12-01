import React from 'react';
import type { ForecastAccuracyMetrics, RawIntervalRecord } from '../lib/erlang';
import { formatNumber, formatSigned } from '../lib/erlang';

interface ModelAuditViewProps {
  records: RawIntervalRecord[];
  accuracy: ForecastAccuracyMetrics;
  region: string;
  queue: string;
  date: string;
  product: string;
  channel: string;
  latestIncidentDate: string;
  baseRecords: number;
  totalGranularSlices: number;
  onJumpToIncident: () => void;
}

export const ModelAuditView: React.FC<ModelAuditViewProps> = ({
  records,
  accuracy,
  region,
  queue,
  date,
  product,
  channel,
  latestIncidentDate,
  baseRecords,
  totalGranularSlices,
  onJumpToIncident,
}) => {
  const hasIncident = records.some((r) => r.event === 'Technical incident');
  const avgConcurrency =
    records.length > 0
      ? records.reduce((s, r) => s + (r.concurrency || 1), 0) / records.length
      : 1;

  return (
    <div className="space-y-6">
      {/* Forecast vs Actual Diagnostic */}
      <section className="border border-[#DADCE0] bg-white rounded-xl p-6">
        <div className="flex flex-wrap items-baseline justify-between gap-4 pb-4 border-b border-[#E8EAED]">
          <div>
            <h2 className="text-base font-semibold text-[#202124]">
              Forecast vs. Actual accuracy check
            </h2>
            <p className="text-sm text-[#5F6368] mt-0.5">
              {product}, {channel}, {region}, {queue}, {date} ({hasIncident ? 'Technical incident day' : 'Regular day'}, avg {formatNumber(avgConcurrency, 2)}x concurrency)
            </p>
          </div>
          {!hasIncident && (
            <button
              type="button"
              onClick={onJumpToIncident}
              className="px-3.5 py-2 text-xs font-semibold text-[#1A73E8] bg-[#E8F0FE] hover:bg-[#D2E3FC] rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              Inspect Technical Incident day ({latestIncidentDate})
            </button>
          )}
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-6 py-5 border-b border-[#E8EAED]">
          <div>
            <div className="text-xs text-[#5F6368]">Total Forecasted Contacts</div>
            <div className="text-2xl font-semibold font-mono tabular-nums text-[#202124] mt-1">
              {formatNumber(accuracy.totalForecast)}
            </div>
            <div className="text-xs text-[#5F6368] mt-0.5">Baseline forecast total</div>
          </div>
          <div>
            <div className="text-xs text-[#5F6368]">Total Actual Contacts</div>
            <div className="text-2xl font-semibold font-mono tabular-nums text-[#202124] mt-1">
              {formatNumber(accuracy.totalActual)}
            </div>
            <div className="text-xs text-[#5F6368] mt-0.5">
              {formatSigned(-accuracy.volumeDelta, 0)} actual vs. forecast
            </div>
          </div>
          <div>
            <div className="text-xs text-[#5F6368]">Interval WAPE</div>
            <div className="text-2xl font-semibold font-mono tabular-nums text-[#1A73E8] mt-1">
              {formatNumber(accuracy.wapePct, 1)}%
            </div>
            <div className="text-xs text-[#5F6368] mt-0.5">Weighted average error %</div>
          </div>
          <div>
            <div className="text-xs text-[#5F6368]">Forecast Bias</div>
            <div
              className={`text-2xl font-semibold font-mono tabular-nums mt-1 ${
                Math.abs(accuracy.biasPct) > 8 ? 'text-[#B06000]' : 'text-[#137333]'
              }`}
            >
              {formatSigned(accuracy.biasPct, 1, '%')}
            </div>
            <div className="text-xs text-[#5F6368] mt-0.5">
              {accuracy.biasPct > 0.5
                ? 'Forecast ran too high'
                : accuracy.biasPct < -0.5
                  ? 'Forecast ran too low'
                  : 'Near-zero net bias'}
            </div>
          </div>
        </div>

        <div className="overflow-x-auto pt-4">
          <table className="w-full text-xs border-collapse">
            <thead>
              <tr className="text-[#5F6368] border-b border-[#DADCE0] bg-[#F8F9FA]">
                <th className="py-2.5 px-3 text-left font-medium">Interval</th>
                <th className="py-2.5 px-3 text-right font-medium">Forecast</th>
                <th className="py-2.5 px-3 text-right font-medium">Actual</th>
                <th className="py-2.5 px-3 text-right font-medium">Difference</th>
                <th className="py-2.5 px-3 text-right font-medium">Error %</th>
                <th className="py-2.5 px-3 text-right font-medium">AHT (s)</th>
                <th className="py-2.5 px-3 text-right font-medium">Concurrency</th>
                <th className="py-2.5 px-3 text-right font-medium">Scheduled</th>
                <th className="py-2.5 px-3 text-left font-medium pl-4">Day Type</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E8EAED] font-mono tabular-nums">
              {records.map((r) => {
                const diff = r.actual_contacts - r.forecast_contacts;
                const ape = r.actual_contacts > 0 ? (Math.abs(diff) / r.actual_contacts) * 100 : 0;
                return (
                  <tr key={r.interval} className="hover:bg-[#F8F9FA]">
                    <td className="py-2 px-3 text-left font-semibold text-[#202124]">{r.interval}</td>
                    <td className="py-2 px-3 text-right text-[#3C4043]">{r.forecast_contacts}</td>
                    <td className="py-2 px-3 text-right text-[#202124] font-medium">{r.actual_contacts}</td>
                    <td
                      className={`py-2 px-3 text-right ${
                        diff > 3 ? 'text-[#C5221F]' : diff < -3 ? 'text-[#137333]' : 'text-[#5F6368]'
                      }`}
                    >
                      {formatSigned(diff, 0)}
                    </td>
                    <td className="py-2 px-3 text-right text-[#5F6368]">{formatNumber(ape, 1)}%</td>
                    <td className="py-2 px-3 text-right text-[#5F6368]">{r.aht_seconds}</td>
                    <td className="py-2 px-3 text-right text-[#1A73E8]">{formatNumber(r.concurrency, 2)}x</td>
                    <td className="py-2 px-3 text-right text-[#5F6368]">{r.scheduled_agents}</td>
                    <td className="py-2 px-3 text-left pl-4 font-sans text-[#5F6368]">{r.event}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      {/* Mathematical Model & Codebase Audit */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <section className="border border-[#DADCE0] bg-white rounded-xl p-6 space-y-4">
          <h2 className="text-base font-semibold text-[#202124]">Queueing formulas used</h2>
          <div className="space-y-3 text-sm text-[#5F6368] leading-relaxed">
            <div>
              <div className="font-medium text-[#202124]">1. Concurrency-Adjusted Workload (Erlangs)</div>
              <p className="font-mono text-xs bg-[#F8F9FA] border border-[#DADCE0] rounded-lg px-3 py-2 mt-1 text-[#202124]">
                H_eff = H / C &nbsp;|&nbsp; A = (V * H_eff) / 1800
              </p>
              <p className="text-xs text-[#5F6368] mt-1">
                V = contacts in 30 minutes, H = handle time in seconds, C = channel concurrency (1.0x Phone, 2.2x Live Chat, 1.35x Email, 1.8x In-App).
              </p>
            </div>
            <div>
              <div className="font-medium text-[#202124]">2. Stable Wait Probability (Recursive Erlang B to C)</div>
              <p className="font-mono text-xs bg-[#F8F9FA] border border-[#DADCE0] rounded-lg px-3 py-2 mt-1 text-[#202124]">
                B(0) = 1; B(k) = (A * B(k-1)) / (k + A * B(k-1)) -&gt; P(wait) = B(N) / (1 - rho + rho * B(N))
              </p>
              <p className="text-xs text-[#5F6368] mt-1">
                Using recursive Erlang B avoids math overflow on large enterprise queues where standard factorials fail above 170 Erlangs.
              </p>
            </div>
            <div>
              <div className="font-medium text-[#202124]">3. Service Level and Average Wait (ASA)</div>
              <p className="font-mono text-xs bg-[#F8F9FA] border border-[#DADCE0] rounded-lg px-3 py-2 mt-1 text-[#202124]">
                SL(t) = 1 - P(wait) * exp(-(N - A) * t / H_eff) &nbsp;|&nbsp; ASA = P(wait) * H_eff / (N - A)
              </p>
              <p className="text-xs text-[#5F6368] mt-1">
                Valid when live agents N exceed workload A. If N &lt;= A, the queue is overloaded (SL = 0%).
              </p>
            </div>
            <div>
              <div className="font-medium text-[#202124]">4. Required Live and Scheduled Staff</div>
              <p className="font-mono text-xs bg-[#F8F9FA] border border-[#DADCE0] rounded-lg px-3 py-2 mt-1 text-[#202124]">
                N_req = min&#123;n &gt; A : SL(n) &gt;= Target AND A/n &lt;= MaxOcc&#125; -&gt; Sched = ceil(N_req / (1 - s))
              </p>
            </div>
          </div>
        </section>

        <section className="border border-[#DADCE0] bg-white rounded-xl p-6 space-y-4">
          <h2 className="text-base font-semibold text-[#202124]">Engineering upgrades &amp; scope notes</h2>
          <div className="space-y-3 text-sm text-[#5F6368] leading-relaxed">
            <div>
              <div className="font-medium text-[#202124]">Upgrades built into this version</div>
              <ul className="list-disc pl-5 mt-1.5 space-y-1.5 text-xs text-[#5F6368]">
                <li>
                  <strong className="text-[#202124]">Multi-product &amp; multi-channel data:</strong> Expanded {baseRecords.toLocaleString('en-US')} base rows across 4 Google products and 4 support channels ({totalGranularSlices.toLocaleString('en-US')} total slices) updated through today.
                </li>
                <li>
                  <strong className="text-[#202124]">Clear SL vs. burnout separation:</strong> Tracks 85% occupancy cap breaches separately so staffing gaps are always easy to explain.
                </li>
                <li>
                  <strong className="text-[#202124]">Interactive plain-English tooltips:</strong> Translucent hover popups explain metrics, bars, and chart points without blocking the data behind them.
                </li>
                <li>
                  <strong className="text-[#202124]">Enterprise WFM modules:</strong> Added Vendor Geo-Mix Planner, Outage Recovery Backlog Simulator, and Cost-SLA Frontier Modeler.
                </li>
              </ul>
            </div>
            <div className="pt-2 border-t border-[#E8EAED]">
              <div className="font-medium text-[#202124]">Production boundary</div>
              <p className="text-xs text-[#5F6368] mt-1">
                Standard Erlang C works best for fast directional planning. Full enterprise operations also layer on multi-skill routing, discrete-event simulation, Erlang A abandonment curves, and shift-block scheduling.
              </p>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
};
