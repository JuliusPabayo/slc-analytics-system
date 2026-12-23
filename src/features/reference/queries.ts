import { q } from "@/lib/db";
import { listCampuses, listColleges, listTerms } from "@/lib/lookups";

export async function referenceData() {
  const [campuses, colleges, programs, terms] = await Promise.all([listCampuses(), listColleges(),
    q<any>("SELECT p.*, c.name college FROM program p LEFT JOIN college c ON c.id=p.college_id ORDER BY p.name"), listTerms()]);
  return { campuses, colleges, programs, terms };
}
