import type { Ctx } from "@/lib/ctx";
import type { User } from "@/lib/auth";
import { PERIODS } from "@/lib/analytics";
import { FilterForm } from "./FilterForm";
import { Chip } from "./Chip";

/**
 * Term / period / campus / college filters. An SLC only sees their fixed scope; the server ignores any other
 * campus or college in the URL anyway (see scope() in lib/auth.ts).
 */
export function FilterBar({ ctx, user, extra, action, showPeriod = true }: { ctx: Ctx; user: User; extra?: React.ReactNode; action: string; showPeriod?: boolean }) {
  return (
    <FilterForm action={action}>
      <label>Term<select name="term" defaultValue={ctx.term?.id}>{ctx.terms.map((t) => <option key={t.id} value={t.id}>{t.label}</option>)}</select></label>
      {showPeriod && <label>Period<select name="period" defaultValue={ctx.period}>{PERIODS.map((p) => <option key={p}>{p}</option>)}</select></label>}
      {user.role !== "SLC" ? (<>
        <label>Campus<select name="campus" defaultValue={ctx.f.campusId ?? ""}><option value="">All campuses</option>{ctx.campuses.map((c) => <option key={c.id} value={c.id}>{c.code}</option>)}</select></label>
        <label>College<select name="college" defaultValue={ctx.f.collegeId ?? ""}><option value="">All colleges</option>{ctx.colleges.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></label>
      </>) : <Chip>Scope: {ctx.campus?.code} · {ctx.college?.name}</Chip>}
      {extra}
      <button className="btn">Apply</button>
    </FilterForm>
  );
}
