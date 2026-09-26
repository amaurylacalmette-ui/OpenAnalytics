"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { setToken } from "./types";
import { BarChart3, Loader2 } from "lucide-react";

type Mode = "signin" | "signup";

export default function Auth({
  onBack,
  onSignedIn,
  initialMode = "signin",
}: {
  onBack: () => void;
  onSignedIn: () => void;
  initialMode?: Mode;
}) {
  const [mode, setMode] = useState<Mode>(initialMode);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(`/api/auth/${mode === "signup" ? "register" : "login"}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(mode === "signup" ? { email, password, name } : { email, password }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || `Request failed (${res.status})`);
      if (data.token) setToken(data.token);
      onSignedIn();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const switchMode = (m: Mode) => {
    setMode(m);
    setError(null);
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-muted/30 px-4">
      <div className="w-full max-w-sm">
        <div className="mb-6 text-center">
          <a
            href="#" onClick={(e) => { e.preventDefault(); onBack(); }}
            className="inline-flex items-center gap-2 font-semibold tracking-tight"
          >
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-600 text-white">
              <BarChart3 className="h-4.5 w-4.5" />
            </span>
            OpenAnalytics
          </a>
        </div>

        <form onSubmit={submit} className="rounded-2xl border bg-card p-6 shadow-sm">
          <div className="mb-4 grid grid-cols-2 gap-1 rounded-lg bg-muted p-1">
            {(["signin", "signup"] as const).map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => switchMode(m)}
                className={`rounded-md py-1.5 text-xs font-medium transition-colors ${
                  mode === m ? "bg-background shadow-sm" : "text-muted-foreground hover:text-foreground"
                }`}
              >
                {m === "signin" ? "Sign in" : "Create account"}
              </button>
            ))}
          </div>

          <h1 className="text-lg font-semibold">
            {mode === "signin" ? "Welcome back" : "Start measuring"}
          </h1>
          <p className="mt-1 text-xs text-muted-foreground">
            {mode === "signin"
              ? "Sign in to your analytics dashboard."
              : "One account, unlimited websites, no credit card."}
          </p>

          {mode === "signup" && (
            <div className="mt-5 space-y-1.5">
              <Label htmlFor="name">Name <span className="text-muted-foreground">(optional)</span></Label>
              <Input id="name" type="text" value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" />
            </div>
          )}
          <div className={`space-y-1.5 ${mode === "signup" ? "mt-4" : "mt-5"}`}>
            <Label htmlFor="email">Email</Label>
            <Input id="email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} required autoComplete="email" />
          </div>
          <div className="mt-4 space-y-1.5">
            <Label htmlFor="password">Password</Label>
            <Input
              id="password" type="password" value={password}
              onChange={(e) => setPassword(e.target.value)} required
              minLength={mode === "signup" ? 8 : undefined}
              autoComplete={mode === "signup" ? "new-password" : "current-password"}
            />
            {mode === "signup" && (
              <p className="text-[11px] text-muted-foreground">At least 8 characters.</p>
            )}
          </div>

          {error && (
            <p className="mt-4 rounded-md border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700 dark:border-red-900 dark:bg-red-950/40 dark:text-red-400">
              {error}
            </p>
          )}

          <Button type="submit" className="mt-6 w-full" disabled={busy}>
            {busy && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            {mode === "signin" ? "Sign in" : "Create account"}
          </Button>
          <button
            type="button"
            onClick={onBack}
            className="mt-4 w-full text-center text-xs text-muted-foreground hover:text-foreground"
          >
            Back to site
          </button>
        </form>
      </div>
    </div>
  );
}
