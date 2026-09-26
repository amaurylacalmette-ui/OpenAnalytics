"use client";

import { ArrowDownRight, ArrowUpRight, Eye, Clock, MousePointerClick, Users, Route } from "lucide-react";
import { formatDuration, formatNumber, type Kpi } from "./types";
import { cn } from "@/lib/utils";

interface Props {
  kpis: {
    visitors: Kpi;
    pageviews: Kpi;
    bounceRate: Kpi;
    visitDuration: Kpi;
    sessions: Kpi;
  };
  loading?: boolean;
}

function ChangeBadge({ change, lowerIsBetter }: { change: number; lowerIsBetter?: boolean }) {
  const rounded = Math.round(change * 10) / 10;
  const good = lowerIsBetter ? rounded <= 0 : rounded >= 0;
  const neutral = rounded === 0;
  return (
    <span
      className={cn(
        "inline-flex items-center gap-0.5 rounded-md px-1.5 py-0.5 text-[11px] font-medium tabular-nums",
        neutral
          ? "bg-muted text-muted-foreground"
          : good
            ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-400"
            : "bg-red-50 text-red-700 dark:bg-red-950/60 dark:text-red-400"
      )}
    >
      {neutral ? (
        <span className="h-2 w-2 rounded-full bg-muted-foreground/60" />
      ) : rounded > 0 ? (
        <ArrowUpRight className="h-3 w-3" />
      ) : (
        <ArrowDownRight className="h-3 w-3" />
      )}
      {Math.abs(rounded)}%
    </span>
  );
}

function Card({
  icon: Icon, label, value, change, sub, loading, lowerIsBetter,
}: {
  icon: React.ElementType;
  label: string;
  value: string;
  change: number;
  sub?: string;
  loading?: boolean;
  lowerIsBetter?: boolean;
}) {
  return (
    <div className="rounded-xl border bg-card p-4">
      <div className="flex items-center justify-between">
        <span className="text-xs font-medium text-muted-foreground flex items-center gap-1.5">
          <Icon className="h-3.5 w-3.5" />
          {label}
        </span>
        {!loading && <ChangeBadge change={change} lowerIsBetter={lowerIsBetter} />}
      </div>
      {loading ? (
        <div className="mt-2 h-7 w-20 animate-pulse rounded bg-muted" />
      ) : (
        <div className="mt-1.5 text-2xl font-semibold tabular-nums tracking-tight">{value}</div>
      )}
      {sub && <p className="mt-0.5 text-[11px] text-muted-foreground">{sub}</p>}
    </div>
  );
}

export default function KpiCards({ kpis, loading }: Props) {
  return (
    <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-5">
      <Card
        icon={Users}
        label="Unique visitors"
        value={formatNumber(kpis.visitors.value)}
        change={kpis.visitors.change}
        loading={loading}
      />
      <Card
        icon={Eye}
        label="Pageviews"
        value={formatNumber(kpis.pageviews.value)}
        change={kpis.pageviews.change}
        loading={loading}
      />
      <Card
        icon={Route}
        label="Sessions"
        value={formatNumber(kpis.sessions.value)}
        change={kpis.sessions.change}
        loading={loading}
      />
      <Card
        icon={MousePointerClick}
        label="Bounce rate"
        value={`${formatNumber(kpis.bounceRate.value)}%`}
        change={kpis.bounceRate.change}
        loading={loading}
        lowerIsBetter
      />
      <Card
        icon={Clock}
        label="Visit duration"
        value={formatDuration(kpis.visitDuration.value)}
        change={kpis.visitDuration.change}
        loading={loading}
        lowerIsBetter
      />
    </div>
  );
}
