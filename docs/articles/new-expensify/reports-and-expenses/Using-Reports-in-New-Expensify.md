---
title: Using Spend in New Expensify
description: Learn how to use Spend in New Expensify to search, filter, customize columns, and save searches for expenses, invoices, trips, and chats.
keywords: [Spend, New Expensify, report filters, search commands, custom columns, saved searches, share saved search, My expenses saved search, default saved search, group expenses, invoices, expenses, chats, trips, reimbursement tracking, view expenses, customize report view, reporting table columns, Tag GL code, Category GL code, Paid by column, Paid by filter, who paid a report, Edit columns, Display menu, Converted amount, converted currency]
---

<div id="new-expensify" markdown="1">

Use the **Spend** tab in New Expensify to view and manage expenses, invoices, trips, chats, and more. You can search with keywords, apply filters, customize columns, and save searches to reuse later.

---

# Where to find Spend in New Expensify

- **Web:** Go to the **Spend** tab in the navigation on the left.
- **Mobile:** Tap **Spend** in the navigation tabs at the bottom.

You can also open **Spend** by clicking the magnifying glass icon in the top-right corner.

---

# What you can view in Spend

Under **Spend**, the **Explore** section includes **Reports**, **Expenses**, and **Chats**. Choose **Reports** to view and filter expense reports; choose **Expenses** or **Chats** for those lists. From Spend you can also search other types (invoices, trips, tasks):

- **Reports** — expense reports
- **Expenses** — individual expenses
- **Chats** — conversations
- **Invoices**, **Trips**, and **Tasks** — from Spend search

Each type has its own filters and search options.

---

# How to filter in Spend

Filter reports by type, status, category, or date to find specific information.

1. Go to the **Spend** tab.
2. Enter a keyword in the search bar (optional). 
3. Choose a type tab - **Expense**, **Expense Report**, **Chat**, **Invoice**, **Trip**, or **Task**.
4. Click **Filters**.
5. Select filters such as:
   - **Date:** This month, last month
   - **Status:** Outstanding, Paid
   - **From:** You, or someone else
   - **Transaction ID**: Find a specific expense by its transaction ID. Enter multiple IDs separated by commas to find several expenses.
   - **Converted amount:** Filter expenses by their amount in the workspace currency, or choose a currency to compare expenses in that currency.
   - **Paid by:** The member who paid the report. On both the **Expense** and **Expense Report** types, this sits directly below **Paid**.
   - **Approval change:** In **Spend > Reports**, find reports where someone used **Change approver**. Choose **Bypass**, **Add**, or **Reassign**, or choose **None** for reports with no approval changes.
6. Click **View Results** to see the filtered results.

<!-- SCREENSHOT:
Suggestion: The Spend tab on web with the Expense Report type selected and the Filters panel open, scrolled so that Paid status and Paid by are both visible, and with the Filters, Display, Save, and Create controls visible in the toolbar above the table.
Location: Immediately after the filter steps in "How to filter in Spend"
Purpose: The previous screenshot showed a Columns control that no longer exists and a filter list without Paid status or Paid by, so members hunting for those controls were sent to the wrong place. A current capture confirms the toolbar controls and where the Paid by filter sits.
-->

---

## How to customize the Spend column view 

On web, you can customize which columns appear when viewing **Reports** or **Expenses** under **Explore**. This helps surface key details and tailor the view to your workflow. In a wide browser window, drag the right edge of a resizable column heading, such as **Merchant**, to adjust its width.

To customize columns:

1. Go to the **Spend** tab on the left (web only).
2. Run a search or apply filters if needed.
3. Click **Display**, then select **Edit columns**.
4. Use the checkboxes to show or hide specific columns.
5. Drag and drop columns to rearrange their order.
6. Click **Save** to save your column layout.

You can choose from a wide range of columns, including:

- **Avatar** – The profile image of the report submitter
- **Date** – When the report or expense was created
- **Transaction ID** – The unique identifier for each expense, available in **Expenses**
- **Submitted** – The date the report was submitted for approval
- **Paid** – The date the report was paid
- **Total** – The total amount of the report or expense
- **Converted amount** – In **Spend > Expenses**, shows each expense in its workspace currency, or its original currency if it has no workspace. The table heading is **Converted**; select it to sort by converted amount.
- **Workspace** – The workspace the report belongs to
- **Paid status** – The payment stage of a paid report: **Marked as paid**, **Withdrawing**, or **Confirmed**
- **Paid by** – The member who paid the report. This stays blank until the report is paid, and it updates as soon as you pay the report from **Spend**
- **Approval change** – In **Spend > Reports**, shows **Bypass**, **Add**, or **Reassign** changes made with **Change approver**; blank if there are none. Select this column in **Display > Edit columns** to show it.
- **Action** – Shows available actions like approve or reject
- **MCC** – The Merchant Category Code from the transaction
- **Tax code** – The tax code applied to the expense
- **Category GL code** – The general ledger (GL) code from the expense's category
- **Tag GL code** – The general ledger (GL) code from the expense's tag
- **Custom field 1** – The Custom field 1 value set for the report submitter
- **Custom field 2** – The Custom field 2 value set for the report submitter
- **International reimbursement IDs** – The reference IDs for international reimbursements on the report

