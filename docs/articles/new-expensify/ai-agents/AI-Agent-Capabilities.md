---
title: Agent Capability Reference
description: Every action your agent can take, with ready-to-copy instruction phrases and disambiguation notes to avoid common mis-routings.
keywords: [Custom Agent, Agent, agent capabilities, agent actions, submit report, approve report, reject report, add comment, analyze expenses, agent instructions, workspace automation, Expensify automation, Rulebot, rule bot]
internalScope: Audience is all members configuring agents. Covers all supported ManageReport sub-actions, AddComment, and AnalyzeExpenses. Does not cover read-only report context or NoResponse behavior.
contentType: topic
order: 8
---

An agent acts on expense reports using the actions described below. This reference helps you phrase your instructions so your agent reliably does what you intend — and doesn't accidentally take the wrong action.

# Agent Capability Reference

---
## How to write instructions that submit expense reports

**Goal:** Sends a Draft (open) expense report forward to the approver for review.

To accomplish this, include phrases like:
- Submit expense reports for approval
- Send reports to my manager when they're ready
- Forward expense reports to the approval queue
- Submit reports that have no violations
- Submit reports that are under $500 total
- Submit all open reports at the end of the month

---

## How to write instructions that submit outstanding expense reports in bulk

**Goal:** Submits the submitter's eligible outstanding (open/draft) expense reports across all of their workspaces in a single action — every one of them, or only the ones matching a condition such as an amount limit or a date range.

To accomplish this, include phrases like:
- Submit all my outstanding reports
- Submit all my open reports
- Auto-submit all of my pending reports at the end of the month
- Submit all my outstanding reports under $500
- Submit every open report from last month

---

## How to write instructions that approve expense reports

**Goal:** Approves an Outstanding (submitted) expense report and sends it onward through the workspace's approval workflow — to the next approver when one is configured, or to the reimbursement queue as **Ready to Pay** when this is the final approval.

To accomplish this, include phrases like:
- Approve expense reports that meet my workspace rules
- Approve reports with no violations
- Approve reports under $1,000
- Approve reports when all receipts are attached
- Automatically approve reports from trusted submitters
- Approve reports that have already been reviewed by a first-level approver
- Forward reports that follow all of my rules to the next approver

---

## How to write instructions that approve selected expenses

**Goal:** Approves selected expenses on a submitted report and moves the others to a new report for review. The selected expenses continue through the normal approval workflow.

To accomplish this, include phrases like:
- Approve gym expenses under $20, but leave other expenses for review
- Approve only qualifying expenses and leave the rest for later review

---

## How to write instructions that unapprove expense reports

**Goal:** Undoes the approval of an Approved expense report so it can be reviewed and approved again. The report returns to Outstanding (submitted), or to Draft if the submitter approved it themselves or the workspace uses Bill.com. Requires workspace admin role, unless the agent is the approver who gave the final approval. On a workspace that uses Dynamic External Workflow approvals, only a workspace admin can unapprove. A report that has already been paid through Expensify cannot be unapproved.

To accomplish this, include phrases like:
- Unapprove reports over $10,000
- Unapprove this report so it can be reviewed again
- Undo the approval on reports that were approved with violations
- Unapprove reports that were approved while an expense was missing a receipt

---

## How to write instructions that reject expense reports

**Goal:** Sends an entire Outstanding (submitted) expense report back to the submitter with a user-facing rejection comment explaining why.

To accomplish this, include phrases like:
- Reject reports that have violations
- Reject reports over my spending limit
- Send reports back to the submitter when receipts are missing
- Reject reports that contain duplicate expenses
- Reject reports from submitters who have outstanding compliance issues
- Reject and explain why the report was returned

---

## How to write instructions that reject individual expenses

**Goal:** Rejects selected expenses from an Outstanding (submitted) report individually, giving the submitter a reason for each expense while compliant expenses continue through approval.

