---
title: Set Distance Rates
description: Set and manage rates for distance reimbursement in your Expensify workspace.
keywords: [New Expensify, distance rates, mileage reimbursement, enable distance rates, workspace settings, bulk edit rates, auto-update government rate, EUR government mileage rates, IRS standard rate, mileage rates, distance bands, auto-generated rate, lightning bolt icon, default currency change, miles kilometers unit, require GPS or map entry, disable manual distance, disable odometer entry, restrict distance expense types, UK Advisory Fuel Rates, HMRC advisory fuel rates, AFR, approved mileage allowance payments, VAT on mileage, reclaim VAT on mileage, fuel rate distance rates, 20% tax rate error, missing VAT rate error, standard VAT rate, Standard VAT (20%), Tax reclaimable on]
internalScope: Audience is workspace admins. Covers configuring and auto-updating distance rates, requiring GPS or map entry, excluding commutes, and managing office locations used for commute calculations. Does not cover creating distance expenses or detailed member management.
---

# Set Distance Rates

Distance rates determine how much members are reimbursed for distance-based travel. Workspace admins can create multiple rates, control when each applies, configure the associated taxes, and automatically update rates when supported governments publish new ones.

---

## Who can set distance rates

Workspace admins can configure distance rates for a workspace.

Automatic updates are available for Control workspaces with a default currency of USD, CAD, GBP, AUD, EUR, NOK, SEK, ZAR, CHF, DKK, or PLN.

---

## How to enable Distance rates for a workspace

1. In the navigation tabs (on the left on web, and at the bottom on mobile), go to **Workspaces > [workspace name]**.
2. Select **More features**.
3. Toggle **Distance rates** to enable the setting. 

Once enabled, **Distance rates** will appear in the workspace menu. 

**Note:** **Distance rates** is already enabled on workspaces that Expensify creates when you choose **Track expenses for my business** or **Organize my personal spending** during onboarding.

---

## How to add distance rates

1. In the navigation tabs (on the left on web, on the bottom on mobile), select **Workspaces > [workspace name]**.
2. Select **Distance rates**.
3. Select **Add rate**.
4. Enter the display name and rate value (e.g., $0.585 per mile or km). Enter $0 to track distance without reimbursement.
5. (Optional) Set a **Start date** and **End date** to define the period the rate applies to. Leave these blank if the rate has no time limit.
6. Click **Save**.

