# Support Center (front end)

One website for all Ecomdy products, with a **customer view** and an **admin view**.
We build the front end only. The backend and chatbot are built by another team, so
everything runs on fake data until their API is available.

**New here? Start with [GETTING-STARTED.md](GETTING-STARTED.md).** No installs needed: open it in **GitHub Codespaces** (Code → Codespaces → Create codespace on main) and the site starts by itself.

## Run it

```bash
npm install
npm run dev        # http://localhost:5173/help, /admin, and /components (all shared components)
npm run typecheck  # run before every pull request
```

## Who owns what

**Bel builds the admin view. Kelly builds everything else**: the customer view (help home, articles, chat, appeal), the shared parts and the app shell.

| Folder | Owner | Rule |
|---|---|---|
| `src/admin/` | Bel | Only Bel edits |
| `src/customer/` | Kelly | Only Kelly edits |
| `src/shared/` | Kelly | Kelly edits; Bel also reviews changes to `types/` and `api/` |
| `src/main.tsx`, config files | Kelly | |

`src/shared/` holds:
- `types/`: the data shapes both views use (conversation, message, appeal, article…). Bel's screens depend on these, so **agree changes with Bel before merging**.
- `mock/`: fake data that covers every status.
- `api/`: the only way screens get data. When the real API arrives, only this file changes. Bel reviews changes because the admin screens call it.
- `tokens/`: fonts, sizes, spacing, colours. Bel uses them as they are.
- `components/`: Button, Input, Chip, ChatMessage + ChatLog, ArticleCard (import from `@shared/components`; see them at `/components`). Bel uses them; if the admin view needs a new shared component or a change, Bel asks Kelly (or opens a pull request Kelly reviews).

Items marked `TO CONFIRM` in the types are open questions in the design (see CLAUDE.md one folder up).

## Testing states with the fake API

In the browser console (dev only):

```js
api.dev.setDelay(3000)  // slow → check loading states
api.dev.failNext()      // next request fails → check error states
api.dev.reset()         // restore the fake data
```

## How we work with Git

1. `main` always works. Never push to it directly.
2. Start each piece of work on a branch named after you and the task:
   `git switch -c kelly/chat-email-step` or `git switch -c bel/inbox-tabs`
3. Commit small, push, open a pull request into `main`.
4. Every pull request needs 1 approval from the other person. `.github/CODEOWNERS` makes GitHub ask them automatically. Talk to each other before changing `src/shared/types/` or `src/shared/api/`.
5. Merge, then everyone updates: `git switch main && git pull`.
6. Merge small and often, at least every couple of days, so conflicts stay small.

### One-time GitHub setup

1. Create an empty **private** repo on GitHub (no README), then:
   ```bash
   git remote add origin https://github.com/<owner>/support-center.git
   git push -u origin main
   ```
2. Settings → Collaborators → invite Bel.
3. Settings → Branches → rule for `main`: require a pull request before merging, with 1 approval. (Done. "Require review from Code Owners" is left off on purpose: with two people each owning a folder, an author can't approve their own pull request, so it would block merges.)
4. CODEOWNERS lists `@kell-we` (Kelly) and `@bellllll-png` (Bel) on everything, so the other person is always asked to review.

## Order of work

1. Kelly: walk Bel through `src/shared/types` and agree it, then build the shared components and tokens.
2. In parallel: customer pages (Kelly) and admin pages (Bel), both using `api` and the shared components.
3. Together: the chat thread. A reply sent from the admin view (`api.sendTeamReply`) must appear in the customer chat (`api.watchConversation`).
