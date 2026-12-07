/** Stand-in pages so every sidebar link and Inbox row goes somewhere while the real screens are built. */
export function Placeholder({ title, note }: { title: string; note: string }) {
  return (
    <main>
      <h1>{title}</h1>
      <p>{note}</p>
    </main>
  );
}
