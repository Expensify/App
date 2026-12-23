---
title: Approve Expenses
description: Approve, hold, reject, and unapprove submitted expenses
keywords: [New Expensify, approve expenses, hold expenses, unapprove report, reject report, reject expense, reject expense error, expense already moved or rejected, could not reject expense, workspace approval workflow, expense approval, change approver, add approver, bypass approvers, reassign approver, skip approver, reimburse expenses, pending expense, Expensify Card, expense status, expense settings]
internalScope: Audience is Workspace approvers and admins. Covers approving and managing submitted expenses and reports. Does not cover creating or submitting expenses.
---

# Approve Expenses

When an expense report is submitted on a Workspace with an approval workflow configured, it must be approved before it can be paid. To set an approval workflow on your Workspace, [learn how to enable Approvals](/articles/new-expensify/workspaces/Add-Approvals). 

When an expense report is submitted to an individual (rather than on a workspace), it won't go through an approval process. It only needs to be paid. [Learn how to pay an expense](/articles/new-expensify/expenses-and-payments/Pay-an-expense).

---

## What actions can be taken on expenses and reports submitted on a Workspace

On a submitted report, the approver can: 

- **Approve**: Confirm the report is valid and ready to pay.
- **Unapprove**: Return the report to its previous state for additional edits.
- **Reject**: Return the report to the submitter or a previous approver. 

On any expense submitted on a report, the approver can: 

- **Hold**: Temporarily delay approval of the individual expense if more information is needed.
- **Reject**: Remove the expense from the report and send it back to the submitter with a reason. The rejected expense can be marked as resolved and resubmitted.

**Note:** On reports with only one expense, you cannot reject a single expense. Instead, the entire report must be rejected.

---

## How to review and approve a report

When a report is submitted to you for approval it will appear in the **For you** section on **Home**, and under **Spend** in the **Expense reports** section, under **Needs approval**. 

To review and approve a report submitted to you for approval: 

1. Click the report to open it.
2. Review details like the receipt, amount, and description.
3. Click **Approve** at the top of the report. 

---

## How to approve a report that contains held expenses

If a report contains one or more held expenses, selecting **Approve** (from within the report or from **Spend > Reports**) opens a menu with two options:

- **Approve only [non-held amount]**: Approves only the compliant (non-held) expenses. The held expenses are moved to a separate report so they can be reviewed independently.
- **Approve [full amount]**: Approves the entire report, including all held expenses.

If every expense on the report is held, only the **Approve [full amount]** option is available.

---

## How to add an approver to a report

1. From the Report, choose **More**. 
2. Select **Change approver**.
3. Select **Add approver**, then click **Change approver**.
4. Choose an additional approver to add to the report.
5. Click **Save**.

The approver you added is now the current approver, and the original workflow will continue after their approval. 

---

## How to bypass an approver on a report

Workspace admins can bypass the approval workflow on a report to final approve it themselves.

1. From the Report, choose **More**. 
2. Select **Change approver**.
3. Select **Bypass approvers**, then click **Change approver**.
4. You are now the final approver, and the prescribed workflow has been bypassed.

**Note:** Only Workspace admins can bypass the prescribed approval workflow.

---

## How to reassign the approver on a report

Workspace admins can skip the current approver on a submitted report and assign a different workspace member in their place.

1. From the Report, choose **More**. 
2. Select **Change approver**.
3. Select **Reassign approver**, then click **Change approver**.
4. Choose the replacement approver.
5. Click **Save**.

The current approver is skipped, and the report is assigned to the member you chose. When that member approves, the report continues through the rest of the workspace approval workflow.

The report history records the change as *changed the approver to [new approver], skipped [previous approver]*.

**Note:** Only Workspace admins can reassign an approver, and only for reports that are Outstanding and waiting for approval.

---

## How to change the approver for multiple reports at once

1. In the navigation tabs (on the left on web, and at the bottom on mobile), go to **Reports > Reports**.
2. Select two or more reports using the checkboxes.
3. On the selection bar, choose **Change approver**.
4. Select **Add approver**, **Bypass approvers**, or **Reassign approver**.
6. If you selected **Add approver** or **Reassign approver**, choose the approver and click **Save**.

**Note:** When selecting reports across multiple workspaces, only members who belong to all selected workspaces will appear in the approver list. If a selected report is already waiting on the approver you choose, that report stays unchanged.

---

## How to hold an expense

1. In the navigation tabs (on the left on web, and at the bottom on mobile), go to **Spend > Expenses**.
2. Locate the expense you want to hold. 
3. Click the expense to open it. 
4. Click **More** at the top of the expense.
5. Select **Hold** and enter a reason. 

To take an expense off hold, follow the same steps but select **Unhold**. 

---

## How to unapprove a report 

1. In the navigation tabs (on the left on web, and at the bottom on mobile), go to **Spend > Reports**.
2. Locate the Approved report you want to unapprove. 
3. Click the report to open it. 
4. Click **More** at the top of the report. 
5. Select **Unapprove**.

