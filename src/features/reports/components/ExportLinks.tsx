import Link from "next/link";
import { qs } from "@/lib/format";

/** CSV export links. The export API applies the same scope as the pages, so links can't widen access. */
export function ExportLinks({ k, withNames }: { k: Record<string, unknown>; withNames: boolean }) {
  const href = (type: string) => `/api/export${qs({ ...k, type })}`;
  return (
    <p>Export CSV: {withNames && <><Link href={href("students")}>Students</Link> · <Link href={href("subjects")}>Subjects</Link> · <Link href={href("teachers")}>Teacher indicators</Link> · </>}
      <Link href={href("semester")}>Semester summary</Link> <span className="muted">(exports contain only data within your access)</span></p>
  );
}
