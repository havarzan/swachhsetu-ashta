"use client";

import { useState } from "react";
import { ArrowDown, ArrowLeft, ArrowRight, ArrowUp, Crosshair, ExternalLink, MapPin, Search } from "lucide-react";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { TRANSLATIONS, type Lang } from "@/lib/i18n";
import type { BinType, DustbinRequest, IssueType, PublicUser, SeverityLevel } from "@/lib/types";

const ASHTA_CENTER = { lat: 23.0218, lng: 76.7219 };

function parseMapLink(raw: string): { lat: number; lng: number } | null {
  const patterns = [
    /@(-?\d+\.\d+),\s*(-?\d+\.\d+)/,
    /[?&](?:q|ll|query|center)=(-?\d+\.\d+),\s*(-?\d+\.\d+)/,
    /(-?\d{1,2}\.\d+),\s*(-?\d{1,3}\.\d+)/,
  ];
  for (const pat of patterns) {
    const m = raw.trim().match(pat);
    if (m) {
      const lat = Number(m[1]);
      const lng = Number(m[2]);
      if (lat >= -90 && lat <= 90 && lng >= -180 && lng <= 180) return { lat, lng };
    }
  }
  return null;
}

function compressImage(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      const img = new Image();
      img.onload = () => {
        const maxDim = 640;
        const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
        const canvas = document.createElement("canvas");
        canvas.width = Math.round(img.width * scale);
        canvas.height = Math.round(img.height * scale);
        const ctx = canvas.getContext("2d");
        ctx?.drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL("image/jpeg", 0.72));
      };
      img.onerror = reject;
      img.src = String(e.target?.result || "");
    };
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

interface CitizenPortalProps {
  lang: Lang;
  token: string;
  user: PublicUser;
  onCreated: () => Promise<void>;
}

