/**
 * Fake data so both views can be built with no backend.
 * Covers every status so empty / loading / error / success screens can be tested.
 * Emails use example.com (reserved for examples).
 */
import type {
  ID, AccountBlock, Agent, Appeal, Article, BotAnswer, Conversation, HelpService, InternalNote,
  MostAskedItem, Partner, Product, ReplyTimeTarget, SavedReply,
} from "../types";

export const products: Product[] = [
  { id: "p-wl", name: "White Label" },
  // Ecomdy's ad accounts. One product name everywhere: "Ads account" (Bel, 14 Dec).
  { id: "p-tta", name: "Ads account" },
  // Partner products with real names (Brightway's new requests use these).
  { id: "p-topup", name: "Top-up" },
  { id: "p-ads", name: "Ads account" },
  { id: "p-billing", name: "Billing" },
  // Ecomdy's own products (no partner runs them). Website requests have no product.
  { id: "p-ads-manager", name: "Ads Manager" },
  { id: "p-media", name: "Ecomdy Media" },
  { id: "p-ecomdy-billing", name: "Billing" },
  // Nova Growth's own products.
  { id: "p-nova-billing", name: "Billing" },
  { id: "p-nova-topup", name: "Top-up" },
  { id: "p-nova-ads", name: "Ads account" },
];

/** Two made-up white-label partners, so the privacy rule can be tested. */
export const partners: Partner[] = [
  { id: "pt-bright", name: "Brightway Ads", productIds: ["p-wl", "p-topup", "p-ads", "p-billing"] },
  { id: "pt-nova", name: "Nova Growth", productIds: ["p-wl", "p-nova-billing", "p-nova-topup", "p-nova-ads"] },
];

export const agents: Agent[] = [
  { id: "a-linh", firstName: "Linh", team: "ecomdy", partnerId: null, email: "linh@ecomdy.example", role: "admin", status: "active" },
  { id: "a-minh", firstName: "Minh", team: "ecomdy", partnerId: null, email: "minh@ecomdy.example", role: "agent", status: "active" },
  { id: "a-hoa", firstName: "Hoa", team: "partner", partnerId: "pt-bright", email: "hoa.nguyen@brightway.example", status: "active" },
  { id: "a-mai", firstName: "Mai", team: "partner", partnerId: "pt-bright", email: "mai.tran@brightway.example", status: "active" },
  // Invited, hasn't signed in yet. Partner accounts have no role.
  { id: "a-lan", firstName: "Lan", team: "partner", partnerId: "pt-bright", email: "lan.pham@brightway.example", status: "invited" },
  { id: "a-tuan", firstName: "Tuan", team: "partner", partnerId: "pt-nova", email: "tuan.bui@novagrowth.example", status: "active" },
  { id: "a-vy", firstName: "Vy", team: "partner", partnerId: "pt-nova", email: "vy.dao@novagrowth.example", status: "active" },
];

export const helpServices: HelpService[] = [
  { id: "s-ads", slug: "ad-accounts", name: "Ad accounts", description: "Create, share and manage TikTok ad accounts.", group: "help" },
  { id: "s-pay", slug: "top-up-and-payments", name: "Top-up & payments", description: "Add money, check where a top-up is, and download invoices.", group: "help" },
  { id: "s-block", slug: "blocks-and-appeals", name: "Blocks & appeals", description: "Why an account is blocked and how to appeal.", group: "help" },
  { id: "s-policy", slug: "tiktok-ads-and-policy", name: "TikTok ads & policy", description: "Ad rules, reviews and rejected ads.", group: "help" },
  // Pre-sales ("New to Ecomdy?" on D1). Not shown in the services grid.
  { id: "s-new", slug: "new-to-ecomdy", name: "New to Ecomdy", description: "What we do, which service to start with, and how pricing works.", group: "new_customer" },
];

// Help articles. Written from Ecomdy's public docs (docs.ecomdymedia.com, read 2026-12-10): every fact, number and
// step below is stated there; the rest is plain-language explanation. Where the docs are silent or disagree
// (how long manual top-ups take, how many days without spend before an account is revoked: 5, 30 or 60 in
// different pages, appeal deadlines, fee percentages and tier tables (images only), invoice steps), the articles
// say less instead of guessing. TO CONFIRM with Ecomdy before going live.
const md = (...blocks: string[]) => blocks.join("\n\n");

