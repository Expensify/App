---
title: Managing Expenses in a Report
description: Learn how to add, remove, and move expenses or merge reports in New Expensify, including what happens to comments and report details.
keywords: [New Expensify, manage expenses, add expense, delete expense, move expense, merge reports, combine expense reports, merge approved reports, report field mismatch, expense table, edit report, report approval, expense actions, create report, admin create report, inline editing, edit expense inline, sort expenses in a report, sort by date, sort by column, expense order in a report, group by category, group by tag]
internalScope: Audience is submitters, approvers, and workspace admins. Covers managing expenses within reports and consolidating report contents by merging reports. Does not cover merging duplicate expenses or configuring approval workflows.
---

Managing expenses in reports helps you keep everything organized and ready for approval, payment, or export. This guide covers adding, moving, deleting, and editing expenses, merging reports, and understanding audit trails and collaboration.

# Managing Expenses in a Report in New Expensify

## Who can edit or modify expenses in a report
- **Edit expenses on a report**: The member who created the report, the current approver, and Workspace Admins.
- **Add expenses to a report**: Only the member who created the report.
- **Remove expenses from a report**: Only the member who created the report.
- **Move expenses to a new report**: The member who created the report, and Workspace Admins (Admins can create new reports on behalf of employees by moving expenses).
- **Delete an expense**: Only the member who created that specific expense.
- **Delete a Draft report**: The member who created the report, and Workspace Admins. When a Workspace Admin deletes another member’s Draft report, the expenses on it become Unreported rather than deleted.

To edit expenses in Approved or Paid reports, a Workspace Admin will need to unapprove the report first. The one exception is receipts: a Workspace Admin can attach or replace a receipt on an expense in an Approved report without unapproving it. [Learn how to attach or replace a receipt on an Approved report](/articles/new-expensify/reports-and-expenses/Attach-and-edit-receipts-on-expenses).

---

## How to Add Expenses to a Report

You can add expenses in two ways:

**Create a new expense directly in a report**

1. Open the draft report.
2. Click **More** > **Add expense** > **Create expense**
3. Enter the details and click **Create expense**.

**Add existing unreported expenses**
1. Open the draft report.
2. Click **More** > **Add expense** > **Add existing expense**.
3. (Optional) Use the **Status** filter to show only **Unreported** or **Draft** expenses.
3. Click one or more expenses.
4. Click **Add to report**.

---

## How to Move or Remove Expenses from a Report

You can move expenses to a different report, create a new report, or remove them entirely.

**To move or remove a single expense from a report on web:**

1. Open the draft report. 
2. Click the checkbox next to the expense you want to move. The selection bar appears at the bottom of the expense list.
3. On the selection bar, choose **More**.
4. Select **Move to report**.
5. Choose a destination report, select **Create report** to create a new report, or select **Remove from report** to move the expense to your personal space.

**To move or remove a single expense from a report on mobile:**

1. Open the draft report.
2. Press and hold the expense you want to move, then tap **Select**.
3. Tap **Selected**, then tap **Move to report**.
4. Choose a destination report, select **Create report** to create a new report, or select **Remove from report** to move the expense to your personal space.

**To move or remove all expenses from a report on web:**

1. In the navigation tabs on the left, choose **Spend** > **Reports**.
2. Click the report with the expense(s) you want to move. 
3. Click the checkbox next to each expense you want to move. The selection bar appears at the bottom of the expense list.
4. On the selection bar, choose **More**.
5. Select **Move to report**.
6. Choose a destination report, select **Create report** to create a new report, or select **Remove from report** to move the expenses to your personal space.

**To move or remove all expenses from a report on mobile:**

1. In the navigation tabs on the bottom, choose **Spend** > **Reports**.
2. Tap the report with the expense(s) you want to move.
3. Press and hold one expense, tap **Select**, then tap each other expense you want to move.
4. Tap **Selected**, then tap **Move to report**.
5. Choose a destination report, select **Create report** to create a new report, or select **Remove from report** to move the expenses to your personal space.

