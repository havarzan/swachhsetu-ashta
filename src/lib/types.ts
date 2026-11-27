export type UserRole = "citizen" | "creator" | "official";
export type RequestStatus = "pending" | "under_review" | "approved" | "installed" | "rejected";
export type IssueType = "no_dustbin" | "open_dump" | "overflowing_bin" | "damaged_bin";
export type SeverityLevel = "high" | "medium" | "low";
export type BinType = "twin_bin" | "community_large" | "metal_pole" | "compost_bin";

export interface PublicUser {
  id: number;
  full_name: string;
  identifier: string;
  phone: string;
  role: UserRole;
  created_at: string;
}

export interface StatusHistoryItem {
  old_status: RequestStatus | null;
  new_status: RequestStatus;
  remark: string;
  changed_by: string;
  changed_at: string;
}

export interface DustbinRequest {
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
  priority_score: number;
  status: RequestStatus;
  admin_remark: string;
  created_at: string;
  updated_at: string;
  history?: StatusHistoryItem[];
}

export interface SummaryStats {
  total: number;
  pending: number;
  under_review: number;
  approved: number;
  installed: number;
  rejected: number;
}
