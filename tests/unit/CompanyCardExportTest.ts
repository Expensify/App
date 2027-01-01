import type {LocaleContextProps} from '@components/LocaleContextProvider';

import createDynamicRoute from '@libs/Navigation/helpers/dynamicRoutesUtils/createDynamicRoute';
import type {PlatformStackNavigationState} from '@libs/Navigation/PlatformStackNavigation/types';
import type {SettingsNavigatorParamList} from '@libs/Navigation/types';

import type {ThemeStyles} from '@styles/index';

import CONST from '@src/CONST';
import ROUTES, {DYNAMIC_ROUTES} from '@src/ROUTES';
import SCREENS from '@src/SCREENS';
import type {Card, CompanyCardFeedWithDomainID, Policy} from '@src/types/onyx';
import type {BusinessCentralExport, QBONonReimbursableExportAccountType, QBOReimbursableExportAccountType} from '@src/types/onyx/Policy';

import type {PartialDeep, ValueOf} from 'type-fest';

import {getCardExportAccountTitle, getCompanyCardDetailsBackPath, getExportMenuItem, getPolicyCardExportSettings} from '../../src/pages/workspace/companyCards/utils';
import createMock from '../utils/createMock';
import {translateLocal} from '../utils/TestHelper';

const MOCK_POLICY_ID = 'ABC123';
const FEED_A = 'oauth.wellsfargo.com#1' as CompanyCardFeedWithDomainID;
const FEED_B = 'oauth.wellsfargo.com#2' as CompanyCardFeedWithDomainID;
const CARD_A = '111';
const CARD_B = '222';
const ACCOUNT_ID_A = 96415001;
const ACCOUNT_ID_B = 96415002;

type TestSettingsRoute = {
    key: string;
    name: string;
    params?: Record<string, string | number | undefined>;
};

function createSettingsState(routes: TestSettingsRoute[]): PlatformStackNavigationState<SettingsNavigatorParamList> {
    return {
        // eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion -- unit tests intentionally build partial/malformed settings routes
        routes: routes as PlatformStackNavigationState<SettingsNavigatorParamList>['routes'],
        index: routes.length - 1,
        key: 'settings',
        routeNames: [],
        type: 'stack',
        stale: false,
        preloadedRoutes: [],
    };
}

const QBD_CREDIT_CARD_ACCOUNTS = [
    {id: '80000103-1746639410', name: 'American Express (91000)', currency: 'USD'},
    {id: '80000104-1746639411', name: 'Visa Business (92000)', currency: 'USD'},
];

function createQBDPolicy(overrides?: Partial<Policy>, nonReimbursableAccount = '80000103-1746639410', creditCardAccounts = QBD_CREDIT_CARD_ACCOUNTS): Policy {
    return createMock<Policy>({
        id: MOCK_POLICY_ID,
        name: 'Test Policy',
        type: CONST.POLICY.TYPE.TEAM,
        role: CONST.POLICY.ROLE.ADMIN,
        owner: 'test@qbdcc.com',
        ownerAccountID: 1,
        outputCurrency: 'USD',
        connections: {
            quickbooksDesktop: {
                config: {
                    export: {
                        nonReimbursable: CONST.QUICKBOOKS_DESKTOP_NON_REIMBURSABLE_EXPORT_ACCOUNT_TYPE.CREDIT_CARD,
                        nonReimbursableAccount,
                        reimbursable: CONST.QUICKBOOKS_DESKTOP_REIMBURSABLE_ACCOUNT_TYPE.CHECK,
                        reimbursableAccount: '',
                        exportDate: CONST.QUICKBOOKS_EXPORT_DATE.LAST_EXPENSE,
                        nonReimbursableBillDefaultVendor: '',
                    },
                },
                data: {
                    creditCardAccounts,
                },
            },
        },
        ...overrides,
    });
}

function createCard(nvpExportAccount?: string): Card {
    const nameValuePairs: Partial<NonNullable<Card['nameValuePairs']>> = {};
    if (nvpExportAccount !== undefined) {
        nameValuePairs.quickbooks_desktop_export_account_credit = nvpExportAccount;
    }

    return createMock<Card>({
        cardID: 1001,
        state: CONST.EXPENSIFY_CARD.STATE.OPEN,
        bank: CONST.COMPANY_CARD.FEED_BANK_NAME.VISA,
        domainName: 'test.exfy',
        fraud: 'none',
        lastUpdated: '',
        nameValuePairs,
    });
}

const translate: LocaleContextProps['translate'] = translateLocal;
const themeStyles = createMock<ThemeStyles>({});
const basePath = ROUTES.WORKSPACE_CONNECTIONS_ACCOUNTING.getRoute(MOCK_POLICY_ID);

describe('getExportMenuItem - QBD credit card account resolution', () => {
    it('resolves account by ID when NVP contains a QBD ListID (Classic-saved)', () => {
        const policy = createQBDPolicy();
        const card = createCard('80000103-1746639410');

        const result = getExportMenuItem(CONST.POLICY.CONNECTIONS.NAME.QBD, MOCK_POLICY_ID, translate, themeStyles, policy, card);

        expect(result).toBeDefined();
        expect(result?.title).toBe('American Express (91000)');

        const selectedOption = result?.data?.find((item) => item.isSelected);
        expect(selectedOption).toBeDefined();
        expect(selectedOption?.value).toBe('80000103-1746639410');
        expect(selectedOption?.text).toBe('American Express (91000)');
    });

    it('resolves account by name fallback when NVP contains a display name (pre-fix NewDot-saved)', () => {
        const policy = createQBDPolicy();
        const card = createCard('American Express (91000)');

        const result = getExportMenuItem(CONST.POLICY.CONNECTIONS.NAME.QBD, MOCK_POLICY_ID, translate, themeStyles, policy, card);

        expect(result).toBeDefined();
        expect(result?.title).toBe('American Express (91000)');

        const selectedOption = result?.data?.find((item) => item.isSelected);
        expect(selectedOption).toBeDefined();
        expect(selectedOption?.text).toBe('American Express (91000)');
    });

    it('selects default when NVP is not set', () => {
        const policy = createQBDPolicy();
        const card = createCard();

        const result = getExportMenuItem(CONST.POLICY.CONNECTIONS.NAME.QBD, MOCK_POLICY_ID, translate, themeStyles, policy, card);

        expect(result).toBeDefined();

        const defaultCard = translateLocal('workspace.moreFeatures.companyCards.defaultCard');
        expect(result?.title).toBe(defaultCard);

        const selectedOption = result?.data?.find((item) => item.isSelected);
        expect(selectedOption).toBeDefined();
        expect(selectedOption?.text).toBe(defaultCard);
    });

    it('selects default when NVP is set to DEFAULT_EXPORT_TYPE', () => {
        const policy = createQBDPolicy();
        const card = createCard(CONST.COMPANY_CARDS.DEFAULT_EXPORT_TYPE);

        const result = getExportMenuItem(CONST.POLICY.CONNECTIONS.NAME.QBD, MOCK_POLICY_ID, translate, themeStyles, policy, card);

        expect(result).toBeDefined();

        const defaultCard = translateLocal('workspace.moreFeatures.companyCards.defaultCard');
        expect(result?.title).toBe(defaultCard);
    });

    it('shows the default label even when no workspace default account is configured', () => {
        const policy = createQBDPolicy(undefined, '');
        const card = createCard();

        const result = getExportMenuItem(CONST.POLICY.CONNECTIONS.NAME.QBD, MOCK_POLICY_ID, translate, themeStyles, policy, card);

        expect(result).toBeDefined();

        const defaultCard = translateLocal('workspace.moreFeatures.companyCards.defaultCard');
        expect(result?.title).toBe(defaultCard);

        const selectedOption = result?.data?.find((item) => item.isSelected);
        expect(selectedOption?.text).toBe(defaultCard);
    });

    it('keys each option by id when two accounts share a display name', () => {
        // Given a QuickBooks Desktop chart of accounts holding two credit card accounts under the same display name,
        // which QBD allows whenever they sit under different parents
        const duplicateNameAccounts = [
            {id: '80000105-1746639412', name: 'Corporate Card', currency: 'USD'},
            {id: '80000106-1746639413', name: 'Corporate Card', currency: 'USD'},
        ];
        const policy = createQBDPolicy(undefined, '80000105-1746639412', duplicateNameAccounts);
        const card = createCard('80000106-1746639413');

        // When the export account options are built for a card pointing at the second of those two accounts
        const result = getExportMenuItem(CONST.POLICY.CONNECTIONS.NAME.QBD, MOCK_POLICY_ID, translate, themeStyles, policy, card);

        // Then every option carries a distinct key, because rows sharing one key make the list drop one of them and
        // leave that account impossible to pick
        const keys = result?.data?.map((item) => item.keyForList) ?? [];
        expect(keys).toHaveLength(duplicateNameAccounts.length + 1);
        expect(new Set(keys).size).toBe(keys.length);
    });

    it('uses card.id (not card.name) as the option value for all items', () => {
        const policy = createQBDPolicy();
        const card = createCard('80000103-1746639410');

        const result = getExportMenuItem(CONST.POLICY.CONNECTIONS.NAME.QBD, MOCK_POLICY_ID, translate, themeStyles, policy, card);

        expect(result).toBeDefined();

        const nonDefaultOptions = result?.data?.filter((item) => item.value !== translateLocal('workspace.moreFeatures.companyCards.defaultCard')) ?? [];
        for (const option of nonDefaultOptions) {
            const matchingAccount = QBD_CREDIT_CARD_ACCOUNTS.find((account) => account.id === option.value);
            expect(matchingAccount).toBeDefined();
        }
    });
});

const QBO_CREDIT_CARDS = [
    {id: 'qbo-cc-1', name: 'Amex Corporate', currency: 'USD'},
    {id: 'qbo-cc-2', name: 'Visa Platinum', currency: 'USD'},
];

const QBO_BANK_ACCOUNTS = [
    {id: 'qbo-bank-1', name: 'Checking 1234', currency: 'USD'},
    {id: 'qbo-bank-2', name: 'Savings 5678', currency: 'USD'},
];