To accomplish this, include phrases like:
- Reject each expense over $500 and approve the rest
- Reject individual expenses that are not reimbursable and were not paid with a company card
- Reject every duplicate expense with a reason specific to that expense
- Reject noncompliant expenses without rejecting the whole report

---

## How to write instructions that un-submit expense reports

**Goal:** Unsubmits a submitted expense report, returning it to Draft so the submitter can edit it.

To accomplish this, include phrases like:
- Retract my submitted report so I can edit it
- Un-submit a report before it's approved
- Pull back a report that was submitted by mistake
- Return a report to draft status

---

## How to write instructions that take over a report as approver

**Goal:** Reassigns the agent as the current approver on a report that was routed to someone else, giving the agent the authority to approve or reject it. Requires workspace admin role.

To accomplish this, include phrases like:
- Take over reports over $10,000 regardless of who they were submitted to
- Seize reports with violations and reject them
- Take control of reports submitted to out-of-office approvers and approve them
- Intervene on any report that has a violation

---

## How to write instructions that route reports to a specific approver

**Goal:** Routes a submitted report to a specific approver by email, replacing the current approver in the workflow. The agent can attach a private note that explains why. Only the new approver can see the note. Requires workspace admin role.

To accomplish this, include phrases like:
- Route reports over $5,000 to the finance manager
- Forward reports with international expenses to compliance@example.com
- Send reports from the engineering team to their designated approver
- Reroute reports that exceed the department budget to the CFO
- Send reports with a high-risk expense to ap@example.com, and tell them which expenses are high risk without showing the submitter

---

## How to write instructions that hold expenses until a problem is fixed

**Goal:** Places specific expenses on a submitted report on hold, with a reason the submitter can see. Held expenses show a hold violation to the submitter and approver and cannot be approved or paid until the hold is released, so the report waits while the submitter fixes the problem. Works for the report's current approver or a workspace admin.

To accomplish this, include phrases like:
- Hold any meal expense that is missing the Offsite tag and tell the submitter to add it
- If an expense over $75 has no receipt, hold it until a receipt is attached
- Require a note explaining the business purpose on every flight — hold flights that don't have one
- Block reports where an expense is missing a required tag until the submitter fixes it

---

## How to write instructions that release a hold once the problem is fixed

**Goal:** Releases the hold on previously held expenses so the report can continue through the approval flow, and posts a note on each expense that says why the hold no longer applies. Used when the agent re-evaluates a report and the issue named in the hold reason has been fixed.

To accomplish this, include phrases like:
- When the submitter adds the missing tag, release the hold and approve the report
- Once a receipt is attached to a held expense, unhold it
- Release the hold when the required note is added, and let the report continue
- Re-check held expenses whenever the report changes and unhold the ones that now comply

---

## How to write instructions that export reports to accounting

**Goal:** Exports a report to the workspace's connected accounting integration (QuickBooks, Xero, NetSuite, Sage Intacct, etc.), or marks it as manually exported. Works for expense reports, invoices, and bills. Requires workspace admin role, except that the report's current approver (its manager) can export a report submitted to them, and an invoice's owner can export their own invoice.

To accomplish this, include phrases like:
- Export this report to QuickBooks
- Send this report to NetSuite
- Push this invoice to Xero
- Mark this report as manually exported

---

## How to write instructions that create new expense reports

**Goal:** Creates a new, empty expense report with a specified name, independent of any currently open report. When the person who asked is a workspace admin, it can create the report for another member of the workspace, who owns it.

To accomplish this, include phrases like:
- Create a new expense report for my Q2 travel
- Start a new report called Monthly Subscriptions
- Open a new report for the offsite trip
- Create a report named after the project
- Create a report called March Travel for alice@example.com
- Start a report for Alice on the Sales workspace

---

## How to write instructions that rename expense reports

**Goal:** Changes the title of an existing expense report, identified from the current report or resolved by name/ID from any chat. It only updates the report name — it does not modify the report's expenses, approval state, ownership, or participants.

