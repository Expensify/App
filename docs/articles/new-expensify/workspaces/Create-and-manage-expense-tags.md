---
title: Create and Manage Expense Tags
description: Add tags to use for coding expenses.
keywords: [New Expensify, expense tags, class tracking, cost center, import tags, coding expenses, tag GL code, multi-level tag GL code, dependent tag GL code, tag approver, tag rules, tag approval]
internalScope: Audience is Workspace Admins. Covers enabling, creating, importing, activating, and managing expense tags, including multi-level tags, tag GL codes, and tag approvers (Tag Rules) and how Tag/Category/workspace approvers combine in the approval chain. Does not cover personal expense rules or accounting system configuration.
---

# Create and Manage Expense Tags

Tags help you code expenses for accounting and reporting (for example: cost centers, classes, projects, locations, customers, or jobs).

Workspace Admins can:
- Create tags manually.
- Import tags using a spreadsheet.
- Sync tags from an accounting integration (for example: QuickBooks Online, Xero, NetSuite, Sage Intacct).

Over time, Expensify also learns your tag preferences and applies them automatically.

![The Tags tab]({{site.url}}/assets/images/NewExpensify_ManageTags_3.png){:width="100%"}

---

## How to enable Tags on a workspace

Before you can manage tags, you need to enable the **Tags** feature for your workspace.

1. In the **navigation tabs** (on the left on web, and at the bottom on mobile), select **Workspaces** > **[workspace name]**.
2. Select **More Features**. 
3. In the **Organize** section, enable **Tags**. 

---

## How to create a tag manually

1. In the navigation tabs (on the left on web, and at the bottom on mobile), select **Workspaces** > **[workspace name]**
2. Select **Tags**.
3. Choose **Add tag**
4. Enter a tag name and select **Save**.

---

## How to import single-level Tags using a spreadsheet

Use this option when you want one flat list of tags (for example: Marketing, Sales, IT) and your workspace isn't connected to an accounting integration.

1. In the navigation tabs (on the left on web, and at the bottom on mobile), select **Workspaces** > **[workspace name]**
2. Select **Tags**.
3. Select **More** > **Import spreadsheet**
   - If no tags exist yet, select **Import** from the Tags page.
4. Choose **Single level of tags**.
5. Select **Choose file** then upload your spreadsheet. 
6. Map the required columns:
      - Name
      - Enabled
      - Tag GL Code (Optional)
7. Select **Import**. 

**Note:** Importing a new file will replace your existing tag list.

---

## How to import multi-level Tags using a spreadsheet

Use this option when you want multiple tag levels (for example: Department and Location). Multi-level tags are available on Control workspaces only.

If your workspace is connected to an accounting integration, you can append custom tag lists without replacing your accounting tag lists. This is available when your existing tags are single-level or independent multi-level tags, not dependent tags. Appended custom tag lists are always independent.

1. In the navigation tabs (on the left on web, on the bottom on mobile), select **Workspaces > [workspace name] > Tags**.
2. Select **More (⋮)**, then select **Append custom tag list** if your workspace is connected to an accounting integration. Otherwise, select **Import spreadsheet**.
   - If no tags exist yet and your workspace isn't connected to an accounting integration, select **Import** from the **Tags** page.
3. If your workspace isn't connected to an accounting integration, choose **Multi-level tags**. Appending custom tag lists skips this choice.
4. Select **Choose file**, then upload your CSV or TSV file.
5. Enable or disable the import settings to match your file:
      - **The first row is the title for each tag list**
      - **These are independent tags** (not shown when appending custom tag lists)
      - **There is a GL code in the adjacent column**
6. For independent tags, including appended custom tag lists, select **Next**, review the preview, then select **Import**. For dependent tags, select **Import** directly.

