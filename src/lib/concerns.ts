import { redirect } from "next/navigation";
import { q1 } from "./db";
import { requireUser, User } from "./auth";
import { inScope } from "./ctx";

/** Loads a concern and enforces role + campus/college scope (guards direct URL / ID access). */
export async function loadConcern(id: number, u: User, write = false) {
  const c = await q1<any>("SELECT * FROM concern WHERE id=$1", [id]);
  if (!c || !inScope(u, c) || (write && u.role !== "SLC")) redirect("/concerns?denied=1");
  return c;
}
export const writer = () => requireUser(["SLC"]);
export const canSeeRestricted = (u: User) => u.role === "SLC" || u.role === "COO";