const XERO_BANK_ACCOUNTS = [
    {id: 'xero-bank-1', name: 'Business Account', currency: 'USD'},
    {id: 'xero-bank-2', name: 'Petty Cash', currency: 'USD'},
];

const NETSUITE_VENDORS = [
    {id: 'ns-vendor-1', name: 'Acme Supplies'},
    {id: 'ns-vendor-2', name: 'Globex Rentals'},
];

const NETSUITE_PAYABLE_ACCOUNTS = [
    {id: 'ns-payable-1', name: 'Accounts Payable'},
    {id: 'ns-payable-2', name: 'Corporate Card Payable'},
];

const INTACCT_VENDORS = [
    {id: 'intacct-vendor-1', name: 'intacct-vendor-1', value: 'Acme Vendor'},
    {id: 'intacct-vendor-2', name: 'intacct-vendor-2', value: 'Umbrella Vendor'},
];

const INTACCT_CREDIT_CARDS = [
    {id: 'intacct-card-1', name: 'Intacct Amex'},
    {id: 'intacct-card-2', name: 'Intacct Visa'},
];

const RILLET_ACCOUNTS = [
    {
        id: 'rillet-1',
        code: '2100',
        name: 'Amex Payable',
        type: CONST.RILLET_ACCOUNT_TYPE.LIABILITY,
        subtype: CONST.RILLET_ACCOUNT_SUBTYPE.CREDIT_CARD,
        status: CONST.RILLET_ACCOUNT_STATUS.ACTIVE,
    },
    {
        id: 'rillet-2',
        code: '2200',
        name: 'Visa Payable',
        type: CONST.RILLET_ACCOUNT_TYPE.LIABILITY,
        subtype: CONST.RILLET_ACCOUNT_SUBTYPE.CREDIT_CARD,
        status: CONST.RILLET_ACCOUNT_STATUS.ACTIVE,
    },
    {
        id: 'rillet-3',
        code: '2300',
        name: 'Retired Card',
        type: CONST.RILLET_ACCOUNT_TYPE.LIABILITY,
        subtype: CONST.RILLET_ACCOUNT_SUBTYPE.CREDIT_CARD,
        status: CONST.RILLET_ACCOUNT_STATUS.INACTIVE,
    },
    {
        id: 'rillet-4',
        code: '6000',
        name: 'Office Expense',
        type: CONST.RILLET_ACCOUNT_TYPE.EXPENSE,
        subtype: 'Office',
        status: CONST.RILLET_ACCOUNT_STATUS.ACTIVE,
    },
];

const DUALENTRY_ACCOUNTS = [
    {id: 'de-1', number: '2100', name: 'Amex Payable', accountType: CONST.DUALENTRY_ACCOUNT_TYPE.CREDIT_CARD, isActive: true},
    {id: 'de-2', number: '2200', name: 'Visa Payable', accountType: CONST.DUALENTRY_ACCOUNT_TYPE.CREDIT_CARD, isActive: true},
    {id: 'de-3', number: '2300', name: 'Retired Card', accountType: CONST.DUALENTRY_ACCOUNT_TYPE.CREDIT_CARD, isActive: false},
    {id: 'de-4', number: '6000', name: 'Office Expense', accountType: CONST.DUALENTRY_ACCOUNT_TYPE.EXPENSE, isActive: true},
];

function createBasePolicy(connections: PartialDeep<Policy['connections'], {recurseIntoArrays: true}>): Policy {
    return createMock<Policy>({
        id: MOCK_POLICY_ID,
        name: 'Test Policy',
        type: CONST.POLICY.TYPE.TEAM,
        role: CONST.POLICY.ROLE.ADMIN,
        owner: 'test@export.com',
        ownerAccountID: 1,
        outputCurrency: 'USD',
        connections,
    });
}

/**
 * Builds a card carrying a single export NVP, so one helper covers every integration's NVP key. Passing `undefined`
 * leaves the NVP off entirely, which is what an unconfigured card looks like.
 */
function createCardWithExportNVP(nvpKey: ValueOf<typeof CONST.COMPANY_CARDS.EXPORT_CARD_TYPES>, nvpValue?: string, bank?: Card['bank']): Card {
    const nameValuePairs: Partial<NonNullable<Card['nameValuePairs']>> = {};
    if (nvpValue !== undefined) {
        nameValuePairs[nvpKey] = nvpValue;
    }

    return createMock<Card>({
        cardID: 2002,
        state: CONST.EXPENSIFY_CARD.STATE.OPEN,
        bank: bank ?? CONST.COMPANY_CARD.FEED_BANK_NAME.VISA,
        domainName: 'test.exfy',
        fraud: 'none',
        lastUpdated: '',
        nameValuePairs,
    });
}

describe('getExportMenuItem - QBO', () => {
    function createQBOPolicy(nonReimbursableExpensesExportDestination: QBONonReimbursableExportAccountType, reimbursableExpensesExportDestination?: QBOReimbursableExportAccountType) {
        return createBasePolicy({
            quickbooksOnline: {
                config: {
                    nonReimbursableExpensesExportDestination,
                    reimbursableExpensesExportDestination,
                    nonReimbursableExpensesAccount: {id: 'qbo-cc-2', name: 'Visa Platinum', currency: 'USD'},
                },
                data: {
                    creditCards: QBO_CREDIT_CARDS,
                    bankAccounts: QBO_BANK_ACCOUNTS,
                },
            },
        });
    }

    it('resolves a credit card export against the credit card list', () => {
        const policy = createQBOPolicy(CONST.QUICKBOOKS_NON_REIMBURSABLE_EXPORT_ACCOUNT_TYPE.CREDIT_CARD);
        const card = createCardWithExportNVP(CONST.COMPANY_CARDS.EXPORT_CARD_TYPES.NVP_QUICKBOOKS_ONLINE_EXPORT_ACCOUNT, 'qbo-cc-1');

        const result = getExportMenuItem(CONST.POLICY.CONNECTIONS.NAME.QBO, MOCK_POLICY_ID, translate, themeStyles, policy, card);

        expect(result?.title).toBe('Amex Corporate');
        expect(result?.shouldShowMenuItem).toBe(true);
        expect(result?.exportType).toBe(CONST.COMPANY_CARDS.EXPORT_CARD_TYPES.NVP_QUICKBOOKS_ONLINE_EXPORT_ACCOUNT);
        expect(result?.exportPageLink).toBe(createDynamicRoute(DYNAMIC_ROUTES.POLICY_ACCOUNTING_QUICKBOOKS_ONLINE_EXPORT.path, basePath));
        expect(result?.data).toHaveLength(QBO_CREDIT_CARDS.length + 1);

        const selectedOption = result?.data?.find((item) => item.isSelected);
        expect(selectedOption?.value).toBe('qbo-cc-1');
        expect(selectedOption?.text).toBe('Amex Corporate');
        expect(selectedOption?.keyForList).toBe('qbo-cc-1');
    });

    it('resolves a debit card export against the bank account list and its own NVP', () => {
        const policy = createQBOPolicy(CONST.QUICKBOOKS_NON_REIMBURSABLE_EXPORT_ACCOUNT_TYPE.DEBIT_CARD);
        const card = createCardWithExportNVP(CONST.COMPANY_CARDS.EXPORT_CARD_TYPES.NVP_QUICKBOOKS_ONLINE_EXPORT_ACCOUNT_DEBIT, 'qbo-bank-2');

        const result = getExportMenuItem(CONST.POLICY.CONNECTIONS.NAME.QBO, MOCK_POLICY_ID, translate, themeStyles, policy, card);

        expect(result?.title).toBe('Savings 5678');
        expect(result?.exportType).toBe(CONST.COMPANY_CARDS.EXPORT_CARD_TYPES.NVP_QUICKBOOKS_ONLINE_EXPORT_ACCOUNT_DEBIT);
        expect(result?.data).toHaveLength(QBO_BANK_ACCOUNTS.length + 1);
    });

    it('hides the menu item for a vendor bill export', () => {
        const policy = createQBOPolicy(CONST.QUICKBOOKS_NON_REIMBURSABLE_EXPORT_ACCOUNT_TYPE.VENDOR_BILL);
        const card = createCardWithExportNVP(CONST.COMPANY_CARDS.EXPORT_CARD_TYPES.NVP_QUICKBOOKS_ONLINE_EXPORT_ACCOUNT, 'qbo-cc-1');

        const result = getExportMenuItem(CONST.POLICY.CONNECTIONS.NAME.QBO, MOCK_POLICY_ID, translate, themeStyles, policy, card);

        expect(result?.shouldShowMenuItem).toBe(false);
    });

    it.each([CONST.QUICKBOOKS_REIMBURSABLE_ACCOUNT_TYPE.JOURNAL_ENTRY, CONST.QUICKBOOKS_REIMBURSABLE_ACCOUNT_TYPE.CHECK])(
        'labels the default option as an account for a %s reimbursable export',
        (reimbursableExpensesExportDestination) => {
            const policy = createBasePolicy({
                quickbooksOnline: {
                    config: {reimbursableExpensesExportDestination},
                    data: {creditCards: QBO_CREDIT_CARDS},
                },
            });
            const card = createCardWithExportNVP(CONST.COMPANY_CARDS.EXPORT_CARD_TYPES.NVP_QUICKBOOKS_ONLINE_EXPORT_ACCOUNT);

            const result = getExportMenuItem(CONST.POLICY.CONNECTIONS.NAME.QBO, MOCK_POLICY_ID, translate, themeStyles, policy, card);

            expect(result?.title).toBe(translateLocal('workspace.accounting.defaultAccount'));
        },
    );

    it('returns no options for an unrecognized export destination', () => {
        const policy = createBasePolicy({
            quickbooksOnline: {
                data: {creditCards: QBO_CREDIT_CARDS},
            },
        });
        const card = createCardWithExportNVP(CONST.COMPANY_CARDS.EXPORT_CARD_TYPES.NVP_QUICKBOOKS_ONLINE_EXPORT_ACCOUNT);

        const result = getExportMenuItem(CONST.POLICY.CONNECTIONS.NAME.QBO, MOCK_POLICY_ID, translate, themeStyles, policy, card);

        expect(result?.shouldShowMenuItem).toBe(false);
        expect(result?.data).toEqual([]);
    });
});