export const articles: Article[] = [
  // --- Top-up & payments ---
  {
    id: "art-1", slug: "how-long-does-a-top-up-take", serviceId: "s-pay",
    title: "How long does a top-up take?",
    summary: "Card, PayPal, Payoneer and Airwallex top-ups are added once the payment goes through. Transfers (Payoneer Ticket, PingPong, USDT) are added after our team checks them.",
    body: md(
      "How long a top-up takes depends on two things: **how you pay**, and **whether the money has been moved from your Ecomdy balance to an ad account**. Many \"missing\" top-ups have actually arrived, they're just still in the Ecomdy balance.",
      "It helps to know there are two places your money can be:",
      "- **Your Ecomdy balance**: the money you've added to your Ecomdy account. You can't run ads with it directly.\n- **An ad account's balance**: the money inside one TikTok ad account. This is what your campaigns spend.",
      "![Diagram: you pay, the money goes to your Ecomdy balance, then you move it to an ad account with Add Fund, within 6 working hours. Your campaigns spend from the ad account.](figure:money-flow \"Your money's two stops: your Ecomdy balance, then an ad account.\")",
      "## Paid inside the platform",
      "These methods are paid in the Ecomdy platform itself, so there's nothing to send us afterwards. The money is added to your Ecomdy balance once the payment goes through.",
      "- **Credit card**: the first time you add a card, a $0.5 verification charge is made. It isn't lost: it goes into your Ecomdy balance.\n- **PayPal**: before you pay, you see the amount you're adding, the service charge and the PayPal fee, so there are no surprises.\n- **Payoneer**: connect your Payoneer account once, then enter the amount and click **Top up**.\n- **Airwallex**: sign in with your Airwallex email and password, then click **Continue**.",
      "## Transfers we check first",
      "With **Payoneer Ticket**, **PingPong** and **USDT**, you send the money yourself, outside the platform. Because we can't see that payment automatically, you tell us about it: you enter the **transaction ID** and attach your **receipt** (or a screenshot for USDT).",
      "Our team then checks that the payment matches. If everything is valid, the amount is added to your Ecomdy balance. A top-up with a missing transaction ID or receipt can't be matched, so it waits until we have both.",
      "## From your balance to an ad account",
      "Money in your Ecomdy balance isn't spent until you move it into an ad account:",
      "1. Open the **Payment** tab.\n2. Click **Add Fund** on the ad account you want to top up.\n3. Check the ad account name and ID are the right ones.\n4. Enter the **Transfer Amount** and click **Apply**.",
      "Ecomdy tops up ad accounts within **6 working hours** of receiving the budget. You get an email when it's done, and you can see it under **Payment → Ad Account Transaction History**.",
      "## Never run out mid-campaign: Auto top-up",
      "If your ads stop because an ad account ran out of money, they lose momentum. **Auto top-up** prevents that: when an ad account's balance falls below an amount you choose, money moves to it from your Ecomdy balance automatically.",
      "1. Open the **Payment** tab (or **My ad account**).\n2. Switch **Auto top-up** to **On** for the ad account.\n3. Set how much to move each time.\n4. Tick the box to agree to Ecomdy's Payment Policy and click **Setup**.",
      "Each automatic top-up can be **$10 to $10,000** ($20 to $10,000 for customers in METAP countries), and the trigger amount can be **$50 to $10,000**. It works for active ad accounts only. You get an email each time it tops up, and a warning email if your Ecomdy balance is too low to cover it. You can change it (**Edit**) or switch it off at any time.",
      "## If your top-up is late",
      "1. Check whether the money is in your **Ecomdy balance**, or already moved to the ad account.\n2. For a transfer, check you entered the transaction ID and attached the receipt.\n3. Still missing? Chat with us and attach your receipt. See **My top-up is missing** for what to send.",
    ),
    updatedAt: "2026-12-08T08:00:00Z",
    change: { kind: "updated", note: "Added how transfer top-ups are checked." },
  },
  {
    id: "art-4", slug: "my-top-up-is-missing", serviceId: "s-pay",
    title: "My top-up is missing",
    summary: "First check where the money is, and that the transaction ID and receipt were sent. If it's still not there, chat with us with the details below.",
    body: md(
      "A top-up that doesn't show up is stressful, especially when ads are waiting to run. Most of the time the money isn't lost: it's waiting for a check, it's in a different place than expected, or one detail is missing. Go through these checks first, they solve most cases in a few minutes.",
      "## 1. Check where the money is",
      "Your money can be in two places. Look at both:",
      "- **Your Ecomdy balance**: where every top-up lands first.\n- **The ad account's balance**: where it needs to be for ads to spend. If the money is in your Ecomdy balance, move it with **Payment → Add Fund** on that ad account.",
      "## 2. Check the details of a transfer",
      "For **Payoneer Ticket**, **PingPong** and **USDT**, we add the money only after matching your payment. Check that:",
      "- You entered the **transaction ID (TxID)** for the payment.\n- You attached the **receipt** (Payoneer Ticket, PingPong) or a **screenshot** of the transfer (USDT).\n- For USDT, you sent **exactly** the amount shown, without rounding it, on the coin and network you chose.",
      "If any of these is missing, the payment can't be matched to your account yet.",
      "## 3. If your card was declined",
      "- Check the card has enough money, then try again.\n- Ask your bank or card issuer whether they blocked the payment.\n- Pay another way: PayPal, Payoneer or USDT.",
      "## What to send us",
      "If you've checked all of the above and the money still isn't there, chat with us and send:",
      "- The **amount** and the **payment method**\n- The **date** you paid\n- The **transaction ID**\n- A **screenshot of the receipt** or the transfer",
      "With these our team can trace the payment straight away instead of asking you questions back and forth. You can also contact your Account Manager on WhatsApp.",
      "## Questions people ask",
      "**Will I lose the money?** A payment that has left your account is traced by our team. Keep your receipt until the top-up shows.",
      "**Can I pay again in the meantime?** You can, but you then have two payments to track. If your ads can wait, it's simpler to wait for the first one to be checked.",
    ),
    updatedAt: "2026-12-03T08:00:00Z",
  },
  {
    id: "art-5", slug: "top-up-by-transfer-or-usdt", serviceId: "s-pay",
    title: "Top up by Payoneer Ticket, PingPong or USDT",
    summary: "Send the money, then enter the transaction ID and attach your receipt. We check it and add it to your Ecomdy balance.",
    body: md(
      "With these three methods you send the money yourself, from your Payoneer, PingPong or crypto wallet. Because the payment happens outside the Ecomdy platform, you then tell us about it so we can match it to your account. It takes one extra step compared with paying by card, but it's useful if these are the accounts you already use for your business.",
      "## Payoneer Ticket or PingPong",
      "1. Add funds and choose **Payoneer Ticket** or **PingPong**.\n2. Transfer the **Total Amount** shown to the receiving account shown. Use the total, not the amount you want in your balance: the total includes the fees.\n3. Enter the **transaction ID (TxID)** of your transfer.\n4. Attach the **billing receipt**.\n5. Click **Done**.",
      "We review it, and if everything is valid the amount is added to your Ecomdy balance.",
      "## USDT",
      "1. Add funds and choose **USDT**.\n2. Choose the **coin** and the **network**.\n3. Enter the amount.\n4. Send **exactly** the amount shown. **Don't round it**: the exact amount is how we recognise your payment.\n5. Enter the **transaction ID** and upload a **screenshot** of the transfer.",
      "![Example USDT top-up: coin USDT, a network you choose, an exact amount to send such as 500.37 USDT, the transaction ID of your transfer and a screenshot of it.](figure:usdt-form \"Example only: the exact amount, the transaction ID and a screenshot are what let us match your USDT payment.\")",
      "Any problem with a USDT top-up? Contact your Account Manager, or chat with us.",
      "## Tips for a fast check",
      "- Copy the transaction ID instead of typing it, so there's no typo.\n- Make sure the receipt or screenshot shows the amount, the date and the transaction ID clearly.\n- Send the total shown on screen, so the amount matches exactly.",
      "## After it's added",
      "The money lands in your **Ecomdy balance**. To spend it on ads, move it to an ad account with **Payment → Add Fund**. See **How long does a top-up take?**",
    ),
    updatedAt: "2026-11-25T08:00:00Z",
  },
  {
    id: "art-6", slug: "top-up-by-card", serviceId: "s-pay",
    title: "Top up by card, PayPal, Payoneer or Airwallex",
    summary: "Pay inside the platform. The money is added to your Ecomdy balance once the payment goes through, with no receipt to send.",
    body: md(
      "These four methods are paid inside the Ecomdy platform, so there's no transaction ID or receipt to send afterwards. They're the simplest way to add funds.",
      "## Credit card",
      "1. Add funds and choose **Credit card**.\n2. The first time, add your card. A **$0.5 verification charge** is made to check the card works. It isn't lost: it's added to your Ecomdy balance.\n3. Enter the amount and click **Top up**.",
      "Card declined? Check it has enough money and try again, ask your card issuer whether they blocked it, or pay another way (PayPal, Payoneer or USDT).",
      "## PayPal",
      "1. Choose **Add Balance → PayPal**.\n2. Check the summary: the amount you're adding, the **service charge** and the **PayPal fee**.\n3. Confirm the payment in PayPal.",
      "## Payoneer",
      "1. Choose **Payoneer** and connect your Payoneer account (only the first time).\n2. Enter the amount and click **Top up**.",
      "## Airwallex",
      "1. Choose **Airwallex**.\n2. Sign in with your Airwallex email and password.\n3. Click **Continue**.",
      "## After you pay",
      "The money goes into your **Ecomdy balance**. To spend it on ads, move it to an ad account with **Payment → Add Fund**, or turn on **Auto top-up** so it moves by itself when the ad account runs low. See **How long does a top-up take?**",
    ),
    updatedAt: "2026-11-25T08:00:00Z",
  },
  {
    id: "art-7", slug: "download-an-invoice", serviceId: "s-pay",
    title: "Download an invoice",
    summary: "Invoices for your payments are in Billing, in the Ecomdy platform.",
    body: md(
      "You may need an invoice for your accounting, your tax return or to claim the cost back from your company. You can download one for your payments yourself, at any time.",
      "## Where to find it",
      "Invoices are in **Billing**, in the Ecomdy platform. Find the payment you need and download its invoice.",
      "## Tips",
      "- Download invoices regularly (for example each month), so your records are always complete.\n- Keep each invoice with the receipt from your payment method, so every top-up is easy to match later.",
      "## Can't find the one you need?",
      "Chat with us and tell us the **date** and **amount** of the payment, and the **payment method**. We'll find it for you.",
    ),
    updatedAt: "2026-11-20T08:00:00Z",
  },
  {
    id: "art-8", slug: "refunds-and-failed-payments", serviceId: "s-pay",
    title: "Refunds and failed payments",
    summary: "Ask for a refund from Payment → Refund. We process it within 1–5 business days; it then takes another 10–15 days to reach you.",
    body: md(
      "If you stop running ads, or pause for a while, you can ask for the money in your Ecomdy balance back. Here's how, how long it takes and what can and can't be refunded.",
      "## How to ask for a refund",
      "1. Open the **Payment** tab and click **Refund**.\n2. Enter the **amount**. It can't be more than your Ecomdy balance: click **Max** to refund all of it.\n3. Choose a **reason**: you're stopping for good, pausing for a while, or something else. Add a few words about it.\n4. Choose **how to receive it**. It goes back the same way you paid: credit card, PayPal, Payoneer, USDT or Airwallex.\n5. Tick the box to accept the terms, click **Next**, then **Submit**.",
      "## How long it takes",
      "We process refunds within **1–5 business days**. Your bank or payment provider then takes another **10–15 days** to show the money in your account.",
      "## What can be refunded",
      "- The refund is from your **Ecomdy balance**. Money that's in an ad account needs to be moved back first: open **Payment** and click **Withdraw** on that ad account.\n- You get **100%** back only if you haven't been given a TikTok ad account yet.\n- Money already spent on Ecomdy services isn't refunded.\n- **Transaction fees** for sending the refund are yours to pay.\n- Accounts suspended for prohibited products or policy breaks can't get a refund in several cases. See **Why was my ad account blocked?**",
      "## Failed payments",
      "If a card payment fails:",
      "- Check the card has enough money and try again.\n- Ask your card issuer whether they blocked the payment.\n- Pay another way: PayPal, Payoneer or USDT.",
      "Money left your account but the top-up isn't showing? See **My top-up is missing**.",
    ),
    updatedAt: "2026-11-20T08:00:00Z",
  },

  // --- Ad accounts ---
  {
    id: "art-15", slug: "get-an-ad-account", serviceId: "s-ads",
    title: "How do I get an ad account?",
    summary: "Connect your TikTok for Business account and a Business Center, then create the ad account in the Ecomdy platform. It's ready to use straight away.",
    body: md(
      "An Ecomdy ad account is a **TikTok agency ad account**, approved by TikTok. Compared with an account you open yourself, it's whitelisted by TikTok, works in markets such as the US, EU, Canada and the UK, takes many payment methods, and comes with support from our team. It's created in a few minutes and is ready to use straight away, without waiting for a review.",
      "![Three steps: 1, connect TikTok for Business. 2, connect a Business Center. 3, create the ad account, ready to use straight away.](figure:account-steps \"Three steps, a few minutes in all.\")",
      "## Before you start",
      "You need a **TikTok for Business** account. If you don't have one, you can create it during the steps below. Have your business name and company website ready.",
      "## Step 1: Connect TikTok for Business",
      "1. Click **Connect**. No TikTok for Business account yet? Click **Create now**.\n2. Sign in with your TikTok for Business email and password.\n3. Agree to all the permissions asked and click **Confirm**.",
      "## Step 2: Connect a Business Center",
      "A Business Center is where you manage your ad accounts, the people who use them and your payments. Choose an existing one, or create a new one by filling in:",
      "- The Business Center **name**\n- Its **time zone** and **country or region**\n- Contact details: **phone number**, **industry**, **business name** and **company website**",
      "Then click **Create New**. If your TikTok for Business account already has **3 or more Business Centers**, you can't create another: choose one of the existing ones.",
      "## Step 3: Create the ad account",
      "1. Choose the **Business Center**.\n2. Enter an **ad account name**.\n3. Choose the **time zone**.\n4. For your first ad account, enter your **business name** and **company website**.\n5. Click **Create new**.",
      "You see \"Your ad account has been created successfully!\" Next, add funds and move them to the ad account. See **How long does a top-up take?**",
      "## How many ad accounts can I have?",
      "Each customer can have up to **2 ad accounts** to start with. The more you spend, the more ad accounts you can create. If you can't create a new one, you've probably reached your limit: contact your Account Manager.",
      "## Start spending soon",
      "Ecomdy can take back (revoke) ad accounts that don't spend, so only create an ad account when you're ready to run ads.",
    ),
    updatedAt: "2026-12-10T08:00:00Z",
    change: { kind: "new", note: "Step-by-step: create your ad account." },
  },
  {
    id: "art-16", slug: "cant-connect-tiktok-for-business", serviceId: "s-ads",
    title: "Why can't I connect TikTok for Business?",
    summary: "There are three usual reasons: the account is connected by someone else, it's not the account that holds your ad account, or not all permissions were accepted.",
    body: md(
      "Connecting TikTok for Business is the first step to getting or using an Ecomdy ad account. If it fails, it's almost always one of these three reasons.",
      "## 1. Someone else already connected that account",
      "A TikTok for Business account can be connected to only one Ecomdy user. If a teammate or another user already connected it, connect a **different** TikTok for Business account.",
      "## 2. It's not the account that holds your ad account",
      "If you already have an Ecomdy ad account, you must connect the TikTok for Business account it belongs to. Check which account you used before, and connect that one.",
      "## 3. Not all permissions were accepted",
      "When you connect, TikTok asks for access to your ad account. You need to **agree to all the permissions** asked, or the connection can't be completed. Start again and accept them all.",
      "## Can't see your ad account after connecting?",
      "Ecomdy shares the ad account with your Business Center, but you may still need to give yourself access:",
      "1. Open your **Business Center**.\n2. Go to the **Advertiser accounts** or **Member** tab.\n3. Select the ad account shared by Ecomdy Media.\n4. Click **Assign new member** and choose a role (usually **Admin**).",
      "Still stuck? Chat with us with a screenshot of the error.",
    ),
    updatedAt: "2026-12-10T08:00:00Z",
  },
  {
    id: "art-2", slug: "why-is-my-ad-account-under-review", serviceId: "s-ads",
    title: "Why is my ad account under review?",
    summary: "TikTok reviews accounts and ads before they deliver. A review can take up to 24 hours, and ads don't run until it's done.",
    body: md(
      "Your Ecomdy ad account itself is ready to use as soon as it's created. But TikTok also reviews **ads** (and sometimes an account) against its advertising policies before they're shown to anyone. While that review is going on, your ads aren't delivered, so it can look as if nothing is happening.",
      "A review can take **up to 24 hours**. It's a normal part of advertising on TikTok, not a sign that something is wrong.",
      "## While you wait",
      "Use the time to make sure everything will pass and run well once the review is done:",
      "- **Check your ads against TikTok's rules**, so they pass the first time. See **Which TikTok ads are not allowed?**\n- **Make the text and image say the same thing.** An ad saying \"Up to 50% off\" with an image saying \"Up to 30% off\" will be stopped.\n- **Check the language and currency** match the country you're targeting, and use subtitles if the video is in another language.\n- **Check your landing page** shows your contact details, company name and address, terms and shipping information.\n- **Check your budget**: a campaign needs at least **$50**, and each ad group at least **$20**.",
      "## After the review",
      "- **Approved**: your ads start delivering. The first days are the **learning phase**, when delivery can be slow and costs can change day to day. See **How do I set up a campaign that performs?**\n- **Rejected**: fix what TikTok flagged and submit again. Don't keep resubmitting the same ad unchanged.",
      "## Still under review after 24 hours?",
      "Chat with us and tell us the **ad account ID** and the name of the ad. Our team and your Account Manager can check it with TikTok.",
      "## Start spending soon",
      "Ecomdy can take back (revoke) ad accounts that don't spend, so plan to launch your first campaign soon after your account is ready.",
    ),
    updatedAt: "2026-12-06T08:00:00Z",
    change: { kind: "updated", note: "Added what to do while you wait." },
  },
  {
    id: "art-9", slug: "share-an-ad-account", serviceId: "s-ads",
    title: "How do I share an ad account?",
    summary: "Add people to the ad account in your TikTok Business Center and choose their role: Admin, Operator or Analyst.",
    body: md(
      "Ecomdy shares your ad account with your **TikTok Business Center**. From there you decide who can use it, and what they can do. This is how you let a teammate, a freelancer or an agency work on your ads without sharing your password.",
      "## Give someone access",
      "1. Open your **Business Center**.\n2. Go to the **Advertiser accounts** or **Member** tab.\n3. Select the ad account shared by Ecomdy Media.\n4. Click **Assign new member**.\n5. Choose the person and their **role**, then save.",
      "![TikTok Business Center: Assets, then Advertiser accounts is open. The ad account owned by Ecomdy Media is selected, and the Assign new member button is highlighted.](/articles/business-center-assign-member.png \"In Business Center: Advertiser accounts → the ad account owned by Ecomdy Media → Assign new member.\")",
      "Use the same steps to give **yourself** access if you can't open the ad account after connecting it.",
      "## Which role to choose",
      "- **Admin**: full control of the ad account. This is the usual choice for yourself.\n- **Operator**: can create and run campaigns. Good for someone who manages your ads day to day.\n- **Analyst**: can only view results. Good for someone who reports on performance.",
      "![The Set Permissions window in TikTok Business Center: a member is ticked on the left, Admin is switched on on the right (Operator and Analyst are off), and the Confirm button is highlighted.](/articles/business-center-choose-role.png \"Tick the person, switch on one role, then click Confirm.\")",
      "Give each person the lowest role that lets them do their job. You can change it later.",
      "## Asking for access to someone else's account",
      "If someone else owns an ad account and you need to work on it:",
      "1. In your Business Center, go to **Advertiser accounts → Add Advertiser Account → Request Access**.\n2. Paste the **account ID**.\n3. Choose the role you need (Admin, Operator or Analyst) and send.",
      "The owner accepts it in TikTok Ads Manager, under **Notification → Business Center**. You can't ask for access to an ad account that was disapproved.",
      "## Removing someone",
      "When someone stops working on your ads, remove them from the ad account in your Business Center, so only the people who need it keep access.",
    ),
    updatedAt: "2026-11-18T08:00:00Z",
  },

  // --- Blocks & appeals ---
  {
    id: "art-10", slug: "why-was-my-ad-account-blocked", serviceId: "s-block",
    title: "Why was my ad account blocked?",
    summary: "Usually because of an ad policy break, reports from users, brand piracy, unusual activity or a payment problem. Your block notice shows the reason.",
    body: md(
      "An ad account can be blocked (suspended) by TikTok, or taken back (revoked) by Ecomdy. Either way, you can't run ads on it until the problem is solved. The reason for your block is shown in the **block notice** on your account. These are the most common ones, and how to avoid them next time.",
      "## Ad policy breaks",
      "The most common reason. It covers:",
      "- **Prohibited products**, such as weapons, drugs, tobacco, gambling or adult products. See **Which TikTok ads are not allowed?** for the full list.\n- **Ads that break the creative rules**, such as exaggerated claims about what a product does, or before-and-after pictures.",
      "## Reports and brand problems",
      "- **Reports from users** who found an ad misleading or offensive.\n- **Brand piracy**: using a brand name, trademark or copyright that isn't yours, or selling fakes.",
      "## Unusual activity",
      "- Spam\n- Fake engagement (bought likes, views or followers)\n- Inappropriate targeting",
      "## Payment problems",
      "- Unusual charges or suspicious activity\n- A balance left unpaid from **90 days** past due",
      "## No spend",
      "Ecomdy can take back (revoke) ad accounts that haven't spent. If that happens, your access to the ad account is removed, and you can't add or take out money on it.",
      "## What happens to my money?",
      "If TikTok suspends an ad account, the money **on that ad account** is frozen by TikTok and can't be taken out. That's one more reason to move money into an ad account only as you need it, or to use **Auto top-up**. Refunds for suspended accounts are limited: see **Refunds and failed payments**.",
      "## How to avoid it",
      "- Follow TikTok's best practices for ads: they're tested and recommended by TikTok itself.\n- Make every claim true, and keep proof.\n- Only advertise products and brands you're allowed to sell.\n- Spend regularly on the ad accounts you have.",
      "## Think it's a mistake?",
      "You can appeal with proof. See **How do I appeal a block?**",
    ),
    updatedAt: "2026-12-04T08:00:00Z",
    change: { kind: "updated", note: "New list of common block reasons." },
  },
  {
    id: "art-11", slug: "how-to-appeal-a-block", serviceId: "s-block",
    title: "How do I appeal a block?",
    summary: "Start an appeal in our chat: give your ad account ID, explain what happened and add proof. You get the decision in the same chat.",
    body: md(
      "An appeal asks for a block to be looked at again. If you believe your account was blocked by mistake, or you've fixed the problem, an appeal is how you get it reviewed. Helping with appeals is part of Ecomdy's agency ad account service: our team and your Account Manager handle it with you.",
      "## Before you appeal",
      "1. **Read the reason** in the block notice. Your appeal should answer that reason directly.\n2. **Fix what you can.** If an ad broke a rule, change or remove it first, so your appeal can show the fix.\n3. **Gather your proof** (see below).",
      "## Send an appeal",
      "1. Click **Appeal a block** on this page, or tell us in the chat that you want to appeal.\n2. Enter your **ad account ID**.\n3. Explain what happened, in your own words. Short and factual is best: what the ad or product was, and why you believe the block is wrong or what you've changed.\n4. Add your proof: pictures or PDF files.\n5. Add your email if you want the decision there too. It's optional.\n6. Click **Send appeal**.",
      "You can appeal each block **once**, so add all your proof before you send it.",
      "## Good proof",
      "- Screenshots of the ad **before and after** you fixed it\n- Proof you're **allowed to sell** the product or use the brand: a licence, an authorisation letter or a trademark registration\n- **Invoices** from your supplier showing the products are genuine\n- **Receipts** that match your payments, if the block is about payments",
      "Clear, readable files help: make sure names, dates and amounts can be read.",
      "## What happens next",
      "![Three steps: 1, you send your appeal, answering the block reason with proof. 2, the team that placed the block checks it and asks in the chat if more is needed. 3, you get the decision in the same chat, and by email if you gave one.](figure:appeal-steps \"From appeal to answer.\")",
      "The team that placed the block reviews your appeal. Open the chat to see its status and the date you'll get a decision by. The decision comes **in the same chat**, and **by email** if you gave one. If we need more information, we'll ask you in the chat.",
      "Your chats are saved on this device only, so come back in the same browser to see the decision.",
      "## While you wait",
      "Don't open new ad accounts to run the same ads: if the block was for the ads, they'll be stopped again. If you need help with a campaign in the meantime, ask your Account Manager.",
    ),
    updatedAt: "2026-11-29T08:00:00Z",
    change: { kind: "new", note: "How to send an appeal with proof." },
  },

  // --- TikTok ads & policy ---
  {
    id: "art-12", slug: "which-tiktok-ads-are-not-allowed", serviceId: "s-policy",
    title: "Which TikTok ads are not allowed?",
    summary: "TikTok doesn't allow ads for some products, or ads with exaggerated claims, before-and-after pictures or misleading text.",
    body: md(
      "Ads that break TikTok's rules are rejected, and repeated breaks can get an ad account blocked. Knowing the rules before you create an ad saves you rejections, wasted time and risk to your account.",
      "## Products you can't advertise",
      "- Animals and animal parts\n- Adult sexual products\n- Casinos and gambling\n- Cigarettes and tobacco\n- Fakes, and products that break someone's trademark or copyright\n- Drugs and drug equipment\n- Police and military supplies\n- Political issues\n- Unacceptable business practices: claims you can't back up, forgery, identity theft\n- Some businesses, such as hazardous chemicals, funeral services and abortion\n- Weapons",
      "## Products Ecomdy doesn't accept",
      "On top of TikTok's list, Ecomdy doesn't accept ads for **weight loss**, **hormone (endocrine) products**, **sexual health**, **breast enlargement**, **MLM** and **financial** products, or **gambling**.",
      "## Exaggerated claims",
      "An exaggerated claim promises more than a product can really do. For example, an ad saying a supplement \"cures\" a disease is misleading and will be rejected. Every claim in your ad must be **true**, and you should have **proof** of it.",
      "## Common reasons ads are rejected",
      "- **Before-and-after** pictures\n- **Exaggerating** what a product does\n- Spelling or language mistakes\n- Shocking or sensitive images\n- Blurry images, or text cut off so it misleads\n- **Text and image that don't match** (\"Up to 50% off\" in the text, \"Up to 30% off\" in the image)\n- **Currency** that doesn't match the target country, in the video or on the landing page\n- **Language** that doesn't match the target country: add subtitles and translate the landing page\n- Wrong information, or a landing page that doesn't work\n- Hashtag mistakes in Spark Ads\n- Using a trademark or copyright you don't own",
      "## Landing pages",
      "Your landing page is checked too. Make sure it shows your **contact details**, **company name and address**, **terms** and **shipping information**. Don't change the landing page after the ad is approved, and don't show people wearing badges, doctors or other companies' logos.",
      "## Not sure about an ad?",
      "Ask before you spend: chat with us or your Account Manager. Our team helps with content approval as part of the agency ad account service.",
    ),
    updatedAt: "2026-12-02T08:00:00Z",
  },
  {
    id: "art-17", slug: "why-arent-my-ads-spending", serviceId: "s-policy",
    title: "Why aren't my ads spending?",
    summary: "Usually the budget is too low, the bid is too low, the targeting is too narrow, the creative has a problem, or the ad is still under review.",
    body: md(
      "Your campaign is on, but the money isn't moving. That almost always comes down to one of these reasons. Check them in this order.",
      "## 1. The budget is too low",
      "A campaign needs a budget of at least **$50**, and each ad group at least **$20**. Below that, TikTok may barely deliver your ads.",
      "## 2. The bid is too low",
      "If your bid is lower than what others are paying to reach the same people, your ads lose the auction and aren't shown. Raise the bid, or use **Maximum Delivery**, which spends your budget to get as many results as possible.",
      "## 3. The targeting is too narrow",
      "Too many filters (a small age range, few interests, one city) leave too few people to show your ads to. Widen the targeting: TikTok recommends keeping the audience **broad**, **fairly broad** or at least **balanced**. Leaving the targeting options blank gives you broad targeting.",
      "## 4. The creative has a problem",
      "If the text and image disagree, or the ad breaks a rule, it may be stopped. Check the ad against **Which TikTok ads are not allowed?**",
      "## 5. The ad is still under review",
      "TikTok reviews ads before they deliver. This can take **up to 24 hours**. See **Why is my ad account under review?**",
      "## 6. Your ad groups are copies of each other",
      "Duplicating an ad group without changing anything creates identical groups that compete with each other, so ads may not spend, or spend at a high cost. Make each ad group different: a different creative, bid strategy or audience.",
      "## Check your pixel",
      "If your goal is sales or sign-ups, your **TikTok pixel** must be installed on your landing page and working. Check it with the **TikTok Pixel Helper** browser extension, or **Test Your Pixel's Events** in TikTok Ads Manager.",
      "## Spending, but not selling?",
      "- **Low click rate**: change or improve the video.\n- **Low conversion rate**: improve the video, and look at the product itself: the price, the competition or the country can be the reason.",
      "Still stuck? Chat with us with the ad account ID and campaign name.",
    ),
    updatedAt: "2026-12-10T08:00:00Z",
    change: { kind: "new", note: "Six reasons ads don't spend, and fixes." },
  },
  {
    id: "art-18", slug: "set-up-a-campaign-that-performs", serviceId: "s-policy",
    title: "How do I set up a campaign that performs?",
    summary: "Use 3–5 different ad groups, broad targeting, a daily budget of 10–20× your target cost per result, and 3–5 vertical videos per ad group. Then give it time to learn.",
    body: md(
      "TikTok's best practices are tested and recommended by TikTok itself. Following them makes your ads more attractive, gets them to the right people faster, and keeps your ad account safe. Here's how to set up a campaign the way TikTok and our team recommend.",
      "## How a campaign is built",
      "Every TikTok campaign has three levels:",
      "1. **Campaign**: your objective (for example Product Sales, Website Conversions, Traffic or Reach) and your budget.\n2. **Ad group**: who sees the ads (targeting), where (placements), your budget and schedule, and how you bid.\n3. **Ad**: the video, the text, the call to action and the tracking.",
      "![Diagram: one campaign with an objective and budget, split into three different ad groups with different audiences, each holding three different videos. Aim for 3 to 5 ad groups, and 3 to 5 videos in each.](figure:campaign-tree \"One campaign, several different ad groups, several different videos in each.\")",
      "## Ad groups",
      "- Have **3–5 different ad groups** in each campaign. Copies of the same ad group don't help: change the creative, the bid strategy or the audience.\n- Don't target **several countries** in one ad group.\n- Start with a shallower goal, such as **add to cart** or **place an order**, until your pixel has enough data. Then move to **complete payment**.",
      "## Targeting",
      "Keep the audience **broad**, **fairly broad** or at least **balanced**. Too narrow, and TikTok can't find enough people. Use **custom audiences** to reach people who already know you, and **lookalike audiences** to find more people like them.",
      "## Bidding",
      "- **Maximum Delivery** spends your budget to get as many results as possible. Best when you're new, or want to grow.\n- **Cost Cap** keeps your average cost per result near a target. Best when cost control matters most.",
      "You can run both at the same time, in different ad groups.",
      "## Budget",
      "Use a **daily budget** rather than a lifetime budget. Start with:",
      "- **10× your target cost** per result if your goal is complete payment\n- **20× your target cost** per result for other goals\n- At least **50× your target cost** per week",
      "## Videos",
      "![A vertical phone video in 9:16 with sound on. Quality 720p or higher. Length at least 10 seconds, best 21 to 34 seconds.](figure:video-specs \"What TikTok recommends for each video.\")",
      "- Make it look **natural**, like a TikTok video, not like an ad. Product reviews, unboxings, real customers and current trends work well.\n- **Vertical, full screen (9:16)**, at least **720p**, with sound.\n- Longer than **10 seconds**, ideally **21–34 seconds**.\n- Add **3–5 different videos** per ad group, and upload **3–5 new ones** when results start to drop.",
      "## The learning phase",
      "When an ad group starts, TikTok spends its first ~**50 conversions** learning who to show it to. During this time delivery can be slow and costs change from day to day. That's normal.",
      "![Chart shape: cost per result moves up and down during learning, the first ~50 conversions, then settles after learning.](figure:learning-phase \"Expect ups and downs in the learning phase: give it time before you change things.\")",
      "- Set your daily budget to at least **30×** your target cost, and your cost cap about **30% higher** than your target at first.\n- Change as little as possible, and let it run at least **2 weeks**.\n- Still struggling? Raise the bid or widen the targeting.\n- Still failing after **5 days**? Turn the ad group off and start a new one with a **different video**. Don't reuse a video that failed.",
      "## Want a second opinion?",
      "Our team gives 1-on-1 help with content approval and campaign optimisation. Chat with us or your Account Manager.",
    ),
    updatedAt: "2026-12-10T08:00:00Z",
    change: { kind: "new", note: "TikTok's best practices, step by step." },
  },

  // --- New to Ecomdy (pre-sales) ---
  {
    id: "art-3", slug: "which-service-fits-me", serviceId: "s-new",
    title: "Which service fits me?",
    summary: "Want to run TikTok ads? Start with a TikTok agency ad account. Selling on TikTok Shop, advertising a game or app, or running an agency? We have services for those too.",
    body: md(
      "Ecomdy offers several services around TikTok. Most customers start with an agency ad account. Here's what each one is for, so you can pick the right starting point.",
      "## I want to run TikTok ads",
      "**TikTok agency ad account.** An ad account from an official TikTok agency, for e-commerce and game or app advertisers. It includes:",
      "- Access to markets in **65+ countries**\n- **1-on-1 support** from both Ecomdy and TikTok for content approval and campaign optimisation\n- Exclusive offers and testing programmes\n- Help with **appeals** and problems\n- Managing several ad accounts in one platform, with flexible payment and **auto top-up**",
      "## I sell on TikTok Shop",
      "**TikTok Shop service.** Help selling on TikTok Shop in the **US, UK and EU**: advice tailored to your business, 1-on-1 support with day-to-day operations, and access to exclusive programmes and offers.",
      "**SellGrow.ai** is our AI platform for TikTok Shop sellers: it improves your product listings, fulfils orders automatically and matches you with creators.",
      "## I have a game or an app",
      "**Game and app ads.** An agency ad account plus creative services, strategy and campaign management, insights and dedicated support for game and app publishers.",
      "## I run an agency",
      "**White label.** Offer TikTok ad accounts to your own customers under your own brand. You get a platform to track performance, manage advertisers and check policy compliance, plus training and toolkits for your team.",
      "## I'm building a start-up",
      "**Ecombator** is our business incubator for start-ups in ad tech, marketing tech and cross-border e-commerce, with tools, knowledge and connections.",
      "## I need videos",
      "**Pody.ai** is our AI video tool: it makes videos from links, images or scripts, and translates and dubs them.",
      "## Still not sure?",
      "Ask in the chat, or leave your email on the help home page and our team will get in touch.",
    ),
    updatedAt: "2026-11-20T08:00:00Z",
  },
  {
    id: "art-13", slug: "what-ecomdy-does", serviceId: "s-new",
    title: "What Ecomdy does",
    summary: "Ecomdy is a TikTok agency. We provide and manage TikTok ad accounts, and help with ad optimisation, video creative and media planning.",
    body: md(
      "Ecomdy Media is a **TikTok agency**. We give businesses TikTok ad accounts and help them get results from them, with ad optimisation, video creative and media planning.",
      "We work with small start-ups, agencies, mid-sized companies and large brands, especially in **e-commerce**.",
      "## Why advertise through an agency?",
      "An Ecomdy ad account is a TikTok agency ad account, approved by TikTok. Compared with an ad account you open yourself:",
      "- It's **whitelisted** by TikTok.\n- It works in markets such as the **US, EU, Canada and the UK**.\n- You can pay in **many ways**: card, PayPal, Payoneer, Airwallex, PingPong or USDT.\n- Top-ups are **fast** and can be **automatic**.\n- It's created in **a few minutes** and is ready to use straight away.\n- You can get your balance **refunded** when you stop.\n- You get **support from our team**, including help with appeals.",
      "## How to get started",
      "1. **Sign up** at tiktok.ecomdymedia.com/register, with your email, with Google, or with a code. If you sign up by email, enter the code we send you.\n2. **Get an ad account**: connect your TikTok for Business account and a Business Center, then create the ad account. See **How do I get an ad account?**\n3. **Add funds** to your Ecomdy balance.\n4. **Move money to your ad account** and launch your first campaign.",
      "## Help along the way",
      "- **Chat with us** any time: our team answers, or passes you to the right person.\n- Your **Account Manager** helps you create ad accounts, set up campaigns and improve results, on WhatsApp.\n- There's an **online class for beginners** every week.",
    ),
    updatedAt: "2026-11-20T08:00:00Z",
  },
  {
    id: "art-14", slug: "pricing", serviceId: "s-new",
    title: "Pricing",
    summary: "You pay a service fee plus a gate fee. Each customer can have up to 2 ad accounts to start with.",
    body: md(
      "Ecomdy's pricing has two parts: **total fee = service fee + gate fee**. The current price table has been in effect since **29 September 2025**.",
      "![Ecomdy's price table, as a percentage of the top-up amount. Credit card: gate fee 4%, service fee 3%, total 7%. PayPal: 4.5% + 3% = 7.5%. Payoneer: 1% + 3% = 4%. USDT: 0% + 3% = 3%. Airwallex: 0% + 3% = 3%.](/articles/ecomdy-pricing-table.png \"Ecomdy's price table (from docs.ecomdymedia.com, in effect since 29 September 2025).\")",
      "## What you pay",
      "- **Service fee** and **gate fee**: the two parts of our pricing.\n- **Payment fees** depend on how you pay. PayPal, for example, shows you the service charge and the PayPal fee before you pay.\n- The **$0.5 card verification** charge isn't a fee: it goes into your Ecomdy balance.",
      "## Ad accounts",
      "Each customer can have up to **2 ad accounts** to start with. Your total spend decides how many ad accounts you can create: the more you spend, the higher your limit.",
      "## Refunds",
      "You can ask for your unused Ecomdy balance back when you stop. Transaction fees for the refund are yours to pay, and money already spent on Ecomdy services isn't refunded. See **Refunds and failed payments**.",
      "## Want a price for your business?",
      "Ask in the chat, or leave your email on the help home page and our team will get in touch with the current price table.",
    ),
    updatedAt: "2026-11-20T08:00:00Z",
  },
];

