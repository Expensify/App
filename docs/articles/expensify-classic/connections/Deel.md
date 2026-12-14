---
title: Integrate Deel and Expensify
description: Learn how to integrate Expensify with Deel to automate expense syncing for employee reimbursements.
keywords: [Expensify Classic, Deel, integration, expense syncing, reimbursements, approval workflow]
---


Expensify’s API helps connect your account to third-party tools like NetSuite, Xero, and even internal systems like Workday. This guide includes tips, usage examples, and common troubleshooting questions — many sourced from customers who’ve done it before.

---

# Getting Started

To start using the API, review our full [Integration Server Manual](https://integrations.expensify.com/Integration-Server/doc/#introduction).

**Note:** The API is a self-serve tool. Your internal team will need to manage setup and maintenance. Concierge can assist with basic troubleshooting. Account managers are available only to companies with **100+ paid users**. If you have an assigned account manager, you can contact them for guidance. Otherwise, select **Support > Talk to a human** to request assistance.

This guide explains how business clients can integrate Expensify with Deel to automate expense synchronization. This one-way sync ensures that Expensify serves as the definitive source for all employee expenses.

If you are an employee or contractor using Expensify within your company, please refer to:

- [Employee Guide to Using Expensify with Deel](https://help.letsdeel.com/hc/en-gb/articles/7123572847761-Employee-s-Guide-to-Using-Expensify-With-Deel)
- [Contractor Guide to Using Expensify with Deel](https://help.letsdeel.com/hc/en-gb/articles/9640208314897-How-Contractors-Can-Use-Expensify-With-Deel)

---

# How the Integration Works

By connecting Expensify to Deel, you can leverage Expensify’s approval workflows to ensure timely employee reimbursements via Deel. The integration links user profiles and expense workspaces between Expensify and Deel, allowing Deel to scan for approved expenses from matched users in designated workspaces. These approved expenses are then imported into Deel for reimbursement processing.

## Key Details:
- **One-Way Sync**: Expenses approved in Expensify sync to Deel. Expenses logged in Deel will NOT sync back to Expensify.
- **Approval Workflow**: Only approved expenses in Expensify are eligible for syncing to Deel.
- **Sync Timing**: Expense syncing is not immediate. For more details, refer to [How Does Expense Syncing Work?](https://help.letsdeel.com/hc/en-gb/articles/5871319525521-How-To-Set-Up-The-Expensify-Integration-On-Deel-For-EOR-Employees-And-Contractors#h_01G25AWSW0KHWBA63C1AZ6X9E9).

## Prerequisites
Before setting up the integration, ensure you meet the following requirements:

- **Deel Organization Manager permissions** (admin-level access)
- **Expensify Admin permissions** for the workspaces you want to integrate
- **A paid Expensify subscription** to approve and sync expenses

**Note:** Expensify Admin permissions can be complex. For more details, refer to [Expensify’s Introduction to Integration](https://integrations.expensify.com/Integration-Server/doc/#introduction).

---

# Next Steps
For a step-by-step setup guide, refer to the [official Deel integration guide](https://help.letsdeel.com/hc/en-gb/articles/5871319525521-How-To-Set-Up-The-Expensify-Integration-On-Deel-For-EOR-Employees-And-Contractors).
