import React from 'react';
import {
  ArrowRight,
  BarChart3,
  Flame,
  Globe2,
  Scale,
  SlidersHorizontal,
} from 'lucide-react';

export type WorkspaceTab = 'readme' | 'simulator' | 'geomix' | 'outage' | 'frontier' | 'audit';

interface ExecutiveSummaryViewProps {
  totalRecords: number;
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
      'Translates sudden product launch volume shocks, handle-time regressions, and absenteeism into interval-level queue performance and straight-time labor exposure.',
    howToUse:
      'Choose Region, Queue, and Date (or click "Jump to incident day"). Adjust Demand, AHT, Staffing, Shrinkage, or Occupancy sliders—or test presets—then hover charts to inspect synchronized 30-minute intervals.',
    questionsAnswered: [
      'If launch volume spikes +30% and AHT rises +12%, which exact 30-minute intervals breach SLA?',
      'Is our staffing gap driven by Service Level targets or by hitting the 85% agent occupancy ceiling?',
      'How many additional available agents and straight-time labor dollars are needed to close the peak shortfall?',
    ],
  },
  {
    tab: 'geomix',
    number: '02',
    name: 'Vendor Geo-Mix Optimizer',
    accentHex: '#34A853',
    textHex: '#137333',
    icon: <Globe2 className="w-4 h-4" aria-hidden="true" />,
    businessContext:
      'Models global support routing across US (Austin), EMEA (Dublin), and BPO partners (Manila, Hyderabad) where lower hourly rates trade off against higher shrinkage, slower AHT proficiency, and contractual volume bands.',
    howToUse:
      'Adjust volume share sliders across the 4 global hubs, toggle contractual flex-band enforcement, simulate BPO ramp AHT drag, or click "Auto-Optimize Split" to solve for minimum compliant daily cost.',
    questionsAnswered: [
      'How should volume be split across Austin, Dublin, Manila, and Hyderabad to minimize cost while meeting SLA?',
      'At what level of BPO AHT drag does shifting volume offshore stop saving money per contact?',
      'Which vendor contracts breach minimum/maximum flex bands during a +35% seasonal surge?',
    ],
  },
  {
    tab: 'outage',
    number: '03',
    name: 'Outage & Backlog Recovery',
    accentHex: '#EA4335',
    textHex: '#C5221F',
    icon: <Flame className="w-4 h-4" aria-hidden="true" />,
    businessContext:
      'Fixes standard Erlang C’s biggest blind spot—resetting queues every 30 minutes—by carrying unserved outage demand forward across intervals alongside caller abandonment and emergency response playbooks.',
    howToUse:
      'Configure Outage Start Time, Duration, Spike %, and Caller Abandonment Rate. Then test Overtime Extra Agents, Mobilization Lag, and Status Banner Deflection % to see the recovery time snap earlier.',
    questionsAnswered: [
      'If a 2-hour technical outage hits at 10:00 AM, how many hours after resolution until the backlog fully clears?',
      'How much hidden SLA risk does memoryless Erlang C miss during post-outage queue hangover?',
      'Does mobilizing +6 overtime agents 30 minutes faster beat a 25% status-banner deflection campaign?',
    ],
  },
  {
    tab: 'frontier',
    number: '04',
    name: 'Cost–SLA Trade-Off Frontier',
    accentHex: '#F9AB00',
    textHex: '#B06000',
    icon: <Scale className="w-4 h-4" aria-hidden="true" />,
    businessContext:
      'Equips WFM leads for Finance budget reviews by sweeping staffing from −30% to +30% and summing straight-time labor, overtime premiums, contractual SLA breach penalties, and indirect re-contact friction.',
    howToUse:
      'Set Demand Stress, Overtime Multiplier, and Contractual SLA Penalty ($/pp). Click any operating point on the frontier chart or drag the staffing cursor to compare Finance Cut vs. Economic Optimum.',
    questionsAnswered: [
      'Finance wants a 9% vendor spend cut—where is the exact knee of the curve where labor savings trigger steeper SLA penalties?',
      'What is the marginal dollar cost per +1 percentage point of Service Level at our current schedule?',
      'Under a +20% demand surge, is paying 1.5× overtime cheaper than absorbing contractual SLA fee-at-risk penalties?',
    ],
  },
  {
    tab: 'audit',
    number: '05',
    name: 'Model & Forecast Audit',
    accentHex: '#5F6368',
    textHex: '#3C4043',
    icon: <BarChart3 className="w-4 h-4" aria-hidden="true" />,
    businessContext:
      'Provides transparent mathematical governance—auditing historical Forecast vs. Actual accuracy (WAPE and signed Bias %) and documenting every Erlang formula and prototype caveat.',
    howToUse:
      'Review interval-by-interval Forecast vs. Actual variance for the selected Region/Queue/Date, jump to Technical Incident days (Aug 10–15), and inspect the exact recursive Erlang C equations.',
    questionsAnswered: [
      'Is our baseline forecast systematically over- or under-predicting this queue (signed Bias % vs. WAPE)?',
      'Why does the engine use a recursive Erlang B intermediate instead of standard factorial loops?',
      'Where do single-skill Erlang C assumptions end and production multi-skill simulation begin?',
    ],
  },
];

