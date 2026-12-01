import React from 'react';
import { ArrowLeft, ArrowRight, BookOpen, CheckCircle2, MessageSquareQuote } from 'lucide-react';
import type { WorkspaceTab } from './ExecutiveSummaryView';

interface DemoGuideViewProps {
  latestDate: string;
  latestIncidentDate: string;
  onNavigateTab: (tab: WorkspaceTab) => void;
  onExitGuide: () => void;
}

interface DemoStepBlock {
  tab: WorkspaceTab;
  stepNum: string;
  title: string;
  duration: string;
  accentHex: string;
  textHex: string;
  steps: string[];
  talkTrack: string;
  businessValue: string;
}

const DEMO_STEPS: DemoStepBlock[] = [
  {
    tab: 'readme',
    stepNum: '01',
    title: 'Executive Summary (Set the Context)',
    duration: '1 min',
    accentHex: '#4285F4',
    textHex: '#1A73E8',
    steps: [
      'Start on Executive Summary so the stakeholder sees a clean overview instead of a wall of numbers.',
      'Highlight the 4 Google products (Workspace, Cloud, Ads, Play & Pixel), 4 contact channels (Phone, Live Chat, Email, In-App), and note that all data is synthetic and runs live in the browser.',
      'Click "Open Scenario Simulator" to begin the live demo.',
    ],
    talkTrack:
      '"I built SupportOps Decision Lab as a quick staffing simulator inspired by how teams like gUP connect demand forecasts to global vendor staffing. It covers four Google products and four contact channels, and every tile or chart has a hover tooltip so any leader can read it at a glance."',
    businessValue:
      'Shows executive polish right away: you frame business value and clear model boundaries before showing formulas.',
  },
  {
    tab: 'simulator',
    stepNum: '02',
    title: 'Scenario Simulator (Product, Channel & Shock Testing)',
    duration: '2 min',
    accentHex: '#4285F4',
    textHex: '#1A73E8',
    steps: [
      'Show the Product & Channel Mix bars right below the KPI strip. Click "Google Cloud" and "Phone" vs. "Live Chat" to show how 2.2x chat concurrency reduces staffing needs.',
      'Click the "Launch shock" preset (+30% volume, +12% handle time). Watch Service Level drop into the red zone.',
      'Hover over a KPI tile and over an overloaded interval on the chart to demonstrate the translucent plain-English tooltips without hiding the curves underneath.',
      'Toggle "Forecast" vs. "Actuals" or click "Jump to incident day" to show backtesting on historical incident data.',
    ],
    talkTrack:
      '"When a product launch spikes volume 30% and handle time rises 12%, leaders want to know where we break and what it costs to fix. You can slice by Google Cloud or Play & Pixel, switch between Phone and Live Chat to see concurrency in action, and hover any window to see exact staffing gaps."',
    businessValue:
      'Turns abstract forecast shifts into clear 30-minute headcount actions and dollar estimates during live stakeholder reviews.',
  },
  {
    tab: 'geomix',
    stepNum: '03',
    title: 'Vendor Geo-Mix (4-Hub Staffing Split)',
    duration: '2 min',
    accentHex: '#34A853',
    textHex: '#137333',
    steps: [
      'Start on "Balanced Mix" across Austin, Dublin, Manila, and Hyderabad. Hover the 4-color bar and cost-per-contact bars to show live tooltips.',
      'Click "Find Lowest Cost Split" to watch the solver pick the cheapest mix that still respects every site contract band.',
      'Slide "Vendor new-hire AHT slowdown" up to +20% to show how slower handle times eat into lower offshore hourly rates.',
      'Push one site below its contract minimum to trigger the red Contract Alert banner.',
    ],
    talkTrack:
      '"Lower hourly vendor rates never tell the full story because new-hire slowdown and higher shrinkage can wipe out wage savings. This view solves all four global hubs together against SLA goals and vendor volume bands to find the lowest true cost per contact."',
    businessValue:
      'Directly addresses multi-region vendor management across US, Ireland, and APAC partners while protecting contract compliance.',
  },
  {
    tab: 'outage',
    stepNum: '04',
    title: 'Outage Recovery (Real Backlog Spillover)',
    duration: '2 min',
    accentHex: '#EA4335',
    textHex: '#C5221F',
    steps: [
      'Start on "No-Action 2h Outage" (10:00-12:00). Hover the top chart to show the red backlog wave stretching hours past 12:00.',
      'Look at the second chart: compare the dashed blue Standard Erlang C line (which jumps back right at 12:00) against the solid red Real Backlog SL line.',
      'Click "Fast OT + Status Banner" (+5 overtime agents with 30 min delay + 25% status banner deflection) and watch the green recovery marker snap hours earlier.',
      'Slide "Time to get OT agents online" from 30 min to 90 min to show why fast mobilization beats late overtime.',
    ],
    talkTrack:
      '"Standard Erlang C resets the queue every 30 minutes, which hides post-outage hangover. Here we carry unanswered contacts forward with customer abandonment so leaders see the exact recovery time, then test whether faster overtime or a status banner clears the queue sooner."',
    businessValue:
      'Shows deep WFM judgment: you know where textbook formulas fail during outages and how to model real incident recovery.',
  },
  {
    tab: 'frontier',
    stepNum: '05',
    title: 'Cost-SLA Frontier (Finance vs. Ops Sweet Spot)',
    duration: '2 min',
    accentHex: '#F9AB00',
    textHex: '#B06000',
    steps: [
      'Start on the default Finance Cut (-9%). Hover across the red U-shaped Total Cost curve to show how cutting too far left makes total cost jump back up.',
      'Hover the "Cost breakdown" stacked bars to compare Regular Pay, Overtime, SLA Penalties, and Callback Friction.',
      'Click "Jump to Sweet Spot" to snap to the exact staffing level that minimizes total daily cost.',
      'Highlight "Cost for +1 pp More SL" to show when buying extra speed stops paying off.',
    ],
    talkTrack:
      '"When Finance asks to trim vendor spend by 9%, this curve gives both teams one objective answer. It adds regular pay, overtime, SLA penalties, and repeat-contact friction across 21 staffing options to pinpoint the exact sweet spot where cutting wages stops saving money."',
    businessValue:
      'Aligns Finance and Operations around total economic cost rather than competing over wages vs. SLA targets.',
  },
  {
    tab: 'audit',
    stepNum: '06',
    title: 'Model Audit (Transparent Governance)',
    duration: '1 min',
    accentHex: '#5F6368',
    textHex: '#3C4043',
    steps: [
      'Open Model Audit briefly to show the Forecast vs. Actual accuracy table (WAPE and Bias %) for the selected Product, Channel, Region, and Queue.',
      'Point out the concurrency-adjusted Erlang C equation and the recursive Erlang B step that prevents math overflow at high volume.',
      'Pause and invite questions from the stakeholder.',
    ],
    talkTrack:
      '"Finally, this audit tab tracks forecast WAPE and bias alongside every equation, including channel concurrency and why we use recursive Erlang B for numerical stability, so data scientists and ops leads can inspect every number."',
    businessValue:
      'Builds trust with technical and operations leaders through clear math, auditability, and honest assumptions.',
  },
];