Unapproving a report returns it to the Outstanding state. The last approver will be notified and can then revise or reject expenses on the report.

**Note:** Only Approved reports can be unapproved. Paid and Done reports cannot be unapproved.

---

## How to reject a report

As the assigned approver, you can reject an entire expense report to return it to the submitter or a previous approver while keeping the report's expense grouping intact.

1. In the navigation tabs (on the left on web, and at the bottom on mobile), go to **Spend > Needs approval**.
2. Locate the Outstanding report you want to reject.
3. Click the report to open it.
4. Click **More** at the top of the report.
5. Select **Reject**.
6. Enter a comment to explain why you will not approve the report.
7. If the report passed through previous approvers, choose who the report should be rejected back to for review.
8. Click **Reject report** to confirm.

To reject multiple reports at once:

1. In the navigation tabs (on the left on web, on the bottom on mobile), select **Spend > Reports**.
2. Select the reports you want to reject.
3. Select **Reject** from the selection bar.
4. Enter one reason for all selected reports.
5. Select **Reject reports** to return them to their submitters in Draft status.

You must be online, and every selected report must be eligible for rejection.

## What happens after a report is rejected

- **Rejected to the submitter**: The report moves back to Draft. The submitter must fix any issues and manually resubmit — rejected reports are skipped when Submissions is enabled.
- **Rejected to a previous approver**: The report stays Outstanding and prior approvals are preserved, so it won't restart the entire approval workflow.

---

## How to reject an expense 

1. In the navigation tabs (on the left on web, and at the bottom on mobile), head to **Spend > Expenses**.
2. Locate the expense you want to reject using the search bar or filters.
3. Click **View**.
4. Open the **More** dropdown at the top of the expense.
5. Select **Reject** and enter a reason (this will be added to the report).

The rejected expense will be removed from the report, and the submitter will be notified. The rejection reason will be added to the expense, and it can later be marked as resolved and resubmitted for approval.

---

## How to resolve the error when an expense cannot be rejected

If the expense was moved to another report or already rejected by someone else before your rejection went through, the expense stays on the report with this error:

**The expense could not be rejected because it may have already been moved or rejected.**

This is most common when you reject an expense while offline, because your rejection is only sent once you reconnect.

To clear the error:

1. Open the report that shows the error.
2. Click the **X** next to the error message.

The outdated row is removed from the report. The expense itself is not deleted — it remains on the report it was moved to, or it keeps the rejection that was already applied. While the error is displayed, the expense row cannot be opened or edited.

---

# FAQ

## Why can't I action a pending expense? 
Expensify Card expenses, and expenses from company or personal cards connected through Plaid, American Express direct, and Chase direct, show as pending until the merchant posts them. Merchant posting can take 1–3 business days. Hotel or rental car holds may take longer (up to 31 days for hotels). This posting time is separate from how often transactions import; pending transaction support does not increase import frequency. Pending card expenses can’t be approved until they post. [Learn which connections import pending transactions](/articles/new-expensify/connect-credit-cards/connect-company-cards/Set-up-a-Direct-Connection-for-Company-Cards#do-pending-transactions-import-from-a-direct-connection).

## Why can’t I see Bypass approvers?
Only Workspace admins can bypass the prescribed approval workflow. If **Prevent Self-Approval** is enabled, an admin cannot bypass approvals to approve their own report. 

## Why can’t I see **Reassign approver**?
**Reassign approver** only appears when you are a Workspace admin, the report is Outstanding and waiting for approval, and the workspace has an approval workflow enabled.

## What’s the difference between **Add approver** and **Reassign approver**?
**Add approver** inserts an extra approver into the workflow at the current point, so the original approver still reviews the report. **Reassign approver** skips the current approver and assigns the report to the member you choose instead.

## What’s the difference between rejecting a report and rejecting an expense?

Rejecting a report sends the entire report back while keeping all expenses grouped together. Rejecting an expense removes only that expense from the report and sends it back to the submitter.

## Why did my expense rejection fail after I came back online?

A rejection made while offline is only sent once you reconnect. If the expense was moved to another report or rejected by someone else in the meantime, the rejection can no longer be applied and the expense shows an error on the report. Click the **X** next to the error message to remove the outdated row.

## Why can’t I unapprove a report?

## What are expense reports?
Expense reports group multiple expenses into one batch for review or payment. Draft reports collect new expenses automatically. You can check the status of an expense under **Spend > Expenses**.

## Why can I see a member's Draft report that isn't waiting for my approval?
Approvers in a member's approval workflow, Workspace Admins, and the member's copilots can view the member's reports in **Spend > Reports**, including Draft (unsubmitted) reports. A Draft report only appears in **Needs approval** after the member submits it.

## What happens after I approve a report?

The report moves to the next approver in the workflow. If you are the final approver, the report becomes **Approved** and is ready for payment.

## What happens to held expenses when I partially approve a report?

When you choose **Approve only**, the held expenses are moved to a new separate report. The non-held expenses are approved on the original report. You can then review and approve the held expenses independently once they are ready.
