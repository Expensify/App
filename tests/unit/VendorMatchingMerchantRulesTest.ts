import {buildExpenseDefaultRule} from '@libs/ExpenseDefaultRuleUtils';
import {getMerchantRulesTableData} from '@libs/MerchantTypeRulesUtils';
import {hasVendorFeature} from '@libs/PolicyUtils';
import {toIndexMap} from '@libs/RuleUtils';

import CONST from '@src/CONST';
import IntlStore from '@src/languages/IntlStore';
import ONYXKEYS from '@src/ONYXKEYS';
import type {MerchantRuleForm} from '@src/types/form/MerchantRuleForm';
import type {Policy, Rule} from '@src/types/onyx';
import type {Connections} from '@src/types/onyx/Policy';

import createRandomPolicy from '../utils/collections/policies';
import createMock from '../utils/createMock';
import {convertToDisplayString, convertToDisplayStringWithoutCurrency, translateLocal} from '../utils/TestHelper';
import waitForBatchedUpdates from '../utils/waitForBatchedUpdates';

/**
 * A minimal merchant rule form. Individual tests override only the fields they exercise, so the
 * mappers are validated against a realistic full form rather than a hand-picked subset.
 */
const buildForm = (overrides: Partial<MerchantRuleForm> = {}): MerchantRuleForm => ({
    merchantToMatch: 'Coffee Shop',
    matchType: CONST.SEARCH.SYNTAX_OPERATORS.EQUAL_TO,
    merchant: '',
    category: '',
    categoriesToMatch: [],
    amount: '',
    tag: '',
    tagsToMatch: [],
    currenciesToMatch: [],
    taxRatesToMatch: [],
    submittersToMatch: [],
    merchantTypesToMatch: [],
    dateToMatch: '',
    dateMatchType: CONST.SEARCH.SYNTAX_OPERATORS.EQUAL_TO,
    amountToMatch: '',
    amountMatchType: CONST.SEARCH.SYNTAX_OPERATORS.EQUAL_TO,
    hasToMatch: [],
    hasMatchType: CONST.SEARCH.SYNTAX_OPERATORS.EQUAL_TO,
    cardsToMatch: [],
    reimbursableToMatch: false,
    billableToMatch: false,
    tax: '',
    vendorID: '',
    comment: '',
    reimbursable: false,
    billable: false,
    ...overrides,
});

/** QBO policy whose non-reimbursable export destination scopes vendor matching to QBO. */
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

/**
 * QBO policy whose non-reimbursable export destination is Vendor Bill (not Credit Card), so QBO is no longer
 * the active vendor-matching source even though its vendor list is still populated. Reproduces the state a
 * workspace lands in after an admin switches export mode away from vendor-matching mode.
 */