const TOUGH_QA = [
  {
    q: 'Why Erlang C instead of Erlang A or full discrete-event simulation?',
    a: 'Erlang C is instant, deterministic, and great for live sensitivity testing in the browser. Because it ignores abandonment and spillover, I documented that boundary and built the Outage Recovery tab to model abandonment and backlog carryover directly.',
  },
  {
    q: 'How does the app model Chat, Email, and In-App alongside Phone?',
    a: 'Each contact channel carries a realistic concurrency factor (Phone 1.0x, Email 1.35x, In-App 1.8x, Live Chat 2.2x) that divides effective handle time per agent across all four simulation engines, plus product-specific channel mixes across Workspace, Cloud, Ads, and Play & Pixel.',
  },
  {
    q: 'How would this scale to 150+ forecasting models across Google products?',
    a: 'In production, an upstream pipeline (BigQuery / Python) computes forecasts, WAPE drift, and vendor rosters, and a portfolio triage view ranks the top queues by SLA Risk x Cost Exposure so leads drill into this simulator only where action is needed.',
  },
  {
    q: 'Why separate Service Level breaches from the 85% occupancy cap?',
    a: 'Large queues can hit 80% SL while running agents at 93%+ occupancy, which causes burnout and vendor attrition within weeks. Tracking both limits protects both customer wait times and team sustainability.',
  },
];

