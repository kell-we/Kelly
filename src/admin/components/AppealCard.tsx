import type { AccountBlock, Appeal, ID } from "@shared/types";
import s from "./AppealCard.module.css";

interface AppealCardProps {
  appeal: Appeal;
  block: AccountBlock | null;
  /** "Mai", "Ecomdy", … */
  blockedByName: string;
  /** Earlier appeals on the same block, newest first. */
  history: Appeal[];
  /** Name of the person who decided an appeal. */
  nameOf: (agentId: ID | null) => string;
}

const date = (iso: string) => new Date(iso).toLocaleString([], { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });

function decisionText(a: Appeal, nameOf: (id: ID | null) => string): string | null {
  if (a.status === "unblocked") return `Unblocked by ${nameOf(a.decidedBy)}${a.decidedAt ? ` · ${date(a.decidedAt)}` : ""}`;
  if (a.status === "kept_blocked") return `Kept blocked by ${nameOf(a.decidedBy)}${a.decidedAt ? ` · ${date(a.decidedAt)}` : ""}`;
  return null;
}

/**
 * A4 · Appeal section (top of Request detail): the block, the customer's appeal + proof,
 * the decision once made, and earlier appeals on the same block.
 */
export function AppealCard({ appeal, block, blockedByName, history, nameOf }: AppealCardProps) {
  const decision = decisionText(appeal, nameOf);
  return (
    <section className={s.card} aria-labelledby="appeal-title">
      <h2 id="appeal-title" className={s.title}>Appeal</h2>

      <dl className={s.facts}>
        {block && <div className={s.wide}><dt>Block reason</dt><dd>{block.reason}</dd></div>}
        <div><dt>Blocked by</dt><dd>{blockedByName}</dd></div>
        {block && <div><dt>Blocked on</dt><dd>{date(block.blockedAt)}</dd></div>}
        <div className={s.wide}><dt>Customer's appeal</dt><dd>{appeal.explanation}</dd></div>
        {appeal.proof.length > 0 && (
          <div className={s.wide}>
            <dt>Proof</dt>
            <dd className={s.files}>{appeal.proof.map((f) => <span key={f.id} className={s.file}>📎 {f.fileName}</span>)}</dd>
          </div>
        )}
        {decision && (
          <div className={s.wide}>
            <dt>Decision</dt>
            <dd>
              <strong>{decision}</strong>
              {appeal.decisionReason && <span className={s.reason}>“{appeal.decisionReason}”</span>}
            </dd>
          </div>
        )}
      </dl>

      <div className={s.history}>
        <h3 className={s.label}>Appeal history</h3>
        {history.length === 0 ? (
          <p className={s.muted}>No earlier appeals.</p>
        ) : (
          <ol className={s.list}>
            {history.map((a) => (
              <li key={a.id} className={s.item}>
                <p className={s.itemHead}>
                  <span>Appeal sent {date(a.sentAt)}</span>
                  <span className={s.outcome}>{a.status === "unblocked" ? "Unblocked" : a.status === "kept_blocked" ? "Kept blocked" : "Not decided"}</span>
                </p>
                <p className={s.itemText}>“{a.explanation}”{a.proof.length > 0 && <> · 📎 {a.proof.map((f) => f.fileName).join(", ")}</>}</p>
                {a.decisionReason && <p className={s.itemText}>Reason: {a.decisionReason}</p>}
                {decisionText(a, nameOf) && <p className={s.muted}>{decisionText(a, nameOf)}</p>}
              </li>
            ))}
          </ol>
        )}
      </div>
    </section>
  );
}
