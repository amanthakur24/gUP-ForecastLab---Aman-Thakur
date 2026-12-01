import React, { useState } from 'react';

interface InfoTooltipProps {
  title: string;
  body: string;
  accentColor?: string;
  className?: string;
  style?: React.CSSProperties;
  children: React.ReactNode;
}

/**
 * Semi-transparent floating hover tooltip for KPI tiles, chart segments, and cards.
 * Uses fixed cursor-anchored placement so it never clips inside overflow-hidden containers
 * while keeping underlying data legible through its translucent white frosted surface.
 */
export const InfoTooltip: React.FC<InfoTooltipProps> = ({
  title,
  body,
  accentColor = '#4285F4',
  className = '',
  style,
  children,
}) => {
  const [pos, setPos] = useState<{ x: number; y: number } | null>(null);

  const handleEnter = (e: React.MouseEvent<HTMLDivElement>) => {
    setPos({ x: e.clientX, y: e.clientY });
  };

  const handleMove = (e: React.MouseEvent<HTMLDivElement>) => {
    setPos({ x: e.clientX, y: e.clientY });
  };

  const handleLeave = () => {
    setPos(null);
  };

  // Clamp tooltip inside viewport bounds safely
  const computeStyle = (): React.CSSProperties => {
    if (!pos) return { display: 'none' };
    const tooltipWidth = 270;
    const offset = 14;
    const vw = typeof window !== 'undefined' ? window.innerWidth : 1440;
    const vh = typeof window !== 'undefined' ? window.innerHeight : 900;

    let left = pos.x + offset;
    if (left + tooltipWidth + 16 > vw) {
      left = Math.max(12, pos.x - tooltipWidth - offset);
    }

    let top = pos.y + offset;
    if (top + 110 > vh) {
      top = Math.max(12, pos.y - 108);
    }

    return { left, top, width: tooltipWidth };
  };

  return (
    <div
      className={className}
      style={style}
      onMouseEnter={handleEnter}
      onMouseMove={handleMove}
      onMouseLeave={handleLeave}
    >
      {children}
      {pos && (
        <div
          role="tooltip"
          style={{
            ...computeStyle(),
            borderTopColor: accentColor,
          }}
          className="fixed z-50 pointer-events-none rounded-lg border border-[#DADCE0] border-t-2 bg-white/84 backdrop-blur-[3px] px-3.5 py-2.5 shadow-[0_6px_20px_rgba(32,33,36,0.12)] transition-opacity duration-100"
        >
          <div className="text-[11px] font-semibold text-[#202124] leading-snug">{title}</div>
          <p className="text-[11px] text-[#3C4043] leading-relaxed mt-1">{body}</p>
        </div>
      )}
    </div>
  );
};

interface FloatingChartTipProps {
  pos: { x: number; y: number } | null;
  title: string;
  lines: { label: string; value: string; colorClass?: string }[];
  interpretation: string;
  accentColor?: string;
}

/**
 * Semi-transparent cursor-following popup specifically for SVG charts and graphs.
 */
export const FloatingChartTip: React.FC<FloatingChartTipProps> = ({
  pos,
  title,
  lines,
  interpretation,
  accentColor = '#4285F4',
}) => {
  if (!pos) return null;
  const tooltipWidth = 260;
  const offset = 16;
  const vw = typeof window !== 'undefined' ? window.innerWidth : 1440;
  const vh = typeof window !== 'undefined' ? window.innerHeight : 900;

  let left = pos.x + offset;
  if (left + tooltipWidth + 16 > vw) {
    left = Math.max(12, pos.x - tooltipWidth - offset);
  }
  let top = pos.y + offset;
  if (top + 165 > vh) {
    top = Math.max(12, pos.y - 160);
  }

  return (
    <div
      role="tooltip"
      style={{ left, top, width: tooltipWidth, borderTopColor: accentColor }}
      className="fixed z-50 pointer-events-none rounded-lg border border-[#DADCE0] border-t-2 bg-white/84 backdrop-blur-[3px] px-3.5 py-2.5 shadow-[0_8px_24px_rgba(32,33,36,0.14)]"
    >
      <div className="text-[11px] font-semibold text-[#202124] font-mono tabular-nums pb-1.5 border-b border-[#E8EAED]">
        {title}
      </div>
      <div className="space-y-1 py-1.5 font-mono tabular-nums text-[11px]">
        {lines.map((l) => (
          <div key={l.label} className="flex items-center justify-between gap-2">
            <span className="font-sans text-[#5F6368]">{l.label}</span>
            <span className={`font-semibold ${l.colorClass ?? 'text-[#202124]'}`}>{l.value}</span>
          </div>
        ))}
      </div>
      <p className="text-[10.5px] text-[#3C4043] leading-relaxed pt-1.5 border-t border-[#E8EAED]">
        {interpretation}
      </p>
    </div>
  );
};
