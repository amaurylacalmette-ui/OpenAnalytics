"use client";

import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table";
import { useToast } from "@/hooks/use-toast";
import { ArrowLeft, Check, Copy, Download, Loader2, Plus, Trash2 } from "lucide-react";
import { api, formatNumber, getToken, sendTestVisit, snippetFor, timeAgo, type GoalRow, type Site } from "./types";

interface Props {
  sites: Site[];
  currentSite: Site | null;
  onSiteChange: (domain: string) => void;
  onSitesChanged: () => void;
  onBack: () => void;
}

function SnippetBlock({ domain }: { domain: string }) {
  const [copied, setCopied] = useState(false);
  const snippet = snippetFor(domain);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(snippet);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch { /* clipboard unavailable */ }
  };
  return (
    <div className="relative">
      <pre className="overflow-x-auto rounded-lg border bg-muted/50 p-4 pr-12 text-[13px] leading-relaxed">
        <code>{snippet}</code>
      </pre>
      <Button
        variant="ghost" size="icon"
        className="absolute right-2 top-2.5 h-8 w-8"
        onClick={copy}
        aria-label="Copy snippet"
      >
        {copied ? <Check className="h-4 w-4 text-emerald-600" /> : <Copy className="h-4 w-4" />}
      </Button>
    </div>
  );
}