/** Most-read articles, in order (D1 "Popular articles"). */
export const popularArticleIds: ID[] = ["art-1", "art-10", "art-12", "art-9", "art-11", "art-7"];

/** Quick searches next to the D1 ask box. */
export const popularSearches: string[] = ["Top-up times", "Unblock an ad account", "Pricing", "TikTok ad rules"];

/** Customer with a block Brightway placed (c-13, c-14). */
const phuong = { email: "phuong.ly@example.com", knownAccount: true, productIds: ["p-ads"], accountId: "AC-10549" };

const known = { email: "an.nguyen@example.com", knownAccount: true, productIds: ["p-topup", "p-billing"], accountId: "AC-10284" };

export const conversations: Conversation[] = [
  // Bot couldn't help → Hoa replied → the customer confirmed it's solved (A6)
  {
    id: "c-1", title: "Top-up not reflected", summary: "Customer's top-up wasn't showing in their balance. Hoa confirmed it arrived.",
    customer: known, productId: "p-topup", partnerId: "pt-bright", handledBy: "partner", escalation: null, entry: "product_chat",
    issueType: "payment", status: "solved", assigneeId: "a-hoa", appealId: null,
    createdAt: "2026-12-05T02:00:00Z", updatedAt: "2026-12-05T02:08:00Z",
    messages: [
      { id: "m-1", conversationId: "c-1", from: "customer", text: "My top-up isn't showing.", sentAt: "2026-12-05T02:00:00Z" },
      { id: "m-2", conversationId: "c-1", from: "bot", text: "Card top-ups show straight away; bank transfers can take up to 1 working day. You can check Balance → History.", sentAt: "2026-12-05T02:01:00Z" },
      { id: "m-29", conversationId: "c-1", from: "customer", text: "It's not there yet. I still need help.", sentAt: "2026-12-05T02:03:00Z" },
      { id: "m-30", conversationId: "c-1", from: "bot", text: "I've passed this to the team. They'll reply here.", sentAt: "2026-12-05T02:04:00Z" },
      { id: "m-28", conversationId: "c-1", from: "team", agentId: "a-hoa", text: "Hi, I found your top-up. It's in your balance now: you can see it in Balance → History.", sentAt: "2026-12-05T02:06:00Z" },
      { id: "m-3", conversationId: "c-1", from: "customer", text: "Found it, thanks!", sentAt: "2026-12-05T02:08:00Z" },
    ],
  },
  // An's earlier request: Hoa escalated it, Linh (Ecomdy) solved it. A past ESCALATED request, so Ecomdy sees it under
  // An's past requests on c-2 (c-1 stays hidden from Ecomdy: never escalated).
  {
    id: "c-28", title: "Refund went to an expired card", summary: "Customer's refund was sent to a card that had expired. Ecomdy billing moved it to their new card.",
    customer: known, productId: "p-billing", partnerId: "pt-bright", handledBy: "ecomdy",
    escalation: { state: "escalated", note: "Refund bounced off an expired card. We can't resend refunds: needs Ecomdy billing.", agentId: "a-hoa", at: "2026-11-18T03:08:00Z" },
    entry: "product_chat",
    issueType: "payment", status: "solved", assigneeId: "a-linh", appealId: null,
    createdAt: "2026-11-18T03:00:00Z", updatedAt: "2026-11-18T03:14:00Z",
    messages: [
      { id: "m-113", conversationId: "c-28", from: "customer", text: "My refund was sent to a card that expired last month.", sentAt: "2026-11-18T03:00:00Z" },
      { id: "m-114", conversationId: "c-28", from: "bot", text: "Refunds to an expired card usually come back to us within 5 working days, then we send them again.", sentAt: "2026-11-18T03:01:00Z" },
      { id: "m-115", conversationId: "c-28", from: "customer", text: "It's been two weeks. I still need help.", sentAt: "2026-11-18T03:03:00Z" },
      { id: "m-116", conversationId: "c-28", from: "bot", text: "I've passed this to the team. They'll reply here.", sentAt: "2026-11-18T03:04:00Z" },
      { id: "m-117", conversationId: "c-28", from: "team", agentId: "a-hoa", text: "Hi An, I can see the refund came back. Sending it again needs our specialist team, so I've passed it on. They'll reply here in this chat.", sentAt: "2026-11-18T03:06:00Z" },
      { id: "m-118", conversationId: "c-28", from: "team", agentId: "a-linh", text: "Hi An, I've sent the refund to your new card ending 4821. It shows in 3–5 working days.", sentAt: "2026-11-18T03:12:00Z" },
      { id: "m-119", conversationId: "c-28", from: "customer", text: "It's on my new card now. Thank you!", sentAt: "2026-11-18T03:14:00Z" },
    ],
  },
  // Bot couldn't help (A7); Brightway's admin escalated it to Ecomdy. Shows in Ecomdy's Escalated tab.
  {
    id: "c-2", title: "Charged twice for a top-up", summary: "Customer was charged twice for one top-up and wants the extra charge refunded.",
    customer: known, productId: "p-billing", partnerId: "pt-bright", handledBy: "ecomdy",
    escalation: { state: "escalated", note: "Double charge on one top-up: needs Ecomdy billing to check.", agentId: "a-hoa", at: "2026-12-06T09:08:00Z" },
    entry: "product_chat",
    issueType: "payment", status: "waiting_for_team", assigneeId: null, appealId: null,
    createdAt: "2026-12-06T09:00:00Z", updatedAt: "2026-12-06T09:08:00Z",
    messages: [
      { id: "m-4", conversationId: "c-2", from: "customer", text: "I was charged twice for the same top-up.", sentAt: "2026-12-06T09:00:00Z" },
      { id: "m-5", conversationId: "c-2", from: "bot", text: "A second charge is often a pending hold that drops off in 3–5 working days. Balance → History shows which ones went through.", sentAt: "2026-12-06T09:01:00Z" },
      { id: "m-31", conversationId: "c-2", from: "customer", text: "Both went through. I still need help.", sentAt: "2026-12-06T09:03:00Z" },
      { id: "m-32", conversationId: "c-2", from: "bot", text: "I've passed this to the team. They'll reply here.", sentAt: "2026-12-06T09:04:00Z" },
      // Hoa tried first: she can see both charges but can't refund one, so she escalated (note n-5).
      { id: "m-110", conversationId: "c-2", from: "team", agentId: "a-hoa", text: "Hi An, I can see both charges. Refunding one of them needs our specialist team, so I've passed it on. They'll reply here in this chat.", sentAt: "2026-12-06T09:06:00Z" },
    ],
  },
  // A person replied (A8)
  {
    id: "c-3", title: "Ad account stuck in review", summary: "Customer's new ad account has been in review for 3 days and they can't spend yet.",
    customer: { email: "binh.tran@example.com", knownAccount: true, productIds: ["p-tta"], accountId: "AC-10311" },
    productId: "p-tta", partnerId: null, handledBy: "ecomdy", escalation: null,
    entry: "product_chat", issueType: "ad_account", status: "team_replied",
    assigneeId: "a-linh", appealId: null,
    createdAt: "2026-12-04T03:00:00Z", updatedAt: "2026-12-04T03:04:00Z",
    messages: [
      { id: "m-6", conversationId: "c-3", from: "customer", text: "My ad account has been in review for 3 days.", sentAt: "2026-12-04T03:00:00Z" },
      { id: "m-7", conversationId: "c-3", from: "bot", text: "I've passed this to the team. They'll reply here.", sentAt: "2026-12-04T03:01:00Z" },
      { id: "m-8", conversationId: "c-3", from: "team", agentId: "a-linh", text: "Hi Binh, I've asked TikTok to speed up the review. I'll update you here by tomorrow.", sentAt: "2026-12-04T03:03:00Z" },
    ],
  },
  // Pre-sales question from the website, unknown email
  {
    id: "c-4", title: "Which service to start with", summary: "New customer asking which service to start with.",
    customer: { email: "new.shop@example.com", knownAccount: false, productIds: [] },
    productId: null, partnerId: null, handledBy: "ecomdy", escalation: null,
    entry: "website", issueType: "pre_sales", status: "bot_answering",
    assigneeId: null, appealId: null,
    createdAt: "2026-12-07T01:00:00Z", updatedAt: "2026-12-07T01:00:05Z",
    messages: [
      { id: "m-9", conversationId: "c-4", from: "customer", text: "Which service should I start with?", sentAt: "2026-12-07T01:00:00Z" },
      { id: "m-10", conversationId: "c-4", from: "bot", text: "Here's a short guide:", articleIds: ["art-3"], sentAt: "2026-12-07T01:00:05Z" },
    ],
  },
  // Account appeal (C2–C4). Ecomdy placed the block, so Ecomdy decides (Ecomdy Appeals tab).
  {
    id: "c-5", title: "Appeal: account blocked", summary: "Customer is appealing a block on their account. Says the card belongs to their company and sent the business registration.",
    customer: { email: "chi.le@example.com", knownAccount: true, productIds: ["p-ads"], accountId: "AC-10357" },
    productId: "p-ads", partnerId: "pt-bright", handledBy: "ecomdy", escalation: null,
    entry: "product_chat", issueType: "account_blocked", status: "waiting_for_team",
    assigneeId: null, appealId: "ap-1",
    createdAt: "2026-12-06T07:00:00Z", updatedAt: "2026-12-06T07:05:00Z",
    messages: [
      { id: "m-11", conversationId: "c-5", from: "customer", text: "My account was blocked. I'd like to appeal.", sentAt: "2026-12-06T07:00:00Z" },
      { id: "m-43", conversationId: "c-5", from: "bot", text: "Your account is blocked because the payment method didn't match the account owner. If the card is yours, you can appeal with proof.", sentAt: "2026-12-06T07:01:00Z" },
      { id: "m-44", conversationId: "c-5", from: "customer", text: "The card belongs to my company. I've attached the business registration.", attachments: [{ id: "f-1", fileName: "business-registration.pdf", mimeType: "application/pdf", sizeBytes: 240_000, url: "#" }], sentAt: "2026-12-06T07:04:00Z" },
      { id: "m-12", conversationId: "c-5", from: "bot", text: "Your appeal is sent. The team will reply here.", sentAt: "2026-12-06T07:05:00Z" },
    ],
  },
  // Team asked for more info → waiting for the customer (reply-time clock paused).
  {
    id: "c-6", title: "Card top-up failed", summary: "Card top-up failed but the money left the customer's bank. Waiting for their bank statement.",
    customer: { email: "dung.pham@example.com", knownAccount: true, productIds: ["p-topup"], accountId: "AC-10402" },
    productId: "p-topup", partnerId: "pt-bright", handledBy: "partner", escalation: null,
    entry: "product_chat", issueType: "payment", status: "waiting_for_customer",
    assigneeId: "a-hoa", appealId: null,
    createdAt: "2026-12-06T02:00:00Z", updatedAt: "2026-12-06T03:00:00Z",
    messages: [
      { id: "m-13", conversationId: "c-6", from: "customer", text: "My card top-up failed but money left my bank.", sentAt: "2026-12-06T02:00:00Z" },
      { id: "m-14", conversationId: "c-6", from: "bot", text: "When a card top-up fails, your bank usually returns the money within 3–5 working days.", sentAt: "2026-12-06T02:01:00Z" },
      { id: "m-33", conversationId: "c-6", from: "customer", text: "It's been a day already. I still need help.", sentAt: "2026-12-06T02:03:00Z" },
      { id: "m-34", conversationId: "c-6", from: "bot", text: "I've passed this to the team. They'll reply here.", sentAt: "2026-12-06T02:04:00Z" },
      { id: "m-15", conversationId: "c-6", from: "team", agentId: "a-hoa", text: "Could you send a screenshot of the bank statement line? Then I can trace it.", sentAt: "2026-12-06T03:00:00Z" },
    ],
  },
  // Another partner's customer. Brightway must NOT see this one.
  {
    id: "c-7", title: "Add a teammate to an ad account", summary: "Customer wants to add a teammate to their ad account.",
    customer: { email: "em.vo@example.com", knownAccount: true, productIds: ["p-nova-ads"], accountId: "AC-10419" },
    productId: "p-nova-ads", partnerId: "pt-nova", handledBy: "partner", escalation: null,
    entry: "product_chat", issueType: "ad_account", status: "waiting_for_team",
    assigneeId: null, appealId: null,
    createdAt: "2026-12-07T00:30:00Z", updatedAt: "2026-12-07T00:30:05Z",
    messages: [
      { id: "m-16", conversationId: "c-7", from: "customer", text: "How do I add my teammate to the ad account?", sentAt: "2026-12-07T00:30:00Z" },
      { id: "m-17", conversationId: "c-7", from: "bot", text: "I can't answer this right now. Your question is saved and the team will reply here.", sentAt: "2026-12-07T00:30:05Z" },
    ],
  },
  // Escalated, then Ecomdy sent it back to the partner with a note.
  {
    id: "c-8", title: "Card top-up declined", summary: "Every card top-up gets declined. The customer needs to verify their card again.",
    customer: { email: "giang.ho@example.com", knownAccount: true, productIds: ["p-topup"], accountId: "AC-10466" },
    productId: "p-topup", partnerId: "pt-bright", handledBy: "partner",
    escalation: { state: "sent_back", note: "Not a billing problem: the customer needs to re-verify their card in your portal.", agentId: "a-minh", at: "2026-12-06T10:00:00Z" },
    entry: "product_chat", issueType: "payment", status: "waiting_for_team",
    assigneeId: "a-hoa", appealId: null,
    createdAt: "2026-12-05T08:00:00Z", updatedAt: "2026-12-06T10:00:00Z",
    messages: [
      { id: "m-18", conversationId: "c-8", from: "customer", text: "Every card top-up gets declined.", sentAt: "2026-12-05T08:00:00Z" },
      { id: "m-19", conversationId: "c-8", from: "bot", text: "Banks often decline online or overseas payments. Ask your bank to allow them, or try another card.", sentAt: "2026-12-05T08:01:00Z" },
      { id: "m-35", conversationId: "c-8", from: "customer", text: "My bank says the card is fine. I still need help.", sentAt: "2026-12-05T08:03:00Z" },
      { id: "m-36", conversationId: "c-8", from: "bot", text: "I've passed this to the team. They'll reply here.", sentAt: "2026-12-05T08:04:00Z" },
    ],
  },
  // Appeal of a block the PARTNER placed, so the partner decides (partner Appeals tab).
  {
    id: "c-9", title: "Appeal: account blocked", summary: "Customer paid the overdue invoice and is asking to be unblocked.",
    customer: { email: "hai.do@example.com", knownAccount: true, productIds: ["p-wl"], accountId: "AC-10473" },
    productId: "p-wl", partnerId: "pt-nova", handledBy: "partner", escalation: null,
    entry: "product_chat", issueType: "account_blocked", status: "waiting_for_team",
    assigneeId: null, appealId: "ap-2",
    createdAt: "2026-12-06T11:00:00Z", updatedAt: "2026-12-06T11:05:00Z",
    messages: [
      { id: "m-20", conversationId: "c-9", from: "customer", text: "I paid the overdue invoice. Please unblock my account.", sentAt: "2026-12-06T11:00:00Z" },
      { id: "m-21", conversationId: "c-9", from: "bot", text: "Your appeal is sent. The team will reply here.", sentAt: "2026-12-06T11:05:00Z" },
    ],
  },
  // Brightway, Open (no owner) and late: payment target is 4 business hours, waiting since 3 Dec.
  {
    id: "c-10", title: "Bank transfer top-up missing", summary: "Customer's bank transfer top-up from this morning isn't in their balance yet.",
    customer: { email: "khanh.bui@example.com", knownAccount: true, productIds: ["p-topup"], accountId: "AC-10508" },
    productId: "p-topup", partnerId: "pt-bright", handledBy: "partner", escalation: null,
    entry: "product_chat", issueType: "payment", status: "waiting_for_team",
    assigneeId: null, appealId: null,
    createdAt: "2026-12-03T02:00:00Z", updatedAt: "2026-12-03T02:04:00Z",
    messages: [
      { id: "m-22", conversationId: "c-10", from: "customer", text: "I sent a bank transfer top-up this morning and it still isn't in my balance.", sentAt: "2026-12-03T02:00:00Z" },
      { id: "m-23", conversationId: "c-10", from: "bot", text: "Bank transfers take 1–2 working days to show up. Make sure you added the payment reference.", sentAt: "2026-12-03T02:01:00Z" },
      { id: "m-37", conversationId: "c-10", from: "customer", text: "I added the reference. I still need help.", sentAt: "2026-12-03T02:03:00Z" },
      { id: "m-38", conversationId: "c-10", from: "bot", text: "I've passed this to the team. They'll reply here.", sentAt: "2026-12-03T02:04:00Z" },
    ],
  },
  // ---------- Ecomdy's own customers (Ecomdy Inbox, A7d). Times are set relative to now at the bottom. ----------
  // Open and late: nobody has picked it up.
  {
    id: "c-16", title: "Ads Manager keeps logging me out", summary: "Customer gets logged out of Ads Manager every few minutes and can't finish setting up a campaign.",
    customer: { email: "tuan.vo@example.com", knownAccount: true, productIds: ["p-ads-manager"], accountId: "AC-20114" },
    productId: "p-ads-manager", partnerId: null, handledBy: "ecomdy", escalation: null,
    entry: "product_chat", issueType: "ad_account", status: "waiting_for_team",
    assigneeId: null, appealId: null,
    createdAt: "2026-12-03T02:00:00Z", updatedAt: "2026-12-03T02:06:00Z",
    messages: [
      { id: "m-58", conversationId: "c-16", from: "customer", text: "Ads Manager keeps logging me out every few minutes.", sentAt: "2026-12-03T02:00:00Z" },
      { id: "m-59", conversationId: "c-16", from: "bot", text: "Try clearing your browser cookies, then sign in again. Private windows can also log you out.", sentAt: "2026-12-03T02:02:00Z" },
      { id: "m-60", conversationId: "c-16", from: "customer", text: "I cleared them and it still happens. I still need help.", sentAt: "2026-12-03T02:04:00Z" },
      { id: "m-61", conversationId: "c-16", from: "bot", text: "I've passed this to the team. They'll reply here.", sentAt: "2026-12-03T02:06:00Z" },
    ],
  },
  // Open, asked on the website without a product (shows as "Website").
  {
    id: "c-17", title: "Which plan fits a new shop", summary: "New shop owner asking which Ecomdy service to start with for a small budget.",
    customer: { email: "kim.ngo@example.com", knownAccount: false, productIds: [] },
    productId: null, partnerId: null, handledBy: "ecomdy", escalation: null,
    entry: "website", issueType: "pre_sales", status: "waiting_for_team",
    assigneeId: null, appealId: null,
    createdAt: "2026-12-03T02:00:00Z", updatedAt: "2026-12-03T02:06:00Z",
    messages: [
      { id: "m-62", conversationId: "c-17", from: "customer", text: "I'm opening a small online shop. Which of your services should I start with?", sentAt: "2026-12-03T02:00:00Z" },
      { id: "m-63", conversationId: "c-17", from: "bot", text: "Most new shops start with Ads Manager. You can compare plans on our Pricing page.", sentAt: "2026-12-03T02:02:00Z" },
      { id: "m-64", conversationId: "c-17", from: "customer", text: "My budget is small. I still need help choosing.", sentAt: "2026-12-03T02:04:00Z" },
      { id: "m-65", conversationId: "c-17", from: "bot", text: "I've passed this to the team. They'll reply here.", sentAt: "2026-12-03T02:06:00Z" },
    ],
  },
  // In progress (Linh).
  {
    id: "c-18", title: "Campaign report missing", summary: "Customer's weekly Ecomdy Media campaign report didn't arrive this Monday.",
    customer: { email: "lan.huynh@example.com", knownAccount: true, productIds: ["p-media"], accountId: "AC-20133" },
    productId: "p-media", partnerId: null, handledBy: "ecomdy", escalation: null,
    entry: "product_chat", issueType: "general", status: "waiting_for_team",
    assigneeId: "a-linh", appealId: null,
    createdAt: "2026-12-03T02:00:00Z", updatedAt: "2026-12-03T02:08:00Z",
    messages: [
      { id: "m-66", conversationId: "c-18", from: "customer", text: "My weekly campaign report didn't arrive this Monday.", sentAt: "2026-12-03T02:00:00Z" },
      { id: "m-67", conversationId: "c-18", from: "bot", text: "Reports are sent every Monday by 10:00. Check your spam folder, or download it in Reports.", sentAt: "2026-12-03T02:02:00Z" },
      { id: "m-68", conversationId: "c-18", from: "customer", text: "It's not in spam and Reports is empty. I still need help.", sentAt: "2026-12-03T02:04:00Z" },
      { id: "m-69", conversationId: "c-18", from: "bot", text: "I've passed this to the team. They'll reply here.", sentAt: "2026-12-03T02:06:00Z" },
      { id: "m-111", conversationId: "c-18", from: "team", agentId: "a-linh", text: "Hi Lan, sorry your report didn't arrive. I'm checking why it wasn't sent this week and will update you here today.", sentAt: "2026-12-03T02:08:00Z" },
    ],
  },
  // In progress (Minh).
  {
    id: "c-19", title: "Refund for unused balance", summary: "Customer is closing their account and wants the unused balance refunded.",
    customer: { email: "quoc.dang@example.com", knownAccount: true, productIds: ["p-ecomdy-billing"], accountId: "AC-20147" },
    productId: "p-ecomdy-billing", partnerId: null, handledBy: "ecomdy", escalation: null,
    entry: "product_chat", issueType: "payment", status: "waiting_for_team",
    assigneeId: "a-minh", appealId: null,
    createdAt: "2026-12-03T02:00:00Z", updatedAt: "2026-12-03T02:07:00Z",
    messages: [
      { id: "m-70", conversationId: "c-19", from: "customer", text: "I'm closing my account. Can I get my unused balance back?", sentAt: "2026-12-03T02:00:00Z" },
      { id: "m-71", conversationId: "c-19", from: "bot", text: "Unused balance can be refunded to the card you paid with. It takes 5–10 working days.", sentAt: "2026-12-03T02:02:00Z" },
      { id: "m-72", conversationId: "c-19", from: "customer", text: "I paid by bank transfer, not card. I still need help.", sentAt: "2026-12-03T02:04:00Z" },
      { id: "m-73", conversationId: "c-19", from: "bot", text: "I've passed this to the team. They'll reply here.", sentAt: "2026-12-03T02:06:00Z" },
      { id: "m-112", conversationId: "c-19", from: "team", agentId: "a-minh", text: "Hi Quoc, we can refund your balance to a bank account instead. I'm preparing the refund and will confirm the steps here today.", sentAt: "2026-12-03T02:07:00Z" },
    ],
  },
  // Waiting for customer (Linh asked a question).
  {
    id: "c-20", title: "Pixel not tracking purchases", summary: "Customer's pixel shows page views but no purchases since they changed their checkout.",
    customer: { email: "my.tran@example.com", knownAccount: true, productIds: ["p-ads-manager"], accountId: "AC-20162" },
    productId: "p-ads-manager", partnerId: null, handledBy: "ecomdy", escalation: null,
    entry: "product_chat", issueType: "ad_account", status: "waiting_for_customer",
    assigneeId: "a-linh", appealId: null,
    createdAt: "2026-12-03T02:00:00Z", updatedAt: "2026-12-03T02:08:00Z",
    messages: [
      { id: "m-74", conversationId: "c-20", from: "customer", text: "My pixel shows page views but no purchases.", sentAt: "2026-12-03T02:00:00Z" },
      { id: "m-75", conversationId: "c-20", from: "bot", text: "Check the purchase event is on your order-confirmation page. Our setup guide shows how.", sentAt: "2026-12-03T02:02:00Z" },
      { id: "m-76", conversationId: "c-20", from: "customer", text: "I changed my checkout last week and now it's broken. I still need help.", sentAt: "2026-12-03T02:04:00Z" },
      { id: "m-77", conversationId: "c-20", from: "bot", text: "I've passed this to the team. They'll reply here.", sentAt: "2026-12-03T02:06:00Z" },
      { id: "m-78", conversationId: "c-20", from: "team", agentId: "a-linh", text: "Hi My, could you send me the link to your new order-confirmation page? Then I can check the event.", sentAt: "2026-12-03T02:08:00Z" },
    ],
  },
  // Solved (Minh).
  {
    id: "c-21", title: "Change invoice address", summary: "Customer needed the company address on their invoices changed. Minh updated it.",
    customer: { email: "son.le@example.com", knownAccount: true, productIds: ["p-ecomdy-billing"], accountId: "AC-20175" },
    productId: "p-ecomdy-billing", partnerId: null, handledBy: "ecomdy", escalation: null,
    entry: "product_chat", issueType: "general", status: "solved",
    assigneeId: "a-minh", appealId: null,
    createdAt: "2026-12-03T02:00:00Z", updatedAt: "2026-12-03T02:10:00Z",
    messages: [
      { id: "m-79", conversationId: "c-21", from: "customer", text: "Our company moved. How do I change the address on invoices?", sentAt: "2026-12-03T02:00:00Z" },
      { id: "m-80", conversationId: "c-21", from: "bot", text: "You can change it in Billing → Company details. New invoices use the new address.", sentAt: "2026-12-03T02:02:00Z" },
      { id: "m-81", conversationId: "c-21", from: "customer", text: "That page is locked for me. I still need help.", sentAt: "2026-12-03T02:04:00Z" },
      { id: "m-82", conversationId: "c-21", from: "bot", text: "I've passed this to the team. They'll reply here.", sentAt: "2026-12-03T02:06:00Z" },
      { id: "m-83", conversationId: "c-21", from: "team", agentId: "a-minh", text: "Hi Son, I've updated the address for you. You can check it in Billing → Company details, and new invoices will use it.", sentAt: "2026-12-03T02:08:00Z" },
      { id: "m-84", conversationId: "c-21", from: "customer", text: "I can see the new address now. That's fixed, thank you!", sentAt: "2026-12-03T02:10:00Z" },
    ],
  },
  // Appeal of a block Ecomdy placed on its own customer. Not in the Ecomdy Inbox: it goes to Ecomdy Appeals (A7e).
  {
    id: "c-22", title: "Appeal: account blocked", summary: "Customer says the ads that got the account blocked were run by a former employee.",
    customer: { email: "hung.pham@example.com", knownAccount: true, productIds: ["p-ads-manager"], accountId: "AC-20188" },
    productId: "p-ads-manager", partnerId: null, handledBy: "ecomdy", escalation: null,
    entry: "product_chat", issueType: "account_blocked", status: "waiting_for_team",
    assigneeId: null, appealId: "ap-5",
    createdAt: "2026-12-03T02:00:00Z", updatedAt: "2026-12-03T02:02:00Z",
    messages: [
      { id: "m-85", conversationId: "c-22", from: "customer", text: "My account was blocked. The ads were run by a former employee.", sentAt: "2026-12-03T02:00:00Z" },
      { id: "m-86", conversationId: "c-22", from: "bot", text: "I've passed your appeal to the team. They'll reply here.", sentAt: "2026-12-03T02:02:00Z" },
    ],
  },
  // ---------- More escalated requests (partner tried first, or nobody replied in time). Times set relative to now at the bottom. ----------
  // Brightway → Ecomdy: Mai replied, couldn't fix it, escalated (like c-2).
  {
    id: "c-23", title: "Ad account suspended, no reason given", summary: "Customer's ad account was suspended overnight with no reason shown. Mai checked; only Ecomdy can ask TikTok why.",
    customer: { email: "duc.nguyen@example.com", knownAccount: true, productIds: ["p-ads"], accountId: "AC-10577" },
    productId: "p-ads", partnerId: "pt-bright", handledBy: "ecomdy",
    escalation: { state: "escalated", note: "Suspended by TikTok with no reason shown. We can't see why from our side: please ask TikTok.", agentId: "a-mai", at: "2026-12-03T02:08:00Z" },
    entry: "product_chat", issueType: "ad_account", status: "waiting_for_team", assigneeId: null, appealId: null,
    createdAt: "2026-12-03T02:00:00Z", updatedAt: "2026-12-03T02:08:00Z",
    messages: [
      { id: "m-87", conversationId: "c-23", from: "customer", text: "My ad account was suspended overnight. There's no reason shown.", sentAt: "2026-12-03T02:00:00Z" },
      { id: "m-88", conversationId: "c-23", from: "bot", text: "Suspensions usually come with an email from TikTok. Check your inbox and spam for the reason.", sentAt: "2026-12-03T02:01:00Z" },
      { id: "m-89", conversationId: "c-23", from: "customer", text: "There's no email. I still need help.", sentAt: "2026-12-03T02:03:00Z" },
      { id: "m-90", conversationId: "c-23", from: "bot", text: "I've passed this to the team. They'll reply here.", sentAt: "2026-12-03T02:04:00Z" },
      { id: "m-91", conversationId: "c-23", from: "team", agentId: "a-mai", text: "Hi Duc, I've checked your account. The suspension came from TikTok, and this needs our specialist team, so I've passed it on. They'll reply here in this chat.", sentAt: "2026-12-03T02:06:00Z" },
    ],
  },
  // Nova → Ecomdy: Vy replied, couldn't fix it, escalated.
  {
    id: "c-24", title: "Invoice shows wrong company name", summary: "Customer's invoices show an old company name. Vy can't change invoice details for past months.",
    customer: { email: "thao.pham@example.com", knownAccount: true, productIds: ["p-nova-billing"], accountId: "NV-3021" },
    productId: "p-nova-billing", partnerId: "pt-nova", handledBy: "ecomdy",
    escalation: { state: "escalated", note: "Past invoices need reissuing with the new company name. We can only change future ones.", agentId: "a-vy", at: "2026-12-03T02:09:00Z" },
    entry: "product_chat", issueType: "general", status: "waiting_for_team", assigneeId: null, appealId: null,
    createdAt: "2026-12-03T02:00:00Z", updatedAt: "2026-12-03T02:09:00Z",
    messages: [
      { id: "m-92", conversationId: "c-24", from: "customer", text: "Our invoices still show our old company name.", sentAt: "2026-12-03T02:00:00Z" },
      { id: "m-93", conversationId: "c-24", from: "bot", text: "You can update your company name in Billing → Company details. New invoices will use it.", sentAt: "2026-12-03T02:02:00Z" },
      { id: "m-94", conversationId: "c-24", from: "customer", text: "I need last month's invoices fixed too. I still need help.", sentAt: "2026-12-03T02:03:00Z" },
      { id: "m-95", conversationId: "c-24", from: "bot", text: "I've passed this to the team. They'll reply here.", sentAt: "2026-12-03T02:05:00Z" },
      { id: "m-96", conversationId: "c-24", from: "team", agentId: "a-vy", text: "Hi Thao, I've updated your company name, so new invoices are right. Fixing last month's invoices needs our specialist team, so I've passed it on. They'll reply here in this chat.", sentAt: "2026-12-03T02:07:00Z" },
    ],
  },
  // Nova → Ecomdy: Tuan replied, couldn't fix it, escalated.
  {
    id: "c-25", title: "Top-up stuck as pending", summary: "Customer's card top-up has shown as pending since yesterday. Tuan can't see it on the payment side.",
    customer: { email: "khoa.lam@example.com", knownAccount: true, productIds: ["p-nova-topup"], accountId: "NV-3048" },
    productId: "p-nova-topup", partnerId: "pt-nova", handledBy: "ecomdy",
    escalation: { state: "escalated", note: "Top-up pending since yesterday; nothing on our side. Needs a check with the payment provider.", agentId: "a-tuan", at: "2026-12-03T02:08:00Z" },
    entry: "product_chat", issueType: "payment", status: "waiting_for_team", assigneeId: null, appealId: null,
    createdAt: "2026-12-03T02:00:00Z", updatedAt: "2026-12-03T02:08:00Z",
    messages: [
      { id: "m-97", conversationId: "c-25", from: "customer", text: "My top-up has said pending since yesterday.", sentAt: "2026-12-03T02:00:00Z" },
      { id: "m-98", conversationId: "c-25", from: "bot", text: "Card top-ups usually clear within 1 hour. Bank checks can take up to 1 working day.", sentAt: "2026-12-03T02:01:00Z" },
      { id: "m-99", conversationId: "c-25", from: "customer", text: "It's been more than a day. I still need help.", sentAt: "2026-12-03T02:03:00Z" },
      { id: "m-100", conversationId: "c-25", from: "bot", text: "I've passed this to the team. They'll reply here.", sentAt: "2026-12-03T02:04:00Z" },
      { id: "m-101", conversationId: "c-25", from: "team", agentId: "a-tuan", text: "Hi Khoa, I can see the top-up but not why it's stuck. This needs our specialist team, so I've passed it on. They'll reply here in this chat.", sentAt: "2026-12-03T02:06:00Z" },
    ],
  },
  // Brightway, auto-escalated: nobody replied within the team's limit (like c-15, already escalated).
  {
    id: "c-26", title: "Can't download invoice", summary: "Customer gets an error when downloading last month's invoice.",
    customer: { email: "hanh.do@example.com", knownAccount: true, productIds: ["p-billing"], accountId: "AC-10583" },
    productId: "p-billing", partnerId: "pt-bright", handledBy: "ecomdy",
    escalation: { state: "escalated", note: "Auto: late", agentId: "a-hoa", at: "2026-12-03T02:05:00Z" },
    entry: "product_chat", issueType: "general", status: "waiting_for_team", assigneeId: null, appealId: null,
    createdAt: "2026-12-03T02:00:00Z", updatedAt: "2026-12-03T02:04:00Z",
    messages: [
      { id: "m-102", conversationId: "c-26", from: "customer", text: "I get an error when I download last month's invoice.", sentAt: "2026-12-03T02:00:00Z" },
      { id: "m-103", conversationId: "c-26", from: "bot", text: "Try another browser, or download it from Billing → Invoices on a computer.", sentAt: "2026-12-03T02:01:00Z" },
      { id: "m-104", conversationId: "c-26", from: "customer", text: "Same error on my computer. I still need help.", sentAt: "2026-12-03T02:03:00Z" },
      { id: "m-105", conversationId: "c-26", from: "bot", text: "I've passed this to the team. They'll reply here.", sentAt: "2026-12-03T02:04:00Z" },
    ],
  },
  // Nova, auto-escalated: nobody replied within the team's limit (already escalated).
  {
    id: "c-27", title: "Top-up not showing after transfer", summary: "Customer's bank transfer top-up isn't in their balance.",
    customer: { email: "nhi.vu@example.com", knownAccount: true, productIds: ["p-nova-topup"], accountId: "NV-3055" },
    productId: "p-nova-topup", partnerId: "pt-nova", handledBy: "ecomdy",
    escalation: { state: "escalated", note: "Auto: late", agentId: "a-tuan", at: "2026-12-03T02:05:00Z" },
    entry: "product_chat", issueType: "payment", status: "waiting_for_team", assigneeId: null, appealId: null,
    createdAt: "2026-12-03T02:00:00Z", updatedAt: "2026-12-03T02:05:00Z",
    messages: [
      { id: "m-106", conversationId: "c-27", from: "customer", text: "I sent a bank transfer top-up but it's not in my balance.", sentAt: "2026-12-03T02:00:00Z" },
      { id: "m-107", conversationId: "c-27", from: "bot", text: "Bank transfers take 1–2 working days. Make sure you added the payment reference.", sentAt: "2026-12-03T02:02:00Z" },
      { id: "m-108", conversationId: "c-27", from: "customer", text: "I added it. I still need help.", sentAt: "2026-12-03T02:03:00Z" },
      { id: "m-109", conversationId: "c-27", from: "bot", text: "I've passed this to the team. They'll reply here.", sentAt: "2026-12-03T02:05:00Z" },
    ],
  },
  // Brightway, Open (no owner), email not found.
  {
    id: "c-11", title: "Change ad account time zone", summary: "Customer wants to change the time zone on their ads account.",
    customer: { email: "linh.mai@example.com", knownAccount: false, productIds: [] },
    productId: "p-ads", partnerId: "pt-bright", handledBy: "partner", escalation: null,
    entry: "product_chat", issueType: "ad_account", status: "waiting_for_team",
    assigneeId: null, appealId: null,
    createdAt: "2026-12-07T02:30:00Z", updatedAt: "2026-12-07T02:34:00Z",
    messages: [
      { id: "m-24", conversationId: "c-11", from: "customer", text: "How do I change the time zone on my ads account?", sentAt: "2026-12-07T02:30:00Z" },
      { id: "m-25", conversationId: "c-11", from: "bot", text: "The time zone is set when the ad account is created. You can see it in Ads account → Settings.", sentAt: "2026-12-07T02:31:00Z" },
      { id: "m-39", conversationId: "c-11", from: "customer", text: "I need to change it, not just see it. I still need help.", sentAt: "2026-12-07T02:33:00Z" },
      { id: "m-40", conversationId: "c-11", from: "bot", text: "I've passed this to the team. They'll reply here.", sentAt: "2026-12-07T02:34:00Z" },
    ],
  },
  // Brightway, In progress (Hoa) and late: general target is 1 business day, waiting since 4 Dec.
  {
    id: "c-12", title: "Invoice request", summary: "Customer needs an invoice that shows their company's tax number.",
    customer: { email: "nam.trinh@example.com", knownAccount: true, productIds: ["p-billing"], accountId: "AC-10531" },
    productId: "p-billing", partnerId: "pt-bright", handledBy: "partner", escalation: null,
    entry: "product_chat", issueType: "general", status: "waiting_for_team",
    assigneeId: "a-hoa", appealId: null,
    createdAt: "2026-12-04T03:00:00Z", updatedAt: "2026-12-04T03:04:00Z",
    messages: [
      { id: "m-26", conversationId: "c-12", from: "customer", text: "I need an invoice with my company's tax number on it.", sentAt: "2026-12-04T03:00:00Z" },
      { id: "m-27", conversationId: "c-12", from: "bot", text: "You can download invoices in Billing → Invoices. They use the company details on your account.", sentAt: "2026-12-04T03:01:00Z" },
      { id: "m-41", conversationId: "c-12", from: "customer", text: "My invoice has no tax number. I still need help.", sentAt: "2026-12-04T03:03:00Z" },
      { id: "m-42", conversationId: "c-12", from: "bot", text: "I've passed this to the team. They'll reply here.", sentAt: "2026-12-04T03:04:00Z" },
    ],
  },
  // Brightway, nobody picked it up: over the auto-escalate limit (8 working hours late), so the admin app
  // escalates it to Ecomdy on load ("Auto: late", owner "Ecomdy team"). Times are set relative to now below.
  {
    id: "c-15", title: "Ads stopped after payment", summary: "Customer's ads stopped running even though their card payment went through.",
    customer: { email: "quan.vu@example.com", knownAccount: true, productIds: ["p-ads"], accountId: "AC-10562" },
    productId: "p-ads", partnerId: "pt-bright", handledBy: "partner", escalation: null,
    entry: "product_chat", issueType: "ad_account", status: "waiting_for_team",
    assigneeId: null, appealId: null,
    createdAt: "2026-12-03T03:00:00Z", updatedAt: "2026-12-03T03:04:00Z",
    messages: [
      { id: "m-54", conversationId: "c-15", from: "customer", text: "My ads stopped running, but my card payment went through.", sentAt: "2026-12-03T03:00:00Z" },
      { id: "m-55", conversationId: "c-15", from: "bot", text: "Ads can pause while a payment is checked. This usually clears within 1 hour.", sentAt: "2026-12-03T03:01:00Z" },
      { id: "m-56", conversationId: "c-15", from: "customer", text: "It's been 3 hours and they're still stopped. I still need help.", sentAt: "2026-12-03T03:03:00Z" },
      { id: "m-57", conversationId: "c-15", from: "bot", text: "I've passed this to the team. They'll reply here.", sentAt: "2026-12-03T03:04:00Z" },
    ],
  },
  // Appeal of a block BRIGHTWAY placed (b-3, by Mai), so Brightway decides (A4). Second appeal on this block.
  {
    id: "c-13", title: "Appeal: account blocked", summary: "Second appeal: the customer says they own the card and sent their full November statement with their name on it.",
    customer: phuong,
    productId: "p-ads", partnerId: "pt-bright", handledBy: "partner", escalation: null,
    entry: "product_chat", issueType: "account_blocked", status: "waiting_for_team",
    assigneeId: "a-hoa", appealId: "ap-4",
    createdAt: "2026-12-07T01:00:00Z", updatedAt: "2026-12-07T01:06:00Z",
    messages: [
      { id: "m-45", conversationId: "c-13", from: "customer", text: "My ads account is still blocked. Why?", sentAt: "2026-12-07T01:00:00Z" },
      { id: "m-46", conversationId: "c-13", from: "bot", text: "Your account was blocked on 2 Dec because ad spend didn't match your top-ups. If this is a mistake, you can appeal with proof.", sentAt: "2026-12-07T01:01:00Z" },
      { id: "m-47", conversationId: "c-13", from: "customer", text: "I'm the card owner. Here's my full November card statement with my name on it.", attachments: [{ id: "f-4", fileName: "card-statement-nov.pdf", mimeType: "application/pdf", sizeBytes: 310_000, url: "#" }], sentAt: "2026-12-07T01:05:00Z" },
      { id: "m-48", conversationId: "c-13", from: "bot", text: "Your appeal is sent. The team will reply here.", sentAt: "2026-12-07T01:06:00Z" },
    ],
  },
  // The FIRST appeal on the same block, already decided: Hoa kept the block (appeal history for c-13).
  {
    id: "c-14", title: "First appeal: account blocked", summary: "First appeal: the customer sent a statement screenshot without the card owner's name. Block kept.",
    customer: phuong,
    productId: "p-ads", partnerId: "pt-bright", handledBy: "partner", escalation: null,
    entry: "product_chat", issueType: "account_blocked", status: "solved",
    assigneeId: "a-hoa", appealId: "ap-3",
    createdAt: "2026-12-02T03:00:00Z", updatedAt: "2026-12-03T02:00:00Z",
    messages: [
      { id: "m-49", conversationId: "c-14", from: "customer", text: "My ads account is blocked. I didn't do anything wrong.", sentAt: "2026-12-02T03:00:00Z" },
      { id: "m-50", conversationId: "c-14", from: "bot", text: "Your account was blocked because ad spend didn't match your top-ups. If this is a mistake, you can appeal with proof.", sentAt: "2026-12-02T03:01:00Z" },
      { id: "m-51", conversationId: "c-14", from: "customer", text: "The card is mine. Statement attached.", attachments: [{ id: "f-3", fileName: "statement-screenshot.png", mimeType: "image/png", sizeBytes: 150_000, url: "#" }], sentAt: "2026-12-02T03:04:00Z" },
      { id: "m-52", conversationId: "c-14", from: "bot", text: "Your appeal is sent. The team will reply here.", sentAt: "2026-12-02T03:05:00Z" },
      { id: "m-53", conversationId: "c-14", from: "team", agentId: "a-hoa", text: "Your account stays blocked: The statement doesn't show the card owner's name. Send a full statement with your name on it.", sentAt: "2026-12-03T02:00:00Z" },
    ],
  },
  // ---------- More of Ecomdy's own customers: Urgent and Low, so the urgency sort shows (Bel, 14 Dec). ----------
  // Urgent (rule: Ads stopped after a payment), Open: nobody has replied yet.
  {
    id: "c-29", title: "Ads stopped after a top-up", summary: "Customer topped up their ad account, but their ads stopped running right after.",
    customer: { email: "vinh.cao@example.com", knownAccount: true, productIds: ["p-tta"], accountId: "AC-20188" },
    productId: "p-tta", partnerId: null, handledBy: "ecomdy", escalation: null,
    entry: "product_chat", issueType: "ad_account", status: "waiting_for_team",
    assigneeId: null, appealId: null,
    createdAt: "2026-12-07T02:00:00Z", updatedAt: "2026-12-07T02:06:00Z",
    messages: [
      { id: "m-120", conversationId: "c-29", from: "customer", text: "I topped up my ad account and my ads stopped running right after.", sentAt: "2026-12-07T02:00:00Z" },
      { id: "m-121", conversationId: "c-29", from: "bot", text: "Ads can pause while a new top-up is checked. They usually start again within a few minutes.", sentAt: "2026-12-07T02:02:00Z" },
      { id: "m-122", conversationId: "c-29", from: "customer", text: "It's been over an hour and they're still stopped. I still need help.", sentAt: "2026-12-07T02:04:00Z" },
      { id: "m-123", conversationId: "c-29", from: "bot", text: "I've passed this to the team. They'll reply here.", sentAt: "2026-12-07T02:06:00Z" },
    ],
  },
  // Urgent (rule: Payment charged twice or failed), In progress (Minh replied) and late.
  {
    id: "c-30", title: "Charged twice for one invoice", summary: "Customer's card was charged twice for the same invoice.",
    customer: { email: "thu.ha@example.com", knownAccount: true, productIds: ["p-ecomdy-billing"], accountId: "AC-20193" },
    productId: "p-ecomdy-billing", partnerId: null, handledBy: "ecomdy", escalation: null,
    entry: "product_chat", issueType: "payment", status: "waiting_for_team",
    assigneeId: "a-minh", appealId: null,
    createdAt: "2026-12-07T02:00:00Z", updatedAt: "2026-12-07T02:08:00Z",
    messages: [
      { id: "m-124", conversationId: "c-30", from: "customer", text: "My card was charged twice for the same invoice.", sentAt: "2026-12-07T02:00:00Z" },
      { id: "m-125", conversationId: "c-30", from: "bot", text: "A second charge is often a hold that drops off in 3–5 working days. Billing → History shows which ones went through.", sentAt: "2026-12-07T02:02:00Z" },
      { id: "m-126", conversationId: "c-30", from: "customer", text: "Both went through. I still need help.", sentAt: "2026-12-07T02:04:00Z" },
      { id: "m-127", conversationId: "c-30", from: "bot", text: "I've passed this to the team. They'll reply here.", sentAt: "2026-12-07T02:06:00Z" },
      { id: "m-128", conversationId: "c-30", from: "team", agentId: "a-minh", text: "Hi Thu, I can see both charges. I'm checking with our payment provider and will update you here.", sentAt: "2026-12-07T02:08:00Z" },
    ],
  },
  // Low (rule: How-to question), Open.
  {
    id: "c-31", title: "How to export a campaign report", summary: "Customer wants to export their Ecomdy Media campaign report as a file.",
    customer: { email: "bao.lam@example.com", knownAccount: true, productIds: ["p-media"], accountId: "AC-20201" },
    productId: "p-media", partnerId: null, handledBy: "ecomdy", escalation: null,
    entry: "product_chat", issueType: "general", status: "waiting_for_team",
    assigneeId: null, appealId: null,
    createdAt: "2026-12-07T02:00:00Z", updatedAt: "2026-12-07T02:06:00Z",
    messages: [
      { id: "m-129", conversationId: "c-31", from: "customer", text: "How do I export my campaign report?", sentAt: "2026-12-07T02:00:00Z" },
      { id: "m-130", conversationId: "c-31", from: "bot", text: "Open Reports, pick the campaign, then choose Download.", sentAt: "2026-12-07T02:02:00Z" },
      { id: "m-131", conversationId: "c-31", from: "customer", text: "I don't see Download, only Share. I still need help.", sentAt: "2026-12-07T02:04:00Z" },
      { id: "m-132", conversationId: "c-31", from: "bot", text: "I've passed this to the team. They'll reply here.", sentAt: "2026-12-07T02:06:00Z" },
    ],
  },
  // ---------- Solved this week and last week (admin Overview: "Solved this week" + "Last week: X") ----------
  // Bot couldn't help → a person replied → the customer confirmed. Times are moved to this / last week below.
  {
    id: "c-32", title: "Top-up showing the wrong amount", summary: "Customer's top-up showed less than they paid. Hoa found the fee line and fixed the balance.",
    customer: { email: "mai.ngo@example.com", knownAccount: true, productIds: ["p-topup"], accountId: "AC-10612" },
    productId: "p-topup", partnerId: "pt-bright", handledBy: "partner", escalation: null,
    entry: "product_chat", issueType: "payment", status: "solved",
    assigneeId: "a-hoa", appealId: null,
    createdAt: "2026-12-01T03:00:00Z", updatedAt: "2026-12-01T03:14:00Z",
    messages: [
      { id: "m-133", conversationId: "c-32", from: "customer", text: "My top-up shows less than I paid.", sentAt: "2026-12-01T03:00:00Z" },
      { id: "m-134", conversationId: "c-32", from: "bot", text: "Top-ups show the amount after fees. Balance → History lists each fee.", sentAt: "2026-12-01T03:01:00Z" },
      { id: "m-135", conversationId: "c-32", from: "customer", text: "That didn't help. I still need help.", sentAt: "2026-12-01T03:03:00Z" },
      { id: "m-136", conversationId: "c-32", from: "bot", text: "I've passed this to the team. They'll reply here.", sentAt: "2026-12-01T03:04:00Z" },
      { id: "m-137", conversationId: "c-32", from: "team", agentId: "a-hoa", text: "Hi Mai, a fee was taken twice by mistake. I've added it back: your balance is right now.", sentAt: "2026-12-01T03:10:00Z" },
      { id: "m-138", conversationId: "c-32", from: "customer", text: "I can see it now. Thanks!", sentAt: "2026-12-01T03:14:00Z" },
    ],
  },
  {
    id: "c-33", title: "Can't add a teammate to the ad account", summary: "Customer couldn't add a teammate. Mai sent the invite from the admin side.",
    customer: { email: "tien.dang@example.com", knownAccount: true, productIds: ["p-ads"], accountId: "AC-10634" },
    productId: "p-ads", partnerId: "pt-bright", handledBy: "partner", escalation: null,
    entry: "product_chat", issueType: "ad_account", status: "solved",
    assigneeId: "a-mai", appealId: null,
    createdAt: "2026-12-01T03:00:00Z", updatedAt: "2026-12-01T03:14:00Z",
    messages: [
      { id: "m-139", conversationId: "c-33", from: "customer", text: "I can't add my teammate to our ad account.", sentAt: "2026-12-01T03:00:00Z" },
      { id: "m-140", conversationId: "c-33", from: "bot", text: "Go to Ad account → Members → Invite, and enter their email.", sentAt: "2026-12-01T03:01:00Z" },
      { id: "m-141", conversationId: "c-33", from: "customer", text: "That didn't help. I still need help.", sentAt: "2026-12-01T03:03:00Z" },
      { id: "m-142", conversationId: "c-33", from: "bot", text: "I've passed this to the team. They'll reply here.", sentAt: "2026-12-01T03:04:00Z" },
      { id: "m-143", conversationId: "c-33", from: "team", agentId: "a-mai", text: "Hi Tien, the invite button was hidden for your role. I've sent the invite for you: your teammate has an email now.", sentAt: "2026-12-01T03:10:00Z" },
      { id: "m-144", conversationId: "c-33", from: "customer", text: "They're in. Thank you!", sentAt: "2026-12-01T03:14:00Z" },
    ],
  },
  {
    id: "c-34", title: "Need a copy of last month's invoice", summary: "Customer needed last month's invoice again. Hoa resent it.",
    customer: { email: "yen.phan@example.com", knownAccount: true, productIds: ["p-billing"], accountId: "AC-10655" },
    productId: "p-billing", partnerId: "pt-bright", handledBy: "partner", escalation: null,
    entry: "product_chat", issueType: "general", status: "solved",
    assigneeId: "a-hoa", appealId: null,
    createdAt: "2026-12-01T03:00:00Z", updatedAt: "2026-12-01T03:14:00Z",
    messages: [
      { id: "m-145", conversationId: "c-34", from: "customer", text: "I need last month's invoice again.", sentAt: "2026-12-01T03:00:00Z" },
      { id: "m-146", conversationId: "c-34", from: "bot", text: "You can download invoices in Billing → Invoices.", sentAt: "2026-12-01T03:01:00Z" },
      { id: "m-147", conversationId: "c-34", from: "customer", text: "That didn't help. I still need help.", sentAt: "2026-12-01T03:03:00Z" },
      { id: "m-148", conversationId: "c-34", from: "bot", text: "I've passed this to the team. They'll reply here.", sentAt: "2026-12-01T03:04:00Z" },
      { id: "m-149", conversationId: "c-34", from: "team", agentId: "a-hoa", text: "Hi Yen, I've sent last month's invoice to your email. It's also in Billing → Invoices.", sentAt: "2026-12-01T03:10:00Z" },
      { id: "m-150", conversationId: "c-34", from: "customer", text: "Got it, thanks.", sentAt: "2026-12-01T03:14:00Z" },
    ],
  },
  {
    id: "c-35", title: "Bank transfer top-up not showing", summary: "Customer's bank transfer top-up hadn't arrived. Mai matched the transfer and added it.",
    customer: { email: "long.vu@example.com", knownAccount: true, productIds: ["p-topup"], accountId: "AC-10671" },
    productId: "p-topup", partnerId: "pt-bright", handledBy: "partner", escalation: null,
    entry: "product_chat", issueType: "payment", status: "solved",
    assigneeId: "a-mai", appealId: null,
    createdAt: "2026-12-01T03:00:00Z", updatedAt: "2026-12-01T03:14:00Z",
    messages: [
      { id: "m-151", conversationId: "c-35", from: "customer", text: "My bank transfer top-up isn't in my balance.", sentAt: "2026-12-01T03:00:00Z" },
      { id: "m-152", conversationId: "c-35", from: "bot", text: "Bank transfers can take up to 1 working day.", sentAt: "2026-12-01T03:01:00Z" },
      { id: "m-153", conversationId: "c-35", from: "customer", text: "That didn't help. I still need help.", sentAt: "2026-12-01T03:03:00Z" },
      { id: "m-154", conversationId: "c-35", from: "bot", text: "I've passed this to the team. They'll reply here.", sentAt: "2026-12-01T03:04:00Z" },
      { id: "m-155", conversationId: "c-35", from: "team", agentId: "a-mai", text: "Hi Long, your transfer had the wrong reference, so I matched it by hand. It's in your balance now.", sentAt: "2026-12-01T03:10:00Z" },
      { id: "m-156", conversationId: "c-35", from: "customer", text: "Perfect, thanks!", sentAt: "2026-12-01T03:14:00Z" },
    ],
  },
  {
    id: "c-36", title: "How to rename an ad account", summary: "Customer asked how to rename their ad account. Hoa explained the steps.",
    customer: { email: "kim.tran@example.com", knownAccount: true, productIds: ["p-ads"], accountId: "AC-10688" },
    productId: "p-ads", partnerId: "pt-bright", handledBy: "partner", escalation: null,
    entry: "product_chat", issueType: "ad_account", status: "solved",
    assigneeId: "a-hoa", appealId: null,
    createdAt: "2026-12-01T03:00:00Z", updatedAt: "2026-12-01T03:14:00Z",
    messages: [
      { id: "m-157", conversationId: "c-36", from: "customer", text: "How do I change my ad account's name?", sentAt: "2026-12-01T03:00:00Z" },
      { id: "m-158", conversationId: "c-36", from: "bot", text: "Open Ad account → Settings → Name.", sentAt: "2026-12-01T03:01:00Z" },
      { id: "m-159", conversationId: "c-36", from: "customer", text: "That didn't help. I still need help.", sentAt: "2026-12-01T03:03:00Z" },
      { id: "m-160", conversationId: "c-36", from: "bot", text: "I've passed this to the team. They'll reply here.", sentAt: "2026-12-01T03:04:00Z" },
      { id: "m-161", conversationId: "c-36", from: "team", agentId: "a-hoa", text: "Hi Kim, the name field is under Ad account → Settings → General. Names can be changed once a month.", sentAt: "2026-12-01T03:10:00Z" },
      { id: "m-162", conversationId: "c-36", from: "customer", text: "Done, thanks.", sentAt: "2026-12-01T03:14:00Z" },
    ],
  },
  {
    id: "c-37", title: "Receipt for a card top-up", summary: "Customer needed a receipt for a card top-up. Mai sent it.",
    customer: { email: "hieu.le@example.com", knownAccount: true, productIds: ["p-billing"], accountId: "AC-10702" },
    productId: "p-billing", partnerId: "pt-bright", handledBy: "partner", escalation: null,
    entry: "product_chat", issueType: "general", status: "solved",
    assigneeId: "a-mai", appealId: null,
    createdAt: "2026-12-01T03:00:00Z", updatedAt: "2026-12-01T03:14:00Z",
    messages: [
      { id: "m-163", conversationId: "c-37", from: "customer", text: "I need a receipt for my card top-up.", sentAt: "2026-12-01T03:00:00Z" },
      { id: "m-164", conversationId: "c-37", from: "bot", text: "Receipts are in Balance → History: open the top-up and choose Receipt.", sentAt: "2026-12-01T03:01:00Z" },
      { id: "m-165", conversationId: "c-37", from: "customer", text: "That didn't help. I still need help.", sentAt: "2026-12-01T03:03:00Z" },
      { id: "m-166", conversationId: "c-37", from: "bot", text: "I've passed this to the team. They'll reply here.", sentAt: "2026-12-01T03:04:00Z" },
      { id: "m-167", conversationId: "c-37", from: "team", agentId: "a-mai", text: "Hi Hieu, I've sent the receipt to your email.", sentAt: "2026-12-01T03:10:00Z" },
      { id: "m-168", conversationId: "c-37", from: "customer", text: "Thanks!", sentAt: "2026-12-01T03:14:00Z" },
    ],
  },
  {
    id: "c-38", title: "Card top-up failed twice", summary: "Customer's card top-up failed twice. Hoa found the card limit and the customer topped up again.",
    customer: { email: "nga.bui@example.com", knownAccount: true, productIds: ["p-topup"], accountId: "AC-10719" },
    productId: "p-topup", partnerId: "pt-bright", handledBy: "partner", escalation: null,
    entry: "product_chat", issueType: "payment", status: "solved",
    assigneeId: "a-hoa", appealId: null,
    createdAt: "2026-12-01T03:00:00Z", updatedAt: "2026-12-01T03:14:00Z",
    messages: [
      { id: "m-169", conversationId: "c-38", from: "customer", text: "My card top-up failed twice.", sentAt: "2026-12-01T03:00:00Z" },
      { id: "m-170", conversationId: "c-38", from: "bot", text: "A failed top-up is often a card limit. Try a smaller amount or another card.", sentAt: "2026-12-01T03:01:00Z" },
      { id: "m-171", conversationId: "c-38", from: "customer", text: "That didn't help. I still need help.", sentAt: "2026-12-01T03:03:00Z" },
      { id: "m-172", conversationId: "c-38", from: "bot", text: "I've passed this to the team. They'll reply here.", sentAt: "2026-12-01T03:04:00Z" },
      { id: "m-173", conversationId: "c-38", from: "team", agentId: "a-hoa", text: "Hi Nga, your bank blocked it as an unusual payment. Once you approve it in your bank app, it'll go through.", sentAt: "2026-12-01T03:10:00Z" },
      { id: "m-174", conversationId: "c-38", from: "customer", text: "Approved it and it worked. Thanks!", sentAt: "2026-12-01T03:14:00Z" },
    ],
  },
  {
    id: "c-39", title: "How to copy a campaign", summary: "Customer asked how to copy a campaign in Ads Manager. Linh explained the steps.",
    customer: { email: "duy.ho@example.com", knownAccount: true, productIds: ["p-ads-manager"], accountId: "AC-20233" },
    productId: "p-ads-manager", partnerId: null, handledBy: "ecomdy", escalation: null,
    entry: "product_chat", issueType: "general", status: "solved",
    assigneeId: "a-linh", appealId: null,
    createdAt: "2026-12-01T03:00:00Z", updatedAt: "2026-12-01T03:14:00Z",
    messages: [
      { id: "m-175", conversationId: "c-39", from: "customer", text: "How do I copy a campaign?", sentAt: "2026-12-01T03:00:00Z" },
      { id: "m-176", conversationId: "c-39", from: "bot", text: "Open the campaign and choose More → Duplicate.", sentAt: "2026-12-01T03:01:00Z" },
      { id: "m-177", conversationId: "c-39", from: "customer", text: "That didn't help. I still need help.", sentAt: "2026-12-01T03:03:00Z" },
      { id: "m-178", conversationId: "c-39", from: "bot", text: "I've passed this to the team. They'll reply here.", sentAt: "2026-12-01T03:04:00Z" },
      { id: "m-179", conversationId: "c-39", from: "team", agentId: "a-linh", text: "Hi Duy, Duplicate is under the ⋯ menu on the campaign row. It copies the ads too.", sentAt: "2026-12-01T03:10:00Z" },
      { id: "m-180", conversationId: "c-39", from: "customer", text: "Found it, thanks.", sentAt: "2026-12-01T03:14:00Z" },
    ],
  },
  {
    id: "c-40", title: "Invoice sent to the wrong email", summary: "Customer's invoices went to an old email. Minh changed the billing email.",
    customer: { email: "trang.do@example.com", knownAccount: true, productIds: ["p-ecomdy-billing"], accountId: "AC-20247" },
    productId: "p-ecomdy-billing", partnerId: null, handledBy: "ecomdy", escalation: null,
    entry: "product_chat", issueType: "general", status: "solved",
    assigneeId: "a-minh", appealId: null,
    createdAt: "2026-12-01T03:00:00Z", updatedAt: "2026-12-01T03:14:00Z",
    messages: [
      { id: "m-181", conversationId: "c-40", from: "customer", text: "My invoices go to an old email.", sentAt: "2026-12-01T03:00:00Z" },
      { id: "m-182", conversationId: "c-40", from: "bot", text: "You can change the billing email in Billing → Details.", sentAt: "2026-12-01T03:01:00Z" },
      { id: "m-183", conversationId: "c-40", from: "customer", text: "That didn't help. I still need help.", sentAt: "2026-12-01T03:03:00Z" },
      { id: "m-184", conversationId: "c-40", from: "bot", text: "I've passed this to the team. They'll reply here.", sentAt: "2026-12-01T03:04:00Z" },
      { id: "m-185", conversationId: "c-40", from: "team", agentId: "a-minh", text: "Hi Trang, I've changed your billing email and resent this month's invoice.", sentAt: "2026-12-01T03:10:00Z" },
      { id: "m-186", conversationId: "c-40", from: "customer", text: "Thanks, got it.", sentAt: "2026-12-01T03:14:00Z" },
    ],
  },
  {
    id: "c-41", title: "Campaign report in the wrong currency", summary: "Customer's report showed USD instead of VND. Linh changed the report currency.",
    customer: { email: "phat.nguyen@example.com", knownAccount: true, productIds: ["p-media"], accountId: "AC-20259" },
    productId: "p-media", partnerId: null, handledBy: "ecomdy", escalation: null,
    entry: "product_chat", issueType: "general", status: "solved",
    assigneeId: "a-linh", appealId: null,
    createdAt: "2026-12-01T03:00:00Z", updatedAt: "2026-12-01T03:14:00Z",
    messages: [
      { id: "m-187", conversationId: "c-41", from: "customer", text: "My campaign report is in USD, not VND.", sentAt: "2026-12-01T03:00:00Z" },
      { id: "m-188", conversationId: "c-41", from: "bot", text: "Report currency follows your account settings.", sentAt: "2026-12-01T03:01:00Z" },
      { id: "m-189", conversationId: "c-41", from: "customer", text: "That didn't help. I still need help.", sentAt: "2026-12-01T03:03:00Z" },
      { id: "m-190", conversationId: "c-41", from: "bot", text: "I've passed this to the team. They'll reply here.", sentAt: "2026-12-01T03:04:00Z" },
      { id: "m-191", conversationId: "c-41", from: "team", agentId: "a-linh", text: "Hi Phat, I've set your reports to VND. Next week's report will use it.", sentAt: "2026-12-01T03:10:00Z" },
      { id: "m-192", conversationId: "c-41", from: "customer", text: "Great, thank you.", sentAt: "2026-12-01T03:14:00Z" },
    ],
  },
  {
    id: "c-42", title: "Card charged but payment failed", summary: "Customer was charged but the payment showed as failed. Minh confirmed the refund.",
    customer: { email: "ha.vo@example.com", knownAccount: true, productIds: ["p-ecomdy-billing"], accountId: "AC-20266" },
    productId: "p-ecomdy-billing", partnerId: null, handledBy: "ecomdy", escalation: null,
    entry: "product_chat", issueType: "payment", status: "solved",
    assigneeId: "a-minh", appealId: null,
    createdAt: "2026-12-01T03:00:00Z", updatedAt: "2026-12-01T03:14:00Z",
    messages: [
      { id: "m-193", conversationId: "c-42", from: "customer", text: "I was charged but it says the payment failed.", sentAt: "2026-12-01T03:00:00Z" },
      { id: "m-194", conversationId: "c-42", from: "bot", text: "A failed payment is usually refunded by the bank in 3–5 working days.", sentAt: "2026-12-01T03:01:00Z" },
      { id: "m-195", conversationId: "c-42", from: "customer", text: "That didn't help. I still need help.", sentAt: "2026-12-01T03:03:00Z" },
      { id: "m-196", conversationId: "c-42", from: "bot", text: "I've passed this to the team. They'll reply here.", sentAt: "2026-12-01T03:04:00Z" },
      { id: "m-197", conversationId: "c-42", from: "team", agentId: "a-minh", text: "Hi Ha, the payment never settled, so the bank has released it. You'll see it back in 3 working days.", sentAt: "2026-12-01T03:10:00Z" },
      { id: "m-198", conversationId: "c-42", from: "customer", text: "OK, thanks.", sentAt: "2026-12-01T03:14:00Z" },
    ],
  },
  {
    id: "c-43", title: "How to add a payment card", summary: "Customer asked how to add a card to their ad account. Linh explained the steps.",
    customer: { email: "quynh.lam@example.com", knownAccount: true, productIds: ["p-tta"], accountId: "AC-20278" },
    productId: "p-tta", partnerId: null, handledBy: "ecomdy", escalation: null,
    entry: "product_chat", issueType: "ad_account", status: "solved",
    assigneeId: "a-linh", appealId: null,
    createdAt: "2026-12-01T03:00:00Z", updatedAt: "2026-12-01T03:14:00Z",
    messages: [
      { id: "m-199", conversationId: "c-43", from: "customer", text: "How do I add a new card?", sentAt: "2026-12-01T03:00:00Z" },
      { id: "m-200", conversationId: "c-43", from: "bot", text: "Open Billing → Payment methods → Add card.", sentAt: "2026-12-01T03:01:00Z" },
      { id: "m-201", conversationId: "c-43", from: "customer", text: "That didn't help. I still need help.", sentAt: "2026-12-01T03:03:00Z" },
      { id: "m-202", conversationId: "c-43", from: "bot", text: "I've passed this to the team. They'll reply here.", sentAt: "2026-12-01T03:04:00Z" },
      { id: "m-203", conversationId: "c-43", from: "team", agentId: "a-linh", text: "Hi Quynh, Add card is under Billing → Payment methods. The new card can be set as default there.", sentAt: "2026-12-01T03:10:00Z" },
      { id: "m-204", conversationId: "c-43", from: "customer", text: "Done, thanks!", sentAt: "2026-12-01T03:14:00Z" },
    ],
  },
  {
    id: "c-44", title: "Top-up arrived late", summary: "Customer's top-up was late. Tuan confirmed it arrived.",
    customer: { email: "son.mai@example.com", knownAccount: true, productIds: ["p-nova-topup"], accountId: "AC-30115" },
    productId: "p-nova-topup", partnerId: "pt-nova", handledBy: "partner", escalation: null,
    entry: "product_chat", issueType: "payment", status: "solved",
    assigneeId: "a-tuan", appealId: null,
    createdAt: "2026-12-01T03:00:00Z", updatedAt: "2026-12-01T03:14:00Z",
    messages: [
      { id: "m-205", conversationId: "c-44", from: "customer", text: "My top-up from this morning isn't there.", sentAt: "2026-12-01T03:00:00Z" },
      { id: "m-206", conversationId: "c-44", from: "bot", text: "Card top-ups show straight away; bank transfers can take up to 1 working day.", sentAt: "2026-12-01T03:01:00Z" },
      { id: "m-207", conversationId: "c-44", from: "customer", text: "That didn't help. I still need help.", sentAt: "2026-12-01T03:03:00Z" },
      { id: "m-208", conversationId: "c-44", from: "bot", text: "I've passed this to the team. They'll reply here.", sentAt: "2026-12-01T03:04:00Z" },
      { id: "m-209", conversationId: "c-44", from: "team", agentId: "a-tuan", text: "Hi Son, it's in your balance now. The bank sent it a few hours late.", sentAt: "2026-12-01T03:10:00Z" },
      { id: "m-210", conversationId: "c-44", from: "customer", text: "Yes, I see it. Thanks!", sentAt: "2026-12-01T03:14:00Z" },
    ],
  },
  {
    id: "c-45", title: "Change company name on new invoices", summary: "Customer wanted a new company name on invoices. Vy updated it.",
    customer: { email: "khang.ly@example.com", knownAccount: true, productIds: ["p-nova-billing"], accountId: "AC-30128" },
    productId: "p-nova-billing", partnerId: "pt-nova", handledBy: "partner", escalation: null,
    entry: "product_chat", issueType: "general", status: "solved",
    assigneeId: "a-vy", appealId: null,
    createdAt: "2026-12-01T03:00:00Z", updatedAt: "2026-12-01T03:14:00Z",
    messages: [
      { id: "m-211", conversationId: "c-45", from: "customer", text: "Can you change the company name on my invoices?", sentAt: "2026-12-01T03:00:00Z" },
      { id: "m-212", conversationId: "c-45", from: "bot", text: "You can change billing details in Billing → Details.", sentAt: "2026-12-01T03:01:00Z" },
      { id: "m-213", conversationId: "c-45", from: "customer", text: "That didn't help. I still need help.", sentAt: "2026-12-01T03:03:00Z" },
      { id: "m-214", conversationId: "c-45", from: "bot", text: "I've passed this to the team. They'll reply here.", sentAt: "2026-12-01T03:04:00Z" },
      { id: "m-215", conversationId: "c-45", from: "team", agentId: "a-vy", text: "Hi Khang, I've updated the company name. All new invoices will show it.", sentAt: "2026-12-01T03:10:00Z" },
      { id: "m-216", conversationId: "c-45", from: "customer", text: "Thanks a lot.", sentAt: "2026-12-01T03:14:00Z" },
    ],
  },
];

