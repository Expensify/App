---
title: Workspace Workflows
description: Configure your workspace approval and submission workflows to match your team's needs.
keywords: [New Expensify, workflows, workflows tabs, submissions, approvals, payments, advanced, approval workflows, delay submission, add approver, connect bank, workspace settings, submission frequency, authorized payer, mark as paid, payer, prevent self-approvals, prevent marking non-reimbursable reports as paid, auto-approve compliant reports, auto-pay approved reports, multiple approval paths, shared approver, forward to different approver]
internalScope: Audience is Workspace Admins. Covers configuring approval, submission, reimbursement, and advanced report workflows including choosing an authorized payer; does not cover connecting a bank account.
description: Configure your workspace submission, approval, and payment workflows to match your team's needs.
keywords: [New Expensify, workflows, approval workflows, delay submission, add approver, connect bank, workspace settings, submission frequency, authorized payer, mark as paid, payer, who can pay a report]
internalScope: Audience is workspace admins, people admins and payment admins. Covers configuring approval, submission, and reimbursement workflows including choosing an authorized payer; does not cover connecting a bank account.
---

# Workspace Workflows

Workflows help you automate how expenses are submitted, approved, and reimbursed in your workspace. 

The **Workflows** page is organized into tabs: **Submissions**, **Approvals**, **Payments**, and **Advanced**.

---

## Who can enable and configure Workflows

Workflows are available on Collect and Control workspaces.

- **Workspace Admins** can enable and configure all workflow settings.
- **People Admins** can configure **Approvals**.
- **Payments Admins** can configure **Payments**.
- **Submissions** can only be configured by workspace admins.

## How to enable Workflows

1. In the navigation tabs (on the left on web, on the bottom on mobile), select **Workspaces > [workspace name]**.
2. Select **More features**.
3. Under the **Manage** section, toggle on **Workflows**.

---

## How to configure Workflows

Once enabled, admins with the appropriate permissions can configure workflow settings.

1. In the navigation tabs (on the left on web, on the bottom on mobile), select **Workspaces > [workspace name]**.
2. Select **Workflows**.
3. Select the workflow you want to change: **Submissions**, **Approvals**, **Payments**, or **Advanced**.

![Workflows page showing approval workflow]({{site.url}}/assets/images/Workflows_configure.png){:width="100%"}

## How Approvals work

Approvals control who reviews expenses before payment.

- You can assign an approver per workspace member.
- An approver can forward to a different next approver depending on who submitted the report, so a shared reviewer such as an audit team can sit in more than one approval path.
- You can also set an over-limit approver for reports that exceed a specific amount. 
- The default approver is the **Workspace Owner**, but any workspace member can be selected.
- Both **Workspace Admins** and **People Admins** can enable and configure Approvals.

