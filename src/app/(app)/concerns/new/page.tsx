import { redirect } from "next/navigation";
import { listTerms } from "@/lib/lookups";
import { writer, studentForScope, courseForScope, teacherForScope } from "@/features/concerns/access";
import { ConcernForm, type ConcernTarget } from "@/features/concerns/components/ConcernForm";

const deny = () => redirect("/concerns?denied=1");

export default async function NewConcernPage({ searchParams: sp }: { searchParams: Record<string, string> }) {
  const u = await writer();
  // every target ID from the URL is checked against the SLC's campus AND college before anything about it is shown
  const student = sp.student ? (await studentForScope(u, Number(sp.student))) ?? deny() : null;
  const course = sp.course ? (await courseForScope(u, Number(sp.course))) ?? deny() : null;
  const teacher = sp.teacher ? (await teacherForScope(u, Number(sp.teacher))) ?? deny() : null;
  const target: ConcernTarget = student ? { type: "STUDENT", student } : course ? { type: "SUBJECT", course } : teacher ? { type: "TEACHER", teacher } : { type: "GENERAL" };
  return (<>
    <h1>New concern</h1>
    <ConcernForm target={target} terms={await listTerms()} term={sp.term} period={sp.period} />
  </>);
}