export const blocks: AccountBlock[] = [
  {
    id: "b-1", productId: "p-ads", partnerId: "pt-bright", customerEmail: "chi.le@example.com", accountId: "AC-10357",
    reason: "Payment method did not match the account owner.",
    blockedBy: "ecomdy", blockedAt: "2026-12-05T10:00:00Z",
    appealDeadline: null, // TO CONFIRM
  },
  {
    id: "b-2", productId: "p-wl", partnerId: "pt-nova", customerEmail: "hai.do@example.com", accountId: "AC-10473",
    reason: "Invoice overdue by more than 14 days.",
    blockedBy: "partner", blockedAt: "2026-12-04T10:00:00Z",
    appealDeadline: "2026-12-18T10:00:00Z",
  },
  {
    id: "b-3", productId: "p-ads", partnerId: "pt-bright", customerEmail: "phuong.ly@example.com", accountId: "AC-10549",
    reason: "Ad spend didn't match the top-ups on the account (possible card fraud).",
    blockedBy: "partner", blockedByAgentId: "a-mai", blockedAt: "2026-12-02T02:00:00Z",
    appealDeadline: "2026-12-16T02:00:00Z",
  },
  // Ecomdy's own customer, blocked by Ecomdy (c-22 appeals it).
  {
    id: "b-4", productId: "p-ads-manager", partnerId: null, customerEmail: "hung.pham@example.com", accountId: "AC-20188",
    reason: "Ads broke the rules on misleading health claims.",
    blockedBy: "ecomdy", blockedByAgentId: "a-minh", blockedAt: "2026-12-02T03:00:00Z",
    appealDeadline: "2026-12-16T03:00:00Z",
  },
  // Not appealed yet: try the customer appeal form with these IDs (chat/engine.ts DEMO: b-5 gets unblocked, b-6 stays blocked).
  {
    id: "b-5", productId: "p-ads-manager", partnerId: null, customerEmail: "linh.cao@example.com", accountId: "AC-10820",
    reason: "A payment didn't match the account owner.",
    blockedBy: "ecomdy", blockedByAgentId: "a-minh", blockedAt: "2026-12-21T03:00:00Z",
    appealDeadline: null, // TO CONFIRM
  },
  {
    id: "b-6", productId: "p-ads-manager", partnerId: null, customerEmail: "dat.ngo@example.com", accountId: "AC-10835",
    reason: "Ads showed a product that isn't allowed.",
    blockedBy: "ecomdy", blockedByAgentId: "a-minh", blockedAt: "2026-12-22T03:00:00Z",
    appealDeadline: null, // TO CONFIRM
  },
];

