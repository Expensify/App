---
title: Add Approvals
description: Require report approvals in your Expensify workspace, including setting approval thresholds and over-limit approvers.
keywords: [New Expensify, approvals, report approvals, approving reports, approval workflow, workspace workflows, approver, final approver, approval chain, approval threshold, approval limit, over-limit approval, report amount limit, dollar limit approver, remove limit, remove approval limit, reassign approver, automatic approver reassignment, change approver workflow, approval workflow change message, admins room system message, automatic approval, approval audit, category approver, tag approver, category rules, tag rules, invite member to approval workflow, invite new user approval workflow, import workflows, import approval workflows, bulk approval workflows, spreadsheet import, approval limit format, over amount, approval type, multiple approval paths, multiple approvers, shared approver, audit team approver, forward to different approver, approval path per submitter, edit approvals in Expensify Classic]
internalScope: Audience is Workspace Admins and People Admins, covers enabling approvals and building default, custom, and multi-path approval workflows in New Expensify, does not cover Category and Tag approver setup or connecting a bank account.
---

Each Expensify workspace can be configured to require additional approvals for reports before payments are authorized. When approvals are enabled, admins can set a default approval workflow for all members or create custom workflows for individual members.

**Note:** Workspace Admins and People Admins can enable and configure approval workflows, including default and custom workflows, over-limit approvers, and approver assignment.

Once a member submits a report, it must be approved by each person in their workflow before it can be paid. You can also add an additional approver that is only required when a report exceeds a specific dollar amount.

---

# Enable Approvals for a Workspace

To enable approvals on a workspace you manage:

1. In the **navigation tabs** (on the left on web, and at the bottom on mobile), click **Workspaces**.
2. Click your workspace name to access the settings for that workspace.
3. In the left menu, click **Workflows**.
4. Open the **Approvals** tab and toggle on **Approvals**.

Enabling **Approvals** will reveal an option to set a default approval workflow for the workspace.

**Note:** If your workspace is connected to an HR integration such as Gusto or TriNet, approval workflows managed through that integration appear on the **Workflows** tab with the integration's indicator. To manage these approval settings, select **Workspaces > [workspace name] > Connections**, then select **Configure** next to the integration. [Learn about connecting Gusto to Expensify](/articles/new-expensify/connections/hr-and-people/Gusto) or [learn about connecting TriNet to Expensify](/articles/new-expensify/connections/hr-and-people/TriNet).

---

# Configure Approval Workflows

Set up default or custom approval workflows to route expenses through one or more approvers before they're paid. Default approval workflows are available on both Collect and Control plans, but custom workflows for specific members require the Control plan.

## Set the Default Approval Workflow

1. In the **navigation tabs** (on the left on web, and at the bottom on mobile), click **Workspaces**.
2. Click your workspace name to access the settings for that workspace.
3. In the left menu, click **Workflows**.
4. Open the **Approvals** tab. On the workflow where **Expenses from** is **Everyone**, click **Approver**.
5. In **Step 1**, select the approver's name and choose the first approver from the list of workspace members.
6. (Optional, Control plan) Select **Add step**, then **Add approver**, and choose the next approver. Repeat to add more approval steps.
7. (Optional, Control plan) To require an additional step only above a certain amount, select **Advanced**, then **Add condition** on that step. Choose **Only for reports over a set amount**, enter the amount in the **Report total** field, and select **Save**.
8. Select **Save workflow**.

Once the limit is set, the approver's row shows a hint such as `Reports above $100.00 forward to second-approver@company.com`.

**Note:** When approvals are enabled, a default workflow is required for the workspace.

## Set a Custom Workflow for Specific Members

1. Navigate to **Workspaces > [Workspace Name] > Workflows**.
2. On the **Approvals** tab, click **Add approval workflow**.
3. In **New workflow**, select **Workflow applies to** and choose the members whose expenses should follow this workflow. To add someone who isn't a workspace member yet, search for their email address and select them from the list. Select **Apply**.
4. If you selected someone who isn't a workspace member, select **Invite** on the **Workflow applies to** page to add them to the workspace and return to the workflow.
5. In **Step 1**, select **Add approver** and choose the first approver for their expenses.
6. (Optional) Select **Add step**, then **Add approver**, and choose the next approver. Repeat to add more approval steps.
7. (Optional) To require an additional step only above a certain amount, select **Advanced**, then **Add condition** on that step. Choose **Only for reports over a set amount**, enter the amount in the **Report total** field, and select **Save**.
8. Select **Save workflow**.

**Note:** Custom workflows are only available on the Control plan. To enable custom workflows, upgrade to the Control plan in Settings > Billing & Subscriptions.

## Send one approver's reports to different next approvers

An approver can forward to a different next approver depending on who submitted the report. This lets a shared reviewer — an audit team or an office manager, for example — sit in the middle of several approval paths without sending every report they approve down the same route.

For example, you can set up both of these approval paths on the same workspace:

