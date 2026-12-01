import type { ReactNode } from "react";
import { DASHBOARD_PALETTE } from "./editionMeta";

interface DomainProgressBarProps {
  icon: ReactNode;
  iconBgClass: string;
  barColorClass?: string;
  label: string;
  percent: number;
  targetPercent?: number;
}

export function DomainProgressBar({
  icon,
  iconBgClass,
  label,
  percent,
  targetPercent = 80,
}: DomainProgressBarProps) {
  const clamped = Math.max(0, Math.min(100, Math.round(percent)));
  const clampedTarget = Math.max(0, Math.min(100, Math.round(targetPercent)));
  const statusHex =
    clamped >= clampedTarget
      ? DASHBOARD_PALETTE.positive
      : clamped >= 50
        ? DASHBOARD_PALETTE.primary
        : DASHBOARD_PALETTE.caution;
  const statusTag =
    clamped >= clampedTarget
      ? "On Track"
      : clamped >= 50
        ? "Progressing"
        : clamped > 0
          ? "Support"
          : "Pending";

  return (
    <div className="flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-3">
      <div className="flex items-center gap-2.5 sm:w-40 shrink-0 min-w-0">
        <div
          className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 ${iconBgClass}`}
        >
          {icon}
        </div>
        <div className="text-xs font-medium text-slate-800 truncate">
          {label}
        </div>
      </div>
      <div className="relative w-full sm:flex-1 h-3 rounded-full bg-slate-100 overflow-visible">
        <div
          className="absolute inset-y-0 left-0 rounded-l-full bg-slate-200/70 pointer-events-none"
          style={{ width: `${clampedTarget}%` }}
        />
        <div
          className="relative h-full rounded-full transition-all duration-300"
          style={{ width: `${clamped}%`, backgroundColor: statusHex }}
        />
        <span
          title={`Target benchmark: ${clampedTarget}%`}
          className="absolute -top-1 -bottom-1 w-0.5 bg-slate-800"
          style={{ left: `${clampedTarget}%` }}
        >
          <span className="sr-only">Target {clampedTarget}%</span>
        </span>
      </div>
      <div className="sm:w-28 sm:text-right text-xs font-bold text-slate-900 tabular-nums shrink-0">
        {clamped}%{" "}
        <span className="font-medium text-slate-500">· {statusTag}</span>
      </div>
    </div>
  );
}

export interface HorizontalRankedItem {
  label: string;
  value: number;
  displayValue?: string;
  highlight?: boolean;
}

interface HorizontalRankedBarChartProps {
  items: HorizontalRankedItem[];
  maxValue?: number;
  unitLabel?: string;
  emptyText?: string;
}

export function HorizontalRankedBarChart({
  items,
  maxValue,
  unitLabel = "Value",
  emptyText = "No records available yet.",
}: HorizontalRankedBarChartProps) {
  if (items.length === 0) {
    return (
      <div className="h-44 flex items-center justify-center rounded-lg border border-dashed border-slate-200 text-xs text-slate-500">
        {emptyText}
      </div>
    );
  }

  const sorted = [...items].sort((a, b) => b.value - a.value);
  const effectiveMax = Math.max(
    1,
    maxValue ?? Math.max(...sorted.map((i) => i.value)),
  );
  const topValue = sorted[0]?.value ?? 0;

  return (
    <div className="space-y-3">
      <div className="space-y-2.5">
        {sorted.map((item, idx) => {
          const pct = Math.max(
            0,
            Math.min(100, (item.value / effectiveMax) * 100),
          );
          const isLead =
            item.highlight ?? (idx === 0 && item.value > 0 && item.value === topValue);
          return (
            <div key={`${item.label}-${idx}`} className="space-y-1">
              <div className="flex items-center justify-between text-xs">
                <span className="font-medium text-slate-800 truncate pr-3">
                  {item.label}
                </span>
                <span className="font-semibold text-slate-900 tabular-nums shrink-0">
                  {item.displayValue ?? item.value.toLocaleString()}
                </span>
              </div>
              <div className="relative h-2.5 w-full rounded-full bg-slate-100 overflow-hidden">
                <div
                  className="h-full rounded-full transition-all duration-300"
                  style={{
                    width: `${pct}%`,
                    backgroundColor: isLead
                      ? DASHBOARD_PALETTE.primary
                      : DASHBOARD_PALETTE.context,
                  }}
                />
              </div>
            </div>
          );
        })}
      </div>

      <table className="sr-only">
        <thead>
          <tr>
            <th>Category</th>
            <th>{unitLabel}</th>
          </tr>
        </thead>
        <tbody>
          {sorted.map((item, idx) => (
            <tr key={`${item.label}-sr-${idx}`}>
              <td>{item.label}</td>
              <td>{item.displayValue ?? item.value}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export interface GroupedBarItem {
  label: string;
  primaryPct: number;
  secondaryPct: number;
}

interface GroupedBarChartProps {
  data: GroupedBarItem[];
  primaryLabel: string;
  secondaryLabel: string;
  primaryColor?: string;
  secondaryColor?: string;
  height?: number;
}

export function GroupedBarChart({
  data,
  primaryLabel,
  secondaryLabel,
  primaryColor = DASHBOARD_PALETTE.primary,
  secondaryColor = DASHBOARD_PALETTE.context,
  height = 200,
}: GroupedBarChartProps) {
  if (data.length === 0) {
    return (
      <div className="h-44 flex items-center justify-center rounded-lg border border-dashed border-slate-200 text-xs text-slate-500">
        No subject or assessment data recorded yet.
      </div>
    );
  }

  const width = 480;
  const padLeft = 34;
  const padRight = 14;
  const padTop = 20;
  const padBottom = 28;
  const plotW = width - padLeft - padRight;
  const plotH = height - padTop - padBottom;
  const groupW = plotW / data.length;
  const barW = Math.min(20, Math.max(10, groupW * 0.28));

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-end gap-5 text-xs text-slate-600">
        <span className="inline-flex items-center gap-1.5">
          <span
            className="w-3 h-3 rounded-sm inline-block"
            style={{ backgroundColor: primaryColor }}
          />
          {primaryLabel}
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span
            className="w-3 h-3 rounded-sm inline-block"
            style={{ backgroundColor: secondaryColor }}
          />
          {secondaryLabel}
        </span>
      </div>

      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="w-full h-auto overflow-visible"
        role="img"
        aria-label={`${primaryLabel} and ${secondaryLabel} chart`}
      >
        {[0, 50, 100].map((tick) => {
          const y = padTop + plotH - (tick / 100) * plotH;
          return (
            <g key={tick}>
              <line
                x1={padLeft}
                y1={y}
                x2={width - padRight}
                y2={y}
                stroke="#e2e8f0"
                strokeDasharray={tick === 0 ? undefined : "3 3"}
              />
              <text
                x={padLeft - 6}
                y={y + 4}
                textAnchor="end"
                className="fill-slate-500 text-xs"
              >
                {tick}
              </text>
            </g>
          );
        })}

        {data.map((d, idx) => {
          const centerX = padLeft + groupW * idx + groupW / 2;
          const p1 = Math.max(0, Math.min(100, Math.round(d.primaryPct)));
          const p2 = Math.max(0, Math.min(100, Math.round(d.secondaryPct)));
          const h1 = (p1 / 100) * plotH;
          const h2 = (p2 / 100) * plotH;
          const y1 = padTop + plotH - h1;
          const y2 = padTop + plotH - h2;
          return (
            <g key={`${d.label}-${idx}`}>
              <rect
                x={centerX - barW - 2}
                y={y1}
                width={barW}
                height={Math.max(2, h1)}
                rx={3}
                fill={primaryColor}
              />
              {p1 > 0 && (
                <text
                  x={centerX - barW / 2 - 2}
                  y={y1 - 4}
                  textAnchor="middle"
                  className="fill-slate-700 text-[11px] font-semibold"
                >
                  {p1}%
                </text>
              )}
              <rect
                x={centerX + 2}
                y={y2}
                width={barW}
                height={Math.max(2, h2)}
                rx={3}
                fill={secondaryColor}
              />
              {p2 > 0 && (
                <text
                  x={centerX + barW / 2 + 2}
                  y={y2 - 4}
                  textAnchor="middle"
                  className="fill-slate-500 text-[11px] font-medium"
                >
                  {p2}%
                </text>
              )}
              <text
                x={centerX}
                y={height - 6}
                textAnchor="middle"
                className="fill-slate-700 text-xs font-medium"
              >
                {d.label}
              </text>
            </g>
          );
        })}
      </svg>

      <table className="sr-only">
        <thead>
          <tr>
            <th>Category</th>
            <th>{primaryLabel}</th>
            <th>{secondaryLabel}</th>
          </tr>
        </thead>
        <tbody>
          {data.map((d) => (
            <tr key={d.label}>
              <td>{d.label}</td>
              <td>{d.primaryPct}%</td>
              <td>{d.secondaryPct}%</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export interface DonutSlice {
  label: string;
  count: number;
  percent: number;
  color: string;
}

interface DonutChartProps {
  slices: DonutSlice[];
  centerValue: string;
  centerLabel: string;
}

export function DonutChart({
  slices,
  centerValue,
  centerLabel,
}: DonutChartProps) {
  const total = slices.reduce((sum, s) => sum + s.count, 0);
  const radius = 44;
  const circumference = 2 * Math.PI * radius;
  let cumulative = 0;

  return (
    <div className="flex flex-wrap items-center justify-center sm:justify-start gap-5 sm:gap-6">
      <div className="relative w-32 h-32 shrink-0 flex items-center justify-center">
        <svg
          viewBox="0 0 120 120"
          className="w-full h-full -rotate-90"
          role="img"
          aria-label={`${centerLabel}: ${centerValue}`}
        >
          <circle
            cx="60"
            cy="60"
            r={radius}
            fill="none"
            stroke="#e2e8f0"
            strokeWidth="16"
          />
          {total > 0 &&
            slices.map((s) => {
              const frac = s.count / total;
              const dash = frac * circumference;
              const offset = -cumulative * circumference;
              cumulative += frac;
              if (s.count === 0) return null;
              return (
                <circle
                  key={s.label}
                  cx="60"
                  cy="60"
                  r={radius}
                  fill="none"
                  stroke={s.color}
                  strokeWidth="16"
                  strokeDasharray={`${dash} ${circumference}`}
                  strokeDashoffset={offset}
                />
              );
            })}
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center text-center pointer-events-none">
          <span className="text-lg font-bold text-slate-900 leading-none">
            {centerValue}
          </span>
          <span className="text-xs text-slate-500 mt-0.5">{centerLabel}</span>
        </div>
      </div>

      <div className="flex-1 min-w-0 sm:min-w-[160px] w-full space-y-2">
        {slices.map((s) => (
          <div
            key={s.label}
            className="flex items-center justify-between text-xs"
          >
            <span className="inline-flex items-center gap-2 text-slate-700">
              <span
                className="w-3 h-3 rounded-sm"
                style={{ backgroundColor: s.color }}
              />
              {s.label}
            </span>
            <span className="font-semibold text-slate-900 tabular-nums">
              {s.count} ({s.percent}%)
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}

interface GpaGaugeRingProps {
  gpaText: string;
  maxGpa?: number;
  numericGpa: number;
}

export function GpaGaugeRing({
  gpaText,
  maxGpa = 5,
  numericGpa,
}: GpaGaugeRingProps) {
  const radius = 44;
  const circumference = 2 * Math.PI * radius;
  const frac = Math.max(0, Math.min(1, numericGpa / maxGpa));
  const dash = frac * circumference;
  const strokeColor =
    numericGpa >= 3.5
      ? DASHBOARD_PALETTE.positive
      : numericGpa >= 2.0
        ? DASHBOARD_PALETTE.primary
        : DASHBOARD_PALETTE.caution;

  return (
    <div className="relative w-28 h-28 shrink-0 flex items-center justify-center">
      <svg
        viewBox="0 0 120 120"
        className="w-full h-full -rotate-90"
        role="img"
        aria-label={`Cumulative GPA ${gpaText} out of ${maxGpa.toFixed(1)}`}
      >
        <circle
          cx="60"
          cy="60"
          r={radius}
          fill="none"
          stroke="#e2e8f0"
          strokeWidth="12"
        />
        <circle
          cx="60"
          cy="60"
          r={radius}
          fill="none"
          stroke={strokeColor}
          strokeWidth="12"
          strokeLinecap="round"
          strokeDasharray={`${dash} ${circumference}`}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className="text-xl font-bold text-slate-900 leading-none tabular-nums">
          {gpaText}
        </span>
        <span className="text-xs font-medium text-slate-500 mt-0.5">
          / {maxGpa.toFixed(1)}
        </span>
      </div>
    </div>
  );
}

interface TrendPoint {
  month: string;
  currentYear: number;
  previousYear: number;
}

interface EnrollmentTrendChartProps {
  points: TrendPoint[];
}

export function EnrollmentTrendChart({ points }: EnrollmentTrendChartProps) {
  const width = 480;
  const height = 175;
  const padLeft = 32;
  const padRight = 24;
  const padTop = 18;
  const padBottom = 26;
  const plotW = width - padLeft - padRight;
  const plotH = height - padTop - padBottom;

  const maxVal = Math.max(
    4,
    ...points.map((p) => Math.max(p.currentYear, p.previousYear)),
  );

  const coordPairs = points.map((p, i) => {
    const x =
      padLeft +
      (points.length > 1 ? (i / (points.length - 1)) * plotW : plotW / 2);
    const yc = padTop + plotH - (p.currentYear / maxVal) * plotH;
    const yp = padTop + plotH - (p.previousYear / maxVal) * plotH;
    return { x, yc, yp, p };
  });

  const currentLine = coordPairs
    .map((c) => `${c.x.toFixed(1)},${c.yc.toFixed(1)}`)
    .join(" ");
  const previousLine = coordPairs
    .map((c) => `${c.x.toFixed(1)},${c.yp.toFixed(1)}`)
    .join(" ");
  const areaPoints =
    coordPairs.length > 0
      ? `${currentLine} ${coordPairs[coordPairs.length - 1]!.x.toFixed(1)},${(padTop + plotH).toFixed(1)} ${coordPairs[0]!.x.toFixed(1)},${(padTop + plotH).toFixed(1)}`
      : "";

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-end gap-5 text-xs text-slate-600">
        <span className="inline-flex items-center gap-1.5">
          <span
            className="w-3 h-3 rounded-full inline-block"
            style={{ backgroundColor: DASHBOARD_PALETTE.primary }}
          />
          This Year
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span
            className="w-3 h-0.5 inline-block border-t-2 border-dashed"
            style={{ borderColor: DASHBOARD_PALETTE.context }}
          />
          Last Year (context)
        </span>
      </div>
      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="w-full h-auto overflow-visible"
        role="img"
        aria-label="Enrollment trend chart comparing this year to last year"
      >
        {[0, 0.5, 1].map((frac) => {
          const y = padTop + plotH - frac * plotH;
          return (
            <g key={frac}>
              <line
                x1={padLeft}
                y1={y}
                x2={width - padRight}
                y2={y}
                stroke="#e2e8f0"
                strokeDasharray={frac === 0 ? undefined : "3 3"}
              />
              <text
                x={padLeft - 6}
                y={y + 4}
                textAnchor="end"
                className="fill-slate-500 text-xs"
              >
                {Math.round(frac * maxVal)}
              </text>
            </g>
          );
        })}

        {areaPoints && (
          <polygon
            fill={DASHBOARD_PALETTE.primary}
            fillOpacity="0.08"
            points={areaPoints}
          />
        )}

        <polyline
          fill="none"
          stroke={DASHBOARD_PALETTE.context}
          strokeWidth="2"
          strokeDasharray="4 4"
          points={previousLine}
        />
        <polyline
          fill="none"
          stroke={DASHBOARD_PALETTE.primary}
          strokeWidth="2.5"
          points={currentLine}
        />

        {coordPairs.map(({ x, yc, yp, p }, idx) => (
          <g key={p.month}>
            <circle cx={x} cy={yp} r={3} fill={DASHBOARD_PALETTE.context} />
            <circle cx={x} cy={yc} r={3.5} fill={DASHBOARD_PALETTE.primary} />
            {idx === coordPairs.length - 1 && (
              <text
                x={x + 6}
                y={yc + 4}
                className="fill-slate-900 text-xs font-semibold"
              >
                {p.currentYear}
              </text>
            )}
            <text
              x={x}
              y={height - 5}
              textAnchor="middle"
              className="fill-slate-700 text-xs font-medium"
            >
              {p.month}
            </text>
          </g>
        ))}
      </svg>

      <table className="sr-only">
        <thead>
          <tr>
            <th>Month</th>
            <th>This Year</th>
            <th>Last Year</th>
          </tr>
        </thead>
        <tbody>
          {points.map((p) => (
            <tr key={p.month}>
              <td>{p.month}</td>
              <td>{p.currentYear}</td>
              <td>{p.previousYear}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
