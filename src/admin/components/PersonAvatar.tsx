import s from "./PersonAvatar.module.css";

/** Soft pairs from theme.css. No red or amber: those mean "late" and "needs a look". */
const COLOURS = [s.main, s.blue, s.purple, s.green];

/** The same person always gets the same colour: it comes from their id, so a new name doesn't change it. */
const colourOf = (id: string) => COLOURS[([...id].reduce((n, ch) => (n * 7 + ch.charCodeAt(0)) >>> 0, 0) >>> 4) % COLOURS.length];

/** A round initial for one person. Decoration only: their name is always next to it. `off`: grey, for an account that is turned off. */
export function PersonAvatar({ id, name, small = false, off = false }: { id: string; name: string; small?: boolean; off?: boolean }) {
  return <span className={`${s.avatar} ${small ? s.small : ""} ${off ? s.off : colourOf(id)}`} aria-hidden="true">{name.trim().charAt(0).toUpperCase()}</span>;
}