- Employee A → Audit team → Manager A
- Employee C → Audit team → Manager C

The Audit team approves both reports, but each report continues to a different next approver.

To set this up, create a separate approval workflow for each submitter and give each one its own next approver after the shared approver:

1. In the navigation tabs (on the left on web, on the bottom on mobile), select **Workspaces > [Workspace Name] > Workflows**.
2. On the **Approvals** tab, click **Add approval workflow**.
3. On the **Expenses from** page, choose the member whose expenses should follow this path.
4. Click **Next**.
5. Select the shared approver as the first approver.
6. Click **Next**.
7. Use **Additional approver** to add the next approver for this submitter.
8. Click **Add workflow** to save.
9. Repeat these steps for each submitter who routes through the same shared approver to a different next approver.

Editing one of these workflows changes only that workflow. The other workflows that use the same approver keep their own next approvers.

**Note:** Multiple approval paths through the same approver require the Control plan, and they can only be created and edited in New Expensify.

---

## How to import approval workflows from a spreadsheet

Instead of adding workflows one member at a time, you can set up multiple members' approval workflows at once by importing a spreadsheet directly from the **Workflows** page.

1. In the navigation tabs (on the left on web, on the bottom on mobile), select **Workspaces > [workspace name]**.
2. Select **Workflows**.
3. Select **More**, then choose **Import workflows**.
4. Drag and drop your file or click **Upload File** to browse.
5. Map each column in your file to a member field, then complete the import.

To route each member's expenses through the right approvers, list their approvers in order, with three columns for each one:

- **Approver N**: the approver's email, starting with **Approver 1** for the first approver.
- **Approver N approval type**: `Always` if the approver gets every report, or `Over limit` if they only get reports over an amount. An empty approval type counts as `Always`. Every report goes to Approver 1, so Approver 1 can't be `Over limit`.
- **Approver N over amount**: for an `Over limit` approver, the report total they get reports over. Leave it empty for `Always` approvers.

For example, a row with a manager as Approver 1 (`Always`), a director as Approver 2 (`Over limit`, `1000`), and a finance lead as Approver 3 (`Always`) sends every report to the manager, reports over $1,000 to the director, and every report to the finance lead last. When two `Over limit` approvers are next to each other, the second one's over amount must be at least as high as the first one's.

These columns set up each member's approval workflow, which you can review under **Workflows** after the import completes. The CSV you get by selecting **More > Download CSV** under **Workspaces > [workspace name] > Members** uses the same columns, so you can download your current workflows, edit them, and import them back.

**Over amount format:** Enter the **over amount** in your workspace currency, not in cents. For example, `500` means reports over $500. Currency symbols, currency codes, commas, and spaces are allowed, so `$1,234.56` also works. If any value isn't a valid amount, the import stops and shows the error "Over amounts must be valid amounts for the workspace currency."

**Note:** The approver columns are only available on the Control plan. If your workspace isn't on the Control plan, you'll be prompted to upgrade before the import can finish.

---

## Edit or Delete Approval Workflows

You can update or remove approval workflows at any time as your team or process changes.

## Edit a Workflow

1. On the **Approvals** tab of the **Workflows** page, click the workflow you want to update.
2. Select the approver's name in the step you want to change, then choose a replacement.
3. To remove an additional approval step, select **More (⋮)** on that step, then **Delete step**.
4. Select **Save workflow**.

To move one member to a different approval workflow:

1. In the navigation tabs (on the left on web, on the bottom on mobile), select **Workspaces > [workspace name] > Members**.
2. Select the member, then select their approver.
3. In the workflow editor, select the first approver, select a different member, and select **Confirm**.
4. Review the workflow, then select **Save workflow**.

**Note:** When you change an approver in a workflow, any Outstanding reports assigned to the approver you replaced are reassigned to the new approver. A system message appears in the report confirming the reassignment. Reports are also reassigned when you remove an approver from the workspace or shorten an approval chain. Some reports are intentionally excluded — see the FAQ below for the full list of triggers and exclusions.

## Delete a Workflow

1. On the **Approvals** tab of the **Workflows** page, click the workflow you want to delete.
2. Select the **Delete** icon in the header.
3. In the confirmation window, click **Delete** again.

## How to change or remove an over-limit approver

1. On the **Workflows** page, click the workflow you want to update.
2. Select **Advanced**.
3. Do one of the following:
   - To change the threshold, select **More (⋮)** on the additional step, then **Edit condition**. Enter a new amount in the **Report total** field and select **Save**.
   - To change who reviews reports above the threshold, select the approver's name in that step and choose a replacement.
   - To remove that approval step, select **More (⋮)** on the step, then **Delete step**.
4. Select **Save workflow**.

Deleting an additional step doesn't remove the first approver — reports keep routing through the rest of the workflow.

---

## Enable Concierge to auto-approve compliant reports

Concierge can automatically approve reports that don't exceed a specific threshold and don't contain violations.

