---
title: Connect to Certinia
description: Connect Certinia (formerly FinancialForce) to New Expensify to streamline expense reporting, approvals, and accounting export.
keywords: [New Expensify, Certinia integration, FinancialForce, connect Certinia, Salesforce, FFA, PSA, SRP]
internalScope: Audience is Workspace Admins. Covers connecting Certinia (FFA and PSA/SRP) to New Expensify, does not cover configuring import/export settings or troubleshooting.
order: 1
---


Connect your Expensify Workspace to Certinia (formerly FinancialForce) to automate expense syncing, approvals, and accounting export. Certinia is a cloud-based financial management solution built on Salesforce, and Expensify supports both the **FFA** (Financial Force Accounting) and **PSA/SRP** (Professional Services Automation) modules. This guide walks you through installing the Expensify bundle, preparing your Certinia account, and finalizing the connection in New Expensify.

**Note:** The Certinia integration is only available on the **Control** plan.

**Before you begin, make sure:**

- You can log into Certinia (Salesforce) as an administrator
- A Certinia user and contact exists that matches your primary email in Expensify
- Each employee who will submit reports has a Certinia contact whose email matches their Expensify account email

---

## How to install the Expensify bundle in Certinia

Install the package that matches your Certinia module. You only need the bundle for the module you use.

- **FFA:** [FFA Installer](https://login.salesforce.com/packaging/installPackage.apexp?p0=04t4p000001UQVj)
- **PSA/SRP:** [PSA/SRP Installer](https://login.salesforce.com/packaging/installPackage.apexp?p0=04t2M000002J0BM)

Follow the Salesforce prompts to complete the installation.

---

## How to verify contact details in Certinia

1. Confirm there is a Certinia user and contact whose email matches your **primary email** in Expensify.
2. Create contacts for every employee who will submit expense reports.
3. Make sure each contact's email exactly matches their Expensify account email.

---

## How to complete PSA/SRP setup before connecting

> Skip this step if you use **FFA only**.

If you use Certinia PSA/SRP, complete the following before connecting in Expensify:

## Configure Permission Controls

1. Go to **Permission Controls** in Certinia and create a new permission control.
2. Set yourself (the exporter) as the user.
3. Select the resource (the report submitter).
4. Grant all available permissions.

## Configure Project Permissions

1. Go to **Projects > [Select a Project] > Project Attributes**.
2. Click **Edit** and enable **Allow Expenses Without Assignment**.
3. Confirm the setting is checked under the Project Attributes section, then save.

## Set up Expense Types (SRP only)

1. Go to **Main Menu > + > Expense Type GLA Mappings**.
2. Click **New** to add and configure expense type mappings.

---

## How to connect to Certinia in New Expensify

1. In the navigation tabs (on the left on web, on the bottom on mobile), select **Workspaces > [workspace name] > Connections**.
2. Select **Certinia**, then select **Connect**.
3. Log in to your Certinia (Salesforce) account when prompted.
4. Follow the on-screen prompts to authorize the connection.
5. Select the Certinia **company** to use for importing and exporting data.

Once connected, continue to [Configure Certinia](/articles/new-expensify/connections/accounting/certinia/Configure-Certinia) to set up import, export, and advanced settings.

---

## How to connect to a Certinia sandbox

If you want to test the integration against a Certinia **sandbox** instead of your production account, use the sandbox connection option. The configuration experience is identical to production once connected — only the connection endpoints and bundle differ.

1. Install the sandbox version of the Expensify bundle in your Certinia sandbox (the sandbox uses different bundle install links and OAuth endpoints than production).
2. In the navigation tabs (on the left on web, on the bottom on mobile), select **Workspaces > [workspace name] > Connections**.
3. Select **Certinia**, then select **Connect to sandbox**.
4. Log in to your Certinia **sandbox** account and follow the on-screen prompts.
5. Select the company to use.

Once connected, continue to [Configure Certinia](/articles/new-expensify/connections/accounting/certinia/Configure-Certinia) to set up import, export, and advanced settings.

---

# FAQ

## What's the difference between FFA and PSA/SRP?

- **FFA (Financial Force Accounting)** is used for general accounting. Expenses export as **Payable Invoices**, and you map dimensions and a chart of accounts.
- **PSA/SRP (Professional Services Automation)** is used by project-based organizations. Expenses export as **Expense Reports**, and you import projects and assignments.

Expensify automatically tailors the available configuration options to the module you connect.

## Do employees who submit reports need a Certinia license?

Employees who only submit expense reports do not need Certinia access — but each must have a Certinia **contact** whose email matches their Expensify account email so their reports can map correctly on export.

## How do I disconnect Certinia?

1. In the navigation tabs (on the left on web, on the bottom on mobile), select **Workspaces > [workspace name] > Connections**, then select **Configure** next to Certinia.
2. Select **More (⋮)**.
3. Click **Disconnect** and confirm.

Disconnecting clears all imported options from Expensify.
