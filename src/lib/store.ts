import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { neon } from "@neondatabase/serverless";
import type {
  BinType,
  DustbinRequest,
  IssueType,
  PublicUser,
  RequestStatus,
  SeverityLevel,
  StatusHistoryItem,
  SummaryStats,
  UserRole,
} from "./types";

const VALID_ROLES: UserRole[] = ["citizen", "creator", "official"];
const VALID_STATUSES: RequestStatus[] = ["pending", "under_review", "approved", "installed", "rejected"];
const VALID_ISSUES: IssueType[] = ["no_dustbin", "open_dump", "overflowing_bin", "damaged_bin"];
const VALID_SEVERITIES: SeverityLevel[] = ["high", "medium", "low"];
const VALID_BINS: BinType[] = ["twin_bin", "community_large", "metal_pole", "compost_bin"];

const DEFAULT_CREATOR_PASS = process.env.SWACHH_CREATOR_PASS || "vitbhopal2026";
const DEFAULT_OFFICIAL_PASS = process.env.SWACHH_OFFICER_PASS || "ashta2026";

interface StoredUser extends PublicUser {
  password_hash: string;
}

interface StoredRequest {
  id: number;
  tracking_code: string;
  user_id: number | null;
  citizen_name: string;
  phone: string;
  locality: string;
  landmark: string;
  latitude: number;
  longitude: number;
  issue_type: IssueType;
  severity: SeverityLevel;
  dustbin_type: BinType;
  description: string;
  photo_data: string;
  upvotes: number;
  status: RequestStatus;
  admin_remark: string;
  created_at: string;
  updated_at: string;
}

interface LocalDbState {
  nextUserId: number;
  nextReqId: number;
  users: StoredUser[];
  sessions: { token: string; user_id: number; created_at: string }[];
  requests: StoredRequest[];
  votes: { request_id: number; user_id: number }[];
  history: (StatusHistoryItem & { id: number; request_id: number })[];
}

function getPgUrl(): string {
  return process.env.DATABASE_URL || process.env.POSTGRES_URL || "";
}

export function getStorageMode(): "neon-postgres" | "local-json" {
  return getPgUrl() ? "neon-postgres" : "local-json";
}

function hashPassword(password: string, existingSalt?: string): string {
  const salt = existingSalt || crypto.randomBytes(16).toString("hex");
  const digest = crypto.pbkdf2Sync(password, salt, 100_000, 32, "sha256").toString("hex");
  return `${salt}$${digest}`;
}

