# Support Center (front end)

One website for all Ecomdy products, with a **customer view** and an **admin view**.
We build the front end only. The backend and chatbot are built by another team, so
everything runs on fake data until their API is available.

## Run it

```bash
npm install
npm run dev        # http://localhost:5173/help  and  /admin
npm run typecheck  # run before every pull request
```

## Who owns what

| Folder | Owner | Rule |
|---|---|---|
| `src/customer/` | Kelly | Only Kelly edits |
| `src/admin/` | Bel | Only Bel edits |
| `src/shared/` | Both | Change by pull request; the other person reviews |

`src/shared/` holds:
- `types/`: the data shapes both views use (conversation, message, appeal, article…). **Agree on changes here before coding against them.**
- `mock/`: fake data that covers every status.
- `api/`: the only way screens get data. When the real API arrives, only this file changes.
- `tokens/`: fonts, sizes, spacing, colours.
- `components/`: Button, Input, Chat message, etc.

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
4. The other person reviews any pull request that touches `src/shared/` (GitHub asks them automatically through `.github/CODEOWNERS`).
5. Merge, then everyone updates: `git switch main && git pull`.
6. Merge small and often, at least every couple of days, so conflicts stay small.

### One-time GitHub setup

1. Create an empty **private** repo on GitHub (no README), then:
   ```bash
   git remote add origin https://github.com/<owner>/support-center.git
   git push -u origin main
   ```
2. Settings → Collaborators → invite Bel.
3. Settings → Branches → add a rule for `main`: require a pull request before merging, require review from Code Owners.
4. Put your real GitHub usernames in `.github/CODEOWNERS`.

## Order of work

1. Together: agree `src/shared/types`, then build the shared components and tokens.
2. Separately: customer pages (Kelly) and admin pages (Bel), both using `api`.
3. Together: the chat thread. A reply sent from the admin view (`api.sendTeamReply`) must appear in the customer chat (`api.watchConversation`).
