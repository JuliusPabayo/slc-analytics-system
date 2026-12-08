import Link from "next/link";
import { redirect } from "next/navigation";
import { requireUser, logout } from "@/lib/auth";
import { audit } from "@/lib/audit";

const NAV: Record<string, [string, string][]> = {
  SLC: [["/", "Dashboard"], ["/students", "Students"], ["/subjects", "Subjects"], ["/teachers", "Teachers"], ["/concerns", "Concerns & Deliberation"], ["/referrals", "Referrals"], ["/outcomes", "Outcome review"], ["/reports", "Reports"]],
  COO: [["/", "Dashboard"], ["/students", "Students"], ["/subjects", "Subjects"], ["/teachers", "Teachers"], ["/concerns", "Concerns (monitor)"], ["/referrals", "Referrals"], ["/outcomes", "Outcome review"], ["/compare", "Compare campuses"], ["/reports", "Reports"], ["/missing-data", "Missing data"]],
  ADMIN: [["/", "Dashboard"], ["/admin/imports", "Excel imports"], ["/admin/users", "Users & scopes"], ["/admin/rules", "Zone rules"], ["/admin/reference", "Reference data"], ["/admin/audit", "Audit log"], ["/reports", "Reports"]],
};
export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const u = await requireUser();
  async function out() { "use server"; const me = await requireUser(); await audit(me, "LOGOUT"); logout(); redirect("/login"); }
  return (
    <div className="shell">
      <aside>
        <div className="brand"><b>PHINMA</b><span>SLC Analytics &amp; Deliberation</span></div>
        <nav>{NAV[u.role].map(([h, t]) => <Link key={h} href={h}>{t}</Link>)}</nav>
        <div className="me"><div><b>{u.full_name}</b></div><div className="muted">{u.role}{u.role === "SLC" ? " · one campus + college" : u.role === "COO" ? " · all campuses" : " · system admin"}</div>
          <form action={out}><button className="btn ghost">Sign out</button></form></div>
      </aside>
      <main>{children}</main>
    </div>
  );
}
