---
title: Domain Migration
description: Learn how to migrate your company’s email domain in New Expensify.
internalScope: Audience is Domain Admins and IT admins. Covers high-level options and the recommended process for migrating from one email domain to another. Does not cover detailed card-feed migration edge cases or individual account recovery beyond directing users to human support.
keywords: [New Expensify, Workspaces, Domains, domain migration, change email domain, update email address, domain control]
---

If your company's email domain changes, such as from `@old-domain.com` to `@new-domain.com`, Expensify can help you migrate domain control and update employee logins.

---

## Before you start Domain Migration

**Important:** If your company uses the Expensify Card or active company card feeds, select **Account > Help > Talk to a human** before attempting a migration. Account managers are available only to companies with **100+ paid users**; if you have an assigned account manager, you can contact them directly instead.

---

## How to request an assisted domain migration

This is the recommended approach when possible.

You can request an assisted Domain Migration if:

- The old domain is verified
- Email addresses match a 1:1 format, such as `name@olddomain.com` to `name@newdomain.com`
- Members have not already created separate accounts under the new email address

If these conditions are met, select **Account > Help > Talk to a human** and request a **Domain Migration**.

The support team can assist with:

 - Update login email addresses
 - Transfer domain control
 - Help preserve account history

This method reduces risk and avoids duplicate accounts.

---

## How to migrate your domain manually

Use this approach if automatic migration isn’t possible. This process requires careful coordination to prevent duplicate accounts or lost history.

To manually migrate your domain: 

1. Add your new email address as an additional contact method on your account.
   - [How to update your email address](https://help.expensify.com/articles/new-expensify/settings/Update-Email-Address)
2. Claim and verify your new domain.
   - [Claim and verify a domain](https://help.expensify.com/articles/new-expensify/domains/Claim-and-Verify-a-Domain)
3. If you use domain groups, update group restrictions on the old domain. This includes disabling any setting that prevents switching the primary contact method. Then recreate the needed groups on the new domain.
   - [Domain groups](https://help.expensify.com/articles/new-expensify/domains/Domain-Groups)
4. Switch your primary contact method to the new email address (swap primary and secondary emails).
5. Move any card feeds to the new domain.
   - For commercial card feeds, select **Account > Help > Talk to a human** to request assistance with the move.
   - **Note:** Any unprocessed transactions may need to be handled before migration to avoid data loss.
6. Remove/reset any legacy domain setup that is no longer needed, such as removing extra domain admins from the old domain if applicable.

If employees already created separate accounts under the new email or you encounter account-history issues during migration, select **Account > Help > Talk to a human** to request assisted migration guidance.

# FAQ

## Can I migrate my domain without losing expense history?

Yes. If done correctly, members keep their full expense history, reports, and approvals. To reduce the risk of duplicate accounts or lost history, select **Account > Help > Talk to a human** to request assisted Domain Migration whenever possible.

## Do I need to verify the new domain before migrating?

- If you are requesting an assisted domain migration, do not add or verify the new domain in Expensify before discussing the migration with human support.
- If you are migrating your domain manually, you will need to verify the new domain.

## What happens to the Expensify Card during Domain Migration?

If your company uses the Expensify Card or commercial card feeds, select **Account > Help > Talk to a human** before starting migration. Card feeds may need to be moved manually to prevent transaction interruptions.

## Can I keep the old domain active after migration?

Yes. Some companies temporarily keep both domains active during transition. However, once migration is complete and verified, you can remove unnecessary admins and settings from the old domain.
