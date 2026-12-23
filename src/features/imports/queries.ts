/** Import history and preview data (Admin only). The import pipeline itself is in lib/importer.ts. */
import { q, q1 } from "@/lib/db";

export const importHistory = () => q<any>(`SELECT b.*, t.label term, c.code campus, u.full_name by FROM import_batch b
  JOIN academic_term t ON t.id=b.term_id JOIN campus c ON c.id=b.campus_id LEFT JOIN app_user u ON u.id=b.uploaded_by ORDER BY b.id DESC LIMIT 100`);

export async function importPreview(id: number) {
  const batch = await q1<any>(`SELECT b.*, t.label term, c.code campus FROM import_batch b JOIN academic_term t ON t.id=b.term_id
    JOIN campus c ON c.id=b.campus_id WHERE b.id=$1`, [id]);
  if (!batch) return null;
  const [summary, issues, sample, skipped] = await Promise.all([
    q<any>("SELECT severity, issue_type, count(*)::int n, min(message) example FROM import_row_issue WHERE batch_id=$1 GROUP BY 1,2 ORDER BY 1,3 DESC", [id]),
    q<any>("SELECT * FROM import_row_issue WHERE batch_id=$1 ORDER BY (severity='ERROR') DESC, row_number LIMIT 100", [id]),
    q<any>("SELECT row_number, raw FROM import_row WHERE batch_id=$1 AND status NOT IN ('REJECTED','SKIPPED') ORDER BY row_number LIMIT 8", [id]),
    q1<any>("SELECT count(*)::int n FROM import_row WHERE batch_id=$1 AND status='SKIPPED'", [id]).then((r) => r!.n as number),
  ]);
  return { batch, summary, issues, sample, skipped };
}
export type ImportPreview = NonNullable<Awaited<ReturnType<typeof importPreview>>>;
