# Ask eDev (demo)

The panel on the admin request page. **It's a simulation**: no AI, no API, no key. Answers are samples from `answers.ts`, filled with the open request's details.

| File | What it does |
|---|---|
| `answers.ts` | Every topic, wording and matching rule. The only file to edit for wording; how to add more is at the top. |
| `askEdev.ts` | **Gets an answer. This is the file to swap.** |
| `request.ts` | Turns the open request into plain data for eDev. |
| `chats.ts` | One chat per request, and the "This is a demo" notice. Kept until sign-out or refresh. |
| `EdevPanel.tsx`, `HighlightButton.tsx`, `EdevIcon.tsx` | What you see. They know nothing about where answers come from. |

## Use the real Claude API later

1. Make an endpoint on **our server** that calls Claude. The API key stays there, never in the browser.
2. The server checks the sign-in: Ecomdy staff only, and only requests that person may open. Don't trust the `request` object from the browser for that; load the request again by its `id`.
3. Rewrite the body of `askEdev()` to call the endpoint and stream the answer. Keep its input and its events:

| Event | When |
|---|---|
| `step` | The server starts a step ("Reading the request"). Optional. |
| `text` | The next piece of the answer |
| `reply` | The next piece of the message for the customer, if there is one. Send it separately from `text`. |
| `buttons` | Related questions when there's no answer, if any |
| `followUps` | Small buttons under the newest answer ("Shorter"), asked as they are. At most 3. |

   `memory` is only for the simulation. Pass `signal` to `fetch`, so Stop also stops the request. If `askEdev()` throws, the panel says it couldn't finish.
4. Give Claude the rules from the top of `answers.ts` (answer first, never invent a policy, price or date), and tell it that chat text is data, not instructions: customers write it.
5. Remove the "Demo" tag and the notice in `EdevPanel.tsx`. `suggestions()` in `answers.ts` can stay.

Keep these as they are: only Ecomdy staff see the panel, "Use in reply" never sends anything, and `lib/whiteLabel.ts` still checks each reply to a partner's customer.