export const DemoGuideView: React.FC<DemoGuideViewProps> = ({
  latestDate,
  latestIncidentDate,
  onNavigateTab,
  onExitGuide,
}) => {
  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <section className="bg-white border border-[#DADCE0] rounded-xl overflow-hidden">
        <div className="grid grid-cols-4 h-[3px]" aria-hidden="true">
          <div className="bg-[#4285F4]" />
          <div className="bg-[#EA4335]" />
          <div className="bg-[#FBBC05]" />
          <div className="bg-[#34A853]" />
        </div>

        <div className="p-6 flex flex-wrap items-start justify-between gap-4">
          <div className="max-w-3xl">
            <div className="flex items-center gap-2 text-xs text-[#5F6368] mb-2">
              <BookOpen className="w-3.5 h-3.5 text-[#1A73E8]" aria-hidden="true" />
              <span className="font-semibold text-[#202124]">Private Presenter &amp; Demo Guide</span>
              <span aria-hidden="true">|</span>
              <span>~10-minute stakeholder walkthrough</span>
              <span aria-hidden="true">|</span>
              <span className="font-mono">Shortcut: Shift + G</span>
            </div>
            <h1 className="text-xl lg:text-2xl font-bold text-[#202124] tracking-tight">
              Step-by-Step Guide: How to Demo SupportOps Decision Lab
            </h1>
            <p className="text-sm text-[#5F6368] mt-2 leading-relaxed">
              Use this discreet cheat sheet to walk a hiring manager or business stakeholder through
              every tab clearly. Data runs through{' '}
              <span className="font-mono font-semibold text-[#202124]">{latestDate}</span> (with recent
              incident data on <span className="font-mono font-semibold text-[#202124]">{latestIncidentDate}</span>).
            </p>
          </div>

          <button
            type="button"
            onClick={onExitGuide}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#1A73E8] hover:bg-[#1557B0] rounded-lg transition-colors whitespace-nowrap shrink-0"
          >
            <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
            Return to Dashboard
          </button>
        </div>
      </section>

      {/* Step-by-Step Tab Walkthrough */}
      <div className="space-y-4">
        {DEMO_STEPS.map((block) => (
          <section
            key={block.tab}
            className="bg-white border border-[#DADCE0] rounded-xl overflow-hidden"
          >
            <div className="px-6 py-4 border-b border-[#E8EAED] flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <span
                  className="w-2.5 h-2.5 rounded-full shrink-0"
                  style={{ backgroundColor: block.accentHex }}
                  aria-hidden="true"
                />
                <span className="font-mono text-xs text-[#5F6368] tabular-nums">{block.stepNum}</span>
                <h2 className="text-[15px] font-semibold text-[#202124]">{block.title}</h2>
                <span className="text-xs text-[#5F6368] font-mono">({block.duration})</span>
              </div>

              <button
                type="button"
                onClick={() => onNavigateTab(block.tab)}
                className="inline-flex items-center gap-1.5 text-xs font-semibold hover:underline whitespace-nowrap"
                style={{ color: block.textHex }}
              >
                Jump to tab
                <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            </div>

            <div className="p-6 grid grid-cols-1 lg:grid-cols-[1.15fr_1fr] gap-6">
              <div>
                <div className="text-xs font-semibold text-[#202124] mb-2.5">
                  Click-by-click demo steps
                </div>
                <ol className="space-y-2 text-xs text-[#3C4043] leading-relaxed list-decimal pl-4">
                  {block.steps.map((s) => (
                    <li key={s}>{s}</li>
                  ))}
                </ol>
              </div>

              <div className="space-y-4">
                <div className="bg-[#F8F9FA] border border-[#E8EAED] rounded-lg p-4">
                  <div className="flex items-center gap-1.5 text-xs font-semibold text-[#202124] mb-1.5">
                    <MessageSquareQuote className="w-3.5 h-3.5 text-[#1A73E8]" aria-hidden="true" />
                    What to say out loud
                  </div>
                  <p className="text-xs text-[#3C4043] leading-relaxed italic">{block.talkTrack}</p>
                </div>

                <div className="flex items-start gap-2 text-xs leading-relaxed">
                  <CheckCircle2
                    className="w-4 h-4 text-[#137333] shrink-0 mt-0.5"
                    aria-hidden="true"
                  />
                  <div>
                    <span className="font-semibold text-[#202124]">Stakeholder value: </span>
                    <span className="text-[#5F6368]">{block.businessValue}</span>
                  </div>
                </div>
              </div>
            </div>
          </section>
        ))}
      </div>

      {/* Tough Stakeholder / Hiring Manager Q&A Prep */}
      <section className="bg-white border border-[#DADCE0] rounded-xl p-6">
        <h2 className="text-base font-semibold text-[#202124] mb-1">
          Common Follow-Up Questions &amp; Clear Answers
        </h2>
        <p className="text-xs text-[#5F6368] mb-4">
          Short, direct responses for technical and leadership questions.
        </p>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {TOUGH_QA.map((item) => (
            <div
              key={item.q}
              className="border border-[#E8EAED] bg-[#F8F9FA]/60 rounded-lg p-4 space-y-1.5"
            >
              <div className="text-xs font-semibold text-[#202124]">{item.q}</div>
              <p className="text-xs text-[#5F6368] leading-relaxed">{item.a}</p>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
};
