"use client";

import Image from "next/image";
import { useCallback, useEffect, useState } from "react";
import { CheckCircle2, ClipboardList, Clock, Languages, Leaf, LogOut, Sparkles, Sprout, Trash2 } from "lucide-react";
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
      alert(err.error || "Sign in as Official or Admin to export CSV.");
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
      ? t.roleCreatorBadge
      : user?.role === "official"
      ? t.roleOfficialBadge
      : t.roleCitizenBadge;

  return (
    <div className="relative min-h-screen flex flex-col overflow-x-hidden">
      {/* Apple Liquid Glass + Scenic Eco Town Animated Backdrop */}
      <div className="pointer-events-none fixed inset-0 -z-10 overflow-hidden no-print" aria-hidden="true">
        <Image
          src="/images/ashta-eco-bg.jpg"
          alt=""
          fill
          sizes="100vw"
          priority
          className="bg-pan-slow object-cover object-bottom opacity-65"
        />
        <div className="absolute inset-0 bg-gradient-to-b from-[#eef7f0]/80 via-[#eef7f0]/45 to-emerald-50/30" />
        <div className="liquid-blob-a absolute -top-28 -left-24 h-96 w-96 rounded-full bg-emerald-300/35 blur-3xl" />
        <div className="liquid-blob-b absolute top-16 -right-28 h-[28rem] w-[28rem] rounded-full bg-amber-200/35 blur-3xl" />
        <div className="liquid-blob-c absolute -bottom-32 left-1/3 h-[26rem] w-[26rem] rounded-full bg-teal-300/30 blur-3xl" />
      </div>

      {/* Top Navbar */}
      <header className="sticky top-0 z-40 liquid-glass-nav no-print">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-2.5 px-4 py-2.5">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="flex size-9 sm:size-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-emerald-700 to-teal-600 text-white shadow-sm">
              <Leaf className="size-5" />
            </div>
            <div className="min-w-0">
              <h1 className="text-sm sm:text-lg font-bold leading-tight text-emerald-950 truncate">
                {t.appTitle}
              </h1>
              <p className="text-[11px] sm:text-xs text-muted-foreground truncate">
                {t.appSubtitle}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5 sm:gap-2 max-w-full">
            {user && (
              <>
                <Badge
                  variant="secondary"
                  className="bg-emerald-100/90 text-emerald-900 border border-emerald-200 px-2.5 py-1 rounded-full max-w-[180px] sm:max-w-none truncate"
                >
                  {user.full_name} · {roleLabel}
                </Badge>
                <Button variant="outline" size="sm" className="rounded-lg h-8" onClick={handleLogout}>
                  <LogOut className="size-3.5 mr-1" /> {t.btnLogout}
                </Button>
              </>
            )}
            <Button
              variant="outline"
              size="sm"
              className="rounded-lg bg-white/80 h-8"
              onClick={() => setLang((l) => (l === "en" ? "hi" : "en"))}
            >
              <Languages className="size-3.5 mr-1" /> हिन्दी / EN
            </Button>
          </div>
        </div>
      </header>

      {/* Nature & Cleanliness Slogan Ribbon */}
      <section className="border-b border-white/60 bg-gradient-to-r from-amber-50/75 via-emerald-50/75 to-lime-50/75 backdrop-blur-md py-2 no-print">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-2 px-4">
          <div className="flex items-center gap-2 text-xs sm:text-sm font-semibold text-emerald-950 min-w-0">
            <Sprout className="size-4 text-emerald-700 shrink-0" />
            <span className="break-words">
              {lang === "hi" ? currentSlogan.hi : `${currentSlogan.hi}  |  ${currentSlogan.en}`}
            </span>
          </div>
          <Button
            size="sm"
            variant="outline"
            className="h-7 rounded-full bg-white/85 px-3 text-xs hover:bg-white shrink-0"
            onClick={() => setSloganIdx((i) => (i + 1) % SLOGANS.length)}
          >
            <Sparkles className="size-3 mr-1 text-emerald-700" />
            {t.btnNextSlogan}
          </Button>
        </div>
      </section>

      {/* Main Content */}
      <main className="flex-1 flex flex-col min-w-0">
        {!ready ? (
          <div className="flex-1 grid place-items-center p-12 text-sm text-muted-foreground">
            Loading SwachhSetu Ashta...
          </div>
        ) : !user ? (
          <AuthLanding lang={lang} onAuthenticated={handleAuthenticated} />
        ) : (
          <>
            <section className="relative overflow-hidden bg-emerald-950 text-white py-6 sm:py-7 no-print">
              <Image
                src="/images/hero-emerald-banner.jpg"
                alt=""
                fill
                sizes="100vw"
                priority
                className="bg-pan-slow pointer-events-none object-cover object-right opacity-70"
              />
              <div className="pointer-events-none absolute inset-0 bg-gradient-to-r from-emerald-950/90 via-emerald-900/75 to-teal-900/45" />
              <div className="relative z-10 mx-auto grid max-w-6xl gap-6 px-4 md:grid-cols-12 items-center">
                <div className="md:col-span-7 space-y-2 min-w-0 animate-fade-rise">
                  <div className="flex items-center gap-3">
                    <div className="mascot-float hidden sm:flex size-12 shrink-0 items-center justify-center rounded-2xl bg-white/95 p-1 shadow-md ring-2 ring-emerald-300/60 overflow-hidden">
                      <Image
                        src="/images/swachh-mascot.jpg"
                        alt="SwachhSetu Ashta Mascot"
                        width={44}
                        height={44}
                        className="size-full object-contain rounded-xl"
                      />
                    </div>
                    <Badge className="bg-white/15 text-white hover:bg-white/20 border-white/25 rounded-full backdrop-blur-sm">
                      {t.landingBadge}
                    </Badge>
                  </div>
                  <h2 className="text-xl font-bold sm:text-3xl tracking-tight">{t.heroHeading}</h2>
                  <p className="text-xs sm:text-sm text-emerald-50/90 leading-relaxed">{t.heroDesc}</p>
                </div>
                <div className="md:col-span-5 grid grid-cols-2 gap-3 animate-fade-rise stagger-1">
                  {[
                    { val: summary.total, lbl: t.statTotal, icon: <ClipboardList className="size-4 text-emerald-200" /> },
                    { val: summary.pending + summary.under_review, lbl: t.statPending, icon: <Clock className="size-4 text-amber-200" /> },
                    { val: summary.approved, lbl: t.statApproved, icon: <CheckCircle2 className="size-4 text-sky-200" /> },
                    { val: summary.installed, lbl: t.statInstalled, icon: <Trash2 className="size-4 text-lime-200" /> },
                  ].map((s, i) => (
                    <div
                      key={i}
                      className="rounded-xl border border-white/25 bg-white/12 p-3 backdrop-blur-md transition-all duration-300 hover:-translate-y-0.5 hover:bg-white/18"
                    >
                      <div className="flex items-center justify-between">
                        <div className="text-2xl font-bold">{s.val}</div>
                        {s.icon}
                      </div>
                      <div className="text-xs text-emerald-50/90 mt-0.5">{s.lbl}</div>
                    </div>
                  ))}
                </div>
              </div>
            </section>

            <div className="mx-auto w-full max-w-6xl px-4 py-6 min-w-0">
              <Tabs value={activeTab} onValueChange={(v) => setActiveTab(String(v))} className="min-w-0">
                <TabsList className="mb-5 flex w-full flex-wrap group-data-horizontal/tabs:h-auto min-h-8 justify-start gap-1.5 rounded-2xl liquid-glass p-1.5 no-print">
                  {(user.role === "citizen" || user.role === "creator") && (
                    <TabsTrigger value="citizen" className="flex-none px-3 py-1.5 text-xs sm:text-sm">
                      {t.tabCitizen}
                    </TabsTrigger>
                  )}
                  <TabsTrigger value="hotspots" className="flex-none px-3 py-1.5 text-xs sm:text-sm">
                    {t.tabHotspots}
                  </TabsTrigger>
                  {user.role === "official" && (
                    <TabsTrigger value="official" className="flex-none px-3 py-1.5 text-xs sm:text-sm">
                      {t.tabOfficial}
                    </TabsTrigger>
                  )}
                  {user.role === "creator" && (
                    <TabsTrigger value="creator" className="flex-none px-3 py-1.5 text-xs sm:text-sm">
                      {t.tabCreator}
                    </TabsTrigger>
                  )}
                  <TabsTrigger value="about" className="flex-none px-3 py-1.5 text-xs sm:text-sm">
                    {t.tabAbout}
                  </TabsTrigger>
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
                    <Card className="liquid-glass rounded-2xl">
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
                    <Card className="liquid-glass rounded-2xl">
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

      <footer className="border-t border-white/70 bg-white/65 backdrop-blur-md py-4 px-4 text-center text-xs text-muted-foreground no-print">
        {t.footerText}
      </footer>
    </div>
  );
}
