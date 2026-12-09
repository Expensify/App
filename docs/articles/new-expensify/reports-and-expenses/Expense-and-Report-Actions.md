---
title: Learn About Expense and Report Actions
description: Learn which report actions, including merging reports, are available based on your role and report status.
keywords: [New Expensify, report actions Expensify, merge reports, combine expense reports, merge approved reports, who can approve report, when can I pay report, who can cancel payment, report status actions, approver permissions, change approver, reassign approver, bypass approvers]
internalScope: Audience is all members. High level overview of what report actions are available based on role and report status. Does not cover step-by-step instructions for performing each action.
---

<a id="expense-and-report-actions"></a>

# Learn About Expense and Report Actions

Expense and report actions vary depending on the member role and the expense or report's status. 

Use this guide to understand:
- What each action does
- When actions appear
- Who can perform them

---

## What actions can I take on a report?

- Select **Submit** when a report is in **Draft** status and you are the submitter
- Select **Approve** when a report is in **Outstanding** (submitted) status and you are the assigned approver
- Select **Pay** when a report is in **Approved** status and you are a payer
- Select **Export** when a report is in **Approved** or **Paid** status and you are an admin or exporter
- Select **Hold** for expenses that should not move forward yet
- You can use **Merge reports** to combine two or more eligible reports from the same submitter and workspace. Reports must be at the same approval stage; Outstanding and Approved reports must share an approver. Submitters can merge their own Draft reports or reports awaiting their first approval, current approvers can merge Outstanding reports assigned to them, and workspace admins can merge eligible Draft, Outstanding, or Approved reports.

