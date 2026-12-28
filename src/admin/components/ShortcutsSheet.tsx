import { Fragment } from "react";
import { Button } from "@shared/components";
import { KEYS } from "../lib/keys";
import { Modal } from "./Modal";
import s from "./ShortcutsSheet.module.css";

/** "?": every key in one place. All optional: each has a visible button too. Only the keys this person can use. */
export function ShortcutsSheet({ open, leader, onClose }: { open: boolean; leader: boolean; onClose: () => void }) {
  const groups: { title: string; keys: [string[], string][] }[] = [
    { title: "In a list", keys: [[["J", "K"], "Next / previous request"], [["Enter"], "Open it"], [[KEYS.preview], "Preview"], [["Esc"], "Close the preview, clear the selection"]] },
    { title: "On a request", keys: [
      ...(leader ? [[[KEYS.assignMe], "Assign to me"], [[KEYS.reassign], "Reassign"]] as [string[], string][] : []),
      [[KEYS.urgency], "Change urgency"], [[KEYS.solve], "Solve"], [["Esc"], "Back to the list"],
    ] },
    { title: "Anywhere", keys: [[["Ctrl", "K"], "Search, go to a page, run an action"], [["?"], "This list"]] },
  ];
  return (
    <Modal open={open} title="Keyboard shortcuts" onClose={onClose} actions={<Button variant="secondary" onClick={onClose}>Close</Button>}>
      <p className={s.intro}>All optional. Everything here has a button too, and the tooltips show the key.</p>
      {groups.map((g) => (
        <Fragment key={g.title}>
          <h3 className={s.group}>{g.title}</h3>
          <dl className={s.list}>
            {g.keys.map(([keys, what]) => (
              <div key={what}><dt>{what}</dt><dd>{keys.map((k) => <kbd key={k}>{k}</kbd>)}</dd></div>
            ))}
          </dl>
        </Fragment>
      ))}
    </Modal>
  );
}