The linked templates can be used to import multi-level tags: 
- [Dependent tags with GL codes](https://help.expensify.com/assets/Files/Dependent+with+GL+codes+format.csv)
- [Dependent tags without GL codes](https://help.expensify.com/assets/Files/Dependent+without+GL+codes+format.csv)
- [Independent tags with GL codes](https://help.expensify.com/assets/Files/Independent+with+GL+codes+format.csv)
- [Independent tags without GL codes](https://help.expensify.com/assets/Files/Independent+without+GL+codes+format.csv)

**Notes:**
 - Only CSV and TSV files are supported for multi-level tag imports.

---

## How single-level Tags and multi-level Tags affect tag fields on expenses

Single-level Tags and multi-level Tags determine how many tag fields appear on each expense. This directly controls how many “layers” of coding members must complete when submitting expenses.

**Single-level tags:**
- Members see one Tag field on expenses. 
- They select one value from a single list (for example: Marketing, Sales, IT).
- Best when you only need one layer of coding.

Example: If you use single-level Tags for Department, members will see one field labeled **Tag** and choose one department.

**Multi-level tags**

- Members see **multiple Tag fields** (one for each level you configure).
- Each level appears as its own field on the expense. 
- Best when you need multiple layers of coding (for example: Department and Location).

**Note:**
- With single-level Tags, you can edit or delete individual tags directly in the workspace.
- With multi-level Tags, you must update and re-import your spreadsheet to make changes. The exception is tag GL codes, which you can edit directly in the workspace.

---

## How dependent and independent multi-level Tags work

When using multi-level Tags, you must choose whether the tag levels are **dependent** or **independent**. This determines whether selecting one tag filters the available options in the next level.

**Dependent Tags**

- Lower-level tag options depend on the selection made in the level above.
- When a member selects a value in Level 1, the options in Level 2 (and Level 3, etc.) are filtered to only the valid combinations from your spreadsheet.
- If a selection leaves only one valid option in the next level, that value is filled in automatically.
- Best when only specific tag combinations are allowed.

Example:

If Level 1 is **State** and Level 2 is **City**, selecting `California` in Level 1 would limit Level 2 options to:
- San Francisco  
- San Diego  
- Los Angeles  

Members would not see cities that don’t belong to California.

**Independent Tags**

- Each tag level is its own separate list.
- Selecting a tag in one level does not filter the available options in other levels.
- Best when all combinations across levels are allowed.

Example:

If Level 1 is **Department** and Level 2 is **Location**, members can choose any department with any location.

When importing multi-level tags without an accounting connection, enable **These are independent tags** to import the levels as independent. If this option is disabled, the tags will be imported as dependent. Appended custom tag lists are always independent, so this setting isn't shown when appending.

---

## How to delete expense tags

1. In the **navigation tabs** (on the left on web, and at the bottom on mobile), select **Workspaces** > **[workspace name]**.
2. Select **Tags**.
3. Select one or more tags. 
4. Choose **Selected** in the top right. 
5. Select **Delete tag**.

**Note:** For multi-level tags, individual tags can’t be deleted manually. Upload a new spreadsheet without the tags you want removed.

---

## How to add or edit a tag GL code

Workspaces on the Control plan can assign a GL code to each tag for exporting purposes. This includes single-level tags and every level of dependent or independent multi-level tags. By default, tag GL codes are not visible to members, but you can choose to show them in the tag picker.

1. In the **navigation tabs** (on the left on web, and at the bottom on mobile), select **Workspaces** > **[workspace name]**.
2. Select **Tags**.
3. If you use multi-level tags, select the tag list for the level you want to update (for example: **State**, **Region**, or **City**).
4. Select a tag to open its detail panel.
5. Select **GL code**, enter or update the code, then select **Save**.

For dependent multi-level tags, each GL code is saved to the tag you selected under its parent tags. If the same tag name appears under different parents (for example: **Springfield** under both **Illinois** and **Missouri**), each one keeps its own GL code.

---

## How to show tag GL codes when selecting a tag

By default, tag GL codes are hidden from members. Workspace Admins on the Control plan can turn on a setting that displays each tag's GL code in the tag picker, so members can see and search by GL code when selecting a tag on an expense.

1. In the **navigation tabs** (on the left on web, and at the bottom on mobile), select **Workspaces** > **[workspace name]**.
2. Select **Tags**.
3. Select **More**.
4. Enable **Show GL codes when selecting a tag**.

Once enabled, each tag displays its GL code as a second line beneath the tag name in the tag picker, and members can search for a tag by its GL code.

If a GL code isn't displayed, it isn't available for that tag in your accounting system. Add the GL code in your accounting system and sync the connection, or add it directly in Expensify if your tags aren't managed by an accounting connection.

**Note:** This setting only appears when GL codes are enabled for the workspace.

---

## How Expensify suggests Tags automatically

Expensify may suggest Tags based on how similar expenses were coded previously.

**Note:** Manually applied tags are not overwritten automatically. Suggestions may vary by member and by merchant.

---

## How to assign an approver to a tag

You can require a specific person to approve any expense that uses a particular tag. This is useful when certain projects, departments, or cost centers need sign-off from a designated owner.

1. In the **navigation tabs** (on the left on web, and at the bottom on mobile), select **Workspaces** > **[Workspace name]**.
2. Select **Tags**.
3. Select a tag to open its detail panel.
4. Under **Tag Rules**, select **Approver**.
5. Choose the member who should approve expenses with this tag, then select **Save**.

Once set, any report that contains an expense with this tag is automatically routed to the Tag approver as part of the report's approval chain.

**Note:** Tag approvers are available on the **Control** plan only.

---

# FAQ

## Can I edit expense tags on a submitted expense report?

Yes. You can edit tags until the expense is approved or reimbursed.

Approvers can also edit tags after approval by taking control of the report.

## How does a Tag approver fit into the Workspace approval workflow?

Tag approvers are added to the beginning of a Workspace's approval workflow. When a report contains expenses assigned to a Tag with an approver, that approver must approve the report before it moves through the Workspace's standard approval workflow.

If a Category approver is also assigned, the Category approver approves before the Tag approver.

To learn how Category approvers, Tag approvers, and Workspace approvers work together, see [Set Category and Tag approvers](/articles/new-expensify/workspaces/Add-Approvals#set-category-and-tag-approvers).

## Can I see an audit trail of tag changes?

Yes. When a tag is changed manually, the update appears in the expense chat.

## What happens if a tag is disabled in my accounting system?

It will be removed from the workspace’s tag list. However, it will still appear on expenses or reports where it was previously applied.

## What happens to an expense if its tag is disabled on the workspace?

If tags are disabled on the workspace while an expense still has a tag applied, the **Tag** field stays on the expense with a **Tag no longer valid** violation.

To resolve the violation, select the **Tag** field on the expense. A **Tag disabled** alert appears with options for managing the disabled tag.

Alternatively, you can enable tags on the workspace to edit the tag directly.

## Why can’t I enable multi-level tags?

Multi-level tags are available on Control workspaces only. If your Control workspace is connected to an accounting integration, manage accounting tags in your accounting system and sync them into Expensify. You can also use **Append custom tag list** in **Workspaces > [workspace name] > Tags > More (⋮)** to add independent custom tag lists alongside your accounting tags, provided your existing tags are single-level or independent multi-level tags.

## Can members see Tag GL codes?

By default, no. Tag GL codes are visible only to Workspace Admins. However, a Workspace Admin can enable **Show GL codes when selecting a tag** in **Tags** > **More** to display each tag's GL code in the tag picker for members. If that setting is off, you can still include the GL code in the tag name (for example: `1001 - Marketing`).

## Can I add GL codes to dependent multi-level tags?

Yes. Dependent multi-level tags support a GL code at each level, the same as independent multi-level tags. You can include GL codes in the adjacent columns when you import your spreadsheet, or edit a tag's **GL code** directly in the workspace.

## Why isn't a GL code displayed for a tag?

If **Show GL codes when selecting a tag** is on but a tag has no GL code next to it, that tag doesn't have a GL code available in your accounting system. Add the GL code in your accounting system and sync the connection so it appears in Expensify.
