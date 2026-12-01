import React from 'react';
import {
  ArrowRight,
  BarChart3,
  Flame,
  Globe2,
  Scale,
  SlidersHorizontal,
} from 'lucide-react';

export type WorkspaceTab = 'readme' | 'simulator' | 'geomix' | 'outage' | 'frontier' | 'audit' | 'guide';

interface ExecutiveSummaryViewProps {
  baseRecords: number;
  totalGranularSlices: number;
  dayCount: number;
  firstDate: string;
  latestDate: string;
  onNavigateTab: (tab: WorkspaceTab) => void;
}

interface TabGuideItem {
  tab: WorkspaceTab;
  number: string;
  name: string;
  accentHex: string;
  textHex: string;
  icon: React.ReactNode;
  businessContext: string;
  howToUse: string;
  questionsAnswered: string[];
}

const TAB_GUIDES: TabGuideItem[] = [
  {
    tab: 'simulator',
    number: '01',
    name: 'Scenario Simulator',
    accentHex: '#4285F4',
    textHex: '#1A73E8',
    icon: <SlidersHorizontal className="w-4 h-4" aria-hidden="true" />,
    businessContext:
      'Shows how sudden contact surges, slower handle times, or staff absences affect wait times, agent burnout, and daily labor spend across Google products and contact channels.',
    howToUse:
      'Pick a Product, Contact Channel, Region, Queue, and Date. Move the sliders or click a preset like Launch shock, then hover over any KPI tile, mix bar, or chart point for a quick plain-English explanation.',
    questionsAnswered: [
      'If a launch lifts volume +30% and handle time +12%, which exact 30-minute windows miss our speed goal?',
      'How do Live Chat (2.2x multi-tasking) and In-App Support (1.8x) reduce staffing needs vs. Phone (1.0x)?',
      'How many extra live agents and budget dollars are needed to fix our peak gap?',
    ],
  },
  {
    tab: 'geomix',
    number: '02',
    name: 'Vendor Geo-Mix',
    accentHex: '#34A853',
    textHex: '#137333',
    icon: <Globe2 className="w-4 h-4" aria-hidden="true" />,
    businessContext:
      'Compares splitting support volume across 4 global hubs (Austin, Dublin, Manila, and Hyderabad) while balancing hourly wages, shrinkage, new-hire speed, and vendor contract volume limits.',
    howToUse:
      'Drag the 4 hub sliders, test a vendor new-hire slowdown, or click "Find Lowest Cost Split" to see the cheapest mix that still obeys every contract limit. Hover any tile or bar for instant details.',
    questionsAnswered: [
      'What split across Austin, Dublin, Manila, and Hyderabad gives the lowest daily cost while meeting SLA?',
      'When do slower handle times at an offshore vendor erase the hourly wage savings?',
      'Which vendor sites break their agreed min-max volume bands during a +35% seasonal surge?',
    ],
  },
  {
    tab: 'outage',
    number: '03',
    name: 'Outage Recovery',
    accentHex: '#EA4335',
    textHex: '#C5221F',
    icon: <Flame className="w-4 h-4" aria-hidden="true" />,
    businessContext:
      'Fixes a common blind spot in standard staffing formulas by carrying unanswered outage contacts forward into later half-hours, showing how long the backlog takes to clear.',
    howToUse:
      'Set the outage start time, length, and contact surge. Then add Emergency Overtime agents or a Status Banner deflection percentage to watch the queue clear hours earlier.',
    questionsAnswered: [
      'If a 2-hour outage hits at 10:00 AM, what exact time does the waiting backlog finally drop to zero?',
      'How much hidden SLA risk do standard formulas miss after an outage ends?',
      'Does bringing overtime agents online 30 minutes faster beat a 25% status-banner deflection?',
    ],
  },
  {
    tab: 'frontier',
    number: '04',
    name: 'Cost-SLA Frontier',
    accentHex: '#F9AB00',
    textHex: '#B06000',
    icon: <Scale className="w-4 h-4" aria-hidden="true" />,
    businessContext:
      'Helps operations and finance leaders agree on staffing budgets by testing 21 staffing levels (-30% to +30%) and adding up wages, overtime, SLA miss penalties, and callback friction.',
    howToUse:
      'Set extra demand stress, overtime rate, and SLA penalty per missed point. Hover or click anywhere on the U-shaped cost curve to compare a Finance -9% cut against the lowest-cost sweet spot.',
    questionsAnswered: [
      'If Finance asks for a 9% vendor cut, where do SLA penalties wipe out the wage savings?',
      'How much extra labor spend does it cost to gain +1 more percentage point of Service Level?',
      'During a busy surge, is paying 1.5x overtime cheaper than paying contractual SLA miss fees?',
    ],
  },
  {
    tab: 'audit',
    number: '05',
    name: 'Model Audit',
    accentHex: '#5F6368',
    textHex: '#3C4043',
    icon: <BarChart3 className="w-4 h-4" aria-hidden="true" />,
    businessContext:
      'Checks how close the daily forecast was to actual volume (using WAPE and Bias %) and lists every formula and scope boundary openly.',
    howToUse:
      'Review the half-hour Forecast vs. Actual table for any Product, Channel, Region, and Date, jump to an incident day, and inspect the exact Erlang C equations.',
    questionsAnswered: [
      'Did our baseline forecast over-predict or under-predict actual customer contacts?',
      'How does channel multi-tasking (concurrency) adjust workload inside the Erlang C engine?',
      'Where do single-skill Erlang C formulas stop and full production simulations take over?',
    ],
  },
];

