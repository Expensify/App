# Travel Topic Index

This internal index lists recommended canonical locations for Travel topics. When writing or updating help content, link to these locations instead of duplicating explanations where possible.

This index is for help content authors, not members. It covers all 48 current Travel articles. Canonical selections are editorial recommendations.

## Columns

- **Product**: where the member or admin takes the action. **Expensify** means inside Expensify (workspace, app, or Expensify support). **Travel** means inside Expensify Travel, which is powered by Spotnana. **Both** means the flow spans the two.
- **Spotnana doc(s)**: the corresponding published Spotnana help center article(s), from https://spotnana.freshdesk.com/en/support/solutions. Where Spotnana splits one topic across several articles, all of them are listed, with the closest match first. Each Spotnana article ID (the number at the start of the URL) is stable even if the slug changes.
- **None**: Spotnana has no corresponding article, usually because the feature is Expensify-specific. Automated checks skip these rows.
- **Match confidence**: unmarked means a strong match. *(Medium)* means a close topical match that needs a human check. *(Low)* means the nearest available Spotnana doc is only loosely related. Automated checks should only open PRs for unmarked and *(Medium)* rows, and should list *(Low)* rows for human review instead.
- **Change tracking**: the [Spotnana article tracking](#spotnana-article-tracking) table at the bottom stores each Spotnana article's "Modified on" line exactly as the page shows it. A monthly check re-reads each article and only compares the ones whose string changed.

Matches were made from article titles and topics, and some were not verified against the full Expensify article text. Confirm each row before relying on it for automation.

## Getting started

| Topic | Product | Canonical location | Spotnana doc(s) | What it covers |
| --- | --- | --- | --- | --- |
| Travel and Expensify connection | Both | [Account connection](https://help.expensify.com/articles/travel/getting-started/How-Expensify-and-Expensify-Travel-Connect#what-is-expensify-travel) | None | Travel access, bookings becoming expenses, and opening related trips |
| Travel support and trip fees | Travel | [Travel agent support](https://help.expensify.com/articles/travel/getting-started/How-to-Get-Expensify-Travel-Support-from-an-Agent#who-can-contact-travel-agent-support) | [Request agent assistance for a traveler](https://spotnana.freshdesk.com/en/support/solutions/articles/72000623767-request-agent-assistance-for-a-traveler) *(Medium)* | Contact options, support responsibilities, and self-serve versus assisted fees |
| Travel terminology | Travel | [Common travel terms](https://help.expensify.com/articles/travel/getting-started/Common-Travel-Terms-and-Abbreviations#common-travel-terms) | [Common Corporate Travel Terms](https://spotnana.freshdesk.com/en/support/solutions/articles/72000614140-common-corporate-travel-terms)<br>[Common Travel Management Abbreviations](https://spotnana.freshdesk.com/en/support/solutions/articles/72000607561-common-travel-management-abbreviations) | Terms, abbreviations, and fare basis codes |

## Traveler profile

| Topic | Product | Canonical location | Spotnana doc(s) | What it covers |
| --- | --- | --- | --- | --- |
| Personal information | Travel | [Update personal information](https://help.expensify.com/articles/travel/getting-started/setting-up-your-profile/Adding-Your-Personal-Information#how-to-add-or-update-your-personal-information) | [Edit my profile](https://spotnana.freshdesk.com/en/support/solutions/articles/72000606607-edit-my-profile) | Traveler identity, contact details, and documents |
| Loyalty programs | Travel | [Add loyalty programs](https://help.expensify.com/articles/travel/getting-started/setting-up-your-profile/Adding-Loyalty-Programs#how-to-add-loyalty-programs) | [Loyalty programs](https://spotnana.freshdesk.com/en/support/solutions/articles/72000614482-loyalty-programs) | Saving memberships for bookings |
| Payment cards | Travel | [Add a payment card](https://help.expensify.com/articles/travel/getting-started/setting-up-your-profile/Adding-a-Company-Card-or-Personal-Card-for-Travel#how-to-add-a-credit-card-to-book-travel) | [Add a payment method](https://spotnana.freshdesk.com/en/support/solutions/articles/72000623434-add-a-payment-method) | Profile-level company or personal cards |
| Travel preferences | Travel | [Set travel preferences](https://help.expensify.com/articles/travel/getting-started/setting-up-your-profile/Setting-Travel-Preferences#how-to-set-your-travel-preferences) | [Set personal preferences](https://spotnana.freshdesk.com/en/support/solutions/articles/72000621207-set-personal-preferences) | Air, hotel, car, and rail preferences |
| Travel arrangers | Travel | [Add a travel arranger](https://help.expensify.com/articles/travel/getting-started/setting-up-your-profile/Adding-a-Travel-Arranger#how-to-add-a-travel-arranger) | [Assign travel arrangers to your profile](https://spotnana.freshdesk.com/en/support/solutions/articles/72000623378-assign-travel-arrangers-to-your-profile) | Profile-level delegation |
| Secondary approvers | Travel | [Add a secondary approver](https://help.expensify.com/articles/travel/getting-started/setting-up-your-profile/Adding-a-Secondary-Approver#how-to-add-a-secondary-approver) | [Approvers](https://spotnana.freshdesk.com/en/support/solutions/articles/72000633554-approvers) *(Medium)* | Profile-level backup approval setup |

## Company setup

| Topic | Product | Canonical location | Spotnana doc(s) | What it covers |
| --- | --- | --- | --- | --- |
| Enable Travel | Expensify | [Enable Travel on a workspace](https://help.expensify.com/articles/travel/company-setup/Enable-Travel-on-a-Workspace#how-to-enable-expensify-travel) | None | Enablement, setup, and access troubleshooting |
| User management | Both | [User provisioning](https://help.expensify.com/articles/travel/company-setup/Managing-Users#how-users-are-provisioned-to-expensify-travel) | [Edit a user profile](https://spotnana.freshdesk.com/en/support/solutions/articles/72000607778-edit-a-user-profile) *(Medium)* | Provisioning, profiles, permissions, and configuration |
| Groups and roles | Travel | [Groups, roles, and scopes](https://help.expensify.com/articles/travel/company-setup/Managing-Groups-and-Roles#how-groups-roles-and-scopes-work) | [Role, group, and permissions management and access controls (RBAC)](https://spotnana.freshdesk.com/en/support/solutions/articles/72000659674-role-group-and-permissions-management-and-access-controls-rbac-) | Permission model, membership, and direct role assignments |
| Departments | Travel | [Create a department](https://help.expensify.com/articles/travel/company-setup/Creating-Departments#how-to-create-a-department) | None | Department creation, profile assignment, and policy use |
| Booking restrictions | Travel | [Booking restriction settings](https://help.expensify.com/articles/travel/company-setup/Configuring-Booking-Restrictions#how-to-access-booking-restriction-settings) | [Restrict users from booking](https://spotnana.freshdesk.com/en/support/solutions/articles/72000628852-restrict-users-from-booking)<br>[Restrict travel bookings by location](https://spotnana.freshdesk.com/en/support/solutions/articles/72000604673-restrict-travel-bookings-by-location) | User and country/region restrictions, including phased rollouts |
| Email notifications | Travel | [Configure notification rules](https://help.expensify.com/articles/travel/company-setup/Configuring-Email-Notifications#how-to-configure-notification-rules) | [Set company notifications](https://spotnana.freshdesk.com/en/support/solutions/articles/72000642102-set-company-notifications) | Company notification rules and approver settings |
| Traveler messaging | Travel | [Create traveler messaging](https://help.expensify.com/articles/travel/company-setup/Set-Up-Traveler-Messaging#how-to-create-traveler-messaging) | [Configure traveler messaging](https://spotnana.freshdesk.com/en/support/solutions/articles/72000643120-configure-traveler-messaging) | Creating, targeting, publishing, and managing banners |
| Supplier programs | Travel | [Supplier program settings](https://help.expensify.com/articles/travel/company-setup/Adding-Supplier-Programs#how-to-access-supplier-program-settings) | [UATP cards](https://spotnana.freshdesk.com/en/support/solutions/articles/72000628498-uatp-cards) *(Medium)*<br>[United PassPlus credit cards](https://spotnana.freshdesk.com/en/support/solutions/articles/72000628501-united-passplus-credit-cards)<br>[Direct billing for rental cars](https://spotnana.freshdesk.com/en/support/solutions/articles/72000621033-direct-billing-for-rental-cars) | Airline programs and car direct-billing programs |
| Corporate rates | Expensify | [Import corporate rates](https://help.expensify.com/articles/travel/company-setup/Importing-Corporate-Rates#how-to-import-corporate-rates-into-expensify-travel) | None | Adding negotiated rates |
| Workspace coding | Both | [Sync workspace coding](https://help.expensify.com/articles/travel/company-setup/Sync-Workspace-Coding-to-Expensify-Travel#how-to-sync-coding-to-expensify-travel) | [Create a custom field](https://spotnana.freshdesk.com/en/support/solutions/articles/72000607812-create-a-custom-field) *(Low)* | Booking questions, expense coding, and sync limitations |

## Payments and billing

| Topic | Product | Canonical location | Spotnana doc(s) | What it covers |
| --- | --- | --- | --- | --- |
| Central Billing | Travel | [Central Billing](https://help.expensify.com/articles/travel/company-setup/Central-Billing#what-is-central-billing) | [Add a central card as a payment method](https://spotnana.freshdesk.com/en/support/solutions/articles/72000607892-add-a-central-card-as-a-payment-method) | Company payment methods, card setup, permissions, booking, and reconciliation |
| Enable Consolidated Travel Billing | Expensify | [Workspace setup](https://help.expensify.com/articles/travel/consolidated-travel-billing/Enable-Consolidated-Travel-Billing-in-a-Workspace#how-to-enable-consolidated-travel-billing-in-a-workspace) | None | Eligibility, enablement, existing feeds, and charges |
| Book using Consolidated Travel Billing | Both | [Booking workflow](https://help.expensify.com/articles/travel/consolidated-travel-billing/Book-Travel-Using-Consolidated-Travel-Billing#how-to-book-travel-using-consolidated-travel-billing) | [Add a central card as a payment method](https://spotnana.freshdesk.com/en/support/solutions/articles/72000607892-add-a-central-card-as-a-payment-method) *(Low)* | Booking payment and Travel CVV |
| Hotel stays using Consolidated Travel Billing | Both | [Hotel check-in](https://help.expensify.com/articles/travel/consolidated-travel-billing/Complete-a-Hotel-Stay-Using-Consolidated-Travel-Billing#how-to-complete-your-hotel-check-in-using-consolidated-travel-billing) | None | Hotel acceptance, authorization forms, fallback payment, and post-stay handling |

## Booking travel

| Topic | Product | Canonical location | Spotnana doc(s) | What it covers |
| --- | --- | --- | --- | --- |
| Flights | Travel | [Book a flight](https://help.expensify.com/articles/travel/booking-travel/Book-a-Flight#how-to-book-a-flight) | [Book a flight](https://spotnana.freshdesk.com/en/support/solutions/articles/72000603924-book-a-flight) | Flight booking, confirmation, and receipts |
| Hotels | Travel | [Book a hotel](https://help.expensify.com/articles/travel/booking-travel/Book-a-Hotel#how-to-book-a-hotel) | [Book a hotel](https://spotnana.freshdesk.com/en/support/solutions/articles/72000604440-book-a-hotel) | Hotel booking, payment, loyalty details, and itinerary |
| Rental cars | Travel | [Book a rental car](https://help.expensify.com/articles/travel/booking-travel/Book-a-Rental-Car#how-to-book-a-rental-car) | [Book a rental car](https://spotnana.freshdesk.com/en/support/solutions/articles/72000604461-book-a-rental-car) | Booking, pickup/return options, and insurance questions |
| Rail | Travel | [Book rail travel](https://help.expensify.com/articles/travel/booking-travel/Book-Rail-Travel#how-to-book-rail-travel) | [Book a rail trip (U.S./UK/EU)](https://spotnana.freshdesk.com/en/support/solutions/articles/72000606512-book-a-rail-trip-u-s-uk-eu-) | Booking, tickets, and itinerary access |
| Book for another member | Travel | [Arrange travel for another member](https://help.expensify.com/articles/travel/booking-travel/Arrange-Travel-for-Another-User#how-to-book-for-another-member) | [Arrange travel for others](https://spotnana.freshdesk.com/en/support/solutions/articles/72000623466-arrange-travel-for-others) | Arranger permissions, booking, payment, and delegated trips |
| Guest bookings | Travel | [Book travel for a guest](https://help.expensify.com/articles/travel/booking-travel/Book-Travel-for-a-Guest#how-to-book-travel-for-a-guest) | [Book travel for a guest](https://spotnana.freshdesk.com/en/support/solutions/articles/72000604588-book-travel-for-a-guest) | Permissions, traveler details, approval, and profile errors |

## Managing trips

| Topic | Product | Canonical location | Spotnana doc(s) | What it covers |
| --- | --- | --- | --- | --- |
| Trip creation | Travel | [What is a trip?](https://help.expensify.com/articles/travel/managing-trips/Creating-Trips#what-is-a-trip) | [Create trips from a template](https://spotnana.freshdesk.com/en/support/solutions/articles/72000647277-create-trips-from-a-template) *(Low)* | Grouping reservations, creating trips, and the Trip view |
| Upcoming and past trips | Travel | [View trips](https://help.expensify.com/articles/travel/managing-trips/View-Upcoming-and-Past-Trips#for-individual-travelers) | [View trips](https://spotnana.freshdesk.com/en/support/solutions/articles/72000606528-view-trips) | Traveler and admin views, filters, and canceled bookings |
| Booking changes | Travel | [Edit a booking](https://help.expensify.com/articles/travel/managing-trips/Editing-Travel-Arrangements#how-to-edit-your-travel-booking) | [Modify a flight booking](https://spotnana.freshdesk.com/en/support/solutions/articles/72000604123-modify-a-flight-booking) *(Medium)*<br>[Modify a hotel booking](https://spotnana.freshdesk.com/en/support/solutions/articles/72000606594-modify-a-hotel-booking)<br>[Modify a car rental booking](https://spotnana.freshdesk.com/en/support/solutions/articles/72000629177-modify-a-car-rental-booking)<br>[Modify a rail trip (U.S./UK/EU)](https://spotnana.freshdesk.com/en/support/solutions/articles/72000623031-modify-a-rail-trip-u-s-uk-eu-) | Editing, support requirements, provider changes, and fees |
| Cancellations | Travel | [Cancel a booking](https://help.expensify.com/articles/travel/managing-trips/Canceling-Travel-Arrangements#how-to-cancel-a-booking) | [Cancel an entire trip (all bookings)](https://spotnana.freshdesk.com/en/support/solutions/articles/72000644362-cancel-an-entire-trip-all-bookings-) *(Medium)*<br>[Cancel a flight](https://spotnana.freshdesk.com/en/support/solutions/articles/72000604074-cancel-a-flight)<br>[Cancel a hotel booking](https://spotnana.freshdesk.com/en/support/solutions/articles/72000604454-cancel-a-hotel-booking)<br>[Cancel a rental car booking](https://spotnana.freshdesk.com/en/support/solutions/articles/72000604465-cancel-a-rental-car-booking)<br>[Cancel a rail trip (U.S./UK/EU)](https://spotnana.freshdesk.com/en/support/solutions/articles/72000621618-cancel-a-rail-trip-u-s-uk-eu-) | Cancellation, refunds or credits, and reporting effects |

## Travel policies and approvals

| Topic | Product | Canonical location | Spotnana doc(s) | What it covers |
| --- | --- | --- | --- | --- |
| Policy setup and membership | Travel | [Approval types and members](https://help.expensify.com/articles/travel/travel-policy/Setting-Approval-Types-and-Adding-Members#how-to-configure-general-tab-settings) | [Setting approval policies](https://spotnana.freshdesk.com/en/support/solutions/articles/72000625034-setting-approval-policies) | Parent policies, approval actions, approvers, and membership |
| Approving travel | Travel | [Review travel requests](https://help.expensify.com/articles/travel/travel-policy/Approving-Travel#how-to-review-and-approve-travel-requests) | [Approve or decline a booking](https://spotnana.freshdesk.com/en/support/solutions/articles/72000626901-approve-or-decline-a-booking)<br>[Approval dashboard](https://spotnana.freshdesk.com/en/support/solutions/articles/72000624924-approval-dashboard) | Dashboard, approval actions, approval types, and secondary approvers |
| Multiple policies | Travel | [Multi-policy configurations](https://help.expensify.com/articles/travel/travel-policy/Multi-Policy-Configurations#multi-policy-configurations) | [Set company policy](https://spotnana.freshdesk.com/en/support/solutions/articles/72000634288-set-company-policy) *(Low)* | Policy types, templates, assignments, and use cases |
| Flight policy | Travel | [Flight settings](https://help.expensify.com/articles/travel/travel-policy/Configuring-Flight-Settings#configuring-flight-settings) | [Set flight policies](https://spotnana.freshdesk.com/en/support/solutions/articles/72000638657-set-flight-policies)<br>[Configure your lowest logical fare settings](https://spotnana.freshdesk.com/en/support/solutions/articles/72000604676-configure-your-lowest-logical-fare-settings)<br>[Set ticket types allowed for air travel](https://spotnana.freshdesk.com/en/support/solutions/articles/72000635583-set-ticket-types-allowed-for-air-travel) | Fares, cabins, upgrades, budgets, booking windows, and emissions |
| Hotel policy | Travel | [Hotel settings](https://help.expensify.com/articles/travel/travel-policy/Configuring-Hotel-Settings#configuring-hotel-settings) | [Set a maximum price for hotel bookings](https://spotnana.freshdesk.com/en/support/solutions/articles/72000645927-set-a-maximum-price-for-hotel-bookings) *(Medium)*<br>[Maximum recommended hotel rate](https://spotnana.freshdesk.com/en/support/solutions/articles/72000616364-maximum-recommended-hotel-rate)<br>[Set hotel star rating minimum and maximum](https://spotnana.freshdesk.com/en/support/solutions/articles/72000652127-set-hotel-star-rating-minimum-and-maximum)<br>[Set hotel property exclusions](https://spotnana.freshdesk.com/en/support/solutions/articles/72000652117-set-hotel-property-exclusions)<br>[Set hotel policy rule exceptions by preferred tier](https://spotnana.freshdesk.com/en/support/solutions/articles/72000658058-set-hotel-policy-rule-exceptions-by-preferred-tier) | Rates, property types, price limits, booking windows, and cancellation |
| Car policy | Travel | [Car policy settings](https://help.expensify.com/articles/travel/travel-policy/Configuring-Car-Settings#car-policy-settings) | [Set vehicle types that are allowed for black car bookings](https://spotnana.freshdesk.com/en/support/solutions/articles/72000660861-set-vehicle-types-that-are-allowed-for-black-car-bookings) *(Low)* | Rental-car policy controls |
| Rail policy | Travel | [Rail policy settings](https://help.expensify.com/articles/travel/travel-policy/Configuring-Rail-Settings#rail-policy-settings) | None | Rail policy controls |
| Policy deletion | Travel | [Delete a travel policy](https://help.expensify.com/articles/travel/travel-policy/Deleting-a-Travel-Policy#deleting-a-travel-policy) | [Set company policy](https://spotnana.freshdesk.com/en/support/solutions/articles/72000634288-set-company-policy) *(Low)* | Removing a travel policy |

## Events and group travel

| Topic | Product | Canonical location | Spotnana doc(s) | What it covers |
| --- | --- | --- | --- | --- |
| Event management | Travel | [Events and templates](https://help.expensify.com/articles/travel/event-management/Travel-Event-Management#what-is-an-event) | [Create, publish, and manage an event](https://spotnana.freshdesk.com/en/support/solutions/articles/72000647274-create-publish-and-manage-an-event)<br>[Events (Overview)](https://spotnana.freshdesk.com/en/support/solutions/articles/72000626245-events-overview-) | Templates, events, invitations, group bookings, and edits |
| Event-attendee booking | Travel | [Book for event attendees](https://help.expensify.com/articles/travel/event-management/Booking-Travel-for-Event-Attendees#how-to-book-travel-for-an-employee-or-guest) | [Book travel for an event (employee/arranger)](https://spotnana.freshdesk.com/en/support/solutions/articles/72000626247-book-travel-for-an-event-employee-arranger-)<br>[Book travel for an event (non-employee/guest)](https://spotnana.freshdesk.com/en/support/solutions/articles/72000626248-book-travel-for-an-event-non-employee-guest-) | Requirements and booking workflow; proposed canonical article |
| Duplicate event-booking coverage | Travel | [Booking Event Travel](https://help.expensify.com/articles/travel/event-management/Booking-Event-Travel#how-to-book-travel-for-an-employee-or-guest) | [Book travel for an event (employee/arranger)](https://spotnana.freshdesk.com/en/support/solutions/articles/72000626247-book-travel-for-an-event-employee-arranger-)<br>[Book travel for an event (non-employee/guest)](https://spotnana.freshdesk.com/en/support/solutions/articles/72000626248-book-travel-for-an-event-non-employee-guest-) | Overlapping article to consolidate or give a distinct scope |
| Attendee event access | Travel | [View an event](https://help.expensify.com/articles/travel/event-management/View-Event-As-Employee-or-Guest#view-your-travel-as-an-employee) | [Book travel for an event (non-employee/guest)](https://spotnana.freshdesk.com/en/support/solutions/articles/72000626248-book-travel-for-an-event-non-employee-guest-) *(Medium)*<br>[Book travel for an event (employee/arranger)](https://spotnana.freshdesk.com/en/support/solutions/articles/72000626247-book-travel-for-an-event-employee-arranger-) | Employee and guest access, invitations, and itinerary visibility |

## Analytics, sustainability, and safety

| Topic | Product | Canonical location | Spotnana doc(s) | What it covers |
| --- | --- | --- | --- | --- |
| Travel analytics | Travel | [Analytics overview](https://help.expensify.com/articles/travel/travel-analytics/Overview-of-Analytics#traveler-and-approver-analytics) | [Insights and analytic reports](https://spotnana.freshdesk.com/en/support/solutions/articles/72000604712-insights-and-analytic-reports) | Traveler, approver, and company reports; filters, exports, and scheduling |
| Carbon emissions | Travel | [View carbon emissions](https://help.expensify.com/articles/travel/travel-analytics/Viewing-Carbon-Emissions#for-individual-travelers) | [Carbon emission calculations](https://spotnana.freshdesk.com/en/support/solutions/articles/72000618383-carbon-emission-calculations)<br>[Configure carbon cost](https://spotnana.freshdesk.com/en/support/solutions/articles/72000633457-configure-carbon-cost) | Individual and admin emissions reporting |
| Traveler safety | Travel | [Duty of care](https://help.expensify.com/articles/travel/travel-analytics/Traveler-Safety#what-is-duty-of-care-in-travel) | [Locate travelers - Duty of Care](https://spotnana.freshdesk.com/en/support/solutions/articles/72000612364-locate-travelers-duty-of-care) | Duty of care and live traveler tracking |

## Spotnana article tracking

Baseline captured 2026-12-10. **Modified on** is the exact text of the "Created by …, Modified on …" line at the top of each Spotnana article. It has no year for dates in the current year, so compare it as a string and treat any difference as a change. Identify articles by ID, since slugs and titles can change.

**Snapshot** says how the baseline was read. *Live* means the page was read directly. *Stored copy, date* means the fetch tool returned a saved copy from that date, which may be out of date. For example, article 72000642102 has since been renamed, but its stored copy still shows an older modified date. Re-read every *Stored copy* row live before relying on it as a baseline.

| Article ID | Title | Modified on | Snapshot |
| --- | --- | --- | --- |
| 72000623767 | Request agent assistance for a traveler | Mon, 22 Jan, 2024 at 5:00 PM | Stored copy, 2026-11-06 |
| 72000614140 | Common Corporate Travel Terms | Thu, 12 Oct, 2023 at 4:05 PM | Stored copy, 2026-09-24 |
| 72000607561 | Common Travel Management Abbreviations | Thu, 19 Sep, 2024 at 11:53 AM | Stored copy, 2026-11-06 |
| 72000606607 | Edit my profile | Thu, 22 Oct at 3:46 PM | Stored copy, 2026-11-06 |
| 72000614482 | Loyalty programs | Mon, 6 Oct, 2025 at 5:26 PM | Live |
| 72000623434 | Add a payment method | Fri, 4 Sep at 2:46 PM | Live |
| 72000621207 | Set personal preferences | Thu, 22 Oct at 3:47 PM | Live |
| 72000623378 | Assign travel arrangers to your profile | Fri, 11 Sep at 5:47 PM | Stored copy, 2026-12-03 |
| 72000633554 | Approvers | Tue, 4 Aug at 5:08 PM | Stored copy, 2026-09-27 |
| 72000607778 | Edit a user profile | Thu, 9 Jul at 10:41 AM | Stored copy, 2026-09-24 |
| 72000659674 | Role, group, and permissions management and access controls (RBAC) | Thu, 28 May at 5:26 PM | Stored copy, 2026-09-27 |
| 72000628852 | Restrict users from booking | Wed, 21 Oct at 3:55 PM | Live |
| 72000604673 | Restrict travel bookings by location | Mon, 12 Oct at 4:18 PM | Stored copy, 2026-11-06 |
| 72000642102 | Set company notifications (renamed from Set email preferences) | Fri, 9 Oct at 2:25 PM | Stored copy, 2026-11-06 |
| 72000643120 | Configure traveler messaging | Fri, 20 Nov at 2:55 PM | Stored copy, 2026-12-02 |
| 72000628498 | UATP cards | Fri, 26 Apr, 2024 at 11:39 AM | Stored copy, 2026-11-30 |
| 72000628501 | United PassPlus credit cards | Mon, 10 Jun, 2024 at 5:52 PM | Stored copy, 2026-11-06 |
| 72000621033 | Direct billing for rental cars | Mon, 12 Oct at 5:54 PM | Stored copy, 2026-12-03 |
| 72000607812 | Create a custom field | Tue, 28 Apr at 3:07 PM | Stored copy, 2026-09-24 |
| 72000607892 | Add a central card as a payment method | Mon, 12 Oct at 5:37 PM | Live |
| 72000603924 | Book a flight | Fri, 20 Nov at 3:30 PM | Live |
| 72000604440 | Book a hotel | Fri, 20 Nov at 3:28 PM | Live |
| 72000604461 | Book a rental car | Wed, 18 Nov at 10:54 AM | Live |
| 72000606512 | Book a rail trip (U.S./UK/EU) | Fri, 11 Sep at 1:03 PM | Stored copy, 2026-11-06 |
| 72000623466 | Arrange travel for others | Fri, 7 Aug at 4:34 PM | Stored copy, 2026-11-06 |
| 72000604588 | Book travel for a guest | Thu, 6 Aug at 1:59 PM | Live |
| 72000647277 | Create trips from a template | Wed, 23 Sep at 2:10 PM | Stored copy, 2026-10-08 |
| 72000606528 | View trips | Fri, 11 Sep at 1:55 PM | Live |
| 72000604123 | Modify a flight booking | Tue, 4 Aug at 4:06 PM | Stored copy, 2026-11-19 |
| 72000606594 | Modify a hotel booking | Fri, 20 Nov at 3:25 PM | Live |
| 72000629177 | Modify a car rental booking | Fri, 4 Sep at 3:04 PM | Live |
| 72000623031 | Modify a rail trip (U.S./UK/EU) | Fri, 20 Nov at 3:25 PM | Live |
| 72000644362 | Cancel an entire trip (all bookings) | Fri, 23 Jan at 3:38 PM | Live |
| 72000604074 | Cancel a flight | Thu, 6 Aug at 11:01 AM | Stored copy, 2026-11-06 |
| 72000604454 | Cancel a hotel booking | Thu, 19 Nov at 2:04 PM | Live |
| 72000604465 | Cancel a rental car booking | Fri, 20 Nov at 3:25 PM | Live |
| 72000621618 | Cancel a rail trip (U.S./UK/EU) | Tue, 12 May at 2:22 PM | Live |
| 72000625034 | Setting approval policies | Tue, 4 Aug at 4:56 PM | Stored copy, 2026-09-24 |
| 72000626901 | Approve or decline a booking | Mon, 31 Aug at 4:46 PM | Stored copy, 2026-12-07 |
| 72000624924 | Approval dashboard | Mon, 10 Aug at 2:50 PM | Stored copy, 2026-11-06 |
| 72000634288 | Set company policy | Wed, 16 Sep at 3:35 PM | Stored copy, 2026-11-06 |
| 72000638657 | Set flight policies | Thu, 15 Oct at 11:50 AM | Live |
| 72000604676 | Configure your lowest logical fare settings | Wed, 14 Oct at 3:05 PM | Stored copy, 2026-10-26 |
| 72000635583 | Set ticket types allowed for air travel | Mon, 21 Oct, 2024 at 11:36 AM | Stored copy, 2026-09-24 |
| 72000645927 | Set a maximum price for hotel bookings | Thu, 17 Sep at 2:42 PM | Stored copy, 2026-09-24 |
| 72000616364 | Maximum recommended hotel rate | Thu, 17 Sep at 2:39 PM | Stored copy, 2026-09-27 |
| 72000652127 | Set hotel star rating minimum and maximum | Thu, 15 Oct at 6:10 PM | Stored copy, 2026-11-06 |
| 72000652117 | Set hotel property exclusions | Thu, 15 Oct at 6:12 PM | Stored copy, 2026-11-06 |
| 72000658058 | Set hotel policy rule exceptions by preferred tier | Thu, 17 Sep at 2:46 PM | Stored copy, 2026-09-24 |
| 72000660861 | Set vehicle types that are allowed for black car bookings | Thu, 15 Oct at 6:27 PM | Stored copy, 2026-11-06 |
| 72000647274 | Create, publish, and manage an event | Mon, 16 Nov at 4:16 PM | Stored copy, 2026-11-25 |
| 72000626245 | Events (Overview) | Tue, 13 Oct at 4:50 PM | Stored copy, 2026-10-23 |
| 72000626247 | Book travel for an event (employee/arranger) | Mon, 10 Aug at 3:03 PM | Live |
| 72000626248 | Book travel for an event (non-employee/guest) | Mon, 18 Aug, 2025 at 10:49 AM | Live |
| 72000604712 | Insights and analytic reports | Mon, 24 Aug at 2:43 PM | Stored copy, 2026-11-06 |
| 72000618383 | Carbon emission calculations | Tue, 19 May at 10:25 AM | Stored copy, 2026-12-06 |
| 72000633457 | Configure carbon cost | Tue, 24 Nov at 2:40 PM | Live |
| 72000612364 | Locate travelers - Duty of Care | Thu, 22 Aug, 2024 at 2:53 PM | Stored copy, 2026-09-27 |