export const appeals: Appeal[] = [
  {
    id: "ap-1", blockId: "b-1", conversationId: "c-5",
    explanation: "The card belongs to my company. I've attached the business registration.",
    proof: [{ id: "f-1", fileName: "business-registration.pdf", mimeType: "application/pdf", sizeBytes: 240_000, url: "#" }],
    status: "sent", decisionReason: null, decidedBy: null,
    sentAt: "2026-12-06T07:05:00Z", decidedAt: null,
  },
  {
    id: "ap-2", blockId: "b-2", conversationId: "c-9",
    explanation: "I paid the overdue invoice yesterday. Receipt attached.",
    proof: [{ id: "f-2", fileName: "receipt.png", mimeType: "image/png", sizeBytes: 180_000, url: "#" }],
    status: "sent", decisionReason: null, decidedBy: null,
    sentAt: "2026-12-06T11:05:00Z", decidedAt: null,
  },
  // b-3 (Brightway's block): first appeal kept blocked, second waiting for a decision.
  {
    id: "ap-3", blockId: "b-3", conversationId: "c-14",
    explanation: "The card is mine. Statement attached.",
    proof: [{ id: "f-3", fileName: "statement-screenshot.png", mimeType: "image/png", sizeBytes: 150_000, url: "#" }],
    status: "kept_blocked", decisionReason: "The statement doesn't show the card owner's name. Send a full statement with your name on it.",
    decidedBy: "a-hoa", sentAt: "2026-12-02T03:05:00Z", decidedAt: "2026-12-03T02:00:00Z",
  },
  {
    id: "ap-4", blockId: "b-3", conversationId: "c-13",
    explanation: "I'm the card owner. Here's my full November card statement with my name on it.",
    proof: [{ id: "f-4", fileName: "card-statement-nov.pdf", mimeType: "application/pdf", sizeBytes: 310_000, url: "#" }],
    status: "sent", decisionReason: null, decidedBy: null,
    sentAt: "2026-12-07T01:06:00Z", decidedAt: null,
  },
  {
    id: "ap-5", blockId: "b-4", conversationId: "c-22",
    explanation: "The ads were run by a former employee. I've removed their access and attached the proof.",
    proof: [{ id: "f-5", fileName: "access-removed.png", mimeType: "image/png", sizeBytes: 180_000, url: "#" }],
    status: "sent", decisionReason: null, decidedBy: null,
    sentAt: "2026-12-03T02:02:00Z", decidedAt: null,
  },
];

