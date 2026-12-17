import { useEffect, useState } from "react";
import { Button } from "@shared/components";
import { useChat } from "../chat/ChatContext";
import { AskBox } from "../components/AskBox";
import { SearchMatches } from "../components/SearchMatches";
import { tabTitle } from "../brand";
import s from "./NotFoundPage.module.css";

/**
 * Something isn't there (D3 "Loading / error" note): "This article has moved" + search + Ask.
 * Never a dead end.
 */
export function NotFoundPage({ what = "page" }: { what?: string }) {
  const chat = useChat();
  const [query, setQuery] = useState("");
  const ask = (q: string) => chat.open({ question: q });
  useEffect(() => { document.title = tabTitle(`This ${what} has moved`); }, [what]);
  return (
    <div className={s.page}>
      <h1 className={s.h1}>This {what} has moved</h1>
      <p className={s.lead}>Search for it below, or ask us in the chat.</p>
      <AskBox label="Search help articles" placeholder="Search help articles" value={query} onChange={setQuery} onAsk={ask} />
      <SearchMatches query={query} />
      <div className={s.links}>
        <Button variant="link" href="/help">Go to Help home</Button>
      </div>
    </div>
  );
}
