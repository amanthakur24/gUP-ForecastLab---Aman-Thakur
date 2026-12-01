import React, { useMemo, useState } from 'react';
import { AlertTriangle, CheckCircle2, Sparkles } from 'lucide-react';
import type { RawIntervalRecord } from '../lib/erlang';
import { formatNumber, formatSigned } from '../lib/erlang';
import {
  DEFAULT_VENDOR_SITES,
  evaluateGeoMix,
  findOptimalGeoMix,
} from '../lib/geoMix';

interface VendorGeoMixViewProps {
  records: RawIntervalRecord[];
  region: string;
  queue: string;
  date: string;
}

export const VendorGeoMixView: React.FC<VendorGeoMixViewProps> = ({
  records,
  region,
  queue,
  date,
}) => {
  const [shares, setShares] = useState<Record<string, number>>({
    'us-austin': 25,
    'emea-dublin': 25,
    'bpo-manila': 30,
    'bpo-hyderabad': 20,
  });
  const [volumeMultiplierPct, setVolumeMultiplierPct] = useState<number>(0);
  const [bpoRampDragPct, setBpoRampDragPct] = useState<number>(0);
  const [targetSlPct, setTargetSlPct] = useState<number>(80);
  const [enforceContractBands, setEnforceContractBands] = useState<boolean>(true);

  const summary = useMemo(
    () =>
      evaluateGeoMix(records, DEFAULT_VENDOR_SITES, {
        shares,
        volumeMultiplierPct,
        bpoRampDragPct,
        targetSlPct,
        waitSeconds: 20,
        maxOccupancyPct: 85,
        enforceContractBands,
      }),
    [records, shares, volumeMultiplierPct, bpoRampDragPct, targetSlPct, enforceContractBands]
  );

  // Rebalance other sites proportionally when one site slider moves so total remains exactly 100%
  const handleShareChange = (changedId: string, nextValue: number) => {
    const clamped = Math.max(0, Math.min(100, nextValue));
    setShares((prev) => {
      const otherIds = DEFAULT_VENDOR_SITES.map((s) => s.id).filter((id) => id !== changedId);
      const otherSum = otherIds.reduce((sum, id) => sum + (prev[id] ?? 0), 0);
      const remaining = 100 - clamped;
      const updated: Record<string, number> = { [changedId]: clamped };

      if (otherSum <= 0) {
        const even = Math.floor(remaining / otherIds.length);
        otherIds.forEach((id, i) => {
          updated[id] = i === 0 ? remaining - even * (otherIds.length - 1) : even;
        });
      } else {
        let allocated = 0;
        otherIds.forEach((id, idx) => {
          if (idx === otherIds.length - 1) {
            updated[id] = Math.max(0, remaining - allocated);
          } else {
            const v = Math.round(((prev[id] ?? 0) / otherSum) * remaining);
            updated[id] = v;
            allocated += v;
          }
        });
      }
      return updated;
    });
  };

  const handleAutoOptimize = () => {
    const optimal = findOptimalGeoMix(records, DEFAULT_VENDOR_SITES, {
      volumeMultiplierPct,
      bpoRampDragPct,
      targetSlPct,
      waitSeconds: 20,
      maxOccupancyPct: 85,
      enforceContractBands,
    });
    setShares(optimal);
  };

  const maxCostPerContact = Math.max(...summary.sites.map((s) => s.costPerContact), 1);

  return (
    <div className="space-y-5">
      {/* Top Executive KPI Strip */}
      <section className="bg-white border border-[#DADCE0] rounded-xl overflow-hidden">
        <div className="px-5 py-3.5 border-b border-[#E8EAED] flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-[15px] font-semibold text-[#202124]">
              BPO Vendor &amp; Regional Geo-Mix Optimizer
            </h1>
            <p className="text-xs text-[#5F6368] mt-0.5">
              Global 4-site routing model seeded from {region} · {queue} · {date} (4× global enterprise pool)
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleAutoOptimize}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-[#1A73E8] hover:bg-[#1557B0] rounded-lg transition-colors whitespace-nowrap"
            >
              <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
              Auto-Optimize Split
            </button>
            <button
              type="button"
              onClick={() => {
                setShares({ 'us-austin': 25, 'emea-dublin': 25, 'bpo-manila': 30, 'bpo-hyderabad': 20 });
                setVolumeMultiplierPct(0);
                setBpoRampDragPct(0);
                setTargetSlPct(80);
                setEnforceContractBands(true);
              }}
              className="px-3 py-2 text-xs font-medium text-[#3C4043] bg-white hover:bg-[#F8F9FA] border border-[#DADCE0] rounded-lg transition-colors whitespace-nowrap"
            >
              Balanced Mix
            </button>
            <button
              type="button"
              onClick={() => {
                setShares({ 'us-austin': 40, 'emea-dublin': 35, 'bpo-manila': 15, 'bpo-hyderabad': 10 });
                setVolumeMultiplierPct(0);
              }}
              className="px-3 py-2 text-xs font-medium text-[#3C4043] bg-white hover:bg-[#F8F9FA] border border-[#DADCE0] rounded-lg transition-colors whitespace-nowrap"
            >
              In-House Heavy
            </button>
            <button
              type="button"
              onClick={() => {
                setVolumeMultiplierPct(35);
                setBpoRampDragPct(15);
              }}
              className="px-3 py-2 text-xs font-medium text-[#3C4043] bg-white hover:bg-[#F8F9FA] border border-[#DADCE0] rounded-lg transition-colors whitespace-nowrap"
            >
              Peak Surge + Ramp Drag
            </button>
          </div>
        </div>

        <div className="grid grid-cols-2 xl:grid-cols-4 divide-y xl:divide-y-0 divide-[#E8EAED]">
          <div className="p-5 border-r border-[#E8EAED]">
            <div className="text-xs text-[#5F6368]">Total Daily Staffing Cost</div>
            <div className="text-2xl font-semibold font-mono tabular-nums text-[#202124] mt-1.5">
              ${formatNumber(summary.totalDailyCost)}
            </div>
            <div
              className={`text-xs font-mono tabular-nums mt-1 ${
                summary.savingsVsSingleRegion >= 0 ? 'text-[#137333]' : 'text-[#C5221F]'
              }`}
            >
              {summary.savingsVsSingleRegion >= 0 ? 'Saves ' : 'Adds '}$
              {formatNumber(Math.abs(summary.savingsVsSingleRegion))} (
              {formatSigned(-summary.savingsPct, 1, '%')}) vs. single-hub
            </div>
          </div>

          <div className="p-5 xl:border-r border-[#E8EAED]">
            <div className="text-xs text-[#5F6368]">Blended Cost per Contact</div>
            <div className="text-2xl font-semibold font-mono tabular-nums text-[#202124] mt-1.5">
              ${formatNumber(summary.blendedCostPerContact, 2)}
            </div>
            <div className="text-xs font-mono tabular-nums text-[#5F6368] mt-1">
              Blended rate ${formatNumber(summary.blendedHourlyRate, 2)}/hr · {formatNumber(summary.totalContacts)} contacts
            </div>
          </div>

          <div className="p-5 border-r border-[#E8EAED]">
            <div className="text-xs text-[#5F6368]">Blended AHT · Peak Scheduled</div>
            <div className="text-2xl font-semibold font-mono tabular-nums text-[#202124] mt-1.5">
              {formatNumber(summary.blendedAhtSec, 0)}s
              <span className="text-[#DADCE0] mx-1.5">/</span>
              <span>{summary.peakTotalScheduledFte} FTE</span>
            </div>
            <div className="text-xs text-[#5F6368] mt-1">
              Weighted SL {formatNumber(summary.blendedWeightedSl * 100, 1)}% (Target {targetSlPct}%)
            </div>
          </div>

          <div className="p-5">
            <div className="text-xs text-[#5F6368]">Contractual Flex Compliance</div>
            <div
              className={`text-2xl font-semibold font-mono tabular-nums mt-1.5 ${
                summary.bandBreachCount > 0 ? 'text-[#C5221F]' : 'text-[#137333]'
              }`}
            >
              {summary.bandBreachCount === 0
                ? '4/4 In-Band'
                : `${summary.bandBreachCount} Breach${summary.bandBreachCount > 1 ? 'es' : ''}`}
            </div>
            <div className="text-xs font-mono tabular-nums text-[#5F6368] mt-1">
              {summary.totalBandPenaltyCost > 0
                ? `+$${formatNumber(summary.totalBandPenaltyCost)} band breach fee`
                : 'Zero contractual flex penalties'}
            </div>
          </div>
        </div>
      </section>

      {/* Interactive Controls + Visual Allocation Split */}
      <div className="grid grid-cols-1 xl:grid-cols-[360px_1fr] gap-5 items-start">
        {/* Controls Panel */}
        <section className="bg-white border border-[#DADCE0] rounded-xl p-5 space-y-5">
          <div>
            <div className="flex items-center justify-between mb-3">
              <h2 className="text-sm font-semibold text-[#202124]">Site volume allocation</h2>
              <span className="text-xs font-mono tabular-nums text-[#5F6368]">Sum = 100%</span>
            </div>
            <div className="space-y-4">
              {DEFAULT_VENDOR_SITES.map((site) => {
                const val = Math.round(shares[site.id] ?? 0);
                const outOfBand = val < site.minSharePct || val > site.maxSharePct;
                return (
                  <div key={site.id}>
                    <div className="flex items-center justify-between text-xs mb-1">
                      <label htmlFor={`geo-${site.id}`} className="font-medium text-[#202124] flex items-center gap-2">
                        <span
                          className="w-2.5 h-2.5 rounded-full shrink-0"
                          style={{ backgroundColor: site.color }}
                          aria-hidden="true"
                        />
                        {site.name} ({site.location.split(',')[0]})
                      </label>
                      <span
                        className={`font-mono tabular-nums font-semibold ${
                          outOfBand && enforceContractBands ? 'text-[#C5221F]' : 'text-[#202124]'
                        }`}
                      >
                        {val}%
                      </span>
                    </div>
                    <input
                      id={`geo-${site.id}`}
                      type="range"
                      min={0}
                      max={70}
                      step={1}
                      value={val}
                      onChange={(e) => handleShareChange(site.id, Number(e.target.value))}
                      className="wfm-slider"
                    />
                    <div className="flex items-center justify-between text-[11px] text-[#5F6368] mt-0.5 font-mono tabular-nums">
                      <span>
                        ${site.hourlyRate}/hr · {site.shrinkagePct}% shrink · {site.ahtMultiplier.toFixed(2)}× AHT
                      </span>
                      <span>
                        Band {site.minSharePct}–{site.maxSharePct}%
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="pt-4 border-t border-[#E8EAED] space-y-4">
            <h3 className="text-xs font-semibold text-[#202124]">Global stress &amp; contract rules</h3>

            <div>
              <div className="flex items-center justify-between text-xs mb-1">
                <label htmlFor="geo-vol" className="font-medium text-[#3C4043]">
                  Global volume shock
                </label>
                <span className="font-mono tabular-nums font-semibold text-[#1A73E8]">
                  {volumeMultiplierPct > 0 ? '+' : ''}
                  {volumeMultiplierPct}%
                </span>
              </div>
              <input
                id="geo-vol"
                type="range"
                min={-20}
                max={60}
                step={5}
                value={volumeMultiplierPct}
                onChange={(e) => setVolumeMultiplierPct(Number(e.target.value))}
                className="wfm-slider"
              />
            </div>

            <div>
              <div className="flex items-center justify-between text-xs mb-1">
                <label htmlFor="geo-drag" className="font-medium text-[#3C4043]">
                  BPO new-hire AHT ramp drag
                </label>
                <span className="font-mono tabular-nums font-semibold text-[#B06000]">
                  +{bpoRampDragPct}%
                </span>
              </div>
              <input
                id="geo-drag"
                type="range"
                min={0}
                max={30}
                step={2}
                value={bpoRampDragPct}
                onChange={(e) => setBpoRampDragPct(Number(e.target.value))}
                className="wfm-slider"
              />
            </div>

            <div>
              <div className="flex items-center justify-between text-xs mb-1">
                <label htmlFor="geo-sl" className="font-medium text-[#3C4043]">
                  Required site SL target
                </label>
                <span className="font-mono tabular-nums font-semibold text-[#202124]">{targetSlPct}%</span>
              </div>
              <input
                id="geo-sl"
                type="range"
                min={70}
                max={90}
                step={1}
                value={targetSlPct}
                onChange={(e) => setTargetSlPct(Number(e.target.value))}
                className="wfm-slider"
              />
            </div>

            <label className="flex items-center justify-between gap-3 pt-1 cursor-pointer">
              <span className="text-xs font-medium text-[#3C4043]">
                Enforce contractual flex-band penalties
              </span>
              <input
                type="checkbox"
                checked={enforceContractBands}
                onChange={(e) => setEnforceContractBands(e.target.checked)}
                className="w-4 h-4 accent-[#1A73E8] rounded"
              />
            </label>
          </div>
        </section>

        {/* Right Analytics Area */}
        <div className="space-y-5">
          {/* Stacked Share Bar + Cost per Contact Efficiency */}
          <section className="bg-white border border-[#DADCE0] rounded-xl p-5 space-y-5">
            <div>
              <div className="flex flex-wrap items-baseline justify-between gap-2 mb-2">
                <h2 className="text-sm font-semibold text-[#202124]">Global volume share distribution</h2>
                <span className="text-xs text-[#5F6368]">
                  In-house{' '}
                  <strong className="font-mono text-[#202124]">
                    {formatNumber((shares['us-austin'] ?? 0) + (shares['emea-dublin'] ?? 0), 0)}%
                  </strong>{' '}
                  · BPO Partners{' '}
                  <strong className="font-mono text-[#202124]">
                    {formatNumber((shares['bpo-manila'] ?? 0) + (shares['bpo-hyderabad'] ?? 0), 0)}%
                  </strong>
                </span>
              </div>

              <div className="h-9 w-full rounded-lg overflow-hidden flex border border-[#DADCE0]">
                {summary.sites.map((row) =>
                  row.sharePct > 0 ? (
                    <div
                      key={row.site.id}
                      style={{ width: `${row.sharePct}%`, backgroundColor: row.site.color }}
                      className="h-full flex items-center justify-center text-xs font-mono font-semibold text-white transition-all duration-200 overflow-hidden px-1"
                      title={`${row.site.name}: ${formatNumber(row.sharePct, 0)}%`}
                    >
                      {row.sharePct >= 9 ? `${Math.round(row.sharePct)}%` : ''}
                    </div>
                  ) : null
                )}
              </div>

              <div className="mt-2.5 flex flex-wrap items-center gap-x-5 gap-y-1 text-xs text-[#5F6368]">
                {summary.sites.map((row) => (
                  <span key={row.site.id} className="inline-flex items-center gap-1.5">
                    <span
                      className="w-2.5 h-2.5 rounded-full"
                      style={{ backgroundColor: row.site.color }}
                      aria-hidden="true"
                    />
                    <span className="text-[#202124] font-medium">{row.site.name}</span>
                    <span className="font-mono tabular-nums">({formatNumber(row.sharePct, 0)}%)</span>
                  </span>
                ))}
              </div>
            </div>

            {/* Effective Cost per Contact Horizontal Comparison */}
            <div className="pt-4 border-t border-[#E8EAED]">
              <div className="flex flex-wrap items-baseline justify-between gap-2 mb-3">
                <h3 className="text-sm font-semibold text-[#202124]">
                  Effective cost per contact (incl. shrinkage, AHT drag &amp; band fees)
                </h3>
                <span className="text-xs text-[#5F6368]">Lower is more cost-efficient</span>
              </div>

              <div className="space-y-3">
                {summary.sites.map((row) => {
                  const pct = (row.costPerContact / maxCostPerContact) * 100;
                  return (
                    <div key={row.site.id} className="grid grid-cols-[150px_1fr_80px] items-center gap-3 text-xs">
                      <div className="truncate font-medium text-[#202124]">
                        {row.site.name}{' '}
                        <span className="text-[#5F6368] font-normal">({row.site.location.split(',')[0]})</span>
                      </div>
                      <div className="h-5 bg-[#F1F3F4] rounded overflow-hidden">
                        <div
                          className="h-full rounded transition-all duration-200"
                          style={{
                            width: `${Math.max(4, pct)}%`,
                            backgroundColor: row.site.color,
                          }}
                        />
                      </div>
                      <div className="text-right font-mono tabular-nums font-semibold text-[#202124]">
                        ${formatNumber(row.costPerContact, 2)}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </section>

          {/* Dynamic Executive Trade-Off Brief */}
          <section
            className={`border rounded-xl p-4 flex items-start gap-3 text-xs leading-relaxed ${
              summary.bandBreachCount > 0
                ? 'bg-[#FCE8E6]/60 border-[#F4C7C3] text-[#7A1C16]'
                : 'bg-[#E6F4EA]/60 border-[#CEEAD6] text-[#135327]'
            }`}
          >
            {summary.bandBreachCount > 0 ? (
              <AlertTriangle className="w-4 h-4 text-[#C5221F] shrink-0 mt-0.5" aria-hidden="true" />
            ) : (
              <CheckCircle2 className="w-4 h-4 text-[#137333] shrink-0 mt-0.5" aria-hidden="true" />
            )}
            <div>
              <strong className="font-semibold">
                {summary.bandBreachCount > 0
                  ? `Contractual flex-band alert (${summary.bandBreachCount} site${summary.bandBreachCount > 1 ? 's' : ''} out of band).`
                  : 'Allocation meets all contractual volume bands and site SLA targets.'}
              </strong>{' '}
              At {bpoRampDragPct > 0 ? `+${bpoRampDragPct}% BPO AHT ramp drag` : 'steady-state BPO proficiency'},
              this geo-mix achieves a blended cost of{' '}
              <span className="font-mono font-semibold">${formatNumber(summary.blendedCostPerContact, 2)}/contact</span>{' '}
              and{' '}
              {summary.savingsVsSingleRegion >= 0
                ? `saves $${formatNumber(summary.savingsVsSingleRegion)}/day (${formatNumber(summary.savingsPct, 1)}%)`
                : `costs $${formatNumber(Math.abs(summary.savingsVsSingleRegion))}/day more`}{' '}
              compared to staffing 100% in a single in-house regional hub. Use{' '}
              <strong>Auto-Optimize Split</strong> to compute the minimum-cost compliant routing point.
            </div>
          </section>

          {/* Site-by-Site Operational Matrix */}
          <section className="bg-white border border-[#DADCE0] rounded-xl overflow-hidden">
            <div className="px-5 py-3.5 border-b border-[#E8EAED]">
              <h2 className="text-sm font-semibold text-[#202124]">Site-level staffing &amp; economics ledger</h2>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-xs border-collapse">
                <thead>
                  <tr className="bg-[#F8F9FA] text-[#5F6368] border-b border-[#DADCE0]">
                    <th className="py-2.5 px-3 text-left font-medium">Site</th>
                    <th className="py-2.5 px-3 text-right font-medium">Share</th>
                    <th className="py-2.5 px-3 text-right font-medium">Contacts</th>
                    <th className="py-2.5 px-3 text-right font-medium">Eff. AHT</th>
                    <th className="py-2.5 px-3 text-right font-medium">Peak Avail.</th>
                    <th className="py-2.5 px-3 text-right font-medium">Peak Sched.</th>
                    <th className="py-2.5 px-3 text-right font-medium">Cost/Contact</th>
                    <th className="py-2.5 px-3 text-right font-medium">Daily Cost</th>
                    <th className="py-2.5 px-3 text-left font-medium pl-4">Contract Band</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E8EAED] font-mono tabular-nums">
                  {summary.sites.map((row) => (
                    <tr key={row.site.id} className="hover:bg-[#F8F9FA]">
                      <td className="py-2.5 px-3 text-left font-sans">
                        <div className="font-semibold text-[#202124]">{row.site.name}</div>
                        <div className="text-[11px] text-[#5F6368]">
                          {row.site.location} · {row.site.tier}
                        </div>
                      </td>
                      <td className="py-2.5 px-3 text-right font-semibold text-[#202124]">
                        {formatNumber(row.sharePct, 0)}%
                      </td>
                      <td className="py-2.5 px-3 text-right text-[#3C4043]">
                        {formatNumber(row.allocatedContacts, 0)}
                      </td>
                      <td className="py-2.5 px-3 text-right text-[#3C4043]">
                        {formatNumber(row.effectiveAhtSec, 0)}s
                      </td>
                      <td className="py-2.5 px-3 text-right text-[#3C4043]">{row.peakRequiredAvailable}</td>
                      <td className="py-2.5 px-3 text-right font-medium text-[#202124]">
                        {row.peakRequiredScheduled}
                      </td>
                      <td className="py-2.5 px-3 text-right text-[#202124]">
                        ${formatNumber(row.costPerContact, 2)}
                      </td>
                      <td className="py-2.5 px-3 text-right font-semibold text-[#202124]">
                        ${formatNumber(row.totalSiteCost, 0)}
                      </td>
                      <td className="py-2.5 px-3 text-left pl-4 font-sans">
                        <span
                          className={`font-medium ${
                            row.bandStatus === 'In-Band'
                              ? 'text-[#137333]'
                              : 'text-[#C5221F]'
                          }`}
                        >
                          {row.bandStatus}
                        </span>
                        <span className="text-[11px] text-[#5F6368] ml-1.5 font-mono">
                          ({row.site.minSharePct}–{row.site.maxSharePct}%)
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
};