To view the full list of available columns, click **Display** in the **Spend** tab, then select **Edit columns**.

---

# How to group expenses by category or tag using Report Layout

Report Layout lets you group expenses inside a report to make reviews faster and easier.

To group expenses:

1. Open a report that contains more than one expense.
2. Click the **More** icon (three dots) in the top-right corner of the report.
3. Select **Group by category**, **Group by tag**, or **Don’t group**.

Your selected layout will be remembered and applied to other reports you view.

# How to use Spend search query commands

Use search commands in the search bar to run advanced queries based on specific fields. 

## Examples for employees

Below are some example queries you can use depending on your role:

- Draft expenses:  
  `type:expense status:draft from:you@domain.com`

- Approved cash expenses:  
  `type:expense status:approved expense-type:cash from:you@domain.com`

## Examples for Workspace Admins

- All Meals & Entertainment expenses:  
  `type:expense category:Meals & Entertainment`

- Unapproved expenses:  
  `type:expense status:unapproved`

- Approved expenses not reimbursed:  
  `type:expense status:approved`

- Card spend from December 2024:  
  `type:expense expense-type:card posted>=2024-12-01 posted<=2024-12-31`

---

# How to save a search

1. Run a search with filters or search commands.
2. Click **Save**.
3. Enter a name, or use the suggested one.

To view saved searches:

- **Web:** Go to the **Saved** section in the left-hand sidebar.
- **Mobile:** Tap the **Type** dropdown at the top and select **Saved**.

Saved searches are listed in alphabetical order by name.

To update a saved search, change its filters while viewing it, click **Save**, then select **Update existing**. To keep the original and save your changes as a new search, select **Create new** instead. You can rename, share, or delete a saved search by selecting the three dots **(⋮)** next to it. Selecting **Share** copies the search URL to your clipboard.

## Why you have a My expenses saved search

If you both submit and approve expenses, Expensify automatically adds a **My expenses** saved search to the **Saved** section the first time you visit **Spend**. It filters to expenses you submitted so you can quickly review your own spend.

This saved search is created only once. If you rename or delete it, Expensify will not add it back.

---

# Report types

Each report type has specific filters and search tools for finding the information you need. 

## Expenses

- Filter by status: Unreported, Draft, Outstanding, Approved, Paid, or Done
- Search by merchant, category, or tag
- Helpful for tracking unsubmitted or reimbursed expenses

## Reports

- Filter by status: Draft, Outstanding, Approved, Paid, or Done
- Search by submitter or workspace
- Ideal for surfacing reports that need approval or reimbursement

## Chats

- Filter by: Unread, Draft, or All
- Search by participant or keyword
- Helps you find conversations linked to expenses, reports, or actions

## Invoices

- Filter by status: Outstanding or Paid
- Search by client, due date, or amount
- Great for reviewing invoice history and payment status

## Trips

- Filter by status: Current or Past
- Search by location, travel dates, or traveler
- Use to view trip details, scheduled travel, and related expenses

## Tasks

- Filter by: Outstanding or Completed
- Search by assignee or keyword
- Use for tracking open setup steps or action items

---

# FAQ

## Why can’t I see some filters?
Filters are enabled incrementally. If a filter isn’t visible, ensure that your workspace or account settings support the relevant feature (e.g., categories, statuses).

## Why are my mobile and desktop report experiences slightly different?
Expensify ensures cross-platform consistency where possible. However, certain features (like customizable columns) are only available on web for larger screen layouts.

## How do I find unsubmitted reports?
1. Go to the **Spend** tab.
2. Select **Expense** from the Type filter.
3. Apply the **Draft** filter to view all unsubmitted reports.

## Why can I see another member's Draft reports
If you're an approver in a member's approval workflow or a Workspace Admin, you can view that member's reports in **Spend > Reports**, including Draft (unsubmitted) reports.

A Draft report you can see in **Reports** won't appear under **Needs approval** until the member submits it.

## Can I change which columns appear in my reports?
Yes! You can choose which columns to show or hide in the **Reports** and **Expenses** views on web. Click **Display**, then select **Edit columns**, to customize your table layout.

## Can I reorder the columns?
Absolutely. Just drag and drop the columns in the order you prefer within the **Edit columns** panel.

## Can I save different column views?
Yes. Each saved search stores your column layout, filters, and sorting preferences. You can save multiple versions for different workflows.

## Are custom columns available on mobile?
No. The mobile experience uses a simplified card layout and does not support customizable columns.
