"use client";

import { useMemo, useState } from "react";
import {
  Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis,
} from "recharts";
import { formatBucketTime, formatNumber, type Point } from "./types";

interface Props {
  timeseries: Point[];
  granularity: "hour" | "day" | "month";
  start: number;
  end: number;
}

function fillBuckets(data: Point[], granularity: string, start: number, end: number): Point[] {
  const now = Math.floor(Date.now() / 1000);
  const map = new Map(data.map((p) => [p.t, p]));
  const out: Point[] = [];

  if (granularity === "hour") {
    const first = Math.floor(start / 3600) * 3600;
    const last = Math.min(Math.floor(end / 3600) * 3600, Math.floor(now / 3600) * 3600);
    for (let t = first; t <= last; t += 3600) {
      out.push(map.get(t) ?? { t, visitors: 0, pageviews: 0, events: 0 });
    }
  } else if (granularity === "day") {
    const first = Math.floor(start / 86400) * 86400;
    const last = Math.floor(Math.min(end, now + 86400) / 86400) * 86400;
    for (let t = first; t <= last; t += 86400) {
      out.push(map.get(t) ?? { t, visitors: 0, pageviews: 0, events: 0 });
    }
  } else {
    // month buckets: walk month starts from `start`
    const d = new Date(start * 1000);
    const lastMs = Math.min(end, now) * 1000;
    for (;;) {
      const t = Math.floor(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), 1) / 1000);
      if (t * 1000 > lastMs) break;
      out.push(map.get(t) ?? { t, visitors: 0, pageviews: 0, events: 0 });
      d.setUTCMonth(d.getUTCMonth() + 1);
    }
  }
  return out;
}

const METRICS = [
  { key: "visitors", label: "Visitors" },
  { key: "pageviews", label: "Pageviews" },
  { key: "events", label: "Events" },
] as const;

export default function TimeseriesChart({ timeseries, granularity, start, end }: Props) {
  const [metric, setMetric] = useState<(typeof METRICS)[number]["key"]>("visitors");

  const data = useMemo(
    () => fillBuckets(timeseries, granularity, start, end),
    [timeseries, granularity, start, end]
  );

  const total = data.reduce((s, p) => s + p[metric], 0);
  const active = METRICS.find((m) => m.key === metric)!;

  return (
    <div className="rounded-xl border bg-card p-5">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="flex items-baseline gap-2">
            <span className="text-2xl font-semibold tabular-nums">{formatNumber(total)}</span>
            <span className="text-sm text-muted-foreground">{active.label.toLowerCase()}</span>
          </div>
          <p className="text-xs text-muted-foreground mt-0.5">
            {granularity === "hour" ? "hourly" : granularity === "month" ? "monthly" : "daily"} · unique per {granularity === "hour" ? "hour" : granularity === "month" ? "month" : "day"}
          </p>
        </div>
        <div className="flex rounded-lg border p-0.5">
          {METRICS.map((m) => (
            <button
              key={m.key}
              onClick={() => setMetric(m.key)}
              className={`rounded-md px-3 py-1 text-xs font-medium transition-colors ${
                metric === m.key
                  ? "bg-emerald-600 text-white"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              {m.label}
            </button>
          ))}
        </div>
      </div>

      <div className="h-64 w-full sm:h-72">
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={data} margin={{ top: 4, right: 4, bottom: 0, left: -18 }}>
            <defs>
              <linearGradient id="metricFill" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#059669" stopOpacity={0.28} />
                <stop offset="100%" stopColor="#059669" stopOpacity={0.02} />
              </linearGradient>
            </defs>
            <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="currentColor" className="text-border" opacity={0.6} />
            <XAxis
              dataKey="t"
              type="category"
              scale="utc"
              domain={["dataMin", "dataMax"]}
              tickFormatter={(t: number) => formatBucketTime(t, granularity)}
              tick={{ fontSize: 11 }}
              tickLine={false}
              axisLine={false}
              minTickGap={28}
              stroke="currentColor"
              className="text-muted-foreground"
            />
            <YAxis
              tick={{ fontSize: 11 }}
              tickLine={false}
              axisLine={false}
              width={54}
              tickFormatter={(v: number) => formatNumber(v)}
              stroke="currentColor"
              className="text-muted-foreground"
              allowDecimals={false}
            />
            <Tooltip
              cursor={{ stroke: "#059669", strokeOpacity: 0.4, strokeWidth: 1 }}
              content={({ active: a, payload }) => {
                if (!a || !payload?.length) return null;
                const p = payload[0].payload as Point;
                return (
                  <div className="rounded-lg border bg-popover px-3 py-2 shadow-md text-sm">
                    <p className="font-medium text-xs text-muted-foreground mb-1">
                      {formatBucketTime(p.t, granularity)}
                    </p>
                    <p className="flex justify-between gap-6">
                      <span className="text-muted-foreground">Visitors</span>
                      <span className="font-medium tabular-nums">{p.visitors}</span>
                    </p>
                    <p className="flex justify-between gap-6">
                      <span className="text-muted-foreground">Pageviews</span>
                      <span className="font-medium tabular-nums">{p.pageviews}</span>
                    </p>
                    {p.events > 0 && (
                      <p className="flex justify-between gap-6">
                        <span className="text-muted-foreground">Events</span>
                        <span className="font-medium tabular-nums">{p.events}</span>
                      </p>
                    )}
                  </div>
                );
              }}
            />
            <Area
              type="monotone"
              dataKey={metric}
              stroke="#059669"
              strokeWidth={2}
              fill="url(#metricFill)"
              activeDot={{ r: 4, fill: "#059669" }}
              isAnimationActive={false}
            />
          </AreaChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}
