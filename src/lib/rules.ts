/** Validation for zone rule sets (also enforced by CHECK constraints in db/migrations/001_review_fixes.sql). */
export type RuleInput = {
  name: string;
  passing_mark: number;
  student_yellow_min: number;
  student_red_min: number;
  subject_green_max: number;
  subject_yellow_max: number;
};

export function validateRuleSet(r: RuleInput): string[] {
  const errs: string[] = [];
  const finite = (n: number) => Number.isFinite(n);
  if (!r.name.trim()) errs.push("Name is required.");
  if (!finite(r.passing_mark) || r.passing_mark <= 0 || r.passing_mark > 100) errs.push("Passing mark must be greater than 0 and at most 100.");
  if (!Number.isInteger(r.student_yellow_min) || r.student_yellow_min < 1) errs.push("Student Yellow must start at 1 or more failed subjects.");
  if (!Number.isInteger(r.student_red_min) || r.student_red_min <= r.student_yellow_min) errs.push("Student Red must start at more failed subjects than Yellow.");
  if (!finite(r.subject_green_max) || r.subject_green_max < 0) errs.push("Subject Green limit must be 0% or more.");
  if (!finite(r.subject_yellow_max) || r.subject_yellow_max <= r.subject_green_max || r.subject_yellow_max >= 100)
    errs.push("Subject Yellow limit must be above the Green limit and below 100%.");
  return errs;
}
