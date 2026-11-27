"use client";

import { useState } from "react";
import { AlertTriangle, Leaf, ShieldCheck, UserCheck, Users } from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { TRANSLATIONS, type Lang } from "@/lib/i18n";
import type { PublicUser, UserRole } from "@/lib/types";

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
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const switchMode = (next: AuthMode) => {
    setMode(next);
    setError("");
    setIdentifier("");
    setPassword("");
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

  return (
    <section className="mx-auto w-full max-w-6xl px-4 py-8">
      <div className="grid gap-6 lg:grid-cols-12 items-start">
        <div className="lg:col-span-6 space-y-4">
          <Badge className="bg-emerald-100 text-emerald-900 hover:bg-emerald-100 border border-emerald-300">
            {t.landingBadge}
          </Badge>
          <h2 className="text-3xl font-bold tracking-tight text-emerald-950 sm:text-4xl">
            {t.landingHeading}
          </h2>
          <p className="text-muted-foreground text-base">{t.landingDesc}</p>

          <div className="flex items-center gap-3.5 rounded-xl border border-emerald-200 bg-gradient-to-r from-emerald-50 to-lime-50 p-4 shadow-xs">
            <div className="flex size-11 shrink-0 items-center justify-center rounded-full bg-emerald-600 text-white">
              <Leaf className="size-5" />
            </div>
            <div>
              <p className="font-semibold text-emerald-950">{t.natureCallTitle}</p>
              <p className="text-sm text-emerald-800/85">{t.natureCallDesc}</p>
            </div>
          </div>

          <div className="space-y-3 pt-1">
            <Card className="border-l-4 border-l-emerald-600 shadow-xs">
              <CardContent className="pt-4 flex gap-3">
                <Users className="size-5 text-emerald-700 shrink-0 mt-0.5" />
                <div>
                  <p className="font-semibold text-sm">{t.cardCitizenTitle}</p>
                  <p className="text-xs text-muted-foreground mt-0.5">{t.cardCitizenDesc}</p>
                </div>
              </CardContent>
            </Card>
            <Card className="border-l-4 border-l-blue-600 shadow-xs">
              <CardContent className="pt-4 flex gap-3">
                <UserCheck className="size-5 text-blue-700 shrink-0 mt-0.5" />
                <div>
                  <p className="font-semibold text-sm">{t.cardCreatorTitle}</p>
                  <p className="text-xs text-muted-foreground mt-0.5">{t.cardCreatorDesc}</p>
                </div>
              </CardContent>
            </Card>
            <Card className="border-l-4 border-l-amber-600 shadow-xs">
              <CardContent className="pt-4 flex gap-3">
                <ShieldCheck className="size-5 text-amber-700 shrink-0 mt-0.5" />
                <div>
                  <p className="font-semibold text-sm">{t.cardOfficialTitle}</p>
                  <p className="text-xs text-muted-foreground mt-0.5">{t.cardOfficialDesc}</p>
                </div>
              </CardContent>
            </Card>
          </div>
        </div>

        <Card className="lg:col-span-6 shadow-md border-emerald-200/80">
          <CardHeader>
            <CardTitle>{t.authTitle}</CardTitle>
            <CardDescription>
              {mode === "citizen_signup"
                ? "Create a Citizen account with Request & Hotspot access."
                : mode === "citizen_login"
                ? "Sign in with your Citizen email, phone, or ID."
                : mode === "creator"
                ? "Team Creator login (Harsh Vardhan Singh, Anshu Pal & teammates)."
                : "Nagar Palika Official login for municipal dustbin approvals."}
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex flex-wrap gap-1.5">
              {(
                [
                  ["citizen_signup", t.roleCitizenNew],
                  ["citizen_login", t.roleCitizenLogin],
                  ["creator", t.roleCreatorLogin],
                  ["official", t.roleOfficialLogin],
                ] as const
              ).map(([m, label]) => (
                <Button
                  key={m}
                  type="button"
                  size="sm"
                  variant={mode === m ? "default" : "outline"}
                  onClick={() => switchMode(m)}
                >
                  {label}
                </Button>
              ))}
            </div>

            {mode === "official" && (
              <Alert className="border-amber-400 bg-amber-50 text-amber-950">
                <AlertTriangle className="size-4 text-amber-700" />
                <AlertTitle>{t.govNoticeTitle}</AlertTitle>
                <AlertDescription className="text-xs">{t.govNoticeBody}</AlertDescription>
              </Alert>
            )}

            {(mode === "creator" || mode === "official") && (
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-amber-300 bg-amber-50/70 px-3 py-2 text-xs">
                <span>
                  {mode === "creator" ? (
                    <>
                      Creator: <code>creator</code> / <code>vitbhopal2026</code>
                    </>
                  ) : (
                    <>
                      Official: <code>officer</code> / <code>ashta2026</code>
                    </>
                  )}
                </span>
                <Button type="button" size="sm" variant="outline" onClick={fillDemo}>
                  {t.btnFillDemo}
                </Button>
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-3">
              {mode === "citizen_signup" && (
                <>
                  <div className="space-y-1">
                    <Label htmlFor="auth-name">{t.labelFullName}</Label>
                    <Input
                      id="auth-name"
                      required
                      minLength={2}
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      placeholder="e.g. Sunita Sharma"
                    />
                  </div>
                  <div className="space-y-1">
                    <Label htmlFor="auth-phone">{t.labelPhone}</Label>
                    <Input
                      id="auth-phone"
                      type="tel"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder="10-digit number"
                    />
                  </div>
                </>
              )}

              <div className="space-y-1">
                <Label htmlFor="auth-id">{t.labelIdentifier}</Label>
                <Input
                  id="auth-id"
                  required
                  value={identifier}
                  onChange={(e) => setIdentifier(e.target.value)}
                  placeholder="e.g. sunita@ashta.in or creator"
                />
              </div>

              <div className="space-y-1">
                <Label htmlFor="auth-pass">{t.labelPassword}</Label>
                <Input
                  id="auth-pass"
                  type="password"
                  required
                  minLength={4}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                />
              </div>

              {error && (
                <Alert variant="destructive">
                  <AlertDescription>{error}</AlertDescription>
                </Alert>
              )}

              <Button type="submit" className="w-full" disabled={busy}>
                {busy ? "Please wait..." : t.btnContinue}
              </Button>
            </form>
          </CardContent>
        </Card>
      </div>
    </section>
  );
}
