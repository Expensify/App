---
title: Manage Domain Members
description: Learn how to manage domain members in New Expensify.
internalScope: Audience is Domain Admins. Covers inviting/adding domain members, signing members out on all devices, closing accounts, promoting members to Domain Admin, and moving a member between domain groups (including Workspace Admin restrictions). Does not cover domain verification, SAML setup, Domain Groups configuration, or account access troubleshooting.
keywords: [New Expensify, Workspaces, Domains, domain members, verify domain, domain admin, domain control, remove domain member, deactivate domain user, invite domain user, promote to domain admin, workspace admins, move member to group, domain group, sign out domain member, sign out on all devices, sign out all sessions]
---

# Manage Domain Members

Managing domain members helps your organization control who can use Expensify with your company email domain, and which domain-level settings apply to them.

There are two types of members within Domain Settings:
- **Domain Member**: Subject to domain rules. Members must have an email address under the domain as their primary or secondary contact method, such as `@yourcompany.com`.
- **Domain Admin**: Has full control over domain settings, including adding/removing members, managing rules, and configuring security settings. Admins do not need an email address associated with the domain.

---

## Who can manage Domain Members

Only Domain Admins can invite, remove, deactivate, promote, or sign out Domain Members.

Your domain must be verified before you can invite and manage members. Learn how to [claim and verify a domain](https://help.expensify.com/articles/new-expensify/domains/Claim-and-Verify-a-Domain).

---

## How to add a Domain Member

You can add Domain Members in two ways: automatically or manually.

1. **Automatic signup**: Accounts created with a domain email, such as `name@yourcompany.com`, are added automatically.
2. **Manual addition**: A Domain Admin can invite members.

## How Domain Members are added automatically 

Members are automatically added when they use an email from your verified domain.

- **Members new to Expensify**: Accounts created with a domain email are automatically added as members.
- **Existing Expensify members**: Members can add a domain email as a primary or secondary contact method. Once verified, the members are automatically added to the domain.

If a member has multiple contact methods, the primary contact method takes precedence.

## How to manually invite a Domain Member

1. Go to **Workspaces**, then select the **Domains** tab.
2. Select your domain.
3. Click **Domain Members**.
4. Enter the member’s email address, then click **Invite**.

---

## How to close or deactivate a Domain Member's account

Domain Admins can close a member’s account when they leave the company.

1. Go to **Workspaces**, then select the **Domains** tab.
2. Select your domain.
3. Click **Domain Members**.
4. Select the member.
5. Click **Close account**.

**Note:** Closed accounts can be reopened by reinviting the member from the Domain Members page.

---

## How to sign a Domain Member out on all devices

Domain Admins can sign a member out of Expensify on every device, for example if the member loses a device or their account may be compromised. This option only appears for verified domains.

1. In the navigation tabs (on the left on web, on the bottom on mobile), select **Workspaces > Domains > [domain name] > Domain members**.
2. Select the member.
3. Select **Sign out on all devices**.
4. Select **Sign out on all devices** again to confirm.

You stay signed in, and a message confirms that the member has been signed out on all devices.

If the sign-out fails, an error appears in the confirmation. Select **Sign out on all devices** to try again, or select **Cancel**.

## What a Domain Member sees after being signed out on all devices

The member is signed out of Expensify on every device and must sign in again to keep using Expensify.

After they sign in, the member sees a message from Concierge that names the admin who signed them out: "You were signed out on all devices by [admin name]. You can sign in again."

---

## How to promote a Domain Member to Domain Admin

You can give any member permission to manage domain settings by promoting them to a Domain Admin.

1. Go to **Workspaces**, then select the **Domains** tab.
2. Select your domain.
3. Open **Domain Admins**.
4. Add the member’s email address or phone number.

---

## How to review a Domain Admin request

When someone requests Domain Admin access to a domain you administer, a green dot appears on **Workspaces**, the domain's row on the **Domains** tab, and **Domain admins** for that domain.

1. In the navigation tabs (on the left on web, on the bottom on mobile), select **Workspaces**.
2. Select the **Domains** tab.
3. Select the domain.
4. Select **Domain admins**.
5. Find the person in the **Requests** section.
6. Click **Approve** to make them a Domain Admin, or **Deny** to clear the request.

The **Requests** section only appears when a request is waiting. After the last request is approved or denied, the section and green dot disappear.

---

## How to move a Domain Member to a different domain group

Domain Admins can move a member from one domain group to another to change which domain-level rules apply to them.

**Note:** You must be a Workspace Admin for the target domain group's **Preferred Workspace**. See the FAQ below for details.

1. Go to **Workspaces**, then select the **Domains** tab.
2. Select your domain.
3. Click **Domain Members**.
4. Select the member.
5. Click **Domain group**.
6. Select the group you want to move the member to.
7. Click **Save**.

## How to assign a Vacation Delegate on behalf of a Domain Member

Domain Admins can assign or unassign a vacation delegate on behalf of a domain member.

1. Go to **Workspaces**, then select the **Domains** tab.
2. Select your domain.
3. Click **Domain Members**.
4. Select the member.
5. Click **Vacation delegate**.
6. Select **Choose delegate**, then select the member you want to assign as the delegate.
7. Under **Clear after (recommended)**, choose the last day the delegate should cover (optional).
8. Select **Save**.

---

# FAQ

## What happens if a member removes their domain email?

If a member removes their domain email from their contact methods, they’ll no longer be listed as a Domain Member.

## Why can't I move a member to a domain group?

You must be a Workspace Admin for the **Preferred Workspace** set on the target domain group. If you're not a Workspace Admin for that workspace, the move will be blocked. Contact a Workspace Admin for the relevant workspace to get admin access, or ask them to move the member for you.

## Can Domain Admins be outside the company domain?

Yes. Domain Admins don’t need to use a domain email — they can manage the domain from any account.

## Can I remove a Domain Member without closing their account?

No. To remove a Domain Member, you must deactivate (close) the account. However, you can always reinvite them later.

## Can I add or remove a vacation delegate for a Domain Member?

Yes. As a Domain Admin, you can add or remove a Vacation Delegate on behalf of a domain member. This is a great option if the member is already out of office, but forgot to set their own delegate.

## What happens if I sign myself out on all devices from Domain members?

You're signed out of Expensify on every device, including the one you're using, and must sign in again. This works the same as signing out from **Device management**. [Learn how to manage logged-in devices](/articles/new-expensify/settings/Manage-Logged-in-Devices).

## Can a copilot sign out a Domain Member on all devices?

No. You must be signed in to your own Domain Admin account to sign a member out on all devices.

