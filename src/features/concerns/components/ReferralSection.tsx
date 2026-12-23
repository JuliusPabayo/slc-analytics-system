import { isoDate } from "@/lib/format";
import { Chip } from "@/components/Chip";
import { addReferral, setReferralStatus } from "../actions";
import { DESTINATIONS, REFERRAL_STATUSES, type Destination } from "../constants";
import styles from "./Entry.module.css";

type Ssp = { section: string | null; adviser: string | null } | null;
type Props = { concernId: number; rows: any[]; canWrite: boolean; canAdd: boolean; showRestricted: boolean; ssp?: Ssp };

const sspLabel = (s: NonNullable<Ssp>) => [s.adviser, s.section && `section ${s.section}`].filter(Boolean).join(", ");

export function ReferralSection({ concernId, rows, canWrite, canAdd, showRestricted, ssp }: Props) {
  return (
    <div className="card"><h3>Referrals</h3>
      <p className="muted">Only the fact, date, destination and status are shared. Restricted notes are visible to the SLC and COO only.</p>
      {rows.map((r) => <div key={r.id} className={styles.entry}>
        <b>{DESTINATIONS[r.destination as Destination]?.label ?? r.destination}</b> · {isoDate(r.referral_date)} <Chip>{r.status}</Chip>
        {r.destination === "SSP" && ssp && <div className={styles.sub}>SSP adviser: {sspLabel(ssp)}</div>}
        {showRestricted && r.restricted_note && <div className={`${styles.sub} ${styles.restricted}`}>🔒 {r.restricted_note}</div>}
        {canWrite && <form action={setReferralStatus.bind(null, concernId)} className="inline"><input type="hidden" name="rid" value={r.id} />
          <select name="status" defaultValue={r.status}>{REFERRAL_STATUSES.map((s) => <option key={s}>{s}</option>)}</select> <button className="btn ghost">Update</button></form>}
      </div>)}
      {!rows.length && <p className="muted">No referrals.</p>}
      {canAdd && <form action={addReferral.bind(null, concernId)} className="form">
        <div className="row"><label>Refer to<select name="destination">
          {(Object.keys(DESTINATIONS) as Destination[]).map((k) => <option key={k} value={k}>{DESTINATIONS[k].option}</option>)}
        </select></label></div>
        {ssp && <p className="muted">The student's SSP adviser this term: {sspLabel(ssp)}</p>}
        <label>Restricted note (optional)<textarea name="restricted_note" rows={2} /></label>
        <button className="btn">Create referral</button>
      </form>}
    </div>
  );
}
