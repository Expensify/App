---
title: Manage Workspace Members and Access
description: Learn how to change workspace member roles, remove members, set display names, update work arrangements and office assignments, and download a CSV.
keywords: [workspace members, change role, remove member, remove users, filter members, member display name, download members, export members, member CSV, workspace access, work arrangement, commute exclusions, exclude usual commute, office-based, remote or mobile, default work arrangement, mileage commute]
internalScope: Audience is workspace admins, people admins, and other members with access to workspace member settings. Covers changing existing members' roles, removing members individually or in bulk, filtering by role, setting display names, updating work arrangements and office assignments individually or in bulk, and downloading a member CSV. Does not cover inviting members, detailed role comparisons, or instructions for transferring workspace ownership.
contentType: task
platform: new-expensify
---

# Manage Workspace Members and Access

Use the workspace **Members** page to update member roles and details, remove members, filter the member list, or download a CSV.

To add a member to your workspace, see [Invite Members to a Workspace](/articles/new-expensify/workspaces/Invite-Members-to-a-Workspace). For a comparison of role permissions, see [Understand Workspace Roles and Permissions](/articles/new-expensify/workspaces/Understand-Workspace-Roles-and-Permissions).

## Who can change roles or remove members

**Workspace admins** can change members’ roles and remove members, including admins.

**People admins** can remove members or change their roles only between the following roles:

- Member
- Guest
- Auditor
- Approve-only

## How to change a member’s role

1. In the navigation tabs (on the left on web, at the bottom on mobile), select **Workspaces > [workspace name]**.
2. Select **Members**.
3. Select the member’s name.
4. Select **Role**.
5. Choose the new role and select **Save**.

On web, you can also hover over the member’s **Role** in the member list and select the pencil icon to change it.

### Why the authorized payer’s role can't be changed

You cannot change the role of the member designated as the workspace’s authorized **Payer**. Role-change options are hidden until a different payer is assigned.

To change their role, first go to **Workspaces > [workspace name] > Workflows > Payments** and set a different admin as the **Payer**. Then return to **Members** to change the previous payer’s role.

## How to set a member’s Category visibility

On the Control plan, workspace admins can use **Category visibility** to choose which enabled categories a member can use for their expenses. Categories must be enabled in the workspace before they can be assigned to a member.

1. In the navigation tabs (on the left on web, on the bottom on mobile), select **Workspaces > [workspace name] > Members**.
2. Select the member’s name.
3. Select **Category visibility**.
4. Select the categories the member can use. Use the search field to find specific categories.
5. Select **Save**.

The member’s details show **All categories** when access is unrestricted, or the number of available categories when restricted. To remove restrictions, select all enabled categories, then select **Save**. Each member must have access to at least one enabled category.

Category visibility restrictions apply when members categorize their own expenses, including workspace admins. However, admins and approvers can still select any enabled category when editing another member’s expense.

Changes to Category visibility are recorded in the workspace’s **#admins** room.

