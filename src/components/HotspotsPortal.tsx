"use client";

import { useState } from "react";
import { Flame, MapPin, ThumbsUp } from "lucide-react";
import { AshtaMap } from "@/components/AshtaMap";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { TRANSLATIONS, type Lang } from "@/lib/i18n";
import type { DustbinRequest, RequestStatus } from "@/lib/types";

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
  const [mapStyle, setMapStyle] = useState<"street" | "satellite">("street");
  const [showHeatmap, setShowHeatmap] = useState(true);
  const [focused, setFocused] = useState<DustbinRequest | null>(null);
  const [votingId, setVotingId] = useState<number | null>(null);

  const statusLabels: Record<string, string> = {
    all: t.allStatuses,
    pending: t.stPending,
    under_review: t.stReview,
    approved: t.stApproved,
    installed: t.stInstalled,
    rejected: t.stRejected,
  };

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

  const currentStatusKey = (statusFilter || "all") as RequestStatus | "all";

  return (
    <div className="space-y-5 min-w-0">
      <Card className="liquid-glass rounded-2xl min-w-0">
        <CardHeader className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
          <div>
            <CardTitle>{t.hotspotTitle}</CardTitle>
            <CardDescription>{t.hotspotHint}</CardDescription>
          </div>
          <div className="flex flex-wrap gap-2">
            <Select value={currentStatusKey} onValueChange={(v) => onStatusChange(v === "all" || !v ? "" : v)}>
              <SelectTrigger className="w-44 bg-white/85">
                <SelectValue>{statusLabels[currentStatusKey]}</SelectValue>
              </SelectTrigger>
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
              className="w-full sm:w-56 bg-white/85"
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder={t.phSearch}
            />
          </div>
        </CardHeader>

        <CardContent className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <div className="flex gap-1 rounded-xl bg-white/70 p-1 border border-white/80">
                <Button size="sm" variant={mapStyle === "street" ? "default" : "ghost"} onClick={() => setMapStyle("street")}>
                  {t.mapStreet}
                </Button>
                <Button size="sm" variant={mapStyle === "satellite" ? "default" : "ghost"} onClick={() => setMapStyle("satellite")}>
                  {t.mapSat}
                </Button>
              </div>
              <Button
                size="sm"
                variant={showHeatmap ? "destructive" : "outline"}
                className={showHeatmap ? "" : "bg-white/80"}
                onClick={() => setShowHeatmap((s) => !s)}
              >
                <Flame className="size-3.5 mr-1" />
                {showHeatmap ? t.heatmapOn : t.heatmapOff}
              </Button>
            </div>

            <div className="flex flex-wrap items-center gap-3 text-xs font-medium text-emerald-950/80">
              <span className="inline-flex items-center gap-1.5">
                <span className="size-2.5 rounded-full bg-red-500" /> {t.stPending}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="size-2.5 rounded-full bg-amber-500" /> {t.stReview}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="size-2.5 rounded-full bg-blue-500" /> {t.stApproved}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="size-2.5 rounded-full bg-green-600" /> {t.stInstalled}
              </span>
            </div>
          </div>

          <AshtaMap
            mode="hotspots"
            mapStyle={mapStyle}
            heightClass="h-[360px] sm:h-[420px]"
            requests={requests}
            showHeatmap={showHeatmap}
            focusedRequest={focused}
          />
        </CardContent>
      </Card>

      {requests.length === 0 ? (
        <Card className="liquid-glass rounded-2xl">
          <CardContent className="py-8 text-center text-sm text-muted-foreground">
            {t.emptyRequests}
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {requests.map((item) => (
            <Card key={item.id} className="liquid-card rounded-2xl flex flex-col">
              <CardHeader className="pb-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-bold text-sm">{item.tracking_code}</span>
                  <Badge variant={item.status === "installed" ? "default" : "secondary"}>
                    {statusLabels[item.status] || item.status}
                  </Badge>
                </div>
                <CardTitle className="text-base">{item.locality}</CardTitle>
                <CardDescription>{item.landmark}</CardDescription>
              </CardHeader>
              <CardContent className="flex-1 flex flex-col gap-3 text-sm">
                <p>{item.description}</p>
                {item.photo_data && (
                  /* eslint-disable-next-line @next/next/no-img-element */
                  <img src={item.photo_data} alt="Dump site" className="h-36 w-full rounded-xl object-cover border" />
                )}
                <div className="flex flex-wrap gap-1.5">
                  <Button size="sm" variant="outline" className="bg-white/80" onClick={() => setFocused(item)}>
                    <MapPin className="size-3.5 mr-1" /> {t.viewOnMapBtn}
                  </Button>
                  <a
                    href={`https://www.google.com/maps?q=${item.latitude},${item.longitude}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 rounded-lg border bg-white/80 px-2 py-1 text-xs hover:bg-white"
                  >
                    Google Maps ↗
                  </a>
                  <a
                    href={`https://maps.apple.com/?ll=${item.latitude},${item.longitude}&q=${encodeURIComponent(item.landmark)}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 rounded-lg border bg-white/80 px-2 py-1 text-xs hover:bg-white"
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
                    className="bg-white/85"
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
