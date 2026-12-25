import { describe, it, expect, afterEach } from "vitest";
import { safeCell, toCsv } from "@/lib/csv";
import { validateRuleSet } from "@/features/rules/validate";
import { normalizeName } from "@/lib/names";
import { scope, signingKey, type User } from "@/lib/auth";
import { inScope } from "@/lib/ctx";
import { CLIENT_TEMPLATE, REQUIRED } from "@/lib/importer";

const slc: User = { id: 5, email: "slc@x", full_name: "SLC", role: "SLC", campus_id: 1, college_id: 10 };
const coo: User = { id: 2, email: "coo@x", full_name: "COO", role: "COO", campus_id: null, college_id: null };

describe("CSV export (item 5: formula injection)", () => {
  it.each(["=HYPERLINK(\"http://x\")", "+1+1", "-2+3", "@SUM(A1)", "\tX"])("neutralises %j", (v) => {
    expect(safeCell(v).replace(/^"/, "").startsWith("'")).toBe(true);
  });
  it("leaves real numbers alone, including negatives", () => {
    expect(safeCell(-12.5)).toBe("-12.5");
    expect(safeCell(0)).toBe("0");
  });
  it("quotes commas, quotes and newlines", () => {
    expect(safeCell('ABADA, "ANGEL"')).toBe('"ABADA, ""ANGEL"""');
    expect(toCsv([["a", null], [1, "b\nc"]])).toBe('a,\n1,"b\nc"');
  });
});

describe("Zone rule set validation (item 7)", () => {
  const ok = { name: "PHINMA", passing_mark: 60, student_yellow_min: 1, student_red_min: 2, subject_green_max: 10, subject_yellow_max: 40 };
  it("accepts the initial PHINMA rules", () => expect(validateRuleSet(ok)).toEqual([]));
  it.each([
    ["empty name", { name: "  " }],
    ["passing mark over 100", { passing_mark: 101 }],
    ["passing mark 0", { passing_mark: 0 }],
    ["NaN passing mark", { passing_mark: Number.NaN }],
    ["Yellow at 0 failed", { student_yellow_min: 0 }],
    ["Red not above Yellow", { student_red_min: 1 }],
    ["fractional failed count", { student_red_min: 2.5 }],
    ["Green above Yellow", { subject_green_max: 50 }],
    ["Yellow at 100%", { subject_yellow_max: 100 }],
  ])("rejects %s", (_label, patch) => expect(validateRuleSet({ ...ok, ...patch }).length).toBeGreaterThan(0));
});

describe("Teacher name normalisation (item 9)", () => {
  it("merges spelling noise", () => {
    expect(normalizeName("SALVADOR, IAN PAUL P  ")).toBe("SALVADOR, IAN PAUL P");
    expect(normalizeName("Salvador,  Ian Paul P.")).toBe("SALVADOR, IAN PAUL P");
    expect(normalizeName("SALVADOR ,IAN PAUL P")).toBe("SALVADOR, IAN PAUL P");
  });
  it("keeps different people different", () => expect(normalizeName("RATUNIL, RONIE")).not.toBe(normalizeName("RATUNIL, RONNIE")));
  it("handles empty values", () => expect(normalizeName(null)).toBe(""));
});

describe("Access scope (functional test case 3)", () => {
  it("locks an SLC to their own campus and college even if the URL asks for others", () => {
    expect(scope(slc, "2", "99")).toEqual({ campusId: 1, collegeId: 10 });
  });
  it("lets the COO choose any campus or all campuses", () => {
    expect(scope(coo, "2", "")).toEqual({ campusId: 2, collegeId: null });
    expect(scope(coo, undefined, undefined)).toEqual({ campusId: null, collegeId: null });
  });
  it("requires BOTH campus and college to match for an SLC", () => {
    expect(inScope(slc, { campus_id: 1, college_id: 10 })).toBe(true);
    expect(inScope(slc, { campus_id: 2, college_id: 10 })).toBe(false); // same college, other campus (item 2)
    expect(inScope(slc, { campus_id: 1, college_id: 11 })).toBe(false);
    expect(inScope(coo, { campus_id: 2, college_id: 11 })).toBe(true);
  });
});

describe("Session secret (item 1)", () => {
  const saved = process.env.AUTH_SECRET;
  afterEach(() => { process.env.AUTH_SECRET = saved; });
  it("refuses to sign without AUTH_SECRET (no built-in fallback)", () => {
    delete process.env.AUTH_SECRET;
    expect(() => signingKey()).toThrow(/AUTH_SECRET/);
  });
  it("refuses a short secret", () => {
    process.env.AUTH_SECRET = "short";
    expect(() => signingKey()).toThrow(/32/);
  });
  it("accepts a 32+ character secret", () => {
    process.env.AUTH_SECRET = "x".repeat(32);
    expect(signingKey()).toBeInstanceOf(Uint8Array);
  });
});

describe("Outcome review movement (pure calculation, moved out of the page)", () => {
  it("counts improved, worse and out-of-Red students from P1 to the latest period", async () => {
    const { summariseMovement } = await import("@/features/outcomes/queries");
    const s = summariseMovement([
      { p1: "RED", p2: "YELLOW", p3: "GREEN" }, // improved, out of Red
      { p1: "RED", p2: "RED", p3: null },       // latest = P2 RED: not improved
      { p1: "YELLOW", p2: null, p3: "RED" },    // worse
      { p1: "GREEN", p2: "GREEN", p3: "GREEN" },
      { p1: null, p2: "RED", p3: "RED" },       // no P1: ignored
    ]);
    expect(s).toMatchObject({ atRisk: 3, worse: 1, redAtP1: 2, outOfRed: 1 });
    expect(s.improved).toHaveLength(1);
  });
});

describe("Client SIS export template (24 columns, as PHINMA provides it)", () => {
  it("lists the 24 headers of the Grade Deliberation Report, each once", () => {
    expect(CLIENT_TEMPLATE).toHaveLength(24);
    expect(new Set(CLIENT_TEMPLATE).size).toBe(24);
  });
  it("every column the importer requires is in the client's template", () => {
    for (const h of [...REQUIRED, "P1", "P2", "P3", "SSP SECTION", "SSP ADVISER", "GRADE", "REMARKS"]) expect(CLIENT_TEMPLATE).toContain(h);
  });
});
