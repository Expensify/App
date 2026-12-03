---
title: Understanding Report Statuses and Actions
description: Learn what each report status in Expensify means, what actions are available at each stage, and how to manage reports effectively.
keywords: [New Expensify, report statuses, report actions, reimbursements, report approval, move report, delete report, submit report, approve report, invoice actions, IOU actions, export report, view report, reject, report progress, approve expense, pay invoice, what does submitted mean, locked report, report status meaning, who can see draft reports, unsubmitted report visibility]
---

Understand what each report status means, what actions are available, and how to manage reports, invoices, and IOUs in New Expensify.

---

# Report Statuses

Each report status reflects a different stage in the reporting workflow:

- **Draft**: The report is a draft. You can still add or remove expenses. Draft reports are visible to the submitter, the approvers in their approval workflow, and Workspace Admins. A Draft report isn't sent to anyone for approval until it's submitted.
- **Submitted**: The report is awaiting approval from another person.
- **Outstanding**: The report is in progress—under review, held, or partially completed.
- **Approved**: The report is approved and ready for payment or export.
- **Paid**: The report has been paid. All actions are complete. On the web, hover over the **Paid** status to see the specific payment stage:
  - **Marked as paid**: The report was marked as paid outside of Expensify.
  - **Withdrawing**: The reimbursement is being withdrawn from the bank account and is still in progress.
  - **Confirmed**: The reimbursement has been confirmed.
- **Done**: The report is locked. No further edits or deletions can be made. This is the final status for non-approvable reports.

To view **Report history**, open a workspace expense report and select the next-step message in the report header. You can see completed actions and upcoming steps, including who needs to act next.

---

# Report Action Buttons

## Green Button = Primary Action  
Green buttons are dynamic and change depending on your role and the report’s status.

You’ll see a green button when a key action is available, such as **Submit**, **Approve**, **Pay**, or **Export**.

## Grey Button = More Actions  
The grey **More** button is always visible in the report header. Tap it to access additional options, including:

- Hold / Unhold
- Unapprove
- **Received payment**
- Duplicate report
- Download as CSV
- Print
- Change workspace
- Change approver
- View details
- Delete
- Reject

## What actions are available on reports in an archived workspace
Reports in an archived workspace are read-only. The workspace name on the report shows **(Archived)**, and the next step reads "Change the report's workspace for further actions."

The **More** menu is limited to:

- Export (excluding accounting exports)
- Duplicate report
- Duplicate expense
- Download report (PDF)
- Print
- Change workspace
- View details

Actions that create, split, or change the status of a report are hidden, and **Pay** is disabled. **Duplicate report** and **Duplicate expense** create the copy in your current default workspace. To take any other action, move the report to an active workspace with **More > Change workspace**. [Learn more about archived workspaces](/articles/new-expensify/workspaces/Archive-a-Workspace).

---

# Context-Specific Buttons

Depending on the report status and your role, the primary action button may say:

- **Submit**: The report is ready to submit.
- **Review**: The report contains holds, violations, or duplicate warnings.
  - A **Fix** badge means something needs attention.
- **Approve**: The report is ready for approval.
- **Pay**: The report has been approved and is ready for reimbursement.
- **Export**: Send the approved report to your accounting system.
- **View**: No further action is required; you have view-only access.

**Note:** If your workspace does not use an approval workflow, you'll see **Mark as done** instead of **Submit** and **Approve**. 

---

# Special Actions

## Held Expenses  
If you're an Approver who placed a hold, you'll see a green **Remove hold** button. Other users will see a grey **Review** button.

## Reject Expenses  
If you're an Approver reviewing an expense that shouldn't have been submitted, you can **Reject** it back to the submitter with a reason. The rejection reason will be added to the report. The expense can later be marked as resolved and resubmitted for approval.

## Duplicate Expenses
- Submitters: See **Review Duplicates** if duplicates are suspected.
- Approvers: See **Resolve Duplicates** to take action.

## Receipt Matching  
If Expensify cannot detect a potential match between a SmartScanned receipt and a card transaction, you'll see **Mark as Cash** as the suggested next step for the receipt.

---

# Moving Expenses or Reports

- **To move a single expense**: Open the expense, then update the **Report** field to select another Draft report.
- **To move a report to another workspace**: Tap **More > Change workspace**, tap the workspace you want, then tap **Save**. The report does not move until you tap **Save**.

---

# Deleting a Report

- **To delete a report**: Go to a **Draft** report and tap **More > Delete**.
  - If the report contains only one expense, that expense will also be deleted.
  - If the report contains multiple expenses, they will become **Unreported** and available to add to a new report.
- **To delete another member’s report as a Workspace Admin**: Go to the member’s **Draft** report on your workspace and tap **More > Delete**.
  - The expenses on the report become **Unreported** and stay in the member’s account, including when the report contains only one expense.
  - This applies to **Draft** reports only. You can’t delete a member’s report after it is submitted, and you can’t delete a member’s individual expenses.

---

# Actions for Invoices and IOUs

## Invoices - As the Receiver
- Select the three dots **(⋮)** for options like **Download**, **Print**, and **View Details**.
- Tap **More** for options like **Download**, **Print**, and **View Details**.

## Invoices - As the Sender
- Choose **Export** or **Mark as exported**.
- **Delete** and **Change workspace** are not available.

## IOUs - As the Receiver
- You can **Pay**, **Reject**, **Change workspace**, or **Download**.

## IOUs - As the Sender
- **Change workspace** converts the IOU into a regular expense report on the workspace you select and confirm with **Save**.

---

# FAQ

## Where is the Submit or Approve button?  
If no green button appears, it means no immediate action is required. Tap the **More** button to find available options.

## Can I delete reports?  
Yes—if the report is a **Draft** or is **Outstanding**. **Done** or **Paid** reports cannot be deleted.

## Can a Workspace Admin delete a member’s report?  
Yes, while the report is still a **Draft**. Open the report and tap **More > Delete**. The expenses on it become **Unreported** rather than deleted, so the member can add them to a new report.
## Who can view a Draft (unsubmitted) report?
The submitter, their copilots, the approvers in their approval workflow, and Workspace Admins can all view a Draft report in **Spend > Reports**. Viewing a Draft report is not limited to Workspace Admins.

Approvers can see a Draft report in the **Reports** list, but it won't appear in their approval queue until the submitter submits it. [Learn how to approve expenses](/articles/new-expensify/reports-and-expenses/Approve-Expenses).

## Can I view report details?  
Yes. Tap the report title or select **View Details** from the **More** menu.

## An employee sent an IOU before our company had a company workspace. How do we report their expenses on the workspace instead?
The employee can move their IOU to the company workspace by selecting **More** > **Change workspace**, selecting the workspace, then selecting **Save**. This will convert the IOU into a regular expense report on the selected workspace.
