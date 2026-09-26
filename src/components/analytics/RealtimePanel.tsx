"use client";

import { useEffect, useState } from "react";
import { Activity } from "lucide-react";
import {
  Area, AreaChart, ResponsiveContainer, Tooltip, XAxis,
} from "recharts";
import { api, countryFlag, formatNumber, type RealtimeResponse } from "./types";

export default function RealtimePanel({ siteDomain }: { siteDomain: string }) {
  const [data, setData] = useState<RealtimeResponse | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    const load = () =>
      api<RealtimeResponse>(`/api/realtime?site=${encodeURIComponent(siteDomain)}`)
        .then((d) => {
          if (alive) { setData(d); setError(null); }
        })
        .catch((e) => alive && setError(e.message));
    load();
    const iv = setInterval(load, 10_000);
    return () => { alive = false; clearInterval(iv); };
  }, [siteDomain]);

  if (error) {
    return <div className="rounded-xl border bg-card p-6 text-sm text-red-600">Realtime unavailable: {error}</div>;
  }

  if (!data) {
    return (
      <div className="grid grid-cols-1 gap-3 lg:grid-cols-3">
        <div className="h-56 animate-pulse rounded-xl border bg-card" />
        <div className="h-56 animate-pulse rounded-xl border bg-card" />
        <div className="h-56 animate-pulse rounded-xl border bg-card" />
      </div>
    );
  }

  const chartData = data.perMinute.map((p) => ({
    ...p,
    label: new Date(p.t * 1000).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", hour12: false }),
  }));

  return (
    <div className="space-y-3">
      <div className="grid grid-cols-1 gap-3 lg:grid-cols-3">
        {/* Current visitors */}
        <div className="flex flex-col justify-between rounded-xl border bg-card p-5">
          <div className="flex items-center gap-2 text-xs font-medium text-muted-foreground">
            <span className="relative flex h-2.5 w-2.5">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-500 opacity-60" />
              <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-emerald-500" />
            </span>
            Currently online
            <span className="ml-auto text-[10px] uppercase tracking-wide text-muted-foreground/70">live · 10s</span>
          </div>
          <div className="mt-6 flex items-baseline gap-3">
            <span className="text-5xl font-semibold tabular-nums tracking-tight">{data.currentVisitors}</span>
            <span className="text-sm text-muted-foreground">
              {data.currentVisitors === 1 ? "visitor" : "visitors"} on site
            </span>
          </div>
          <div className="mt-4 h-16">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={chartData} margin={{ top: 2, right: 0, bottom: 0, left: 0 }}>
                <defs>
                  <linearGradient id="rtFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#059669" stopOpacity={0.35} />
                    <stop offset="100%" stopColor="#059669" stopOpacity={0.03} />
                  </linearGradient>
                </defs>
                <XAxis dataKey="t" hide />
                <Tooltip
                  content={({ active, payload }) => {
                    if (!active || !payload?.length) return null;
                    const p = payload[0].payload as { t: number; visitors: number; label: string };
                    return (
                      <div className="rounded-lg border bg-popover px-2.5 py-1.5 text-xs shadow-md">
                        <span className="text-muted-foreground">{p.label}</span>
                        <span className="ml-2 font-medium tabular-nums">{p.visitors}</span>
                      </div>
                    );
                  }}
                />
                <Area type="monotone" dataKey="visitors" stroke="#059669" strokeWidth={1.5} fill="url(#rtFill)" isAnimationActive={false} />
              </AreaChart>
            </ResponsiveContainer>
          </div>
          <p className="mt-1 text-[11px] text-muted-foreground">unique visitors per minute · last 30 min</p>
        </div>

        {/* Top pages now */}
        <div className="rounded-xl border bg-card p-5">
          <h3 className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
            <Activity className="h-3.5 w-3.5" /> Top pages right now
          </h3>
          <ul className="mt-4 space-y-2">
            {data.pages.length === 0 && <li className="text-xs text-muted-foreground">No activity in the last 5 minutes</li>}
            {data.pages.slice(0, 6).map((p) => (
              <li key={p.name} className="flex items-center justify-between text-sm">
                <span className="truncate font-mono text-[13px]">{p.name}</span>
                <span className="tabular-nums text-muted-foreground">{p.count}</span>
              </li>
            ))}
          </ul>
        </div>

        {/* Sources + countries now */}
        <div className="rounded-xl border bg-card p-5">
          <h3 className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
            <Activity className="h-3.5 w-3.5" /> Where they come from
          </h3>
          <div className="mt-4 grid grid-cols-1 gap-x-6 gap-y-2 sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2">
            <ul className="space-y-1.5">
              {data.sources.slice(0, 5).map((s) => (
                <li key={s.name} className="flex items-center justify-between gap-2 text-[13px]">
                  <span className="truncate">{s.name}</span>
                  <span className="tabular-nums text-muted-foreground">{s.count}</span>
                </li>
              ))}
              {data.sources.length === 0 && <li className="text-xs text-muted-foreground">—</li>}
            </ul>
            <ul className="space-y-1.5">
              {data.countries.slice(0, 5).map((c) => (
                <li key={c.name} className="flex items-center justify-between gap-2 text-[13px]">
                  <span className="truncate">
                    <span className="mr-1">{countryFlag(c.name)}</span>
                    {c.name}
                  </span>
                  <span className="tabular-nums text-muted-foreground">{formatNumber(c.count)}</span>
                </li>
              ))}
              {data.countries.length === 0 && <li className="text-xs text-muted-foreground">—</li>}
            </ul>
          </div>
        </div>
      </div>
    </div>
  );
}
