import Link from "next/link";
import { pct } from "@/lib/analytics";
import { qs } from "@/lib/format";
import { Stat, StatGrid } from "@/components/Stat";
import { DistBar } from "@/components/DistBar";
import { Zone } from "@/components/Zone";
import { Chip } from "@/components/Chip";
import type { DashboardData } from "../queries";

type Props = { d: DashboardData; period: string; showNames: boolean; keep: Record<string, unknown> };

export function Dashboard({ d, period, showNames, keep }: Props) {
  const { students: ds, subjects: dj, teachers: dt } = d;
  return (<>
    <StatGrid>
      <Stat label="Students analysed" value={ds.total.toLocaleString()} sub={`${ds.graded.toLocaleString()} graded subject records`} />
      <Stat label="Not yet graded" value={d.ungraded.toLocaleString()} sub="students with no graded subject this period (not in any zone)" tone={d.ungraded ? "yellow" : undefined} />
      <Stat label="Students in Red zone" value={ds.red.toLocaleString()} sub={`${pct(ds.red, ds.total)}% of students`} tone="red" />
      <Stat label="Subjects in Red zone" value={dj.red} sub={`${pct(dj.red, dj.total)}% of ${dj.total} subject groups`} tone="red" />
      <Stat label="Teacher indicators in Red" value={dt.red} sub="for review, not a rating" tone="yellow" />
      <Stat label="Open concerns" value={d.concerns?.open ?? 0} sub={`${d.concerns?.total ?? 0} recorded`} />
    </StatGrid>
    <div className="grid3">
      <DistBar title="Student level (by failed subjects)" d={ds} unit="students" />
      <DistBar title="Subject level (by failure rate)" d={dj} unit="subjects" />
      <DistBar title="Teacher level (indicator only)" d={dt} unit="teachers" />
    </div>
    <div className="card"><h3>Student zones across grading periods</h3>
      <table><thead><tr><th>Period</th><th>Green</th><th>Yellow</th><th>Red</th><th>Total</th><th>Red %</th></tr></thead>
        <tbody>{d.studentTrend.map((t) => <tr key={t.period}><td><b>{t.period}</b></td><td className="num">{t.green}</td><td className="num">{t.yellow}</td><td className="num">{t.red}</td><td className="num">{t.total}</td><td className="num">{pct(t.red, t.total)}%</td></tr>)}</tbody></table></div>
    <div className="grid2">
      {showNames && <div className="card"><h3>Highest-risk students ({period})</h3>
        <table><thead><tr><th>Student</th><th>Failed</th><th>Zone</th></tr></thead><tbody>
          {d.risk.map((s) => <tr key={s.id}><td><Link href={`/students/${s.id}`}>{s.full_name}</Link></td><td className="num">{s.failed_count}/{s.graded_count}</td><td><Zone z={s.zone} /></td></tr>)}</tbody></table>
        <p><Link href={`/students${qs({ ...keep, zone: "RED" })}`}>View all Red students →</Link></p></div>}
      <div className="card"><h3>Subjects in Red zone ({period})</h3>
        <table><thead><tr><th>Subject</th><th>Failed</th><th>Rate</th></tr></thead><tbody>
          {d.redSubjects.map((s, i) => <tr key={i}><td>{s.code} <span className="muted">Y{s.year_level ?? "?"}</span></td><td className="num">{s.failed_count}/{s.graded_count}</td><td className="num">{Number(s.fail_rate).toFixed(2)}%</td></tr>)}</tbody></table>
        {showNames && <p><Link href={`/subjects${qs({ ...keep, zone: "RED" })}`}>View all subjects →</Link></p>}</div>
    </div>
    {d.recent.length > 0 && <div className="card"><h3>Recent concerns</h3><table><tbody>
      {d.recent.map((c) => <tr key={c.id}><td><Link href={`/concerns/${c.id}`}>{c.title}</Link></td><td>{c.target_type}</td><td><Chip>{c.status}</Chip></td></tr>)}</tbody></table></div>}
  </>);
}
