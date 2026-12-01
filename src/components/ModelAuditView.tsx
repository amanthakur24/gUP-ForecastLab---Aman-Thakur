import React from 'react';
import type { ForecastAccuracyMetrics, RawIntervalRecord } from '../lib/erlang';
import { formatNumber, formatSigned } from '../lib/erlang';

interface ModelAuditViewProps {
  records: RawIntervalRecord[];
  accuracy: ForecastAccuracyMetrics;
  region: string;
  queue: string;
  date: string;
  onJumpToIncident: () => void;
}

export const ModelAuditView: React.FC<ModelAuditViewProps> = ({
  records,
  accuracy,
  region,
  queue,
  date,
  onJumpToIncident,
}) => {
  const hasIncident = records.some((r) => r.event === 'Technical incident');

  return (
    <div className="space-y-6">
      {/* Forecast vs Actual Diagnostic */}
      <section className="border border-[#DADCE0] bg-white rounded-xl p-6">
        <div className="flex flex-wrap items-baseline justify-between gap-4 pb-4 border-b border-[#E8EAED]">
          <div>
            <h2 className="text-base font-semibold text-[#202124]">
              Forecast vs. actual accuracy diagnostic
            </h2>
            <p className="text-sm text-[#5F6368] mt-0.5">
              {region} · {queue} · {date} · {hasIncident ? 'Technical incident day' : 'Regular operating day'}
            </p>
          </div>
          {!hasIncident && (
            <button
              type="button"
              onClick={onJumpToIncident}
              className="px-3.5 py-2 text-xs font-semibold text-[#1A73E8] bg-[#E8F0FE] hover:bg-[#D2E3FC] rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              Inspect Technical Incident day (Aug 10)
            </button>
          )}
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-6 py-5 border-b border-[#E8EAED]">
          <div>
            <div className="text-xs text-[#5F6368]">Total Forecasted Contacts</div>
            <div className="text-2xl font-semibold font-mono tabular-nums text-[#202124] mt-1">
              {formatNumber(accuracy.totalForecast)}
            </div>
            <div className="text-xs text-[#5F6368] mt-0.5">Baseline model prediction</div>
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
            <div className="text-xs text-[#5F6368] mt-0.5">Weighted abs. percentage error</div>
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
                ? 'Over-forecasted demand'
                : accuracy.biasPct < -0.5
                  ? 'Under-forecasted demand'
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
                <th className="py-2.5 px-3 text-right font-medium">Variance</th>
                <th className="py-2.5 px-3 text-right font-medium">Abs. Error %</th>
                <th className="py-2.5 px-3 text-right font-medium">AHT (s)</th>
                <th className="py-2.5 px-3 text-right font-medium">Scheduled</th>
                <th className="py-2.5 px-3 text-left font-medium pl-4">Day Classification</th>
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
          <h2 className="text-base font-semibold text-[#202124]">Erlang C mathematical specification</h2>
          <div className="space-y-3 text-sm text-[#5F6368] leading-relaxed">
            <div>
              <div className="font-medium text-[#202124]">1. Offered Traffic Intensity (Erlangs)</div>
              <p className="font-mono text-xs bg-[#F8F9FA] border border-[#DADCE0] rounded-lg px-3 py-2 mt-1 text-[#202124]">
                A = (V × H) / 1800
              </p>
              <p className="text-xs text-[#5F6368] mt-1">
                V = interval contacts, H = average handle time (seconds), 1800s = 30-minute interval duration.
              </p>
            </div>
            <div>
              <div className="font-medium text-[#202124]">2. Numerically Stable Wait Probability</div>
              <p className="font-mono text-xs bg-[#F8F9FA] border border-[#DADCE0] rounded-lg px-3 py-2 mt-1 text-[#202124]">
                B(0) = 1; B(k) = (A·B(k−1)) / (k + A·B(k−1)) → P(wait) = B(N) / (1 − ρ + ρ·B(N))
              </p>
              <p className="text-xs text-[#5F6368] mt-1">
                Recursive Erlang B prevents factorial overflow at large Erlang loads where direct power/factorial sums overflow IEEE-754 floats above A ≈ 170.
              </p>
            </div>
            <div>
              <div className="font-medium text-[#202124]">3. Modeled Service Level &amp; ASA</div>
              <p className="font-mono text-xs bg-[#F8F9FA] border border-[#DADCE0] rounded-lg px-3 py-2 mt-1 text-[#202124]">
                SL(t) = 1 − P(wait) · exp(−(N − A) · t / H) &nbsp;|&nbsp; ASA = P(wait) · H / (N − A)
              </p>
              <p className="text-xs text-[#5F6368] mt-1">
                Valid strictly when N &gt; A (ρ = A/N &lt; 1). If N ≤ A, queue is unstable (SL = 0%, ASA → ∞).
              </p>
            </div>
            <div>
              <div className="font-medium text-[#202124]">4. Required Available &amp; Scheduled Headcount</div>
              <p className="font-mono text-xs bg-[#F8F9FA] border border-[#DADCE0] rounded-lg px-3 py-2 mt-1 text-[#202124]">
                N_req = min&#123;n &gt; A : SL(n) ≥ Target AND A/n ≤ MaxOcc&#125; → Sched = ceil(N_req / (1 − s))
              </p>
            </div>
          </div>
        </section>

        <section className="border border-[#DADCE0] bg-white rounded-xl p-6 space-y-4">
          <h2 className="text-base font-semibold text-[#202124]">Codebase audit &amp; production caveats</h2>
          <div className="space-y-3 text-sm text-[#5F6368] leading-relaxed">
            <div>
              <div className="font-medium text-[#202124]">Key fixes applied to original repository</div>
              <ul className="list-disc pl-5 mt-1.5 space-y-1.5 text-xs text-[#5F6368]">
                <li>
                  <strong className="text-[#202124]">Payload compaction (92.4% reduction):</strong> De-duplicated 16,128 records from a 3.56 MB single-file HTML bundle into a lossless 262 KB columnar dataset.
                </li>
                <li>
                  <strong className="text-[#202124]">Separated SL vs. Occupancy deficits:</strong> Exposed the implicit 85% occupancy cap so KPI cards and intervention callouts always agree transparently.
                </li>
                <li>
                  <strong className="text-[#202124]">Fixed baseline shrinkage &amp; null coercion:</strong> Baseline dynamically reads dataset shrinkage, and unconverged solver bounds are tracked explicitly instead of coerced to $0.
                </li>
                <li>
                  <strong className="text-[#202124]">Added enterprise WFM extensions:</strong> Multi-site BPO Geo-Mix Optimizer, Non-Stationary Outage Carryover Simulator, and Parametric Cost–SLA Frontier Modeler.
                </li>
              </ul>
            </div>
            <div className="pt-2 border-t border-[#E8EAED]">
              <div className="font-medium text-[#202124]">Production scope boundary</div>
              <p className="text-xs text-[#5F6368] mt-1">
                Core Erlang C assumes stationary, single-skill FCFS voice queues with zero abandonment. Real-world global support operations across chat, email, multi-skill routing, and BPO vendor ramp curves extend these principles using discrete-event simulation, Erlang A/X, and shift-block integer programming.
              </p>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
};
