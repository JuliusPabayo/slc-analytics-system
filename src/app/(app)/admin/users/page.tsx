import { requireUser } from "@/lib/auth";
import { listCampuses, listColleges } from "@/lib/lookups";
import { Alert } from "@/components/Alert";
import { listUsers } from "@/features/users/queries";
import { CreateUserForm } from "@/features/users/components/CreateUserForm";
import { UserTable } from "@/features/users/components/UserTable";

export default async function UsersPage({ searchParams }: { searchParams: Record<string, string> }) {
  await requireUser(["ADMIN"]);
  const [users, campuses, colleges] = await Promise.all([listUsers(), listCampuses(), listColleges()]);
  return (<>
    <h1>Users &amp; scopes</h1>
    <Alert tone="err">{searchParams.error}</Alert>
    <p className="muted">Three roles only: COO (all campuses and colleges), SLC (exactly one campus and one college; several SLCs may share a campus) and System Administrator.</p>
    <CreateUserForm campuses={campuses} colleges={colleges} />
    <UserTable users={users} campuses={campuses} colleges={colleges} />
  </>);
}
