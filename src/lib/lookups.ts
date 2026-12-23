/** Reference lists used by many pages (terms, campuses, colleges). Read-only. */
import { q } from "./db";

export const listTerms = () => q<any>("SELECT * FROM academic_term ORDER BY sort_order DESC");
export const listCampuses = () => q<any>("SELECT * FROM campus ORDER BY code");
export const listColleges = () => q<any>("SELECT * FROM college ORDER BY name");
export const termExists = async (id: number) => (await q("SELECT 1 FROM academic_term WHERE id=$1", [id])).length > 0;