To clear your selection on web, click the **X** on the right side of the selection bar or press **Esc**.

**Note:** A system message records the move in the expense when you move an expense into a submitted report or select **Remove from report**. Moving an expense into a draft report does not add a system message, because a draft report is not yet part of the audit trail.

**Note:** Reports are limited to 500 expenses. If you choose a destination report that already has 500 expenses, the move is blocked and a message appears: *Reports are limited to 500 expenses. Please move some to another report.* Move some expenses out of that report or pick a different destination.

**Note:** Workspace Admins can also create reports on behalf of employees by moving expenses to a new report. This is particularly useful for processing company card expenses or splitting expenses across different accounting periods. See [Create and Submit Reports](https://help.expensify.com/articles/new-expensify/reports-and-expenses/Create-and-Submit-Reports) for more details.

---

## How to merge reports

Use **Merge reports** to consolidate all expenses from two or more reports into one of the selected reports. This combines reports, not duplicate expenses.

The reports must belong to the same submitter and workspace and be at the same point in the approval workflow. Outstanding and Approved reports must also have the same approver. You need edit access to every selected report:

- Submitters can merge their own Draft reports or Outstanding reports that have not yet received their first approval.
- Current approvers can merge Outstanding reports assigned to them.
- Workspace admins can merge eligible Draft, Outstanding, or Approved reports in their workspace. Other members cannot merge Approved reports.

Paid/reimbursed and Done/closed reports cannot be merged. You cannot mix Draft, Outstanding, and Approved reports in one merge.

You can merge reports on both web and mobile:

1. In the navigation tabs (on the left on web, on the bottom on mobile), select **Spend > Reports**.
2. Select the specific reports you want to merge rather than all matching search results:
   - **On web:** Select the checkbox beside each report.
   - **On mobile:** Press and hold a report, then select **Select**. Select the checkboxes beside the other reports you want to merge.
3. Open the merge action:
   - **On web:** Select **Merge reports** from the selection bar. If it is not shown directly, select **More**, then **Merge reports**.
   - **On mobile:** Select **X selected** (where X is the number of selected reports), then select **Merge reports**.
4. Choose the report you want to keep.
5. Select **Confirm**.

If an error says the reports have different report field values, **Confirm** is disabled. Open each report and make the editable report fields match before merging. Formula fields do not need to match. Workspace admins can update report fields on Approved reports without unapproving them. This field check applies to all report merges, not only Approved reports.

If a selected report has already been exported to an accounting integration, or has an export pending, a **Heads up** warning appears. The warning does not disable **Confirm**, but exporting again after merging may create duplicate accounting data. Check the existing data in your accounting system before exporting the merged report.

All expenses move into the report you chose, and you are taken to that report. Its report-level details and approval state stay unchanged.

When a workspace admin merges Approved reports, the retained report stays Approved and payable without unapproving it or approving it again. This does not depend on the workspace's reimbursement method.

**Important:** The other selected reports and their report-level comments are permanently deleted. Their comments are not copied to the report you keep.

---

## How to Delete Expenses from a Report

**Delete expenses on web**

1. Open the draft report.
2. Check the box next to each expense you want to delete. The selection bar appears at the bottom of the expense list.
3. On the selection bar, choose **More**.
4. Select **Delete**.

**Delete expenses on mobile**

1. Open the draft report.
2. Press and hold one expense, tap **Select**, then tap each other expense you want to delete.
3. Tap **Selected**, then tap **Delete**.

---

## How to Edit Expenses in Approved or Paid Reports

If you want to combine Approved reports rather than edit individual expenses, workspace admins can [merge the reports without unapproving them](#how-to-merge-reports).

Apart from a Workspace Admin attaching or replacing a receipt, Approved and Paid reports are locked for editing. To make other changes:

1. Open the report.
2. Click **More > Cancel payment** (if Paid).
3. Then select **More > Unapprove**.

**Cancel payment** is only offered to the report’s **Payer**, or — on a workspace that tracks payments made elsewhere — to a member with edit access to the **Payments** section of **Workflows**. Learn more about [who can cancel a payment on a report](articles/new-expensify/reports-and-expenses/Expense-and-Report-Actions#who-can-cancel-a-payment-on-a-report).

After it’s unapproved:
  - The member can select **More** > **Undo Submit**.
  - They can now edit or remove expenses before resubmitting.

**Important**: If the report was exported to an accounting system, delete the exported data there before exporting again.

---

## How to view and use the expense table

Reports with multiple expenses show an expense table. On an expense report with one expense, select **More (⋮) > Switch to table view** to show the table, or **More (⋮) > Switch to expense view** to return to expense view.

The expense table shows the following default columns:

  - Receipt
  - Date
  - Merchant
  - Reimbursable
  - Card
  - Description
  - Total
  - Amount
  - Category
  - Workspace violations, if applicable

Additional columns can be enabled from the **Columns** picker:

  - Attendees
  - Billable
  - Category GL code
  - Custom field 1
  - Custom field 2
  - Exchange rate
  - International reimbursement IDs
  - MCC
  - Per attendee
  - Posted
  - Purchase amount
  - Tag
  - Tag GL code
  - Tax
  - Tax code
  - Tax rate
  - Withdrawal ID

Selecting a row opens the full expense details in a side panel (web) or details screen (mobile). Additional details selected in **Columns**, such as **Purchase amount**, also appear as read-only fields in expense details and single-expense reports.

---

## How to sort the expense table in a report

When you open a report, the expense table is sorted by **Date**, oldest expense first.

The table always follows the column you sort by. An expense with a violation is not moved to the top of the table — it stays in its normal position for the column you are sorting by.

To change the sort order:

1. Open the report.
2. Click a column header, such as **Date** or **Merchant**, to sort the table by that column.
3. Click the same column header again to reverse the order.

Sortable column headers are only available on web at wider screen widths. On mobile and on narrow screens, expenses stay in the default **Date** order.

## How to sort expenses when the table is grouped

If you group the expense table with the **Group by** button and choose **Category** or **Tag**, sorting applies inside each group:

- Group headers stay in alphabetical order no matter which column you sort by.
- The **Uncategorized** group (or **No tag**, when you group by **Tag**) is always listed last.
- Clicking a column header reorders the expenses inside each group.

To stop grouping, click **Group by** and select **None**.

## How to use comments and collaboration on a report

Every report has a comment thread where you can:
  - Add comments below the expense table or on individual expenses
  - Use @mentions to notify teammates
  - Upload documents to support conversations

Comments update live for everyone with access to the report.

---

# FAQ

## Why can’t I find a report I just created?

You may be filtered into a different workspace or be using a mismatched search term. Clear filters or use a broader search.

## Why can’t I submit a report?

  - The report has no expenses.
  - The report is already submitted.
  - A receipt is still being SmartScanned.
  - Every transaction on the report is a pending card transaction.

[Learn why a report with pending card transactions can't be submitted](/articles/new-expensify/reports-and-expenses/Create-and-Submit-Reports#why-cant-i-submit-a-report-with-pending-card-transactions).

## Why can’t I move, edit, or delete expenses in a report?

  - You don’t have permission to edit the report.
  - The report is approved or paid.
  - The destination report already has 500 expenses (the per-report limit).

**Solution**: Ask a Workspace Admin to unapprove the report, or retract it if you submitted it. If the destination report is at the 500-expense limit, move some expenses out of it or choose a different destination report.

## Why don’t expenses with violations appear at the top of the report?

The expense table follows the column you sort by, so an expense with a violation sits in its normal position for that column rather than at the top of the table. Violations are still shown in red on the expense row, so you can spot them wherever they fall in the order.

## Why is the order in a report different from the order in the report preview?

The report preview in a chat and the expense table in a report use different orders. The preview shows expenses that need your attention first, while the expense table follows the column you sort by.
