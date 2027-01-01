import getMatchingNewRoute from '@navigation/helpers/getMatchingNewRoute';

describe('getBestMatchingPath', () => {
    it.each([
        ['/insights', '/insights/spend'],
        ['/insights/', '/insights/spend'],
        ['/insights?backTo=/home', '/insights/spend?backTo=/home'],
        ['/insights/?backTo=/home', '/insights/spend?backTo=/home'],
    ])('redirects %s to the Spend dashboard', (path, expectedPath) => {
        // Given an Insights link without a dashboard, which would otherwise show Not Found
        // When resolving the link through the existing redirects
        const redirectedPath = getMatchingNewRoute(path);

        // Then Spend is selected without losing the link's query parameters
        expect(redirectedPath).toBe(expectedPath);
    });

    it.each(['/insights/spend', '/insights/compliance', '/insights/spend/details/topSpenders', '/insights-other'])('does not redirect %s to the default dashboard', (path) => {
        // Given an explicit dashboard, a detail link, or a different route sharing the Insights prefix
        // When checking for a default-dashboard redirect
        const redirectedPath = getMatchingNewRoute(path);

        // Then the original destination remains responsible for handling the link
        expect(redirectedPath).toBeUndefined();
    });

    it('returns mapped base path when input matches the exact pattern', () => {
        expect(getMatchingNewRoute('/settings/workspaces/')).toBe('/workspaces/');
    });

    it('returns mapped base path when input matches the exact pattern', () => {
        expect(getMatchingNewRoute('/settings/workspaces')).toBe('/workspaces');
    });

    it('returns mapped path when input matches the pattern and have more content', () => {
        expect(getMatchingNewRoute('/settings/workspaces/anything/more')).toBe('/workspaces/anything/more');
    });

    it('returns undefined when input does not match any pattern - similar prefix but different ending', () => {
        expect(getMatchingNewRoute('/settings/anything/')).toBe(undefined);
    });

    it('returns undefined when input is unrelated to any pattern', () => {
        expect(getMatchingNewRoute('/anything/workspaces/')).toBe(undefined);
        expect(getMatchingNewRoute('/anything/anything/')).toBe(undefined);
        expect(getMatchingNewRoute('/anything/anything/anything')).toBe(undefined);
    });

    it('redirects old report settings name path to report details', () => {
        expect(getMatchingNewRoute('/r/123/settings/name')).toBe('/r/123/details/settings/name');
    });

    it('preserves query params when redirecting report settings name', () => {
        expect(getMatchingNewRoute('/r/123/settings/name?backTo=/home')).toBe('/r/123/details/settings/name?backTo=/home');
    });

    it('redirects old report settings root path to dynamic report settings', () => {
        expect(getMatchingNewRoute('/r/123/settings')).toBe('/r/123/details/report-settings');
    });

    it('preserves query params when redirecting report settings root', () => {
        expect(getMatchingNewRoute('/r/123/settings?backTo=/home')).toBe('/r/123/details/report-settings?backTo=/home');
    });

    it('redirects old task title path', () => {
        expect(getMatchingNewRoute('/r/123/title')).toBe('/r/123/title');
    });

    it('redirects old report description path', () => {
        expect(getMatchingNewRoute('/r/123/description')).toBe('/r/123/description');
    });

    it('redirects old room members path to report details dynamic suffix', () => {
        expect(getMatchingNewRoute('/r/123/members')).toBe('/r/123/details/members');
    });

    it('preserves query params when redirecting old room members path', () => {
        expect(getMatchingNewRoute('/r/123/members?backTo=/home')).toBe('/r/123/details/members?backTo=/home');
    });

    it('redirects old room member details path to report details dynamic suffix', () => {
        expect(getMatchingNewRoute('/r/123/members/456')).toBe('/r/123/details/members/room-member-details/456');
    });

    it('preserves query params when redirecting old room member details path', () => {
        expect(getMatchingNewRoute('/r/123/members/456?backTo=/home')).toBe('/r/123/details/members/room-member-details/456?backTo=/home');
    });

    it('redirects old room invite path to report details dynamic suffix', () => {
        expect(getMatchingNewRoute('/r/123/invite')).toBe('/r/123/details/room-invite');
    });

    it('preserves query params when redirecting old room invite path', () => {
        expect(getMatchingNewRoute('/r/123/invite?backTo=/home')).toBe('/r/123/details/room-invite?backTo=/home');
    });

    it('redirects old task assignee path', () => {
        expect(getMatchingNewRoute('/r/123/assignee')).toBe('/r/123/assignee');
    });

    it('redirects old private notes edit path to the new dynamic suffix shape', () => {
        expect(getMatchingNewRoute('/r/123/notes/456/edit')).toBe('/r/123/notes-edit/456');
    });

    it('redirects old report participants invite path to the dynamic route', () => {
        expect(getMatchingNewRoute('/r/123/participants/invite')).toBe('/r/123/participants/participants-invite');
    });

    it('preserves query params when redirecting report participant routes', () => {
        expect(getMatchingNewRoute('/r/123/participants/invite?backTo=/home')).toBe('/r/123/participants/participants-invite?backTo=/home');
        expect(getMatchingNewRoute('/r/123/participants/456/role?backTo=/home')).toBe('/r/123/participants/participants-details/456/participants-role?backTo=/home');
    });

    it('redirects old workspace overview address path', () => {
        expect(getMatchingNewRoute('/workspaces/abc/overview/address')).toBe('/workspaces/abc/overview/workspace-address');
    });

    it('redirects legacy policy-specific downgrade paths (with and without trailing slash) to the dynamic downgrade route', () => {
        expect(getMatchingNewRoute('/workspaces/abc/downgrade/')).toBe('/workspaces/abc/overview/plan/downgrade?policyID=abc');
        expect(getMatchingNewRoute('/workspaces/abc/downgrade')).toBe('/workspaces/abc/overview/plan/downgrade?policyID=abc');
    });

    it('redirects legacy policy-less downgrade path to the Subscription dynamic downgrade route', () => {
        expect(getMatchingNewRoute('/workspaces/downgrade')).toBe('/settings/subscription/downgrade');
    });

    it('does not redirect the already-migrated dynamic downgrade route', () => {
        expect(getMatchingNewRoute('/workspaces/abc/overview/plan/downgrade')).toBe(undefined);
        expect(getMatchingNewRoute('/settings/subscription/downgrade')).toBe(undefined);
    });

    it('redirects old split expense edit path to the dynamic split expense edit route', () => {
        expect(getMatchingNewRoute('/edit/split-expense/overview/123/456/789')).toBe('/create/split-expense/overview/123/456/0/split-expense/edit/123/789');
    });

    it('preserves query params when redirecting the old split expense edit path', () => {
        expect(getMatchingNewRoute('/edit/split-expense/overview/123/456/789?backTo=/r/123')).toBe('/create/split-expense/overview/123/456/0/split-expense/edit/123/789?backTo=/r/123');
    });

    it('does not rewrite the split expense edit route opened from the Date tab of the Search split overview', () => {
        // Given a split edit URL built on top of the Search split overview while the Date tab is active
        const splitEditPath = '/search/split-expense-overview-search/date/split-expense/edit/123/456';

        // When it is matched against the legacy routes
        // Then it comes back unchanged, so the legacy `/*/*/date/*/*/*` pattern can't turn it into a broken expense-date route
        expect(getMatchingNewRoute(splitEditPath)).toBe(splitEditPath);
        expect(getMatchingNewRoute(`${splitEditPath}?backTo=/search`)).toBe(`${splitEditPath}?backTo=/search`);
    });

    it('redirects old card reconciliation account path with two wildcards', () => {
        expect(getMatchingNewRoute('/workspaces/abc/accounting/xero/card-reconciliation/account')).toBe(
            '/workspaces/abc/accounting/xero/card-reconciliation/account-reconciliation-settings',
        );
        expect(getMatchingNewRoute('/workspaces/abc/accounting/netsuite/card-reconciliation/account')).toBe(
            '/workspaces/abc/accounting/netsuite/card-reconciliation/account-reconciliation-settings',
        );
    });

    it('redirects old NetSuite invoice item preference path to the new dynamic suffix shape', () => {
        expect(getMatchingNewRoute('/workspaces/abc/connections/netsuite/export/invoice-item-preference/invoice-item/select')).toBe(
            '/workspaces/abc/connections/netsuite/export/invoice-item-preference/select/invoice-item/select',
        );
    });

    it('redirects old QuickBooks Desktop out-of-pocket selector paths to new dynamic routes', () => {
        expect(getMatchingNewRoute('/workspaces/p123/accounting/quickbooks-desktop/export/out-of-pocket-expense/account-select')).toBe(
            '/workspaces/p123/accounting/quickbooks-desktop/export/qbd-out-of-pocket-expense/qbd-account-select',
        );
        expect(getMatchingNewRoute('/workspaces/p123/accounting/quickbooks-desktop/export/out-of-pocket-expense/entity-select')).toBe(
            '/workspaces/p123/accounting/quickbooks-desktop/export/qbd-out-of-pocket-expense/qbd-entity-select',
        );
    });

    it('preserves query params when redirecting old QuickBooks Desktop out-of-pocket selector paths', () => {
        expect(getMatchingNewRoute('/workspaces/p123/accounting/quickbooks-desktop/export/out-of-pocket-expense/entity-select?backTo=/home')).toBe(
            '/workspaces/p123/accounting/quickbooks-desktop/export/qbd-out-of-pocket-expense/qbd-entity-select?backTo=/home',
        );
    });

    it('preserves query params when redirecting old NetSuite invoice item preference path', () => {
        expect(getMatchingNewRoute('/workspaces/abc/connections/netsuite/export/invoice-item-preference/invoice-item/select?backTo=/home')).toBe(
            '/workspaces/abc/connections/netsuite/export/invoice-item-preference/select/invoice-item/select?backTo=/home',
        );
    });
    it('redirects old settings category path to the new dynamic suffix shape', () => {
        expect(getMatchingNewRoute('/settings/abc/category/Meals')).toBe('/settings/abc/categories/category-settings/Meals');
    });

    it('preserves query params when redirecting old settings category path', () => {
        expect(getMatchingNewRoute('/settings/abc/category/Meals?backTo=/home')).toBe('/settings/abc/categories/category-settings/Meals?backTo=/home');
    });

    it('redirects old settings category edit path to the new dynamic suffix shape', () => {
        expect(getMatchingNewRoute('/settings/abc/category/Meals/edit')).toBe('/settings/abc/categories/category-settings/Meals/category-edit');
    });

    it('preserves query params when redirecting old settings category edit path', () => {
        expect(getMatchingNewRoute('/settings/abc/category/Meals/edit?backTo=/home')).toBe('/settings/abc/categories/category-settings/Meals/category-edit?backTo=/home');
    });

    it('redirects old settings tag routes to the new dynamic suffix shape', () => {
        expect(getMatchingNewRoute('/settings/p123/tags/10/edit')).toBe('/settings/p123/tags/settings-tags-edit/10');
        expect(getMatchingNewRoute('/settings/p123/tags/settings')).toBe('/settings/p123/tags');
        expect(getMatchingNewRoute('/settings/p123/tags/settings-tags-settings')).toBe('/settings/p123/tags');
        expect(getMatchingNewRoute('/settings/p123/tags/settings/edit/10')).toBe('/settings/p123/tags/settings-tags-edit/10');
        expect(getMatchingNewRoute('/settings/p123/tags/tag-list/0/edit/0')).toBe('/settings/p123/tags/tag-list/0/settings-tags-edit/0');
        expect(getMatchingNewRoute('/settings/p123/tags/new')).toBe('/settings/p123/tags/tag-new');
        expect(getMatchingNewRoute('/settings/p123/tag/10/Meals')).toBe('/settings/p123/tags/tag-settings/10/Meals');
        expect(getMatchingNewRoute('/settings/p123/tag/10/Meals/edit')).toBe('/settings/p123/tags/tag-settings/10/Meals/tag-edit/10/Meals');
        expect(getMatchingNewRoute('/settings/p123/tag/10/Meals/gl-code')).toBe('/settings/p123/tags/tag-settings/10/Meals/gl-code/10/Meals');
    });

    it('preserves query params when redirecting old settings tag routes', () => {
        expect(getMatchingNewRoute('/settings/p123/tags/10/edit?backTo=/home')).toBe('/settings/p123/tags/settings-tags-edit/10?backTo=/home');
        expect(getMatchingNewRoute('/settings/p123/tags/settings?backTo=/home')).toBe('/settings/p123/tags?backTo=/home');
        expect(getMatchingNewRoute('/settings/p123/tag/10/Meals?parentTagsFilter=Food')).toBe('/settings/p123/tags/tag-settings/10/Meals?parentTagsFilter=Food');
    });

    it('redirects old workspace tag routes to the new dynamic suffix shape', () => {
        expect(getMatchingNewRoute('/workspaces/p123/tags/settings')).toBe('/workspaces/p123/tags');
        expect(getMatchingNewRoute('/workspaces/p123/tags/tags-settings')).toBe('/workspaces/p123/tags');
        // Nested sub-pages of the removed Settings page redirect to the list; the specific tag-edit redirect still wins by length.
        expect(getMatchingNewRoute('/workspaces/p123/tags/tags-settings/workspace-edit-tags/10')).toBe('/workspaces/p123/tags');
        expect(getMatchingNewRoute('/workspaces/p123/tags/tags-settings/edit/10')).toBe('/workspaces/p123/tags/workspace-edit-tags/10');
        expect(getMatchingNewRoute('/workspaces/p123/tags/new')).toBe('/workspaces/p123/tags/tag-create');
        expect(getMatchingNewRoute('/workspaces/p123/tag-list/0')).toBe('/workspaces/p123/tags/workspace-tag-list/0');
        expect(getMatchingNewRoute('/workspaces/p123/tags/import')).toBe('/workspaces/p123/tags/workspace-tags-import');
        expect(getMatchingNewRoute('/workspaces/p123/tags/imported')).toBe('/workspaces/p123/tags/workspace-tags-imported');
        expect(getMatchingNewRoute('/workspaces/p123/tags/10/edit')).toBe('/workspaces/p123/tags/workspace-edit-tags/10');
        expect(getMatchingNewRoute('/workspaces/p123/tag/10/Meals')).toBe('/workspaces/p123/tags/workspace-tag-settings/10/Meals');
        expect(getMatchingNewRoute('/workspaces/p123/tag/10/Meals/edit')).toBe('/workspaces/p123/tags/workspace-tag-settings/10/Meals/workspace-tag-edit');
        expect(getMatchingNewRoute('/workspaces/p123/tag/10/Meals/gl-code')).toBe('/workspaces/p123/tags/workspace-tag-settings/10/Meals/workspace-tag-gl-code');
        expect(getMatchingNewRoute('/workspaces/p123/tag/10/Meals/approver')).toBe('/workspaces/p123/tags/workspace-tag-settings/10/Meals/workspace-tag-approver');
    });

    it('redirects old category Settings deep links (including nested spend-category-selector) to the Categories list', () => {
        expect(getMatchingNewRoute('/workspaces/p123/categories/settings')).toBe('/workspaces/p123/categories');
        expect(getMatchingNewRoute('/workspaces/p123/categories/categories-settings')).toBe('/workspaces/p123/categories');
        expect(getMatchingNewRoute('/workspaces/p123/categories/categories-settings/spend-category-selector/airlines')).toBe('/workspaces/p123/categories');
        expect(getMatchingNewRoute('/settings/p123/categories/manage-settings/spend-category-selector/airlines')).toBe('/settings/p123/categories');
    });

    it('preserves query params when redirecting old workspace tag routes', () => {
        expect(getMatchingNewRoute('/workspaces/p123/tags/settings?backTo=/home')).toBe('/workspaces/p123/tags?backTo=/home');
        expect(getMatchingNewRoute('/workspaces/p123/tags/new?backTo=/home')).toBe('/workspaces/p123/tags/tag-create?backTo=/home');
        expect(getMatchingNewRoute('/workspaces/p123/tag-list/0?backTo=/home')).toBe('/workspaces/p123/tags/workspace-tag-list/0?backTo=/home');
        expect(getMatchingNewRoute('/workspaces/p123/tags/import?backTo=/home')).toBe('/workspaces/p123/tags/workspace-tags-import?backTo=/home');
        expect(getMatchingNewRoute('/workspaces/p123/tags/imported?backTo=/home')).toBe('/workspaces/p123/tags/workspace-tags-imported?backTo=/home');
        expect(getMatchingNewRoute('/workspaces/p123/tags/10/edit?backTo=/home')).toBe('/workspaces/p123/tags/workspace-edit-tags/10?backTo=/home');
        expect(getMatchingNewRoute('/workspaces/p123/tag/10/Meals?parentTagsFilter=Food')).toBe('/workspaces/p123/tags/workspace-tag-settings/10/Meals?parentTagsFilter=Food');
    });

    it('does not redirect the new workspace tag dynamic routes', () => {
        expect(getMatchingNewRoute('/workspaces/p123/tags/tag-create')).toBe(undefined);
        expect(getMatchingNewRoute('/workspaces/p123/tags/workspace-tag-list/0')).toBe(undefined);
        expect(getMatchingNewRoute('/workspaces/p123/tags/workspace-tags-import')).toBe(undefined);
        expect(getMatchingNewRoute('/workspaces/p123/tags/workspace-tags-imported')).toBe(undefined);
        expect(getMatchingNewRoute('/workspaces/p123/tags/workspace-tag-settings/10/Meals')).toBe(undefined);
    });

    it('does not redirect the new settings tag dynamic routes', () => {
        expect(getMatchingNewRoute('/settings/p123/tags/settings-tags-edit/10')).toBe(undefined);
        expect(getMatchingNewRoute('/settings/p123/tags/tag-list/0/settings-tags-edit/0')).toBe(undefined);
    });

    it('redirects old flag comment path to report-based dynamic route', () => {
        expect(getMatchingNewRoute('/flag/123/456')).toBe('/r/123/flag/123/456');
    });

    it('redirects old report Share Code paths to the new dynamic suffix', () => {
        expect(getMatchingNewRoute('/r/123/details/shareCode')).toBe('/r/123/share-code');
        expect(getMatchingNewRoute('/e/123/details/shareCode')).toBe('/e/123/share-code');
    });

    it('redirects old standalone merge-transaction routes to the dynamic route with a search base', () => {
        expect(getMatchingNewRoute('/merge/123')).toBe('/search/merge/123');
        expect(getMatchingNewRoute('/merge/123/receipt')).toBe('/search/merge/123/receipt');
        expect(getMatchingNewRoute('/merge/123/details')).toBe('/search/merge/123/details');
        expect(getMatchingNewRoute('/merge/123/confirmation')).toBe('/search/merge/123/confirmation');
    });

    it('preserves query params when redirecting old standalone merge-transaction routes', () => {
        expect(getMatchingNewRoute('/merge/123?backTo=/home')).toBe('/search/merge/123?backTo=/home');
        expect(getMatchingNewRoute('/merge/123/receipt?isOnSearch=true')).toBe('/search/merge/123/receipt?isOnSearch=true');
    });

    it('redirects old transaction-duplicate-review routes to the new dynamic suffix shape', () => {
        expect(getMatchingNewRoute('/r/123/duplicates/review')).toBe('/r/123/duplicates/review/123');
        expect(getMatchingNewRoute('/r/123/duplicates/review/merchant')).toBe('/r/123/merchant/123');
        expect(getMatchingNewRoute('/r/123/duplicates/review/category')).toBe('/r/123/transaction-duplicate-category/123');
        expect(getMatchingNewRoute('/r/123/duplicates/review/tag')).toBe('/r/123/transaction-duplicate-tag/123');
        expect(getMatchingNewRoute('/r/123/duplicates/review/tax-code')).toBe('/r/123/tax-code/123');
        expect(getMatchingNewRoute('/r/123/duplicates/review/description')).toBe('/r/123/transaction-duplicate-description/123');
        expect(getMatchingNewRoute('/r/123/duplicates/review/reimbursable')).toBe('/r/123/reimbursable/123');
        expect(getMatchingNewRoute('/r/123/duplicates/review/billable')).toBe('/r/123/billable/123');
        expect(getMatchingNewRoute('/r/123/duplicates/confirm')).toBe('/r/123/confirm/123');
    });

    it('preserves query params when redirecting old transaction-duplicate-review routes', () => {
        expect(getMatchingNewRoute('/r/123/duplicates/review?backTo=/home')).toBe('/r/123/duplicates/review/123?backTo=/home');
        expect(getMatchingNewRoute('/r/123/duplicates/review/merchant?backTo=/home')).toBe('/r/123/merchant/123?backTo=/home');
        expect(getMatchingNewRoute('/r/123/duplicates/confirm?backTo=/home')).toBe('/r/123/confirm/123?backTo=/home');
    });

    it('does not redirect the already-migrated transaction-duplicate-review dynamic routes', () => {
        expect(getMatchingNewRoute('/r/123/duplicates/review/123')).toBe(undefined);
        expect(getMatchingNewRoute('/r/123/merchant/123')).toBe(undefined);
        expect(getMatchingNewRoute('/r/123/confirm/123')).toBe(undefined);
    });

    it('redirects legacy standalone referral routes to a dynamic route with a home base', () => {
        expect(getMatchingNewRoute('/referral/shareCode')).toBe('/home/referral/shareCode');
    });

    it('redirects old travel upgrade path to dynamic route', () => {
        expect(getMatchingNewRoute('/travel/upgrade')).toBe('/travel/travel-upgrade');
        expect(getMatchingNewRoute('/travel/upgrade?backTo=/home')).toBe('/travel/travel-upgrade?backTo=/home');
    });

    it('redirects old travel trip details path to the new dynamic suffix shape', () => {
        expect(getMatchingNewRoute('/r/123/trip/456/PNR1/0')).toBe('/r/123/trip-details/123/456/PNR1/0');
    });

    it('preserves query params when redirecting old travel trip details routes', () => {
        expect(getMatchingNewRoute('/r/123/trip/456/PNR1/0?backTo=/home')).toBe('/r/123/trip-details/123/456/PNR1/0?backTo=/home');
    });

    it('does not redirect the already-migrated travel trip details dynamic route', () => {
        expect(getMatchingNewRoute('/r/123/trip-details/123/456/PNR1/0')).toBe(undefined);
    });

    it('redirects old travel trip summary path to the new dynamic suffix shape', () => {
        expect(getMatchingNewRoute('/r/123/trip/456')).toBe('/r/123/trip-summary/123/456');
    });

    it('preserves query params when redirecting old travel trip summary routes', () => {
        expect(getMatchingNewRoute('/r/123/trip/456?backTo=/home')).toBe('/r/123/trip-summary/123/456?backTo=/home');
    });

    it('does not redirect the already-migrated travel trip summary dynamic route', () => {
        expect(getMatchingNewRoute('/r/123/trip-summary/123/456')).toBe(undefined);
    });

    it('redirects old travel workspace confirmation path to dynamic route', () => {
        expect(getMatchingNewRoute('/travel/upgrade/workspace/confirmation')).toBe('/travel/travel-upgrade/workspace-confirmation');
        expect(getMatchingNewRoute('/travel/upgrade/workspace/confirmation?backTo=/home')).toBe('/travel/travel-upgrade/workspace-confirmation?backTo=/home');
    });

    it('does not redirect the travel verify account path, which is now a live dynamic route', () => {
        expect(getMatchingNewRoute('/travel/verify-account')).toBe(undefined);
        expect(getMatchingNewRoute('/travel/verify-account?policyID=123')).toBe(undefined);
    });

    it('redirects legacy new task flat routes to the new nested dynamic routes', () => {
        expect(getMatchingNewRoute('/new/task/details')).toBe('/task-details');
        expect(getMatchingNewRoute('/new/task')).toBe('/task-details/task-confirm');
        expect(getMatchingNewRoute('/new/task/title')).toBe('/task-details/task-confirm/task-title');
        expect(getMatchingNewRoute('/new/task/description')).toBe('/task-details/task-confirm/task-description');
        expect(getMatchingNewRoute('/new/task/assignee')).toBe('/task-details/task-confirm/task-assignee');
    });

    it('preserves query params when redirecting legacy new task routes', () => {
        expect(getMatchingNewRoute('/new/task?backTo=/home')).toBe('/task-details/task-confirm?backTo=/home');
        expect(getMatchingNewRoute('/new/task/title?backTo=/home')).toBe('/task-details/task-confirm/task-title?backTo=/home');
    });

    it('redirects legacy new task share destination route to the new nested dynamic route', () => {
        expect(getMatchingNewRoute('/new/task/share-destination')).toBe('/task-details/task-confirm/task-share-destination');
    });

    it('redirects legacy invoice send-from substep to the new dynamic route including the suffix', () => {
        expect(getMatchingNewRoute('/create/invoice/from/123/456')).toBe('/create/invoice/confirmation/123/456/send-from');
    });

    it('redirects legacy invoice company-info substep to the new dynamic route including the suffix', () => {
        expect(getMatchingNewRoute('/create/invoice/company-info/123/456')).toBe('/create/invoice/confirmation/123/456/company-info');
    });

    it('does not redirect the already-migrated money request part 1 dynamic routes', () => {
        expect(getMatchingNewRoute('/task-details/task-confirm/task-share-destination')).toBe(undefined);
        expect(getMatchingNewRoute('/create/invoice/confirmation/123/456/send-from')).toBe(undefined);
        expect(getMatchingNewRoute('/create/invoice/confirmation/123/456/company-info')).toBe(undefined);
    });

    it('redirects legacy profile avatar path to new avatar route', () => {
        expect(getMatchingNewRoute('/a/123/avatar')).toBe('/avatar/123');
    });

    it('preserves query params when redirecting legacy profile avatar path', () => {
        expect(getMatchingNewRoute('/a/123/avatar?backTo=/home')).toBe('/avatar/123?backTo=/home');
    });

    it('does not redirect paths that look similar but do not match migrated patterns', () => {
        expect(getMatchingNewRoute('/r/123/settings/visibility')).toBe(undefined);
        expect(getMatchingNewRoute('/workspaces/abc/overview/plan')).toBe(undefined);
        expect(getMatchingNewRoute('/workspaces/abc/accounting/xero/card-reconciliation/settings')).toBe(undefined);
    });

    it('does not match extensions of exact patterns', () => {
        expect(getMatchingNewRoute('/home-page2')).toBe(undefined);
        expect(getMatchingNewRoute('/home-page/extra')).toBe(undefined);
        expect(getMatchingNewRoute('/r/123/settings/name-extra')).toBe(undefined);
        expect(getMatchingNewRoute('/workspaces/abc/overview/address/sub')).toBe(undefined);
    });

    it('preserves fragment when redirecting', () => {
        expect(getMatchingNewRoute('/home-page?backTo=r/123')).toBe('/home?backTo=r/123');
    });

    it('redirects the old Wallet global reimbursements intro path to its dynamic route', () => {
        // Given a link to the intro page saved before it became a dynamic route, keyed by bank account ID
        const oldRoute = '/settings/wallet/123/global-reimbursements';

        // When the old link is resolved
        const newRoute = getMatchingNewRoute(oldRoute);

        // Then it lands on the dynamic suffix appended to Wallet, so back navigation still returns to Wallet
        expect(newRoute).toBe('/settings/wallet/global-reimbursements/123');
    });

    it('does not redirect the dynamic global reimbursements intro route', () => {
        // Given the new dynamic intro path, whose segment order differs from the old pattern
        const newRoute = '/settings/wallet/global-reimbursements/123';

        // When it is resolved against the old routes
        const matchedRoute = getMatchingNewRoute(newRoute);

        // Then nothing matches, so it is not rewritten in a loop
        expect(matchedRoute).toBe(undefined);
    });

    describe('redirects old enable-payments substeps to their new routes', () => {
        const enablePaymentsCases = [
            {oldRoute: '/settings/wallet/enable-payments/plaid', expectedRoute: '/settings/wallet/enable-payments/add-bank-account/plaid'},
            {oldRoute: '/settings/wallet/enable-payments/bank-account-confirmation', expectedRoute: '/settings/wallet/enable-payments/add-bank-account/confirmation'},
            {oldRoute: '/settings/wallet/enable-payments/legal-name', expectedRoute: '/settings/wallet/enable-payments/personal-info/legal-name'},
            {oldRoute: '/settings/wallet/enable-payments/date-of-birth', expectedRoute: '/settings/wallet/enable-payments/personal-info/date-of-birth'},
            {oldRoute: '/settings/wallet/enable-payments/address', expectedRoute: '/settings/wallet/enable-payments/personal-info/address'},
            {oldRoute: '/settings/wallet/enable-payments/phone-number', expectedRoute: '/settings/wallet/enable-payments/personal-info/phone-number'},
            {oldRoute: '/settings/wallet/enable-payments/ssn', expectedRoute: '/settings/wallet/enable-payments/personal-info/ssn'},
            {oldRoute: '/settings/wallet/enable-payments/personal-info-confirmation', expectedRoute: '/settings/wallet/enable-payments/personal-info/confirmation'},
            {oldRoute: '/settings/wallet/enable-payments/fees', expectedRoute: '/settings/wallet/enable-payments/fees-and-terms/fees'},
            {oldRoute: '/settings/wallet/enable-payments/terms', expectedRoute: '/settings/wallet/enable-payments/fees-and-terms/terms'},
        ];

        it.each(enablePaymentsCases)('redirects $oldRoute to $expectedRoute', ({oldRoute, expectedRoute}) => {
            expect(getMatchingNewRoute(oldRoute)).toBe(expectedRoute);
        });

        it.each(enablePaymentsCases)('preserves query params when redirecting $oldRoute', ({oldRoute, expectedRoute}) => {
            expect(getMatchingNewRoute(`${oldRoute}?policyID=123`)).toBe(`${expectedRoute}?policyID=123`);
        });
    });

    it('does not redirect the new enable-payments fees-and-terms page', () => {
        expect(getMatchingNewRoute('/settings/wallet/enable-payments/fees-and-terms')).toBe(undefined);
        expect(getMatchingNewRoute('/settings/wallet/enable-payments/fees-and-terms/fees')).toBe(undefined);
        expect(getMatchingNewRoute('/settings/wallet/enable-payments/fees-and-terms/terms')).toBe(undefined);
    });

    it('redirects old workspace workflows approvals expenses-from path to the new dynamic suffix shape', () => {
        expect(getMatchingNewRoute('/workspaces/p123/workflows/approvals/expenses-from')).toBe('/workspaces/p123/workflows/approvals/new/expenses-from');
    });

    it('preserves query params when redirecting old workspace workflows approvals expenses-from path', () => {
        expect(getMatchingNewRoute('/workspaces/p123/workflows/approvals/expenses-from?backTo=/home')).toBe('/workspaces/p123/workflows/approvals/new/expenses-from?backTo=/home');
    });

    it('does not redirect the new workspace workflows approvals expenses-from dynamic route', () => {
        expect(getMatchingNewRoute('/workspaces/p123/workflows/approvals/new/expenses-from')).toBe(undefined);
    });

    it('redirects legacy QuickBooks Online connections autosync paths to dynamic routes', () => {
        expect(getMatchingNewRoute('/workspaces/p123/connections/quickbooks-online/advanced/autosync')).toBe(
            '/workspaces/p123/accounting/quickbooks-online/advanced/quickbooks-online-autosync',
        );
        expect(getMatchingNewRoute('/workspaces/p123/connections/quickbooks-online/advanced/autosync/accounting-method')).toBe(
            '/workspaces/p123/accounting/quickbooks-online/advanced/quickbooks-online-autosync/quickbooks-online-accounting-method',
        );
        expect(getMatchingNewRoute('/workspaces/p123/connections/quickbooks-online/advanced/autosync?backTo=/x')).toBe(
            '/workspaces/p123/accounting/quickbooks-online/advanced/quickbooks-online-autosync?backTo=/x',
        );
    });

    it('redirects legacy workspace company card details paths to dynamic routes', () => {
        expect(getMatchingNewRoute('/workspaces/D56D50B841F69B0E/company-cards/oauth.mockbank.com%2322298108/6421535706958904')).toBe(
            '/workspaces/D56D50B841F69B0E/company-cards/company-card-details/oauth.mockbank.com%2322298108/6421535706958904',
        );
        expect(getMatchingNewRoute('/workspaces/p123/company-cards/oauth.chase%2099999/456/edit/export')).toBe(
            '/workspaces/p123/company-cards/company-card-details/oauth.chase%2099999/456/edit/export',
        );
    });

    it('does not rewrite already-migrated workspace company card details paths', () => {
        expect(getMatchingNewRoute('/workspaces/D56D50B841F69B0E/company-cards/company-card-details/oauth.mockbank.com%2322298108/6421535706958904')).toBe(
            '/workspaces/D56D50B841F69B0E/company-cards/company-card-details/oauth.mockbank.com%2322298108/6421535706958904',
        );
        expect(getMatchingNewRoute('/workspaces/p123/company-cards/company-card-details/oauth.chase%2099999/456/edit/export')).toBe(
            '/workspaces/p123/company-cards/company-card-details/oauth.chase%2099999/456/edit/export',
        );
    });

    it('does not rewrite workspace company card static child pages', () => {
        expect(getMatchingNewRoute('/workspaces/p123/company-cards/oauth.chase%2099999/456/edit/name')).toBe('/workspaces/p123/company-cards/oauth.chase%2099999/456/edit/name');
        expect(getMatchingNewRoute('/workspaces/p123/company-cards/oauth.chase%2099999/456/edit/transaction-start-date')).toBe(
            '/workspaces/p123/company-cards/oauth.chase%2099999/456/edit/transaction-start-date',
        );
        expect(getMatchingNewRoute('/workspaces/p123/company-cards/oauth.chase%2099999/broken-card-feed-connection')).toBe(
            '/workspaces/p123/company-cards/oauth.chase%2099999/broken-card-feed-connection',
        );
        expect(getMatchingNewRoute('/workspaces/p123/company-cards/oauth.chase%2099999/assign-card/456/card-selection')).toBe(
            '/workspaces/p123/company-cards/oauth.chase%2099999/assign-card/456/card-selection',
        );
    });

    it('does not rewrite workspace company card settings sub-pages', () => {
        expect(getMatchingNewRoute('/workspaces/p123/company-cards/settings/feed-name')).toBe('/workspaces/p123/company-cards/settings/feed-name');
        expect(getMatchingNewRoute('/workspaces/p123/company-cards/settings/statement-close-date')).toBe('/workspaces/p123/company-cards/settings/statement-close-date');
    });

    it('does not rewrite workspace company card add-card-feed sub-pages', () => {
        expect(getMatchingNewRoute('/workspaces/p123/company-cards/add-card-feed/import')).toBe('/workspaces/p123/company-cards/add-card-feed/import');
        expect(getMatchingNewRoute('/workspaces/p123/company-cards/add-card-feed/import/mapping')).toBe('/workspaces/p123/company-cards/add-card-feed/import/mapping');
        expect(getMatchingNewRoute('/workspaces/p123/company-cards/add-card-feed/layout-name')).toBe('/workspaces/p123/company-cards/add-card-feed/layout-name');
    });

    it('does not rewrite the add-card-feed flow opened from the select-feed screen', () => {
        expect(getMatchingNewRoute('/workspaces/p123/company-cards/select-feed/add-card-feed')).toBe('/workspaces/p123/company-cards/select-feed/add-card-feed');
    });

    it('does not rewrite dynamic assign-card assignee paths', () => {
        expect(getMatchingNewRoute('/workspaces/D56D50B841F69B0E/company-cards/assign-card/oauth.mockbank.com%2322298108/Mock%20Credit%20Card%20-%201234/assignee')).toBe(
            '/workspaces/D56D50B841F69B0E/company-cards/assign-card/oauth.mockbank.com%2322298108/Mock%20Credit%20Card%20-%201234/assignee',
        );
    });

    it('redirects corrupted company-card-details assign-card paths to the correct dynamic assign route', () => {
        expect(
            getMatchingNewRoute('/workspaces/D56D50B841F69B0E/company-cards/company-card-details/assign-card/oauth.mockbank.com%2322298108/Mock%20Credit%20Card%20-%201234/assignee'),
        ).toBe('/workspaces/D56D50B841F69B0E/company-cards/assign-card/oauth.mockbank.com%2322298108/Mock%20Credit%20Card%20-%201234/assignee');
    });

    it('redirects legacy Expensify Card details paths to the new card-details dynamic route', () => {
        expect(getMatchingNewRoute('/workspaces/p123/expensify-card/456')).toBe('/workspaces/p123/expensify-card/card-details/456');
        expect(getMatchingNewRoute('/workspaces/p123/expensify-card/456?backTo=/home')).toBe('/workspaces/p123/expensify-card/card-details/456?backTo=/home');
    });

    it('redirects legacy Expensify Card details nested edit paths to the new card-details dynamic route', () => {
        expect(getMatchingNewRoute('/workspaces/p123/expensify-card/456/edit/limit-type')).toBe('/workspaces/p123/expensify-card/card-details/456/edit/limit-type');
        expect(getMatchingNewRoute('/workspaces/p123/expensify-card/456/edit/limit')).toBe('/workspaces/p123/expensify-card/card-details/456/edit/limit');
        expect(getMatchingNewRoute('/workspaces/p123/expensify-card/456/edit/name')).toBe('/workspaces/p123/expensify-card/card-details/456/edit/name');
    });

    it('does not rewrite Expensify Card keyword sibling routes that share the single-segment shape', () => {
        expect(getMatchingNewRoute('/workspaces/p123/expensify-card/settings')).toBe('/workspaces/p123/expensify-card/settings');
        expect(getMatchingNewRoute('/workspaces/p123/expensify-card/choose-bank-account')).toBe('/workspaces/p123/expensify-card/choose-bank-account');
        expect(getMatchingNewRoute('/workspaces/p123/expensify-card/select-feed')).toBe('/workspaces/p123/expensify-card/select-feed');
        expect(getMatchingNewRoute('/workspaces/p123/expensify-card/issue-new')).toBe('/workspaces/p123/expensify-card/issue-new');
        expect(getMatchingNewRoute('/workspaces/p123/expensify-card/settle-balance')).toBe('/workspaces/p123/expensify-card/settle-balance');
        expect(getMatchingNewRoute('/workspaces/p123/expensify-card/workspace-currency?shouldStartExpensifyCardEnrollment=true')).toBe(
            '/workspaces/p123/expensify-card/workspace-currency?shouldStartExpensifyCardEnrollment=true',
        );
    });

    it('does not rewrite Expensify Card sibling subtrees', () => {
        expect(getMatchingNewRoute('/workspaces/p123/expensify-card/settings/frequency')).toBe('/workspaces/p123/expensify-card/settings/frequency');
        expect(getMatchingNewRoute('/workspaces/p123/expensify-card/settings/account')).toBe('/workspaces/p123/expensify-card/settings/account');
        expect(getMatchingNewRoute('/workspaces/p123/expensify-card/issue-new/rules/max-amount')).toBe('/workspaces/p123/expensify-card/issue-new/rules/max-amount');
        expect(getMatchingNewRoute('/workspaces/p123/expensify-card/workspace-currency/government-rate-country/EUR')).toBe(
            '/workspaces/p123/expensify-card/workspace-currency/government-rate-country/EUR',
        );
    });

    it('does not rewrite Expensify Card numeric fundID work-email paths', () => {
        expect(getMatchingNewRoute('/workspaces/p123/expensify-card/789/work-email')).toBe('/workspaces/p123/expensify-card/789/work-email');
        expect(getMatchingNewRoute('/workspaces/p123/expensify-card/789/verify-work-email')).toBe('/workspaces/p123/expensify-card/789/verify-work-email');
    });

    it('does not rewrite pages opened on top of the work-email page', () => {
        expect(getMatchingNewRoute('/workspaces/p123/company-cards/feed123/work-email/contact-methods')).toBe('/workspaces/p123/company-cards/feed123/work-email/contact-methods');
        expect(getMatchingNewRoute('/workspaces/p123/expensify-card/789/work-email/contact-methods')).toBe('/workspaces/p123/expensify-card/789/work-email/contact-methods');
    });

    it('does not rewrite the already-migrated Expensify Card details paths', () => {
        expect(getMatchingNewRoute('/workspaces/p123/expensify-card/card-details/456')).toBe('/workspaces/p123/expensify-card/card-details/456');
        expect(getMatchingNewRoute('/workspaces/p123/expensify-card/card-details/456/edit/limit')).toBe('/workspaces/p123/expensify-card/card-details/456/edit/limit');
    });

    it('redirects legacy per diem destination step to the per diem tab, where the destination is now a field of the form', () => {
        // Given the legacy URL of the destination step, which the per diem flow no longer opens on its own
        // When it is matched against the old routes
        // Then it lands on the per diem tab of the create page, which holds the destination field
        expect(getMatchingNewRoute('/create/submit/destination/123/456')).toBe('/create/submit/start/123/456/per-diem');
    });

    it.each([
        ['per-diem-destination', 'per-diem'],
        ['per-diem-time', 'per-diem'],
        ['per-diem-time/per-diem-subrate/0', 'per-diem'],
        ['per-diem-destination/per-diem-time', 'per-diem'],
        ['per-diem-destination/per-diem-time/per-diem-subrate/1', 'per-diem'],
        ['per-diem/per-diem-time/per-diem-subrate/2', 'per-diem'],
        ['789/per-diem/per-diem-time/per-diem-subrate/3?backTo=home', '789/per-diem?backTo=home'],
    ])('redirects the removed per diem path %s to %s', (oldPath, newPath) => {
        // Given a URL for a retired creation step under the start route
        const startPath = '/create/submit/start/123/456';

        // When the URL is opened after the steps moved into the form
        const redirectedPath = getMatchingNewRoute(`${startPath}/${oldPath}`);

        // Then it opens the per diem tab with any return parameters intact
        expect(redirectedPath).toBe(`${startPath}/${newPath}`);
    });

    it('redirects legacy per diem destination edit step to the new confirmation-based dynamic route (#83850)', () => {
        expect(getMatchingNewRoute('/create/submit/destination/123/456/edit')).toBe('/create/submit/confirmation/123/456/per-diem-destination-edit');
    });

    it('does not redirect the already-migrated per diem destination edit dynamic route (#83850)', () => {
        expect(getMatchingNewRoute('/create/submit/confirmation/123/456/per-diem-destination-edit')).toBe(undefined);
    });

    it('redirects legacy money request upgrade path to the money-request-upgrade dynamic route', () => {
        expect(getMatchingNewRoute('/create/expense/upgrade/123/456')).toBe('/r/456/money-request-upgrade?action=create&iouType=expense&transactionID=123&reportID=456');
    });
    it('redirects legacy money request upgrade path with an upgrade-path suffix to the dynamic route', () => {
        expect(getMatchingNewRoute('/create/expense/upgrade/123/456/categories')).toBe(
            '/r/456/money-request-upgrade?action=create&iouType=expense&transactionID=123&reportID=456&upgradePath=categories',
        );
    });

    it('does not redirect the already-migrated money request upgrade dynamic route', () => {
        expect(getMatchingNewRoute('/r/456/money-request-upgrade?action=create&iouType=expense&transactionID=123&reportID=456')).toBe(undefined);
    });

    it('redirects legacy money request category path to the category dynamic route', () => {
        expect(getMatchingNewRoute('/create/expense/category/123/456')).toBe('/r/456/category?action=create&iouType=expense&transactionID=123&reportID=456');
    });

    it('redirects legacy money request category-new path to the stacked add-category dynamic route', () => {
        expect(getMatchingNewRoute('/create/expense/category/new/123/456')).toBe('/r/456/category/add-category?action=create&iouType=expense&transactionID=123&reportID=456');
    });

    it('does not redirect the already-migrated money request category dynamic routes', () => {
        expect(getMatchingNewRoute('/r/456/category?action=create&iouType=expense&transactionID=123&reportID=456')).toBe(undefined);
        expect(getMatchingNewRoute('/r/456/category/add-category?action=create&iouType=expense&transactionID=123&reportID=456')).toBe(undefined);
    });

    it('redirects legacy money request vendor paths to the vendor dynamic route', () => {
        // Given legacy vendor step URLs with and without an optional reportActionID segment or query params
        // When they are resolved against the old routes
        // Then each redirects to the new dynamic vendor route with all parameters preserved
        expect(getMatchingNewRoute('/edit/submit/vendor/123/456')).toBe('/r/456/vendor?action=edit&iouType=submit&transactionID=123&reportID=456');
        expect(getMatchingNewRoute('/edit/submit/vendor/123/456/789')).toBe('/r/456/vendor?action=edit&iouType=submit&transactionID=123&reportID=456&reportActionID=789');
        expect(getMatchingNewRoute('/edit/submit/vendor/123/456?backTo=/home')).toBe('/r/456/vendor?action=edit&iouType=submit&transactionID=123&reportID=456&backTo=/home');
    });

    it('does not redirect the already-migrated money request vendor dynamic routes', () => {
        // Given URLs already on the dynamic vendor and add-vendor routes
        // When they are resolved against the old routes
        // Then no redirect matches
        expect(getMatchingNewRoute('/r/456/vendor?action=edit&iouType=submit&transactionID=123&reportID=456')).toBe(undefined);
        expect(getMatchingNewRoute('/r/456/vendor/add-vendor?action=edit&iouType=submit&transactionID=123&reportID=456')).toBe(undefined);
    });

    it('redirects legacy per diem time step to the per diem tab, where the time is now a field of the form', () => {
        // Given the legacy URL of the time step, which the per diem flow no longer opens on its own
        // When it is matched against the old routes
        // Then it lands on the per diem tab of the create page, which holds the time field
        expect(getMatchingNewRoute('/create/submit/time/123/456')).toBe('/create/submit/start/123/456/per-diem');
    });

    it('redirects legacy per diem time edit step to the new confirmation-based dynamic route (#83850)', () => {
        expect(getMatchingNewRoute('/create/submit/time/123/456/edit')).toBe('/create/submit/confirmation/123/456/per-diem-time-edit');
    });

    it('does not redirect the already-migrated per diem time edit dynamic route (#83850)', () => {
        expect(getMatchingNewRoute('/create/submit/confirmation/123/456/per-diem-time-edit')).toBe(undefined);
    });

    it('redirects legacy per diem subrate step to the per diem tab, where the subrates are now fields of the form', () => {
        // Given the legacy URL of the subrate step, which the per diem flow no longer opens on its own
        // When it is matched against the old routes
        // Then it lands on the per diem tab of the create page, which holds the subrate fields
        expect(getMatchingNewRoute('/create/submit/subrate/123/456/0')).toBe('/create/submit/start/123/456/per-diem');
    });

    it('redirects legacy per diem subrate step with a backToReport segment to the per diem tab', () => {
        // Given the legacy subrate URL carrying a backToReport segment
        // When it is matched against the old routes
        // Then the backToReport segment is kept on the per diem tab route
        expect(getMatchingNewRoute('/create/submit/subrate/123/456/789/2')).toBe('/create/submit/start/123/456/789/per-diem');
    });

    it('redirects legacy per diem subrate edit step to the new confirmation-based dynamic route (#83850)', () => {
        expect(getMatchingNewRoute('/create/submit/subrate/123/456/edit/2')).toBe('/create/submit/confirmation/123/456/per-diem-subrate-edit/2');
    });

    it('does not redirect the already-migrated per diem subrate edit dynamic route (#83850)', () => {
        expect(getMatchingNewRoute('/create/submit/confirmation/123/456/per-diem-subrate-edit/2')).toBe(undefined);
    });

    // The legacy `?backTo=` query is not preserved: the trailing wildcard swallows it and the new suffix carries its own query.
    it('redirects the legacy money request report step to the new dynamic route (#83851)', () => {
        expect(getMatchingNewRoute('/edit/submit/report/123/456')).toBe('/r/456/expense-report?action=edit&iouType=submit&transactionID=123&reportID=456');
    });

    it('redirects the legacy money request edit report step to the new dynamic route (#83851)', () => {
        expect(getMatchingNewRoute('/edit/submit/report/456/edit')).toBe('/r/456/expense-report-edit?action=edit&iouType=submit&reportID=456');
    });

    it('redirects the legacy money request tag step to the new dynamic route (#83851)', () => {
        expect(getMatchingNewRoute('/edit/submit/tag/0/123/456')).toBe('/r/456/expense-tag?action=edit&iouType=submit&orderWeight=0&transactionID=123&reportID=456');
    });

    it('does not redirect the already-migrated money request report and tag dynamic routes (#83851)', () => {
        expect(getMatchingNewRoute('/r/456/expense-report?action=edit&iouType=submit&transactionID=123&reportID=456')).toBe(undefined);
        expect(getMatchingNewRoute('/r/456/expense-report-edit?action=edit&iouType=submit&reportID=456')).toBe(undefined);
        expect(getMatchingNewRoute('/r/456/expense-tag?action=edit&iouType=submit&orderWeight=0&transactionID=123&reportID=456')).toBe(undefined);
    });

    it('redirects the legacy money request merchant step to the new dynamic route (#83852)', () => {
        expect(getMatchingNewRoute('/edit/submit/merchant/123/456')).toBe('/r/456/expense-merchant?action=edit&iouType=submit&transactionID=123&reportID=456');
        expect(getMatchingNewRoute('/edit/submit/merchant/123/456/789')).toBe('/r/456/expense-merchant?action=edit&iouType=submit&transactionID=123&reportID=456&reportActionID=789');
    });

    it('redirects the legacy money request description step to the new dynamic route (#83852)', () => {
        expect(getMatchingNewRoute('/edit/submit/description/123/456')).toBe('/r/456/expense-description?action=edit&iouType=submit&transactionID=123&reportID=456');
        expect(getMatchingNewRoute('/edit/submit/description/123/456/789')).toBe('/r/456/expense-description?action=edit&iouType=submit&transactionID=123&reportID=456&reportActionID=789');
    });

    it('redirects the legacy money request date step to the new dynamic route (#83852)', () => {
        expect(getMatchingNewRoute('/edit/submit/date/123/456')).toBe('/r/456/expense-date?action=edit&iouType=submit&transactionID=123&reportID=456');
        expect(getMatchingNewRoute('/edit/submit/date/123/456/789')).toBe('/r/456/expense-date?action=edit&iouType=submit&transactionID=123&reportID=456&reportActionID=789');
    });

    it('does not redirect the already-migrated money request merchant, description and date dynamic routes (#83852)', () => {
        expect(getMatchingNewRoute('/r/456/expense-merchant?action=edit&iouType=submit&transactionID=123&reportID=456')).toBe(undefined);
        expect(getMatchingNewRoute('/r/456/expense-description?action=edit&iouType=submit&transactionID=123&reportID=456')).toBe(undefined);
        expect(getMatchingNewRoute('/r/456/expense-date?action=edit&iouType=submit&transactionID=123&reportID=456')).toBe(undefined);
    });

    it('does not let the new money request patterns swallow unrelated merchant/description/date routes (#83852)', () => {
        // The transaction duplicate review merchant route and the report description route keep their own mappings.
        expect(getMatchingNewRoute('/r/123/duplicates/review/merchant')).toBe('/r/123/merchant/123');
        expect(getMatchingNewRoute('/r/123/description')).toBe('/r/123/description');
    });

    it('redirects the legacy money request distance steps to the new dynamic routes (#83851)', () => {
        expect(getMatchingNewRoute('/edit/submit/distance/123/456')).toBe('/r/456/expense-distance?action=edit&iouType=submit&transactionID=123&reportID=456');
        expect(getMatchingNewRoute('/edit/submit/distance-manual/123/456')).toBe('/r/456/expense-distance-manual?action=edit&iouType=submit&transactionID=123&reportID=456');
        expect(getMatchingNewRoute('/edit/submit/distanceRate/123/456')).toBe('/r/456/expense-distance-rate?action=edit&iouType=submit&transactionID=123&reportID=456');
    });

    it('preserves the optional reportActionID segment and the legacy query in the distance redirects (#83851)', () => {
        expect(getMatchingNewRoute('/edit/submit/distance/123/456/789')).toBe('/r/456/expense-distance?action=edit&iouType=submit&transactionID=123&reportID=456&reportActionID=789');
        expect(getMatchingNewRoute('/edit/submit/distance-manual/123/456/789')).toBe(
            '/r/456/expense-distance-manual?action=edit&iouType=submit&transactionID=123&reportID=456&reportActionID=789',
        );
        expect(getMatchingNewRoute('/edit/submit/distanceRate/123/456/789')).toBe(
            '/r/456/expense-distance-rate?action=edit&iouType=submit&transactionID=123&reportID=456&reportActionID=789',
        );
        expect(getMatchingNewRoute('/edit/submit/distance/123/456')).toBe('/r/456/expense-distance?action=edit&iouType=submit&transactionID=123&reportID=456');
    });

    it('does not redirect the already-migrated money request distance dynamic routes (#83851)', () => {
        expect(getMatchingNewRoute('/r/456/expense-distance?action=edit&iouType=submit&transactionID=123&reportID=456')).toBe(undefined);
        expect(getMatchingNewRoute('/r/456/expense-distance-manual?action=edit&iouType=submit&transactionID=123&reportID=456')).toBe(undefined);
        expect(getMatchingNewRoute('/r/456/expense-distance-rate?action=edit&iouType=submit&transactionID=123&reportID=456')).toBe(undefined);
    });

    it('redirects the legacy money request participants step to the new dynamic route (#83852)', () => {
        expect(getMatchingNewRoute('/create/create/participants/123/456')).toBe('/r/456/expense-participants?action=create&iouType=create&transactionID=123&reportID=456');
        expect(getMatchingNewRoute('/submit/submit/participants/123/456')).toBe('/r/456/expense-participants?action=submit&iouType=submit&transactionID=123&reportID=456');
    });

    it('keeps the legacy isWorkspacesOnly query when redirecting the participants step (#83852)', () => {
        expect(getMatchingNewRoute('/submit/submit/participants/123/456?isWorkspacesOnly=true')).toBe(
            '/r/456/expense-participants?action=submit&iouType=submit&transactionID=123&reportID=456&isWorkspacesOnly=true',
        );
    });

    it('does not redirect the already-migrated money request participants dynamic route (#83852)', () => {
        expect(getMatchingNewRoute('/r/456/expense-participants?action=create&iouType=create&transactionID=123&reportID=456')).toBe(undefined);
    });

    it('does not let the participants pattern swallow the report participant routes (#83852)', () => {
        // Same segment count as `/*/*/participants/*/*`, so the guard entry must win and leave these untouched.
        expect(getMatchingNewRoute('/r/123/participants/participants-details/456')).toBe('/r/123/participants/participants-details/456');
        expect(getMatchingNewRoute('/e/123/participants/participants-details/456')).toBe('/e/123/participants/participants-details/456');
        // The guard's trailing wildcard also covers the deeper participant-role route, still as an identity.
        expect(getMatchingNewRoute('/r/123/participants/participants-details/456/participants-role')).toBe('/r/123/participants/participants-details/456/participants-role');
        // Shorter report participant routes never matched the new pattern in the first place.
        expect(getMatchingNewRoute('/r/123/participants')).toBe(undefined);
        expect(getMatchingNewRoute('/r/123/participants/participants-invite')).toBe(undefined);
        // The pre-existing legacy participant-role redirect keeps winning over the new pattern.
        expect(getMatchingNewRoute('/r/123/participants/456/role')).toBe('/r/123/participants/participants-details/456/participants-role');
    });

    it('redirects the legacy money request scan step to the new dynamic route (#83852)', () => {
        expect(getMatchingNewRoute('/create/submit/scan/123/456')).toBe('/r/456/expense-scan?action=create&iouType=submit&transactionID=123&reportID=456');
        expect(getMatchingNewRoute('/edit/submit/scan/123/456')).toBe('/r/456/expense-scan?action=edit&iouType=submit&transactionID=123&reportID=456');
    });

    it('redirects the legacy money request waypoint step onto the distance base (#83852)', () => {
        // The waypoint suffix can only be opened from the distance page, so the redirect has to rebuild that base as well.
        expect(getMatchingNewRoute('/create/submit/waypoint/123/456/0')).toBe(
            '/r/456/expense-distance/expense-waypoint?action=create&iouType=submit&transactionID=123&reportID=456&pageIndex=0',
        );
        expect(getMatchingNewRoute('/edit/split-expense/waypoint/123/456/1')).toBe(
            '/r/456/expense-distance/expense-waypoint?action=edit&iouType=split-expense&transactionID=123&reportID=456&pageIndex=1',
        );
    });

    it('does not redirect the already-migrated money request scan and waypoint dynamic routes (#83852)', () => {
        expect(getMatchingNewRoute('/r/456/expense-scan?action=create&iouType=submit&transactionID=123&reportID=456')).toBe(undefined);
        expect(getMatchingNewRoute('/r/456/expense-distance/expense-waypoint?action=edit&iouType=submit&transactionID=123&reportID=456&pageIndex=0')).toBe(undefined);
    });

    it('does not let the new scan and waypoint patterns swallow unrelated routes (#83852)', () => {
        // The scan create tab keeps `scan` as its last segment, so the 5-segment scan pattern must not match it.
        expect(getMatchingNewRoute('/create/submit/start/123/456/scan')).toBe(undefined);
        expect(getMatchingNewRoute('/create/submit/start/123/456/789/scan')).toBe(undefined);
        // A 5-segment waypoint URL (no pageIndex) is not a valid legacy waypoint route either.
        expect(getMatchingNewRoute('/create/submit/waypoint/123/456')).toBe(undefined);
    });

    it('redirects the legacy personal card edit links to their dynamic routes', () => {
        // Given links saved before these screens became dynamic routes
        // When they are opened
        // Then they land on the dynamic route with the wallet as the base
        expect(getMatchingNewRoute('/settings/wallet/personal-card/123/edit/name')).toBe('/settings/wallet/personal-card/123/edit-card-name');
        expect(getMatchingNewRoute('/settings/wallet/personal-card/123/edit/transaction-start-date')).toBe('/settings/wallet/personal-card/123/edit-transaction-start-date');
    });

    it('redirects the legacy signer info link onto Home and keeps its query', () => {
        // Given a signer info link that put Home under the form before it became a dynamic route
        // When it is opened
        // Then it keeps Home as the base, and the policy and bank account params survive
        expect(getMatchingNewRoute('/bank-account/enter-signer-info?policyID=A&bankAccountID=2&isCompleted=false')).toBe(
            '/home/enter-signer-info?policyID=A&bankAccountID=2&isCompleted=false',
        );
        expect(getMatchingNewRoute('/bank-account/enter-signer-info/job-title?policyID=A&bankAccountID=2&isCompleted=false')).toBe(
            '/home/enter-signer-info/job-title?policyID=A&bankAccountID=2&isCompleted=false',
        );
    });

    it('does not redirect the wallet bank account links or the new dynamic routes', () => {
        // Given the bank account links, which kept their URLs when they became dynamic routes, and URLs already on the dynamic routes
        // When they are matched against the legacy patterns
        // Then none of them is rewritten
        expect(getMatchingNewRoute('/settings/wallet/add-us-bank-account/entry-point')).toBe(undefined);
        expect(getMatchingNewRoute('/settings/wallet/add-us-bank-account')).toBe(undefined);
        expect(getMatchingNewRoute('/settings/wallet/personal-card/123/edit-card-name')).toBe(undefined);
        expect(getMatchingNewRoute('/r/1/enter-signer-info/name?policyID=A')).toBe(undefined);
    });

    it('redirects legacy Expensify Card child links onto the card suffixes', () => {
        // Given card child links from before the children became dynamic routes, which carried the card only once
        // When they are opened
        // Then the card stays the page's base and the child acts on the same card
        expect(getMatchingNewRoute('/settings/wallet/card/123/activate')).toBe('/settings/wallet/card/123/activate/123');
        expect(getMatchingNewRoute('/settings/wallet/card/123/confirm-validate-code')).toBe('/settings/wallet/card/123/reveal-validate-code/123');
        expect(getMatchingNewRoute('/settings/wallet/card/123/change-pin')).toBe('/settings/wallet/card/123/change-pin/123');
        expect(getMatchingNewRoute('/settings/wallet/card/123/report-virtual-fraud')).toBe('/settings/wallet/card/123/report-virtual-fraud/123');
        expect(getMatchingNewRoute('/settings/wallet/card/123/report-virtual-fraud/verify-account')).toBe('/settings/wallet/card/123/report-virtual-fraud/123/fraud-validate-code');
        expect(getMatchingNewRoute('/settings/wallet/card/123/report-virtual-fraud-confirm')).toBe('/settings/wallet/card/123/report-virtual-fraud-confirm/123');
        expect(getMatchingNewRoute('/settings/wallet/card/123/report-card-lost-or-damaged')).toBe('/settings/wallet/card/123/report-card-lost-or-damaged/123');
        expect(getMatchingNewRoute('/settings/wallet/card/123/report-card-lost-or-damaged/stolen/confirm-validate-code')).toBe(
            '/settings/wallet/card/123/report-card-lost-or-damaged/123/replace-validate-code/stolen',
        );
    });

    it('does not redirect the Expensify Card child routes already on their suffixes', () => {
        // Given card child URLs already in the dynamic shape
        // When they are matched against the legacy patterns
        // Then none of them is rewritten again
        expect(getMatchingNewRoute('/settings/wallet/card/123/activate/123')).toBe(undefined);
        expect(getMatchingNewRoute('/settings/wallet/card/123/report-virtual-fraud/123')).toBe(undefined);
        expect(getMatchingNewRoute('/settings/wallet/card/123/report-card-lost-or-damaged/123/replace-validate-code/stolen')).toBe(undefined);
        expect(getMatchingNewRoute('/settings/wallet/card/123/change-pin-atm')).toBe(undefined);
    });

    it('redirects bookmarked travel-invoicing accounting pages to their travel-billing paths', () => {
        // Given bookmarks saved while the Consolidated Travel Billing pages used travel-invoicing paths
        const staticPath = '/workspaces/ABC/accounting/netsuite/export/travel-invoicing/journal-posting-preference';
        const nestedDynamicPath = '/workspaces/ABC/accounting/xero/export/xero-travel-invoicing/xero-travel-invoicing-payable-account';
        const advancedPath = '/workspaces/ABC/accounting/campfire/advanced/travel-invoicing-payable-account?backTo=/home';

        // When the old paths are opened
        const redirects = [staticPath, nestedDynamicPath, advancedPath].map(getMatchingNewRoute);

        // Then each lands on the renamed page, keeping the workspace and any query
        expect(redirects).toEqual([
            '/workspaces/ABC/accounting/netsuite/export/travel-billing/journal-posting-preference',
            '/workspaces/ABC/accounting/xero/export/xero-travel-billing/xero-travel-billing-payable-account',
            '/workspaces/ABC/accounting/campfire/advanced/travel-billing-payable-account?backTo=/home',
        ]);
    });

    describe('repeated calls', () => {
        it('returns the same redirect when the same path is matched twice in a row', () => {
            // Given a legacy workspace members path, resolved once
            const path = '/settings/workspaces/ABC/members';
            const firstRedirect = getMatchingNewRoute(path);

            // When the same path is resolved again
            const secondRedirect = getMatchingNewRoute(path);

            // Then both calls redirect to the workspace members page
            expect(firstRedirect).toBe('/workspaces/ABC/members');
            expect(secondRedirect).toBe(firstRedirect);
        });

        it('still picks the longest matching pattern after a shorter pattern matched on the previous call', () => {
            // Given a sub-page of the removed tags Settings page, resolved first
            const shorterMatch = getMatchingNewRoute('/workspaces/p123/tags/tags-settings/workspace-edit-tags/10');

            // When a tag edit link under the same Settings page is resolved next
            const longerMatch = getMatchingNewRoute('/workspaces/p123/tags/tags-settings/edit/10');

            // Then the first goes to the tags list and the second still goes to the tag edit page
            expect(shorterMatch).toBe('/workspaces/p123/tags');
            expect(longerMatch).toBe('/workspaces/p123/tags/workspace-edit-tags/10');
        });

        it('keeps the query string on every call', () => {
            // Given a legacy path that carries a query string
            const path = '/settings/p123/tags/settings?backTo=/home';

            // When it is resolved twice
            const redirects = [getMatchingNewRoute(path), getMatchingNewRoute(path)];

            // Then the query is appended to the redirect both times
            expect(redirects).toEqual(['/settings/p123/tags?backTo=/home', '/settings/p123/tags?backTo=/home']);
        });

        it('returns undefined for a path with no matching pattern, before and after a path that matches', () => {
            // Given a path that matches no legacy pattern
            const unmatchedPath = '/unrelated/path';

            // When it is resolved before and after a path that does match
            const before = getMatchingNewRoute(unmatchedPath);
            getMatchingNewRoute('/settings/workspaces/ABC/members');
            const after = getMatchingNewRoute(unmatchedPath);

            // Then it has no redirect both times
            expect(before).toBeUndefined();
            expect(after).toBeUndefined();
        });
    });
});
