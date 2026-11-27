"use client";

import { useCallback, useEffect, useState } from "react";
import { Languages, Leaf, LogOut, Sprout } from "lucide-react";
import { AuthLanding } from "@/components/AuthLanding";
import { CitizenPortal } from "@/components/CitizenPortal";
import { CreatorConsole } from "@/components/CreatorConsole";
import { HotspotsPortal } from "@/components/HotspotsPortal";
import { OfficialPortal } from "@/components/OfficialPortal";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { SLOGANS, TRANSLATIONS, type Lang } from "@/lib/i18n";
import type { DustbinRequest, PublicUser, SummaryStats } from "@/lib/types";

export function SwachhApp() {
  const [lang, setLang] = useState<Lang>("en");
  const [sloganIdx, setSloganIdx] = useState(0);
  const [token, setToken] = useState<string>("");
  const [user, setUser] = useState<PublicUser | null>(null);
  const [ready, setReady] = useState(false);

  const [requests, setRequests] = useState<DustbinRequest[]>([]);
  const [summary, setSummary] = useState<SummaryStats>({
    total: 0,
    pending: 0,
    under_review: 0,
    approved: 0,
    installed: 0,
    rejected: 0,
  });
  const [statusFilter, setStatusFilter] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const [activeTab, setActiveTab] = useState("citizen");

  const t = TRANSLATIONS[lang];
  const currentSlogan = SLOGANS[sloganIdx % SLOGANS.length];

  const loadRequests = useCallback(async () => {
    const qs = new URLSearchParams();
    if (statusFilter) qs.set("status", statusFilter);
    if (searchQuery.trim()) qs.set("search", searchQuery.trim());
    const headers: Record<string, string> = {};
    if (token) headers.Authorization = `Bearer ${token}`;
    const res = await fetch(`/api/requests?${qs.toString()}`, { headers });
    if (res.ok) {
      const data = await res.json();
      setRequests(data.requests || []);
      if (data.summary) setSummary(data.summary);
    }
  }, [statusFilter, searchQuery, token]);

  useEffect(() => {
    const id = setInterval(() => setSloganIdx((i) => (i + 1) % SLOGANS.length), 6500);
    return () => clearInterval(id);
  }, []);

  useEffect(() => {
    let active = true;
    const saved = sessionStorage.getItem("swachh_token") || "";
    if (!saved) {
      Promise.resolve().then(() => {
        if (active) setReady(true);
      });
      return () => {
        active = false;
      };
    }
    fetch("/api/auth/me", { headers: { Authorization: `Bearer ${saved}` } })
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (!active) return;
        if (data?.user) {
          setToken(saved);
          setUser(data.user);
          setActiveTab(
            data.user.role === "official"
              ? "official"
              : data.user.role === "creator"
              ? "creator"
              : "citizen"
          );
        } else {
          sessionStorage.removeItem("swachh_token");
        }
      })
      .finally(() => {
        if (active) setReady(true);
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!user) return;
    let active = true;
    const qs = new URLSearchParams();
    if (statusFilter) qs.set("status", statusFilter);
    if (searchQuery.trim()) qs.set("search", searchQuery.trim());
    const headers: Record<string, string> = {};
    if (token) headers.Authorization = `Bearer ${token}`;
    fetch(`/api/requests?${qs.toString()}`, { headers })
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (!active || !data) return;
        setRequests(data.requests || []);
        if (data.summary) setSummary(data.summary);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [user, statusFilter, searchQuery, token]);

  const handleAuthenticated = (newToken: string, loggedUser: PublicUser) => {
    sessionStorage.setItem("swachh_token", newToken);
    setToken(newToken);
    setUser(loggedUser);
    setActiveTab(
      loggedUser.role === "official"
        ? "official"
        : loggedUser.role === "creator"
        ? "creator"
        : "citizen"
    );
  };

  const handleLogout = async () => {
    if (token) {
      await fetch("/api/auth/logout", {
        method: "POST",
        headers: { Authorization: `Bearer ${token}` },
      }).catch(() => {});
    }
    sessionStorage.removeItem("swachh_token");
    setToken("");
    setUser(null);
  };

  const handleExportCsv = async () => {
    const res = await fetch("/api/export/csv", {
      headers: { Authorization: `Bearer ${token}` },
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      alert(err.error || "Sign in as Official or Creator to export CSV.");
      return;
    }
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "ashta_dustbin_report.csv";
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  const roleLabel =
    user?.role === "creator"
      ? "Team Creator"
      : user?.role === "official"
      ? "Nagar Palika Official"
      : "Citizen";

  return (
    <div className="min-h-screen flex flex-col">
      {/* Top Navbar */}
      <header className="sticky top-0 z-40 border-b bg-white/95 backdrop-blur-sm no-print">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-3">
          <div className="flex items-center gap-3">
            <div className="flex size-11 items-center justify-center rounded-xl bg-gradient-to-br from-emerald-700 to-green-500 text-white shadow-xs">
              <Leaf className="size-6" />
            </div>
            <div>
              <h1 className="text-lg font-bold leading-tight text-emerald-950">{t.appTitle}</h1>
              <p className="text-xs text-muted-foreground">{t.appSubtitle}</p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {user && (
              <>
                <Badge variant="secondary" className="bg-emerald-100 text-emerald-900 border border-emerald-200 px-3 py-1">
                  {user.full_name} ({roleLabel})
                </Badge>
                <Button variant="outline" size="sm" onClick={handleLogout}>
                  <LogOut className="size-3.5 mr-1" /> {t.btnLogout}
                </Button>
              </>
            )}
            <Button variant="outline" size="sm" onClick={() => setLang((l) => (l === "en" ? "hi" : "en"))}>
              <Languages className="size-3.5 mr-1" /> हिन्दी / EN
            </Button>
          </div>
        </div>
      </header>

      {/* Nature & Cleanliness Slogan Ribbon */}
      <section className="border-b border-emerald-200 bg-gradient-to-r from-amber-50 via-emerald-50 to-lime-50 py-2 no-print">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-2 px-4">
          <div className="flex items-center gap-2 text-sm font-semibold text-emerald-950">
            <Sprout className="size-4 text-emerald-700 shrink-0" />
            <span>
              {lang === "hi" ? currentSlogan.hi : `${currentSlogan.hi}  |  ${currentSlogan.en}`}
            </span>
          </div>
          <Button
            size="sm"
            variant="outline"
            className="h-7 bg-white/80 text-xs"
            onClick={() => setSloganIdx((i) => (i + 1) % SLOGANS.length)}
          >
            {t.btnNextSlogan}
          </Button>
        </div>
      </section>

      {/* Main Content */}
      <main className="flex-1">
        {!ready ? (
          <div className="p-12 text-center text-sm text-muted-foreground">Loading SwachhSetu Ashta...</div>
        ) : !user ? (
          <AuthLanding lang={lang} onAuthenticated={handleAuthenticated} />
        ) : (
          <>
            <section className="bg-gradient-to-r from-emerald-900 via-emerald-800 to-teal-800 text-white py-7 no-print">
              <div className="mx-auto grid max-w-6xl gap-6 px-4 md:grid-cols-12 items-center">
                <div className="md:col-span-7 space-y-2">
                  <Badge className="bg-white/15 text-white hover:bg-white/20 border-white/25">
                    {t.landingBadge}
                  </Badge>
                  <h2 className="text-2xl font-bold sm:text-3xl">{t.heroHeading}</h2>
                  <p className="text-sm text-emerald-50/90">{t.heroDesc}</p>
                </div>
                <div className="md:col-span-5 grid grid-cols-2 gap-3">
                  {[
                    [summary.total, t.statTotal],
                    [summary.pending + summary.under_review, t.statPending],
                    [summary.approved, t.statApproved],
                    [summary.installed, t.statInstalled],
                  ].map(([val, lbl], i) => (
                    <div key={i} className="rounded-xl border border-white/20 bg-white/10 p-3 backdrop-blur-xs">
                      <div className="text-2xl font-bold">{val}</div>
                      <div className="text-xs text-emerald-50/90">{lbl}</div>
                    </div>
                  ))}
                </div>
              </div>
            </section>

            <div className="mx-auto max-w-6xl px-4 py-6">
              <Tabs value={activeTab} onValueChange={(v) => setActiveTab(String(v))}>
                <TabsList className="mb-5 flex flex-wrap h-auto gap-1 bg-emerald-100/70 p-1 no-print">
                  {(user.role === "citizen" || user.role === "creator") && (
                    <TabsTrigger value="citizen">{t.tabCitizen}</TabsTrigger>
                  )}
                  <TabsTrigger value="hotspots">{t.tabHotspots}</TabsTrigger>
                  {user.role === "official" && (
                    <TabsTrigger value="official">{t.tabOfficial}</TabsTrigger>
                  )}
                  {user.role === "creator" && (
                    <TabsTrigger value="creator">{t.tabCreator}</TabsTrigger>
                  )}
                  <TabsTrigger value="about">{t.tabAbout}</TabsTrigger>
                </TabsList>

                {(user.role === "citizen" || user.role === "creator") && (
                  <TabsContent value="citizen">
                    <CitizenPortal lang={lang} token={token} user={user} onCreated={loadRequests} />
                  </TabsContent>
                )}

                <TabsContent value="hotspots">
                  <HotspotsPortal
                    lang={lang}
                    token={token}
                    requests={requests}
                    statusFilter={statusFilter}
                    searchQuery={searchQuery}
                    onStatusChange={setStatusFilter}
                    onSearchChange={setSearchQuery}
                    onRefresh={loadRequests}
                  />
                </TabsContent>

                {user.role === "official" && (
                  <TabsContent value="official">
                    <OfficialPortal
                      lang={lang}
                      token={token}
                      user={user}
                      requests={requests}
                      onRefresh={loadRequests}
                      onExportCsv={handleExportCsv}
                    />
                  </TabsContent>
                )}

                {user.role === "creator" && (
                  <TabsContent value="creator">
                    <CreatorConsole
                      lang={lang}
                      token={token}
                      currentUser={user}
                      requests={requests}
                      onRefresh={loadRequests}
                      onExportCsv={handleExportCsv}
                    />
                  </TabsContent>
                )}

                <TabsContent value="about">
                  <div className="grid gap-5 md:grid-cols-2">
                    <Card>
                      <CardHeader>
                        <CardTitle>{t.aboutTitle}</CardTitle>
                      </CardHeader>
                      <CardContent className="space-y-3 text-sm">
                        <p>{t.aboutIntro}</p>
                        <Separator />
                        <ul className="space-y-2 list-disc pl-4">
                          <li>{t.aboutStep1}</li>
                          <li>{t.aboutStep2}</li>
                          <li>{t.aboutStep3}</li>
                          <li>{t.aboutStep4}</li>
                        </ul>
                      </CardContent>
                    </Card>
                    <Card>
                      <CardHeader>
                        <CardTitle>{t.aboutTeamTitle}</CardTitle>
                      </CardHeader>
                      <CardContent className="space-y-2 text-sm">
                        <ul className="space-y-3 list-disc pl-4">
                          <li>{t.scope1}</li>
                          <li>{t.scope2}</li>
                          <li>{t.scope3}</li>
                        </ul>
                      </CardContent>
                    </Card>
                  </div>
                </TabsContent>
              </Tabs>
            </div>
          </>
        )}
      </main>

      <footer className="border-t bg-white py-4 text-center text-xs text-muted-foreground no-print">
        {t.footerText}
      </footer>
    </div>
  );
}