export const internalNotes: InternalNote[] = [
  { id: "n-1", conversationId: "c-3", agentId: "a-linh", text: "Asked our TikTok rep to speed up the review.", createdAt: "2026-12-04T03:04:00Z" },
  // Why the partner couldn't fix it before escalating (c-2, c-23, c-24, c-25).
  { id: "n-5", conversationId: "c-2", agentId: "a-hoa", text: "Refunds need billing access we don't have. Both charges settled, so Ecomdy billing has to refund one.", createdAt: "2026-12-06T09:07:00Z" },
  { id: "n-2", conversationId: "c-23", agentId: "a-mai", text: "We have no TikTok contact to ask about suspensions, and our admin shows no reason. Ecomdy can ask TikTok directly.", createdAt: "2026-12-03T02:07:00Z" },
  { id: "n-3", conversationId: "c-24", agentId: "a-vy", text: "Reissuing past invoices needs billing access we don't have: they're locked for us. New invoices are already fixed.", createdAt: "2026-12-03T02:08:00Z" },
  { id: "n-4", conversationId: "c-25", agentId: "a-tuan", text: "We can't see the payment provider's side: the payment shows as authorised but never settled. Ecomdy can check with the provider.", createdAt: "2026-12-03T02:07:00Z" },
  { id: "n-6", conversationId: "c-28", agentId: "a-hoa", text: "Refunds need billing access we don't have, and we can't resend one. Ecomdy billing has to send it again.", createdAt: "2026-11-18T03:07:00Z" },
  { id: "n-7", conversationId: "c-28", agentId: "a-linh", text: "Resent via the payment provider to the card ending 4821.", createdAt: "2026-11-18T03:11:00Z" },
];