## Set the auto-approve threshold

1. On the **Advanced** tab of the **Workflows** page, click the **Auto-approve compliant reports** toggle.
2. Click **Auto-approve reports with all expenses under**
3. Enter the maximum amount a report can have before requiring manual approval.
4. Click **Save**.

## Set a random audit percentage

Even with auto-approvals enabled, you can route a percentage of compliant reports for manual approval.

1. On the **Advanced** tab of the **Workflows** page, click **Random report audit**.
2. Enter your desired percentage amount.
3. Click **Save**.

**Note:** Custom auto-approval settings are only available on the Control plan. 

---

# Set Category and Tag approvers

In addition to the workspace approval workflow, Control plan workspaces can assign an approver to a specific **Category** or **Tag**. When a report contains an expense that uses one of these categories or tags, the report is routed to the Category and Tag approvers *before* it continues through the workspace's normal approval workflow.

The approval order is:

1. **Category approver(s)** – approve first.
2. **Tag approver(s)** – approve next.
3. **Workspace workflow approver(s)** – the default or custom workflow you configured above runs last.

Category and Tag approvers are added to the approval chain — they don't replace the workflow approvers. To set them up, see:

- [Create expense categories](/articles/new-expensify/workspaces/Create-expense-categories) (Category Rules > Approver)
- [Create and manage expense tags](/articles/new-expensify/workspaces/Create-and-manage-expense-tags) (Tag Rules > Approver)

---

# FAQ

## Can an employee have more than one approval workflow applied to them?

No. Each employee can only be assigned one approval workflow per workspace.

## Why did adding an approver to one workflow change other members' workflows?

Each approval workflow keeps its own approvers, so adding or changing an approver in one workflow doesn't change another workflow that uses the same approver. A shared approver can forward to a different next approver in each workflow they belong to.

You'll see the message below only on workspaces whose approvals are still routed by per-approver relationships rather than by separate paths for each submitter:

> This member already belongs to another approval workflow. Any updates here will reflect there too.

On those workspaces, placing someone *after* an approver defines who that approver forwards to for **every** report they approve. For example, if Joe is the first approver for several members and you set up **John → Joe → Jane**, other members' reports also route to Jane after Joe approves them. Deleting and recreating the workflow won't change that, because the behavior is tied to the shared approver's forwarding rather than to any one submitter's workflow.

If your goal is to add an extra review step only when a report exceeds a certain amount, select **Advanced** and use **Add condition** on an additional step to set a workflow-specific threshold.

## How can I assign custom approval workflows to specific members?

You’ll need to be on the Control plan, as this feature isn’t available on Collect.

## Why can't I see or edit approval settings in Expensify Classic?

Expensify Classic can't represent a workspace where one approver forwards to different next approvers. On those workspaces, Classic hides the approval fields on the **Members** page and in the member settings, and shows a banner linking you to New Expensify. Make your approval changes in New Expensify instead.

If you later remove the extra paths so that every approver forwards to a single next approver, the banner disappears and the approval fields return in Classic.

## What happens to pending reports when I change an approver?

Outstanding reports are automatically reassigned to the new approver, with no prompt or confirmation required. A system message appears in each report indicating the approver was reassigned. This applies to reports that are already in the approval process, not just new reports, and it happens in these situations:

- **You change an approver in a workflow:** reports pending with the previous approver move to the new approver.
- **You remove an approver from the workspace:** if you remove a member who is an approver on pending reports, those reports are reassigned to the **workspace owner**.
- **An approver leaves the workspace:** when a member removes themselves, reports pending with them are reassigned to the workspace owner.
- **You shorten an approval chain:** if you remove a downstream approver from a chain, reports already partway through move to the appropriate remaining approver. For example, in an Alice → Bob → Claire chain where Bob has already approved and you remove Claire, the report returns to Bob for final approval.
- **The workflow changes through an integration:** the same reassignment happens when the workflow changes through an HR integration such as Gusto or TriNet, or through a bulk member update. In that case, the report's system message indicates the change came from the integration rather than from a specific person.

## Are there cases where reports are not automatically reassigned?

Yes. Reports are not automatically reassigned in these cases:

- **The current approver is a Category or Tag approver:** reports awaiting a Category or Tag approver are not reassigned. Those approval steps run before, and take precedence over, the workspace approval workflow.
- ​**The report already moved past the approver you changed:** If it's further along the approval chain, it stays where it is.
- **​You changed the default workspace approver, but the employee has their own approver set:**​ Employees with a specific approver aren't affected by default-approver changes; only employees using the default are.

## What happens when a report exceeds the over-limit threshold?

If a report exceeds the amount set in an additional step's condition, it is forwarded to that step's approver for another review.

## Where can I see who changed the over-limit approver or threshold?

Every change to an over-limit approver or their amount threshold is posted as a system message in the workspace **#admins** room. Open that room to see who made the change, the new threshold and approver, and the previous setting.
