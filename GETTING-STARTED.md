# Getting started (for Bel)

Hi Bel! This is everything you need to start building the **admin view** of the Support Center.
It assumes you've never used GitHub or run a project like this before. Allow about 30 minutes the first time.

You don't need any files sent to you. Everything is in this GitHub repo.

---

## 0. Words you'll see

| Word | Meaning |
|---|---|
| **Repo** | This project, stored on GitHub so we both have the same copy. |
| **Commit** | A saved checkpoint of your changes, with a short note ("Add inbox tabs"). |
| **Branch** | Your own copy to work on. `main` is the official version; nobody works on it directly. |
| **Pull request (PR)** | "Please check my branch and add it to `main`." Kelly approves yours, you approve Kelly's. |
| **Merge** | Adding an approved pull request into `main`. |

---

## 1. Accept the invite

Check the email linked to your GitHub account (`bellllll-png`) for an invite to **kell-we/Kelly** and click **Accept**.
If you can't find it, go to github.com/kell-we/Kelly. The invite banner shows at the top.

## 2. Install three free apps

1. **Node.js**: runs the project. Get the **LTS** version from nodejs.org and install it like any app.
2. **GitHub Desktop**: moves code between your computer and GitHub without typing commands. Get it from desktop.github.com, open it, and **sign in as `bellllll-png`**.
3. **VS Code**: where you write code. Get it from code.visualstudio.com.

## 3. Download the project

1. In GitHub Desktop: **File → Clone repository → URL**.
2. Paste `https://github.com/kell-we/Kelly`, choose where to save it, then click **Clone**.
3. Click **Repository → Open in Visual Studio Code**. If VS Code asks whether you trust the folder, click **Yes**.

## 4. Run it

1. In VS Code: **View → Terminal**. A text box opens at the bottom.
2. Type each line and press Enter:
   ```bash
   npm install
   ```
   This takes about a minute and is only needed the first time, or if Kelly says packages changed.
   ```bash
   npm run dev
   ```
3. Open these in your browser:
   - **http://localhost:5173/admin**: your area. For now it's an empty "Inbox" placeholder.
   - **http://localhost:5173/components**: every shared button, input, chat bubble and card you can use.
   - **http://localhost:5173/help**: the customer website Kelly built, so you can see the style.
4. Leave the terminal running while you work. Pages update by themselves when you save a file.
   To stop it, click in the terminal and press **Ctrl + C**.

✅ If you see the Inbox placeholder, you're set up.

---

## 5. Where you work

**You only edit files inside `src/admin/`.** Everything else belongs to Kelly. Every pull request needs one approval from the other person before it can merge.

| Path | What it is |
|---|---|
| `src/admin/routes.tsx` | The list of admin pages and their addresses. Add your pages here. |
| `src/admin/pages/Inbox.tsx` | A placeholder. Replace it with the real Inbox. |
| `src/shared/components` | Shared parts to use: `Button`, `Input`, `Chip`, `ChatMessage` + `ChatLog`, `ArticleCard`. |
| `src/shared/types` | What a conversation, message, appeal, article, etc. looks like. |
| `src/shared/api` | **The only way to get data.** It's fake for now (the real backend is another team's). |
| `src/shared/tokens/tokens.css` | Fonts, sizes, spacing, greys. Use these instead of typing your own values. |

Using shared parts in your files:

```tsx
import { Button, Input, ChatLog, ChatMessage } from "@shared/components";
import { api } from "@shared/api";
import type { Conversation } from "@shared/types";
```

### Fake API functions for the admin screens

| Screen (admin sitemap) | Functions |
|---|---|
| Inbox + tabs | `api.listConversations({ status, assigneeId, appealsOnly })` |
| Request detail | `api.getConversation(id)`, `api.assign(id, agentId)`, `api.sendTeamReply(id, agentId, text, solve)` |
| Internal notes | `api.listInternalNotes(id)`, `api.addInternalNote(id, agentId, text)` |
| Appeals tab → Unblock / Keep block | `api.getAppeal(id)`, `api.decideAppeal(appealId, agentId, { unblock: true })` or `{ unblock: false, reason }` |
| Answer library (Instant answers) | `api.listHelpServices()`, `api.listArticles()`, `api.searchArticles(q)` |
| Team members | `api.listAgents()` |

A reply sent with `api.sendTeamReply` appears straight away in the customer's chat. That's the "same chat thread" link between our two sides.

**Missing something?** For example Saved replies, Most asked or reply-time limits aren't in the fake API yet. Don't add them yourself in `src/shared/`. Tell Kelly what you need, and she'll add it (or open a pull request she reviews).

### Testing loading and error states

Every screen needs empty, loading, error and success states. In the browser, press **Cmd + Option + J** (Mac) or **Ctrl + Shift + J** (Windows) to open the console, then type:

```js
api.dev.setDelay(3000)  // everything loads slowly → check loading
api.dev.failNext()      // the next request fails → check the error message
api.dev.reset()         // put the fake data back
```

---

## 6. The routine for every task

Do this each time you start something, e.g. "Inbox tabs".

**1. Get the latest `main`**
GitHub Desktop → **Current branch** must say `main` → click **Fetch origin**, then **Pull origin** if it appears.

**2. Make a branch**
**Current branch → New branch** → name it `bel/<task>`, e.g. `bel/inbox-tabs` → **Create branch** → **Publish branch**.

**3. Work, and commit small pieces**
Edit in VS Code and save. In GitHub Desktop, write a short summary at the bottom left → **Commit to bel/inbox-tabs** → **Push origin**.
Push at least once a day, so your work is backed up.

**4. Open a pull request**
**Preview Pull Request → Create pull request**. It opens GitHub in your browser. Say what you built and what to check → **Create pull request**. Kelly gets asked to review automatically.

**5. Kelly reviews**
She either approves it or asks for changes. For changes, just commit and push again on the same branch. The pull request updates itself.

**6. Merge**
Once approved: **Merge pull request → Confirm merge → Delete branch**. Then start again at step 1.

**Reviewing Kelly's pull requests:** you'll get an email. Open it → **Files changed** to see what changed → **Review changes** → **Approve** (or **Request changes** with a comment) → **Submit review**.

---

## 7. Rules that keep us out of trouble

- Only edit `src/admin/`.
- Never work on `main` directly. GitHub won't let it merge without an approval anyway.
- Pull `main` every day or two, so our work doesn't drift apart.
- Small pull requests are easier to review than big ones.
- Talk to Kelly before anything in `src/shared/types` or `src/shared/api` changes. Both sides depend on them.
- Wireframes are **greyscale** for now: use the tokens in `tokens.css`, no brand colours yet.
- **If GitHub Desktop says "conflict"**, it means we both changed the same lines. Don't delete anything; message Kelly and we'll sort it out together.

## 8. Something not working?

| Problem | Fix |
|---|---|
| `npm: command not found` | Node.js isn't installed, or VS Code was open while you installed it. Quit VS Code and reopen. |
| The page is blank or shows a red error | Read the terminal. Often it's a typo in the file you just saved. **Cmd/Ctrl + Z** to undo. |
| `Port 5173 is in use` | The site is already running in another terminal. Use that one, or close it with Ctrl + C. |
| Changes from Kelly don't show | Switch to `main`, **Fetch origin**, **Pull origin**, then run `npm install` again. |
| Can't push | Make sure you accepted the invite (step 1) and are signed in to GitHub Desktop as `bellllll-png`. |