// ---------- Admin answer library ----------

export const savedReplies: SavedReply[] = [
  { id: "sr-1", scope: { side: "partner", partnerId: "pt-bright" }, title: "Ask for bank statement", body: "Could you send a screenshot of the bank statement line for this payment? Then I can trace it.", issueType: "payment", updatedAt: "2026-12-01T08:00:00Z" },
  { id: "sr-2", scope: { side: "partner", partnerId: "pt-bright" }, title: "Top-up arrived", body: "Good news: your top-up is now in your balance. Anything else I can help with?", issueType: "payment", updatedAt: "2026-12-01T08:00:00Z" },
  { id: "sr-3", scope: { side: "partner", partnerId: "pt-nova" }, title: "Add a teammate", body: "Go to Ad accounts → Members → Invite, and enter their email.", issueType: "ad_account", updatedAt: "2026-12-02T08:00:00Z" },
  { id: "sr-5", scope: { side: "partner", partnerId: "pt-bright" }, title: "Invoice with tax number", body: "Add your company's tax number in Billing → Company details. New invoices will show it; I can reissue this one for you.", issueType: "general", updatedAt: "2026-12-02T08:00:00Z" },
  { id: "sr-6", scope: { side: "partner", partnerId: "pt-bright" }, title: "Ask for the ad account ID", body: "Could you send me the ad account ID? You'll find it in Ads account → Settings.", issueType: "ad_account", updatedAt: "2026-11-28T08:00:00Z" },
  { id: "sr-4", scope: { side: "ecomdy" }, title: "Review sped up", body: "I've asked TikTok to speed up the review. I'll update you here within 1 business day.", issueType: "ad_account", updatedAt: "2026-12-03T08:00:00Z" },
];