function verifyPassword(password: string, storedHash: string): boolean {
  const parts = storedHash.split("$");
  if (parts.length !== 2) return false;
  const [salt, expected] = parts;
  const candidate = crypto.pbkdf2Sync(password, salt, 100_000, 32, "sha256").toString("hex");
  const a = Buffer.from(candidate, "hex");
  const b = Buffer.from(expected, "hex");
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

function maskPhone(phone: string): string {
  const digits = (phone || "").replace(/\D/g, "");
  if (digits.length >= 6) return `${digits.slice(0, 2)}******${digits.slice(-2)}`;
  return digits ? "Hidden" : "";
}

function computePriority(severity: SeverityLevel, upvotes: number): number {
  const w = severity === "high" ? 30 : severity === "medium" ? 15 : 5;
  return w + upvotes * 3;
}

function toPublicUser(u: StoredUser): PublicUser {
  return {
    id: u.id,
    full_name: u.full_name,
    identifier: u.identifier,
    phone: u.phone,
    role: u.role,
    created_at: u.created_at,
  };
}

function toPublicRequest(r: StoredRequest, includePhone: boolean): DustbinRequest {
  return {
    ...r,
    phone: includePhone ? r.phone : maskPhone(r.phone),
    priority_score: computePriority(r.severity, r.upvotes),
  };
}

// ---------- LOCAL JSON STORE (Zero-config dev / fallback) ----------
function getLocalFilePath(): string {
  if (process.env.SWACHH_DATA_FILE) return process.env.SWACHH_DATA_FILE;
  if (process.env.VERCEL) return "/tmp/swachh_setu_store.json";
  return path.join(process.cwd(), ".data", "swachh_setu_store.json");
}

function defaultAccounts(now: string): StoredUser[] {
  return [
    {
      id: 1,
      full_name: "Harsh Vardhan Singh & Anshu Pal",
      identifier: "creator",
      phone: "",
      password_hash: hashPassword(DEFAULT_CREATOR_PASS),
      role: "creator",
      created_at: now,
    },
    {
      id: 2,
      full_name: "Harsh Vardhan Singh",
      identifier: "harsh",
      phone: "",
      password_hash: hashPassword(DEFAULT_CREATOR_PASS),
      role: "creator",
      created_at: now,
    },
    {
      id: 3,
      full_name: "Anshu Pal",
      identifier: "anshu",
      phone: "",
      password_hash: hashPassword(DEFAULT_CREATOR_PASS),
      role: "creator",
      created_at: now,
    },
    {
      id: 4,
      full_name: "Ashta Nagar Palika Officer",
      identifier: "officer",
      phone: "",
      password_hash: hashPassword(DEFAULT_OFFICIAL_PASS),
      role: "official",
      created_at: now,
    },
  ];
}

function readLocalState(): LocalDbState {
  const filePath = getLocalFilePath();
  if (!fs.existsSync(/*turbopackIgnore: true*/ filePath)) {
    const now = new Date().toISOString().slice(0, 19);
    const init: LocalDbState = {
      nextUserId: 5,
      nextReqId: 1,
      users: defaultAccounts(now),
      sessions: [],
      requests: [],
      votes: [],
      history: [],
    };
    fs.mkdirSync(/*turbopackIgnore: true*/ path.dirname(filePath), { recursive: true });
    fs.writeFileSync(/*turbopackIgnore: true*/ filePath, JSON.stringify(init, null, 2), "utf8");
    return init;
  }
  return JSON.parse(fs.readFileSync(/*turbopackIgnore: true*/ filePath, "utf8")) as LocalDbState;
}

function writeLocalState(state: LocalDbState): void {
  const filePath = getLocalFilePath();
  fs.mkdirSync(/*turbopackIgnore: true*/ path.dirname(filePath), { recursive: true });
  fs.writeFileSync(/*turbopackIgnore: true*/ filePath, JSON.stringify(state, null, 2), "utf8");
}

// ---------- NEON POSTGRES INITIALIZATION ----------
let pgReady = false;

async function ensurePgSchema() {
  const sql = neon(getPgUrl());
  if (pgReady) return sql;

  await sql`
    CREATE TABLE IF NOT EXISTS users (
      id SERIAL PRIMARY KEY,
      full_name TEXT NOT NULL,
      identifier TEXT UNIQUE NOT NULL,
      phone TEXT NOT NULL DEFAULT '',
      password_hash TEXT NOT NULL,
      role TEXT NOT NULL DEFAULT 'citizen',
      created_at TEXT NOT NULL
    )
  `;
  await sql`
    CREATE TABLE IF NOT EXISTS sessions (
      token TEXT PRIMARY KEY,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      created_at TEXT NOT NULL
    )
  `;
  await sql`
    CREATE TABLE IF NOT EXISTS requests (
      id SERIAL PRIMARY KEY,
      tracking_code TEXT UNIQUE NOT NULL,
      user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
      citizen_name TEXT NOT NULL,
      phone TEXT NOT NULL DEFAULT '',
      locality TEXT NOT NULL,
      landmark TEXT NOT NULL,
      latitude DOUBLE PRECISION NOT NULL,
      longitude DOUBLE PRECISION NOT NULL,
      issue_type TEXT NOT NULL,
      severity TEXT NOT NULL DEFAULT 'medium',
      dustbin_type TEXT NOT NULL DEFAULT 'community_large',
      description TEXT NOT NULL,
      photo_data TEXT NOT NULL DEFAULT '',
      upvotes INTEGER NOT NULL DEFAULT 1,
      status TEXT NOT NULL DEFAULT 'pending',
      admin_remark TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    )
  `;
  await sql`
    CREATE TABLE IF NOT EXISTS request_votes (
      request_id INTEGER NOT NULL REFERENCES requests(id) ON DELETE CASCADE,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      PRIMARY KEY (request_id, user_id)
    )
  `;
  await sql`
    CREATE TABLE IF NOT EXISTS status_history (
      id SERIAL PRIMARY KEY,
      request_id INTEGER NOT NULL REFERENCES requests(id) ON DELETE CASCADE,
      old_status TEXT,
      new_status TEXT NOT NULL,
      remark TEXT NOT NULL DEFAULT '',
      changed_by TEXT NOT NULL,
      changed_at TEXT NOT NULL
    )
  `;

  const now = new Date().toISOString().slice(0, 19);
  for (const acc of defaultAccounts(now)) {
    await sql`
      INSERT INTO users (full_name, identifier, phone, password_hash, role, created_at)
      VALUES (${acc.full_name}, ${acc.identifier}, '', ${acc.password_hash}, ${acc.role}, ${now})
      ON CONFLICT (identifier) DO NOTHING
    `;
  }

  pgReady = true;
  return sql;
}

// ---------- PUBLIC REPOSITORY API ----------
export async function registerUser(input: {
  full_name: string;
  identifier: string;
  password: string;
  role?: UserRole;
  phone?: string;
}): Promise<PublicUser> {
  const fullName = input.full_name.trim();
  const identifier = input.identifier.trim().toLowerCase();
  const phone = (input.phone || "").trim();
  const role: UserRole = input.role || "citizen";

  if (fullName.length < 2) throw new Error("Name must be at least 2 characters.");
  if (identifier.length < 3) throw new Error("Login ID, email, or phone must be at least 3 characters.");
  if (input.password.length < 4) throw new Error("Password must be at least 4 characters.");
  if (!VALID_ROLES.includes(role)) throw new Error("Invalid role.");

  const now = new Date().toISOString().slice(0, 19);
  const pwHash = hashPassword(input.password);

  if (getPgUrl()) {
    const sql = await ensurePgSchema();
    const exists = await sql`SELECT id FROM users WHERE LOWER(identifier) = ${identifier}`;
    if (exists.length > 0) throw new Error("An account with this ID/email/phone already exists.");
    const rows = await sql`
      INSERT INTO users (full_name, identifier, phone, password_hash, role, created_at)
      VALUES (${fullName}, ${identifier}, ${phone}, ${pwHash}, ${role}, ${now})
      RETURNING id, full_name, identifier, phone, role, created_at
    `;
    return rows[0] as unknown as PublicUser;
  }

  const state = readLocalState();
  if (state.users.some((u) => u.identifier.toLowerCase() === identifier)) {
    throw new Error("An account with this ID/email/phone already exists.");
  }
  const created: StoredUser = {
    id: state.nextUserId++,
    full_name: fullName,
    identifier,
    phone,
    password_hash: pwHash,
    role,
    created_at: now,
  };
  state.users.push(created);
  writeLocalState(state);
  return toPublicUser(created);
}

export async function authenticateUser(
  identifier: string,
  password: string,
  requiredRole?: UserRole | null
): Promise<{ token: string; user: PublicUser } | null> {
  const cleanId = identifier.trim().toLowerCase();
  const token = crypto.randomBytes(24).toString("hex");
  const now = new Date().toISOString().slice(0, 19);

  if (getPgUrl()) {
    const sql = await ensurePgSchema();
    const rows = await sql`SELECT * FROM users WHERE LOWER(identifier) = ${cleanId}`;
    const user = rows[0] as unknown as StoredUser | undefined;
    if (!user || !verifyPassword(password, user.password_hash)) return null;
    if (requiredRole && user.role !== requiredRole) return null;
    await sql`INSERT INTO sessions (token, user_id, created_at) VALUES (${token}, ${user.id}, ${now})`;
    return { token, user: toPublicUser(user) };
  }

  const state = readLocalState();
  const user = state.users.find((u) => u.identifier.toLowerCase() === cleanId);
  if (!user || !verifyPassword(password, user.password_hash)) return null;
  if (requiredRole && user.role !== requiredRole) return null;
  state.sessions.push({ token, user_id: user.id, created_at: now });
  writeLocalState(state);
  return { token, user: toPublicUser(user) };
}

export async function getUserByToken(token: string): Promise<PublicUser | null> {
  if (!token) return null;
  if (getPgUrl()) {
    const sql = await ensurePgSchema();
    const rows = await sql`
      SELECT u.id, u.full_name, u.identifier, u.phone, u.role, u.created_at
      FROM sessions s JOIN users u ON u.id = s.user_id
      WHERE s.token = ${token}
    `;
    return (rows[0] as unknown as PublicUser) || null;
  }
  const state = readLocalState();
  const sess = state.sessions.find((s) => s.token === token);
  if (!sess) return null;
  const user = state.users.find((u) => u.id === sess.user_id);
  return user ? toPublicUser(user) : null;
}

export async function logoutToken(token: string): Promise<void> {
  if (!token) return;
  if (getPgUrl()) {
    const sql = await ensurePgSchema();
    await sql`DELETE FROM sessions WHERE token = ${token}`;
    return;
  }
  const state = readLocalState();
  state.sessions = state.sessions.filter((s) => s.token !== token);
  writeLocalState(state);
}

export async function listUsers(): Promise<PublicUser[]> {
  if (getPgUrl()) {
    const sql = await ensurePgSchema();
    const rows = await sql`
      SELECT id, full_name, identifier, phone, role, created_at
      FROM users ORDER BY role ASC, id ASC
    `;
    return rows as unknown as PublicUser[];
  }
  const state = readLocalState();
  return [...state.users].sort((a, b) => a.role.localeCompare(b.role) || a.id - b.id).map(toPublicUser);
}

export async function deleteUser(userId: number, actingUserId: number): Promise<boolean> {
  if (userId === actingUserId) throw new Error("You cannot delete your own logged-in account.");
  if (getPgUrl()) {
    const sql = await ensurePgSchema();
    const rows = await sql`DELETE FROM users WHERE id = ${userId} RETURNING id`;
    return rows.length > 0;
  }
  const state = readLocalState();
  const before = state.users.length;
  state.users = state.users.filter((u) => u.id !== userId);
  state.sessions = state.sessions.filter((s) => s.user_id !== userId);
  writeLocalState(state);
  return state.users.length < before;
}

export async function listRequests(opts: {
  status?: string;
  search?: string;
  includePhone?: boolean;
}): Promise<{ requests: DustbinRequest[]; summary: SummaryStats }> {
  const statusFilter = (opts.status || "").trim();
  const search = (opts.search || "").trim().toLowerCase();
  const includePhone = Boolean(opts.includePhone);

  let allRows: StoredRequest[];
  if (getPgUrl()) {
    const sql = await ensurePgSchema();
    allRows = (await sql`SELECT * FROM requests ORDER BY upvotes DESC, id DESC`) as unknown as StoredRequest[];
  } else {
    allRows = [...readLocalState().requests].sort((a, b) => b.upvotes - a.upvotes || b.id - a.id);
  }

  const summary: SummaryStats = {
    total: allRows.length,
    pending: 0,
    under_review: 0,
    approved: 0,
    installed: 0,
    rejected: 0,
  };
  for (const r of allRows) {
    if (r.status in summary) summary[r.status] += 1;
  }

  const filtered = allRows.filter((r) => {
    if (statusFilter && r.status !== statusFilter) return false;
    if (search) {
      const hay = `${r.tracking_code} ${r.locality} ${r.landmark} ${r.description}`.toLowerCase();
      if (!hay.includes(search)) return false;
    }
    return true;
  });

  return {
    requests: filtered.map((r) => toPublicRequest(r, includePhone)),
    summary,
  };
}

export async function getRequestByCode(trackingCode: string): Promise<DustbinRequest | null> {
  const code = trackingCode.trim().toUpperCase();
  if (getPgUrl()) {
    const sql = await ensurePgSchema();
    const rows = await sql`SELECT * FROM requests WHERE UPPER(tracking_code) = ${code}`;
    const row = rows[0] as unknown as StoredRequest | undefined;
    if (!row) return null;
    const hist = await sql`
      SELECT old_status, new_status, remark, changed_by, changed_at
      FROM status_history WHERE request_id = ${row.id} ORDER BY id ASC
    `;
    return { ...toPublicRequest(row, false), history: hist as unknown as StatusHistoryItem[] };
  }

  const state = readLocalState();
  const row = state.requests.find((r) => r.tracking_code.toUpperCase() === code);
  if (!row) return null;
  const history = state.history
    .filter((h) => h.request_id === row.id)
    .map(({ old_status, new_status, remark, changed_by, changed_at }) => ({
      old_status,
      new_status,
      remark,
      changed_by,
      changed_at,
    }));
  return { ...toPublicRequest(row, false), history };
}

export async function createRequest(
  payload: Record<string, unknown>,
  user: PublicUser
): Promise<DustbinRequest> {
  const citizenName = String(payload.citizen_name || user.full_name).trim();
  const phone = String(payload.phone || user.phone || "").trim();
  const locality = String(payload.locality || "").trim();
  const landmark = String(payload.landmark || "").trim();
  const description = String(payload.description || "").trim();
  const issueType = String(payload.issue_type || "no_dustbin").trim() as IssueType;
  const severity = String(payload.severity || "medium").trim() as SeverityLevel;
  const dustbinType = String(payload.dustbin_type || "community_large").trim() as BinType;
  const photoData = String(payload.photo_data || "").trim();

  if (citizenName.length < 2) throw new Error("Name must be at least 2 characters.");
  if (locality.length < 2) throw new Error("Please enter the area or locality in Ashta.");
  if (landmark.length < 3) throw new Error("Please provide a nearby landmark.");
  if (description.length < 8) throw new Error("Please describe the dump site or dustbin need (min 8 characters).");
  if (!VALID_ISSUES.includes(issueType)) throw new Error("Invalid issue type.");
  if (!VALID_SEVERITIES.includes(severity)) throw new Error("Invalid severity level.");
  if (!VALID_BINS.includes(dustbinType)) throw new Error("Invalid dustbin type.");

  const latitude = Number(payload.latitude ?? 23.0218);
  const longitude = Number(payload.longitude ?? 76.7219);
  if (Number.isNaN(latitude) || Number.isNaN(longitude) || latitude < -90 || latitude > 90 || longitude < -180 || longitude > 180) {
    throw new Error("Invalid coordinates.");
  }
  if (photoData && (!photoData.startsWith("data:image/") || photoData.length > 450_000)) {
    throw new Error("Uploaded image is invalid or exceeds ~300 KB compressed limit.");
  }

  const now = new Date().toISOString().slice(0, 19);
  const latRounded = Number(latitude.toFixed(6));
  const lngRounded = Number(longitude.toFixed(6));

  if (getPgUrl()) {
    const sql = await ensurePgSchema();
    const maxRow = await sql`SELECT COALESCE(MAX(id), 0) AS max_id FROM requests`;
    const nextNum = Number(maxRow[0].max_id) + 1001;
    const trackingCode = `ASHTA-2026-${nextNum}`;
    const inserted = await sql`
      INSERT INTO requests (
        tracking_code, user_id, citizen_name, phone, locality, landmark,
        latitude, longitude, issue_type, severity, dustbin_type,
        description, photo_data, upvotes, status, admin_remark,
        created_at, updated_at
      ) VALUES (
        ${trackingCode}, ${user.id}, ${citizenName}, ${phone}, ${locality}, ${landmark},
        ${latRounded}, ${lngRounded}, ${issueType}, ${severity}, ${dustbinType},
        ${description}, ${photoData}, 1, 'pending', '', ${now}, ${now}
      ) RETURNING *
    `;
    const created = inserted[0] as unknown as StoredRequest;
    await sql`INSERT INTO request_votes (request_id, user_id) VALUES (${created.id}, ${user.id}) ON CONFLICT DO NOTHING`;
    await sql`
      INSERT INTO status_history (request_id, old_status, new_status, remark, changed_by, changed_at)
      VALUES (${created.id}, NULL, 'pending', 'New dustbin request submitted.', ${`${citizenName} (${user.role})`}, ${now})
    `;
    return toPublicRequest(created, false);
  }

  const state = readLocalState();
  const id = state.nextReqId++;
  const trackingCode = `ASHTA-2026-${1000 + id}`;
  const created: StoredRequest = {
    id,
    tracking_code: trackingCode,
    user_id: user.id,
    citizen_name: citizenName,
    phone,
    locality,
    landmark,
    latitude: latRounded,
    longitude: lngRounded,
    issue_type: issueType,
    severity,
    dustbin_type: dustbinType,
    description,
    photo_data: photoData,
    upvotes: 1,
    status: "pending",
    admin_remark: "",
    created_at: now,
    updated_at: now,
  };
  state.requests.push(created);
  state.votes.push({ request_id: id, user_id: user.id });
  state.history.push({
    id: state.history.length + 1,
    request_id: id,
    old_status: null,
    new_status: "pending",
    remark: "New dustbin request submitted.",
    changed_by: `${citizenName} (${user.role})`,
    changed_at: now,
  });
  writeLocalState(state);
  return toPublicRequest(created, false);
}

export async function upvoteRequest(requestId: number, userId: number): Promise<DustbinRequest | null> {
  const now = new Date().toISOString().slice(0, 19);
  if (getPgUrl()) {
    const sql = await ensurePgSchema();
    const existing = await sql`SELECT id FROM requests WHERE id = ${requestId}`;
    if (existing.length === 0) return null;
    const voted = await sql`SELECT 1 FROM request_votes WHERE request_id = ${requestId} AND user_id = ${userId}`;
    if (voted.length > 0) throw new Error("You have already supported this request.");
    await sql`INSERT INTO request_votes (request_id, user_id) VALUES (${requestId}, ${userId})`;
    const updated = await sql`
      UPDATE requests SET upvotes = upvotes + 1, updated_at = ${now}
      WHERE id = ${requestId} RETURNING *
    `;
    return toPublicRequest(updated[0] as unknown as StoredRequest, false);
  }

  const state = readLocalState();
  const reqItem = state.requests.find((r) => r.id === requestId);
  if (!reqItem) return null;
  if (state.votes.some((v) => v.request_id === requestId && v.user_id === userId)) {
    throw new Error("You have already supported this request.");
  }
  state.votes.push({ request_id: requestId, user_id: userId });
  reqItem.upvotes += 1;
  reqItem.updated_at = now;
  writeLocalState(state);
  return toPublicRequest(reqItem, false);
}

export async function updateRequestStatus(
  requestId: number,
  newStatus: RequestStatus,
  adminRemark: string,
  officerName: string
): Promise<DustbinRequest | null> {
  if (!VALID_STATUSES.includes(newStatus)) throw new Error("Invalid status.");
  const now = new Date().toISOString().slice(0, 19);
  const remark = adminRemark.trim();

  if (getPgUrl()) {
    const sql = await ensurePgSchema();
    const rows = await sql`SELECT * FROM requests WHERE id = ${requestId}`;
    const existing = rows[0] as unknown as StoredRequest | undefined;
    if (!existing) return null;
    const updated = await sql`
      UPDATE requests SET status = ${newStatus}, admin_remark = ${remark}, updated_at = ${now}
      WHERE id = ${requestId} RETURNING *
    `;
    await sql`
      INSERT INTO status_history (request_id, old_status, new_status, remark, changed_by, changed_at)
      VALUES (${requestId}, ${existing.status}, ${newStatus}, ${remark || `Status updated from ${existing.status} to ${newStatus}.`}, ${officerName}, ${now})
    `;
    return toPublicRequest(updated[0] as unknown as StoredRequest, true);
  }

  const state = readLocalState();
  const reqItem = state.requests.find((r) => r.id === requestId);
  if (!reqItem) return null;
  const oldStatus = reqItem.status;
  reqItem.status = newStatus;
  reqItem.admin_remark = remark;
  reqItem.updated_at = now;
  state.history.push({
    id: state.history.length + 1,
    request_id: requestId,
    old_status: oldStatus,
    new_status: newStatus,
    remark: remark || `Status updated from ${oldStatus} to ${newStatus}.`,
    changed_by: officerName,
    changed_at: now,
  });
  writeLocalState(state);
  return toPublicRequest(reqItem, true);
}

export async function deleteRequest(requestId: number): Promise<boolean> {
  if (getPgUrl()) {
    const sql = await ensurePgSchema();
    const rows = await sql`DELETE FROM requests WHERE id = ${requestId} RETURNING id`;
    return rows.length > 0;
  }
  const state = readLocalState();
  const before = state.requests.length;
  state.requests = state.requests.filter((r) => r.id !== requestId);
  state.votes = state.votes.filter((v) => v.request_id !== requestId);
  state.history = state.history.filter((h) => h.request_id !== requestId);
  writeLocalState(state);
  return state.requests.length < before;
}