export const ExecutiveSummaryView: React.FC<ExecutiveSummaryViewProps> = ({
  baseRecords,
  totalGranularSlices,
  dayCount,
  firstDate,
  latestDate,
  onNavigateTab,
}) => {
  return (
    <div className="space-y-6">
      {/* Hero Executive Brief Header */}
      <section className="bg-white border border-[#DADCE0] rounded-xl overflow-hidden">
        <div className="grid grid-cols-4 h-[3px]" aria-hidden="true">
          <div className="bg-[#4285F4]" />
          <div className="bg-[#EA4335]" />
          <div className="bg-[#FBBC05]" />
          <div className="bg-[#34A853]" />
        </div>

        <div className="p-6 lg:p-8">
          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-[#5F6368] mb-3">
            <span className="font-semibold text-[#202124]">Author: Aman Thakur</span>
            <span aria-hidden="true">|</span>
            <span>Workforce Planning Decision Lab</span>
            <span aria-hidden="true">|</span>
            <span className="font-mono tabular-nums">
              {totalGranularSlices.toLocaleString('en-US')} product-channel slices ({firstDate} to {latestDate})
            </span>
            <span aria-hidden="true">|</span>
            <span>Independent portfolio demo (not affiliated with Google)</span>
          </div>

          <h1 className="text-2xl lg:text-[28px] font-bold tracking-tight text-[#202124] max-w-3xl [text-wrap:balance]">
            Executive Summary &amp; Quick Guide
          </h1>

          <p className="mt-3 text-[15px] leading-relaxed text-[#5F6368] max-w-4xl">
            <strong className="font-semibold text-[#202124]">SupportOps Decision Lab</strong> is a
            live staffing and capacity simulator inspired by global support teams (like Google&apos;s
            gUP organization running 150+ demand and vendor staffing models across the US, Ireland,
            and APAC). It turns volume spikes, multi-product contact channels, global vendor splits,
            outage backlogs, and budget cuts into clear decisions in seconds. Hover over any KPI
            tile, chart, or bar across the tabs to get an instant plain-English explanation.
          </p>

          {/* Direct Tab Launcher Strip */}
          <div className="mt-6 pt-6 border-t border-[#E8EAED] grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-5 gap-3">
            {TAB_GUIDES.map((item) => (
              <button
                key={item.tab}
                type="button"
                onClick={() => onNavigateTab(item.tab)}
                className="group text-left p-4 rounded-lg border border-[#DADCE0] bg-white hover:bg-[#F8F9FA] hover:border-[#BDC1C6] transition-all flex flex-col justify-between gap-3"
              >
                <div className="flex items-center justify-between w-full">
                  <span
                    className="inline-flex items-center justify-center w-7 h-7 rounded-md"
                    style={{
                      backgroundColor: `${item.accentHex}14`,
                      color: item.textHex,
                    }}
                  >
                    {item.icon}
                  </span>
                  <span className="font-mono text-[11px] text-[#5F6368] tabular-nums">
                    {item.number}
                  </span>
                </div>
                <div>
                  <div className="text-sm font-semibold text-[#202124] group-hover:text-[#1A73E8] transition-colors flex items-center justify-between gap-1">
                    <span className="truncate">{item.name}</span>
                    <ArrowRight
                      className="w-3.5 h-3.5 shrink-0 opacity-0 -translate-x-1 group-hover:opacity-100 group-hover:translate-x-0 transition-all text-[#1A73E8]"
                      aria-hidden="true"
                    />
                  </div>
                  <p className="text-xs text-[#5F6368] mt-1 line-clamp-2 leading-relaxed">
                    {item.businessContext}
                  </p>
                </div>
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* Section 1: Business Context, How to Use & Business Questions per Tab */}
      <section className="bg-white border border-[#DADCE0] rounded-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-[#E8EAED] flex flex-wrap items-baseline justify-between gap-2">
          <div>
            <h2 className="text-base font-semibold text-[#202124]">
              01. What Each Tab Does &amp; Questions It Answers
            </h2>
            <p className="text-xs text-[#5F6368] mt-0.5">
              Every tab is built around a real decision that workforce managers and vendor leads face every week.
            </p>
          </div>
          <span className="text-xs text-[#5F6368]">Click any tab to launch</span>
        </div>

        <div className="divide-y divide-[#E8EAED]">
          {TAB_GUIDES.map((item) => (
            <div
              key={item.tab}
              className="p-6 grid grid-cols-1 lg:grid-cols-[260px_1fr_1.15fr] gap-6 items-start hover:bg-[#F8F9FA]/60 transition-colors"
            >
              <div>
                <div className="flex items-center gap-2">
                  <span
                    className="w-2.5 h-2.5 rounded-full shrink-0"
                    style={{ backgroundColor: item.accentHex }}
                    aria-hidden="true"
                  />
                  <span className="font-mono text-xs text-[#5F6368] tabular-nums">{item.number}</span>
                  <h3 className="text-sm font-semibold text-[#202124]">{item.name}</h3>
                </div>
                <p className="text-xs text-[#5F6368] mt-2 leading-relaxed">{item.businessContext}</p>
                <button
                  type="button"
                  onClick={() => onNavigateTab(item.tab)}
                  className="mt-3 inline-flex items-center gap-1.5 text-xs font-semibold hover:underline"
                  style={{ color: item.textHex }}
                >
                  Open {item.name}
                  <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
              </div>

              <div>
                <div className="text-xs font-semibold text-[#202124] mb-1.5">How to use it</div>
                <p className="text-xs text-[#5F6368] leading-relaxed">{item.howToUse}</p>
              </div>

              <div>
                <div className="text-xs font-semibold text-[#202124] mb-1.5">
                  Business questions answered
                </div>
                <ul className="space-y-1.5 text-xs text-[#3C4043] leading-relaxed list-disc pl-4">
                  {item.questionsAnswered.map((q) => (
                    <li key={q}>{q}</li>
                  ))}
                </ul>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Section 2: Technical Summary - Models, Data Used & Assumptions */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        {/* Models */}
        <section className="bg-white border border-[#DADCE0] rounded-xl p-6 flex flex-col justify-between">
          <div>
            <div className="flex items-center gap-2 mb-3">
              <span className="w-2 h-2 rounded-full bg-[#4285F4]" aria-hidden="true" />
              <h2 className="text-sm font-semibold text-[#202124]">02. Models Under the Hood</h2>
            </div>
            <dl className="space-y-3 text-xs leading-relaxed">
              <div>
                <dt className="font-semibold text-[#202124]">Concurrency-Aware Erlang C Engine</dt>
                <dd className="text-[#5F6368] mt-0.5">
                  Turns contacts, handle time, and channel multi-tasking into workload{' '}
                  <span className="font-mono text-[#202124]">A = (V * (H/C)) / 1800</span>, then
                  calculates wait time, Service Level, and required agents using a stable recursive
                  formula that never overflows at high volume.
                </dd>
              </div>
              <div>
                <dt className="font-semibold text-[#202124]">4-Hub Geo-Mix Solver</dt>
                <dd className="text-[#5F6368] mt-0.5">
                  Tests routing splits across Austin, Dublin, Manila, and Hyderabad across all 16
                  half-hours, factoring in hourly pay, shrinkage, new-hire handle time slowdown, and
                  contract volume bands.
                </dd>
              </div>
              <div>
                <dt className="font-semibold text-[#202124]">Outage Backlog Carryover Model</dt>
                <dd className="text-[#5F6368] mt-0.5">
                  Rolls unanswered outage contacts into the next 30-minute window after subtracting
                  abandonments, revealing real recovery times that standard Erlang C hides.
                </dd>
              </div>
              <div>
                <dt className="font-semibold text-[#202124]">Cost-SLA Trade-Off Sweep</dt>
                <dd className="text-[#5F6368] mt-0.5">
                  Evaluates 21 staffing options (-30% to +30%) to pinpoint the exact lowest total
                  cost combining regular pay, overtime, SLA penalties, and repeat-contact friction.
                </dd>
              </div>
            </dl>
          </div>
        </section>

        {/* Data Used */}
        <section className="bg-white border border-[#DADCE0] rounded-xl p-6 flex flex-col justify-between">
          <div>
            <div className="flex items-center gap-2 mb-3">
              <span className="w-2 h-2 rounded-full bg-[#34A853]" aria-hidden="true" />
              <h2 className="text-sm font-semibold text-[#202124]">03. Synthetic Data Coverage</h2>
            </div>
            <div className="space-y-3 text-xs leading-relaxed text-[#5F6368]">
              <p>
                Every tab uses a clean synthetic dataset updated through{' '}
                <span className="font-mono font-semibold text-[#202124]">{latestDate}</span> covering
                4 Google products and 4 support channels:
              </p>
              <div className="border-t border-b border-[#E8EAED] py-3 grid grid-cols-2 gap-y-2.5 gap-x-4 font-mono tabular-nums text-[12px]">
                <div>
                  <div className="font-sans text-[11px] text-[#5F6368]">Granular Slices</div>
                  <div className="font-semibold text-[#202124]">
                    {totalGranularSlices.toLocaleString('en-US')}
                  </div>
                </div>
                <div>
                  <div className="font-sans text-[11px] text-[#5F6368]">Base Rows / Days</div>
                  <div className="font-semibold text-[#202124]">
                    {baseRecords.toLocaleString('en-US')} / {dayCount}d
                  </div>
                </div>
                <div>
                  <div className="font-sans text-[11px] text-[#5F6368]">4 Google Products</div>
                  <div className="font-semibold text-[#202124] font-sans text-[11px]">
                    Workspace, Cloud, Ads, Play &amp; Pixel
                  </div>
                </div>
                <div>
                  <div className="font-sans text-[11px] text-[#5F6368]">4 Contact Channels</div>
                  <div className="font-semibold text-[#202124] font-sans text-[11px]">
                    Phone, Chat, Email, In-App
                  </div>
                </div>
                <div>
                  <div className="font-sans text-[11px] text-[#5F6368]">Regions &amp; Queues</div>
                  <div className="font-semibold text-[#202124]">3 regions, 3 queues</div>
                </div>
                <div>
                  <div className="font-sans text-[11px] text-[#5F6368]">Incident Windows</div>
                  <div className="font-semibold text-[#C5221F]">Aug 10-15, Nov 18-20</div>
                </div>
              </div>
              <p>
                Each product has realistic channel mix, handle time, and skill cost differences.
                Live Chat (2.2x), In-App Support (1.8x), Email (1.35x), and Phone (1.0x) adjust
                agent throughput automatically across all tabs.
              </p>
            </div>
          </div>
        </section>

        {/* Assumptions & Boundaries */}
        <section className="bg-white border border-[#DADCE0] rounded-xl p-6 flex flex-col justify-between">
          <div>
            <div className="flex items-center gap-2 mb-3">
              <span className="w-2 h-2 rounded-full bg-[#EA4335]" aria-hidden="true" />
              <h2 className="text-sm font-semibold text-[#202124]">04. Key Assumptions</h2>
            </div>
            <ul className="space-y-2.5 text-xs text-[#5F6368] leading-relaxed list-disc pl-4">
              <li>
                <strong className="text-[#202124]">Queue math scope:</strong> Core Erlang C assumes
                steady arrivals and zero callers hanging up. The Outage Recovery tab relaxes this by
                adding carryover backlog and abandonment.
              </li>
              <li>
                <strong className="text-[#202124]">Channel concurrency:</strong> Multi-tasking
                channels divide effective handle time per agent by channel concurrency (for example,
                2.2x for Live Chat) to reflect parallel sessions.
              </li>
              <li>
                <strong className="text-[#202124]">Shrinkage rule:</strong> Live agents equal{' '}
                <span className="font-mono text-[#202124]">floor(scheduled * (1 - shrinkage))</span>.
                Real rosters also enforce break rules and full shift lengths.
              </li>
              <li>
                <strong className="text-[#202124]">Illustrative dollars:</strong> Regional wages
                ($32-$48/hr), vendor site rates ($21-$54/hr), 1.5x overtime, and SLA penalties are
                synthetic numbers for demo use only, with zero proprietary Google data.
              </li>
              <li>
                <strong className="text-[#202124]">Runs in your browser:</strong> All calculations
                happen live client-side with instant CSV export for sharing scenarios.
              </li>
            </ul>
          </div>
        </section>
      </div>
    </div>
  );
};