describe('getExportMenuItem - Xero', () => {
    function createXeroPolicy(nonReimbursableAccount: string) {
        return createBasePolicy({
            xero: {
                config: {export: {nonReimbursableAccount}},
                data: {bankAccounts: XERO_BANK_ACCOUNTS},
            },
        });
    }

    it('resolves the bank account named by the NVP and keys options by id', () => {
        const policy = createXeroPolicy('xero-bank-1');
        const card = createCardWithExportNVP(CONST.COMPANY_CARDS.EXPORT_CARD_TYPES.NVP_XERO_EXPORT_BANK_ACCOUNT, 'xero-bank-2');

        const result = getExportMenuItem(CONST.POLICY.CONNECTIONS.NAME.XERO, MOCK_POLICY_ID, translate, themeStyles, policy, card);

        expect(result?.title).toBe('Petty Cash');
        expect(result?.shouldShowMenuItem).toBe(true);
        expect(result?.exportType).toBe(CONST.COMPANY_CARDS.EXPORT_CARD_TYPES.NVP_XERO_EXPORT_BANK_ACCOUNT);
        expect(result?.data).toHaveLength(XERO_BANK_ACCOUNTS.length + 1);

        const selectedOption = result?.data?.find((item) => item.isSelected);
        expect(selectedOption?.value).toBe('xero-bank-2');
        expect(selectedOption?.keyForList).toBe('xero-bank-2');
    });

    it.each([undefined, CONST.COMPANY_CARDS.DEFAULT_EXPORT_TYPE])('shows the default account label when the NVP is %s', (nvpValue) => {
        const policy = createXeroPolicy('xero-bank-1');
        const card = createCardWithExportNVP(CONST.COMPANY_CARDS.EXPORT_CARD_TYPES.NVP_XERO_EXPORT_BANK_ACCOUNT, nvpValue);

        const result = getExportMenuItem(CONST.POLICY.CONNECTIONS.NAME.XERO, MOCK_POLICY_ID, translate, themeStyles, policy, card);

        expect(result?.title).toBe(translateLocal('workspace.accounting.defaultAccount'));
    });

    it('hides the menu item when the workspace has no non-reimbursable account', () => {
        const policy = createXeroPolicy('');
        const card = createCardWithExportNVP(CONST.COMPANY_CARDS.EXPORT_CARD_TYPES.NVP_XERO_EXPORT_BANK_ACCOUNT, 'xero-bank-2');

        const result = getExportMenuItem(CONST.POLICY.CONNECTIONS.NAME.XERO, MOCK_POLICY_ID, translate, themeStyles, policy, card);

        expect(result?.shouldShowMenuItem).toBe(false);
    });
});

describe('getExportMenuItem - NetSuite', () => {
    function createNetSuitePolicy(nonreimbursableExpensesExportDestination: ValueOf<typeof CONST.NETSUITE_EXPORT_DESTINATION>) {
        return createBasePolicy({
            netsuite: {
                options: {
                    config: {
                        nonreimbursableExpensesExportDestination,
                        defaultVendor: 'ns-vendor-1',
                        payableAcct: 'ns-payable-1',
                    },
                    data: {
                        vendors: NETSUITE_VENDORS,
                        payableList: NETSUITE_PAYABLE_ACCOUNTS,
                    },
                },
            },
        });
    }

    it('resolves a vendor bill export against the vendor list', () => {
        const policy = createNetSuitePolicy(CONST.NETSUITE_EXPORT_DESTINATION.VENDOR_BILL);
        const card = createCardWithExportNVP(CONST.COMPANY_CARDS.EXPORT_CARD_TYPES.NVP_NETSUITE_EXPORT_VENDOR, 'ns-vendor-2');

        const result = getExportMenuItem(CONST.POLICY.CONNECTIONS.NAME.NETSUITE, MOCK_POLICY_ID, translate, themeStyles, policy, card);

        expect(result?.title).toBe('Globex Rentals');
        expect(result?.shouldShowMenuItem).toBe(true);
        expect(result?.exportType).toBe(CONST.COMPANY_CARDS.EXPORT_CARD_TYPES.NVP_NETSUITE_EXPORT_VENDOR);
        expect(result?.exportPageLink).toBe(createDynamicRoute(DYNAMIC_ROUTES.POLICY_ACCOUNTING_NETSUITE_EXPORT.path, basePath));
        expect(result?.data).toHaveLength(NETSUITE_VENDORS.length + 1);
    });

    it('shows the default vendor label for a vendor bill export with no NVP', () => {
        const policy = createNetSuitePolicy(CONST.NETSUITE_EXPORT_DESTINATION.VENDOR_BILL);
        const card = createCardWithExportNVP(CONST.COMPANY_CARDS.EXPORT_CARD_TYPES.NVP_NETSUITE_EXPORT_VENDOR);

        const result = getExportMenuItem(CONST.POLICY.CONNECTIONS.NAME.NETSUITE, MOCK_POLICY_ID, translate, themeStyles, policy, card);

        expect(result?.title).toBe(translateLocal('workspace.accounting.defaultVendor'));
    });

    it('resolves a journal entry export against the payable account list', () => {
        const policy = createNetSuitePolicy(CONST.NETSUITE_EXPORT_DESTINATION.JOURNAL_ENTRY);
        const card = createCardWithExportNVP(CONST.COMPANY_CARDS.EXPORT_CARD_TYPES.NVP_NETSUITE_EXPORT_ACCOUNT, 'ns-payable-2');

        const result = getExportMenuItem(CONST.POLICY.CONNECTIONS.NAME.NETSUITE, MOCK_POLICY_ID, translate, themeStyles, policy, card);

        expect(result?.title).toBe('Corporate Card Payable');
        expect(result?.exportType).toBe(CONST.COMPANY_CARDS.EXPORT_CARD_TYPES.NVP_NETSUITE_EXPORT_ACCOUNT);
        expect(result?.data).toHaveLength(NETSUITE_PAYABLE_ACCOUNTS.length + 1);
    });

    it('hides the menu item for an expense report export', () => {
        const policy = createNetSuitePolicy(CONST.NETSUITE_EXPORT_DESTINATION.EXPENSE_REPORT);
        const card = createCardWithExportNVP(CONST.COMPANY_CARDS.EXPORT_CARD_TYPES.NVP_NETSUITE_EXPORT_VENDOR, 'ns-vendor-2');

        const result = getExportMenuItem(CONST.POLICY.CONNECTIONS.NAME.NETSUITE, MOCK_POLICY_ID, translate, themeStyles, policy, card);

        expect(result?.shouldShowMenuItem).toBe(false);
        expect(result?.data).toEqual([]);
    });

    it('resolves a credit card charge export against credit card accounts only', () => {
        // Given a NetSuite policy exporting company card expenses as credit card charges, with payable accounts that include credit card accounts and a card exporting to a credit card account
        const policy = createBasePolicy({
            netsuite: {
                options: {
                    config: {
                        nonreimbursableExpensesExportDestination: CONST.NETSUITE_EXPORT_DESTINATION.CREDIT_CARD_CHARGE,
                        creditCardAccount: 'ns-cc-1',
                    },
                    data: {
                        vendors: NETSUITE_VENDORS,
                        payableList: [
                            ...NETSUITE_PAYABLE_ACCOUNTS,
                            {id: 'ns-cc-1', name: 'Corporate Card', type: CONST.NETSUITE_ACCOUNT_TYPE.CREDIT_CARD},
                            {id: 'ns-cc-2', name: 'Team Card', type: CONST.NETSUITE_ACCOUNT_TYPE.CREDIT_CARD},
                        ],
                    },
                },
            },
        });
        const card = createCardWithExportNVP(CONST.COMPANY_CARDS.EXPORT_CARD_TYPES.NVP_NETSUITE_EXPORT_CREDIT_CARD_ACCOUNT, 'ns-cc-2');

        // When the company card export menu item is resolved
        const result = getExportMenuItem(CONST.POLICY.CONNECTIONS.NAME.NETSUITE, MOCK_POLICY_ID, translate, themeStyles, policy, card);

        // Then the card resolves against credit card accounts only, so the menu shows the matching credit card account and offers every credit card account instead of the full payable list
        expect(result?.shouldShowMenuItem).toBe(true);
        expect(result?.exportType).toBe(CONST.COMPANY_CARDS.EXPORT_CARD_TYPES.NVP_NETSUITE_EXPORT_CREDIT_CARD_ACCOUNT);
        expect(result?.title).toBe('Team Card');
        expect(result?.data).toHaveLength(3);
    });
});

