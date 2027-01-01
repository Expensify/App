import {getVendorRuleDisplayValue, hasVendorFeature} from '@libs/PolicyUtils';

import {getSelectedVendorItem, getVendorSelectionItems} from '@pages/workspace/rules/MerchantRules/AddVendorPage';

import CONST from '@src/CONST';
import type {Policy} from '@src/types/onyx';
import type {Connections} from '@src/types/onyx/Policy';

import createRandomPolicy from '../utils/collections/policies';
import createMock from '../utils/createMock';

/**
 * QBO policy whose non-reimbursable export destination scopes vendor matching to QBO.
 * Passing `undefined` models the list not yet synced; `[]` models a loaded-but-empty list.
 */
const buildQBOPolicy = (vendors: Array<{id: string; name: string; currency: string}> | undefined): Policy =>
    createMock<Policy>({
        ...createRandomPolicy(0),
        connections: createMock<Connections>({
            [CONST.POLICY.CONNECTIONS.NAME.QBO]: {
                config: {nonReimbursableExpensesExportDestination: CONST.QUICKBOOKS_NON_REIMBURSABLE_EXPORT_ACCOUNT_TYPE.CREDIT_CARD},
                data: vendors === undefined ? {} : {vendors},
            },
        }),
    });

/** Sage Intacct policy whose Credit Card Charge export scopes vendor matching to Intacct. */
const buildIntacctPolicy = (vendors: Array<{id: string; name: string; value: string}>): Policy =>
    createMock<Policy>({
        ...createRandomPolicy(0),
        connections: createMock<Connections>({
            [CONST.POLICY.CONNECTIONS.NAME.SAGE_INTACCT]: {
                config: {export: {nonReimbursable: CONST.SAGE_INTACCT_NON_REIMBURSABLE_EXPENSE_TYPE.CREDIT_CARD_CHARGE}},
                data: {vendors},
            },
        }),
    });

/** Xero policy whose supplier list scopes vendor matching to Xero. */
const buildXeroPolicy = (contacts: Record<string, {id: string; name: string; email: string}>): Policy =>
    createMock<Policy>({
        ...createRandomPolicy(0),
        connections: createMock<Connections>({
            [CONST.POLICY.CONNECTIONS.NAME.XERO]: {
                config: {isConfigured: true},
                data: {contacts},
            },
        }),
    });

/** Dual-connected policy: QBO is the active vendor-matching source, with a stale Xero connection lingering. */
const buildQBOWithStaleXeroPolicy = (qboVendors: Array<{id: string; name: string; currency: string}>, xeroContacts: Record<string, {id: string; name: string; email: string}>): Policy =>
    createMock<Policy>({
        ...createRandomPolicy(0),
        connections: createMock<Connections>({
            [CONST.POLICY.CONNECTIONS.NAME.QBO]: {
                config: {nonReimbursableExpensesExportDestination: CONST.QUICKBOOKS_NON_REIMBURSABLE_EXPORT_ACCOUNT_TYPE.CREDIT_CARD},
                data: {vendors: qboVendors},
            },
            [CONST.POLICY.CONNECTIONS.NAME.XERO]: {
                config: {isConfigured: true},
                data: {contacts: xeroContacts},
            },
        }),
    });

