"use client";

import { useState } from "react";
import { ExternalLink, MapPin, ThumbsUp } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { TRANSLATIONS, type Lang } from "@/lib/i18n";
import type { DustbinRequest } from "@/lib/types";

const ASHTA_CENTER = { lat: 23.0218, lng: 76.7219 };

interface HotspotsPortalProps {
  lang: Lang;
  token: string;
  requests: DustbinRequest[];
  statusFilter: string;
  searchQuery: string;
  onStatusChange: (s: string) => void;
  onSearchChange: (q: string) => void;
  onRefresh: () => Promise<void>;
}

export function HotspotsPortal({
  lang,
  token,
  requests,
  statusFilter,
  searchQuery,
  onStatusChange,
  onSearchChange,
  onRefresh,
}: HotspotsPortalProps) {
  const t = TRANSLATIONS[lang];
  const [mapMode, setMapMode] = useState<"m" | "k">("m");
  const [focused, setFocused] = useState<DustbinRequest | null>(null);
  const [votingId, setVotingId] = useState<number | null>(null);

  const activePin = focused || requests[0] || null;
  const lat = activePin ? activePin.latitude : ASHTA_CENTER.lat;
  const lng = activePin ? activePin.longitude : ASHTA_CENTER.lng;
  const label = activePin ? `${activePin.tracking_code} — ${activePin.locality}` : "Ashta, MP";

  const embedUrl = `https://maps.google.com/maps?q=${lat.toFixed(6)},${lng.toFixed(6)}&z=${activePin ? 16 : 14}&t=${mapMode}&output=embed`;
  const gUrl = `https://www.google.com/maps?q=${lat.toFixed(6)},${lng.toFixed(6)}`;
  const aUrl = `https://maps.apple.com/?ll=${lat.toFixed(6)},${lng.toFixed(6)}&q=${encodeURIComponent(label)}`;

  const handleVote = async (id: number) => {
    setVotingId(id);
    try {
      const res = await fetch(`/api/requests/${id}/upvote`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: "{}",
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Could not support.");
      await onRefresh();
    } catch (err) {
      alert(err instanceof Error ? err.message : "Could not vote.");
    } finally {
      setVotingId(null);
    }
  };

  return (
    <div className="space-y-5">
      <Card>
        <CardHeader className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
          <div>
            <CardTitle>{t.hotspotTitle}</CardTitle>
            <CardDescription>{t.hotspotHint}</CardDescription>
          </div>
          <div className="flex flex-wrap gap-2">
            <Select value={statusFilter || "all"} onValueChange={(v) => onStatusChange(v === "all" || !v ? "" : v)}>
              <SelectTrigger className="w-44"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">{t.allStatuses}</SelectItem>
                <SelectItem value="pending">{t.stPending}</SelectItem>
                <SelectItem value="under_review">{t.stReview}</SelectItem>
                <SelectItem value="approved">{t.stApproved}</SelectItem>
                <SelectItem value="installed">{t.stInstalled}</SelectItem>
                <SelectItem value="rejected">{t.stRejected}</SelectItem>
              </SelectContent>
            </Select>
            <Input
              type="search"
              className="w-56"
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder="Search area, landmark or ID..."
            />
          </div>
        </CardHeader>

        <CardContent className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <Button size="sm" variant={mapMode === "m" ? "default" : "outline"} onClick={() => setMapMode("m")}>
                {t.mapGoogleRoad}
              </Button>
              <Button size="sm" variant={mapMode === "k" ? "default" : "outline"} onClick={() => setMapMode("k")}>
                {t.mapGoogleSat}
              </Button>
              <span className="text-xs text-muted-foreground">{label}</span>
            </div>
            <div className="flex gap-1.5">
              <a href={gUrl} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 rounded-md border px-2.5 py-1 text-xs font-medium hover:bg-muted">
                {t.openGoogle} <ExternalLink className="size-3" />
              </a>
              <a href={aUrl} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 rounded-md border px-2.5 py-1 text-xs font-medium hover:bg-muted">
                {t.openApple} <ExternalLink className="size-3" />
              </a>
            </div>
          </div>

          <iframe
            src={embedUrl}
            title="Ashta Hotspots Google Map"
            className="h-96 w-full rounded-lg border"
            loading="lazy"
            referrerPolicy="no-referrer-when-downgrade"
          />
        </CardContent>
      </Card>

      {requests.length === 0 ? (
        <Card>
          <CardContent className="py-8 text-center text-sm text-muted-foreground">
            No dustbin requests submitted yet.
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {requests.map((item) => (
            <Card key={item.id} className="flex flex-col">
              <CardHeader className="pb-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-bold text-sm">{item.tracking_code}</span>
                  <Badge variant={item.status === "installed" ? "default" : "secondary"}>{item.status}</Badge>
                </div>
                <CardTitle className="text-base">{item.locality}</CardTitle>
                <CardDescription>{item.landmark}</CardDescription>
              </CardHeader>
              <CardContent className="flex-1 flex flex-col gap-3 text-sm">
                <p>{item.description}</p>
                {item.photo_data && (
                  /* eslint-disable-next-line @next/next/no-img-element */
                  <img src={item.photo_data} alt="Dump site" className="h-36 w-full rounded-md object-cover border" />
                )}
                <div className="flex flex-wrap gap-1.5">
                  <Button size="sm" variant="outline" onClick={() => setFocused(item)}>
                    <MapPin className="size-3.5 mr-1" /> {t.viewOnMapBtn}
                  </Button>
                  <a
                    href={`https://www.google.com/maps?q=${item.latitude},${item.longitude}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 rounded-md border px-2 py-1 text-xs hover:bg-muted"
                  >
                    Google Maps ↗
                  </a>
                  <a
                    href={`https://maps.apple.com/?ll=${item.latitude},${item.longitude}&q=${encodeURIComponent(item.landmark)}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 rounded-md border px-2 py-1 text-xs hover:bg-muted"
                  >
                    Apple Maps ↗
                  </a>
                </div>
                {item.admin_remark && (
                  <p className="text-xs text-muted-foreground">
                    <strong>Nagar Palika:</strong> {item.admin_remark}
                  </p>
                )}
                <div className="mt-auto pt-2 border-t flex items-center justify-between">
                  <span className="text-xs text-muted-foreground">
                    {t.priorityLabel}: <strong>{item.priority_score}</strong>
                  </span>
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={votingId === item.id}
                    onClick={() => handleVote(item.id)}
                  >
                    <ThumbsUp className="size-3.5 mr-1" /> {t.supportBtn} ({item.upvotes})
                  </Button>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
