import { useEffect, useState } from "react";
import { Button } from "@shared/components";
import type { Agent } from "@shared/types";
import { Modal } from "./Modal";
import { WorkButton } from "./WorkButton";
import s from "./LibraryForm.module.css";

/** Confirm before removing a teammate (A6). Their open requests are auto-assigned to the least busy teammate left. */
export function RemoveTeammateModal({ agent, openCount, onClose, onRemove }: {
  agent: Agent | null;
  /** How many open requests they own; null while counting. */
  openCount: number | null;
  onClose: () => void;
  onRemove: () => Promise<void>;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => { setError(null); }, [agent]);

  async function remove() {
    setBusy(true);
    setError(null);
    try {
      await onRemove();
    } catch (e) {
      setError(e instanceof Error && e.message ? e.message : "Something went wrong. Try again.");
    } finally {
      setBusy(false);
    }
  }

  const name = agent?.firstName ?? "";
  const invited = agent?.status === "invited";
  return (
    <Modal
      open={agent !== null}
      title={invited ? `Cancel ${name}'s invite?` : `Remove ${name} from the team?`}
      onClose={onClose}
      actions={
        <>
          <Button variant="secondary" onClick={onClose}>Cancel</Button>
          {/* Danger style from the style guide (red border + text), like Keep block. */}
          <WorkButton variant="secondary" main className="admin-danger" loading={busy} loadingLabel={invited ? "Cancelling…" : "Removing…"} disabled={openCount === null} onClick={remove}>
            {invited ? "Cancel invite" : "Remove"}
          </WorkButton>
        </>
      }
    >
      <div className={s.form}>
        {invited ? (
          <p className={s.intro}>{agent?.email} won't be able to join with this invite.</p>
        ) : (
          <>
            <p className={s.intro}>{name} won't be able to sign in to your admin or answer requests.</p>
            <p className={s.intro}>
              {openCount === null
                ? "Checking their requests…"
                : openCount === 0
                  ? `${name} owns no open requests.`
                  : `${name}'s ${openCount} open ${openCount === 1 ? "request goes" : "requests go"} to the least busy teammate (auto-assign).`}
            </p>
          </>
        )}
        {error && <p className={s.error} role="alert">⚠ {error}</p>}
      </div>
    </Modal>
  );
}