When a rate has a **Start date** or **End date**, Expensify automatically applies the correct rate based on the expense date. See [How Expensify selects a rate when multiple rates exist](#How-Expensify-selects-a-Distance-rate-based-on-the-expense-date) below.

---

## How to track tax on distance rates

To track taxes on distance rates, **Taxes** must be enabled on the workspace.[Learn how to track taxes](/articles/new-expensify/workspaces/Track-Taxes).

To enable **Track tax** for distance rates:

1. In the navigation tabs (on the left on web, on the bottom on mobile), select **Workspaces > [workspace name]**.
2. Select **Distance rates**.
3. Select **Settings**.
4. Enable **Track tax**

Once **Track tax** is enabled, you can assign a tax rate and tax reclaimable amount to an existing distance rate. The selected tax rate is automatically applied when the distance rate is used. 

While **Track tax** is enabled, the **Distance rates** table shows a **Tax reclaimable on** column with each rate's tax reclaimable amount, so you can check them at a glance.

**Note:** You can't assign a tax rate when creating a distance rate. Create the distance rate first, then edit it to configure the tax rate and tax reclaimable amount.

---

## How to exclude commutes from distance expenses

On Control workspaces, you can exclude a portion of each mileage claim that represents ordinary commuting, so members are reimbursed only for the eligible portion of a route.

To configure how commutes are excluded:

1. In the navigation tabs (on the left on web, on the bottom on mobile), select **Workspaces > [workspace name]**.
2. Select **Distance rates**.
3. Select **More (⋮) > Settings**.
4. Select **Exclude commutes**.
5. Choose **Remove fixed distance**.
6. Enter the fixed distance to subtract from each claim.
7. Select **Save**.

---

## How the Exclude commutes setting is applied

When **Remove fixed distance** is selected:

- Members can create distance expenses using **Map** or **GPS**. **Manual** and **Odometer** entry are hidden.
- The fixed distance exclusion applies to all members of the workspace, and the configured distance is subtracted from each distance expense.
- On each distance expense, members see a message confirming the portion that was removed, such as "removed 3.6 commute miles".
- If the excluded distance is greater than the trip distance, the reimbursable distance is set to zero.
- Changing the exclusion method or amount only affects future expenses. Existing expenses are not recalculated.

---

## How to exclude commutes using home and office locations

On Control workspaces, **Exclude usual commute** calculates exclusions using each member's home address, work arrangement, and office. Distance rates determine the reimbursement per mile or kilometer; commute exclusions determine how much of the route is eligible before that rate is applied.

Before enabling this method, add at least one office in **Workspaces > [workspace name] > Overview**. An existing **Company address** counts as an office location. Each member's assigned office provides the office reference for commute calculations; members without an individual assignment use the primary office.

1. In the navigation tabs (on the left on web, on the bottom on mobile), select **Workspaces > [workspace name] > Distance rates**.
2. Select **More (⋮) > Settings**.
3. Select **Exclude commutes**.
4. Choose **Exclude usual commute**.
5. When **Set a typical work arrangement** appears, choose **Office-based** or **Remote or mobile** for most current members, then select **Apply**.
6. Select **Save** to return to the distance settings.

For **Office-based** members:

- Direct trips between home and the office have no reimbursable distance.
- Trips from home to another location, such as a client, or from that location to home have the usual one-way commute subtracted. Reimbursable distance never falls below zero.
- Members must save a home address before creating a distance expense. Missing addresses trigger reminders to add one.

For **Remote or mobile** members, who have no regular workplace, home-and-office commute exclusions do not apply. This does not exempt them from a fixed-distance exclusion if the workspace uses **Remove fixed distance** instead.

Only **Map** and **GPS** distance methods are available while a commute exclusion is enabled. Members see the excluded distance during confirmation and on the final expense.

To change the starting arrangement later, open **Exclude commutes > Default work arrangement** and choose an arrangement. You can also [set a member's work arrangement individually](/articles/new-expensify/workspaces/Manage-Workspace-Members-and-Access#How-to-set-a-work-arrangement-for-commute-exclusions). Work arrangement changes apply to future mileage calculations; existing expenses are not automatically recalculated.

---

## How to add office locations for commute exclusions

Workspace admins can add multiple office locations so members' commutes are calculated against the office they use, rather than a single company address.

1. In the navigation tabs (on the left on web, on the bottom on mobile), select **Workspaces > [workspace name] > Overview**.
2. Under **Office locations**, select **Add office location**.
3. Enter a name in the **Location name** field and the office address. The name is optional when adding an office; if left blank, a name is generated automatically.
4. To use this office for members without an individual office assignment, select **Set as primary**.
5. Select **Save**.

Repeat these steps to add more offices. If there is no **Company address**, the first office you add becomes the primary office automatically.

You can [assign members to an office individually or in bulk](/articles/new-expensify/workspaces/Manage-Workspace-Members-and-Access#how-to-assign-an-office-location-to-a-member). The assigned office is used by **Exclude usual commute**; it does not change the **Remove fixed distance** calculation.

---

## How to update or remove office locations for commute exclusions

These steps apply to offices created with **Add office location**. To edit the company address instead, select **Workspaces > [workspace name] > Overview > Company address**.

1. In the navigation tabs (on the left on web, on the bottom on mobile), select **Workspaces > [workspace name] > Overview**.
2. Under **Office locations**, select the office you want to update.
3. Edit the **Location name** field or address, or select **Set as primary** to make this the default office for members without an individual assignment.
4. Select **Save**.

To remove an office, open it and select the **Delete** icon, then select **Delete** to confirm. Members assigned to the deleted office use the primary office instead. You cannot delete the last office while **Exclude usual commute** is enabled if there is no **Company address**.

---

## How to change a distance rate, effective dates, or tax rate

1. In the navigation tabs (on the left on web, on the bottom on mobile), select **Workspaces > [workspace name]**.
2. Select **Distance rates**.
3. Select the rate you want to edit. 
4. Update any of the available settings:
   - **Name**
   - **Rate**
   - **Start date**
   - **End date**
   - **Tax rate** (if enabled)
   - **Tax reclaimable on** (if enabled)
5. Select **Save**.

On web with a wide screen, you can also edit a rate's **Name**, **Rate**, or **Tax reclaimable on** amount (if enabled) directly from the table. Hover over the value and select the **Edit** icon to edit it inline.

---

## How to disable or delete distance rates

To prevent members from using a distance rate, you can either disable it or delete it.

- Disabled rates remain in the workspace but cannot be selected on new distance expenses.
- Deleted rates are permanently removed.

1. In the navigation tabs (on the left on web, on the bottom on mobile), select **Workspaces > [workspace name]**.
2. Select **Distance rates**.
3. Select each rate you want to disable or delete.
4. Access the actions for your selection:
   - On web with a wide screen: Use the selection bar.
   - On mobile or a narrow screen: Select the button showing the number of rates selected (for example, **2 selected**).
5. Choose **Disable rates** or **Delete rates**.

---

## How to automatically update distance rates when government rates change

Expensify can automatically update distance rates in your workspace when the standard government reimbursement rate changes, such as the IRS standard mileage rate in the United States or equivalent rates in supported countries.

When **Auto-update government rate** is enabled, Expensify adds a new effective-dated distance rate when a supported government publishes a new rate. This means admins don't need to manually update the standard rate each time it changes.

Expensify uses the workspace default currency to determine which government publishes the rate: USD for the United States, CAD for Canada, GBP for Great Britain, AUD for Australia, NOK for Norway, SEK for Sweden, ZAR for South Africa, CHF for Switzerland, DKK for Denmark, and PLN for Poland. Because several countries use EUR, workspaces with a default currency of EUR select the country instead: Austria, Belgium, Finland, Germany, the Netherlands, Portugal, or Spain.

To enable automatic updates:

1. In the navigation tabs (on the left on web, on the bottom on mobile), select **Workspaces > [workspace name]**.
2. Select **Distance rates**.
3. Select **Settings**.
4. Enable **Auto-update government rate**.
5. If the workspace default currency is EUR, select a country and click **Save**.

To change the country later, select **Country** under **Auto-update government rate**.

---

## What happens when Expensify automatically updates a distance rate

When **Auto-update government rate** is enabled and a new supported government rate takes effect:

- Expensify adds a new rate with a **Start date** matching the date the new rate takes effect.
- Previous rates remain available so historical expenses can retain the rate that applied on their expense date.
- If the previous government rate does not have an **End date**, Expensify sets its **End date** to the day before the new rate takes effect.

Workspace admins can still edit or disable an automatically added rate.

![Distance rates showing automatically created government rates]({{site.url}}/assets/images/Distance_rates_automatic_update.png){:width="100%"}

---

## How UK workspaces get a distance rate for each Advisory Fuel Rate

UK businesses can reclaim VAT on the fuel portion of mileage. HMRC publishes Advisory Fuel Rates for this, one for each fuel type and engine size. A GBP workspace gets a distance rate for each Advisory Fuel Rate when all of these are enabled:

- **Auto-update government rate**
- **Taxes**
- **Track tax** on **Distance rates**

The workspace gets a rate for each fuel type and engine size, such as **Cars & Vans (Diesel/Hybrid) - Up to 1600cc** and **Cars & Vans (Electric) - Home charged**. Each rate:

- Uses the standard HMRC mileage rate as its amount, for example £0.55 per mile.
- Uses the band's Advisory Fuel Rate as its **Tax reclaimable on** amount, for example £0.15.
- Uses the workspace's enabled tax rate that matches the UK standard VAT rate, whatever its name. If there isn't one, Expensify adds a standard VAT tax rate.

Expensify adds new rates when HMRC publishes new Advisory Fuel Rates, usually each quarter, or a new standard mileage rate. Each earlier rate gets an **End date**, and its name shows the dates it applied, such as **Cars & Vans (Diesel/Hybrid) - Up to 1600cc - 9/1/26 - 11/30/26**.

The standard HMRC mileage rate stays enabled alongside them, without a tax rate. If you want members to use only the Advisory Fuel Rates, disable the standard rate.

To hide rates your members don't need, disable them instead of deleting them. If you haven't edited a disabled rate, its replacement is added disabled too, but a deleted rate is added again with the next update.

If you disable **Taxes** or **Track tax**, future updates add the single standard HMRC mileage rate instead. The Advisory Fuel Rate distance rates already in the workspace stay.

---

## How to fix the missing VAT rate error on UK Advisory Fuel Rates

If an enabled Advisory Fuel Rate distance rate has no valid tax rate, a red dot leads from the workspace to **Workspaces > [workspace name] > Distance rates > Settings**. There, under **Track tax**, you'll see an error, and each affected rate shows the same error under its **Tax rate** field.

This happens when:

- The workspace imports tax rates from an accounting integration that has no standard VAT tax rate. Expensify doesn't add one, because the next sync would remove it. The error reads "Please add a 20% tax rate in [integration name] to track tax on the UK Advisory Fuel Rates."
- The workspace has no accounting integration and its standard VAT tax rate was deleted or disabled. The error reads "Please add a 20% tax rate to track tax on the UK Advisory Fuel Rates."

To fix the error, add a tax rate that matches the UK standard VAT rate:

- **With an accounting integration:** Add it in the accounting integration, then sync the connection in Expensify.
- **Without an accounting integration:** Add it in **Workspaces > [workspace name] > Taxes**.

While **Auto-update government rate** is enabled, Expensify links the Advisory Fuel Rate distance rates to the standard VAT tax rate, and the error clears. Otherwise, select the standard VAT tax rate in each rate's **Tax rate** field.

If you want the Advisory Fuel Rate distance rates without VAT, select the **Close** icon on the error to dismiss it. This hides the error for every admin on the workspace, and it won't appear again.

[Learn how to track taxes](/articles/new-expensify/workspaces/Track-Taxes).

---

## How to tell which distance rates Expensify created automatically

On the **Distance rates** page, a rate that Expensify created from a published government rate shows a lightning bolt icon next to its amount. Hovering the icon shows the message **This rate is auto-generated.**

A rate keeps the lightning bolt icon only while its amount, **Start date**, **End date**, and **Tax reclaimable on** amount still match the government rate it was created from. When a workspace admin edits any of those values, the rate is no longer an unchanged copy of the government rate and the lightning bolt icon is removed. Editing a rate's name, **Tax rate**, or whether it's enabled doesn't remove the icon.

Changes Expensify makes on its own, such as converting a rate between **Miles** and **Kilometers**, do not count as an edit. Those rates keep the lightning bolt icon.

---

## What happens to distance rates when you change the workspace default currency

Expensify determines the publishing government from the workspace default currency, so changing the default currency changes which government rate applies. When **Auto-update government rate** is enabled and you change the default currency to another supported currency (if you change it to EUR, you'll select a country first):

- Expensify adds a new government rate for the new currency's country, with the lightning bolt icon.
- Expensify sets the workspace **Unit** to the unit that country publishes in: **Miles** for the United States and Great Britain, and **Kilometers** for all other supported countries.
- Government rates created before the change remain in the workspace, converted to the new **Unit** so every rate is shown in the same unit.
- Those earlier rates keep the lightning bolt icon, because converting a rate to a different unit is not a manual edit. Rates that an admin edited stay without the icon.

---

## How Expensify selects a distance rate based on the expense date

When a workspace has more than one distance rate, Expensify uses effective dates to determine which rate applies to an expense. This allows a workspace to keep multiple rates active, such as a previous year's rate and a new rate.

 - When a member creates a distance expense, Expensify selects the rate whose **Start date** and **End date** include the expense date, using the most narrow and most recent date range if multiple apply,
 - If a member manually selects a rate that isn't valid for the expense date, the expense shows a violation indicating that the rate doesn't match the selected date. 
 - Setting effective dates is optional. Rates without a **Start date** or **End date** continue to apply without an effective-date restriction.

---

## How to require GPS or map entry for distance expenses

Workspace admins can control how members log trips by requiring a map-based route or a GPS-tracked trip on every distance expense. When **Require GPS or map entry** is enabled, manual and odometer entry are disabled for the workspace.

To require GPS or map entry:

1. In the navigation tabs (on the left on web, on the bottom on mobile), select **Workspaces > [workspace name]**.
2. Select **Distance rates**.
3. Select **Settings**.
4. Enable **Require GPS or map entry**.

After you enable it:

- Members creating a distance expense on the workspace see only the **Map** and **GPS** options. **Manual** and **Odometer** are hidden.
- If a member tries to create a manual or odometer distance expense on the workspace, Expensify shows a message that the workspace requires either map-based or GPS-tracked distance expenses.
- Existing distance expenses are not changed, and members can still edit them.

**Exclude commutes** also requires GPS or map entry, because commute exclusions are calculated from the trip's route. While **Exclude commutes** is set to anything other than **Do not exclude commute**, manual and odometer entry are disabled and **Require GPS or map entry** stays on and locked. To turn off **Require GPS or map entry**, first set **Exclude commutes** to **Do not exclude commute**.

---

# FAQ

## Can I create multiple distance rates?

Yes. A workspace can have multiple active distance rates. Members can select from the available rates when creating a distance expense.

## Can I disable a distance rate without deleting it?

Yes. Disabled distance rates remain in the workspace but cannot be selected on new distance expenses. You can re-enable the rate at any time.

## Can I apply taxes to distance rates?

Yes. **Taxes** must be enabled on the workspace, and **Track tax** must be enabled for **Distance rates**. You can then edit an existing distance rate to assign a tax rate and tax reclaimable amount. The selected tax rate is automatically applied when the distance rate is used.

## What does Tax reclaimable on mean for a distance rate?

**Tax reclaimable on** represents the portion of the distance rate that tax can be reclaimed on. It is entered as a fixed monetary value for the distance rate.

For UK Advisory Fuel Rate distance rates, it's the band's Advisory Fuel Rate, which is the fuel-only portion of the mileage rate. For example, 100 miles at £0.55 with a £0.14 Advisory Fuel Rate includes £14 of fuel, and the VAT on that fuel, £2.33, is reclaimable.

## Why is Tax reclaimable on zero for the Cars & Vans (Electric) - Home charged rate?

When an employee charges an electric car at home, HMRC treats the electricity as supplied to the employee, not the business, so the business can't reclaim VAT on it. The **Cars & Vans (Electric) - Home charged** rate still reimburses the standard mileage rate, with no VAT to reclaim. Learn more in [HMRC's VAT guidance on charging electric vehicles](https://www.gov.uk/guidance/vat-on-motoring-expenses-notice-70064#electricity-for-charging-electric-vehicles).

## What happens if I delete a distance rate?

Deleted distance rates are permanently removed from the workspace and cannot be restored. If you want to prevent members from using a rate without removing it permanently, disable the rate instead.

## Can I change the reimbursement rate for existing distance expenses?

No. Editing a distance rate only affects future distance expenses. Existing expenses keep the rate that was applied when the expense was created.

Moving an individual distance expense to another workspace can recalculate its amount if no equivalent rate is available in the destination workspace. [Learn what happens to a distance expense that moves to another workspace](/articles/new-expensify/reports-and-expenses/Distance-Expenses).

## Do I need at least one distance rate?

Yes. When **Distance rates** is enabled, the workspace must always have at least one active distance rate.

## Why isn't Auto-update government rate turned on for my workspace?

**Auto-update government rate** is only available on Control workspaces, and it's turned on by default only for new ones with a default currency of USD, CAD, GBP, AUD, NOK, SEK, ZAR, CHF, DKK, or PLN. For existing workspaces and EUR workspaces, turn it on manually. EUR workspaces also need to select a country first, because several countries use EUR.

## Why did the lightning bolt icon disappear from one of my distance rates?

The lightning bolt icon means the rate still matches the government rate it was created from. It's removed once a workspace admin changes the rate amount, **Start date**, **End date**, or **Tax reclaimable on** amount. Changing the name, **Tax rate**, or whether the rate is enabled keeps the icon. A rate that Expensify converted between **Miles** and **Kilometers** on its own keeps the icon.

## Why did my workspace switch between Miles and Kilometers?

When **Auto-update government rate** is enabled, Expensify sets the workspace **Unit** to the unit used by the government that publishes rates for your default currency. Changing the workspace default currency can therefore change the **Unit**. Existing rates are converted so they're all shown in the same unit.

## Can I keep government rates for more than one country?

Yes. Government rates added before you changed the workspace default currency remain in the workspace and can still be selected on distance expenses. All rates are shown in the workspace's current **Unit**.