To accomplish this, include phrases like:
- Rename this report to Q2 Marketing Expenses
- From any chat, rename my Acme Travel report to Q2 Travel
- Change the report title to match the project it belongs to
- Title reports with the submitter's name and the month
- Rename untitled reports to a short summary of their expenses

---

## How to write instructions that delete expense reports

**Goal:** Deletes an unsubmitted expense report the requester owns, after they confirm the deletion. Only draft reports can be deleted — a report that has been submitted, approved, reimbursed, or closed cannot be. Deleting an individual expense rather than a whole report is covered by the edit-expenses capability.

To accomplish this, include phrases like:
- Delete this report
- Remove the report I just created
- Cancel this expense report
- Delete the report named Q1 Travel

---

## How to write instructions that set report fields

**Goal:** Sets or clears the value of a named report field on an expense report, such as a Destination or Project field that the workspace defines.

To accomplish this, include phrases like:
- Set the Destination field to Paris
- Change the Project field to Acme
- Update the Destination field on this report to London
- Clear the Cost Center field on this report

---

## How to write instructions that create expenses

**Goal:** Creates a new expense — a cash or receipt expense, a distance/mileage entry, or a per diem — for the person who asked, using the details in their message. Also copies an existing distance or per diem expense.

To accomplish this, include phrases like:
- Create an expense when I give you an amount and merchant
- Add a $25 Uber expense for my trip to the airport
- Log 30 km of mileage for the client site visit
- Track receipts I upload in this chat as expenses
- Create expenses with the Travel category by default
- Record my lunch expenses and add them to my open report
- Duplicate my last mileage expense for today
- Copy this per diem expense to a new report

---

## How to write instructions that edit expenses

**Goal:** Edits, deletes, or restores individual expenses — field-level changes such as amount, category, merchant, description, reimbursable status, tags, vendor, tax, or attendees — on the current report, or on the reports of a member who added the agent as their Copilot.

To accomplish this, include phrases like:
- Set the category to Travel for all flight expenses
- Mark expenses over $500 as non-reimbursable
- Remove the tax code from all expenses on this report
- Change the merchant name to match the receipt
- Delete expenses that have no receipt attached
- Tag all meals expenses with the client project code
- Clear the **Vendor** field on company-card expenses that have not been exported
- Add Jane Doe as an attendee on this expense

---

## How to write instructions that post comments on reports

**Goal:** Posts a message to the expense report thread, visible to all participants.

To accomplish this, include phrases like:
- Leave a note explaining the approval decision
- Notify the submitter that their report was approved
- Post a comment asking the submitter to add missing receipts
- Acknowledge receipt of the report with a message
- Post a summary of the analysis performed before approving
- Leave a reminder for the submitter about next steps

---

## How to write instructions that post comments on individual expenses

**Goal:** Posts findings in the chats of individual expenses when the agent automatically reviews an expense report.

To accomplish this, include phrases like:
- When an expense changes, check each Meals expense for a missing attendee list and note the finding in that expense chat.
- Review each expense against the rules for its category and post each finding on the corresponding expense.

---

## How to write instructions that send direct messages to workspace members

**Goal:** Opens a 1:1 direct message with any workspace member and sends a message from the agent, creating the DM thread if one does not already exist.

To accomplish this, include phrases like:
- Send each employee a reminder to submit their expenses at the end of the month
- Message the submitter directly when their report is rejected
- Notify individual workspace members of an expense policy change
- DM each person with outstanding reports a personalized nudge
- Send a private message to the submitter when a receipt is missing
- Reach out to each team member individually with their spending summary

---

## How to write instructions that look up expense data

**Goal:** Runs a read-only lookup across expense history to retrieve spend totals, rankings, period comparisons, or per-submitter figures the rule needs to make a decision.

To accomplish this, include phrases like:
- Check the submitter's total spend this month before deciding
- Look up how many reports the submitter has had rejected in the past 90 days
- Find the submitter's total spend on travel in the last quarter
- Retrieve the workspace's total spend in the current period for comparison
- Check whether the submitter has any outstanding approved but unreimbursed reports

