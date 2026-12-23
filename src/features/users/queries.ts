import { q } from "@/lib/db";

export const listUsers = () => q<any>(`SELECT u.*, c.code campus, cl.name college FROM app_user u
  LEFT JOIN campus c ON c.id=u.campus_id LEFT JOIN college cl ON cl.id=u.college_id ORDER BY u.role, u.full_name`);
