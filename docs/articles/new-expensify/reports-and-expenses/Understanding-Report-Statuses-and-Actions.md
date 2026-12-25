---
title: Understanding Report Statuses and Actions
description: Learn what each report status in Expensify means, what actions are available at each stage, and how to manage reports effectively.
keywords: [New Expensify, report statuses, report actions, reimbursements, report approval, move report, delete report, submit report, approve report, invoice actions, IOU actions, export report, view report, reject, report progress, approve expense, pay invoice, what does submitted mean, locked report, report status meaning, who can see draft reports, unsubmitted report visibility]
---

# Understanding Report Statuses and Actions

Understand what each report status means, what actions are available, and how to manage reports, invoices, and IOUs in New Expensify.

---

<a id="report-statuses"></a>

## What each report status means

Each report status reflects a different stage in the reporting workflow:

- **Draft**: The report is a draft. You can still add or remove expenses. Draft reports are visible to the submitter, the approvers in their approval workflow, and workspace admins. A draft report isn't sent to anyone for approval until it's submitted.
- **Submitted**: The report is awaiting approval from another person.
- **Outstanding**: The report is in progress—under review, held, or partially completed.
- **Approved**: The report is approved and ready for payment or export.
- **Paid**: The report has been paid. All actions are complete. On web, hover over the **Paid** status to see the specific payment stage:
  - **Marked as paid**: The report was marked as paid outside of Expensify.
  - **Withdrawing**: The reimbursement is being withdrawn from the bank account and is still in progress.
  - **Confirmed**: The reimbursement has been confirmed.
- **Done**: The report is locked. No further edits or deletions can be made. This is the final status for non-approvable reports.


## How to view report history

Open a report and select the next-step message in the report header. **Report history** shows which actions are complete, what steps are coming up, and who needs to act next.

![Report with report history exposed showing next steps]({{site.url}}/assets/images/report_report-history.png){:width="100%"}

---

<a id="report-action-buttons"></a>

## How to find report action buttons

<a id="green-button--primary-action"></a>

## When primary report actions appear
Primary action buttons are dynamic and change depending on your role and the report’s status.

You’ll see a primary action button when a key action is available, such as **Submit**, **Approve**, **Pay**, or **Export**.

<a id="grey-button--more-actions"></a>

## How to find more report actions
Select **More (⋮)** in the report header to access additional options, including:

- **Hold** / **Remove hold**
- **Unapprove**
- **Received payment**
- **Duplicate report**
- **Download as CSV**
- **Print**
- **Change workspace**
- **Change approver**
- **View details**
- **Delete**
- **Reject**

## What actions are available on reports in an archived workspace
Reports in an archived workspace are read-only. The workspace name on the report shows **(Archived)**, and the next step reads "Change the report's workspace for further actions."

The **More (⋮)** menu is limited to:

- **Export** (excluding accounting exports)
- **Duplicate report**
- **Duplicate expense**
- **Download report** (PDF)
- **Print**
- **Change workspace**
- **Report history**
- **View details**

Actions that create, split, or change the status of a report are hidden, and **Pay** is disabled. **Duplicate report** and **Duplicate expense** create the copy in your current default workspace. To take any other action, move the report to an active workspace with **More (⋮) > Change workspace**. [Learn more about archived workspaces](/articles/new-expensify/workspaces/Archive-a-Workspace).

---

<a id="context-specific-buttons"></a>

## What the primary report action button means

Depending on the report status and your role, the primary action button may say:

- **Submit**: The report is ready to submit.
- **Review**: The report contains holds, violations, or duplicate warnings.
  - A **Fix** badge means something needs attention.
- **Approve**: The report is ready for approval.
- **Pay**: The report has been approved and is ready for reimbursement.
- **Export**: Send the approved report to your accounting system.
- **View**: No further action is required; you have view-only access.

**Note:** If you chose **Track expenses for my business** or **Organize my personal spending** during onboarding and no one else approves your reports, you'll see **Mark as done** instead of **Submit**. 