export default function Settings({ sites, currentSite, onSiteChange, onSitesChanged, onBack }: Props) {
  const { toast } = useToast();
  const [newDomain, setNewDomain] = useState("");
  const [newName, setNewName] = useState("");
  const [adding, setAdding] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [downloadingSource, setDownloadingSource] = useState(false);

  const [goalName, setGoalName] = useState("");
  const [goalType, setGoalType] = useState<"event" | "page">("event");
  const [goalTarget, setGoalTarget] = useState("");
  const [goals, setGoals] = useState<GoalRow[]>([]);
  const [goalsLoadedFor, setGoalsLoadedFor] = useState<string | null>(null);

  const domain = currentSite?.domain ?? "";

  const loadGoals = async (siteId: string) => {
    try {
      const res = await api<{ goals: GoalRow[] }>(`/api/goals?siteId=${encodeURIComponent(siteId)}`);
      setGoals(res.goals);
      setGoalsLoadedFor(siteId);
    } catch (e) {
      toast({ title: "Could not load goals", description: (e as Error).message, variant: "destructive" });
    }
  };

  useEffect(() => {
    if (currentSite) {
      loadGoals(currentSite.id);
    }
  }, [currentSite?.id]);

  const addSite = async () => {
    if (!newDomain.trim()) return;
    setAdding(true);
    try {
      await api("/api/sites", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ domain: newDomain, name: newName }),
      });
      setNewDomain("");
      setNewName("");
      onSitesChanged();
      toast({ title: "Site added", description: "Place the snippet on the site to start collecting data." });
    } catch (e) {
      toast({ title: "Could not add site", description: (e as Error).message, variant: "destructive" });
    } finally {
      setAdding(false);
    }
  };

  const deleteSite = async (site: Site) => {
    if (!confirm(`Delete ${site.domain} and all of its data? This cannot be undone.`)) return;
    try {
      await api(`/api/sites?id=${encodeURIComponent(site.id)}`, { method: "DELETE" });
      onSitesChanged();
      toast({ title: "Site deleted" });
    } catch (e) {
      toast({ title: "Could not delete site", description: (e as Error).message, variant: "destructive" });
    }
  };

  const addGoal = async () => {
    if (!currentSite || !goalName.trim() || !goalTarget.trim()) return;
    try {
      await api("/api/goals", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ siteId: currentSite.id, name: goalName, type: goalType, target: goalTarget }),
      });
      setGoalName("");
      setGoalTarget("");
      await loadGoals(currentSite.id);
      onSitesChanged();
      toast({ title: "Goal created" });
    } catch (e) {
      toast({ title: "Could not create goal", description: (e as Error).message, variant: "destructive" });
    }
  };

  const deleteGoal = async (g: GoalRow) => {
    if (!currentSite) return;
    try {
      await api(`/api/goals?id=${encodeURIComponent(g.id)}`, { method: "DELETE" });
      await loadGoals(currentSite.id);
      onSitesChanged();
    } catch (e) {
      toast({ title: "Could not delete goal", description: (e as Error).message, variant: "destructive" });
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3">
        <Button variant="outline" size="sm" onClick={onBack}>
          <ArrowLeft className="mr-1.5 h-4 w-4" /> Back to dashboard
        </Button>
        <h2 className="text-lg font-semibold">Settings</h2>
      </div>

      {/* Sites */}
      <section className="rounded-xl border bg-card">
        <div className="border-b px-5 py-4">
          <h3 className="text-sm font-semibold">Websites</h3>
          <p className="mt-0.5 text-xs text-muted-foreground">
            Each website gets its own dashboard, goals and tracking snippet.
          </p>
        </div>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Site</TableHead>
              <TableHead className="text-right">Visitors today</TableHead>
              <TableHead className="text-right">Visitors 30 days</TableHead>
              <TableHead className="text-right">Last event</TableHead>
              <TableHead className="text-right">Goals</TableHead>
              <TableHead className="w-10" />
            </TableRow>
          </TableHeader>
          <TableBody>
            {sites.map((s) => (
              <TableRow
                key={s.id}
                className={s.domain === domain ? "bg-emerald-50/50 dark:bg-emerald-950/20" : ""}
                onClick={() => onSiteChange(s.domain)}
              >
                <TableCell>
                  <div className="font-medium">{s.name}</div>
                  <div className="text-xs text-muted-foreground">{s.domain}</div>
                </TableCell>
                <TableCell className="text-right tabular-nums">{formatNumber(s.visitorsToday ?? 0)}</TableCell>
                <TableCell className="text-right tabular-nums">{formatNumber(s.visitorsMonth ?? 0)}</TableCell>
                <TableCell className={`text-right tabular-nums ${s.lastEventAt == null ? "text-amber-600 dark:text-amber-400" : "text-muted-foreground"}`}>
                  {timeAgo(s.lastEventAt)}
                </TableCell>
                <TableCell className="text-right tabular-nums">{s.goals ?? 0}</TableCell>
                <TableCell className="text-right">
                  <Button
                    variant="ghost" size="icon" className="h-8 w-8 text-muted-foreground hover:text-red-600"
                    aria-label={`Delete ${s.domain}`}
                    onClick={(e) => { e.stopPropagation(); deleteSite(s); }}
                  >
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
        <div className="flex flex-col gap-2 border-t p-4 sm:flex-row">
          <Input
            placeholder="example.com" value={newDomain}
            onChange={(e) => setNewDomain(e.target.value)} className="sm:max-w-56"
          />
          <Input
            placeholder="Display name (optional)" value={newName}
            onChange={(e) => setNewName(e.target.value)} className="sm:max-w-64"
          />
          <Button onClick={addSite} disabled={adding || !newDomain.trim()}>
            <Plus className="mr-1.5 h-4 w-4" /> Add website
          </Button>
        </div>
      </section>

      {/* Snippet */}
      {currentSite && (
        <section className="rounded-xl border bg-card">
          <div className="border-b px-5 py-4">
            <h3 className="text-sm font-semibold">Tracking snippet for {currentSite.domain}</h3>
            <p className="mt-0.5 text-xs text-muted-foreground">
              Add this to the <code className="rounded bg-muted px-1">&lt;head&gt;</code> of every page. No cookies, no consent banner needed for basic analytics.
            </p>
          </div>
          <div className="p-5">
            <SnippetBlock domain={currentSite.domain} />
            <div className="mt-3 flex flex-wrap items-center gap-3 text-xs text-muted-foreground">
              <span>Custom events:</span>
              <code className="rounded bg-muted px-1.5 py-0.5">window.oana(&apos;Signed Up&apos;)</code>
              <span>or markup:</span>
              <code className="rounded bg-muted px-1.5 py-0.5">&lt;button data-oana-event=&quot;Signed Up&quot;&gt;</code>
              <button
                className="ml-auto inline-flex items-center gap-1 rounded-md border px-2.5 py-1.5 font-medium text-foreground hover:bg-muted"
                onClick={() => {
                  sendTestVisit(currentSite.domain);
                  toast({ title: "Test visit sent", description: "Check the dashboard or the Live panel in a few seconds." });
                  setTimeout(() => onSitesChanged(), 1500);
                }}
              >
                Send test visit
              </button>
            </div>
          </div>
        </section>
      )}

      {/* Goals */}
      {currentSite && (
        <section className="rounded-xl border bg-card">
          <div className="border-b px-5 py-4">
            <h3 className="text-sm font-semibold">Conversion goals for {currentSite.domain}</h3>
            <p className="mt-0.5 text-xs text-muted-foreground">
              A goal converts when a custom event fires or a page is visited.
            </p>
          </div>
          <ul className="divide-y">
            {goals.length === 0 && (
              <li className="px-5 py-6 text-center text-xs text-muted-foreground">No goals yet — create the first one below.</li>
            )}
            {goals.map((g) => (
              <li key={g.id} className="flex items-center justify-between gap-3 px-5 py-3">
                <div className="min-w-0">
                  <div className="text-sm font-medium">{g.name}</div>
                  <div className="truncate text-xs text-muted-foreground">
                    {g.type === "event" ? "event" : "page"} · <code className="text-[11px]">{g.target}</code>
                  </div>
                </div>
                <Button
                  variant="ghost" size="icon"
                  className="h-8 w-8 shrink-0 text-muted-foreground hover:text-red-600"
                  aria-label={`Delete goal ${g.name}`}
                  onClick={() => deleteGoal(g)}
                >
                  <Trash2 className="h-4 w-4" />
                </Button>
              </li>
            ))}
          </ul>
          <div className="grid grid-cols-1 gap-2 border-t p-4 sm:grid-cols-2 lg:grid-cols-5">
            <div className="lg:col-span-1">
              <Label htmlFor="goal-name" className="sr-only">Goal name</Label>
              <Input id="goal-name" placeholder="Goal name, e.g. Signup" value={goalName}
                onChange={(e) => setGoalName(e.target.value)} />
            </div>
            <Select value={goalType} onValueChange={(v) => setGoalType(v as "event" | "page")}>
              <SelectTrigger aria-label="Goal type"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="event">Custom event</SelectItem>
                <SelectItem value="page">Page visit</SelectItem>
              </SelectContent>
            </Select>
            <div className="lg:col-span-2">
              <Label htmlFor="goal-target" className="sr-only">Target</Label>
              <Input id="goal-target" placeholder={goalType === "event" ? "Event name, e.g. Signed Up" : "/pricing"}
                value={goalTarget} onChange={(e) => setGoalTarget(e.target.value)} />
            </div>
            <Button onClick={addGoal} disabled={!goalName.trim() || !goalTarget.trim()}>
              <Plus className="mr-1.5 h-4 w-4" /> Add goal
            </Button>
          </div>
        </section>
      )}

      {/* Source download */}
      <section className="rounded-xl border bg-card">
        <div className="flex flex-col justify-between gap-3 px-5 py-4 sm:flex-row sm:items-center">
          <div>
            <h3 className="text-sm font-semibold">Source code</h3>
            <p className="mt-0.5 text-xs text-muted-foreground">
              Download the full project as a zip — deploy it anywhere Node runs, or push it straight to a new repository.
            </p>
          </div>
          <Button
            variant="outline"
            size="sm"
            disabled={downloadingSource}
            onClick={async () => {
              setDownloadingSource(true);
              try {
                const res = await fetch("/api/download-source");
                if (!res.ok) throw new Error(`Download failed (${res.status})`);
                const blob = await res.blob();
                const a = document.createElement("a");
                a.href = URL.createObjectURL(blob);
                a.download = "openanalytics.zip";
                a.click();
                URL.revokeObjectURL(a.href);
              } catch (e) {
                // iframe download blockers: fall back to opening in a new tab
                window.open("/openanalytics.zip", "_blank", "noopener");
              } finally {
                setDownloadingSource(false);
              }
            }}
          >
            {downloadingSource ? (
              <Loader2 className="mr-1.5 h-4 w-4 animate-spin" />
            ) : (
              <Download className="mr-1.5 h-4 w-4" />
            )}
            Download .zip
          </Button>
        </div>
      </section>

      {/* Export */}
      {currentSite && (
        <section className="rounded-xl border bg-card">
          <div className="flex flex-col justify-between gap-3 border-b px-5 py-4 sm:flex-row sm:items-center">
            <div>
              <h3 className="text-sm font-semibold">Data export</h3>
              <p className="mt-0.5 text-xs text-muted-foreground">Download the traffic timeseries for the last 30 days as CSV.</p>
            </div>
            <Button
              variant="outline"
              size="sm"
              disabled={exporting}
              onClick={async () => {
                setExporting(true);
                try {
                  const res = await fetch(
                    `/api/export?site=${encodeURIComponent(currentSite.domain)}&period=30d`,
                    { headers: getToken() ? { Authorization: `Bearer ${getToken()}` } : undefined }
                  );
                  if (!res.ok) throw new Error(`Export failed (${res.status})`);
                  const blob = await res.blob();
                  const a = document.createElement("a");
                  a.href = URL.createObjectURL(blob);
                  a.download = `${currentSite.domain}-last-30-days.csv`;
                  a.click();
                  URL.revokeObjectURL(a.href);
                } catch {
                  // export is best-effort; failure surfaces as no download
                } finally {
                  setExporting(false);
                }
              }}
            >
              {exporting ? (
                <Loader2 className="mr-1.5 h-4 w-4 animate-spin" />
              ) : (
                <Download className="mr-1.5 h-4 w-4" />
              )}
              Export CSV
            </Button>
          </div>
        </section>
      )}
    </div>
  );
}
