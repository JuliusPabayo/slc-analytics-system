import type { Role } from "@/lib/auth";

/** Sidebar links per role. Hiding a link is NOT security: every page also checks the role on the server. */
export const NAV: Record<Role, [href: string, label: string][]> = {
  SLC: [["/", "Dashboard"], ["/students", "Students"], ["/subjects", "Subjects"], ["/teachers", "Teachers"], ["/concerns", "Concerns & Deliberation"], ["/referrals", "Referrals"], ["/outcomes", "Outcome review"], ["/reports", "Reports"], ["/admin/imports", "Excel imports"]],
  COO: [["/", "Dashboard"], ["/students", "Students"], ["/subjects", "Subjects"], ["/teachers", "Teachers"], ["/concerns", "Concerns (monitor)"], ["/referrals", "Referrals"], ["/outcomes", "Outcome review"], ["/compare", "Compare campuses"], ["/reports", "Reports"], ["/missing-data", "Missing data"]],
  ADMIN: [["/", "Dashboard"], ["/admin/imports", "Excel imports"], ["/admin/users", "Users & scopes"], ["/admin/rules", "Zone rules"], ["/admin/reference", "Reference data"], ["/admin/audit", "Audit log"], ["/reports", "Reports"]],
};

export const ROLE_SCOPE: Record<Role, string> = { SLC: "one campus + college", COO: "all campuses", ADMIN: "system admin" };
