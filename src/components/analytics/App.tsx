"use client";

import { useCallback, useEffect, useState } from "react";
import { BarChart3, Loader2 } from "lucide-react";
import Landing from "./Landing";
import Auth from "./Auth";
import Dashboard from "./Dashboard";
import Onboarding from "./Onboarding";
import { api, getToken, setToken, type Site } from "./types";

type View = "landing" | "auth" | "dashboard";

export default function App() {
  const [view, setView] = useState<View>("landing");
  const [authMode, setAuthMode] = useState<"signin" | "signup">("signin");
  const [authChecked, setAuthChecked] = useState(false);
  const [sites, setSites] = useState<Site[]>([]);
  const [currentDomain, setCurrentDomain] = useState("");
  const [sitesLoading, setSitesLoading] = useState(false);
  const [sitesError, setSitesError] = useState<string | null>(null);

  const loadSites = useCallback(async () => {
    setSitesLoading(true);
    setSitesError(null);
    try {
      const res = await api<{ sites: Site[] }>("/api/sites");
      setSites(res.sites);
      setCurrentDomain((prev) => {
        if (prev && res.sites.some((s) => s.domain === prev)) return prev;
        return res.sites[0]?.domain ?? "";
      });
    } catch (e) {
      setSitesError((e as Error).message);
    } finally {
      setSitesLoading(false);
    }
  }, []);

  // Restore the session from the cookie (or bearer token) on first load
  useEffect(() => {
    api<{ user: unknown }>("/api/auth/me")
      .then(() => {
        setView("dashboard");
        return loadSites();
      })
      .catch(() => {
        // stale/absent token — drop it so the visitor lands on the auth screen
        if (!getToken()) return;
        setToken(null);
      })
      .finally(() => setAuthChecked(true));
  }, [loadSites]);

  const openAuth = (mode: "signin" | "signup") => {
    setAuthMode(mode);
    setView("auth");
  };

  const signOut = async () => {
    await api("/api/auth/logout", { method: "POST" }).catch(() => null);
    setToken(null);
    setSites([]);
    setCurrentDomain("");
    setView("landing");
  };

  if (!authChecked) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
      </div>
    );
  }

  if (view === "landing") {
    return <Landing onSignIn={() => openAuth("signin")} onGetStarted={() => openAuth("signup")} />;
  }

  if (view === "auth") {
    return (
      <Auth
        initialMode={authMode}
        onBack={() => setView("landing")}
        onSignedIn={() => {
          setView("dashboard");
          loadSites();
        }}
      />
    );
  }

  if (sitesLoading && sites.length === 0) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
      </div>
    );
  }

  if (sitesError && sites.length === 0) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-3 px-4 text-center">
        <p className="text-sm text-red-600">Could not load your sites: {sitesError}</p>
        <button
          className="rounded-md border px-4 py-2 text-sm hover:bg-muted"
          onClick={() => loadSites()}
        >
          Retry
        </button>
        <button
          className="text-xs text-muted-foreground underline-offset-2 hover:underline"
          onClick={signOut}
        >
          Sign out
        </button>
      </div>
    );
  }

  if (sites.length === 0) {
    return (
      <div className="min-h-screen flex flex-col">
        <header className="sticky top-0 z-40 border-b bg-background/80 backdrop-blur">
          <div className="mx-auto flex h-13 max-w-6xl items-center px-4 py-2.5 sm:px-6">
            <span className="flex items-center gap-2 font-semibold tracking-tight">
              <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-emerald-600 text-white">
                <BarChart3 className="h-4 w-4" />
              </span>
              OpenAnalytics
            </span>
          </div>
        </header>
        <main className="flex-1">
          <Onboarding onSiteCreated={loadSites} onSignOut={signOut} />
        </main>
      </div>
    );
  }

  const currentSite = sites.find((s) => s.domain === currentDomain) ?? null;

  return (
    <div className="min-h-screen flex flex-col">
      <header className="sticky top-0 z-40 border-b bg-background/80 backdrop-blur">
        <div className="mx-auto flex h-13 max-w-6xl items-center px-4 py-2.5 sm:px-6">
          <button
            className="flex items-center gap-2 font-semibold tracking-tight"
            onClick={() => setView("landing")}
            aria-label="Back to homepage"
          >
            <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-emerald-600 text-white">
              <BarChart3 className="h-4 w-4" />
            </span>
            OpenAnalytics
          </button>
          <span className="ml-3 hidden rounded-full border bg-muted/40 px-2.5 py-0.5 text-[11px] text-muted-foreground sm:inline">
            Dashboard
          </span>
        </div>
      </header>
      <main className="flex-1">
        <Dashboard
          sites={sites}
          currentSite={currentSite}
          onSiteChange={setCurrentDomain}
          onSitesChanged={() => loadSites()}
          onSignOut={signOut}
        />
      </main>
    </div>
  );
}
