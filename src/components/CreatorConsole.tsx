"use client";

import { useCallback, useEffect, useState } from "react";
import { Download, Eye, EyeOff, Trash2, UserPlus } from "lucide-react";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { TRANSLATIONS, type Lang } from "@/lib/i18n";
import type { DustbinRequest, PublicUser, RequestStatus, UserRole } from "@/lib/types";

interface CreatorConsoleProps {
  lang: Lang;
  token: string;
  currentUser: PublicUser;
  requests: DustbinRequest[];
  onRefresh: () => Promise<void>;
  onExportCsv: () => Promise<void>;
}

export function CreatorConsole({
  lang,
  token,
  currentUser,
  requests,
  onRefresh,
  onExportCsv,
}: CreatorConsoleProps) {
  const t = TRANSLATIONS[lang];
  const [users, setUsers] = useState<PublicUser[]>([]);
  const [newName, setNewName] = useState("");
  const [newId, setNewId] = useState("");
  const [newPass, setNewPass] = useState("");
  const [showPass, setShowPass] = useState(false);
  const [newRole, setNewRole] = useState<UserRole>("official");
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  const roleOptLabels: Record<UserRole, string> = {
    creator: t.roleCreatorOpt,
    official: t.roleOfficialOpt,
    citizen: t.roleCitizenOpt,
  };

  const roleBadges: Record<UserRole, string> = {
    creator: t.roleCreatorBadge,
    official: t.roleOfficialBadge,
    citizen: t.roleCitizenBadge,
  };

  const statusLabels: Record<RequestStatus, string> = {
    pending: t.stPending,
    under_review: t.stReview,
    approved: t.stApproved,
    installed: t.stInstalled,
    rejected: t.stRejected,
  };

  const loadUsers = useCallback(async () => {
    const res = await fetch("/api/creator/users", {
      headers: { Authorization: `Bearer ${token}` },
    });
    if (res.ok) {
      const data = await res.json();
      setUsers(data.users || []);
    }
  }, [token]);

  useEffect(() => {
    let active = true;
    fetch("/api/creator/users", {
      headers: { Authorization: `Bearer ${token}` },
    })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (active && data?.users) setUsers(data.users);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [token]);

  const handleCreateUser = async (e: React.FormEvent) => {
    e.preventDefault();
    setMsg(null);
    try {
      const res = await fetch("/api/creator/users", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          full_name: newName,
          identifier: newId,
          password: newPass,
          role: newRole,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed.");
      setMsg({ ok: true, text: `Account created: ${data.user.full_name}` });
      setNewName("");
      setNewId("");
      setNewPass("");
      setShowPass(false);
      await loadUsers();
    } catch (err) {
      setMsg({ ok: false, text: err instanceof Error ? err.message : "Failed." });
    }
  };

  const handleDeleteUser = async (uid: number) => {
    await fetch(`/api/creator/users/${uid}`, {
      method: "DELETE",
      headers: { Authorization: `Bearer ${token}` },
    });
    await loadUsers();
  };

  const handleDeleteRequest = async (reqId: number) => {
    if (!confirm("Delete this request from the database?")) return;
    await fetch(`/api/creator/requests/${reqId}`, {
      method: "DELETE",
      headers: { Authorization: `Bearer ${token}` },
    });
    await onRefresh();
  };

  return (
    <div className="space-y-5 min-w-0">
      <div className="grid gap-5 lg:grid-cols-2 items-start min-w-0">
        <Card className="liquid-glass rounded-2xl min-w-0">
          <CardHeader>
            <CardTitle>{t.addTeamTitle}</CardTitle>
            <CardDescription>{t.addTeamHint}</CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleCreateUser} className="space-y-3" autoComplete="off">
              <div className="space-y-1">
                <Label>{t.labelFullName}</Label>
                <Input required minLength={2} className="bg-white/80" value={newName} onChange={(e) => setNewName(e.target.value)} placeholder={t.phName} />
              </div>
              <div className="space-y-1">
                <Label>{t.labelIdentifier}</Label>
                <Input required minLength={3} className="bg-white/80" value={newId} onChange={(e) => setNewId(e.target.value)} placeholder={t.phIdOfficial} />
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-1">
                  <div className="flex items-center justify-between">
                    <Label>{t.labelPassword}</Label>
                    <span className="text-[11px] text-muted-foreground">{t.minCharsHint}</span>
                  </div>
                  <div className="relative">
                    <Input
                      type={showPass ? "text" : "password"}
                      autoComplete="new-password"
                      className="bg-white/80 pr-9"
                      required
                      minLength={4}
                      value={newPass}
                      onChange={(e) => setNewPass(e.target.value)}
                      placeholder="••••••••"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPass((s) => !s)}
                      aria-label={showPass ? t.hidePassLabel : t.showPassLabel}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded p-1 text-muted-foreground hover:text-emerald-900 cursor-pointer"
                    >
                      {showPass ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
                    </button>
                  </div>
                </div>
                <div className="space-y-1">
                  <Label>{t.labelRole}</Label>
                  <Select value={newRole} onValueChange={(v) => v && setNewRole(v as UserRole)}>
                    <SelectTrigger className="w-full bg-white/80">
                      <SelectValue>{roleOptLabels[newRole]}</SelectValue>
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="official">{t.roleOfficialOpt}</SelectItem>
                      <SelectItem value="citizen">{t.roleCitizenOpt}</SelectItem>
                      <SelectItem value="creator">{t.roleCreatorOpt}</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>
              {msg && (
                <Alert variant={msg.ok ? "default" : "destructive"}>
                  <AlertDescription>{msg.text}</AlertDescription>
                </Alert>
              )}
              <Button type="submit" className="w-full">
                <UserPlus className="size-4 mr-1" /> {t.btnCreateAcc}
              </Button>
            </form>
          </CardContent>
        </Card>

        <Card className="liquid-glass rounded-2xl min-w-0">
          <CardHeader>
            <CardTitle>{t.usersListTitle}</CardTitle>
          </CardHeader>
          <CardContent className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>{t.colUser}</TableHead>
                  <TableHead>{t.colRole}</TableHead>
                  <TableHead>{t.colAction}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {users.map((u) => (
                  <TableRow key={u.id}>
                    <TableCell>
                      <div className="font-semibold text-sm">{u.full_name}</div>
                      <div className="text-xs text-muted-foreground">{u.identifier}</div>
                    </TableCell>
                    <TableCell>
                      <Badge variant="secondary">{roleBadges[u.role] || u.role}</Badge>
                    </TableCell>
                    <TableCell>
                      {u.id === currentUser.id ? (
                        <span className="text-xs text-muted-foreground">{t.currentUserTag}</span>
                      ) : (
                        <Button size="sm" variant="outline" onClick={() => handleDeleteUser(u.id)}>
                          {t.btnRemove}
                        </Button>
                      )}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      </div>

      <Card className="liquid-glass rounded-2xl min-w-0">
        <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <CardTitle>{t.moderationTitle}</CardTitle>
            <CardDescription>{t.moderationHint}</CardDescription>
          </div>
          <Button variant="secondary" size="sm" onClick={onExportCsv}>
            <Download className="size-4 mr-1" /> {t.btnExportCsv}
          </Button>
        </CardHeader>
        <CardContent className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{t.colId}</TableHead>
                <TableHead>{t.colAreaLandmark}</TableHead>
                <TableHead>{t.colStatus}</TableHead>
                <TableHead>{t.colModeration}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {requests.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={4} className="text-center text-muted-foreground py-8">
                    {t.emptyModeration}
                  </TableCell>
                </TableRow>
              ) : (
                requests.map((item) => (
                  <TableRow key={item.id}>
                    <TableCell>
                      <div className="font-semibold">{item.tracking_code}</div>
                      <div className="text-xs text-muted-foreground">{item.citizen_name}</div>
                    </TableCell>
                    <TableCell>
                      <div className="font-semibold">{item.locality}</div>
                      <div className="text-xs text-muted-foreground">{item.landmark}</div>
                    </TableCell>
                    <TableCell>
                      <Badge variant="outline">{statusLabels[item.status] || item.status}</Badge>
                    </TableCell>
                    <TableCell>
                      <Button size="sm" variant="outline" onClick={() => handleDeleteRequest(item.id)}>
                        <Trash2 className="size-3.5 mr-1" /> {t.btnDeleteSpam}
                      </Button>
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}