Merging keeps one selected report and deletes the others, including their report-level comments. [Learn how to merge reports](/articles/new-expensify/reports-and-expenses/Managing-Expenses-in-a-Report#how-to-merge-reports).

Only workspace admins can merge Approved reports; the retained report stays Approved and payable without going through approval again. Paid/reimbursed and Done/closed reports cannot be merged. Editable report fields must match across the selection. An accounting-export warning does not block merging, but exporting again may create duplicate accounting data.

[Learn more about report statuses](/articles/new-expensify/reports-and-expenses/Understanding-Report-Statuses-and-Actions#report-statuses).

---

## What each report action means

- **Submit**: Available when a report is in Draft. Sends the report into the approval workflow.
- **Approve**: Available when a report is Outstanding and awaiting approval. Confirms the report is ready to move forward.
- **Pay**: Available after approval. Initiates payment or records a manual payment.
- **Export**: Available when a report is Approved or Paid. 
- **Review**: Appears when there are issues (such as missing receipts or duplicates). Prompts fixes before continuing.
- **Hold**: Prevents specific expenses from moving forward in approval or payment.

---

## What actions are available for each report status

**Draft reports**
- **Submit**
- **Delete**
- **Hold**
- **Duplicate expense**
- **Duplicate report**

**Outstanding (submitted) reports**
- **Approve**
- **Reject**
- **Hold**
- **Change approver**

**Approved reports**
- **Pay**
- **Export**
- **Unapprove**
- **Mark as exported**

**Paid or Done reports**
- **Download report**
- **Print**
- **Mark as exported**

**Reports in an archived workspace**

None of the status-change actions, such as **Submit**, **Approve**, or **Pay**, are available on a report in an archived workspace. To take these actions, move the report to an active workspace first. [Learn what actions are available on reports in an archived workspace](/articles/new-expensify/reports-and-expenses/Understanding-Report-Statuses-and-Actions#what-actions-are-available-on-reports-in-an-archived-workspace).

---

## What actions each role can take

**Submitter**
- Submit reports
- Delete Draft reports
- Duplicate expenses and reports
- Hold expenses
- Invite members to their report

**Approver**
- Approve reports
- Reject reports
- Hold expenses
- Unapprove reports (before payment)

**Payer**
- Pay reports
- Cancel payment (before processing)

**Payments admin**
- Pay reports on a workspace that tracks payments made elsewhere
- Cancel payment on a workspace that tracks payments made elsewhere

**Workspace admin**
- Export reports
- Reject reports
- Delete Draft reports on their workspace, including Draft reports submitted by other members
- Mark reports as exported
- Change approver
- Bypass approvers
- Reassign approver
- Change workspace (before export)

---

## Who can cancel a payment on a report

**Cancel payment** is available to the following members:

- The **Payer** listed in the **Payments** section of **Workflows**
- On a workspace that tracks payments made elsewhere, any member with edit access to the **Payments** section of **Workflows**, such as the workspace owner, a workspace admin, or a payments admin
- On a Submit workspace, the submitter can undo their own **Received payment** confirmation on a Paid report, provided the report has no uncanceled payment from someone else

You do not have to be a workspace admin to cancel a payment. On a workspace that pays through a business bank account, you must be the member listed as **Payer** — no other role can cancel that payment.

How long **Cancel payment** stays available depends on how the report was paid:

- Payments recorded with **Mark as paid** can be cancelled at any time
- Payments sent with **Pay with business account** can be cancelled after the payment is initiated and before it has been processed

---

## How to understand report actions using the full action table

**Primary report actions**

| **Action** | **When it appears** | **Who can see it** | **What it does** |
|------------|---------------------|---------------------|------------------|
| **Submit** | Draft reports | Submitter | Sends the report into the approval workflow |
| **Approve** | Outstanding awaiting approval | Approver | Confirms the report is accurate and moves it forward |
| **Pay** | Approved reports with reimbursable expenses | Payer | Initiates or records payment |
| **Export** | Approved or Paid reports not yet exported | Workspace admin | Sends report data to an accounting system |
| **Review** | When issues are detected | All roles | Prompts required fixes before continuing |

**Note:** If your workspace does not use approvals, **Submit** and **Approve** may appear as **Mark as done**.

---

Additional report actions are available from **More (⋮)**:

| **Action** | **When it appears** | **Who can use it** | **What it does** |
|------------|---------------------|---------------------|------------------|
| **Hold** | Draft, Outstanding, or Approved reports | Submitter, approver, workspace admin | Prevents expenses from moving forward |
| **Change workspace** | Draft reports | Submitter | Moves the report to another workspace |
| **Change workspace** | Before export | Approver, workspace admin | Moves the report to another workspace |
| **Change approver** | Submitted reports | Workspace admin | Adds, bypasses, or reassigns approvers |
| **Delete** | Draft reports only | Submitter, workspace admin | Removes the report. When a workspace admin deletes another member’s report, the expenses on it become unreported instead of being deleted |
| **Undelete** | Deleted expenses | Submitter | Restores a deleted expense |
| **Unapprove** | After approval, before payment | Approver | Reverts approval |
| **Mark as exported** | Approved or Paid reports | Workspace admin | Marks report as exported manually |
| **Export to [accounting system]** | When accounting integration is enabled | Workspace admin | Sends data externally |
| **Duplicate expense** | Non-card expenses | Submitter | Creates a copy of an expense |
| **Duplicate report** | Any report owned by submitter | Submitter | Creates a copy of the report |
| **Download report** | Any report | All roles (submitter only on draft reports) | Downloads a PDF copy |
| **Share** | Any report | All roles | Opens **Share code**, **Refer a friend**, and **Copy URL**. On expense reports that aren't Draft, the submitter, approver, and workspace admin also see **Share report**, which emails the report to one person you choose |
| **Print** | Any report except Draft | All roles | Opens print view |
| **Reject** | Submitted reports | Approver, admin | Sends report back for changes |
| **Invite member** | Draft and Outstanding reports | All roles | Adds a member to the report |
| **View details** | Any report | All roles | Opens report details |
| **Cancel payment** | Before payment processing, for a manual payment, or after your own **Received payment** confirmation on a Submit workspace | Members eligible to cancel the payment (see above) | Cancels a payment or undoes your own **Received payment** confirmation |
| **Hold** | On draft or submitted reports | Submitter, approver, admin | Marks individual expenses that aren’t yet ready for approval or payment |
| **Change workspace** | Draft reports | Submitter | Moves the report to a different workspace |
| **Change workspace** | Before report is exported | Approver, admin | Moves the report to a different workspace |
| **Change approver** | On submitted reports, before the report is final-approved | Admin | **Add approver** allows an extra approver to be inserted into the approval workflow at the current point. **Bypass approvers** allows an admin to take control of the report approval and final approve. **Reassign approver** skips the current approver and assigns the report to another workspace member, who then continues the rest of the workflow |
| **Delete** | Only on draft/unsubmitted reports | Submitter, workspace admin | Removes the report. A workspace admin can delete another member’s draft report, which leaves the expenses on it unreported in that member's account |
| **Unapprove** | After approval, before payment | Approver | Reverts the approval if the report hasn’t been re-approved or paid |
| **Mark as exported** | On approved/paid reports when integrated to an accounting system| Admin, exporter | Marks the report as manually exported for tracking purposes |
| **Export to [accounting system]** | When an accounting system is connected | Admin, exporter | Sends the report to an external system such as Xero or QuickBooks Online |
| **Duplicate expense** | On non-card expenses in any state | Submitter | Creates a copy of the expense with the same details. The copy is added to the same report if it can still accept expenses, or to your primary workspace if not. Date is set to today and receipts are not copied |
| **Duplicate report** | On reports the submitter owns, in any state | Submitter | Creates a copy of the report and its non-card expenses. Date is set to today and receipts are not copied |
| **Download report** | Any report state | All roles on reports that aren't Draft. Submitter only on Draft reports, including reports rejected back to the submitter | Downloads a copy of the report as a PDF |
| **Print** | Any report status except Draft | All roles | Opens the report in a printable format and triggers the browser's print dialog |
| **Submit** | For draft reports | Submitter, admin (on behalf of submitter) | Kicks off report approval workflow |
| **Reject** | On Outstanding reports | Assigned approver, admin | Returns the entire report to the submitter or a previous approver with a required reason. The report moves to Draft (if rejected to submitter) or stays Outstanding (if rejected to a previous approver) |
| **Approve** | For outstanding reports | Admin | Skips current approver  |
| **View details** | Any report | All roles | Opens details view with options to share, pin, view members |
| **Received payment** | On approved, closed, or reimbursed expense reports where no bank payment has been initiated | Submitter | Confirms that payment was received outside of Expensify and marks the report as paid |
| **Cancel payment** | Before payment processing, for a manual payment, or after your own **Received payment** confirmation on a Submit workspace | Members eligible to cancel the payment (see above) | Cancels a payment or undoes your own **Received payment** confirmation |

---

## How to find available actions on a report

Open a report to see available actions.

- Primary actions (like **Submit**, **Approve**, or **Pay**) appear at the top of the report
- Additional actions are available when you open the report and select **More (⋮)**
- **Merge reports** is a selection action, not an individual report action, and is available on both web and mobile. Select **Spend > Reports**, then select specific reports:
  - **On web:** Select the report checkboxes, then select **Merge reports** from the selection bar, or from **More (⋮)** if it is not shown directly.
  - **On mobile:** Press and hold a report, select **Select**, then select the checkboxes beside the other reports. Open **X selected** (where X is the number of selected reports), then select **Merge reports**.
- Available actions change based on:
  - Your role
  - Report status
  - Workspace settings
  - Integrations

---

## What happens after you take a report action

- **Submit** → moves report to approval
- **Approve** → moves report to next approver or payment
- **Pay** → marks report as Paid or starts processing payment 
- **Export** → sends report data externally
- **Reject** → sends report back for updates
- **Unapprove** → reopens the report before payment

---

# FAQ

## What happens if an export fails?

An error message appears with next steps. You can fix the issue and retry the export.

## Why can’t I cancel a payment?

Payments can only be canceled before processing begins. Manual payments cannot be canceled.

## Why can’t I see “Bypass approvers”?

Only workspace admins can bypass approvers. Some settings may prevent self-approval.

## Why can’t I see **Reassign approver**?

Only workspace admins can reassign an approver, and only while the report is Outstanding and waiting for approval on a workspace that has an approval workflow enabled.

## How do I invite a member to an expense report?

Open the report, select the header, then select **Members** and select **Invite**.
