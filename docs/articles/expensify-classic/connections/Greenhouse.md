---
title: Greenhouse
description: Learn how to integrate Greenhouse with Expensify to automatically send candidates for seamless reimbursement.
keywords: [Greenhouse, Expensify Classic, integration, candidate reimbursement]
---

   
> **Note:** New Greenhouse connections are now set up in New Expensify. When you click **Take me to New Expensify** next to Greenhouse in Expensify Classic, Expensify turns on **Recruiting** for the workspace and opens it in New Expensify. The webhook steps below apply only to workspaces that already use the Classic Greenhouse integration. Learn how to [connect Greenhouse to New Expensify](/articles/new-expensify/connections/hr-and-people/Greenhouse).

Expensify's integration with Greenhouse allows you to automatically send candidate details from Greenhouse to Expensify for easy reimbursement. You can also set the candidate's recruiter or recruiting coordinator as their expense approver.

---

# Prerequisites

Before setting up the integration, ensure you meet these requirements:

- You must be a **Workspace Admin** in Expensify and an **Admin** in Greenhouse with Developer Permissions.
- Each Greenhouse candidate record must include an **email address** (used as a unique identifier in Expensify).
- We recommend creating a **separate Expensify workspace for candidates** to customize workflows, Categories, and Tags independently from employees.

---

# Connect Greenhouse to Expensify

## Step 1: Establish the Connection

1. Log in to Expensify as a **Workspace Admin**.
2. Navigate to **Settings > Workspaces > [Workspace Name] > Accounting**.
3. Under **Greenhouse**, click **Connect to Greenhouse**.
4. Click **Sync with Greenhouse** to open the Greenhouse Integration instructions in a new tab.

## Step 2: Create the WebHook

1. In the Greenhouse Integration instructions page, click the link under Step 1, or:
   - Log in to Greenhouse.
   - Go to **Configure > Dev Center > Web Hooks > Web Hooks**.
2. Follow the Greenhouse Integration instructions to complete the webhook setup.

## Step 3: Create the Custom Candidate Field

1. In the Greenhouse Integration instructions page, click the link under Step 2, or:
   - Log in to Greenhouse.
   - Navigate to **Configure > Custom Options > Custom Company Fields > Candidates**.
2. Follow the Greenhouse Integration instructions to create the custom candidate field.
3. Click **Finish** (Step 3 in the Greenhouse Integration instructions) to complete the integration.

---

# Sending Candidates from Greenhouse to Expensify

## In Greenhouse

1. Log into Greenhouse and open a candidate’s **Details** tab.
2. Ensure the **Email** field is populated.
3. (Optional) Select the **Recruiter** field to assign the candidate’s recruiter as their expense approver in Expensify.
   > **Note:** To request the **Recruiting Coordinator** as the default approver instead, select **Support > Talk to a human**. Account managers are available only to companies with **100+ paid users**; if you have an assigned account manager, you can contact them directly instead.
4. Toggle the **Invite to Expensify** field to **Yes**, then click **Save**.

## In Expensify

1. Go to **Settings > Workspaces > Group > [Workspace Name] > Members**.
2. The candidate should now appear in the workspace members list.
3. If the **Recruiter** (or **Recruiting Coordinator**) field was selected in Greenhouse, the candidate will submit expense reports to that approver.  
   - If no approver was selected, the candidate will follow the default Expensify workspace approval workflow.

---

# FAQ

## What happens if a candidate doesn’t have an email address in Greenhouse?
The candidate will not be sent to Expensify, as an email is required as their unique identifier.

## Can I change the default expense approver later?
Yes. Select **Support > Talk to a human** to request a change to the default approver settings, or contact your assigned account manager if you have one.

## What if I want candidates to use different Categories or Tags than employees?
We recommend setting up a **separate Expensify workspace** for candidates to configure a customized workflow.
