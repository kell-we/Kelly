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
  { id: "p-tta", name: "TikTok Ads agency account" },
];

/** Two made-up white-label partners, so the privacy rule can be tested. */
export const partners: Partner[] = [
  { id: "pt-bright", name: "Brightway Ads", productIds: ["p-wl"] },
  { id: "pt-nova", name: "Nova Growth", productIds: ["p-wl"] },
];

export const agents: Agent[] = [
  { id: "a-linh", firstName: "Linh", team: "ecomdy", partnerId: null },
  { id: "a-minh", firstName: "Minh", team: "ecomdy", partnerId: null },
  { id: "a-hoa", firstName: "Hoa", team: "partner", partnerId: "pt-bright" },
  { id: "a-tuan", firstName: "Tuan", team: "partner", partnerId: "pt-nova" },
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
      "Use the same steps to give **yourself** access if you can't open the ad account after connecting it.",
      "## Which role to choose",
      "- **Admin**: full control of the ad account. This is the usual choice for yourself.\n- **Operator**: can create and run campaigns. Good for someone who manages your ads day to day.\n- **Analyst**: can only view results. Good for someone who reports on performance.",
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
    summary: "Start an appeal from the block notice, explain what happened and attach proof. We tell you the decision in the chat, and by email.",
    body: md(
      "An appeal asks for a block to be looked at again. If you believe your account was blocked by mistake, or you've fixed the problem, an appeal is how you get it reviewed. Helping with appeals is part of Ecomdy's agency ad account service: our team and your Account Manager handle it with you.",
      "## Before you appeal",
      "1. **Read the reason** in the block notice. Your appeal should answer that reason directly.\n2. **Fix what you can.** If an ad broke a rule, change or remove it first, so your appeal can show the fix.\n3. **Gather your proof** (see below).",
      "## Send an appeal",
      "1. Open the block notice on your account.\n2. Click **Appeal**, or chat with us and say you want to appeal.\n3. Explain what happened, in your own words. Short and factual is best: what the ad or product was, and why you believe the block is wrong or what you've changed.\n4. Attach your proof.\n5. Send it.",
      "## Good proof",
      "- Screenshots of the ad **before and after** you fixed it\n- Proof you're **allowed to sell** the product or use the brand: a licence, an authorisation letter or a trademark registration\n- **Invoices** from your supplier showing the products are genuine\n- **Receipts** that match your payments, if the block is about payments",
      "Clear, readable files help: make sure names, dates and amounts can be read.",
      "## What happens next",
      "![Three steps: 1, you send your appeal, answering the block reason with proof. 2, our team checks it and asks in the chat if more is needed. 3, you get the answer in the same chat, and by email if you have left.](figure:appeal-steps \"From appeal to answer.\")",
      "Our team checks your appeal and replies **in the same chat**. If you've left the chat, you also get the answer **by email**. If we need more information, we'll ask you there.",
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
      "![Service fee plus gate fee equals total fee.](figure:pricing-sum \"How the total fee is made up.\")",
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

const known = { email: "an.nguyen@example.com", knownAccount: true, productIds: ["p-wl"] };

export const conversations: Conversation[] = [
  // Solved by the bot (A6)
  {
    id: "c-1", customer: known, productId: "p-wl", partnerId: "pt-bright", handledBy: "partner", escalation: null, entry: "product_chat",
    issueType: "payment", status: "solved", assigneeId: null, appealId: null,
    createdAt: "2026-12-05T02:00:00Z", updatedAt: "2026-12-05T02:03:00Z",
    messages: [
      { id: "m-1", conversationId: "c-1", from: "customer", text: "My top-up isn't showing.", sentAt: "2026-12-05T02:00:00Z" },
      { id: "m-2", conversationId: "c-1", from: "bot", text: "Bank transfers can take up to 1 business day. This article shows how to check:", articleIds: ["art-1"], sentAt: "2026-12-05T02:00:05Z" },
      { id: "m-3", conversationId: "c-1", from: "customer", text: "Found it, thanks!", sentAt: "2026-12-05T02:03:00Z" },
    ],
  },
  // Bot couldn't help (A7); Brightway's admin escalated it to Ecomdy. Shows in Ecomdy's Escalated tab.
  {
    id: "c-2", customer: known, productId: "p-wl", partnerId: "pt-bright", handledBy: "ecomdy",
    escalation: { state: "escalated", note: "Double charge on one top-up: needs Ecomdy billing to check.", agentId: "a-hoa", at: "2026-12-06T09:30:00Z" },
    entry: "product_chat",
    issueType: "payment", status: "waiting_for_team", assigneeId: null, appealId: null,
    createdAt: "2026-12-06T09:00:00Z", updatedAt: "2026-12-06T09:01:00Z",
    messages: [
      { id: "m-4", conversationId: "c-2", from: "customer", text: "I was charged twice for the same top-up.", sentAt: "2026-12-06T09:00:00Z" },
      { id: "m-5", conversationId: "c-2", from: "bot", text: "I can't answer this right now. Your question is saved and the team will reply here.", sentAt: "2026-12-06T09:00:05Z" },
    ],
  },
  // A person replied (A8)
  {
    id: "c-3", customer: { email: "binh.tran@example.com", knownAccount: true, productIds: ["p-tta"] },
    productId: "p-tta", partnerId: null, handledBy: "ecomdy", escalation: null,
    entry: "product_chat", issueType: "ad_account", status: "team_replied",
    assigneeId: "a-linh", appealId: null,
    createdAt: "2026-12-04T03:00:00Z", updatedAt: "2026-12-04T05:10:00Z",
    messages: [
      { id: "m-6", conversationId: "c-3", from: "customer", text: "My ad account has been in review for 3 days.", sentAt: "2026-12-04T03:00:00Z" },
      { id: "m-7", conversationId: "c-3", from: "bot", text: "I've passed this to the team. They'll reply here.", sentAt: "2026-12-04T03:00:05Z" },
      { id: "m-8", conversationId: "c-3", from: "team", agentId: "a-linh", text: "Hi Binh, I've asked TikTok to speed up the review. I'll update you here by tomorrow.", sentAt: "2026-12-04T05:10:00Z" },
    ],
  },
  // Pre-sales question from the website, unknown email
  {
    id: "c-4", customer: { email: "new.shop@example.com", knownAccount: false, productIds: [] },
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
    id: "c-5", customer: { email: "chi.le@example.com", knownAccount: true, productIds: ["p-wl"] },
    productId: "p-wl", partnerId: "pt-bright", handledBy: "ecomdy", escalation: null,
    entry: "product_chat", issueType: "account_blocked", status: "waiting_for_team",
    assigneeId: null, appealId: "ap-1",
    createdAt: "2026-12-06T07:00:00Z", updatedAt: "2026-12-06T07:05:00Z",
    messages: [
      { id: "m-11", conversationId: "c-5", from: "customer", text: "My account was blocked. I'd like to appeal.", sentAt: "2026-12-06T07:00:00Z" },
      { id: "m-12", conversationId: "c-5", from: "bot", text: "Your appeal is sent. The team will reply here.", sentAt: "2026-12-06T07:05:00Z" },
    ],
  },
  // Team asked for more info → waiting for the customer (reply-time clock paused).
  {
    id: "c-6", customer: { email: "dung.pham@example.com", knownAccount: true, productIds: ["p-wl"] },
    productId: "p-wl", partnerId: "pt-bright", handledBy: "partner", escalation: null,
    entry: "product_chat", issueType: "payment", status: "waiting_for_customer",
    assigneeId: "a-hoa", appealId: null,
    createdAt: "2026-12-06T02:00:00Z", updatedAt: "2026-12-06T03:00:00Z",
    messages: [
      { id: "m-13", conversationId: "c-6", from: "customer", text: "My card top-up failed but money left my bank.", sentAt: "2026-12-06T02:00:00Z" },
      { id: "m-14", conversationId: "c-6", from: "bot", text: "I've passed this to the team. They'll reply here.", sentAt: "2026-12-06T02:00:05Z" },
      { id: "m-15", conversationId: "c-6", from: "team", agentId: "a-hoa", text: "Could you send a screenshot of the bank statement line? Then I can trace it.", sentAt: "2026-12-06T03:00:00Z" },
    ],
  },
  // Another partner's customer. Brightway must NOT see this one.
  {
    id: "c-7", customer: { email: "em.vo@example.com", knownAccount: true, productIds: ["p-wl"] },
    productId: "p-wl", partnerId: "pt-nova", handledBy: "partner", escalation: null,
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
    id: "c-8", customer: { email: "giang.ho@example.com", knownAccount: true, productIds: ["p-wl"] },
    productId: "p-wl", partnerId: "pt-bright", handledBy: "partner",
    escalation: { state: "sent_back", note: "Not a billing problem: the customer needs to re-verify their card in your portal.", agentId: "a-minh", at: "2026-12-06T10:00:00Z" },
    entry: "product_chat", issueType: "payment", status: "waiting_for_team",
    assigneeId: "a-hoa", appealId: null,
    createdAt: "2026-12-05T08:00:00Z", updatedAt: "2026-12-06T10:00:00Z",
    messages: [
      { id: "m-18", conversationId: "c-8", from: "customer", text: "Every card top-up gets declined.", sentAt: "2026-12-05T08:00:00Z" },
      { id: "m-19", conversationId: "c-8", from: "bot", text: "I've passed this to the team. They'll reply here.", sentAt: "2026-12-05T08:00:05Z" },
    ],
  },
  // Appeal of a block the PARTNER placed, so the partner decides (partner Appeals tab).
  {
    id: "c-9", customer: { email: "hai.do@example.com", knownAccount: true, productIds: ["p-wl"] },
    productId: "p-wl", partnerId: "pt-nova", handledBy: "partner", escalation: null,
    entry: "product_chat", issueType: "account_blocked", status: "waiting_for_team",
    assigneeId: null, appealId: "ap-2",
    createdAt: "2026-12-06T11:00:00Z", updatedAt: "2026-12-06T11:05:00Z",
    messages: [
      { id: "m-20", conversationId: "c-9", from: "customer", text: "I paid the overdue invoice. Please unblock my account.", sentAt: "2026-12-06T11:00:00Z" },
      { id: "m-21", conversationId: "c-9", from: "bot", text: "Your appeal is sent. The team will reply here.", sentAt: "2026-12-06T11:05:00Z" },
    ],
  },
];

export const blocks: AccountBlock[] = [
  {
    id: "b-1", productId: "p-wl", partnerId: "pt-bright", customerEmail: "chi.le@example.com",
    reason: "Payment method did not match the account owner.",
    blockedBy: "ecomdy", blockedAt: "2026-12-05T10:00:00Z",
    appealDeadline: null, // TO CONFIRM
  },
  {
    id: "b-2", productId: "p-wl", partnerId: "pt-nova", customerEmail: "hai.do@example.com",
    reason: "Invoice overdue by more than 14 days.",
    blockedBy: "partner", blockedAt: "2026-12-04T10:00:00Z",
    appealDeadline: "2026-12-18T10:00:00Z",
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
];

export const internalNotes: InternalNote[] = [
  { id: "n-1", conversationId: "c-3", agentId: "a-linh", text: "Escalated to TikTok rep on 4 Dec.", createdAt: "2026-12-04T05:12:00Z" },
];

// ---------- Admin answer library ----------

export const savedReplies: SavedReply[] = [
  { id: "sr-1", scope: { side: "partner", partnerId: "pt-bright" }, title: "Ask for bank statement", body: "Could you send a screenshot of the bank statement line for this payment? Then I can trace it.", issueType: "payment", updatedAt: "2026-12-01T08:00:00Z" },
  { id: "sr-2", scope: { side: "partner", partnerId: "pt-bright" }, title: "Top-up arrived", body: "Good news: your top-up is now in your balance. Anything else I can help with?", issueType: "payment", updatedAt: "2026-12-01T08:00:00Z" },
  { id: "sr-3", scope: { side: "partner", partnerId: "pt-nova" }, title: "Add a teammate", body: "Go to Ad accounts → Members → Invite, and enter their email.", issueType: "ad_account", updatedAt: "2026-12-02T08:00:00Z" },
  { id: "sr-4", scope: { side: "ecomdy" }, title: "Review sped up", body: "I've asked TikTok to speed up the review. I'll update you here within 1 business day.", issueType: "ad_account", updatedAt: "2026-12-03T08:00:00Z" },
];

export const botAnswers: BotAnswer[] = [
  { id: "ba-1", scope: { side: "ecomdy" }, question: "How long does a top-up take?", alsoMatches: ["top-up not showing", "when will my money arrive"], answer: "Card, PayPal, Payoneer and Airwallex top-ups are added once the payment goes through. Transfers (Payoneer Ticket, PingPong, USDT) are added after our team checks them.", articleIds: ["art-1", "art-4"], issueType: "payment", active: true, timesUsed: 214, updatedAt: "2026-12-01T08:00:00Z" },
  { id: "ba-2", scope: { side: "ecomdy" }, question: "Why is my ad account under review?", alsoMatches: ["account in review", "can't spend yet"], answer: "TikTok reviews accounts and ads before they deliver. A review can take up to 24 hours, and ads don't run until it's done.", articleIds: ["art-2"], issueType: "ad_account", active: true, timesUsed: 96, updatedAt: "2026-11-30T08:00:00Z" },
  { id: "ba-3", scope: { side: "partner", partnerId: "pt-bright" }, question: "What are your support hours?", alsoMatches: ["when are you open"], answer: "Our team replies Monday to Friday, 9:00 to 17:00.", articleIds: [], issueType: "general", active: false, timesUsed: 12, updatedAt: "2026-11-25T08:00:00Z" },
];

/** Questions customers keep asking. Items with botAnswerId null are gaps to fill. */
export const mostAsked: MostAskedItem[] = [
  { id: "ma-1", scope: { side: "ecomdy" }, question: "How long does a top-up take?", issueType: "payment", productId: "p-wl", timesAsked: 214, lastAskedAt: "2026-12-07T01:10:00Z", botAnswerId: "ba-1" },
  { id: "ma-2", scope: { side: "partner", partnerId: "pt-bright" }, question: "I was charged twice", issueType: "payment", productId: "p-wl", timesAsked: 37, lastAskedAt: "2026-12-06T09:00:00Z", botAnswerId: null },
  { id: "ma-3", scope: { side: "partner", partnerId: "pt-nova" }, question: "How do I add a teammate to my ad account?", issueType: "ad_account", productId: "p-wl", timesAsked: 29, lastAskedAt: "2026-12-07T00:30:00Z", botAnswerId: null },
  { id: "ma-4", scope: { side: "ecomdy" }, question: "Why is my ad account under review?", issueType: "ad_account", productId: "p-tta", timesAsked: 96, lastAskedAt: "2026-12-04T03:00:00Z", botAnswerId: "ba-2" },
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