export function CitizenPortal({ lang, token, user, onCreated }: CitizenPortalProps) {
  const t = TRANSLATIONS[lang];

  const [citizenName, setCitizenName] = useState(user.full_name);
  const [phone, setPhone] = useState(user.phone || "");
  const [locality, setLocality] = useState("");
  const [landmark, setLandmark] = useState("");
  const [issueType, setIssueType] = useState<IssueType>("open_dump");
  const [dustbinType, setDustbinType] = useState<BinType>("community_large");
  const [severity, setSeverity] = useState<SeverityLevel>("medium");
  const [description, setDescription] = useState("");
  const [photoData, setPhotoData] = useState("");
  const [lat, setLat] = useState(ASHTA_CENTER.lat);
  const [lng, setLng] = useState(ASHTA_CENTER.lng);

  const [mapMode, setMapMode] = useState<"m" | "k">("m");
  const [nudgeStep, setNudgeStep] = useState("0.001");
  const [mapLink, setMapLink] = useState("");
  const [linkMsg, setLinkMsg] = useState("");

  const [submitting, setSubmitting] = useState(false);
  const [submitOk, setSubmitOk] = useState("");
  const [submitErr, setSubmitErr] = useState("");

  const [trackCode, setTrackCode] = useState("");
  const [tracked, setTracked] = useState<DustbinRequest | null>(null);
  const [trackErr, setTrackErr] = useState("");

  const nudge = (dLat: number, dLng: number) => {
    const step = Number(nudgeStep) || 0.001;
    setLat((prev) => Number((prev + dLat * step).toFixed(6)));
    setLng((prev) => Number((prev + dLng * step).toFixed(6)));
  };

  const applyLink = () => {
    const parsed = parseMapLink(mapLink);
    if (!parsed) {
      setLinkMsg("Could not extract coordinates from that link.");
      return;
    }
    setLat(Number(parsed.lat.toFixed(6)));
    setLng(Number(parsed.lng.toFixed(6)));
    setLinkMsg(`Pin moved to ${parsed.lat.toFixed(6)}, ${parsed.lng.toFixed(6)}`);
  };

  const useGps = () => {
    if (!navigator.geolocation) {
      setLinkMsg("Geolocation is not supported in this browser.");
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLat(Number(pos.coords.latitude.toFixed(6)));
        setLng(Number(pos.coords.longitude.toFixed(6)));
        setLinkMsg("Pin updated from your GPS location.");
      },
      () => setLinkMsg("Could not read GPS. Use the arrow pad or paste a Maps link.")
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitOk("");
    setSubmitErr("");
    setSubmitting(true);
    try {
      const res = await fetch("/api/requests", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          citizen_name: citizenName,
          phone,
          locality,
          landmark,
          issue_type: issueType,
          dustbin_type: dustbinType,
          severity,
          description,
          latitude: lat,
          longitude: lng,
          photo_data: photoData,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Could not submit request.");
      setSubmitOk(`Submitted! Tracking ID: ${data.tracking_code}`);
      setTrackCode(data.tracking_code);
      setLocality("");
      setLandmark("");
      setDescription("");
      setPhotoData("");
      await onCreated();
    } catch (err) {
      setSubmitErr(err instanceof Error ? err.message : "Failed to submit.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleTrack = async (e: React.FormEvent) => {
    e.preventDefault();
    setTrackErr("");
    setTracked(null);
    if (!trackCode.trim()) return;
    try {
      const res = await fetch(`/api/requests/${encodeURIComponent(trackCode.trim())}`);
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Tracking code not found.");
      setTracked(data);
    } catch (err) {
      setTrackErr(err instanceof Error ? err.message : "Not found.");
    }
  };

  const embedUrl = `https://maps.google.com/maps?q=${lat.toFixed(6)},${lng.toFixed(6)}&z=16&t=${mapMode}&output=embed`;
  const gMapsUrl = `https://www.google.com/maps?q=${lat.toFixed(6)},${lng.toFixed(6)}`;
  const aMapsUrl = `https://maps.apple.com/?ll=${lat.toFixed(6)},${lng.toFixed(6)}&q=Ashta+Dump+Site`;

  return (
    <div className="grid gap-5 lg:grid-cols-12 items-start">
      <Card className="lg:col-span-6">
        <CardHeader>
          <CardTitle>{t.formTitle}</CardTitle>
          <CardDescription>{t.formHint}</CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1">
                <Label>{t.labelName}</Label>
                <Input required minLength={2} value={citizenName} onChange={(e) => setCitizenName(e.target.value)} />
              </div>
              <div className="space-y-1">
                <Label>{t.labelPhone}</Label>
                <Input type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="10-digit number" />
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1">
                <Label>{t.labelLocality}</Label>
                <Input required minLength={2} value={locality} onChange={(e) => setLocality(e.target.value)} placeholder="e.g. Bus Stand, Kannod Road" />
              </div>
              <div className="space-y-1">
                <Label>{t.labelLandmark}</Label>
                <Input required minLength={3} value={landmark} onChange={(e) => setLandmark(e.target.value)} placeholder="e.g. Near Sabzi Mandi Gate" />
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1">
                <Label>{t.labelIssue}</Label>
                <Select value={issueType} onValueChange={(v) => v && setIssueType(v as IssueType)}>
                  <SelectTrigger className="w-full"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="open_dump">{t.issueOpenDump}</SelectItem>
                    <SelectItem value="no_dustbin">{t.issueNoBin}</SelectItem>
                    <SelectItem value="overflowing_bin">{t.issueOverflow}</SelectItem>
                    <SelectItem value="damaged_bin">{t.issueDamaged}</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1">
                <Label>{t.labelBinType}</Label>
                <Select value={dustbinType} onValueChange={(v) => v && setDustbinType(v as BinType)}>
                  <SelectTrigger className="w-full"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="community_large">{t.binCommunity}</SelectItem>
                    <SelectItem value="twin_bin">{t.binTwin}</SelectItem>
                    <SelectItem value="metal_pole">{t.binPole}</SelectItem>
                    <SelectItem value="compost_bin">{t.binCompost}</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1">
                <Label>{t.labelSeverity}</Label>
                <Select value={severity} onValueChange={(v) => v && setSeverity(v as SeverityLevel)}>
                  <SelectTrigger className="w-full"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="high">{t.sevHigh}</SelectItem>
                    <SelectItem value="medium">{t.sevMedium}</SelectItem>
                    <SelectItem value="low">{t.sevLow}</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1">
                <Label>{t.labelPhoto}</Label>
                <Input
                  type="file"
                  accept="image/*"
                  onChange={async (e) => {
                    const file = e.target.files?.[0];
                    if (file) setPhotoData(await compressImage(file));
                  }}
                />
              </div>
            </div>

            {photoData && (
              <div className="flex items-center gap-3">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={photoData} alt="Preview" className="h-16 w-24 rounded-md object-cover border" />
                <Button type="button" size="sm" variant="outline" onClick={() => setPhotoData("")}>
                  Remove
                </Button>
              </div>
            )}

            <div className="space-y-1">
              <Label>{t.labelDesc}</Label>
              <Textarea
                rows={3}
                required
                minLength={8}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Describe trash accumulation, stray cattle hazard, or footfall..."
              />
            </div>

            <div className="flex flex-wrap items-end justify-between gap-2 rounded-lg border border-dashed bg-muted/40 p-3">
              <div className="space-y-1">
                <Label className="text-xs">{t.labelLocation}</Label>
                <div className="flex gap-2">
                  <Input
                    type="number"
                    step="0.000001"
                    className="w-32 bg-white"
                    value={lat}
                    onChange={(e) => setLat(Number(e.target.value))}
                  />
                  <Input
                    type="number"
                    step="0.000001"
                    className="w-32 bg-white"
                    value={lng}
                    onChange={(e) => setLng(Number(e.target.value))}
                  />
                </div>
              </div>
              <Button type="button" variant="outline" size="sm" onClick={useGps}>
                <MapPin className="size-4 mr-1" /> {t.btnGps}
              </Button>
            </div>

            {submitOk && (
              <Alert className="border-emerald-300 bg-emerald-50 text-emerald-950">
                <AlertDescription className="font-medium">{submitOk}</AlertDescription>
              </Alert>
            )}
            {submitErr && (
              <Alert variant="destructive">
                <AlertDescription>{submitErr}</AlertDescription>
              </Alert>
            )}

            <Button type="submit" className="w-full" disabled={submitting}>
              {submitting ? "Submitting..." : t.btnSubmit}
            </Button>
          </form>
        </CardContent>
      </Card>

      <div className="lg:col-span-6 space-y-5">
        <Card>
          <CardHeader>
            <CardTitle>{t.pinMapTitle}</CardTitle>
            <CardDescription>{t.pinMapHint}</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex gap-1.5">
                <Button size="sm" variant={mapMode === "m" ? "default" : "outline"} onClick={() => setMapMode("m")}>
                  {t.mapGoogleRoad}
                </Button>
                <Button size="sm" variant={mapMode === "k" ? "default" : "outline"} onClick={() => setMapMode("k")}>
                  {t.mapGoogleSat}
                </Button>
              </div>
              <div className="flex gap-1.5">
                <a href={gMapsUrl} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 rounded-md border px-2.5 py-1 text-xs font-medium hover:bg-muted">
                  {t.openGoogle} <ExternalLink className="size-3" />
                </a>
                <a href={aMapsUrl} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 rounded-md border px-2.5 py-1 text-xs font-medium hover:bg-muted">
                  {t.openApple} <ExternalLink className="size-3" />
                </a>
              </div>
            </div>

            <iframe
              src={embedUrl}
              title="Google Maps Ashta Pin Picker"
              className="h-72 w-full rounded-lg border"
              loading="lazy"
              referrerPolicy="no-referrer-when-downgrade"
            />

            <div className="rounded-lg border bg-muted/40 p-3 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <span className="text-sm font-semibold">{t.movePinTitle}</span>
                <Select value={nudgeStep} onValueChange={(v) => v && setNudgeStep(v)}>
                  <SelectTrigger className="w-36 bg-white"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="0.00025">{t.stepFine}</SelectItem>
                    <SelectItem value="0.001">{t.stepStreet}</SelectItem>
                    <SelectItem value="0.003">{t.stepArea}</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="grid gap-3 sm:grid-cols-[auto_1fr] items-center">
                <div className="grid grid-cols-3 gap-1 w-32">
                  <span />
                  <Button type="button" size="sm" variant="outline" onClick={() => nudge(1, 0)} title="North">
                    <ArrowUp className="size-3.5" />
                  </Button>
                  <span />
                  <Button type="button" size="sm" variant="outline" onClick={() => nudge(0, -1)} title="West">
                    <ArrowLeft className="size-3.5" />
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => {
                      setLat(ASHTA_CENTER.lat);
                      setLng(ASHTA_CENTER.lng);
                    }}
                    title="Reset Ashta Center"
                  >
                    <Crosshair className="size-3.5" />
                  </Button>
                  <Button type="button" size="sm" variant="outline" onClick={() => nudge(0, 1)} title="East">
                    <ArrowRight className="size-3.5" />
                  </Button>
                  <span />
                  <Button type="button" size="sm" variant="outline" onClick={() => nudge(-1, 0)} title="South">
                    <ArrowDown className="size-3.5" />
                  </Button>
                  <span />
                </div>

                <div className="space-y-1">
                  <Label className="text-xs">{t.pasteLinkLabel}</Label>
                  <div className="flex gap-1.5">
                    <Input
                      className="bg-white text-xs"
                      value={mapLink}
                      onChange={(e) => setMapLink(e.target.value)}
                      placeholder="https://maps.google.com/?q=23.0219,76.7215"
                    />
                    <Button type="button" size="sm" variant="secondary" onClick={applyLink}>
                      {t.btnApplyLink}
                    </Button>
                  </div>
                  {linkMsg && <p className="text-xs text-muted-foreground">{linkMsg}</p>}
                </div>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>{t.trackTitle}</CardTitle>
            <CardDescription>{t.trackHint}</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            <form onSubmit={handleTrack} className="flex gap-2">
              <Input value={trackCode} onChange={(e) => setTrackCode(e.target.value)} placeholder="ASHTA-2026-1001" required />
              <Button type="submit" variant="secondary">
                <Search className="size-4 mr-1" /> {t.btnTrack}
              </Button>
            </form>

            {trackErr && (
              <Alert variant="destructive">
                <AlertDescription>{trackErr}</AlertDescription>
              </Alert>
            )}

            {tracked && (
              <div className="rounded-lg border bg-muted/30 p-3 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-sm">{tracked.tracking_code}</span>
                  <Badge>{tracked.status}</Badge>
                </div>
                <p className="text-xs text-muted-foreground">
                  {tracked.locality} — {tracked.landmark}
                </p>
                <div className="border-l-2 border-emerald-600 pl-3 space-y-2">
                  {(tracked.history || []).map((h, i) => (
                    <div key={i} className="text-xs">
                      <span className="font-semibold uppercase">{h.new_status}</span>{" "}
                      <span className="text-muted-foreground">({h.changed_at})</span>
                      <p>{h.remark}</p>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
