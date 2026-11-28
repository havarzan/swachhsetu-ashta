"use client";

import { useState } from "react";
import { AlertTriangle, Download, Printer } from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { TRANSLATIONS, type Lang } from "@/lib/i18n";
import type { BinType, DustbinRequest, IssueType, PublicUser, RequestStatus } from "@/lib/types";

interface OfficialPortalProps {
  lang: Lang;
  token: string;
  user: PublicUser;
  requests: DustbinRequest[];
  onRefresh: () => Promise<void>;
  onExportCsv: () => Promise<void>;
}

export function OfficialPortal({
  lang,
  token,
  user,
  requests,
  onRefresh,
  onExportCsv,
}: OfficialPortalProps) {
  const t = TRANSLATIONS[lang];
  const [draftStatus, setDraftStatus] = useState<Record<number, RequestStatus>>({});
  const [draftRemark, setDraftRemark] = useState<Record<number, string>>({});
  const [savingId, setSavingId] = useState<number | null>(null);

  const statusLabels: Record<RequestStatus, string> = {
    pending: t.stPending,
    under_review: t.stReview,
    approved: t.stApproved,
    installed: t.stInstalled,
    rejected: t.stRejected,
  };
  const issueLabels: Record<IssueType, string> = {
    open_dump: t.issueOpenDump,
    no_dustbin: t.issueNoBin,
    overflowing_bin: t.issueOverflow,
    damaged_bin: t.issueDamaged,
  };
  const binLabels: Record<BinType, string> = {
    community_large: t.binCommunity,
    twin_bin: t.binTwin,
    metal_pole: t.binPole,
    compost_bin: t.binCompost,
  };

  const saveDecision = async (item: DustbinRequest) => {
    setSavingId(item.id);
    try {
      const res = await fetch(`/api/official/requests/${item.id}`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          status: draftStatus[item.id] ?? item.status,
          admin_remark: draftRemark[item.id] ?? item.admin_remark,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Update failed.");
      await onRefresh();
    } catch (err) {
      alert(err instanceof Error ? err.message : "Failed to update.");
    } finally {
      setSavingId(null);
    }
  };

  return (
    <div className="space-y-5 min-w-0">
      <Alert className="border-amber-400 bg-amber-50/95 text-amber-950 rounded-2xl w-full">
        <AlertTriangle className="size-4 text-amber-700 shrink-0" />
        <AlertTitle className="break-words">{t.govNoticeTitle}</AlertTitle>
        <AlertDescription className="break-words text-xs sm:text-sm">
          {t.govNoticeBody}
        </AlertDescription>
      </Alert>

      <Card className="liquid-glass rounded-2xl min-w-0">
        <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="min-w-0">
            <CardTitle>{t.adminPanelTitle}</CardTitle>
            <CardDescription className="truncate">
              {t.signedInAs}: {user.full_name} ({user.identifier})
            </CardDescription>
          </div>
          <div className="flex flex-wrap gap-2 no-print">
            <Button variant="secondary" size="sm" onClick={onExportCsv}>
              <Download className="size-4 mr-1" /> {t.btnExportCsv}
            </Button>
            <Button variant="outline" size="sm" className="bg-white/80" onClick={() => window.print()}>
              <Printer className="size-4 mr-1" /> {t.btnPrint}
            </Button>
          </div>
        </CardHeader>

        <CardContent className="space-y-3 min-w-0">
          <h4 className="font-semibold text-sm">{t.manageReqTitle}</h4>
          <div className="w-full overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>{t.colId}</TableHead>
                  <TableHead>{t.colAreaLandmark}</TableHead>
                  <TableHead>{t.colIssueBin}</TableHead>
                  <TableHead>{t.colPriority}</TableHead>
                  <TableHead>{t.colDecision}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {requests.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={5} className="text-center text-muted-foreground py-8">
                      {t.emptyRequests}
                    </TableCell>
                  </TableRow>
                ) : (
                  requests.map((item) => {
                    const statusVal = draftStatus[item.id] ?? item.status;
                    const remarkVal = draftRemark[item.id] ?? item.admin_remark;
                    return (
                      <TableRow key={item.id}>
                        <TableCell className="align-top">
                          <div className="font-bold">{item.tracking_code}</div>
                          <div className="text-xs text-muted-foreground">{item.citizen_name}</div>
                          <div className="text-xs text-muted-foreground">{item.phone}</div>
                        </TableCell>
                        <TableCell className="align-top">
                          <div className="font-semibold">{item.locality}</div>
                          <div className="text-xs">{item.landmark}</div>
                          <div className="text-xs text-muted-foreground">
                            {item.latitude}, {item.longitude}
                          </div>
                          <div className="text-xs mt-1 space-x-2">
                            <a href={`https://www.google.com/maps?q=${item.latitude},${item.longitude}`} target="_blank" rel="noopener noreferrer" className="underline">
                              Google Maps ↗
                            </a>
                            <a href={`https://maps.apple.com/?ll=${item.latitude},${item.longitude}`} target="_blank" rel="noopener noreferrer" className="underline">
                              Apple Maps ↗
                            </a>
                          </div>
                          {item.photo_data && (
                            /* eslint-disable-next-line @next/next/no-img-element */
                            <img src={item.photo_data} alt="Site" className="mt-2 h-14 w-20 rounded object-cover border" />
                          )}
                        </TableCell>
                        <TableCell className="align-top text-xs">
                          <div>{issueLabels[item.issue_type] || item.issue_type}</div>
                          <div className="text-muted-foreground">{binLabels[item.dustbin_type] || item.dustbin_type}</div>
                        </TableCell>
                        <TableCell className="align-top">
                          <div className="font-bold">{item.priority_score}</div>
                          <div className="text-xs text-muted-foreground">Votes: {item.upvotes}</div>
                        </TableCell>
                        <TableCell className="align-top">
                          <div className="space-y-2 min-w-52">
                            <Select
                              value={statusVal}
                              onValueChange={(v) => v && setDraftStatus((prev) => ({ ...prev, [item.id]: v as RequestStatus }))}
                            >
                              <SelectTrigger className="w-full bg-white/85">
                                <SelectValue>{statusLabels[statusVal]}</SelectValue>
                              </SelectTrigger>
                              <SelectContent>
                                <SelectItem value="pending">{t.stPending}</SelectItem>
                                <SelectItem value="under_review">{t.stReview}</SelectItem>
                                <SelectItem value="approved">{t.stApproved}</SelectItem>
                                <SelectItem value="installed">{t.stInstalled}</SelectItem>
                                <SelectItem value="rejected">{t.stRejected}</SelectItem>
                              </SelectContent>
                            </Select>
                            <Input
                              className="bg-white/85"
                              value={remarkVal}
                              onChange={(e) => setDraftRemark((prev) => ({ ...prev, [item.id]: e.target.value }))}
                              placeholder={t.phRemark}
                            />
                            <Button
                              size="sm"
                              className="w-full"
                              disabled={savingId === item.id}
                              onClick={() => saveDecision(item)}
                            >
                              {savingId === item.id ? "..." : t.saveUpdate}
                            </Button>
                          </div>
                        </TableCell>
                      </TableRow>
                    );
                  })
                )}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
