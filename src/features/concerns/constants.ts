/** Allowed values for the concerns workflow. They match the CHECK constraints in db/schema.sql. */
export const CONCERN_STATUSES = ["OPEN", "IN_PROGRESS", "CLOSED"] as const;
export const INTERVENTION_KINDS = ["Remediation", "Tutoring", "Subject support", "Teaching coaching", "Student conference", "Other"] as const;
export const INTERVENTION_STATUSES = ["PLANNED", "ONGOING", "DONE", "CANCELLED"] as const;
export const REFERRAL_STATUSES = ["SENT", "ACKNOWLEDGED", "COMPLETED"] as const;
export const DESTINATIONS = {
  ALC: { label: "Active Learning Coordinator", option: "Active Learning Coordinator" },
  SSP: { label: "SSP adviser", option: "SSP adviser (attendance)" },
  KSH: { label: "Kasama Support Hub", option: "Kasama Support Hub (permit / non-academic)" },
} as const;
export type Destination = keyof typeof DESTINATIONS;

export const isOneOf = <T extends readonly string[]>(list: T, v: unknown): v is T[number] => typeof v === "string" && (list as readonly string[]).includes(v);