describe('getExportMenuItem - Sage Intacct', () => {
    it("titles a vendor bill export from the vendor's value rather than its name", () => {
        const policy = createBasePolicy({
            intacct: {
                config: {
                    export: {
                        nonReimbursable: CONST.SAGE_INTACCT_NON_REIMBURSABLE_EXPENSE_TYPE.VENDOR_BILL,
                        nonReimbursableVendor: 'intacct-vendor-1',
                    },
                },
                data: {vendors: INTACCT_VENDORS},
            },
        });
        const card = createCardWithExportNVP(CONST.COMPANY_CARDS.EXPORT_CARD_TYPES.NVP_INTACCT_EXPORT_VENDOR, 'intacct-vendor-2');

        const result = getExportMenuItem(CONST.POLICY.CONNECTIONS.NAME.SAGE_INTACCT, MOCK_POLICY_ID, translate, themeStyles, policy, card);

        expect(result?.title).toBe('Umbrella Vendor');
        expect(result?.shouldShowMenuItem).toBe(true);
        expect(result?.exportType).toBe(CONST.COMPANY_CARDS.EXPORT_CARD_TYPES.NVP_INTACCT_EXPORT_VENDOR);
        expect(result?.exportPageLink).toBe(createDynamicRoute(DYNAMIC_ROUTES.POLICY_ACCOUNTING_SAGE_INTACCT_EXPORT.path, basePath));
        expect(result?.data).toHaveLength(INTACCT_VENDORS.length + 1);

        const selectedOption = result?.data?.find((item) => item.isSelected);
        expect(selectedOption?.value).toBe('intacct-vendor-2');
        expect(selectedOption?.text).toBe('Umbrella Vendor');
    });

    it('falls back to the reimbursable export type when no non-reimbursable one is set', () => {
        const policy = createBasePolicy({
            intacct: {
                config: {
                    export: {
                        reimbursable: CONST.SAGE_INTACCT_REIMBURSABLE_EXPENSE_TYPE.VENDOR_BILL,
                        reimbursableExpenseReportDefaultVendor: 'intacct-vendor-1',
                    },
                },
                data: {vendors: INTACCT_VENDORS},
            },
        });
        const card = createCardWithExportNVP(CONST.COMPANY_CARDS.EXPORT_CARD_TYPES.NVP_INTACCT_EXPORT_VENDOR, 'intacct-vendor-1');

        const result = getExportMenuItem(CONST.POLICY.CONNECTIONS.NAME.SAGE_INTACCT, MOCK_POLICY_ID, translate, themeStyles, policy, card);

        expect(result?.title).toBe('Acme Vendor');
        expect(result?.shouldShowMenuItem).toBe(true);
    });

    it("titles a credit card charge export from the card's name", () => {
        const policy = createBasePolicy({
            intacct: {
                config: {
                    export: {
                        nonReimbursable: CONST.SAGE_INTACCT_NON_REIMBURSABLE_EXPENSE_TYPE.CREDIT_CARD_CHARGE,
                        nonReimbursableAccount: 'intacct-card-1',
                    },
                },
                data: {vendors: INTACCT_VENDORS, creditCards: INTACCT_CREDIT_CARDS},
            },
        });
        const card = createCardWithExportNVP(CONST.COMPANY_CARDS.EXPORT_CARD_TYPES.NVP_INTACCT_EXPORT_CHARGE_CARD, 'intacct-card-2');

        const result = getExportMenuItem(CONST.POLICY.CONNECTIONS.NAME.SAGE_INTACCT, MOCK_POLICY_ID, translate, themeStyles, policy, card);

        expect(result?.title).toBe('Intacct Visa');
        expect(result?.exportType).toBe(CONST.COMPANY_CARDS.EXPORT_CARD_TYPES.NVP_INTACCT_EXPORT_CHARGE_CARD);
        expect(result?.data).toHaveLength(INTACCT_CREDIT_CARDS.length + 1);
    });

    it('hides the menu item for an expense report export', () => {
        const policy = createBasePolicy({
            intacct: {
                config: {export: {reimbursable: CONST.SAGE_INTACCT_REIMBURSABLE_EXPENSE_TYPE.EXPENSE_REPORT}},
                data: {vendors: INTACCT_VENDORS},
            },
        });
        const card = createCardWithExportNVP(CONST.COMPANY_CARDS.EXPORT_CARD_TYPES.NVP_INTACCT_EXPORT_VENDOR);

        const result = getExportMenuItem(CONST.POLICY.CONNECTIONS.NAME.SAGE_INTACCT, MOCK_POLICY_ID, translate, themeStyles, policy, card);

        expect(result?.shouldShowMenuItem).toBe(false);
        expect(result?.data).toEqual([]);
    });
});

describe('getExportMenuItem - Rillet', () => {
    const exportsTo = translateLocal('common.exportsTo');
    const defaultSuffix = translateLocal('common.default').toLocaleLowerCase();

    function createRilletPolicy(exportOverrides?: {exportToMultipleAccounts?: boolean; cardProgramAccounts?: Record<string, string>}) {
        return createBasePolicy({
            rillet: {
                config: {
                    export: {
                        exportToMultipleAccounts: exportOverrides?.exportToMultipleAccounts ?? true,
                        reimbursable: CONST.RILLET_EXPORT_REIMBURSABLE.VENDOR_BILL,
                        nonReimbursable: CONST.RILLET_EXPORT_NON_REIMBURSABLE.CREDIT_CARD_CHARGE,
                        creditCardAccountCode: '2100',
                        cardProgramAccounts: exportOverrides?.cardProgramAccounts,
                    },
                },
                data: {accounts: RILLET_ACCOUNTS},
            },
        });
    }

    it('marks the workspace program account as the default in the title', () => {
        const policy = createRilletPolicy();
        const card = createCardWithExportNVP(CONST.COMPANY_CARDS.EXPORT_CARD_TYPES.NVP_RILLET_EXPORT_ACCOUNT);

        const result = getExportMenuItem(CONST.POLICY.CONNECTIONS.NAME.RILLET, MOCK_POLICY_ID, translate, themeStyles, policy, card);

        expect(result?.title).toBe(`${exportsTo} 2100 Amex Payable (${defaultSuffix})`);
        expect(result?.shouldShowMenuItem).toBe(true);
        expect(result?.shouldHideMenuItemDescription).toBe(true);
        expect(result?.shouldShowMenuItemIcon).toBe(true);
        expect(result?.exportType).toBe(CONST.COMPANY_CARDS.EXPORT_CARD_TYPES.NVP_RILLET_EXPORT_ACCOUNT);
    });

    it('drops the default suffix when the card names its own account', () => {
        const policy = createRilletPolicy();
        const card = createCardWithExportNVP(CONST.COMPANY_CARDS.EXPORT_CARD_TYPES.NVP_RILLET_EXPORT_ACCOUNT, 'rillet-2');

        const result = getExportMenuItem(CONST.POLICY.CONNECTIONS.NAME.RILLET, MOCK_POLICY_ID, translate, themeStyles, policy, card);

        expect(result?.title).toBe(`${exportsTo} 2200 Visa Payable`);
    });

    it("uses the card feed's program account override", () => {
        const policy = createRilletPolicy({cardProgramAccounts: {[CONST.COMPANY_CARD.FEED_BANK_NAME.VISA]: '2200'}});
        const card = createCardWithExportNVP(CONST.COMPANY_CARDS.EXPORT_CARD_TYPES.NVP_RILLET_EXPORT_ACCOUNT, undefined, CONST.COMPANY_CARD.FEED_BANK_NAME.VISA);

        const result = getExportMenuItem(CONST.POLICY.CONNECTIONS.NAME.RILLET, MOCK_POLICY_ID, translate, themeStyles, policy, card);

        expect(result?.title).toBe(`${exportsTo} 2200 Visa Payable (${defaultSuffix})`);

        const defaultOption = result?.data?.at(0);
        expect(defaultOption?.keyForList).toBe('rillet-2');
        expect(defaultOption?.value).toBe('');
        expect(defaultOption?.text).toBe(`${translateLocal('common.default')} - 2200 Visa Payable`);
    });

    it('offers only active credit card accounts while still resolving an inactive one as the title', () => {
        const policy = createRilletPolicy();
        const card = createCardWithExportNVP(CONST.COMPANY_CARDS.EXPORT_CARD_TYPES.NVP_RILLET_EXPORT_ACCOUNT, 'rillet-3');

        const result = getExportMenuItem(CONST.POLICY.CONNECTIONS.NAME.RILLET, MOCK_POLICY_ID, translate, themeStyles, policy, card);

        expect(result?.title).toBe(`${exportsTo} 2300 Retired Card`);
        expect(result?.data?.map((item) => item.keyForList)).toEqual(['rillet-1', 'rillet-2']);
    });

    it('hides the menu item when the workspace does not export to multiple accounts', () => {
        const policy = createRilletPolicy({exportToMultipleAccounts: false});
        const card = createCardWithExportNVP(CONST.COMPANY_CARDS.EXPORT_CARD_TYPES.NVP_RILLET_EXPORT_ACCOUNT);

        const result = getExportMenuItem(CONST.POLICY.CONNECTIONS.NAME.RILLET, MOCK_POLICY_ID, translate, themeStyles, policy, card);

        expect(result?.shouldShowMenuItem).toBeFalsy();
    });
});

describe('getExportMenuItem - DualEntry', () => {
    const exportsTo = translateLocal('common.exportsTo');
    const defaultSuffix = translateLocal('common.default').toLocaleLowerCase();

    function createDualEntryPolicy(exportOverrides?: {exportToMultipleAccounts?: boolean; cardProgramAccounts?: Record<string, string>}) {
        return createBasePolicy({
            dualEntry: {
                config: {
                    export: {
                        exportToMultipleAccounts: exportOverrides?.exportToMultipleAccounts ?? true,
                        reimbursable: CONST.DUALENTRY_EXPORT_REIMBURSABLE.VENDOR_BILL,
                        nonReimbursable: CONST.DUALENTRY_EXPORT_NON_REIMBURSABLE.DIRECT_EXPENSE,
                        creditCardAccountID: 'de-1',
                        cardProgramAccounts: exportOverrides?.cardProgramAccounts,
                    },
                },
                data: {accounts: DUALENTRY_ACCOUNTS},
            },
        });
    }

    it('prefixes the title with the account id and marks the workspace default', () => {
        const policy = createDualEntryPolicy();
        const card = createCardWithExportNVP(CONST.COMPANY_CARDS.EXPORT_CARD_TYPES.NVP_DUALENTRY_EXPORT_ACCOUNT);

        const result = getExportMenuItem(CONST.POLICY.CONNECTIONS.NAME.DUALENTRY, MOCK_POLICY_ID, translate, themeStyles, policy, card);

        expect(result?.title).toBe(`${exportsTo} de-1 Amex Payable (${defaultSuffix})`);
        expect(result?.shouldShowMenuItem).toBe(true);
        expect(result?.exportType).toBe(CONST.COMPANY_CARDS.EXPORT_CARD_TYPES.NVP_DUALENTRY_EXPORT_ACCOUNT);
    });

    it("matches the program account by id and uses the card feed's override", () => {
        const policy = createDualEntryPolicy({cardProgramAccounts: {[CONST.COMPANY_CARD.FEED_BANK_NAME.VISA]: 'de-2'}});
        const card = createCardWithExportNVP(CONST.COMPANY_CARDS.EXPORT_CARD_TYPES.NVP_DUALENTRY_EXPORT_ACCOUNT, undefined, CONST.COMPANY_CARD.FEED_BANK_NAME.VISA);

        const result = getExportMenuItem(CONST.POLICY.CONNECTIONS.NAME.DUALENTRY, MOCK_POLICY_ID, translate, themeStyles, policy, card);

        expect(result?.title).toBe(`${exportsTo} de-2 Visa Payable (${defaultSuffix})`);
    });

    it('offers only active credit card and bank accounts', () => {
        const policy = createDualEntryPolicy();
        const card = createCardWithExportNVP(CONST.COMPANY_CARDS.EXPORT_CARD_TYPES.NVP_DUALENTRY_EXPORT_ACCOUNT, 'de-2');

        const result = getExportMenuItem(CONST.POLICY.CONNECTIONS.NAME.DUALENTRY, MOCK_POLICY_ID, translate, themeStyles, policy, card);

        expect(result?.title).toBe(`${exportsTo} de-2 Visa Payable`);
        expect(result?.data?.map((item) => item.keyForList)).toEqual(['de-1', 'de-2']);
    });

    it('hides the menu item when the workspace does not export to multiple accounts', () => {
        const policy = createDualEntryPolicy({exportToMultipleAccounts: false});
        const card = createCardWithExportNVP(CONST.COMPANY_CARDS.EXPORT_CARD_TYPES.NVP_DUALENTRY_EXPORT_ACCOUNT);

        const result = getExportMenuItem(CONST.POLICY.CONNECTIONS.NAME.DUALENTRY, MOCK_POLICY_ID, translate, themeStyles, policy, card);

        expect(result?.shouldShowMenuItem).toBeFalsy();
    });
});

