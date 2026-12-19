---
title: Connect a US Business Bank Account
description: Learn how to connect and verify a US business bank account in Expensify for reimbursements, Expensify Card payments, and invoice payouts.
keywords: [New Expensify, business bank account, connect bank account, verified business bank account, reimbursement, Expensify Card, Plaid, Wallet, workspace payments, link bank account, ACH, verification documents, Tax ID Verification, address verification, verification failed, KYB documents, invoice payments, validate your account, security code]
internalScope: Audience is Workspace Admins and Payments Admins. Covers connecting a new US business bank account from a workspace or Wallet, and reusing an existing account for a workspace. Does not cover validating test transactions, sharing, unsharing, or unlocking a business bank account, or enabling invoicing.
---

# Connect a US Business Bank Account

You can connect a US business bank account from **Wallet**, or from a Workspace if you are a Workspace Admin or a Payments Admin. Once connected, you can use the bank account for reimbursements, Expensify Card payments, and invoice payouts.

This article covers connecting US bank accounts only. If your business bank account is based outside the United States, [learn how to connect an international business bank account](/articles/new-expensify/wallet-and-payments/Enable-Global-Reimbursement). 

---

## Who can connect a US business bank account

- Any member can connect a US business bank account in **Wallet**. 
- Workspace Admins and Payments Admins can connect a business bank account to a Workspace.
- The member who sets up the account and all beneficial owners must have a physical US address, a US photo ID, and a US SSN.

