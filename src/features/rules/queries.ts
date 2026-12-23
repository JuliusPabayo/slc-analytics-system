import { q } from "@/lib/db";

export const listRuleSets = () => q<any>(`SELECT r.*, t.label term FROM zone_rule_set r JOIN academic_term t ON t.id=r.effective_term_id
  ORDER BY t.sort_order DESC, r.id DESC`);

export const currentRuns = () => q<any>(`SELECT r.id, t.label term, c.code campus, r.period, r.rule_set_id, r.created_at,
    (SELECT count(*)::int FROM student_zone_snapshot z WHERE z.run_id=r.id) students
  FROM current_run r JOIN academic_term t ON t.id=r.term_id JOIN campus c ON c.id=r.campus_id ORDER BY t.sort_order DESC, c.code, r.period`);
