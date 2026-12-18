---
title: Create Expense Categories
description: Add categories to use for coding expenses and control which categories workspace members can use.
keywords: [New Expensify, expense categories, GL codes, payroll codes, chart of accounts, import categories, expense coding, add category from expense, create category inline, receipt requirements, require receipts over, require itemized receipts over, CSV import categories, description hint, category description hint, remind members what to write in description, auto-categorize new expenses, turn off auto-categorization]
internalScope: Audience is workspace admins. Covers creating, importing, enabling, and managing expense categories, including per-member category visibility, GL and payroll codes, receipt requirement columns in CSV import, inline category creation from the expense flow, and adding a Description hint to a category. Does not cover personal expense rules or accounting integration setup.
---

# Create Expense Categories

In Expensify, categories represent your **chart of accounts, GL accounts, expense accounts**, or other financial coding used for reporting and accounting.

Workspace Admins can create categories manually, or import them automatically when connecting an accounting system such as QuickBooks, Xero, NetSuite, or Sage Intacct. Once categories are available, they can be enabled or disabled as needed. Over time, Expensify also learns how categories are applied to specific merchants and suggests them automatically.

The **Categories** table displays the category **Name**, **GL code** (if assigned), the assigned **Approver** (on the Control plan), and whether it's **Enabled** for workspace members to use. On the Control plan, the table also displays a **Payroll code** column when payroll codes are assigned. This column is only available on web. It isn't available on mobile. You can search categories by payroll code or select the **Payroll code** column header to sort them.

![The Categories tab]({{site.url}}/assets/images/NewExpensify_ManageCategories_1.png){:width="100%"}

---

## How to add or delete categories manually

1. In the navigation tabs (on the left on web, at the bottom on mobile), select **Workspaces > [workspace name]**.
2. Select **Categories**.
3. Select **Add Category** in the top-right corner.
4. Enter a category name and select **Save**.

To delete a category:
1. Click the category from the list.
2. Click the **three-dot menu** in the top-right corner.
3. Select **Delete category**.

---

## How to add a category while creating or editing an expense

Workspace Admins can also create a new category directly when creating or editing an expense, without navigating to workspace settings first. This option is available when no accounting integration is connected to the workspace.

1. While creating or editing an expense, tap the **Category** field.
2. Tap the **+** icon in the top-right corner.
3. Enter a category name.
4. Tap **Save**.

The new category is immediately applied to the expense and added to the workspace's category list.

---

## How to upload categories using a CSV file

1. In the navigation tabs (on the left on web, at the bottom on mobile), select **Workspaces > [workspace name]**.
2. Select **Categories**.
3. Click the **three-dot menu**, then select **Import Spreadsheet**.
4. Format your spreadsheet using the supported columns listed below.
5. Download the template using **Download CSV** if needed.
6. Upload your completed file and follow the prompts to map each column.

The following columns are supported:

| Column | Required | Plan |
|---|---|---|
| **Name** | Yes | All |
| **Enabled** | No | All |
| **GL Code** | No | Control |
| **Require receipts over** | No | Control |
| **Require itemized receipts over** | No | Control |
| **Payroll code** | No | Control |
| **Require description** | No | Collect, Control |
| **Description hint** | No | Collect, Control |
| **Flag amounts over** | No | Collect, Control |
| **Expense limit type** | No | Collect, Control |

The **Require description**, **Description hint**, **Flag amounts over**, and **Expense limit type** columns are available when **Rules** is enabled for the workspace. For **Expense limit type**, use `expense` (**Individual expense**) or `daily` (**Category total**).

For the **Require receipts over** and **Require itemized receipts over** columns, use one of the following values:

- `default` — Keep the existing workspace or category setting (no change).
- `required` — Always require a receipt (or itemized receipt), regardless of amount.
- `not_required` — Never require a receipt (or itemized receipt).
- A number (e.g., `25`) — Require a receipt (or itemized receipt) for expenses over that amount.

---

## How to enable or disable categories

Once categories are added (manually or via import), they can be toggled on or off.

1. In the navigation tabs (on the left on web, at the bottom on mobile), select **Workspaces > [workspace name]**.
2. Select **Categories**.
3. Click a category.
4. Use the toggle to enable or disable it.

