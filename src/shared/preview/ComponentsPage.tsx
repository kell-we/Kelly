import { useRef, useState, type FormEvent, type ReactNode } from "react";
import { ArticleCard, Button, ChatLog, ChatMessage, Chip, Input } from "../components";
import { articles } from "../mock/data";

/** /components: every shared component and state in one place, for Kelly and Bel to check. */
export function ComponentsPage() {
  return (
    <main style={{ maxWidth: 960, margin: "0 auto", padding: "var(--space-8) var(--space-4)", display: "grid", gap: "var(--space-8)" }}>
      <header>
        <h1>Shared components</h1>
        <p style={{ color: "var(--color-text-secondary)", margin: 0 }}>
          From the wireframe kit (Figma page 04 · frame 830:3). Greyscale until high-fi.
        </p>
      </header>

      <Section title="Button">
        <Row>
          <Button>Primary</Button>
          <Button variant="secondary">Secondary</Button>
          <Button variant="link">Link</Button>
          <Button disabled>Disabled</Button>
          <Button loading loadingLabel="Sending…">Send</Button>
          <Button variant="secondary" href="/help">As a link</Button>
        </Row>
        <Note>Tab to see the focus ring. Hover darkens. Press nudges down 1px.</Note>
      </Section>

      <Section title="Input">
        <Row align="start">
          <Input label="Email" placeholder="e.g. name@company.com" hint="We only use it to find your account and reply." style={{ width: 320 }} />
          <Input label="Email" defaultValue="name@company" error="Enter an email like name@company.com" style={{ width: 320 }} />
        </Row>
        <EmailDemo />
      </Section>

      <Section title="Chip">
        <Row>
          <Chip>Payments</Chip>
          <Chip>Ad accounts</Chip>
          <Chip selected>Selected filter</Chip>
          <Chip disabled>Disabled</Chip>
        </Row>
      </Section>

      <Section title="Chat message">
        <div style={{ maxWidth: 420, padding: "var(--space-4)", background: "var(--color-bg-subtle)", borderRadius: "var(--radius)" }}>
          <ChatLog>
            <ChatMessage from="customer" sentAt="2026-12-07T02:00:00Z">My top-up isn't showing.</ChatMessage>
            <ChatMessage
              from="bot"
              sentAt="2026-12-07T02:00:05Z"
              extra={
                <>
                  <ArticleCard title={articles[0].title} summary={articles[0].summary} href={`/help/articles/${articles[0].slug}`} headingLevel={4} />
                  <Row>
                    <Button variant="secondary">Yes, solved</Button>
                    <Button variant="secondary">No, I need help</Button>
                  </Row>
                </>
              }
            >
              Bank transfers can take up to 1 business day. This article shows how to check:
            </ChatMessage>
            <ChatMessage from="team" sender="Linh · Support team" sentAt="2026-12-07T03:10:00Z">
              Hi An, I found the transfer. It will show in your balance within the hour.
            </ChatMessage>
          </ChatLog>
        </div>
        <Note>Team sender label is TO CONFIRM (proposed: first name + brand).</Note>
      </Section>

      <Section title="Article card">
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(260px, 1fr))", gap: "var(--space-4)" }}>
          {articles.map((a) => (
            <ArticleCard key={a.id} title={a.title} summary={a.summary} href={`/help/articles/${a.slug}`} />
          ))}
        </div>
      </Section>
    </main>
  );
}

/** A1 behaviour: Continue is always enabled; it validates on click and moves focus to the error. */
function EmailDemo() {
  const ref = useRef<HTMLInputElement>(null);
  const [error, setError] = useState<string>();
  const [state, setState] = useState<"idle" | "working" | "done">("idle");

  function submit(e: FormEvent) {
    e.preventDefault();
    const v = ref.current?.value.trim() ?? "";
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v)) {
      setError(v ? "Enter an email like name@company.com" : "Enter your email to continue");
      ref.current?.focus();
      return;
    }
    setError(undefined);
    setState("working");
    setTimeout(() => setState("done"), 1200);
  }

  return (
    <form onSubmit={submit} noValidate style={{ display: "flex", gap: "var(--space-3)", alignItems: "flex-start", flexWrap: "wrap" }}>
      <Input
        ref={ref}
        label="Try it: email step (A1)"
        type="email"
        inputMode="email"
        autoComplete="email"
        spellCheck={false}
        placeholder="e.g. name@company.com"
        hint="We only use it to find your account and reply."
        error={error}
        style={{ width: 320 }}
      />
      <div style={{ paddingTop: 23 }}>
        <Button type="submit" loading={state === "working"} loadingLabel="Checking…">
          {state === "done" ? "Checked ✓" : "Continue"}
        </Button>
      </div>
    </form>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section style={{ display: "grid", gap: "var(--space-4)" }}>
      <h2 style={{ margin: 0, paddingBottom: "var(--space-2)", borderBottom: "1px solid var(--color-border)" }}>{title}</h2>
      {children}
    </section>
  );
}
function Row({ children, align = "center" }: { children: ReactNode; align?: "center" | "start" }) {
  return <div style={{ display: "flex", flexWrap: "wrap", gap: "var(--space-3)", alignItems: align === "start" ? "flex-start" : "center" }}>{children}</div>;
}
function Note({ children }: { children: ReactNode }) {
  return <p style={{ margin: 0, fontSize: "var(--text-caption)", color: "var(--color-text-secondary)" }}>{children}</p>;
}