To connect a business bank account, the Workspace must have Workflows enabled. [Learn how to enable Workflows](/articles/new-expensify/workspaces/Workspace-Workflows#enable-workflows).

---

## How to add a new US business bank account in Wallet

1. On web, select **Account** in the navigation tabs. On mobile, select your profile icon.
2. Select **Wallet**.
3. Click **Add bank account**.
4. Select **Make payments**.
5. Choose the country where your bank is located.
6. Select **Log into your bank** (preferred) or **Connect manually**.
7. Complete the identity verification, company details, and Beneficial Owner steps described below.

<!-- SCREENSHOT:
Suggestion: Wallet page showing Add bank account button and the Make payments option
Location: After step 4
Purpose: Shows the new Wallet entry point for business bank accounts
-->

---

## How to connect a new US business bank account in a Workspace

1. In the navigation tabs (on the left on web, on the bottom on mobile)**,** click **Workspace > [Workspace name]**.
2. Select **Workflows**.
3. Enable **Payments**.
4. In the **Payments** section, select **Add bank account**.
5. Select **Log into your bank** (preferred) or **Connect manually**.
6. Enter your bank details.
7. Complete the identity verification, company details, and Beneficial Owner steps described below.

If your business bank account already exists in Expensify, an admin with access can share it with you instead. Learn how to [share a business bank account](/articles/new-expensify/wallet-and-payments/Share-a-Business-Bank-Account).

![Workflows screen with Connect Bank Account button]({{site.url}}/assets/images/ExpensifyHelp-BetterBusinessBankAccount_01.png){:width="100%"}

---

## How to link an existing business bank account to a workspace

If you already have a verified business bank account, you can share it to another workspace without needing to add it again. [Learn how to share a business bank account](/articles/new-expensify/wallet-and-payments/Share-a-Business-Bank-Account). 

---

## What personal details to enter when connecting your bank account

When you start setup, enter your personal details:

1. **Legal name** — Enter your full legal name exactly as it appears on your ID. Entering a nickname or shortened name can cause verification to fail or be delayed.
2. **Date of birth** and the **last four digits of your Social Security Number**.
3. **Home address** — Must be a physical US address. PO boxes and mail drops are not accepted, so you'll need to enter a physical address before you can continue.

---

## How to verify your identity with a US-issued photo ID

After entering your personal details, complete identity verification:

1. Upload a photo of the **front and back** of your ID. The photo cannot be a photo of an existing image.
2. Take a **selfie** and record a **short video** of yourself.

Your ID must be issued in the US with an expiration date in the future.

---

## How to add company details for bank account verification

Provide the following company information:

1. **Company address** — Must be a physical US address. PO boxes and mail drops are not accepted, so you'll need to enter a physical address before you can continue.
2. **Tax Identification Number (TIN)** — Assigned by the IRS.
3. **Company website** — Required to access most Expensify payment features.
4. **Industry Classification Code** — Find the list of codes at [census.gov/naics](https://www.census.gov/naics/?input=software&year=2022).

---

## How to add Beneficial Owner details

1. Check the appropriate box under **Beneficial Owner**. A Beneficial Owner is an individual who owns 25% or more of the business. If no individual owns 25% or more, leave both boxes unchecked.
2. For each Beneficial Owner, enter their legal name, date of birth, the last four digits of their Social Security Number, and address.
3. Accept the agreement terms and verify that all details are true and accurate.

Expensify asks only for the last four digits of each Beneficial Owner's Social Security Number, in the **Last 4 of SSN** field. This matches your own personal details. Expensify does not run a personal credit check.

---

## What to expect after submitting your bank account details

After you submit your details:

1. **Documentation review** — If automated verification can't confirm your details, a **Verification** step appears asking you to upload additional documents before you finish. Only the documents needed for the checks that failed are shown. Upload each requested file with **Choose file**, then click **Verify**. The **Finish via chat** option is also available in this flow. If you need manual verification assistance, select **Account > Help > Talk to a human**; Concierge AI does not review identity documents or complete verification.
2. **Test transactions** — Once your account is nearly ready, you'll see the message **"Your bank account is almost set up!"** This means Expensify has sent three test transactions, which usually arrive within 1–2 business days.
3. **Validation** — Enter the three exact amounts to complete setup. Learn how to [validate a business bank account](/articles/new-expensify/wallet-and-payments/Validate-a-Business-Bank-Account).

---

## How business bank accounts appear in Wallet

Once connected, your business bank account appears in **Account > Wallet**. If you have both personal and business bank accounts, Wallet separates them into **Personal bank accounts** and **Business bank accounts** sections.

Every bank account shows a status badge. A finished account shows **Active**. An account that still needs your attention shows a badge that tells you what is left to do:

- **Incomplete** with a **Finish adding bank account** message and a **Finish** action means setup was not submitted. Click **Finish** to resume setup from where you left off.
- **Pending** with a **Please confirm test transactions** message and a **Confirm** action means the account was submitted and is waiting on test transactions. Click the account row to open **Validate your bank account**. If **Continue setup** and **Start over** appear first, click **Continue setup** to reach it. Learn how to [validate a business bank account](/articles/new-expensify/wallet-and-payments/Validate-a-Business-Bank-Account).
- **Verifying** means Expensify is reviewing your documentation and no action is needed from you.
- **Locked** means the account requires attention before it can be used. Learn how to [unlock a business bank account](/articles/new-expensify/wallet-and-payments/Unlock-a-Business-Bank-Account).
- **Active** with a **Connect to Plaid for a more accurate Expensify Card limit** or **Fix your Plaid connection for a more accurate Expensify Card limit** message and a **Connect**/**Fix** action means the account isn't connected through Plaid or the account's Plaid connection is broken. Select **Connect**/**Fix**, log into your bank through Plaid, and choose the matching bank account.

[Learn what each bank account connection status means](/articles/new-expensify/wallet-and-payments/Check-Bank-Account-and-Card-Connection-Status).

<!-- SCREENSHOT:
Suggestion: Wallet page showing separate Personal and Business bank account sections, with an Incomplete badge on one account and a Pending badge on another
Location: After the badge list
Purpose: Distinguishes the Incomplete and Pending badges, which lead to different screens and are easy to confuse when deciding whether setup still needs to be finished
-->

---

# FAQ

## What are the general requirements for adding a US business bank account?

To add a business bank account for ACH reimbursements or the Expensify Card, enter a physical address for yourself, any Beneficial Owner (if applicable), and the business. A US photo ID, US address, and US SSN are required for all individuals associated with the account.

## Which industries does Expensify not support for direct payments?

Expensify cannot process direct payments for businesses in the following industries:

- Security Brokers & Dealers
- Dating & Escort Services
- Massage Parlors
- Casinos & Gambling/Betting Services
- Non-FI, Money Orders
- Wires, Money Orders
- Government-Owned Lotteries
- Government-Licensed Online Casinos (Online Gambling)
- Government-Licensed Horse/Dog Racing
- Crypto-currency businesses
- Internet gambling
- Marijuana-related businesses
- Firearm-related businesses (manufacturing and selling)
- NFT (non-fungible token) services

## Why am I asked for a security code when I add a bank account?

Connecting a bank account requires a validated Expensify account. If yours isn't validated yet, a **Validate your account** step appears when you select **Add bank account**. Enter the security code sent to your email address and click **Verify**. Expensify then continues where you left off, so if you already have a business bank account that matches the Workspace currency, you can choose it instead of setting up a new one.

## What is a Beneficial Owner?

A Beneficial Owner is an individual who owns 25% or more of the business. If no individual meets this threshold, you do not need to list a Beneficial Owner.

## What if my business is owned by another company?

Only check the Beneficial Owner box if an individual owns 25% or more of the business.

## Why can't I input my address or upload my ID?

All individuals associated with the account must have a US address, US photo ID, and a US SSN. If you do not meet these requirements, an admin who qualifies should add the bank account instead.

## Why am I asked for documents when adding my bank account?

Expensify follows federal regulations (BSA/AML laws) and anti-fraud measures. If automated verification fails, a **Verification** step appears during setup asking you to upload the documents needed to confirm your identity and your business. Depending on which checks failed, you may be asked for any of the following:

- **Tax ID Verification** — Proof of your IRS-assigned TIN/EIN.
- **Name Change Document** — Required if your company's name changed since you filed for the TIN/EIN.
- **Company address verification** — Proof of your company's address, such as a recent utility bill or bank statement.
- **Address verification** — Proof of your personal address, such as a driver's license or utility bill.
- **Date of birth verification** — A US-issued ID.

Upload each requested file with **Choose file**, then click **Verify**. If you use **Finish via chat** and need help with document review, select **Account > Help > Talk to a human**. Continue to follow the document-submission instructions in the verification flow.

## What should I do if I don't see all three test transactions?

Wait two business days. If the transactions still haven't arrived, contact your bank and ask them to whitelist the following ACH IDs:

- **1270239450**
- **4270239450**
- **2270239450**

ACH Originator Name: **Expensify**

Once completed, select **Account > Help > Talk to a human** to request new test transactions.

## How does Expensify protect my data?

Expensify uses bank-level security measures. Learn more about [Expensify's security policies](/articles/new-expensify/settings/Encryption-and-Data-Security).