Select the checkboxes next to the categories you want to update, then access bulk actions:
- On web with a wide screen: Use the selection bar.
- On mobile or a narrow screen: Select the button showing the number of categories selected (for example, **2 selected**).

**Note:** GL and payroll code import is available on the Control plan only.

---

## How to control which categories a member can use

On the Control plan, workspace admins can use **Category visibility** to limit which enabled categories individual members can use for their expenses. By default, all enabled categories are available to every member.

[Learn how to set a member's Category visibility](/articles/new-expensify/workspaces/Manage-Workspace-Members-and-Access#how-to-set-a-members-category-visibility).

Category visibility works differently from disabling a category:

- **Disabled categories** are unavailable to everyone in the workspace.
- **Category visibility restrictions** limit which enabled categories an individual member can use without affecting other members.

New categories, including those imported from an accounting integration, are available to all members by default.

Category visibility restrictions apply to members' own expenses, including those of workspace admins. However, admins and approvers can still access all enabled categories when editing another member's expense.

---

## How to add or edit GL codes or payroll codes

Workspaces on the Control plan can assign optional GL codes and payroll codes to each category. Payroll codes are not visible to members. GL codes are hidden from members by default but can be shown by enabling **Show GL codes when categorizing expenses**. Both codes can be exported for accounting purposes.

To add a GL code or payroll code to a category:

1. In the navigation tabs (on the left on web, at the bottom on mobile), select **Workspaces > [workspace name]**.
2. Select **Categories**.
3. Select a category to open it's detail panel.
4. Input a number in the **GL Code** or **Payroll Code** field.
5. Select **Save**.

![In the Workspace > Categories setting, the right-hand panel is open and the GL and Payroll code setting is highlighted.]({{site.url}}/assets/images/NewExpensify_ManageCategories_2.png){:width="100%"}

---

## How to show GL codes to members when categorizing expenses

Workspaces on the Control plan that have GL codes assigned to categories can display those GL codes to members when categorizing expenses.

1. In the navigation tabs (on the left on web, at the bottom on mobile), select **Workspaces > [workspace name]**.
2. Select **Categories**.
3. Select **More**.
4. Enable **Show GL codes when categorizing expenses**.

Once enabled, the GL code appears next to each category name when categorizing expenses. This setting is only available when categories are enabled and at least one category has a GL code assigned.

---

## How to configure Category Rules

Category Rules let you control how specific categories behave. You can require additional information, assign approvers, or set spending thresholds for individual categories.

Open a category to set the two options that live on the category itself:

1. In the navigation tabs (on the left on web, at the bottom on mobile), select **Workspaces > [workspace name]**.
2. Select **Categories**.
3. Select a category to open its settings panel.
4. Set either of the following:
   - **Approver** – Assign a specific approver for expenses in this category.
   - **Description hint** – Remind members what information to provide when they use this category.

Everything else is created as a rule. The **Category rules** section at the bottom of the category lists the rules that already apply to it.

1. Select a category to open its settings panel.
2. In the **Category rules** section, click **Create new rule**.
3. Choose what the rule should do:
   - **Flag for review** – Flag expenses in this category when the individual expense amount, or the daily category total on a report, goes above an amount you set.
   - **Require fields** – Require a description, attendees, a receipt, or an itemized receipt for this category, or waive a receipt or itemized receipt requirement.
   - **Apply expense defaults** – Set a default tax rate for this category ([Taxes](https://help.expensify.com/articles/new-expensify/workspaces/Track-Taxes) must be enabled on the workspace).
4. Configure the rule and click **Save rule**.

You can also create and manage these rules from the **Flag for review**, **Field requirements**, and **Expense defaults** tabs of the **Rules** page. [Learn how to configure Workspace Rules](/articles/new-expensify/workspaces/Workspace-Rules).

Category Rules apply to all members who use that category. If both a Category Rule and a workspace-wide rule apply to the same expense, the Category Rule takes priority.

---

## How to add a Description hint to an expense category

A **Description hint** tells members what to write in the **Description** field when they use a category. For example, you can ask for a campaign name on an Advertising expense.

The **Description hint** setting appears on a category once **Rules** is enabled on the workspace, which requires the Control plan.

1. In the navigation tabs (on the left on web, at the bottom on mobile), select **Workspaces > [workspace name]**.
2. Select **Categories**.
3. Select a category to open its settings panel.
4. Select **Description hint**.
5. Enter the hint in the **Hint** field. Keep it short.
6. Select **Save**.

To remove the hint, clear the **Hint** field and select **Save**.

---

## Where members see the Description hint

The hint appears as text below the **Description** field on the expense, both while creating a new expense and while editing an existing one. It shows as soon as the member selects that category, and only members who use that category see it.

The hint is a reminder, not a requirement. To make a description mandatory, create a **Require fields** rule for the category and require a description.

---

## How to apply categories automatically

Expensify offers two ways to automatically apply categories based on merchant:

## How learned categorization works

Expensify learns your category preferences over time and suggests them automatically based on the merchant.

- If you manually change a category, Expensify remembers the update.
- Existing expenses are not updated retroactively.
- These suggestions are based on patterns and may vary by user.
- This is on by default. To stop new expenses from being categorized automatically, a Workspace Admin can go to **Workspaces > [workspace name] > Categories > More** and disable **Auto-categorize new expenses**.

When a member has category restrictions, AI auto-categorization chooses only from their allowed categories. If there is no confident match, it leaves the category blank. For expenses created on someone else’s behalf, it uses the expense owner’s category visibility. Changing visibility does not automatically recategorize existing expenses.

Merchant rules, card MCC defaults, and SmartScan category groups can still apply their configured category. If that category is not allowed for the member, the expense receives a **Category not allowed** violation.

## How to set default categories by MCC code

Expensify can automatically assign a default category based on the merchant's MCC (Merchant Category Code). For example, you can set all airline expenses to default to a **Travel** category. These defaults are rules on the **Expense defaults** tab of the **Rules** page.

To manage MCC default categories:

1. In the navigation tabs (on the left on web, at the bottom on mobile), select **Workspaces > [workspace name]**.
2. Select **Rules**.
3. Open the **Expense defaults** tab.
4. Click the rule whose condition is **Merchant type is** for the merchant type you want to change, then update the category it applies.
5. Click **Save rule**.

## How Workspace Merchant Rules apply categories

Workspace Admins can configure [**workspace expense defaults**](/articles/new-expensify/workspaces/Workspace-Rules#how-to-apply-expense-defaults-on-the-expense-defaults-tab) to apply consistent categories based on merchant name across all workspace members.

- Rules apply across all expenses on the workspace.
- Rules take precedence over learned suggestions.
- If a category is already set manually, Expensify won't override it.

---

# FAQ

## Can I edit categories on a submitted expense report?

Yes, until an expense is approved or reimbursed. Approvers can also edit categories—even post-approval—by taking control of the report.

## Can I see an audit trail of category changes?

Yes. When a category is manually edited, the change is logged in the related expense chat.

Changes to a member’s **Category visibility** are recorded in the workspace’s **#admins** room.

## Why does an expense show Category not allowed?

The expense uses a category the member does not have access to. This can happen when an admin changes the member’s category visibility after an expense was coded, or when a rule or default applies a restricted category. Visibility changes update violations on open and submitted reports, but do not automatically recategorize the expenses.

Recode the expense to an allowed category, or ask a workspace admin to restore access. Either action clears the violation. This violation alone does not prevent report submission. Unlike **Category no longer valid**, it does not mean the category is disabled for the whole workspace.

## Why can’t I disable a category?

You cannot disable a category if doing so would leave a restricted member without an enabled category. Give the affected member access to another enabled category first.

## What happens if a member’s last available category is deleted?

Their restriction is cleared, restoring access to all enabled categories. The same happens if an accounting sync disables their last available category. Review their category visibility afterward.

## What happens if a category is disabled in my accounting system?

It will be removed from the workspace’s category list. However, it will remain visible on previously submitted or drafted reports where it was already applied.

## What happens to an expense if its category is disabled on the workspace?

If categories are disabled on the workspace while an expense still has a category applied, the **Category** field stays on the expense with a **Category no longer valid** violation.

To resolve the violation, select the **Category** field on the expense. A **Category disabled** alert appears with options for managing the disabled category.

Alternatively, you can enable tags on the workspace to edit the category directly.

## How can members see GL codes?

GL codes are hidden from members by default. On the Control plan, a Workspace Admin can make them visible by going to **Workspaces > [workspace name] > Categories > More** and enabling **Show GL codes when categorizing expenses**. Once enabled, the GL code appears next to each category name when categorizing expenses.