Learn how to [enable Approvals](https://help.expensify.com/articles/new-expensify/workspaces/Add-Approvals) and [configure Approvals](/articles/new-expensify/workspaces/Add-Approvals) on your workspace. 

Workspaces that route one approver to different next approvers can only be configured in New Expensify. [Learn how to send one approver's reports to different next approvers](/articles/new-expensify/workspaces/Add-Approvals#send-one-approvers-reports-to-different-next-approvers).

## How Submissions work

Submissions controls when expenses are automatically submitted.

Choose how frequently expenses are submitted:

- **Instantly** – Expenses are submitted upon creation.
- **Daily** – Reports are submitted every evening. Violations are submitted once corrected.
- **Weekly** – Reports are submitted weekly on your selected day. Violations are submitted on the next selected day after correction.
- **Twice a month** – Reports are submitted on your two selected days of the month. Violations are submitted at the next applicable date.
- **Monthly** – Reports are submitted once a month on your selected day. Violations are submitted the following month.
- **By trip** – A report is submitted when no new expenses are added for two full days. A new trip report starts after that.
- **Manually** – Expenses are automatically added to reports. Reports remain unsubmitted until a member submits them manually.

If **Submissions** is disabled, expenses remain in the **Unreported** state until a member manually adds them to a report, and reports must be submitted manually. Use this configuration if you do not want expenses to be automatically added to reports.

**Note:** Workspaces that Expensify creates when you choose **Track expenses for my business** or **Organize my personal spending** during onboarding start with **Workflows** disabled. **Submissions** is already enabled with the frequency set to **Manually**, so expenses are added to a report for you. Select **Mark as done** to finish the report, or **Submit** if someone else is set up to approve it. You'll see these settings after you enable **Workflows**.

---

## How Payments work

Payments lets you pay expenses and invoices through Expensify or track payments made outside of Expensify.

- **Pay through Expensify:** Connect a business bank account and select an authorized payer. The authorized payer must be a Workspace Admin with access to the bank account and is responsible for paying reports.
- **Track payments made elsewhere:** You don't need to connect a bank account. Enable **Payments** to use **Mark as Paid** for reimbursements made through payroll, cash, or another method.

You can select an **Authorized payer** even when a business bank account isn't connected. The authorized payer receives payment reminders in their **Inbox** and sees the **Pay** button next to the workspace chat.

Who can pay reports depends on whether a business bank account is connected:

- **No bank account connected:** workspace admins can use **Mark as Paid** to record payments made outside of Expensify.
- **Bank account connected:** Any **Workspace admin** or **Payments admin** can pay reports from a bank account they have access to, or use **Mark as paid**.

[Learn how to add a business bank account](/articles/new-expensify/wallet-and-payments/Connect-a-Business-Bank-Account).

[Learn how to pay expenses](/articles/new-expensify/wallet-and-payments/Pay-Expenses).

---

## How to collect bank account details for reimbursement outside Expensify

If you reimburse employees through payroll or another payment system, enable **Collect bank account details** to gather their bank details in New Expensify. Collection-only accounts cannot be used for direct reimbursement through Expensify. Enabling collection does not send a payment.

1. In the navigation tabs (on the left on web, on the bottom on mobile), select **Workspaces > [workspace name] > Workflows > Payments**.
2. Enable **Collect bank account details**.
3. Select **Business bank account countries**.
4. Choose the countries where your business has bank accounts and can reimburse employees locally.
5. Select **Save**.

These countries determine when employees can provide local transfer details, where supported. Employees provide international wire details if a workspace collecting their details cannot reimburse locally in their bank's country. This can happen even when you select the country here, if another collecting workspace does not include it. This setting does not expand Expensify's direct-reimbursement coverage or restrict which employee countries can provide details. Countries associated with connected withdrawal accounts stay selected and cannot be removed.

Employees provide their own bank details; you do not enter their details on this page. Learn how members [provide bank details for reimbursement outside Expensify](/articles/new-expensify/wallet-and-payments/Connect-a-Personal-Bank-Account#how-to-provide-bank-details-for-reimbursement-outside-expensify).

You can configure collection and business bank account countries here without switching to Expensify Classic. The existing bank-detail export process is unchanged.

---

## How to choose who pays currency conversion fees

For cross-border reimbursements, the **Currency conversion fees** setting in the **Payments** section controls whether your company or your employee absorbs the foreign exchange (FX) rate difference and conversion fee when a reimbursement is paid in a currency other than your workspace currency.

1. Go to **Workspaces > [workspace name] > Workflows > Payments > Currency conversion fees**.
2. Select one of the following:
   - **Company pays** — Your company absorbs the FX rate difference and conversion fee, so the employee receives the full intended amount in their local currency. Your business bank account is debited more than the report total to cover these costs.
   - **Employee pays** — The employee absorbs the FX rate difference and conversion fee, so the amount deposited into their account can be less than the report total.

Existing Global Reimbursement setups default to **Employee pays**. New Global Reimbursement setups default to **Company pays**.

**Note:** The **Auto-pay approved reports** threshold applies to the report total and may not include currency conversion fees. When your company pays currency conversion fees, the amount debited from your business bank account can exceed the report total.

---

## How Advanced workflows work

The **Advanced** tab contains workflow settings that apply to an entire expense report rather than individual expenses.

Available settings include:

- **Prevent self-approvals** – Prevents workspace members from approving their own expense reports.
- **Prevent marking non-reimbursable reports as paid** – Prevents admins from marking reports that contain only non-reimbursable expenses as paid.
- **Auto-approve compliant reports** – Automatically approves eligible expense reports and lets you randomly audit a percentage of the remaining reports.
- **Auto-pay approved reports** – Automatically pays approved reports under an amount you set. **Payments** must be configured first.

---

## How to download your workflow configuration

You can export your workspace's workflow configuration to a CSV file—for example, to review approver assignments or keep an offline record. Admins who can manage workflows will see the **More** menu on the **Workflows** page.

1. In the navigation tabs (on the left on web, on the bottom on mobile), select **Workspaces > [workspace name]**.
2. Select **Workflows**.
3. Select **More**.
4. Select **Download workflows**.

A CSV file containing your workspace's member and approval workflow details downloads to your device.

![Workflows page showing More menu]({{site.url}}/assets/images/Workflows_more-menu.png){:width="100%"}

---

# FAQ

## What happens if I don’t choose a submission frequency?

Expenses will remain in the **Unreported** state until the submitter adds the expense to a report, and reports will need to be submitted manually.

## Why are reports still being submitted without an automatic submission frequency set?

This happens if the submitter has set a submission frequency on their Individual workspace in Expensify Classic. In that case, expenses and reports will follow the cadence set in the Individual workspace.

## What time of day are reports submitted when an automated submission frequency is set?

All automatic report submissions occur in the evening, based on the workspace **Timezone** in **Workspaces > [workspace name] > Overview**.

## Can I automatically create separate reports for each of my credit cards?

Not at this time. All expenses are collected into a single report and submitted based on the selected frequency.
