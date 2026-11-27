import { NextRequest, NextResponse } from "next/server";
import { getRequestUser } from "@/lib/auth";
import { listRequests } from "@/lib/store";

function csvCell(val: unknown): string {
  const s = String(val ?? "").replaceAll('"', '""');
  return `"${s}"`;
}

export async function GET(req: NextRequest) {
  const user = await getRequestUser(req);
  if (!user || (user.role !== "official" && user.role !== "creator")) {
    return NextResponse.json(
      { error: "Nagar Palika Official or Team Creator sign-in required to export reports." },
      { status: 403 }
    );
  }

  const data = await listRequests({ includePhone: true });
  const headers = [
    "Tracking Code",
    "Citizen Name",
    "Phone",
    "Area / Locality",
    "Landmark",
    "Latitude",
    "Longitude",
    "Issue Type",
    "Severity",
    "Recommended Dustbin",
    "Community Votes",
    "Priority Score",
    "Status",
    "Nagar Palika Remark",
    "Created At",
  ];

  const lines = [headers.map(csvCell).join(",")];
  for (const item of data.requests) {
    lines.push(
      [
        item.tracking_code,
        item.citizen_name,
        item.phone,
        item.locality,
        item.landmark,
        item.latitude,
        item.longitude,
        item.issue_type,
        item.severity,
        item.dustbin_type,
        item.upvotes,
        item.priority_score,
        item.status,
        item.admin_remark,
        item.created_at,
      ]
        .map(csvCell)
        .join(",")
    );
  }

  const csvBody = "\ufeff" + lines.join("\r\n");
  return new NextResponse(csvBody, {
    status: 200,
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": 'attachment; filename="ashta_dustbin_report.csv"',
    },
  });
}