describe('AddVendorPage', () => {
    const vendorUnavailable = 'Vendor unavailable';
    const vendorNone = 'None';
    const localeCompare = (a: string, b: string) => a.localeCompare(b);

    describe('getVendorSelectionItems', () => {
        it('maps each matching vendor to a {name, value} picker item (value is the external vendor ID)', () => {
            const policy = buildQBOPolicy([
                {id: 'v-1', name: 'Acme Co', currency: 'USD'},
                {id: 'v-2', name: 'Globex', currency: 'USD'},
            ]);
            expect(getVendorSelectionItems(policy, localeCompare)).toEqual([
                {name: 'Acme Co', value: 'v-1'},
                {name: 'Globex', value: 'v-2'},
            ]);
        });

        it('sorts vendors alphabetically by name', () => {
            const policy = buildQBOPolicy([
                {id: 'v-2', name: 'Zebra', currency: 'USD'},
                {id: 'v-1', name: 'Acme Co', currency: 'USD'},
                {id: 'v-3', name: 'Banana', currency: 'USD'},
            ]);
            expect(getVendorSelectionItems(policy, localeCompare)).toEqual([
                {name: 'Acme Co', value: 'v-1'},
                {name: 'Banana', value: 'v-3'},
                {name: 'Zebra', value: 'v-2'},
            ]);
        });

        it('returns an empty list when the vendor list is loaded but empty', () => {
            expect(getVendorSelectionItems(buildQBOPolicy([]), localeCompare)).toEqual([]);
        });

        it('returns an empty list when the vendor list has not synced yet', () => {
            expect(getVendorSelectionItems(buildQBOPolicy(undefined), localeCompare)).toEqual([]);
        });

        it('sources supplier contacts on a Xero workspace', () => {
            const policy = buildXeroPolicy({xc1: {id: 'xc1', name: 'Acme Xero', email: 'acme@example.com'}});
            expect(getVendorSelectionItems(policy, localeCompare)).toEqual([{name: 'Acme Xero', value: 'xc1'}]);
        });

        it('excludes disabled vendors from the selection items', () => {
            // Given a policy with multiple vendors where one vendor is disabled in policyVendors
            const policy = buildQBOPolicy([
                {id: 'v1', name: 'Acme Co', currency: 'USD'},
                {id: 'v2', name: 'Globex', currency: 'USD'},
            ]);
            const policyVendors = {
                v2: {externalID: 'v2', name: 'Globex', enabled: false},
            };

            // When resolving the vendor selection items
            const result = getVendorSelectionItems(policy, localeCompare, policyVendors);

            // Then the disabled vendor is excluded from the list
            expect(result).toEqual([{name: 'Acme Co', value: 'v1'}]);
        });

        it('retains the currently-selected vendor even if disabled', () => {
            // Given a policy with a disabled vendor that is currently selected in the rule
            const policy = buildQBOPolicy([
                {id: 'v1', name: 'Acme Co', currency: 'USD'},
                {id: 'v2', name: 'Globex', currency: 'USD'},
            ]);
            const policyVendors = {
                v2: {externalID: 'v2', name: 'Globex', enabled: false},
            };

            // When resolving the vendor selection items with the disabled vendor as selectedVendorID
            const result = getVendorSelectionItems(policy, localeCompare, policyVendors, 'v2');

            // Then the disabled vendor is retained so the user can see their current selection
            expect(result).toEqual([
                {name: 'Acme Co', value: 'v1'},
                {name: 'Globex', value: 'v2'},
            ]);
        });
    });

    describe('getSelectedVendorItem', () => {
        it('resolves the stored vendorID to its current name', () => {
            const policy = buildQBOPolicy([{id: 'v-1', name: 'Acme Co', currency: 'USD'}]);
            expect(getSelectedVendorItem(policy, 'v-1', vendorUnavailable, vendorNone)).toEqual({name: 'Acme Co', value: 'v-1'});
        });

        it('uses the unavailable label when a loaded active list does not contain the vendor', () => {
            const policy = buildQBOPolicy([]);
            expect(getSelectedVendorItem(policy, 'v-missing', vendorUnavailable, vendorNone)).toEqual({name: vendorUnavailable, value: 'v-missing'});
        });

        it('preserves the raw ID while the active vendor list is hydrating', () => {
            const policy = buildQBOPolicy(undefined);
            expect(getSelectedVendorItem(policy, 'v-pending', vendorUnavailable, vendorNone)).toEqual({name: 'v-pending', value: 'v-pending'});
        });

        it('uses the unavailable label after the vendor-matching source is disconnected', () => {
            expect(getSelectedVendorItem(createRandomPolicy(0), 'v-disconnected', vendorUnavailable, vendorNone)).toEqual({name: vendorUnavailable, value: 'v-disconnected'});
        });

        it('shows a saved None as the selected item, even after the vendor list loads', () => {
            // Given a loaded vendor list, which marks any vendorID it doesn't contain as unavailable
            const policy = buildQBOPolicy([{id: 'v-1', name: 'Acme Co', currency: 'USD'}]);

            // When the rule's vendor is None
            const selectedItem = getSelectedVendorItem(policy, CONST.RULES.VENDOR_ID_NONE, vendorUnavailable, vendorNone);

            // Then the picker gets None with its own value, so the None option shows as selected instead of an unavailable vendor
            expect(selectedItem).toEqual({name: vendorNone, value: CONST.RULES.VENDOR_ID_NONE});
        });

        it('returns undefined when no vendorID is set', () => {
            const policy = buildQBOPolicy([{id: 'v-1', name: 'Acme Co', currency: 'USD'}]);
            expect(getSelectedVendorItem(policy, undefined, vendorUnavailable, vendorNone)).toBeUndefined();
            expect(getSelectedVendorItem(policy, '', vendorUnavailable, vendorNone)).toBeUndefined();
        });

        it('uses the unavailable label (not the stale name) when the vendorID only resolves against an inactive connection', () => {
            // QBO is active; the stored ID matches only the lingering Xero connection, which the active picker can't offer.
            const policy = buildQBOWithStaleXeroPolicy([{id: 'v-1', name: 'Acme Co', currency: 'USD'}], {
                xeroVendor: {id: 'xeroVendor', name: 'Stale Xero Vendor', email: 'stale@example.com'},
            });
            expect(getSelectedVendorItem(policy, 'xeroVendor', vendorUnavailable, vendorNone)).toEqual({name: vendorUnavailable, value: 'xeroVendor'});
        });
    });

    /**
     * The "Set vendor to" row in ExpenseDefaultRulePageBase is assembled from these already-exported helpers
     * (see the `isVendorFeatureEnabled` / `vendorFieldLabel` / `vendorDisplayName` derivations). Asserting
     * them here pins the row's decision logic; the row's render/JSX wiring and navigation are exercised by
     * the Playwright click-through.
     */
    describe('vendor rule row derivation (ExpenseDefaultRulePageBase)', () => {
        const qboPolicy = buildQBOPolicy([{id: 'v-1', name: 'Acme Co', currency: 'USD'}]);
        const intacctPolicy = buildIntacctPolicy([{id: 'iv-1', name: 'V001', value: 'Acme Intacct'}]);
        const xeroPolicy = buildXeroPolicy({xc1: {id: 'xc1', name: 'Acme Xero', email: 'acme@example.com'}});

        it('shows the row on QBO with the beta off because QBO vendor matching is generally available', () => {
            expect(hasVendorFeature(qboPolicy, false)).toBe(true);
        });

        it('shows the row on Sage Intacct with the beta off because Intacct vendor matching is generally available', () => {
            expect(hasVendorFeature(intacctPolicy, false)).toBe(true);
        });

        it('shows the row on Xero with the beta off because Xero vendor matching is generally available', () => {
            // Given a configured Xero workspace with synced contacts
            // When the vendor feature is checked without the vendorMatching beta
            const isVendorFeatureAvailable = hasVendorFeature(xeroPolicy, false);

            // Then the row is shown because Xero does not depend on the beta
            expect(isVendorFeatureAvailable).toBe(true);
        });

        it('hides the row when no vendor integration is connected', () => {
            expect(hasVendorFeature(createRandomPolicy(0), true)).toBe(false);
        });

        it('shows the row when the beta is on and a vendor integration is connected', () => {
            expect(hasVendorFeature(qboPolicy, true)).toBe(true);
        });

        it('uses the shared vendor display resolver for the row title', () => {
            expect(getVendorRuleDisplayValue(qboPolicy, 'v-1', vendorUnavailable, vendorNone)).toBe('Acme Co');
            expect(getVendorRuleDisplayValue(createRandomPolicy(0), 'v-disconnected', vendorUnavailable, vendorNone)).toBe(vendorUnavailable);
        });

        it('shows None as the row title for a rule that clears the vendor, with or without a connection', () => {
            // Given a rule whose vendor is None
            // When the row title is resolved on a connected and a disconnected workspace
            const connectedTitle = getVendorRuleDisplayValue(qboPolicy, CONST.RULES.VENDOR_ID_NONE, vendorUnavailable, vendorNone);
            const disconnectedTitle = getVendorRuleDisplayValue(createRandomPolicy(0), CONST.RULES.VENDOR_ID_NONE, vendorUnavailable, vendorNone);

            // Then both read None, since None is not a vendor that can go missing from the integration
            expect(connectedTitle).toBe(vendorNone);
            expect(disconnectedTitle).toBe(vendorNone);
        });
    });
});