const buildQBOWithVendorBillExportPolicy = (vendors: Array<{id: string; name: string; currency: string}>): Policy =>
    createMock<Policy>({
        ...createRandomPolicy(0),
        connections: createMock<Connections>({
            [CONST.POLICY.CONNECTIONS.NAME.QBO]: {
                config: {nonReimbursableExpensesExportDestination: CONST.QUICKBOOKS_NON_REIMBURSABLE_EXPORT_ACCOUNT_TYPE.VENDOR_BILL},
                data: {vendors},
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
const buildXeroPolicy = (contacts: Record<string, {id: string; name: string; email: string}> | undefined): Policy =>
    createMock<Policy>({
        ...createRandomPolicy(0),
        connections: createMock<Connections>({
            [CONST.POLICY.CONNECTIONS.NAME.XERO]: {
                config: {isConfigured: true},
                data: contacts === undefined ? {} : {contacts},
            },
        }),
    });

/**
 * Dual-connected policy: QBO is the active vendor-matching source (credit-card export), but a stale Xero
 * connection lingers with its own contacts. Used to prove rule surfaces resolve against the active list only.
 */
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

const buildVendorRule = (policy: Policy, vendorID: string): Rule => ({
    ...buildExpenseDefaultRule({merchantToMatch: 'Coffee Shop', matchType: CONST.SEARCH.SYNTAX_OPERATORS.EQUAL_TO, vendorID}, policy),
    scope: CONST.RULES.SCOPE.POLICY,
    scopeID: policy.id,
    triggers: toIndexMap([CONST.RULES.TRIGGERS.CREATE_TRANSACTION]),
    filters: {left: CONST.RULES.EXPENSE_DEFAULT.FIELD.MERCHANT, operator: CONST.SEARCH.SYNTAX_OPERATORS.EQUAL_TO, right: 'Coffee Shop'},
    actions: toIndexMap([{name: CONST.RULES.ACTIONS.SET, field: CONST.RULES.EXPENSE_DEFAULT.FIELD.VENDOR_ID, value: vendorID}]),
});

const withVendorRule = (policy: Policy, vendorID: string) => ({[`${ONYXKEYS.COLLECTION.RULE}rule1`]: buildVendorRule(policy, vendorID)});

describe('Vendor matching on merchant rules', () => {
    describe('buildExpenseDefaultRule vendor action', () => {
        it('writes a Set action for a vendorID', () => {
            const actions = Object.values(buildExpenseDefaultRule(buildForm({vendorID: 'v-1'}), undefined)?.actions ?? {});
            expect(actions).toContainEqual({name: CONST.RULES.ACTIONS.SET, field: CONST.RULES.EXPENSE_DEFAULT.FIELD.VENDOR_ID, value: 'v-1'});
        });

        it('writes no vendor action when the vendorID is unset, so the rule stops setting it', () => {
            const actions = Object.values(buildExpenseDefaultRule(buildForm({vendorID: '', category: 'Coffee'}), undefined)?.actions ?? {});
            expect(actions.some((action) => action.field === CONST.RULES.EXPENSE_DEFAULT.FIELD.VENDOR_ID)).toBe(false);
        });
    });

    describe('getMerchantRulesTableData vendor summary', () => {
        beforeEach(() => {
            IntlStore.load(CONST.LOCALES.EN);
            return waitForBatchedUpdates();
        });

        const buildTableData = (policy: Policy, vendorID: string) =>
            getMerchantRulesTableData({
                policy,
                policyID: policy.id,
                rules: withVendorRule(policy, vendorID),
                translate: translateLocal,
                convertToDisplayString,
                convertToDisplayStringWithoutCurrency,
                isOffline: false,
                onNavigate: () => {},
            });

        it('resolves the vendor name when the vendor is in the loaded list', () => {
            const policy = buildQBOPolicy([{id: 'v-1', name: 'Acme Co', currency: 'USD'}]);
            expect(buildTableData(policy, 'v-1').at(0)?.ruleDescription).toContain('Update vendor to "Acme Co"');
        });

        it('shows "None" for a rule that clears the vendor', () => {
            // Given a loaded vendor list and a rule whose vendor is None, which is no vendor in the list
            const policy = buildQBOPolicy([{id: 'v-1', name: 'Acme Co', currency: 'USD'}]);

            // When the rule summary is built
            const description = buildTableData(policy, CONST.RULES.VENDOR_ID_NONE).at(0)?.ruleDescription;

            // Then it reads None, not "Vendor unavailable" or the stored value
            expect(description).toContain('Update vendor to "None"');
        });

        it('shows "Vendor unavailable" when the list is loaded but the vendor is missing', () => {
            expect(buildTableData(buildQBOPolicy([]), 'v-1').at(0)?.ruleDescription).toContain('Update vendor to "Vendor unavailable"');
        });

        it('preserves the raw external ID while the active vendor list is not hydrated', () => {
            expect(buildTableData(buildQBOPolicy(undefined), 'v-1').at(0)?.ruleDescription).toContain('Update vendor to "v-1"');
        });

        it('renders "Vendor unavailable" when no matching integration remains', () => {
            const description = buildTableData(createRandomPolicy(0), 'v-1').at(0)?.ruleDescription;
            expect(description).toContain('Update vendor to "Vendor unavailable"');
            expect(description).not.toContain('"v-1"');
        });

        it('shows "Vendor unavailable" when the vendorID only resolves against a stale/inactive connection', () => {
            // Active source is QBO (empty vendor list, so loaded). The rule's vendorID matches only the stale Xero
            // connection, which the active picker and violation logic ignore. The summary must not render the Xero
            // name as if the vendor were valid — it should surface the active-scoped "unavailable" copy instead.
            const policy = buildQBOWithStaleXeroPolicy([], {xeroVendor: {id: 'xeroVendor', name: 'Stale Xero Vendor', email: 'stale@example.com'}});
            const description = buildTableData(policy, 'xeroVendor').at(0)?.ruleDescription;
            expect(description).toContain('Update vendor to "Vendor unavailable"');
            expect(description).not.toContain('Stale Xero Vendor');
        });

        it('resolves the historical vendor name when the workspace has switched its export mode away from vendor-matching mode', () => {
            // Reproduces the reviewer-flagged case: rule was authored while QBO's non-reimbursable export was Credit Card
            // (vendor-matching active). Admin later switches to Vendor Bill, so QBO is no longer the active vendor-matching
            // source. The rule summary must still render the vendor's name — not the raw external ID — because the vendor
            // list is still known via the connection data.
            const policy = buildQBOWithVendorBillExportPolicy([{id: 'v-1', name: 'Acme Co', currency: 'USD'}]);
            expect(buildTableData(policy, 'v-1').at(0)?.ruleDescription).toContain('Update vendor to "Acme Co"');
        });

        it('uses "vendor" wording and "Vendor unavailable" on Xero workspaces', () => {
            // Given Xero workspaces where the rule's vendor is synced, missing from a loaded list, or not loaded yet
            const resolved = buildXeroPolicy({xc1: {id: 'xc1', name: 'Acme Xero', email: 'acme@example.com'}});

            // When the merchant rule summaries are built
            const resolvedDescription = buildTableData(resolved, 'xc1').at(0)?.ruleDescription;
            const unavailableDescription = buildTableData(buildXeroPolicy({}), 'xc1').at(0)?.ruleDescription;
            const unsyncedDescription = buildTableData(buildXeroPolicy(undefined), 'xc1').at(0)?.ruleDescription;

            // Then they say "vendor" like every other integration, so the wording matches the rest of the app
            expect(resolvedDescription).toContain('Update vendor to "Acme Xero"');
            expect(unavailableDescription).toContain('Update vendor to "Vendor unavailable"');
            expect(unsyncedDescription).toContain('Update vendor to "xc1"');
        });
    });

    describe('vendor row gating (hasVendorFeature governs ExpenseDefaultRulePageBase row visibility)', () => {
        it('is visible when the beta is on and a vendor integration is connected', () => {
            expect(hasVendorFeature(buildQBOPolicy([{id: 'v-1', name: 'Acme Co', currency: 'USD'}]), true)).toBe(true);
        });

        it('is visible on QBO when the beta is off because QBO (R1) is generally available', () => {
            expect(hasVendorFeature(buildQBOPolicy([{id: 'v-1', name: 'Acme Co', currency: 'USD'}]), false)).toBe(true);
        });

        it('is visible on Sage Intacct when the beta is off because Intacct (R2) is generally available', () => {
            expect(hasVendorFeature(buildIntacctPolicy([{id: 'iv-1', name: 'V001', value: 'Acme Intacct'}]), false)).toBe(true);
        });

        it('is visible on Xero when the beta is off because Xero (R3) is generally available', () => {
            // Given a configured Xero workspace with synced contacts
            const policy = buildXeroPolicy({xc1: {id: 'xc1', name: 'Acme Xero', email: 'acme@example.com'}});

            // When the vendor feature is checked without the vendorMatching beta
            const isVendorFeatureAvailable = hasVendorFeature(policy, false);

            // Then the row is visible because Xero does not depend on the beta
            expect(isVendorFeatureAvailable).toBe(true);
        });

        it('is hidden when no vendor integration is connected', () => {
            expect(hasVendorFeature(createRandomPolicy(0), true)).toBe(false);
        });
    });
});
