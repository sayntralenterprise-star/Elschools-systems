import type { ReactNode } from "react";
import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  Clock,
  Info,
  RefreshCw,
  Sparkles,
} from "lucide-react";

export type KpiStatus = "on_track" | "caution" | "alert" | "neutral";

interface DashboardTopBarProps {
  title?: string;
  badge: ReactNode;
  tagline: string;
  periodLabel: string;
  lastUpdated: Date;
  onRefresh: () => void;
  refreshing?: boolean;
  sampleMode?: boolean;
  onToggleSample?: () => void;
  filters?: ReactNode;
}

export function DashboardTopBar({
  title,
  badge,
  tagline,
  periodLabel,
  lastUpdated,
  onRefresh,
  refreshing = false,
  sampleMode = false,
  onToggleSample,
  filters,
}: DashboardTopBarProps) {
  const timeText = lastUpdated.toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit",
  });

  return (
    <div className="bg-white rounded-xl border border-slate-200/90 shadow-[0_1px_2px_rgba(15,23,42,0.04)] px-4 sm:px-5 py-4 flex flex-wrap items-center justify-between gap-4 min-w-0">
      <div className="space-y-1.5 min-w-0">
        {title && (
          <h1 className="text-xl font-semibold tracking-tight text-slate-900">
            {title}
          </h1>
        )}
        <div className="flex flex-wrap items-center gap-2.5 sm:gap-3">
          {badge}
          <span className="text-xs font-medium text-slate-600">{tagline}</span>
          <span className="text-xs text-slate-500 border-l border-slate-200 pl-3">
            {periodLabel}
          </span>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2 sm:gap-2.5 w-full xl:w-auto min-w-0">
        {filters}
        {onToggleSample && (
          <button
            type="button"
            onClick={onToggleSample}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-semibold transition-colors ${
              sampleMode
                ? "bg-[#EE7733]/10 text-[#EE7733] border-[#EE7733]/35 hover:bg-[#EE7733]/15"
                : "bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100"
            }`}
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>
              {sampleMode
                ? "Sample Preview Active · Back to Live Data"
                : "Preview Sample Data"}
            </span>
          </button>
        )}
        <span
          className="inline-flex items-center gap-1 text-xs text-slate-500 pl-1 tabular-nums"
          title={`Last refreshed at ${timeText}`}
        >
          <Clock className="w-3.5 h-3.5 text-slate-400" />
          <span>Updated {timeText}</span>
        </span>
        <button
          type="button"
          onClick={onRefresh}
          disabled={refreshing}
          aria-label="Refresh dashboard data"
          className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 text-xs font-medium text-slate-700 disabled:opacity-50"
        >
          <RefreshCw
            className={`w-3.5 h-3.5 text-slate-500 ${
              refreshing ? "animate-spin" : ""
            }`}
          />
          <span>Refresh</span>
        </button>
      </div>
    </div>
  );
}

interface KpiCardProps {
  label: string;
  value: string | number;
  comparison: string;
  status: KpiStatus;
  statusLabel: string;
  icon: ReactNode;
  featured?: boolean;
  progressPct?: number;
  targetPct?: number;
  onClick?: () => void;
}

function statusMeta(status: KpiStatus): {
  pillClass: string;
  barHex: string;
  icon: ReactNode;
} {
  switch (status) {
    case "on_track":
      return {
        pillClass:
          "bg-[#009988]/10 text-[#009988] border-[#009988]/25",
        barHex: "#009988",
        icon: <CheckCircle2 className="w-3.5 h-3.5 text-[#009988] shrink-0" />,
      };
    case "caution":
      return {
        pillClass:
          "bg-[#EE7733]/10 text-[#EE7733] border-[#EE7733]/30",
        barHex: "#EE7733",
        icon: <AlertTriangle className="w-3.5 h-3.5 text-[#EE7733] shrink-0" />,
      };
    case "alert":
      return {
        pillClass:
          "bg-[#CC3311]/10 text-[#CC3311] border-[#CC3311]/30",
        barHex: "#CC3311",
        icon: <AlertCircle className="w-3.5 h-3.5 text-[#CC3311] shrink-0" />,
      };
    default:
      return {
        pillClass: "bg-slate-100 text-slate-600 border-slate-200",
        barHex: "#64748B",
        icon: <Info className="w-3.5 h-3.5 text-slate-500 shrink-0" />,
      };
  }
}

export function KpiCard({
  label,
  value,
  comparison,
  status,
  statusLabel,
  icon,
  featured = false,
  progressPct,
  targetPct,
  onClick,
}: KpiCardProps) {
  const badge = statusMeta(status);
  const clampedProgress =
    typeof progressPct === "number"
      ? Math.max(0, Math.min(100, Math.round(progressPct)))
      : null;
  const clampedTarget =
    typeof targetPct === "number"
      ? Math.max(0, Math.min(100, Math.round(targetPct)))
      : null;

  const content = (
    <div className="space-y-3 text-left min-w-0">
      <div className="flex items-center justify-between gap-2">
        <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
          {label}
        </span>
        <span className={featured ? "text-[#0077BB]" : "text-slate-400"}>
          {icon}
        </span>
      </div>

      <div className="flex items-baseline justify-between gap-2 flex-wrap">
        <span className="text-2xl xl:text-3xl font-bold tracking-tight text-slate-900 tabular-nums break-words">
          {value}
        </span>
        <span
          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full border text-xs font-semibold ${badge.pillClass}`}
        >
          {badge.icon}
          <span>{statusLabel}</span>
        </span>
      </div>

      {clampedProgress !== null && (
        <div className="space-y-1">
          <div className="relative h-1.5 w-full rounded-full bg-slate-100 overflow-visible">
            <div
              className="h-full rounded-full transition-all duration-300"
              style={{
                width: `${clampedProgress}%`,
                backgroundColor: featured && status === "on_track" ? "#0077BB" : badge.barHex,
              }}
            />
            {clampedTarget !== null && (
              <span
                title={`Target benchmark: ${clampedTarget}%`}
                className="absolute -top-0.5 -bottom-0.5 w-0.5 bg-slate-700"
                style={{ left: `${clampedTarget}%` }}
              />
            )}
          </div>
        </div>
      )}

      <p className="text-xs text-slate-500 leading-relaxed">{comparison}</p>
    </div>
  );

  const baseClass = `bg-white rounded-xl border border-slate-200/90 shadow-[0_1px_2px_rgba(15,23,42,0.04)] p-5 transition-all ${
    featured ? "border-t-2 border-t-[#0077BB]" : ""
  }`;

  if (onClick) {
    return (
      <button
        type="button"
        onClick={onClick}
        className={`w-full ${baseClass} hover:border-slate-300 hover:shadow-sm cursor-pointer`}
      >
        {content}
      </button>
    );
  }

  return <div className={baseClass}>{content}</div>;
}

interface ChartCardProps {
  insightTitle: string;
  metricUnit: string;
  action?: ReactNode;
  sourceLabel?: string;
  children: ReactNode;
}

export function ChartCard({
  insightTitle,
  metricUnit,
  action,
  sourceLabel = "Source: Local SQLite database",
  children,
}: ChartCardProps) {
  return (
    <div className="bg-white rounded-xl border border-slate-200/90 shadow-[0_1px_2px_rgba(15,23,42,0.04)] p-4 sm:p-5 flex flex-col justify-between gap-4 min-w-0">
      <div className="space-y-4 min-w-0">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="space-y-0.5">
            <h3 className="text-base font-semibold tracking-tight text-slate-900">
              {insightTitle}
            </h3>
            <p className="text-xs text-slate-500">{metricUnit}</p>
          </div>
          {action}
        </div>

        <div>{children}</div>
      </div>

      <div className="pt-2.5 border-t border-slate-100 flex items-center justify-between text-xs text-slate-400">
        <span>{sourceLabel}</span>
        <span>Offline-verified</span>
      </div>
    </div>
  );
}