describe('getExportMenuItem - Zoho Books', () => {
    const exportsTo = translateLocal('common.exportsTo');
    const defaultSuffix = translateLocal('common.default').toLocaleLowerCase();

    function createZohoBooksPolicy(exportOverrides?: {exportToMultipleAccounts?: boolean; cardProgramAccounts?: Record<string, string>}) {
        return createBasePolicy({
            zohoBooks: {
                config: {
                    export: {
                        exportToMultipleAccounts: exportOverrides?.exportToMultipleAccounts ?? true,
                        reimbursable: CONST.ZOHO_BOOKS_EXPORT_REIMBURSABLE.VENDOR_BILL,
                        nonReimbursable: CONST.ZOHO_BOOKS_EXPORT_NON_REIMBURSABLE.EXPENSE,
                        creditCardAccountID: 'zb-1',
                        cardProgramAccounts: exportOverrides?.cardProgramAccounts,
                    },
                },
                data: {
                    bankAccounts: [
                        {id: 'zb-1', name: 'Amex Card', accountType: CONST.ZOHO_BOOKS_ACCOUNT_TYPE.CREDIT_CARD, isActive: true},
                        {id: 'zb-2', name: 'Operating Checking', accountType: CONST.ZOHO_BOOKS_ACCOUNT_TYPE.BANK, isActive: true},
                        {id: 'zb-3', name: 'Closed Checking', accountType: CONST.ZOHO_BOOKS_ACCOUNT_TYPE.BANK, isActive: false},
                        {id: 'zb-4', name: 'Petty Cash', accountType: CONST.ZOHO_BOOKS_ACCOUNT_TYPE.CASH, isActive: true},
                    ],
                },
            },
        });
    }

    it('titles the card with the account name and marks the workspace default', () => {
        // Given a workspace exporting to multiple accounts, and a card with no account of its own
        const policy = createZohoBooksPolicy();
        const card = createCardWithExportNVP(CONST.COMPANY_CARDS.EXPORT_CARD_TYPES.NVP_ZOHO_BOOKS_EXPORT_ACCOUNT);

        // When the card's export menu item is resolved
        const result = getExportMenuItem(CONST.POLICY.CONNECTIONS.NAME.ZOHO_BOOKS, MOCK_POLICY_ID, translate, themeStyles, policy, card);

        // Then it shows the workspace account by name only, because Zoho Books accounts have no number, and marks it as the default
        expect(result?.title).toBe(`${exportsTo} Amex Card (${defaultSuffix})`);
        expect(result?.shouldShowMenuItem).toBe(true);
        expect(result?.exportType).toBe(CONST.COMPANY_CARDS.EXPORT_CARD_TYPES.NVP_ZOHO_BOOKS_EXPORT_ACCOUNT);
    });

    it("uses the card feed's account when the feed overrides the workspace account", () => {
        // Given the card's feed exports to its own account
        const policy = createZohoBooksPolicy({cardProgramAccounts: {[CONST.COMPANY_CARD.FEED_BANK_NAME.VISA]: 'zb-2'}});
        const card = createCardWithExportNVP(CONST.COMPANY_CARDS.EXPORT_CARD_TYPES.NVP_ZOHO_BOOKS_EXPORT_ACCOUNT, undefined, CONST.COMPANY_CARD.FEED_BANK_NAME.VISA);

        // When the card's export menu item is resolved
        const result = getExportMenuItem(CONST.POLICY.CONNECTIONS.NAME.ZOHO_BOOKS, MOCK_POLICY_ID, translate, themeStyles, policy, card);

        // Then the card follows its feed's account, which is the card's default
        expect(result?.title).toBe(`${exportsTo} Operating Checking (${defaultSuffix})`);
    });

    it('offers only active bank and credit card accounts and drops the default marker for a card with its own account', () => {
        // Given a card that exports to its own account, in a workspace that also has an inactive bank account and a cash account
        const policy = createZohoBooksPolicy();
        const card = createCardWithExportNVP(CONST.COMPANY_CARDS.EXPORT_CARD_TYPES.NVP_ZOHO_BOOKS_EXPORT_ACCOUNT, 'zb-2');

        // When the card's export menu item is resolved
        const result = getExportMenuItem(CONST.POLICY.CONNECTIONS.NAME.ZOHO_BOOKS, MOCK_POLICY_ID, translate, themeStyles, policy, card);

        // Then the title has no default marker, and only the active bank and credit card accounts are offered, because saving rejects the others
        expect(result?.title).toBe(`${exportsTo} Operating Checking`);
        expect(result?.data?.map((item) => item.keyForList)).toEqual(['zb-1', 'zb-2']);
    });

    it('still titles a card with its saved account after that account becomes inactive', () => {
        // Given a card whose own account was deactivated in Zoho Books
        const policy = createZohoBooksPolicy();
        const card = createCardWithExportNVP(CONST.COMPANY_CARDS.EXPORT_CARD_TYPES.NVP_ZOHO_BOOKS_EXPORT_ACCOUNT, 'zb-3');

        // When the card's export menu item is resolved
        const result = getExportMenuItem(CONST.POLICY.CONNECTIONS.NAME.ZOHO_BOOKS, MOCK_POLICY_ID, translate, themeStyles, policy, card);

        // Then the title still names the saved account so the admin can see what's set, while the picker leaves it out
        expect(result?.title).toBe(`${exportsTo} Closed Checking`);
        expect(result?.data?.map((item) => item.keyForList)).not.toContain('zb-3');
    });

    it('hides the menu item when the workspace does not export to multiple accounts', () => {
        // Given a workspace with exporting to multiple accounts turned off
        const policy = createZohoBooksPolicy({exportToMultipleAccounts: false});
        const card = createCardWithExportNVP(CONST.COMPANY_CARDS.EXPORT_CARD_TYPES.NVP_ZOHO_BOOKS_EXPORT_ACCOUNT);

        // When the card's export menu item is resolved
        const result = getExportMenuItem(CONST.POLICY.CONNECTIONS.NAME.ZOHO_BOOKS, MOCK_POLICY_ID, translate, themeStyles, policy, card);

        // Then the card has no per-card account to pick
        expect(result?.shouldShowMenuItem).toBeFalsy();
    });
});

