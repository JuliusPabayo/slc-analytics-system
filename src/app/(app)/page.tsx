import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { getCtx } from "@/lib/ctx";
import { distribution, trend, studentRows, subjectRows, pct, ungradedStudents } from "@/lib/analytics";
import { q1, q } from "@/lib/db";
import { DistBar, FilterBar, Stat, Zone, NoData, qs } from "@/components/ui";

export default async function Dashboard({ searchParams }: { searchParams: Record<string, string> }) {
  const u = await requireUser();
  const ctx = await getCtx(u, searchParams); const f = ctx.f;
  const [ds, dj, dt, ungraded] = await Promise.all([distribution("student", f), distribution("subject", f), distribution("teacher", f), ungradedStudents(f)]);
  const tr = await trend("student", f);
  const oc = await q1<any>(`SELECT count(*) FILTER (WHERE status<>'CLOSED')::int open, count(*)::int total FROM concern WHERE ($1::int IS NULL OR campus_id=$1) AND ($2::int IS NULL OR college_id=$2)`, [f.campusId, f.collegeId]);
  const risk = u.role === "ADMIN" ? [] : (await studentRows(f, { zone: "RED", limit: 8 }));
  const subs = (await subjectRows(f, { zone: "RED" })).slice(0, 8);
  const recent = u.role === "ADMIN" ? [] : await q<any>(`SELECT id,title,status,target_type,created_at FROM concern WHERE ($1::int IS NULL OR campus_id=$1) AND ($2::int IS NULL OR college_id=$2) ORDER BY id DESC LIMIT 5`, [f.campusId, f.collegeId]);
  const keep = { term: ctx.term?.id, period: ctx.period, campus: f.campusId, college: f.collegeId };
  return (<>
    <h1>Dashboard</h1>
    {searchParams.denied && <div className="alert err">You do not have access to that page.</div>}
    <FilterBar ctx={ctx} user={u} action="/" />
    {!dj.total ? <NoData /> : <>
      <div className="stats">
        <Stat label="Students analysed" value={ds.total.toLocaleString()} sub={`${ds.graded.toLocaleString()} graded subject records`} />
        <Stat label="Not yet graded" value={ungraded.toLocaleString()} sub="students with no graded subject this period (not in any zone)" tone={ungraded ? "yellow" : undefined} />
        <Stat label="Students in Red zone" value={ds.red.toLocaleString()} sub={`${pct(ds.red, ds.total)}% of students`} tone="red" />
        <Stat label="Subjects in Red zone" value={dj.red} sub={`${pct(dj.red, dj.total)}% of ${dj.total} subject groups`} tone="red" />
        <Stat label="Teacher indicators in Red" value={dt.red} sub="for review, not a rating" tone="yellow" />
        <Stat label="Open concerns" value={oc?.open ?? 0} sub={`${oc?.total ?? 0} recorded`} />
      </div>
      <div className="grid3">
        <DistBar title="Student level (by failed subjects)" d={ds} unit="students" />
        <DistBar title="Subject level (by failure rate)" d={dj} unit="subjects" />
        <DistBar title="Teacher level (indicator only)" d={dt} unit="teachers" />
      </div>
      <div className="card"><h3>Student zones across grading periods</h3>
        <table><thead><tr><th>Period</th><th>Green</th><th>Yellow</th><th>Red</th><th>Total</th><th>Red %</th></tr></thead>
          <tbody>{tr.map((t) => <tr key={t.period}><td><b>{t.period}</b></td><td className="num">{t.green}</td><td className="num">{t.yellow}</td><td className="num">{t.red}</td><td className="num">{t.total}</td><td className="num">{pct(t.red, t.total)}%</td></tr>)}</tbody></table></div>
      <div className="grid2">
        {u.role !== "ADMIN" && <div className="card"><h3>Highest-risk students ({ctx.period})</h3>
          <table><thead><tr><th>Student</th><th>Failed</th><th>Zone</th></tr></thead><tbody>
            {risk.map((s) => <tr key={s.id}><td><Link href={`/students/${s.id}`}>{s.full_name}</Link></td><td className="num">{s.failed_count}/{s.graded_count}</td><td><Zone z={s.zone} /></td></tr>)}</tbody></table>
          <p><Link href={`/students${qs({ ...keep, zone: "RED" })}`}>View all Red students →</Link></p></div>}
        <div className="card"><h3>Subjects in Red zone ({ctx.period})</h3>
          <table><thead><tr><th>Subject</th><th>Failed</th><th>Rate</th></tr></thead><tbody>
            {subs.map((s, i) => <tr key={i}><td>{s.code} <span className="muted">Y{s.year_level ?? "?"}</span></td><td className="num">{s.failed_count}/{s.graded_count}</td><td className="num">{Number(s.fail_rate).toFixed(2)}%</td></tr>)}</tbody></table>
          {u.role !== "ADMIN" && <p><Link href={`/subjects${qs({ ...keep, zone: "RED" })}`}>View all subjects →</Link></p>}</div>
      </div>
      {recent.length > 0 && <div className="card"><h3>Recent concerns</h3><table><tbody>{recent.map((c) => <tr key={c.id}><td><Link href={`/concerns/${c.id}`}>{c.title}</Link></td><td>{c.target_type}</td><td><span className="chip">{c.status}</span></td></tr>)}</tbody></table></div>}
    </>}
  </>);
}