---

<a id="special-actions"></a>

## How to handle expenses that need attention

<a id="held-expenses"></a>

## How to remove a hold from an expense
If you're an approver who placed a hold, you'll see a **Remove hold** button. Other members will see a **Review** button.

## Reject expenses
If you're an approver reviewing an expense that shouldn't have been submitted, select **Reject** to send it back to the submitter with a reason. The rejection reason will be added to the report. The expense can later be marked as resolved and resubmitted for approval.

<a id="duplicate-expenses"></a>

## How to review duplicate expenses
Select **Review duplicates** if duplicates are suspected.

<a id="receipt-matching"></a>

## What to do when a receipt has no matching card transaction
If Expensify cannot detect a potential match between a SmartScanned receipt and a card transaction, you'll see **Mark as cash** as the suggested next step for the receipt.

---

<a id="moving-expenses-or-reports"></a>

## How to move expenses or reports

- **To move a single expense**: Open the expense, then update the **Report** field to select another draft report.
- **To move a report to another workspace**: Select **More (⋮) > Change workspace**, choose the workspace you want, then select **Save**. The report does not move until you select **Save**.

---

<a id="deleting-a-report"></a>

## How to delete a report

- **To delete a report**: Open a draft report and select **More (⋮) > Delete**.
  - If the report contains only one expense, that expense will also be deleted.
  - If the report contains multiple expenses, they will become **Unreported** and available to add to a new report.
- **To delete another member’s report as a workspace admin**: Open the member’s draft report on your workspace and select **More (⋮) > Delete**.
  - The expenses on the report become **Unreported** and stay in the member’s account, including when the report contains only one expense.
  - This applies to **Draft** reports only. You can’t delete a member’s report after it is submitted, and you can’t delete a member’s individual expenses.

---

<a id="actions-for-invoices-and-ious"></a>

## What actions you can take on invoices and IOUs

<a id="invoices---as-the-receiver"></a>

## What actions you can take on an invoice you received
- Select **More (⋮)** for options like **Download**, **Print**, and **View details**.

<a id="invoices---as-the-sender"></a>

## What actions you can take on an invoice you sent
- Select **Export** or **Mark as exported**.
- **Delete** and **Change workspace** are not available.

<a id="ious---as-the-receiver"></a>

## What actions you can take on an IOU you received
- You can **Pay**, **Reject**, **Change workspace**, or **Download**.

<a id="ious---as-the-sender"></a>

## What actions you can take on an IOU you sent
- **Change workspace** converts the IOU into a regular expense report on the workspace you select and confirm with **Save**.

---

# FAQ

## Where is the Submit or Approve button?  
If no primary action button appears, it means no immediate action is required. Select **More (⋮)** to find available options.

## Can I delete reports?  
Yes—if the report is a **Draft** or is **Outstanding**. **Done** or **Paid** reports cannot be deleted.

## Can a workspace admin delete a member’s report?
Yes, while the report is still a draft. Open the report and select **More (⋮) > Delete**. The expenses on it become **Unreported** rather than deleted, so the member can add them to a new report.
## Who can view a Draft (unsubmitted) report?
The submitter, their copilots, the approvers in their approval workflow, and workspace admins can all view a draft report in **Spend > Reports**. Viewing a draft report is not limited to workspace admins.

Approvers can see a Draft report in the **Reports** list, but it won't appear in their approval queue until the submitter submits it. [Learn how to approve expenses](/articles/new-expensify/reports-and-expenses/Approve-Expenses).

## Can I view report details?  
Yes. Select the report title or select **View details** from the **More (⋮)** menu.

## An employee sent an IOU before our company had a company workspace. How do we report their expenses on the workspace instead?
The employee can move their IOU to the company workspace by selecting **More (⋮) > Change workspace**, selecting the workspace, then selecting **Save**. This will convert the IOU into a regular expense report on the selected workspace.
