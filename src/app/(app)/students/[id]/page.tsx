import { notFound, redirect } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { inScope } from "@/lib/ctx";
import { audit } from "@/lib/audit";
import { studentById, studentProfile } from "@/features/results/queries";
import { concernsForStudent } from "@/features/concerns/queries";
import { StudentProfile } from "@/features/results/components/StudentProfile";

export default async function StudentPage({ params }: { params: { id: string } }) {
  const u = await requireUser(["SLC", "COO"]);
  const id = Number(params.id); if (!Number.isInteger(id)) notFound();
  const s = await studentById(id); if (!s) notFound();
  if (!inScope(u, s)) redirect("/students?denied=1"); // checked BEFORE any grades are loaded
  await audit(u, "VIEW_STUDENT", "student", id);
  const [p, concerns] = await Promise.all([studentProfile(id), concernsForStudent(id)]);
  return <StudentProfile s={s} {...p} concerns={concerns} canRaise={u.role === "SLC"} />;
}
