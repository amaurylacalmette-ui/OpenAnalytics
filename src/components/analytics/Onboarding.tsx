"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ArrowRight, BarChart3, Check, Copy, Globe2, Loader2 } from "lucide-react";
import { api, snippetFor } from "./types";

/**
 * Shown when the account has no websites yet: add a site, then get the snippet.
 */
export default function Onboarding({
  onSiteCreated,
  onSignOut,
}: {
  onSiteCreated: () => Promise<void> | void;
  onSignOut: () => void;
}) {
  const [domain, setDomain] = useState("");
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [created, setCreated] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const create = async () => {
    if (!domain.trim()) return;
    setBusy(true);
    setError(null);
    try {
      await api("/api/sites", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ domain, name }),
      });
      setCreated(domain.trim());
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(snippetFor(created!));
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch { /* clipboard unavailable */ }
  };

  return (
    <div className="mx-auto flex w-full max-w-xl flex-col justify-center px-4 py-16 sm:py-24">
      <div className="mb-8 flex items-center justify-between">
        <span className="flex items-center gap-2 font-semibold tracking-tight">
          <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-emerald-600 text-white">
            <BarChart3 className="h-4 w-4" />
          </span>
          OpenAnalytics
        </span>
        <button
          onClick={onSignOut}
          className="text-xs text-muted-foreground underline-offset-2 hover:underline"
        >
          Sign out
        </button>
      </div>

      {!created ? (
        <section className="rounded-2xl border bg-card p-6 shadow-sm sm:p-8">
          <span className="mb-4 flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600 dark:bg-emerald-950/60">
            <Globe2 className="h-5 w-5" />
          </span>
          <h1 className="text-xl font-semibold tracking-tight">Add your first website</h1>
          <p className="mt-1.5 text-sm text-muted-foreground">
            Enter the domain you want to measure. You&apos;ll get a one-line snippet to paste
            into your site&apos;s <code className="rounded bg-muted px-1">&lt;head&gt;</code>.
          </p>

          <div className="mt-6 space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="domain">Domain</Label>
              <Input
                id="domain" placeholder="example.com" value={domain}
                onChange={(e) => setDomain(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && create()}
                autoFocus
              />
              <p className="text-[11px] text-muted-foreground">
                Just the domain — no https://, no path. Subdomains are tracked separately.
              </p>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="sname">Display name <span className="text-muted-foreground">(optional)</span></Label>
              <Input
                id="sname" placeholder="My blog" value={name}
                onChange={(e) => setName(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && create()}
              />
            </div>
          </div>

          {error && (
            <p className="mt-4 rounded-md border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700 dark:border-red-900 dark:bg-red-950/40 dark:text-red-400">
              {error}
            </p>
          )}

          <Button className="mt-6 w-full" onClick={create} disabled={busy || !domain.trim()}>
            {busy && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            Add website
          </Button>
        </section>
      ) : (
        <section className="rounded-2xl border bg-card p-6 shadow-sm sm:p-8">
          <span className="mb-4 flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600 dark:bg-emerald-950/60">
            <Check className="h-5 w-5" />
          </span>
          <h1 className="text-xl font-semibold tracking-tight">{created} is ready</h1>
          <p className="mt-1.5 text-sm text-muted-foreground">
            Paste this snippet into the <code className="rounded bg-muted px-1">&lt;head&gt;</code> of
            every page on your site. Pageviews start appearing within seconds.
          </p>

          <div className="relative mt-6">
            <pre className="overflow-x-auto rounded-lg border bg-muted/50 p-4 pr-12 text-[13px] leading-relaxed">
              <code>{snippetFor(created)}</code>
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

          <div className="mt-4 rounded-lg border bg-muted/30 p-3 text-xs text-muted-foreground">
            <p className="font-medium text-foreground">Optional: custom events &amp; goals</p>
            <p className="mt-1">
              Fire events with{" "}
              <code className="rounded bg-muted px-1 py-0.5">window.oana(&apos;Signed Up&apos;)</code>{" "}
              or markup{" "}
              <code className="rounded bg-muted px-1 py-0.5">&lt;button data-oana-event=&quot;Signed Up&quot;&gt;</code>,
              then create goals for them in Settings.
            </p>
          </div>

          <Button
            className="mt-6 w-full"
            onClick={async () => {
              setBusy(true);
              await onSiteCreated();
            }}
          >
            {busy && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            Open the dashboard <ArrowRight className="ml-2 h-4 w-4" />
          </Button>
        </section>
      )}
    </div>
  );
}
