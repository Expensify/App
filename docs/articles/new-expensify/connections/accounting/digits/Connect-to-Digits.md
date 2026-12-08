---
title: Connect to Digits
description: Learn how to connect Digits to Expensify by signing in to Digits and authorizing your company, and how to reconnect or disconnect the integration.
keywords: [New Expensify, Digits integration, connect Digits, Digits sign in, Digits company, Digits entity, reuse Digits connection, Digits authentication error, disconnect Digits, USD workspace, workspace admin]
internalScope: Audience is workspace admins connecting Digits as an accounting integration. Covers connecting Digits, authorizing a Digits company, reusing a Digits connection from another workspace, fixing an authentication error, and disconnecting. Does not cover configuring import, export, or advanced settings, or exporting reports.
order: 1
---

# Connect to Digits

Connect Digits to your Expensify workspace to sync your accounting data. You sign in to Digits and authorize the company you want to connect, and Expensify runs the first sync.

Once connected, the integration imports:

- Your Digits chart of accounts as categories.
- Departments as tags, if you enable them.

---

## Who can connect to Digits

To connect Digits, you must:

- Be a workspace admin.
- Have a workspace on the Control plan.
- Use a workspace with USD as its default currency.
- Have a Digits company that is based in the US and operates in USD.
- Be able to sign in to Digits and authorize that company.

---

## How to connect Digits to Expensify

1. In the navigation tabs (on the left on web, on the bottom on mobile), select **Workspaces > [workspace name] > Connections**.
2. Select **Digits**.
3. Sign in to Digits and authorize the company you want to connect.

On web, Digits opens in a new tab. On mobile, Digits opens inside the Expensify app.

When you finish in Digits, go back to the **Connections** page. Digits shows as connected, and Expensify starts the first sync.

---

## How to update your workspace currency to connect Digits

Digits is only available for US-based companies that operate in USD. If your workspace's default currency isn't USD, Expensify shows **Update workspace currency?** when you select **Digits**.

1. Select **Update workspace currency**.
2. Choose **USD** as the default currency.
3. In the navigation tabs (on the left on web, on the bottom on mobile), select **Workspaces > [workspace name] > Connections**.
4. Select **Digits** again to continue connecting.

---

## How to reuse a Digits connection from another workspace

If you already connected Digits on another workspace where you're an admin, Expensify lets you reuse that connection instead of signing in again.

1. In the navigation tabs (on the left on web, on the bottom on mobile), select **Workspaces > [workspace name] > Connections**.
2. Select **Digits**.
3. Under **Existing connections**, select the workspace whose Digits connection you want to reuse. Each workspace shows the Digits company it's connected to.

To sign in to Digits instead, select **Create new connection**.

---

## What happens after you connect to Digits

After the connection is set up, select **Configure** next to Digits on the **Connections** page to see:

- The connection status and last sync time.
- **Entity**, which shows the Digits company you authorized once the first sync finishes.
- The **Import**, **Export**, and **Advanced** settings.

You can't change the **Entity** in Expensify. Each Digits sign-in authorizes one company, so the workspace syncs with that company.

After the first sync, you can choose how data imports and exports. Learn how to [configure Digits import, export, and advanced settings](/articles/new-expensify/connections/accounting/digits/Configure-Digits).

---

## How to fix a Digits authentication error

If Expensify can't access your Digits company anymore, the Digits connection shows **Can’t connect to Digits due to an authentication error.** To reconnect:

1. In the navigation tabs (on the left on web, on the bottom on mobile), select **Workspaces > [workspace name] > Connections**.
2. Select **Fix** next to Digits.
3. Select **More (⋮)**.
4. Select **Enter your credentials**.
5. Sign in to Digits and authorize the same company again.

Expensify syncs again once you're signed in. If you authorize a different Digits company, Expensify treats it as a new company and clears your Digits account and vendor choices.

---

## How to disconnect Digits

1. In the navigation tabs (on the left on web, on the bottom on mobile), select **Workspaces > [workspace name] > Connections**.
2. Select **Configure** next to Digits.
3. Select **More (⋮)**.
4. Select **Disconnect**.
5. Select **Disconnect** again to confirm.

Disconnecting Digits stops future syncs and removes the connection from the workspace. Your imported categories stay on the workspace as regular categories. If the workspace has more than one tag list, disconnecting also clears its tag lists.

---

# FAQ

## Can I connect a workspace to more than one Digits company?

No. Each workspace connects to one Digits company, the one you authorize when you sign in to Digits.

## How do I connect a different Digits company?

Disconnect Digits, then connect again and authorize the other company when you sign in to Digits. After the first sync, review your Digits import, export, and advanced settings again.

## Why can't I update the workspace currency when connecting Digits?

If your workspace has a business bank account, or one that's still being set up, the **Update workspace currency?** message only shows **Got it**. You can't change the currency from there.

## Can I connect Digits on the Collect plan?

No. Digits is only available on the Control plan. If your workspace is on the Collect plan, Expensify asks you to upgrade when you select **Digits**.
