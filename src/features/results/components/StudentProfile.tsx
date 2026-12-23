import Link from "next/link";
import { qs } from "@/lib/format";
import { Zone } from "@/components/Zone";
import { Chip } from "@/components/Chip";
import { Stat, StatGrid } from "@/components/Stat";
import styles from "./StudentProfile.module.css";

type Props = { s: any; enrollment: any; passMark: number | null; grades: any[]; zones: any[]; concerns: any[]; canRaise: boolean };

export function StudentProfile({ s, enrollment: enr, passMark, grades, zones, concerns, canRaise }: Props) {
  const fails = (n: any) => n !== null && passMark !== null && Number(n) < passMark;
  const cell = (n: any) => (n === null ? <span className="muted">—</span> : <span className={fails(n) ? styles.fail : ""}>{Number(n).toFixed(2)}</span>);
  return (<>
    <p><Link href="/students">← Students</Link></p>
    <h1>{s.full_name}</h1>
    <p className="muted">{s.student_no} · {s.college} · {s.program} · Year {enr?.effective_year_level ?? "—"}{enr?.year_level_supplied ? " (added by COO)" : ""} · {s.gender} · {s.admission_type}</p>
    {(enr?.ssp_adviser || enr?.ssp_section) && <p className="muted">SSP: {[enr.ssp_adviser, enr.ssp_section && `section ${enr.ssp_section}`].filter(Boolean).join(", ")}</p>}
    <StatGrid>{zones.map((z) => <Stat key={z.period} label={z.period} value={<Zone z={z.zone} />} sub={`${z.failed_count} failed of ${z.graded_count}`} />)}</StatGrid>
    {canRaise && <p><Link className="btn primary" href={`/concerns/new${qs({ type: "STUDENT", student: s.id })}`}>Raise concern for this student</Link></p>}
    <div className="card tablewrap"><h3>Grades by subject (scores below the passing mark{passMark !== null ? ` of ${passMark}` : ""} are marked)</h3>
      <table><thead><tr><th>Code</th><th>Subject</th><th>Section</th><th>Teacher</th><th>P1</th><th>P2</th><th>P3</th><th>Final</th><th>Remarks</th></tr></thead>
        <tbody>{grades.map((g, i) => <tr key={i}><td>{g.code}</td><td>{g.title}</td><td>{g.section}</td><td>{g.teacher}</td>
          <td className="num">{cell(g.p1)}</td><td className="num">{cell(g.p2)}</td><td className="num">{cell(g.p3)}</td><td>{g.final_grade}</td><td>{g.remarks}</td></tr>)}</tbody></table></div>
    <div className="card"><h3>Concerns</h3>
      {concerns.length ? <ul>{concerns.map((c) => <li key={c.id}><Link href={`/concerns/${c.id}`}>{c.title}</Link> <Chip>{c.status}</Chip></li>)}</ul> : <p className="muted">No concerns recorded.</p>}</div>
  </>);
}
