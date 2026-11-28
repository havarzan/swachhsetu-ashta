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
import type { DustbinRequest, PublicUser, RequestStatus } from "@/lib/types";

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
    <div className="space-y-5">
      <Alert className="border-amber-400 bg-amber-50 text-amber-950">
        <AlertTriangle className="size-4 text-amber-700" />
        <AlertTitle>{t.govNoticeTitle}</AlertTitle>
        <AlertDescription>{t.govNoticeBody}</AlertDescription>
      </Alert>

      <Card className="liquid-glass rounded-2xl">
        <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <CardTitle>{t.adminPanelTitle}</CardTitle>
            <CardDescription>
              Signed in as: {user.full_name} ({user.identifier})
            </CardDescription>
          </div>
          <div className="flex flex-wrap gap-2 no-print">
            <Button variant="secondary" size="sm" onClick={onExportCsv}>
              <Download className="size-4 mr-1" /> {t.btnExportCsv}
            </Button>
            <Button variant="outline" size="sm" onClick={() => window.print()}>
              <Printer className="size-4 mr-1" /> {t.btnPrint}
            </Button>
          </div>
        </CardHeader>

        <CardContent className="space-y-3">
          <h4 className="font-semibold text-sm">{t.manageReqTitle}</h4>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>ID</TableHead>
                <TableHead>Area &amp; Landmark</TableHead>
                <TableHead>Issue &amp; Bin</TableHead>
                <TableHead>Priority</TableHead>
                <TableHead>Municipal Decision</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {requests.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={5} className="text-center text-muted-foreground py-8">
                    No citizen requests submitted yet.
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
                        <div>{item.issue_type}</div>
                        <div className="text-muted-foreground">{item.dustbin_type}</div>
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
                            <SelectTrigger className="w-full"><SelectValue /></SelectTrigger>
                            <SelectContent>
                              <SelectItem value="pending">{t.stPending}</SelectItem>
                              <SelectItem value="under_review">{t.stReview}</SelectItem>
                              <SelectItem value="approved">{t.stApproved}</SelectItem>
                              <SelectItem value="installed">{t.stInstalled}</SelectItem>
                              <SelectItem value="rejected">{t.stRejected}</SelectItem>
                            </SelectContent>
                          </Select>
                          <Input
                            value={remarkVal}
                            onChange={(e) => setDraftRemark((prev) => ({ ...prev, [item.id]: e.target.value }))}
                            placeholder="Nagar Palika remark..."
                          />
                          <Button
                            size="sm"
                            className="w-full"
                            disabled={savingId === item.id}
                            onClick={() => saveDecision(item)}
                          >
                            {savingId === item.id ? "Saving..." : t.saveUpdate}
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  );
                })
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}
