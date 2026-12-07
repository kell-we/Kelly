import { useParams } from "react-router-dom";
import { Button } from "@shared/components";

/** Stand-in pages so every sidebar link and Inbox row goes somewhere while the real screens are built. */
export function Placeholder({ title, note }: { title: string; note: string }) {
  return (
    <main>
      <h1>{title}</h1>
      <p>{note}</p>
    </main>
  );
}

/** A3 Request detail: not built yet. */
export function RequestPlaceholder() {
  const { id } = useParams();
  return (
    <main>
      <p><Button variant="link" href="/admin">← Inbox</Button></p>
      <h1>Request {id}</h1>
      <p>Request detail (A3) comes next.</p>
    </main>
  );
}
