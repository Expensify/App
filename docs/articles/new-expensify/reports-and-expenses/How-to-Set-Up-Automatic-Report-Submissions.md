---
title: How to set up automatic employee report submissions
description: Enable Submissions to automatically submit employee expenses on a custom schedule—daily, weekly, by trip, and more.
keywords: [submit reports automatically, expense submission schedule, Submissions toggle, report frequency, Workspace Admin, expense automation, submit by trip, Scheduled Submit, auto submit, employee submission, delay submission]
internalScope: Audience is Workspace Admins. Covers how to enable and configure automatic report submissions using the Submissions setting. Does not cover manual report workflows or approval routing.
---

# How to set up automatic employee report submissions

When Submissions is enabled, employee expenses are automatically added to a report and submitted for approval based on the schedule you choose. This saves your team from submitting reports manually.

If there’s no open report, a new one is created automatically. Reports are submitted according to your selected frequency—daily, weekly, twice per month, by trip, instantly, or manually.

**Note:** Expenses with violations may be held for correction. See the FAQ below for how automatic submission handles them.

---

# Who can enable automatic report submissions

Only **Workspace Admins** can turn on Submissions and choose a submission frequency for their Workspace.

---

# Where to find the Submissions setting

- **Web:** Go to the navigation tabs on the left and select **Workspaces > [Workspace Name] > Workflows**
- **Mobile:** Tap the hamburger menu in the top-left corner, then select **Workspaces > [Workspace Name] > Workflows**

---

# How to enable Submissions and choose a schedule

1. Go to **Workspaces > [Workspace Name] > Workflows**
2. Find the **Submissions** section
3. Toggle it on (green)
4. Select your preferred **Frequency**:
   - **Instantly** — Expenses are submitted as soon as they’re created
   - **Daily** — Reports are submitted each evening in the workspace timezone
   - **Weekly** — Reports are submitted weekly on the day you select
   - **Twice a month** — Reports are submitted on the two days of the month you select
   - **Monthly** — Reports are submitted once a month on the day you select
   - **By trip** — A report is submitted after two full days without new expenses
   - **Manually** — Expenses are still **auto-added to a report** as they're created, but members must submit the report manually.
5. Select **Save** to apply the frequency. Selecting a frequency does not take effect until you save.

![Submissions section in Expensify Workflows settings, showing the toggle enabled and Frequency set to By trip]({{site.url}}/assets/images/ExpensifyHelp-WorkspaceSubmissions_ND.png){:width="100%"}

---

## How to use the By trip submission frequency

If your team travels often, choose **By trip** as your submission frequency. A report is submitted after two full days without any new expenses. A new trip report begins after that.

That way, travel expenses are grouped together without needing to sort them manually.

---

# FAQ

## What happens to expenses with violations?

Expenses with violations that block automatic submission, such as a missing required receipt, stay open. If other expenses can submit, blocked expenses move to an open report. On the **By trip** schedule, a blocking violation holds the entire report. Once the violation is fixed, the expense can submit on the next scheduled date.

When **Allow expenses with violations to auto-submit when they have comments** is on, employees can explain some violations in the expense’s **Description**. The expense can then submit on the workspace schedule, and the approver can still see the violation. This setting is on by default and appears under **Auto-approve compliant reports** in **Workspaces > [Workspace Name] > Workflows > Advanced**.

Turn this setting off to hold those expenses even when they have a description. Strictly enforced workspace rules, accounting violations, and rules that block submission still apply.

## Why are reports still submitting automatically after disabling Submissions

If Submissions is disabled or set to **Manually** on the Workspace, check the member’s **Individual Workspace**. Their personal settings may still have Submissions enabled, which will apply by default.

## What time of day does automatic submission happen?

All scheduled report submissions occur in the **evening**, based on the workspace **Timezone** in **Workspaces > [workspace name] > Overview**, regardless of which frequency you choose.

## Can separate reports be created automatically for each employee credit card?

No. Expenses from multiple cards are combined into a single report, based on the selected frequency.

To separate them:
- Manually create reports for each card
- Filter by card and assign expenses to the correct report

## Can employees override the Workspace submission schedule?

No. Once Submissions is enabled on the Workspace, it overrides any individual submission settings members may have in their own Workspaces.

## Can automatic submissions be paused during month-end review?

There’s no pause button, but you can temporarily change the Frequency setting to **Manually** to prevent automatic submissions. Just switch it back after your review period.

## What's the difference between turning off Submissions and setting the submission frequency to Manually?

When **Submissions** is turned off, expenses are not automatically added to reports and remain Unreported until a member adds them to a report manually.

When the submission frequency is set to **Manually**, expenses are still automatically added to reports, but the reports are not automatically submitted.

## Can employees still submit manually if Submissions is turned on?

Yes. Employees can submit reports manually at any time—even if a scheduled frequency (like Daily or By trip) is selected. The schedule just automates submission if they don’t act first.

## Do scheduled submissions include all unsubmitted expenses?

Scheduled submissions only include eligible expenses. Expenses blocked by violations or missing information stay open until fixed.