---

## How to write instructions that export data as a CSV file

**Goal:** Writes tabular data — such as figures already gathered by an agent — out as a CSV file attached directly to the chat, so it can be downloaded or picked up by another agent.

To accomplish this, include phrases like:
- Export a summary of this month's approved expenses as a CSV
- Post a CSV of unapproved expenses by card on the 1st of each month
- Generate a CSV report of the analysis before approving
- Write out the workspace spend breakdown as a downloadable file

---

## How to write instructions that export a report as a PDF

**Goal:** Generates a PDF of an expense report and attaches it to the chat as a downloadable file. When the chat is itself an expense report, it exports that report. From any other chat, such as a Concierge DM, the requester can choose a report by report ID, by submitter, or by what was bought. It does not change the report, and anyone who can view the report can ask for one.

To accomplish this, include phrases like:
- Send me a PDF of this report
- Download this expense report as a PDF
- Export Alice's latest report to PDF
- Send me a PDF of my most recent report

---

## How to write instructions that look up information on a website

**Goal:** Searches the web for information, limited to the websites that the agent's instructions name or link to. Linking one page lets the agent search the whole website, including its subdomains. An agent with no website in its instructions cannot search the web.

To accomplish this, include phrases like:
- Check the current business mileage rate on https://www.irs.gov/tax-professionals/standard-mileage-rates when an expense mentions mileage

---

## How to write instructions that manage workspace settings and members

**Goal:** Inspects workspace configuration, answers membership questions, reads the Expensify Card limit and remaining spend for anyone allowed to see the Expensify Card, and — for workspace admins — adds or removes members, changes member roles, lists and assigns company cards from a connected card feed, modifies workspace settings such as categories and approval rules, saves or replaces the workspace expense policy document from a PDF the admin attaches in chat, and proposes supported configuration changes from the saved document before applying them.

To accomplish this, include phrases like:
- Add new employees to the workspace when they join
- Remove members from the workspace when they leave the company
- Make jane@example.com an admin on the workspace
- Add a new expense category when requested
- Show me who is on this workspace
- What is the current approval mode for this workspace?
- Copy the category list from one workspace to another
- Assign all unassigned company cards to the matching members
- How much of our Expensify Card limit is left?
- Use the PDF I just attached as our workspace expense policy document
- Read our expense policy document and propose how to configure this workspace

---

## How to write instructions that manage Expensify Card limits

**Goal:** Lists the Expensify Cards on a workspace by cardholder, including whether each card is physical or virtual and its current limit, and sets the limit on individual cards, where a limit of $0 suspends a card.

To accomplish this, include phrases like:
- Set the virtual card limit to $0 for anyone who also has a physical card
- Show all Expensify Cards on this workspace
- Lower every card limit to $1,000 at the start of each quarter
- Reactivate the card I suspended for jane@example.com with a $500 limit

---

## How to write instructions that run the agent on a schedule

**Goal:** Creates, lists, updates, and cancels scheduled jobs so the agent can run a prompt on a recurring cadence — the agent wakes itself and processes the prompt when each job fires.

To accomplish this, include phrases like:
- Every Monday, review all open reports and flag any over $500
- Send a weekly summary of submitted reports to the team
- On the last day of each month, archive all approved reports
- Remind me daily to review pending reimbursements
- What do I currently have scheduled?
- Cancel the weekly summary job

---

## How to write instructions that create and track tasks

**Goal:** Creates, completes, cancels, reopens, edits, reassigns, and lists tasks so the agent can track assignable to-dos in a conversation or in the workspace #admins room.

To accomplish this, include phrases like:
- Create a task for alice@example.com to review the Q3 budget
- Create a task in the #admins room for alice@example.com to review the Q3 budget
- Mark the onboarding task as done
- Cancel the vendor follow-up task
- Reassign the audit task to bob@example.com
- What tasks are open?

---

*This reference covers all 30 AI agent capabilities.*
