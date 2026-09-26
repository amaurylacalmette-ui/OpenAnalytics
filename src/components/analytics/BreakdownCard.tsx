"use client";

import { formatNumber } from "./types";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

export interface PanelTab {
  key: string;
  label: string;
}

export interface PanelRow {
  name: string;
  display: string;
  count: number;
  flag?: string;
  right?: ReactNode;
  selectable?: boolean;
}

interface Props {
  title: string;
  icon?: React.ElementType;
  tabs?: PanelTab[];
  activeTab?: string;
  onTabChange?: (key: string) => void;
  rows: PanelRow[];
  metricLabel?: string;
  onSelect?: (name: string) => void;
  loading?: boolean;
  className?: string;
}

export default function BreakdownCard({
  title, icon: Icon, tabs, activeTab, onTabChange, rows, metricLabel = "visitors", onSelect, loading, className,
}: Props) {
  const max = rows.reduce((m, r) => Math.max(m, r.count), 0) || 1;

  return (
    <div className={cn("rounded-xl border bg-card", className)}>
      <div className="flex items-center justify-between gap-2 border-b px-4 py-3">
        <h3 className="flex items-center gap-1.5 text-sm font-semibold">
          {Icon && <Icon className="h-4 w-4 text-muted-foreground" />}
          {title}
        </h3>
        {tabs && tabs.length > 0 ? (
          <div className="flex -space-x-px overflow-hidden rounded-lg border">
            {tabs.map((t) => (
              <button
                key={t.key}
                onClick={() => onTabChange?.(t.key)}
                className={cn(
                  "px-2.5 py-1 text-[11px] font-medium transition-colors",
                  activeTab === t.key
                    ? "bg-emerald-600 text-white"
                    : "text-muted-foreground hover:bg-muted hover:text-foreground"
                )}
              >
                {t.label}
              </button>
            ))}
          </div>
        ) : (
          <span className="text-[11px] text-muted-foreground">{metricLabel}</span>
        )}
      </div>

      <div className="p-1.5">
        {loading ? (
          <div className="space-y-2 p-2">
            {Array.from({ length: 5 }).map((_, i) => (
              <div key={i} className="h-6 w-full animate-pulse rounded bg-muted" />
            ))}
          </div>
        ) : rows.length === 0 ? (
          <p className="px-3 py-8 text-center text-xs text-muted-foreground">No data in this period</p>
        ) : (
          <ul className="max-h-[19rem] space-y-px overflow-y-auto">
            {rows.map((r) => {
              const clickable = Boolean(onSelect && r.selectable !== false);
              const width = Math.max(2, Math.round((r.count / max) * 100));
              return (
                <li key={r.name}>
                  <button
                    disabled={!clickable}
                    onClick={() => clickable && onSelect?.(r.name)}
                    className={cn(
                      "group relative flex w-full items-center justify-between gap-3 rounded-md px-3 py-1.5 text-left text-sm transition-colors",
                      clickable && "hover:bg-emerald-50 dark:hover:bg-emerald-950/40"
                    )}
                    title={clickable ? `Filter by ${r.display}` : r.display}
                  >
                    <span
                      aria-hidden
                      className="absolute inset-y-0.5 left-0 rounded-md bg-emerald-100/70 dark:bg-emerald-900/40"
                      style={{ width: `${width}%` }}
                    />
                    <span className="relative z-10 flex min-w-0 items-center gap-1.5">
                      {r.flag && <span className="text-sm leading-none">{r.flag}</span>}
                      <span className="truncate text-[13px]">{r.display}</span>
                    </span>
                    <span className="relative z-10 shrink-0 text-[13px] tabular-nums text-foreground/90">
                      {r.right ?? formatNumber(r.count)}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </div>
  );
}