export const botAnswers: BotAnswer[] = [
  { id: "ba-1", scope: { side: "ecomdy" }, question: "How long does a top-up take?", alsoMatches: ["top-up not showing", "when will my money arrive"], answer: "Card, PayPal, Payoneer and Airwallex top-ups are added once the payment goes through. Transfers (Payoneer Ticket, PingPong, USDT) are added after our team checks them.", articleIds: ["art-1", "art-4"], issueType: "payment", active: true, timesUsed: 214, updatedAt: "2026-12-01T08:00:00Z" },
  { id: "ba-2", scope: { side: "ecomdy" }, question: "Why is my ad account under review?", alsoMatches: ["account in review", "can't spend yet"], answer: "TikTok reviews accounts and ads before they deliver. A review can take up to 24 hours, and ads don't run until it's done.", articleIds: ["art-2"], issueType: "ad_account", active: true, timesUsed: 96, updatedAt: "2026-11-30T08:00:00Z" },
  { id: "ba-3", scope: { side: "partner", partnerId: "pt-bright" }, question: "What are your support hours?", alsoMatches: ["when are you open"], answer: "Our team replies Monday to Friday, 9:00 to 17:00.", articleIds: [], issueType: "general", active: false, timesUsed: 12, updatedAt: "2026-11-25T08:00:00Z" },
  // Brightway's own chatbot answers (dates set relative to now at the bottom).
  { id: "ba-5", scope: { side: "partner", partnerId: "pt-bright" }, productId: "p-topup", question: "My bank transfer top-up isn't showing", alsoMatches: ["transfer missing", "money not in balance"], answer: "Bank transfers take 1–2 working days. Check you added the payment reference, then look in Balance → History.", articleIds: [], issueType: "payment", active: true, timesUsed: 58, updatedAt: "2026-11-20T08:00:00Z" },
  { id: "ba-6", scope: { side: "partner", partnerId: "pt-bright" }, productId: "p-billing", question: "How do I download an invoice?", alsoMatches: ["get my invoice", "receipt"], answer: "Go to Billing → Invoices and click Download next to the month you need.", articleIds: [], issueType: "general", active: true, timesUsed: 41, updatedAt: "2026-11-18T08:00:00Z" },
  { id: "ba-7", scope: { side: "partner", partnerId: "pt-bright" }, productId: "p-ads", question: "How do I rename my ad account?", alsoMatches: ["change account name"], answer: "Go to Ads account → Settings, click the name, type the new one and save.", articleIds: [], issueType: "ad_account", active: true, timesUsed: 3, updatedAt: "2026-10-10T08:00:00Z" },
  { id: "ba-8", scope: { side: "partner", partnerId: "pt-bright" }, productId: "p-topup", fromConversationId: "c-1", question: "My top-up isn't showing", alsoMatches: [], answer: "Your top-up may already be in your balance. Check Balance → History; if it's not there after 1 working day, reply here and we'll trace it.", articleIds: [], issueType: "payment", active: true, timesUsed: 9, updatedAt: "2026-12-05T02:10:00Z" },
  // Shared by the dev team: facts, read only for partners ("Technical answers").
  { id: "ba-9", scope: { side: "ecomdy" }, technical: true, question: "Can I change my ad account's time zone?", alsoMatches: ["wrong time zone"], answer: "No. The time zone is fixed when the ad account is created. To use another time zone, open a new ad account.", articleIds: [], issueType: "ad_account", active: true, timesUsed: 33, updatedAt: "2026-11-28T08:00:00Z" },
];

/** Questions customers keep asking. Items with botAnswerId null are gaps to fill. */
export const mostAsked: MostAskedItem[] = [
  { id: "ma-1", scope: { side: "ecomdy" }, question: "How long does a top-up take?", issueType: "payment", productId: "p-wl", timesAsked: 214, lastAskedAt: "2026-12-07T01:10:00Z", botAnswerId: "ba-1" },
  { id: "ma-2", scope: { side: "partner", partnerId: "pt-bright" }, question: "I was charged twice", issueType: "payment", productId: "p-billing", timesAsked: 37, timesThisWeek: 8, lastAskedAt: "2026-12-06T09:00:00Z", botAnswerId: null },
  { id: "ma-3", scope: { side: "partner", partnerId: "pt-nova" }, question: "How do I add a teammate to my ad account?", issueType: "ad_account", productId: "p-wl", timesAsked: 29, lastAskedAt: "2026-12-07T00:30:00Z", botAnswerId: null },
  // Brightway's customers. timesAsked = this month; timesThisWeek = the last 7 days (dates set relative to now below).
  { id: "ma-5", scope: { side: "partner", partnerId: "pt-bright" }, question: "My bank transfer top-up isn't showing", issueType: "payment", productId: "p-topup", timesAsked: 58, timesThisWeek: 14, lastAskedAt: "2026-12-07T01:00:00Z", botAnswerId: "ba-5" },
  { id: "ma-6", scope: { side: "partner", partnerId: "pt-bright" }, question: "How do I download an invoice?", issueType: "general", productId: "p-billing", timesAsked: 41, timesThisWeek: 9, lastAskedAt: "2026-12-07T01:00:00Z", botAnswerId: "ba-6" },
  { id: "ma-7", scope: { side: "partner", partnerId: "pt-bright" }, question: "Invoice without our tax number", issueType: "general", productId: "p-billing", timesAsked: 18, timesThisWeek: 6, lastAskedAt: "2026-12-07T01:00:00Z", botAnswerId: null },
  { id: "ma-8", scope: { side: "partner", partnerId: "pt-bright" }, question: "Ads stopped after a card payment", issueType: "ad_account", productId: "p-ads", timesAsked: 15, timesThisWeek: 5, lastAskedAt: "2026-12-07T01:00:00Z", botAnswerId: null },
  // Answered by the technical answer ba-9 ("Can I change my ad account's time zone?"), so not a gap.
  { id: "ma-9", scope: { side: "partner", partnerId: "pt-bright" }, question: "Change the ad account time zone", issueType: "ad_account", productId: "p-ads", timesAsked: 7, timesThisWeek: 3, lastAskedAt: "2026-12-07T01:00:00Z", botAnswerId: "ba-9" },
  { id: "ma-10", scope: { side: "partner", partnerId: "pt-bright" }, question: "My top-up isn't showing", issueType: "payment", productId: "p-topup", timesAsked: 9, timesThisWeek: 0, lastAskedAt: "2026-12-01T01:00:00Z", botAnswerId: "ba-8" },
  { id: "ma-4", scope: { side: "ecomdy" }, question: "Why is my ad account under review?", issueType: "ad_account", productId: "p-tta", timesAsked: 96, lastAskedAt: "2026-12-04T03:00:00Z", botAnswerId: "ba-2" },
  // Ecomdy's own customers: questions the chatbot couldn't answer this week (Ecomdy's Answer library banner).
  { id: "ma-11", scope: { side: "ecomdy" }, question: "How do I export an Ads Manager report?", issueType: "general", productId: "p-ads-manager", timesAsked: 12, timesThisWeek: 5, lastAskedAt: "2026-12-07T02:00:00Z", botAnswerId: null },
  { id: "ma-12", scope: { side: "ecomdy" }, question: "Can I change my Ecomdy Media plan mid-month?", issueType: "general", productId: "p-media", timesAsked: 8, timesThisWeek: 3, lastAskedAt: "2026-12-07T03:00:00Z", botAnswerId: null },
];

/** Proposed defaults (TO CONFIRM). Ecomdy's apply to its own customers and escalated ones. */
const defaultTargets = (scope: ReplyTimeTarget["scope"]): ReplyTimeTarget[] => [
  { scope, issueType: "payment", businessHours: 4 },
  { scope, issueType: "ad_account", businessHours: 8 },
  { scope, issueType: "general", businessHours: 8 },
  { scope, issueType: "pre_sales", businessHours: 8 },
  { scope, issueType: "account_blocked", businessHours: 24 },
];
export const replyTimeTargets: ReplyTimeTarget[] = [
  ...defaultTargets({ side: "ecomdy" }),
  ...defaultTargets({ side: "partner", partnerId: "pt-bright" }),
  ...defaultTargets({ side: "partner", partnerId: "pt-nova" }),
];

// ---------- Times relative to now ----------
// Open requests are moved so their reply-due badges look the same on any day you open the app
// (e.g. c-10 is always ~3 working hours late, never days). Everything in a request moves together,
// so the chat order and gaps stay the same. Recomputed on every page load.

/** Working hours for the reply clock: same as the fake api's (Mon–Fri 9:00–17:00, UTC+7, TO CONFIRM). */
const WORK = { startHour: 9, endHour: 17, utcOffsetHours: 7 };

/** The moment that is `hours` working hours before now. */
function businessHoursAgo(hours: number, now: Date = new Date()): Date {
  const shift = WORK.utcOffsetHours * 3600_000;
  let t = new Date(now.getTime() + shift); // "local" time via UTC fields
  let left = hours * 60;
  const at = (d: Date, h: number) => { const x = new Date(d); x.setUTCHours(h, 0, 0, 0); return x; };
  const isWeekend = (d: Date) => d.getUTCDay() === 0 || d.getUTCDay() === 6;
  while (left > 0) {
    if (isWeekend(t) || t <= at(t, WORK.startHour)) { t = at(new Date(t.getTime() - 86400_000), WORK.endHour); continue; }
    if (t > at(t, WORK.endHour)) t = at(t, WORK.endHour);
    const used = Math.min((t.getTime() - at(t, WORK.startHour).getTime()) / 60000, left);
    t = new Date(t.getTime() - used * 60000);
    left -= used;
  }
  return new Date(t.getTime() - shift);
}

/** Moves every time in one request (messages, notes, escalation, appeal) so `anchor` lands at `to`. */
function moveRequest(id: ID, anchor: "lastCustomer" | "escalation" | "updated", to: Date) {
  const c = conversations.find((x) => x.id === id);
  if (!c) return;
  const from =
    anchor === "escalation" && c.escalation ? c.escalation.at
    : anchor === "lastCustomer" ? [...c.messages].reverse().find((m) => m.from === "customer")?.sentAt ?? c.createdAt
    : c.updatedAt;
  const delta = to.getTime() - new Date(from).getTime();
  const move = (iso: string) => new Date(new Date(iso).getTime() + delta).toISOString();
  c.createdAt = move(c.createdAt);
  c.updatedAt = move(c.updatedAt);
  c.messages.forEach((m) => { m.sentAt = move(m.sentAt); });
  if (c.escalation) c.escalation.at = move(c.escalation.at);
  appeals.filter((a) => a.conversationId === id).forEach((a) => {
    a.sentAt = move(a.sentAt);
    if (a.decidedAt) a.decidedAt = move(a.decidedAt);
  });
  internalNotes.filter((n) => n.conversationId === id).forEach((n) => { n.createdAt = move(n.createdAt); });
}

// Brightway's open work (targets: payment 4 h, ad account / general 8 h, appeals 24 h). Auto-escalate after 8 h late.
moveRequest("c-10", "lastCustomer", businessHoursAgo(4 + 3));  // Open, ~3 h late
moveRequest("c-12", "lastCustomer", businessHoursAgo(8 + 2));  // In progress, ~2 h late
moveRequest("c-11", "lastCustomer", businessHoursAgo(3));      // Open, due in ~5 h
moveRequest("c-8", "lastCustomer", businessHoursAgo(1));            // Customer wrote 1 h ago: due soon, not late
moveRequest("c-2", "escalation", businessHoursAgo(2));         // Escalated 2 h ago: due soon, not late
moveRequest("c-6", "updated", businessHoursAgo(2));            // Asked for info 2 h ago (clock paused)
moveRequest("c-13", "lastCustomer", businessHoursAgo(6));
moveRequest("c-15", "lastCustomer", businessHoursAgo(8 + 10));

// Ecomdy's own work (Ecomdy targets: payment 4 h, ad account / general / before buying 8 h).
moveRequest("c-16", "lastCustomer", businessHoursAgo(8 + 2));  // Open, ~2 h late
moveRequest("c-17", "lastCustomer", businessHoursAgo(2));      // Open (website), due in ~6 h
moveRequest("c-18", "lastCustomer", businessHoursAgo(3));      // Linh, due in ~5 h
moveRequest("c-19", "lastCustomer", businessHoursAgo(1));      // Minh, due in ~3 h
moveRequest("c-20", "updated", businessHoursAgo(2));           // Linh asked 2 h ago (clock paused)
moveRequest("c-21", "updated", businessHoursAgo(20));          // Solved a few days ago
moveRequest("c-22", "lastCustomer", businessHoursAgo(4));      // Appeal (Ecomdy Appeals, later)
moveRequest("c-3", "updated", businessHoursAgo(6));            // Linh replied, waiting to hear back
moveRequest("c-29", "lastCustomer", businessHoursAgo(0.5));    // Urgent, Open, due in ~30m
moveRequest("c-30", "lastCustomer", businessHoursAgo(2));      // Urgent, Minh replied, ~1h late
moveRequest("c-31", "lastCustomer", businessHoursAgo(1));      // Low, Open, due in ~23h

// Escalated to Ecomdy. Ecomdy's reply clock starts when it was escalated (targets: payment 4 h, ad account / general 8 h).
moveRequest("c-23", "escalation", businessHoursAgo(3));        // Brightway, escalated 3 h ago: Ecomdy due in ~5 h
moveRequest("c-24", "escalation", businessHoursAgo(7));        // Nova, escalated 7 h ago: Ecomdy due in ~1 h
moveRequest("c-25", "escalation", businessHoursAgo(6));        // Nova, escalated 6 h ago: Ecomdy ~2 h late

/** Auto-escalated: the customer waited past the team's target + 1 working day, then it went to Ecomdy. */
function autoEscalated(id: ID, teamTargetHours: number, lateHours: number, escalatedHoursAgo: number) {
  const c = conversations.find((x) => x.id === id);
  if (!c?.escalation) return;
  moveRequest(id, "lastCustomer", businessHoursAgo(escalatedHoursAgo + teamTargetHours + lateHours));
  c.escalation.at = businessHoursAgo(escalatedHoursAgo).toISOString();
}
autoEscalated("c-26", 8, 8.5, 2);   // Brightway: 8.5 h past its 8 h target, escalated 2 h ago: Ecomdy due in ~6 h
autoEscalated("c-27", 4, 9, 1);     // Nova: 9 h past its 4 h target, escalated 1 h ago: Ecomdy due in ~3 h // Open, ~10 h late: over the 8 h limit, auto-escalated      // Appeal, decide by in ~18 h

// Solved requests: this week (between Monday 00:00 and now, UTC+7) and last week, so "Solved this week" and
// "Last week: X" on the admin Overview are never 0 on any day. Brightway: 3 + 4. Ecomdy: 2 + 3. Nova: 1 + 1.
/** Monday 00:00 of this week on the working clock (UTC+7). */
function weekStart(now: Date = new Date()): Date {
  const shift = WORK.utcOffsetHours * 3600_000;
  const local = new Date(now.getTime() + shift);
  const weekday = (local.getUTCDay() + 6) % 7; // 0 = Monday
  local.setUTCHours(0, 0, 0, 0);
  return new Date(local.getTime() - weekday * 86400_000 - shift);
}
/** Solved this week: `share` of the way from Monday 00:00 to now (0–1). */
function solvedThisWeek(id: ID, share: number) {
  const start = weekStart().getTime();
  moveRequest(id, "updated", new Date(start + (Date.now() - start) * share));
}
/** Solved last week: `daysBefore` (1–7) days before this Monday, at 10:00. */
function solvedLastWeek(id: ID, daysBefore: number) {
  moveRequest(id, "updated", new Date(weekStart().getTime() - daysBefore * 86400_000 + 10 * 3600_000));
}
solvedThisWeek("c-32", 0.3);
solvedThisWeek("c-33", 0.55);
solvedThisWeek("c-34", 0.8);
solvedLastWeek("c-35", 2);
solvedLastWeek("c-36", 3);
solvedLastWeek("c-37", 4);
solvedLastWeek("c-38", 6);
solvedThisWeek("c-39", 0.4);
solvedThisWeek("c-40", 0.7);
solvedLastWeek("c-41", 2);
solvedLastWeek("c-42", 3);
solvedLastWeek("c-43", 5);
solvedThisWeek("c-44", 0.5);
solvedLastWeek("c-45", 4);

// Answer library: "last used" and "last asked" stay fresh on any day (ba-7 and ba-3 are the old ones).
const daysAgo = (days: number) => new Date(Date.now() - days * 86400_000).toISOString();
const lastUsed: Record<ID, number> = { "ba-1": 0, "ba-2": 1, "ba-3": 45, "ba-5": 0, "ba-6": 2, "ba-7": 38, "ba-8": 6, "ba-9": 3 };
botAnswers.forEach((b) => { if (b.id in lastUsed) b.lastUsedAt = daysAgo(lastUsed[b.id]); });
mostAsked.forEach((m) => { if (m.scope.side === "partner") m.lastAskedAt = daysAgo(m.timesThisWeek ? 0 : 6); });

// Accounts: when each person last signed in (Lan never has).
const signedInDaysAgo: Record<ID, number> = { "a-linh": 0, "a-minh": 1, "a-hoa": 0, "a-mai": 2, "a-tuan": 1, "a-vy": 5 };
agents.forEach((a) => { if (a.id in signedInDaysAgo) a.lastSignInAt = daysAgo(signedInDaysAgo[a.id]); });