describe('getExportMenuItem - Odoo', () => {
    const exportsTo = translateLocal('common.exportsTo');
    const defaultSuffix = translateLocal('common.default').toLocaleLowerCase();

    function createOdooAccount(id: string, code: string, name: string, type: string, isReconcilable = false) {
        return {id, code, name, displayName: `${code} ${name}`, type, isReconcilable};
    }

    function createOdooPolicy(exportOverrides?: {exportToMultipleAccounts?: boolean; cardProgramAccounts?: Record<string, string>}) {
        return createBasePolicy({
            odoo: {
                config: {
                    export: {
                        exportToMultipleAccounts: exportOverrides?.exportToMultipleAccounts ?? true,
                        creditCardAccountID: 'odoo-1',
                        cardProgramAccounts: exportOverrides?.cardProgramAccounts,
                    },
                },
                data: {
                    accounts: [
                        createOdooAccount('odoo-1', '201', 'Amex Card', CONST.ODOO_ACCOUNT_TYPE.CREDIT_CARD),
                        createOdooAccount('odoo-2', '101', 'Operating Bank', CONST.ODOO_ACCOUNT_TYPE.BANK_AND_CASH),
                        createOdooAccount('odoo-3', '210', 'Card Clearing', CONST.ODOO_ACCOUNT_TYPE.CURRENT_LIABILITIES, true),
                        createOdooAccount('odoo-4', '220', 'Accrued Payroll', CONST.ODOO_ACCOUNT_TYPE.CURRENT_LIABILITIES),
                        createOdooAccount('odoo-5', '600', 'Office Supplies', 'expense'),
                    ],
                },
            },
        });
    }

    it('titles the card with the account display name and marks the workspace default', () => {
        // Given a workspace exporting to multiple accounts, and a card with no account of its own
        const policy = createOdooPolicy();
        const card = createCardWithExportNVP(CONST.COMPANY_CARDS.EXPORT_CARD_TYPES.NVP_ODOO_EXPORT_ACCOUNT);

        // When the card's export menu item is resolved
        const result = getExportMenuItem(CONST.POLICY.CONNECTIONS.NAME.ODOO, MOCK_POLICY_ID, translate, themeStyles, policy, card);

        // Then it shows the company card account with its code, as Odoo shows it, and marks it as the default
        expect(result?.title).toBe(`${exportsTo} 201 Amex Card (${defaultSuffix})`);
        expect(result?.shouldShowMenuItem).toBe(true);
        expect(result?.exportType).toBe(CONST.COMPANY_CARDS.EXPORT_CARD_TYPES.NVP_ODOO_EXPORT_ACCOUNT);
    });

    it("uses the card feed's account when the feed overrides the workspace account", () => {
        // Given the card's feed exports to its own account
        const policy = createOdooPolicy({cardProgramAccounts: {[CONST.COMPANY_CARD.FEED_BANK_NAME.VISA]: 'odoo-2'}});
        const card = createCardWithExportNVP(CONST.COMPANY_CARDS.EXPORT_CARD_TYPES.NVP_ODOO_EXPORT_ACCOUNT, undefined, CONST.COMPANY_CARD.FEED_BANK_NAME.VISA);

        // When the card's export menu item is resolved
        const result = getExportMenuItem(CONST.POLICY.CONNECTIONS.NAME.ODOO, MOCK_POLICY_ID, translate, themeStyles, policy, card);

        // Then the card follows its feed's account, which is the card's default
        expect(result?.title).toBe(`${exportsTo} 101 Operating Bank (${defaultSuffix})`);
    });

    it('offers the same accounts as the company card account picker and drops the default marker for a card with its own account', () => {
        // Given a card that exports to its own account, in a workspace that also has a non-reconcilable liability and an expense account
        const policy = createOdooPolicy();
        const card = createCardWithExportNVP(CONST.COMPANY_CARDS.EXPORT_CARD_TYPES.NVP_ODOO_EXPORT_ACCOUNT, 'odoo-3');

        // When the card's export menu item is resolved
        const result = getExportMenuItem(CONST.POLICY.CONNECTIONS.NAME.ODOO, MOCK_POLICY_ID, translate, themeStyles, policy, card);

        // Then the title has no default marker, and only credit card, bank and cash, and reconcilable current liability accounts are offered,
        // because a company card journal entry can only credit those
        expect(result?.title).toBe(`${exportsTo} 210 Card Clearing`);
        expect(result?.data?.map((item) => item.keyForList)).toEqual(['odoo-1', 'odoo-2', 'odoo-3']);
    });

    it('hides the menu item when the workspace does not export to multiple accounts', () => {
        // Given a workspace with exporting to multiple accounts turned off
        const policy = createOdooPolicy({exportToMultipleAccounts: false});
        const card = createCardWithExportNVP(CONST.COMPANY_CARDS.EXPORT_CARD_TYPES.NVP_ODOO_EXPORT_ACCOUNT);

        // When the card's export menu item is resolved
        const result = getExportMenuItem(CONST.POLICY.CONNECTIONS.NAME.ODOO, MOCK_POLICY_ID, translate, themeStyles, policy, card);

        // Then the card has no per-card account to pick
        expect(result?.shouldShowMenuItem).toBeFalsy();
    });
});

describe('getExportMenuItem - Digits', () => {
    const exportsTo = translateLocal('common.exportsTo');
    const defaultSuffix = translateLocal('common.default').toLocaleLowerCase();

    function createDigitsPolicy(exportOverrides?: {exportToMultipleAccounts?: boolean; creditCardAccountID?: string; cardProgramAccounts?: Record<string, string>}) {
        return createBasePolicy({
            digits: {
                config: {
                    export: {
                        exportToMultipleAccounts: exportOverrides?.exportToMultipleAccounts ?? true,
                        creditCardAccountID: exportOverrides?.creditCardAccountID,
                        cardProgramAccounts: exportOverrides?.cardProgramAccounts,
                    },
                },
                data: {
                    accounts: [
                        {id: 'dg-1', name: 'Amex Card', type: 'Liabilities', subtype: CONST.DIGITS_ACCOUNT_SUBTYPE.CREDIT_CARDS, isActive: false},
                        {id: 'dg-2', name: 'Visa Card', type: 'Liabilities', subtype: CONST.DIGITS_ACCOUNT_SUBTYPE.CREDIT_CARDS, isActive: true},
                        {id: 'dg-3', name: 'Operating Checking', type: 'Assets', subtype: CONST.DIGITS_ACCOUNT_SUBTYPE.BANK_ACCOUNTS, isActive: false},
                        {id: 'dg-4', name: 'Office Supplies', type: 'Expenses', subtype: 'OperatingExpenses', isActive: true},
                    ],
                },
            },
        });
    }

    it('marks the account the exporter falls back to as the default while no company card account is saved', () => {
        // Given a workspace exporting to multiple accounts with no company card account saved, and a card with no account of its own
        const policy = createDigitsPolicy();
        const card = createCardWithExportNVP(CONST.COMPANY_CARDS.EXPORT_CARD_TYPES.NVP_DIGITS_EXPORT_ACCOUNT);

        // When the card's export menu item is resolved
        const result = getExportMenuItem(CONST.POLICY.CONNECTIONS.NAME.DIGITS, MOCK_POLICY_ID, translate, themeStyles, policy, card);

        // Then it shows the first active credit card account, because that's where the exporter sends the card's expenses
        expect(result?.title).toBe(`${exportsTo} Visa Card (${defaultSuffix})`);
        expect(result?.shouldShowMenuItem).toBe(true);
        expect(result?.exportType).toBe(CONST.COMPANY_CARDS.EXPORT_CARD_TYPES.NVP_DIGITS_EXPORT_ACCOUNT);
    });

    it('marks the saved company card account as the default once the admin picks one', () => {
        // Given a workspace whose saved company card account is an inactive one
        const policy = createDigitsPolicy({creditCardAccountID: 'dg-1'});
        const card = createCardWithExportNVP(CONST.COMPANY_CARDS.EXPORT_CARD_TYPES.NVP_DIGITS_EXPORT_ACCOUNT);

        // When the card's export menu item is resolved
        const result = getExportMenuItem(CONST.POLICY.CONNECTIONS.NAME.DIGITS, MOCK_POLICY_ID, translate, themeStyles, policy, card);

        // Then the saved account is the default, even though it's inactive, because the admin chose it
        expect(result?.title).toBe(`${exportsTo} Amex Card (${defaultSuffix})`);
    });

    it("uses the card feed's account when the feed overrides the workspace account", () => {
        // Given the card's feed exports to its own account
        const policy = createDigitsPolicy({cardProgramAccounts: {[CONST.COMPANY_CARD.FEED_BANK_NAME.VISA]: 'dg-3'}});
        const card = createCardWithExportNVP(CONST.COMPANY_CARDS.EXPORT_CARD_TYPES.NVP_DIGITS_EXPORT_ACCOUNT, undefined, CONST.COMPANY_CARD.FEED_BANK_NAME.VISA);

        // When the card's export menu item is resolved
        const result = getExportMenuItem(CONST.POLICY.CONNECTIONS.NAME.DIGITS, MOCK_POLICY_ID, translate, themeStyles, policy, card);

        // Then the card follows its feed's account, which is the card's default
        expect(result?.title).toBe(`${exportsTo} Operating Checking (${defaultSuffix})`);
    });

    it('offers inactive bank and credit card accounts too, and drops the default marker for a card with its own account', () => {
        // Given a card that exports to its own account, in a workspace with inactive bank and credit card accounts and an expense account
        const policy = createDigitsPolicy();
        const card = createCardWithExportNVP(CONST.COMPANY_CARDS.EXPORT_CARD_TYPES.NVP_DIGITS_EXPORT_ACCOUNT, 'dg-3');

        // When the card's export menu item is resolved
        const result = getExportMenuItem(CONST.POLICY.CONNECTIONS.NAME.DIGITS, MOCK_POLICY_ID, translate, themeStyles, policy, card);

        // Then the title has no default marker, and every bank and credit card account is offered with the default first,
        // because Digits marks an account inactive until it has ledger activity, so a new company has no active ones
        expect(result?.title).toBe(`${exportsTo} Operating Checking`);
        expect(result?.data?.map((item) => item.keyForList)).toEqual(['dg-2', 'dg-1', 'dg-3']);
    });

    it('hides the menu item when the workspace does not export to multiple accounts', () => {
        // Given a workspace with exporting to multiple accounts turned off
        const policy = createDigitsPolicy({exportToMultipleAccounts: false});
        const card = createCardWithExportNVP(CONST.COMPANY_CARDS.EXPORT_CARD_TYPES.NVP_DIGITS_EXPORT_ACCOUNT);

        // When the card's export menu item is resolved
        const result = getExportMenuItem(CONST.POLICY.CONNECTIONS.NAME.DIGITS, MOCK_POLICY_ID, translate, themeStyles, policy, card);

        // Then the card details page shows no Exports to row, because the exporter ignores per-card accounts while the toggle is off
        expect(result?.shouldShowMenuItem).toBeFalsy();
    });
});

