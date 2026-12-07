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

## Two ways to work: pick one

- **A. In the browser (Codespaces), recommended.** Nothing to install. Follow **section 1, then "A. Browser setup"** just below, then skip to section 5.
- **B. On your computer.** Install apps once. Follow sections 1 to 4.

## A. Browser setup (Codespaces)

Codespaces is VS Code running in a browser tab, on a computer GitHub provides.
It's free for about 60 hours a month on your own GitHub account.

**First time (about 3 minutes)**
1. Go to **github.com/kell-we/Kelly** → green **Code** button → **Codespaces** tab → **Create codespace on main**.
2. Wait 2–3 minutes. It sets everything up by itself (installs packages, starts the site).
3. When it's ready, the site opens in a new browser tab. Add **`/admin`** to the end of the address, e.g. `https://…-5173.app.github.dev/admin`.
   - If no tab opens: click the **Ports** tab at the bottom → hover over **5173** → click the 🌐 globe icon.
   - If your browser blocked the pop-up, allow pop-ups for github.dev.

✅ If you see the Inbox placeholder, you're set up.

**Every time after that**
- Open **github.com/codespaces** and click your codespace. The site starts again by itself.
- It keeps your files and your branch between visits.
- When you finish for the day: **github.com/codespaces** → **⋯** next to it → **Stop codespace** (it also stops by itself after 30 minutes idle). Stopped codespaces don't use your free hours.

**How the routine (section 6) looks in Codespaces**
| Step | In Codespaces |
|---|---|
| Get the latest `main` | Click the branch name at the **bottom-left** → choose **main** → click **Sync Changes** (🔄 next to it). |
| Make a branch | Bottom-left branch name → **Create new branch…** → type `bel/<task>` → Enter. |
| Commit and push | **Source Control** icon on the left (three dots joined by lines) → write a summary → **Commit** (say **Yes** to staging all changes) → **Publish Branch** the first time, **Sync Changes** after. |
| Open a pull request | Go to github.com/kell-we/Kelly → yellow banner **Compare & pull request** → **Create pull request**. |

Tip: pressing **.** on the GitHub page opens a lighter editor (github.dev). It **can't run the site**, so use Codespaces instead.

---

## 2. Install three free apps (way B only)

1. **Node.js**: runs the project. Get the **LTS** version from nodejs.org and install it like any app.
2. **GitHub Desktop**: moves code between your computer and GitHub without typing commands. Get it from desktop.github.com, open it, and **sign in as `bellllll-png`**.
3. **VS Code**: where you write code. Get it from code.visualstudio.com.

## 3. Download the project (way B only)

1. In GitHub Desktop: **File → Clone repository → URL**.
2. Paste `https://github.com/kell-we/Kelly`, choose where to save it, then click **Clone**.
3. Click **Repository → Open in Visual Studio Code**. If VS Code asks whether you trust the folder, click **Yes**.

## 4. Run it (way B only)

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
import { api, adminStatusLabel, replyDue } from "@shared/api";
import type { AdminViewer, Conversation } from "@shared/types";
```

### Fake API functions for the admin screens

> These are the versions from pull request #2 ("Fake API for the admin screens"). They work once that pull request is merged.

**Every admin call starts with "who is looking" (the viewer).** The fake API only returns what that person is allowed to see. While building, pick one of the made-up people:

```ts
// A partner admin (Brightway Ads). Use pt-nova / a-tuan for the other partner.
const me: AdminViewer = { side: "partner", partnerId: "pt-bright", agentId: "a-hoa" };
// …or, to see the Ecomdy view, use this line instead:
// const me: AdminViewer = { side: "ecomdy", agentId: "a-linh" };
```

| Screen (admin sitemap) | Functions |
|---|---|
| Inbox + tabs | `api.listConversations(me, { status, assigneeId, productId, partnerId, handledBy, escalated, appealsOnly })`. Every filter is optional; `assigneeId: null` = Unassigned. |
| Inbox badges | `replyDue(conversation, targets)` → `{ dueAt, overdue }` (get `targets` from `api.listReplyTimeTargets(me)`); `adminStatusLabel[conversation.status]` → "Needs reply", "Waiting for customer"… |
| Request detail | `api.getConversationForAdmin(me, id)`, `api.assign(me, id, agentId)`, `api.listTeam(me)` (who you can assign) |
| Reply / Reply & solve | `api.sendTeamReply(me, id, text, solve)` |
| Ask for more info | `api.askForMoreInfo(me, id, question)` → status "Waiting for customer" |
| Escalate to Ecomdy (partner) | `api.escalateToEcomdy(me, id, reason)` |
| Send back to partner (Ecomdy) | `api.sendBackToPartner(me, id, note)` |
| Internal notes | `api.listInternalNotes(me, id)`, `api.addInternalNote(me, id, text)` |
| Appeals tab → Unblock / Keep block | `api.getAppeal(appealId)`, `api.getBlockForAppeal(me, appealId)`, `api.decideAppeal(me, appealId, { unblock: true })` or `{ unblock: false, reason }` |
| Answer library · Saved replies | `api.listSavedReplies(me)`, `createSavedReply`, `updateSavedReply`, `deleteSavedReply` |
| Answer library · Chatbot answers | `api.listBotAnswers(me)`, `createBotAnswer`, `updateBotAnswer` (e.g. `{ active: false }` to switch one off), `deleteBotAnswer` |
| Answer library · Most asked | `api.listMostAsked(me, { productId, unansweredOnly })`; answer a gap with `api.createBotAnswer(me, { …, fromMostAskedId })` |
| Answer library · Instant answers (help articles) | `api.listHelpServices()`, `api.listArticles()`, `api.searchArticles(q)` |
| Settings → Reply time limits | `api.listReplyTimeTargets(me)`, `api.updateReplyTimeTarget(me, issueType, businessHours)` |
| Filters | `api.listProducts()`, `api.listPartners()` |

**The privacy rule, in short:**
- A partner sees only its own customers' conversations.
- Ecomdy sees its own customers, plus partner conversations escalated to it, plus appeals of blocks Ecomdy placed.
- Only the team handling a conversation can reply, assign, ask for info or decide. When a partner escalates, it can still read the conversation but not reply.
- Opening a conversation you can't see throws `NotFoundError`: show a "not found" state. Doing something you're not allowed to throws `NotAllowedError`, and its message is written for people (e.g. "Ecomdy is handling this conversation now."), so you can show it as it is.

**Fake data to try:** conversations `c-1` to `c-9`. `c-2` is escalated, `c-8` was sent back, `c-6` is waiting for the customer, `c-7` belongs to the other partner, `c-5` and `c-9` are appeals.

A reply sent with `api.sendTeamReply` appears straight away in the customer's chat. That's the "same chat thread" link between our two sides.

**Missing something?** Don't add it yourself in `src/shared/`. Tell Kelly what you need, and she'll add it (or open a pull request she reviews).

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
| Codespaces: the site tab never opened | Bottom panel → **Ports** → hover **5173** → 🌐. If 5173 isn't listed, click **Terminal** → **+** → type `npm run dev`. |
| Codespaces: the page doesn't update after saving | Refresh the site tab. |
| Codespaces: "You've used your free hours" | Stop codespaces you aren't using (github.com/codespaces). Hours reset monthly. |
