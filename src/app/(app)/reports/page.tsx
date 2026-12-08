import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { getCtx } from "@/lib/ctx";
import { trend, pct } from "@/lib/analytics";
import { q } from "@/lib/db";
import { FilterBar, NoData, qs } from "@/components/ui";

export default async function Reports({ searchParams }: { searchParams: Record<string, string> }) {
  const u = await requireUser();
  const ctx = await getCtx(u, searchParams); const f = ctx.f;
  const byYear = await q<any>(`SELECT COALESCE(z.year_level::text,'Unspecified') yl, count(*)::int total, count(*) FILTER (WHERE zone='GREEN')::int g, count(*) FILTER (WHERE zone='YELLOW')::int y, count(*) FILTER (WHERE zone='RED')::int r
    FROM student_zone_snapshot z JOIN current_run r ON r.id=z.run_id WHERE r.term_id=$1 AND r.period=$2 AND ($3::int IS NULL OR r.campus_id=$3) AND ($4::int IS NULL OR z.college_id=$4) GROUP BY 1 ORDER BY 1`, [f.termId, f.period, f.campusId, f.collegeId]);
  const subYear = await q<any>(`SELECT COALESCE(z.year_level::text,'Unspecified') yl, count(*)::int total, count(*) FILTER (WHERE zone='GREEN')::int g, count(*) FILTER (WHERE zone='YELLOW')::int y, count(*) FILTER (WHERE zone='RED')::int r
    FROM subject_result_snapshot z JOIN current_run r ON r.id=z.run_id WHERE r.term_id=$1 AND r.period=$2 AND ($3::int IS NULL OR r.campus_id=$3) AND ($4::int IS NULL OR z.college_id=$4) GROUP BY 1 ORDER BY 1`, [f.termId, f.period, f.campusId, f.collegeId]);
  const sem = { student: await trend("student", f), subject: await trend("subject", f), teacher: await trend("teacher", f) };
  const k = { term: ctx.term?.id, period: ctx.period, campus: f.campusId, college: f.collegeId };
  const Row = ({ r, label }: any) => <tr><td>{label}</td><td className="num">{r.g ?? r.green} ({pct(r.g ?? r.green, r.total)}%)</td><td className="num">{r.y ?? r.yellow} ({pct(r.y ?? r.yellow, r.total)}%)</td><td className="num">{r.r ?? r.red} ({pct(r.r ?? r.red, r.total)}%)</td><td className="num">{r.total}</td></tr>;
  const head = (a: string) => <thead><tr><th>{a}</th><th>Green</th><th>Yellow</th><th>Red</th><th>Total</th></tr></thead>;
  return (<>
    <h1>Reports</h1>
    <FilterBar ctx={ctx} user={u} action="/reports" />
    <p>Export CSV: {u.role !== "ADMIN" && <><Link href={`/api/export${qs({ ...k, type: "students" })}`}>Students</Link> · <Link href={`/api/export${qs({ ...k, type: "subjects" })}`}>Subjects</Link> · <Link href={`/api/export${qs({ ...k, type: "teachers" })}`}>Teacher indicators</Link> · </>}<Link href={`/api/export${qs({ ...k, type: "semester" })}`}>Semester summary</Link> <span className="muted">(exports contain only data within your access)</span></p>
    {!sem.student.length ? <NoData /> : <>
      <div className="card"><h3>Periodic report — {ctx.term?.label}, {ctx.period} {ctx.campus ? `· ${ctx.campus.code}` : "· all campuses"}</h3>
        <h4>Students by year level (counts and rates)</h4><table>{head("Year level")}<tbody>{byYear.map((r) => <Row key={r.yl} r={r} label={r.yl === "Unspecified" ? r.yl : `Year ${r.yl}`} />)}</tbody></table>
        <h4>Subjects by year level</h4><table>{head("Year level")}<tbody>{subYear.map((r) => <Row key={r.yl} r={r} label={r.yl === "Unspecified" ? r.yl : `Year ${r.yl}`} />)}</tbody></table></div>
      <div className="card"><h3>Semester report — {ctx.term?.label} (P1 → P3)</h3>
        {(["student", "subject", "teacher"] as const).map((lv) => <div key={lv}><h4>{lv[0].toUpperCase() + lv.slice(1)} level</h4><table>{head("Period")}<tbody>{sem[lv].map((r: any) => <Row key={r.period} r={r} label={r.period} />)}</tbody></table></div>)}
        <p className="muted">Teacher results are indicators for review, not ratings. Percentages are always shown with their counts.</p></div></>}
  </>);
}