describe('getExportMenuItem - Business Central', () => {
    function createBusinessCentralPolicy(nonReimbursable: ValueOf<typeof CONST.BUSINESS_CENTRAL_EXPORT_DESTINATION>, exportOverrides: PartialDeep<BusinessCentralExport> = {}) {
        return createBasePolicy({
            businessCentral: {
                config: {export: {nonReimbursable, defaultVendorID: 'bc-vendor-1', nonReimbursableAccount: 'bc-bank-1', ...exportOverrides}},
                data: {
                    vendors: [
                        {id: 'bc-vendor-1', name: 'Fabrikam', blocked: CONST.BUSINESS_CENTRAL_VENDOR_BLOCKED.NONE},
                        {id: 'bc-vendor-2', name: 'Contoso', blocked: CONST.BUSINESS_CENTRAL_VENDOR_BLOCKED.PAYMENT},
                        {id: 'bc-vendor-3', name: 'Blocked Supplies', blocked: CONST.BUSINESS_CENTRAL_VENDOR_BLOCKED.ALL},
                    ],
                    bankAccounts: [
                        {id: 'bc-bank-1', number: '20100', name: 'Amex Clearing'},
                        {id: 'bc-bank-2', number: '20200', name: 'Visa Clearing'},
                        {id: 'bc-bank-3', number: '20300', name: 'Jon Card Clearing'},
                    ],
                },
            },
        });
    }

    it.each([CONST.BUSINESS_CENTRAL_EXPORT_DESTINATION.PURCHASE_INVOICE, CONST.BUSINESS_CENTRAL_EXPORT_DESTINATION.JOURNAL_ENTRY])(
        'resolves the card vendor override for a %s card export',
        (nonReimbursable) => {
            // Given a card with its own vendor, on a workspace that has a vendor blocked for all transactions
            const policy = createBusinessCentralPolicy(nonReimbursable);
            const card = createCardWithExportNVP(CONST.COMPANY_CARDS.EXPORT_CARD_TYPES.NVP_BUSINESS_CENTRAL_EXPORT_VENDOR, 'bc-vendor-2');

            // When the card's export menu item is built
            const result = getExportMenuItem(CONST.POLICY.CONNECTIONS.NAME.BUSINESS_CENTRAL, MOCK_POLICY_ID, translate, themeStyles, policy, card);

            // Then it shows the card's vendor for either destination, since card expenses export against a vendor for both,
            // and it leaves out the fully blocked vendor that Business Central would reject
            expect(result?.title).toBe(`${translateLocal('common.exportsTo')} Contoso`);
            expect(result?.shouldShowMenuItem).toBe(true);
            expect(result?.exportType).toBe(CONST.COMPANY_CARDS.EXPORT_CARD_TYPES.NVP_BUSINESS_CENTRAL_EXPORT_VENDOR);
            expect(result?.data.map((option) => option.value)).toEqual([translateLocal('workspace.accounting.defaultVendor'), 'bc-vendor-1', 'bc-vendor-2']);
        },
    );

    it.each([undefined, CONST.COMPANY_CARDS.DEFAULT_EXPORT_TYPE])('shows the default vendor label when the NVP is %s', (nvpValue) => {
        // Given a card that follows the workspace default vendor
        const policy = createBusinessCentralPolicy(CONST.BUSINESS_CENTRAL_EXPORT_DESTINATION.PURCHASE_INVOICE);
        const card = createCardWithExportNVP(CONST.COMPANY_CARDS.EXPORT_CARD_TYPES.NVP_BUSINESS_CENTRAL_EXPORT_VENDOR, nvpValue);

        // When the card's export menu item is built
        const result = getExportMenuItem(CONST.POLICY.CONNECTIONS.NAME.BUSINESS_CENTRAL, MOCK_POLICY_ID, translate, themeStyles, policy, card);

        // Then the row and the selected option both show the default vendor
        expect(result?.title).toBe(`${translateLocal('common.exportsTo')} ${translateLocal('workspace.accounting.defaultVendor')}`);
        expect(result?.data.find((option) => option.isSelected)?.value).toBe(translateLocal('workspace.accounting.defaultVendor'));
    });

    it('shows the row as a single "Exports to" line with the Business Central icon', () => {
        // Given a card on a workspace connected to Business Central
        const policy = createBusinessCentralPolicy(CONST.BUSINESS_CENTRAL_EXPORT_DESTINATION.PURCHASE_INVOICE);
        const card = createCardWithExportNVP(CONST.COMPANY_CARDS.EXPORT_CARD_TYPES.NVP_BUSINESS_CENTRAL_EXPORT_VENDOR, 'bc-vendor-2');

        // When the card's export menu item is built
        const result = getExportMenuItem(CONST.POLICY.CONNECTIONS.NAME.BUSINESS_CENTRAL, MOCK_POLICY_ID, translate, themeStyles, policy, card);

        // Then the card details page hides the description and shows the integration icon, as in the design
        expect(result?.shouldHideMenuItemDescription).toBe(true);
        expect(result?.shouldShowMenuItemIcon).toBe(true);
    });

    it("shows the card feed's bank account when company card journal entries export to multiple accounts", () => {
        // Given a Visa feed that overrides the company card account, on a workspace exporting company cards to multiple accounts as journal entries
        const policy = createBusinessCentralPolicy(CONST.BUSINESS_CENTRAL_EXPORT_DESTINATION.JOURNAL_ENTRY, {
            exportToMultipleAccounts: true,
            cardProgramAccounts: {[CONST.COMPANY_CARD.FEED_BANK_NAME.VISA]: 'bc-bank-2'},
        });
        const card = createCardWithExportNVP(CONST.COMPANY_CARDS.EXPORT_CARD_TYPES.NVP_BUSINESS_CENTRAL_EXPORT_ACCOUNT, undefined, CONST.COMPANY_CARD.FEED_BANK_NAME.VISA);

        // When the card's export menu item is built
        const result = getExportMenuItem(CONST.POLICY.CONNECTIONS.NAME.BUSINESS_CENTRAL, MOCK_POLICY_ID, translate, themeStyles, policy, card);

        // Then the row shows the feed's bank account as the card's default, since that is the account the journal entry is settled from
        expect(result?.title).toBe(`${translateLocal('common.exportsTo')} 20200 Visa Clearing (${translateLocal('common.default').toLocaleLowerCase()})`);
        expect(result?.shouldShowMenuItem).toBe(true);
        expect(result?.exportType).toBe(CONST.COMPANY_CARDS.EXPORT_CARD_TYPES.NVP_BUSINESS_CENTRAL_EXPORT_ACCOUNT);
    });

    it("shows the card's own bank account and offers every bank account with the feed's account as the default", () => {
        // Given a card with its own bank account on a feed that follows the company card account
        const policy = createBusinessCentralPolicy(CONST.BUSINESS_CENTRAL_EXPORT_DESTINATION.JOURNAL_ENTRY, {exportToMultipleAccounts: true});
        const card = createCardWithExportNVP(CONST.COMPANY_CARDS.EXPORT_CARD_TYPES.NVP_BUSINESS_CENTRAL_EXPORT_ACCOUNT, 'bc-bank-3');

        // When the card's export menu item is built
        const result = getExportMenuItem(CONST.POLICY.CONNECTIONS.NAME.BUSINESS_CENTRAL, MOCK_POLICY_ID, translate, themeStyles, policy, card);

        // Then the row shows the card's account, and the picker lists the company card account first as the default
        expect(result?.title).toBe(`${translateLocal('common.exportsTo')} 20300 Jon Card Clearing`);
        expect(result?.data.map((option) => option.keyForList)).toEqual(['bc-bank-1', 'bc-bank-2', 'bc-bank-3']);
        expect(result?.data.at(0)?.text).toBe(`${translateLocal('common.default')} - 20100 Amex Clearing`);
        expect(result?.data.find((option) => option.isSelected)?.keyForList).toBe('bc-bank-3');
    });

    it.each([
        {name: 'purchase invoices with multiple accounts on', nonReimbursable: CONST.BUSINESS_CENTRAL_EXPORT_DESTINATION.PURCHASE_INVOICE, exportToMultipleAccounts: true},
        {name: 'journal entries with multiple accounts off', nonReimbursable: CONST.BUSINESS_CENTRAL_EXPORT_DESTINATION.JOURNAL_ENTRY, exportToMultipleAccounts: false},
    ])('keeps the vendor row for $name', ({nonReimbursable, exportToMultipleAccounts}) => {
        // Given a workspace where per card bank accounts don't apply to company card exports
        const policy = createBusinessCentralPolicy(nonReimbursable, {exportToMultipleAccounts});
        const card = createCardWithExportNVP(CONST.COMPANY_CARDS.EXPORT_CARD_TYPES.NVP_BUSINESS_CENTRAL_EXPORT_VENDOR, 'bc-vendor-2');

        // When the card's export menu item is built
        const result = getExportMenuItem(CONST.POLICY.CONNECTIONS.NAME.BUSINESS_CENTRAL, MOCK_POLICY_ID, translate, themeStyles, policy, card);

        // Then the row still edits the card's vendor
        expect(result?.title).toBe(`${translateLocal('common.exportsTo')} Contoso`);
        expect(result?.exportType).toBe(CONST.COMPANY_CARDS.EXPORT_CARD_TYPES.NVP_BUSINESS_CENTRAL_EXPORT_VENDOR);
    });
});

describe('getExportMenuItem - unsupported connections', () => {
    it.each([CONST.POLICY.CONNECTIONS.NAME.CERTINIA, undefined])('returns undefined for %s', (connectionName) => {
        const policy = createBasePolicy({});
        const card = createCardWithExportNVP(CONST.COMPANY_CARDS.EXPORT_CARD_TYPES.NVP_FINANCIALFORCE_EXPORT_VENDOR);

        expect(getExportMenuItem(connectionName, MOCK_POLICY_ID, translate, themeStyles, policy, card)).toBeUndefined();
    });
});