export const ExecutiveSummaryView: React.FC<ExecutiveSummaryViewProps> = ({
  totalRecords,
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
            <span aria-hidden="true">·</span>
            <span>Workforce Management &amp; Capacity Planning Decision Lab</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono tabular-nums">{totalRecords.toLocaleString('en-US')} synthetic records</span>
            <span aria-hidden="true">·</span>
            <span>Independent portfolio demo (not affiliated with Google)</span>
          </div>

          <h1 className="text-2xl lg:text-[28px] font-bold tracking-tight text-[#202124] max-w-3xl [text-wrap:balance]">
            Executive Summary &amp; Operational ReadMe
          </h1>

          <p className="mt-3 text-[15px] leading-relaxed text-[#5F6368] max-w-4xl">
            <strong className="font-semibold text-[#202124]">SupportOps Decision Lab</strong> is an
            interactive capacity-planning workbench inspired by global support forecasting teams
            (such as Google&apos;s gUP organization operating 150+ demand and vendor staffing models
            across US, Ireland, and APAC hubs). It turns demand shocks, multi-site vendor rate
            cards, outage backlog hangovers, and SLA penalty trade-offs into live executive
            decisions—entirely in the browser using transparent queueing mathematics and synthetic
            data.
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
              01. Dashboard Modules, Usage Guide &amp; Executive Questions Answered
            </h2>
            <p className="text-xs text-[#5F6368] mt-0.5">
              Each workspace addresses a core recurring question faced by global WFM leads and vendor operations managers.
            </p>
          </div>
          <span className="text-xs text-[#5F6368]">Click any module to launch</span>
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
                <div className="text-xs font-semibold text-[#202124] mb-1.5">How to use this tab</div>
                <p className="text-xs text-[#5F6368] leading-relaxed">{item.howToUse}</p>
              </div>

              <div>
                <div className="text-xs font-semibold text-[#202124] mb-1.5">
                  Key stakeholder questions answered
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

      {/* Section 2: Technical Summary — Models, Data Used & Assumptions */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        {/* Models */}
        <section className="bg-white border border-[#DADCE0] rounded-xl p-6 flex flex-col justify-between">
          <div>
            <div className="flex items-center gap-2 mb-3">
              <span className="w-2 h-2 rounded-full bg-[#4285F4]" aria-hidden="true" />
              <h2 className="text-sm font-semibold text-[#202124]">02. Analytical Models Under the Hood</h2>
            </div>
            <dl className="space-y-3 text-xs leading-relaxed">
              <div>
                <dt className="font-semibold text-[#202124]">Recursive Erlang B → Erlang C Engine</dt>
                <dd className="text-[#5F6368] mt-0.5">
                  Computes interval offered load <span className="font-mono text-[#202124]">A = (V·H)/1800</span>,
                  wait probability via numerically stable recursion (eliminating factorial overflow at
                  high loads), Modeled SL, ASA, and dual-constraint staffing (SL target + max occupancy cap).
                </dd>
              </div>
              <div>
                <dt className="font-semibold text-[#202124]">Constrained Geo-Mix Simplex Solver</dt>
                <dd className="text-[#5F6368] mt-0.5">
                  Evaluates 4 global sites simultaneously across all 16 intervals, compounding
                  hourly rates, site-specific shrinkage, AHT proficiency multipliers, and contractual
                  volume share bands to solve for minimum compliant daily cost.
                </dd>
              </div>
              <div>
                <dt className="font-semibold text-[#202124]">Discrete-Time Backlog Carryover Model</dt>
                <dd className="text-[#5F6368] mt-0.5">
                  Tracks unserved outage demand <span className="font-mono text-[#202124]">B(t)</span>{' '}
                  spilling into <span className="font-mono text-[#202124]">t+1</span> after surge throughput
                  caps and configurable abandonment, exposing post-outage recovery lag versus naive Erlang C.
                </dd>
              </div>
              <div>
                <dt className="font-semibold text-[#202124]">Parametric Cost–SLA Frontier Sweep</dt>
                <dd className="text-[#5F6368] mt-0.5">
                  Sweeps staffing across 21 operating points (−30% to +30%) to identify the exact economic
                  minimum combining straight-time labor, overtime premiums, progressive SLA penalties, and
                  indirect re-contact friction.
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
              <h2 className="text-sm font-semibold text-[#202124]">03. Synthetic Dataset Architecture</h2>
            </div>
            <div className="space-y-3 text-xs leading-relaxed text-[#5F6368]">
              <p>
                All scenarios are powered by a deterministic, lossless synthetic dataset stored locally
                in compact columnar format (<span className="font-mono text-[#202124]">262 KB</span>):
              </p>
              <div className="border-t border-b border-[#E8EAED] py-3 grid grid-cols-2 gap-y-2.5 gap-x-4 font-mono tabular-nums text-[12px]">
                <div>
                  <div className="font-sans text-[11px] text-[#5F6368]">Total Records</div>
                  <div className="font-semibold text-[#202124]">{totalRecords.toLocaleString('en-US')}</div>
                </div>
                <div>
                  <div className="font-sans text-[11px] text-[#5F6368]">Date Horizon</div>
                  <div className="font-semibold text-[#202124]">112 days</div>
                </div>
                <div>
                  <div className="font-sans text-[11px] text-[#5F6368]">Regions</div>
                  <div className="font-semibold text-[#202124]">EMEA · APAC · AMER</div>
                </div>
                <div>
                  <div className="font-sans text-[11px] text-[#5F6368]">Queues</div>
                  <div className="font-semibold text-[#202124]">3 voice queues</div>
                </div>
                <div>
                  <div className="font-sans text-[11px] text-[#5F6368]">Granularity</div>
                  <div className="font-semibold text-[#202124]">16 × 30-min (08–16)</div>
                </div>
                <div>
                  <div className="font-sans text-[11px] text-[#5F6368]">Incident Window</div>
                  <div className="font-semibold text-[#C5221F]">Aug 10–15, 2026</div>
                </div>
              </div>
              <p>
                Each record includes <span className="font-mono text-[#202124]">forecast_contacts</span>,{' '}
                <span className="font-mono text-[#202124]">actual_contacts</span>,{' '}
                <span className="font-mono text-[#202124]">aht_seconds</span>,{' '}
                <span className="font-mono text-[#202124]">scheduled_agents</span>,{' '}
                <span className="font-mono text-[#202124]">shrinkage</span>, regional hourly cost
                ($32–$48/hr), and day classification. Multi-vendor rate cards and SLA fee-at-risk tiers are
                synthetic operational parameters for executive simulation.
              </p>
            </div>
          </div>
        </section>

        {/* Assumptions & Boundaries */}
        <section className="bg-white border border-[#DADCE0] rounded-xl p-6 flex flex-col justify-between">
          <div>
            <div className="flex items-center gap-2 mb-3">
              <span className="w-2 h-2 rounded-full bg-[#EA4335]" aria-hidden="true" />
              <h2 className="text-sm font-semibold text-[#202124]">04. Key Assumptions &amp; Scope Boundaries</h2>
            </div>
            <ul className="space-y-2.5 text-xs text-[#5F6368] leading-relaxed list-disc pl-4">
              <li>
                <strong className="text-[#202124]">Single-skill FCFS voice baseline:</strong> Core
                Erlang C assumes Poisson arrivals, exponential service times, and zero abandonment
                (explicitly relaxed in the <em>Outage Recovery</em> tab).
              </li>
              <li>
                <strong className="text-[#202124]">Shrinkage conversion:</strong> Available agents are
                modeled as <span className="font-mono text-[#202124]">floor(scheduled × (1 − shrinkage))</span>;
                real schedules also enforce shift-block lengths, breaks, and labor laws.
              </li>
              <li>
                <strong className="text-[#202124]">Modeled SL vs. observed SLA:</strong> Outputs represent
                theoretical directional queue outcomes, not audited production SLAs or causal impact estimates.
              </li>
              <li>
                <strong className="text-[#202124]">Synthetic financials:</strong> Hourly vendor rate cards
                (Austin $54, Dublin $44, Manila $24, Hyderabad $21), 1.5× overtime premiums, and contractual
                SLA penalties are illustrative proxies—no proprietary Google financial or operational data is used.
              </li>
              <li>
                <strong className="text-[#202124]">Zero-backend portability:</strong> All solvers run
                deterministically client-side in TypeScript with CSV export for stakeholder handoff.
              </li>
            </ul>
          </div>
        </section>
      </div>
    </div>
  );
};