Learn how [Category visibility affects automatic categorization and expense violations](/articles/new-expensify/workspaces/Create-expense-categories#how-to-control-which-categories-a-member-can-use).

## How to remove a workspace member

1. In the navigation tabs (on the left on web, at the bottom on mobile), select **Workspaces > [workspace name]**.
2. Select **Members**.
3. Select the member you want to remove.
4. Select **Remove from workspace**.
5. Select **Remove** to confirm.

If the removed member is an approver on an outstanding report, the workspace owner replaces them as the approver. Learn more about [automatic approver reassignment](/articles/new-expensify/workspaces/Add-Approvals).

## How to remove multiple members from a workspace

On web:

1. In the navigation tabs on the left, select **Workspaces > [workspace name]**.
2. Select **Members**.
3. Select the checkboxes next to the members you want to remove.
4. From the selection bar, select **Remove members**. 
5. Select **Remove** to confirm.

On mobile: 

1. In the navigation tabs on the bottom, select **Workspaces > [workspace name]**.
2. Select **Members**.
3. Long press a member you want to remove and tap **Select**.
4. Select the checkboxes next to the members you want to remove.
5. Tap **Selected**.
6. Choose **Remove members**.
7. Select **Remove** to confirm.

The same role restrictions and automatic approver reassignment apply when removing multiple members.

## How to filter the Members table

You can filter the Members table by workspace role or approver assignment. The **Approvers** filter shows members designated as approvers, while **Approve-only** shows members assigned the Approve-only role.

1. In the navigation tabs (on the left on web, at the bottom on mobile), select **Workspaces > [workspace name]**.
2. Select **Members**.
3. Select **Filters**.
4. Select one or more role filters.
5. Select **Apply**.

## How to set a member’s display name

Workspace admins can set a display name for a member who has not added a name of their own. If the member has already set their name, only they can edit it.

1. In the navigation tabs (on the left on web, at the bottom on mobile), select **Workspaces > [workspace name]**.
2. Select **Members**.
3. Select the member you want to update.
4. Select **Display name**.
5. Enter a first and last name, then select **Save**.

The name applies in every workspace the member belongs to. After it is saved, **Display name** will not be editable and only the member can change it.

**Note:** You can only set a display name if the member has not added a name of their own. If the member has already set their name, only they can edit it. [Learn how to update your display name on your account](/articles/new-expensify/settings/Account-Settings#how-to-update-your-display-name-or-legal-name).

## How to set a member’s work arrangement for commute exclusions

On Control workspaces using **Exclude usual commute**, workspace admins can set each member’s **Work arrangement** to determine how commute exclusions apply to their mileage expenses.

Members use the workspace’s **Default work arrangement** unless an individual work arrangement has been set.

1. In the navigation tabs (on the left on web, on the bottom on mobile), select **Workspaces > [workspace name] > Members**.
2. Select the member’s name.
3. Select **Work arrangement**.
4. Choose **Office-based** or **Remote or mobile**. The change saves automatically.

The work arrangement determines which commute exclusions apply:

- **Office-based:** The member has a regular office commute. Direct home-to-office trips are excluded, and the usual one-way commute distance is subtracted from home-to-client or client-to-home trips.
- **Remote or mobile:** The member works from home or travels between locations without a regular office. Home-and-office commute exclusions do not apply.

Changes apply only to future mileage calculations. Existing mileage expenses are not recalculated.

[Learn how to enable home-and-office commute exclusions](/articles/new-expensify/workspaces/Set-distance-rates#-How-to-exclude-commutes-using-home-and-office-locations).

**Work arrangement** does not affect the **Remove fixed distance** method.

## How to assign an office location to a member

Workspace admins and people admins can assign members to an office. When the workspace uses **Exclude usual commute**, the assigned office is used to calculate the member's commute exclusion. Members without an individual assignment use the primary office.

Before assigning members, [add office locations to the workspace](/articles/new-expensify/workspaces/Set-distance-rates#how-to-add-office-locations-for-commute-exclusions). An existing **Company address** also counts as an office location.

1. In the navigation tabs (on the left on web, on the bottom on mobile), select **Workspaces > [workspace name] > Members**.
2. Select the member's name.
3. Select **Office location**.
4. Choose the office, then select **Confirm**.

Changes apply only to future mileage calculations. Existing mileage expenses are not recalculated.

## How to update office locations or work arrangements for multiple members

Workspace admins and people admins can change office assignments for multiple members at once. On Control workspaces using **Exclude usual commute**, they can also update work arrangements in bulk.

On web:

1. In the navigation tabs on the left, select **Workspaces > [workspace name] > Members**.
2. Select the checkboxes next to the members you want to update.
3. Select **Change office location** or **Change work arrangement** from the selection bar. If the action is not visible, select **More (⋮)** in the selection bar.
4. Choose an office, or choose **Office-based** or **Remote or mobile** for the work arrangement.
5. Select **Confirm**.

On mobile:

1. In the navigation tabs on the bottom, select **Workspaces > [workspace name] > Members**.
2. Long-press a member, then select **Select**.
3. Select the checkboxes next to the members you want to update.
4. Select the menu showing the number of selected members, such as **2 selected**.
5. Select **Change office location** or **Change work arrangement**.
6. Choose an office, or choose **Office-based** or **Remote or mobile** for the work arrangement.
7. Select **Confirm**.

Changes apply only to future mileage calculations. Existing mileage expenses are not recalculated.

## How to download a CSV of workspace members

Workspace admins, people admins, and editors on Submit workspaces can download a CSV of workspace members.

1. In the navigation tabs (on the left on web, at the bottom on mobile), select **Workspaces > [workspace name]**.
2. Select **Members**.
3. Select **More**.
4. Select **Download CSV**.

The file downloads to your device.

To export members from multiple workspaces into one CSV:

1. In the navigation tabs (on the left on web, on the bottom on mobile), select **Workspaces**.
2. Select the workspaces to export:
   - On web: Select their checkboxes.
   - On mobile: Long-press a workspace, select **Select**, then select the other workspace checkboxes.
3. Start the export:
   - On web: Select **Export members** from the selection bar. If it isn't shown, select **More (⋮)** first.
   - On mobile: Select the menu showing the number of selected workspaces, such as **2 selected**, then select **Export members**.

Members, auditors, card admins, and payments admins cannot download the workspace member list.

# FAQ

## Why can’t I edit a member’s display name?

Workspace admins can only set a display name for a member who hasn’t added a name of their own. Once a name is saved, only the member can change it. They can follow the steps to [update their account display name](/articles/new-expensify/settings/Account-Settings#how-to-update-your-display-name-or-legal-name).