describe('getPolicyCardExportSettings + getCardExportAccountTitle', () => {
    // getExportMenuItem is a thin composition of these two functions (see utils.tsx), and every case above already
    // exercises both of them through it with real title/shouldShowMenuItem assertions. So this describe only covers
    // behavior that is specific to calling the two functions directly, the way the tables do: resolving many cards
    // against one settings object, and the settings-not-found guard the unassigned-card row relies on.
    it('resolves a different title per card feed when a single settings object is reused across Rillet cards', () => {
        const policy = createBasePolicy({
            rillet: {
                config: {
                    export: {
                        exportToMultipleAccounts: true,
                        reimbursable: CONST.RILLET_EXPORT_REIMBURSABLE.VENDOR_BILL,
                        nonReimbursable: CONST.RILLET_EXPORT_NON_REIMBURSABLE.CREDIT_CARD_CHARGE,
                        creditCardAccountCode: '2100',
                        cardProgramAccounts: {[CONST.COMPANY_CARD.FEED_BANK_NAME.VISA]: '2200'},
                    },
                },
                data: {accounts: RILLET_ACCOUNTS},
            },
        });
        const settings = getPolicyCardExportSettings(CONST.POLICY.CONNECTIONS.NAME.RILLET, MOCK_POLICY_ID, translate, policy);

        const visaCard = createCardWithExportNVP(CONST.COMPANY_CARDS.EXPORT_CARD_TYPES.NVP_RILLET_EXPORT_ACCOUNT, undefined, CONST.COMPANY_CARD.FEED_BANK_NAME.VISA);
        const otherFeedCard = createCardWithExportNVP(CONST.COMPANY_CARDS.EXPORT_CARD_TYPES.NVP_RILLET_EXPORT_ACCOUNT, undefined, CONST.COMPANY_CARD.FEED_BANK_NAME.MASTER_CARD);

        const defaultSuffix = translateLocal('common.default').toLocaleLowerCase();

        expect(getCardExportAccountTitle(settings, visaCard)).toBe(`2200 Visa Payable (${defaultSuffix})`);
        expect(getCardExportAccountTitle(settings, otherFeedCard)).toBe(`2100 Amex Payable (${defaultSuffix})`);
    });

    it('returns undefined when the card feed points at a program account the connection does not have', () => {
        const policy = createBasePolicy({
            rillet: {
                config: {
                    export: {
                        exportToMultipleAccounts: true,
                        reimbursable: CONST.RILLET_EXPORT_REIMBURSABLE.VENDOR_BILL,
                        nonReimbursable: CONST.RILLET_EXPORT_NON_REIMBURSABLE.CREDIT_CARD_CHARGE,
                        creditCardAccountCode: '2100',
                        cardProgramAccounts: {[CONST.COMPANY_CARD.FEED_BANK_NAME.VISA]: '9999'},
                    },
                },
                data: {accounts: RILLET_ACCOUNTS},
            },
        });
        const settings = getPolicyCardExportSettings(CONST.POLICY.CONNECTIONS.NAME.RILLET, MOCK_POLICY_ID, translate, policy);
        const card = createCardWithExportNVP(CONST.COMPANY_CARDS.EXPORT_CARD_TYPES.NVP_RILLET_EXPORT_ACCOUNT, undefined, CONST.COMPANY_CARD.FEED_BANK_NAME.VISA);

        expect(getCardExportAccountTitle(settings, card)).toBeUndefined();
    });

    it('returns undefined when there is no export settings for the card', () => {
        expect(getCardExportAccountTitle(undefined, createCardWithExportNVP(CONST.COMPANY_CARDS.EXPORT_CARD_TYPES.NVP_XERO_EXPORT_BANK_ACCOUNT))).toBeUndefined();
    });
});

describe('getCompanyCardDetailsBackPath', () => {
    it('uses Members base when the matching details route has accountID', () => {
        const state = createSettingsState([
            {
                key: 'details-a',
                name: SCREENS.WORKSPACE.DYNAMIC_COMPANY_CARD_DETAILS,
                params: {policyID: MOCK_POLICY_ID, feed: FEED_A, cardID: CARD_A, accountID: String(ACCOUNT_ID_A)},
            },
            {
                key: 'edit-a',
                name: SCREENS.WORKSPACE.COMPANY_CARD_EDIT_CARD_NAME,
                params: {policyID: MOCK_POLICY_ID, feed: FEED_A, cardID: CARD_A},
            },
        ]);

        expect(getCompanyCardDetailsBackPath(MOCK_POLICY_ID, FEED_A, CARD_A, state)).toBe(
            createDynamicRoute(DYNAMIC_ROUTES.WORKSPACE_COMPANY_CARD_DETAILS.getRoute(FEED_A, CARD_A), ROUTES.WORKSPACE_MEMBER_DETAILS.getRoute(MOCK_POLICY_ID, ACCOUNT_ID_A)),
        );
    });

    it('uses Company Cards base when no matching details route exists', () => {
        const state = createSettingsState([
            {
                key: 'edit-a',
                name: SCREENS.WORKSPACE.COMPANY_CARD_EDIT_CARD_NAME,
                params: {policyID: MOCK_POLICY_ID, feed: FEED_A, cardID: CARD_A},
            },
        ]);

        expect(getCompanyCardDetailsBackPath(MOCK_POLICY_ID, FEED_A, CARD_A, state)).toBe(
            createDynamicRoute(DYNAMIC_ROUTES.WORKSPACE_COMPANY_CARD_DETAILS.getRoute(FEED_A, CARD_A), ROUTES.WORKSPACE_COMPANY_CARDS.getRoute(MOCK_POLICY_ID)),
        );
    });

    it('ignores a stale details route for a different card and keeps the current feed/cardID', () => {
        const state = createSettingsState([
            {
                key: 'details-a',
                name: SCREENS.WORKSPACE.DYNAMIC_COMPANY_CARD_DETAILS,
                params: {policyID: MOCK_POLICY_ID, feed: FEED_A, cardID: CARD_A, accountID: String(ACCOUNT_ID_A)},
            },
            {
                key: 'edit-b',
                name: SCREENS.WORKSPACE.COMPANY_CARD_EDIT_CARD_NAME,
                params: {policyID: MOCK_POLICY_ID, feed: FEED_B, cardID: CARD_B},
            },
        ]);

        expect(getCompanyCardDetailsBackPath(MOCK_POLICY_ID, FEED_B, CARD_B, state)).toBe(
            createDynamicRoute(DYNAMIC_ROUTES.WORKSPACE_COMPANY_CARD_DETAILS.getRoute(FEED_B, CARD_B), ROUTES.WORKSPACE_COMPANY_CARDS.getRoute(MOCK_POLICY_ID)),
        );
    });

    it('uses the matching details route accountID when a newer stale details route exists for another card', () => {
        const state = createSettingsState([
            {
                key: 'details-a',
                name: SCREENS.WORKSPACE.DYNAMIC_COMPANY_CARD_DETAILS,
                params: {policyID: MOCK_POLICY_ID, feed: FEED_A, cardID: CARD_A, accountID: String(ACCOUNT_ID_A)},
            },
            {
                key: 'details-b',
                name: SCREENS.WORKSPACE.DYNAMIC_COMPANY_CARD_DETAILS,
                params: {policyID: MOCK_POLICY_ID, feed: FEED_B, cardID: CARD_B, accountID: String(ACCOUNT_ID_B)},
            },
            {
                key: 'edit-a',
                name: SCREENS.WORKSPACE.COMPANY_CARD_EDIT_CARD_NAME,
                params: {policyID: MOCK_POLICY_ID, feed: FEED_A, cardID: CARD_A},
            },
        ]);

        expect(getCompanyCardDetailsBackPath(MOCK_POLICY_ID, FEED_A, CARD_A, state)).toBe(
            createDynamicRoute(DYNAMIC_ROUTES.WORKSPACE_COMPANY_CARD_DETAILS.getRoute(FEED_A, CARD_A), ROUTES.WORKSPACE_MEMBER_DETAILS.getRoute(MOCK_POLICY_ID, ACCOUNT_ID_A)),
        );
    });

    it('uses Company Cards base when accountID is empty or invalid', () => {
        const emptyAccountState = createSettingsState([
            {
                key: 'details-empty',
                name: SCREENS.WORKSPACE.DYNAMIC_COMPANY_CARD_DETAILS,
                params: {policyID: MOCK_POLICY_ID, feed: FEED_A, cardID: CARD_A, accountID: ''},
            },
        ]);
        const invalidAccountState = createSettingsState([
            {
                key: 'details-invalid',
                name: SCREENS.WORKSPACE.DYNAMIC_COMPANY_CARD_DETAILS,
                params: {policyID: MOCK_POLICY_ID, feed: FEED_A, cardID: CARD_A, accountID: '0'},
            },
        ]);
        const expected = createDynamicRoute(DYNAMIC_ROUTES.WORKSPACE_COMPANY_CARD_DETAILS.getRoute(FEED_A, CARD_A), ROUTES.WORKSPACE_COMPANY_CARDS.getRoute(MOCK_POLICY_ID));

        expect(getCompanyCardDetailsBackPath(MOCK_POLICY_ID, FEED_A, CARD_A, emptyAccountState)).toBe(expected);
        expect(getCompanyCardDetailsBackPath(MOCK_POLICY_ID, FEED_A, CARD_A, invalidAccountState)).toBe(expected);
    });

    it('matches an encoded feed against the current feed', () => {
        const encodedFeed = encodeURIComponent(FEED_A);
        const state = createSettingsState([
            {
                key: 'details-encoded',
                name: SCREENS.WORKSPACE.DYNAMIC_COMPANY_CARD_DETAILS,
                params: {policyID: MOCK_POLICY_ID, feed: encodedFeed, cardID: CARD_A, accountID: String(ACCOUNT_ID_A)},
            },
        ]);

        expect(getCompanyCardDetailsBackPath(MOCK_POLICY_ID, FEED_A, CARD_A, state)).toBe(
            createDynamicRoute(DYNAMIC_ROUTES.WORKSPACE_COMPANY_CARD_DETAILS.getRoute(FEED_A, CARD_A), ROUTES.WORKSPACE_MEMBER_DETAILS.getRoute(MOCK_POLICY_ID, ACCOUNT_ID_A)),
        );
    });

    it('ignores details routes with missing or non-string feed/cardID params', () => {
        const expected = createDynamicRoute(DYNAMIC_ROUTES.WORKSPACE_COMPANY_CARD_DETAILS.getRoute(FEED_A, CARD_A), ROUTES.WORKSPACE_COMPANY_CARDS.getRoute(MOCK_POLICY_ID));
        const missingParamsState = createSettingsState([
            {
                key: 'details-missing',
                name: SCREENS.WORKSPACE.DYNAMIC_COMPANY_CARD_DETAILS,
                params: {policyID: MOCK_POLICY_ID},
            },
        ]);
        const nonStringParamsState = createSettingsState([
            {
                key: 'details-non-string',
                name: SCREENS.WORKSPACE.DYNAMIC_COMPANY_CARD_DETAILS,
                params: {policyID: MOCK_POLICY_ID, feed: FEED_A, cardID: 111},
            },
        ]);

        expect(getCompanyCardDetailsBackPath(MOCK_POLICY_ID, FEED_A, CARD_A, missingParamsState)).toBe(expected);
        expect(getCompanyCardDetailsBackPath(MOCK_POLICY_ID, FEED_A, CARD_A, nonStringParamsState)).toBe(expected);
    });
});
