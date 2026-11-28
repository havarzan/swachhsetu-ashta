"use client";

import { useEffect, useState } from "react";
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Eye,
  EyeOff,
  Leaf,
  MapPin,
  ShieldCheck,
  Sparkles,
  ThumbsUp,
  UserCheck,
  UserPlus,
  Users,
} from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { TRANSLATIONS, type Lang } from "@/lib/i18n";
import type { PublicUser, SummaryStats, UserRole } from "@/lib/types";

type AuthMode = "citizen_signup" | "citizen_login" | "creator" | "official";

interface AuthLandingProps {
  lang: Lang;
  onAuthenticated: (token: string, user: PublicUser) => void;
}

export function AuthLanding({ lang, onAuthenticated }: AuthLandingProps) {
  const t = TRANSLATIONS[lang];
  const [mode, setMode] = useState<AuthMode>("citizen_signup");
  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [liveStats, setLiveStats] = useState<SummaryStats | null>(null);

  useEffect(() => {
    let active = true;
    fetch("/api/requests")
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (active && data?.summary) setLiveStats(data.summary);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  const switchMode = (next: AuthMode) => {
    setMode(next);
    setError("");
    setIdentifier("");
    setPassword("");
    setShowPassword(false);
  };

  const fillDemo = () => {
    if (mode === "creator") {
      setIdentifier("creator");
      setPassword("vitbhopal2026");
    } else if (mode === "official") {
      setIdentifier("officer");
      setPassword("ashta2026");
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setBusy(true);
    try {
      const isSignup = mode === "citizen_signup";
      const url = isSignup ? "/api/auth/register" : "/api/auth/login";
      const role: UserRole =
        mode === "creator" ? "creator" : mode === "official" ? "official" : "citizen";
      const payload = isSignup
        ? { full_name: fullName, phone, identifier, password }
        : { identifier, password, role };

      const res = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Authentication failed.");
      onAuthenticated(data.token, data.user);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Authentication failed.");
    } finally {
      setBusy(false);
    }
  };

  const idPlaceholder =
    mode === "creator"
      ? "e.g. creator, harsh, or anshu"
      : mode === "official"
      ? "e.g. officer"
      : "e.g. sunita@ashta.in or 9826011223";

  const ctaLabel =
    mode === "citizen_signup"
      ? t.btnCreateCitizen
      : mode === "citizen_login"
      ? t.btnSignInCitizen
      : mode === "creator"
      ? t.btnSignInCreator
      : t.btnSignInOfficial;

  const modeTabs: { id: AuthMode; label: string; icon: React.ReactNode }[] = [
    { id: "citizen_signup", label: t.roleCitizenNew, icon: <UserPlus className="size-3.5" /> },
    { id: "citizen_login", label: t.roleCitizenLogin, icon: <Users className="size-3.5" /> },
    { id: "creator", label: t.roleCreatorLogin, icon: <UserCheck className="size-3.5" /> },
    { id: "official", label: t.roleOfficialLogin, icon: <ShieldCheck className="size-3.5" /> },
  ];

  return (
    <section className="relative flex flex-1 items-center py-8 sm:py-12">
      <div className="mx-auto w-full max-w-6xl px-4">
        <div className="grid gap-8 lg:grid-cols-12 items-center">
          {/* Left Showcase Column */}
          <div className="lg:col-span-6 space-y-6">
            <div className="space-y-3">
              <Badge className="inline-flex items-center gap-1.5 rounded-full bg-emerald-100/90 px-3 py-1 text-xs font-medium text-emerald-900 border border-emerald-300/80 shadow-2xs">
                <Sparkles className="size-3.5 text-emerald-700" />
                {t.landingBadge}
              </Badge>

              <h2 className="text-4xl font-extrabold tracking-tight text-emerald-950 sm:text-5xl leading-[1.12]">
                {t.landingHeadingLine1}{" "}
                <span className="block bg-gradient-to-r from-emerald-700 via-green-600 to-teal-700 bg-clip-text text-transparent">
                  {t.landingHeadingLine2}
                </span>
              </h2>

              <p className="max-w-xl text-base leading-relaxed text-emerald-950/70">
                {t.landingDesc}
              </p>
            </div>

            {/* Eco Highlight Glass Card */}
            <div className="flex items-start gap-4 rounded-2xl border border-emerald-200/80 bg-white/75 backdrop-blur-md p-4 shadow-sm">
              <div className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-emerald-600 to-green-500 text-white shadow-sm">
                <Leaf className="size-5" />
              </div>
              <div>
                <p className="font-semibold text-emerald-950">{t.natureCallTitle}</p>
                <p className="text-sm text-emerald-900/70 mt-0.5 leading-snug">
                  {t.natureCallDesc}
                </p>
              </div>
            </div>

            {/* 3-Step Visual Workflow + Live Civic Pulse */}
            <div className="rounded-2xl border border-emerald-200/70 bg-white/70 backdrop-blur-md p-4 shadow-xs space-y-4">
              <div className="grid grid-cols-3 gap-2 text-center">
                <div className="rounded-xl bg-emerald-50/80 border border-emerald-100 px-2 py-2.5">
                  <MapPin className="size-4 text-emerald-700 mx-auto mb-1" />
                  <p className="text-xs font-semibold text-emerald-950">{t.stepPin}</p>
                </div>
                <div className="rounded-xl bg-amber-50/80 border border-amber-100 px-2 py-2.5">
                  <ThumbsUp className="size-4 text-amber-700 mx-auto mb-1" />
                  <p className="text-xs font-semibold text-amber-950">{t.stepVote}</p>
                </div>
                <div className="rounded-xl bg-teal-50/80 border border-teal-100 px-2 py-2.5">
                  <CheckCircle2 className="size-4 text-teal-700 mx-auto mb-1" />
                  <p className="text-xs font-semibold text-teal-950">{t.stepInstall}</p>
                </div>
              </div>

              <div className="flex items-center justify-between border-t border-emerald-100 pt-3 text-xs">
                <span className="inline-flex items-center gap-1.5 font-medium text-emerald-900">
                  <span className="size-2 rounded-full bg-emerald-500 animate-pulse" />
                  {t.liveStatsTitle}
                </span>
                <div className="flex items-center gap-3 text-emerald-950/80 font-medium">
                  <span>
                    <strong className="text-emerald-800">{liveStats ? liveStats.total : "—"}</strong>{" "}
                    Requests
                  </span>
                  <span>
                    <strong className="text-emerald-800">{liveStats ? liveStats.installed : "—"}</strong>{" "}
                    Installed
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* Right Auth Card */}
          <div className="lg:col-span-6">
            <Card className="rounded-2xl border border-emerald-200/80 bg-white/95 backdrop-blur-md shadow-xl shadow-emerald-950/5">
              <CardHeader className="pb-4">
                <CardTitle className="text-xl font-bold text-emerald-950">{t.authTitle}</CardTitle>
                <CardDescription className="text-sm">
                  {mode === "citizen_signup"
                    ? "Create a Citizen account to report dump sites and support nearby requests."
                    : mode === "citizen_login"
                    ? "Sign in with your registered Citizen email, phone, or ID."
                    : mode === "creator"
                    ? "Team Creator access for Harsh Vardhan Singh, Anshu Pal & teammates."
                    : "Nagar Palika Official portal for municipal dustbin approvals."}
                </CardDescription>
              </CardHeader>

              <CardContent className="space-y-4">
                {/* Modern Segmented Control */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-1 rounded-xl bg-emerald-50/90 p-1 border border-emerald-200/60">
                  {modeTabs.map((tab) => {
                    const active = mode === tab.id;
                    return (
                      <button
                        key={tab.id}
                        type="button"
                        onClick={() => switchMode(tab.id)}
                        className={`flex items-center justify-center gap-1.5 rounded-lg px-2.5 py-2 text-xs font-semibold transition-all cursor-pointer ${
                          active
                            ? "bg-emerald-700 text-white shadow-sm"
                            : "text-emerald-900/75 hover:text-emerald-950 hover:bg-white/60"
                        }`}
                      >
                        {tab.icon}
                        <span>{tab.label}</span>
                      </button>
                    );
                  })}
                </div>

                {mode === "official" && (
                  <Alert className="border-amber-300 bg-amber-50/90 text-amber-950 rounded-xl">
                    <AlertTriangle className="size-4 text-amber-700" />
                    <AlertTitle className="text-xs font-bold">{t.govNoticeTitle}</AlertTitle>
                    <AlertDescription className="text-xs leading-relaxed">
                      {t.govNoticeBody}
                    </AlertDescription>
                  </Alert>
                )}

                {(mode === "creator" || mode === "official") && (
                  <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-200 bg-amber-50/60 px-3.5 py-2 text-xs">
                    <span className="text-amber-950">
                      {mode === "creator" ? (
                        <>
                          Creator: <code className="font-semibold">creator</code> /{" "}
                          <code className="font-semibold">vitbhopal2026</code>
                        </>
                      ) : (
                        <>
                          Official: <code className="font-semibold">officer</code> /{" "}
                          <code className="font-semibold">ashta2026</code>
                        </>
                      )}
                    </span>
                    <Button type="button" size="sm" variant="outline" className="h-7 bg-white text-xs" onClick={fillDemo}>
                      {t.btnFillDemo}
                    </Button>
                  </div>
                )}

                <form onSubmit={handleSubmit} className="space-y-3.5">
                  {mode === "citizen_signup" && (
                    <div className="grid gap-3 sm:grid-cols-2">
                      <div className="space-y-1.5">
                        <Label htmlFor="auth-name" className="text-xs font-semibold text-emerald-950">
                          {t.labelFullName}
                        </Label>
                        <Input
                          id="auth-name"
                          className="h-10 rounded-lg bg-emerald-50/30 focus-visible:bg-white"
                          required
                          minLength={2}
                          value={fullName}
                          onChange={(e) => setFullName(e.target.value)}
                          placeholder="e.g. Sunita Sharma"
                        />
                      </div>
                      <div className="space-y-1.5">
                        <Label htmlFor="auth-phone" className="text-xs font-semibold text-emerald-950">
                          {t.labelPhone}
                        </Label>
                        <Input
                          id="auth-phone"
                          type="tel"
                          className="h-10 rounded-lg bg-emerald-50/30 focus-visible:bg-white"
                          value={phone}
                          onChange={(e) => setPhone(e.target.value)}
                          placeholder="10-digit number"
                        />
                      </div>
                    </div>
                  )}

                  <div className="space-y-1.5">
                    <Label htmlFor="auth-id" className="text-xs font-semibold text-emerald-950">
                      {t.labelIdentifier}
                    </Label>
                    <Input
                      id="auth-id"
                      className="h-10 rounded-lg bg-emerald-50/30 focus-visible:bg-white"
                      required
                      value={identifier}
                      onChange={(e) => setIdentifier(e.target.value)}
                      placeholder={idPlaceholder}
                    />
                  </div>

                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between">
                      <Label htmlFor="auth-pass" className="text-xs font-semibold text-emerald-950">
                        {t.labelPassword}
                      </Label>
                      {mode === "citizen_signup" && (
                        <span className="text-[11px] text-muted-foreground">Min. 4 characters</span>
                      )}
                    </div>
                    <div className="relative">
                      <Input
                        id="auth-pass"
                        type={showPassword ? "text" : "password"}
                        className="h-10 rounded-lg pr-10 bg-emerald-50/30 focus-visible:bg-white"
                        required
                        minLength={4}
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="••••••••"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword((s) => !s)}
                        aria-label={showPassword ? "Hide password" : "Show password"}
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-md p-1 text-muted-foreground hover:text-emerald-900 cursor-pointer"
                      >
                        {showPassword ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
                      </button>
                    </div>
                  </div>

                  {error && (
                    <Alert variant="destructive" className="rounded-xl">
                      <AlertDescription className="text-xs">{error}</AlertDescription>
                    </Alert>
                  )}

                  <Button
                    type="submit"
                    className="h-10 w-full rounded-xl bg-gradient-to-r from-emerald-700 to-teal-700 hover:from-emerald-800 hover:to-teal-800 text-white font-semibold shadow-md shadow-emerald-900/15 cursor-pointer"
                    disabled={busy}
                  >
                    <span>{busy ? "Please wait..." : ctaLabel}</span>
                    {!busy && <ArrowRight className="size-4 ml-1.5" />}
                  </Button>
                </form>
              </CardContent>
            </Card>
          </div>
        </div>
      </div>
    </section>
  );
}
