import type {PopoverMenuItem} from '@components/PopoverMenu';
import handleBulkPayItemSelected from '@components/Search/handleBulkPayItemSelected';
import handleActionButtonPress from '@components/Search/SearchList/ListItem/handleActionButtonPress';
import type {TransactionReportGroupListItemType} from '@components/Search/SearchList/ListItem/types';

import * as SearchActions from '@libs/actions/Search';
import Navigation from '@libs/Navigation/Navigation';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import ROUTES from '@src/ROUTES';
import type {Policy, Report, SearchResults} from '@src/types/onyx';

import Onyx from 'react-native-onyx';

import createRandomPolicy from '../../utils/collections/policies';
import createMock from '../../utils/createMock';
import {getCurrencyDecimalsLocal} from '../../utils/TestHelper';

jest.mock('@src/components/ConfirmedRoute.tsx');
jest.mock('@libs/deferModalPresentationAfterPopoverDismiss', () => ({
    __esModule: true,
    default: (callback: () => void) => callback(),
}));
jest.mock('@src/libs/Navigation/Navigation', () => ({
    navigate: jest.fn(),
    dismissModal: jest.fn(),
    goBack: jest.fn(),
    getActiveRoute: jest.fn(),
    getActiveRouteWithoutParams: jest.fn(),
    isNavigationReady: jest.fn(() => Promise.resolve()),
}));

const mockReportItemWithHold = createMock<TransactionReportGroupListItemType>({
    groupedBy: 'expense-report',
    shouldAnimateInHighlight: false,
    accountID: 1206,
    action: 'approve',
    allActions: ['approve'],
    canPay: false,
    canApprove: true,
    canSubmit: false,
    canChangeApprover: false,
    chatReportID: '2108006919825366',
    created: '2024-12-04 23:18:33',
    submitted: '2024-12-04',
    approved: undefined,
    exported: undefined,
    currency: 'USD',
    isOneTransactionReport: false,
    isWaitingOnBankAccount: false,
    managerID: 1206,
    nonReimbursableTotal: 0,
    ownerAccountID: 1206,
    policyID: '48D7178DE42EE9F9',
    reportID: '1350959062018695',
    reportName: 'Expense Report #1350959062018695',
    stateNum: 1,
    statusNum: 1,
    total: -13500,
    type: 'expense',
    unheldTotal: -12300,
    keyForList: '1350959062018695',
    from: {
        accountID: 1206,
        avatar: 'https://d2k5nsl2zxldvw.cloudfront.net/images/avatars/default-avatar_7.png',
        displayName: 'Ames',
        firstName: 'Ames',
        lastName: '',
        login: 'apb@apb.com',
        pronouns: '',
        timezone: {
            automatic: true,
            selected: 'America/Edmonton',
        },
        phoneNumber: '',
        validated: false,
    },
    to: {
        accountID: 1206,
        avatar: 'https://d2k5nsl2zxldvw.cloudfront.net/images/avatars/default-avatar_7.png',
        displayName: 'Ames',
        firstName: 'Ames',
        lastName: '',
        login: 'apb@apb.com',
        pronouns: '',
        timezone: {
            automatic: true,
            selected: 'America/Edmonton',
        },
        phoneNumber: '',
        validated: false,
    },
    shouldShowYear: false,
    shouldShowYearSubmitted: false,
    shouldShowYearApproved: false,
    shouldShowYearExported: false,
    transactions: [
        {
            report: {
                reportID: '1350959062018695',
            },
            policy: {
                type: 'team',
                id: '48D7178DE42EE9F9',
                role: 'admin',
                owner: 'apb@apb.com',
                name: 'Policy',
                outputCurrency: 'USD',
            },
            reportAction: {
                reportActionID: '3042630993757922770',
                actionName: 'IOU',
                created: '2024-12-04',
            },
            holdReportAction: {
                reportActionID: '2101164516657897891',
                actionName: 'HOLD',
                created: '2024-12-05',
            },
            accountID: 1206,
            action: 'view',
            allActions: ['view'],
            canPay: false,
            canApprove: false,
            canSubmit: false,
            canChangeApprover: false,
            amount: -1200,
            category: '',
            comment: {
                comment: '',
                hold: '2101164516657897891',
            },
            created: '2024-12-04',
            currency: 'USD',
            hasEReceipt: false,
            merchant: 'Qatar',
            modifiedAmount: '',
            modifiedCreated: '',
            modifiedCurrency: '',
            modifiedMerchant: '',
            parentTransactionID: '',
            submitted: '2024-12-04',
            approved: undefined,
            posted: undefined,
            exported: undefined,
            policyID: '48D7178DE42EE9F9',
            reportID: '1350959062018695',
            tag: '',
            transactionID: '1049531721038862176',
            transactionThreadReportID: '2957345659269055',
            from: {
                accountID: 1206,
                avatar: 'https://d2k5nsl2zxldvw.cloudfront.net/images/avatars/default-avatar_7.png',
                displayName: 'Ames',
                firstName: 'Ames',
                lastName: '',
                login: 'apb@apb.com',
                pronouns: '',
                timezone: {
                    automatic: true,
                    selected: 'America/Edmonton',
                },
                phoneNumber: '',
                validated: false,
            },
            to: {
                accountID: 1206,
                avatar: 'https://d2k5nsl2zxldvw.cloudfront.net/images/avatars/default-avatar_7.png',
                displayName: 'Ames',
                firstName: 'Ames',
                lastName: '',
                login: 'apb@apb.com',
                pronouns: '',
                timezone: {
                    automatic: true,
                    selected: 'America/Edmonton',
                },
                phoneNumber: '',
                validated: false,
            },
            formattedFrom: 'Ames',
            formattedTo: 'Ames',
            formattedTotal: 1200,
            formattedMerchant: 'Qatar',
            date: '2024-12-04',
            shouldShowMerchant: true,
            shouldShowYear: false,
            shouldShowYearSubmitted: false,
            shouldShowYearApproved: false,
            shouldShowYearPosted: false,
            shouldShowYearExported: false,
            keyForList: '1049531721038862176',
            isAmountColumnWide: false,
            isTaxAmountColumnWide: false,
            shouldAnimateInHighlight: false,
            groupAmount: 1200,
            groupCurrency: 'USD',
        },
        {
            report: {
                reportID: '1350959062018695',
            },
            policy: {
                type: 'team',
                id: '48D7178DE42EE9F9',
                role: 'admin',
                owner: 'apb@apb.com',
                name: 'Policy',
                outputCurrency: 'USD',
            },
            reportAction: {
                reportActionID: '3042630993757922770',
                actionName: 'IOU',
                created: '2024-12-04',
            },
            holdReportAction: undefined,
            accountID: 1206,
            action: 'view',
            allActions: ['view'],
            canPay: false,
            canApprove: false,
            canSubmit: false,
            canChangeApprover: false,
            amount: -12300,
            category: '',
            comment: {
                comment: '',
            },
            created: '2024-12-04',
            submitted: '2024-12-04',
            approved: undefined,
            posted: undefined,
            exported: undefined,
            currency: 'USD',
            hasEReceipt: false,
            merchant: 'Forbes',
            modifiedAmount: '',
            modifiedCreated: '',
            modifiedCurrency: '',
            modifiedMerchant: '',
            parentTransactionID: '',
            policyID: '48D7178DE42EE9F9',
            reportID: '1350959062018695',
            tag: '',
            transactionID: '5345995386715609966',
            from: {
                accountID: 1206,
                avatar: 'https://d2k5nsl2zxldvw.cloudfront.net/images/avatars/default-avatar_7.png',
                displayName: 'Ames',
                login: 'apb@apb.com',
            },
            to: {
                accountID: 1206,
                avatar: 'https://d2k5nsl2zxldvw.cloudfront.net/images/avatars/default-avatar_7.png',
                displayName: 'Ames',
            },
            formattedFrom: 'Ames',
            formattedTo: 'Ames',
            formattedTotal: 12300,
            formattedMerchant: 'Forbes',
            date: '2024-12-04',
            shouldShowMerchant: true,
            shouldShowYear: false,
            shouldShowYearSubmitted: false,
            shouldShowYearApproved: false,
            shouldShowYearPosted: false,
            shouldShowYearExported: false,
            keyForList: '5345995386715609966',
            isAmountColumnWide: false,
            isTaxAmountColumnWide: false,
            shouldAnimateInHighlight: false,
            groupAmount: 1200,
            groupCurrency: 'USD',
        },
    ],
    isSelected: false,
});

const updatedMockReportItem = {
    ...mockReportItemWithHold,
    transactions: mockReportItemWithHold.transactions.map((transaction, index) => {
        if (index === 0) {
            return {
                ...transaction,
                comment: {
                    comment: '',
                },
            };
        }
        return transaction;
    }),
};

const policyKey = `${ONYXKEYS.COLLECTION.POLICY}${mockReportItemWithHold.policyID}` satisfies keyof SearchResults['data'];
const reportKey = `${ONYXKEYS.COLLECTION.REPORT}${mockReportItemWithHold.reportID}` satisfies keyof SearchResults['data'];

const mockSnapshotData: SearchResults['data'] = {};
mockSnapshotData[policyKey] = createMock<Policy>({
    id: String(mockReportItemWithHold.policyID),
    name: 'Policy',
    type: CONST.POLICY.TYPE.TEAM,
    role: CONST.POLICY.ROLE.ADMIN,
    owner: 'apb@apb.com',
    ownerAccountID: mockReportItemWithHold.ownerAccountID,
    outputCurrency: 'USD',
    connections: {[CONST.POLICY.CONNECTIONS.NAME.QBO]: {lastSync: {isConnected: true, isSuccessful: true}}},
});
mockSnapshotData[reportKey] = createMock<Report>({
    reportID: mockReportItemWithHold.reportID,
    reportName: mockReportItemWithHold.reportName,
    policyID: mockReportItemWithHold.policyID,
    ownerAccountID: mockReportItemWithHold.ownerAccountID,
    managerID: mockReportItemWithHold.managerID,
    stateNum: mockReportItemWithHold.stateNum,
    statusNum: mockReportItemWithHold.statusNum,
});

const mockSnapshotForItem = {
    search: createMock<SearchResults['search']>({}),
    data: mockSnapshotData,
} satisfies SearchResults;

describe('handleActionButtonPress', () => {
    const searchHash = 1;
    beforeAll(() => {
        Onyx.merge(`${ONYXKEYS.COLLECTION.SNAPSHOT}${searchHash}`, mockSnapshotForItem);
    });

    const snapshotReport = mockSnapshotForItem.data[reportKey];
    const snapshotPolicy = mockSnapshotForItem.data[policyKey];

    const baseParams = {
        getCurrencyDecimals: getCurrencyDecimalsLocal,
        hash: searchHash,
        policyID: snapshotReport.policyID,
        snapshotReport,
        snapshotPolicy,
        submitterLogin: undefined,
        ownerBillingGracePeriodEnd: undefined,
        amountOwed: undefined,
        userBillingGracePeriodEnds: undefined,
        policy: snapshotPolicy,
        currentUserAccountID: 1206,
        delegateAccountID: undefined,
        rules: undefined,
        personalDetailsByLogins: {},
    };

    test('Should open the report instead of exporting it when one of its expenses is on hold', () => {
        // Given a report ready to export, with one expense on hold
        const exportToIntegrationMock = jest.spyOn(SearchActions, 'exportToIntegrationOnSearch').mockImplementation(jest.fn());
        const goToItem = jest.fn();

        // When Export is pressed on its row
        handleActionButtonPress({
            ...baseParams,
            item: {...mockReportItemWithHold, action: CONST.SEARCH.ACTION_TYPES.EXPORT_TO_ACCOUNTING},
            goToItem,
            confirmSubmitReportViolations: jest.fn(),
        });

        // Then the report opens, because the row can't show which expense is on hold
        expect(goToItem).toHaveBeenCalledTimes(1);
        expect(exportToIntegrationMock).not.toHaveBeenCalled();
        exportToIntegrationMock.mockRestore();
    });

    test('Should export the report from the row once the hold is removed', () => {
        // Given the same report with no expense on hold
        const exportToIntegrationMock = jest.spyOn(SearchActions, 'exportToIntegrationOnSearch').mockImplementation(jest.fn());
        const goToItem = jest.fn();

        // When Export is pressed on its row
        handleActionButtonPress({
            ...baseParams,
            item: {...updatedMockReportItem, action: CONST.SEARCH.ACTION_TYPES.EXPORT_TO_ACCOUNTING},
            goToItem,
            confirmSubmitReportViolations: jest.fn(),
        });

        // Then the export starts without leaving Search, because nothing is left to decide in the report
        expect(goToItem).not.toHaveBeenCalled();
        expect(exportToIntegrationMock).toHaveBeenCalledWith(searchHash, [updatedMockReportItem.reportID], CONST.POLICY.CONNECTIONS.NAME.QBO, snapshotPolicy, undefined);
        exportToIntegrationMock.mockRestore();
    });

    test('Should submit when the Search snapshot still shows a hold that was removed', () => {
        // Given a report whose only expense is held in the Search snapshot, but the hold was removed in Onyx before Search refreshed
        const heldTransaction = mockReportItemWithHold.transactions.at(0);
        if (!heldTransaction) {
            throw new Error('Expected the mock report to have a held transaction');
        }
        const submitItem = {...mockReportItemWithHold, action: CONST.SEARCH.ACTION_TYPES.SUBMIT, transactions: [heldTransaction]};
        const onSubmitBlock = jest.fn();
        const confirmSubmitReportViolations = jest.fn();

        // When Submit is pressed with the report's current transactions
        handleActionButtonPress({
            ...baseParams,
            item: submitItem,
            goToItem: jest.fn(),
            onSubmitBlock,
            mergedReportTransactions: [{...heldTransaction, comment: {comment: ''}}],
            confirmSubmitReportViolations,
        });

        // Then the submit goes ahead, since the block check reads the current hold status instead of the stale snapshot
        expect(onSubmitBlock).not.toHaveBeenCalled();
        expect(confirmSubmitReportViolations).toHaveBeenCalledTimes(1);
    });

    test('Should open the restricted action page instead of submitting when billing is past due', () => {
        // Given a report ready to submit in a workspace whose owner still owes money after the grace period ended
        const confirmSubmitReportViolations = jest.fn();

        // When the owner presses Submit on its row
        handleActionButtonPress({
            ...baseParams,
            item: {...updatedMockReportItem, action: CONST.SEARCH.ACTION_TYPES.SUBMIT},
            goToItem: jest.fn(),
            amountOwed: 100,
            ownerBillingGracePeriodEnd: Math.floor(Date.now() / 1000) - 86400,
            confirmSubmitReportViolations,
        });

        // Then the restricted action page opens and the submit never starts, because the workspace is blocked until the bill is paid
        expect(Navigation.navigate).toHaveBeenCalledWith(ROUTES.RESTRICTED_ACTION.getRoute(snapshotPolicy.id));
        expect(confirmSubmitReportViolations).not.toHaveBeenCalled();
    });

    test('Should undelete from the row even when an expense is on hold', () => {
        // Given a deleted row with an expense on hold, which would open the report for most other actions
        const goToItem = jest.fn();
        const onUndelete = jest.fn();

        // When Undelete is pressed on the row
        handleActionButtonPress({
            ...baseParams,
            item: {...mockReportItemWithHold, action: CONST.SEARCH.ACTION_TYPES.UNDELETE},
            goToItem,
            onUndelete,
            confirmSubmitReportViolations: jest.fn(),
        });

        // Then it is restored without leaving Search, because a hold doesn't matter for bringing an expense back
        expect(onUndelete).toHaveBeenCalledTimes(1);
        expect(goToItem).not.toHaveBeenCalled();
    });

    test('Should open the row when View is pressed', () => {
        // Given a report with no expense on hold, so that only the View action can open it
        const goToItem = jest.fn();

        // When View is pressed on its row
        handleActionButtonPress({
            ...baseParams,
            item: {...updatedMockReportItem, action: CONST.SEARCH.ACTION_TYPES.VIEW},
            goToItem,
            confirmSubmitReportViolations: jest.fn(),
        });

        // Then the report opens, because View has nothing else to run
        expect(goToItem).toHaveBeenCalledTimes(1);
    });
});

describe('handleBulkPayItemSelected', () => {
    const policyID = '1001';
    const ownerAccountID = 1;

    const baseParams = {
        item: {key: CONST.IOU.PAYMENT_TYPE.ELSEWHERE, text: 'Pay elsewhere', icon: () => null, sentryLabel: CONST.SENTRY_LABEL.TEST.LABEL},
        triggerKYCFlow: jest.fn(),
        isAccountLocked: false,
        showLockedAccountModal: jest.fn(),
        latestBankItems: undefined,
        activeAdminPolicies: [],
        isUserValidated: true,
        isDelegateAccessRestricted: false,
        showDelegateNoAccessModal: jest.fn(),
        confirmPayment: jest.fn(),
        userBillingGracePeriodEnds: undefined,
        businessBankAccountOptions: undefined,
        bankAccountList: undefined,
        ownerBillingGracePeriodEnd: undefined,
        currentUserAccountID: ownerAccountID,
        isOffline: false,
        showOfflineModal: jest.fn(),
        areAllMatchingItemsSelected: false,
        verifyAccountAndResume: jest.fn<void, [(() => void) | undefined]>(),
    };

    beforeEach(async () => {
        jest.clearAllMocks();
        await Onyx.clear();
        await Onyx.multiSet({
            [ONYXKEYS.SESSION]: {email: 'owner@test.com', accountID: ownerAccountID},
        });
    });

    it('should navigate to restricted action page when amountOwed > 0 and billing is past due', async () => {
        const pastDate = Math.floor(Date.now() / 1000) - 86400 * 30;
        const policy: Policy = {
            ...createRandomPolicy(Number(policyID)),
            id: policyID,
            ownerAccountID,
            role: CONST.POLICY.ROLE.ADMIN,
        };

        await Onyx.multiSet({
            [`${ONYXKEYS.COLLECTION.POLICY}${policyID}` as const]: policy,
            [ONYXKEYS.NVP_PRIVATE_OWNER_BILLING_GRACE_PERIOD_END]: pastDate,
            [ONYXKEYS.NVP_PRIVATE_AMOUNT_OWED]: 100,
        });

        handleBulkPayItemSelected({
            ...baseParams,
            policy,
            amountOwed: 100,
            ownerBillingGracePeriodEnd: pastDate,
        });

        expect(Navigation.navigate).toHaveBeenCalledWith(ROUTES.RESTRICTED_ACTION.getRoute(policyID));
        expect(baseParams.confirmPayment).not.toHaveBeenCalled();
    });

    it('should not navigate to restricted action page when amountOwed is 0', async () => {
        const policy: Policy = {
            ...createRandomPolicy(Number(policyID)),
            id: policyID,
            ownerAccountID,
            role: CONST.POLICY.ROLE.ADMIN,
        };

        await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`, policy);

        handleBulkPayItemSelected({
            ...baseParams,
            policy,
            amountOwed: 0,
        });

        expect(Navigation.navigate).not.toHaveBeenCalledWith(ROUTES.RESTRICTED_ACTION.getRoute(policyID));
        expect(baseParams.confirmPayment).toHaveBeenCalled();
    });

    it('should call showDelegateNoAccessModal when delegate access is restricted', () => {
        const policy: Policy = {
            ...createRandomPolicy(Number(policyID)),
            id: policyID,
        };

        handleBulkPayItemSelected({
            ...baseParams,
            policy,
            isDelegateAccessRestricted: true,
            amountOwed: 0,
        });

        expect(baseParams.showDelegateNoAccessModal).toHaveBeenCalled();
        expect(baseParams.confirmPayment).not.toHaveBeenCalled();
    });

    it('should call showLockedAccountModal when account is locked', () => {
        const policy: Policy = {
            ...createRandomPolicy(Number(policyID)),
            id: policyID,
        };

        handleBulkPayItemSelected({
            ...baseParams,
            policy,
            isAccountLocked: true,
            amountOwed: 0,
        });

        expect(baseParams.showLockedAccountModal).toHaveBeenCalled();
        expect(baseParams.confirmPayment).not.toHaveBeenCalled();
    });

    it('should call confirmPayment when no restrictions apply and amountOwed is 0', async () => {
        const policy: Policy = {
            ...createRandomPolicy(Number(policyID)),
            id: policyID,
            ownerAccountID,
        };

        await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`, policy);

        handleBulkPayItemSelected({
            ...baseParams,
            policy,
            amountOwed: 0,
        });

        expect(baseParams.confirmPayment).toHaveBeenCalled();
    });

    it('should not trigger account verification and should call confirmPayment when user is unvalidated and item is Mark as paid (ELSEWHERE)', async () => {
        const policy: Policy = {
            ...createRandomPolicy(Number(policyID)),
            id: policyID,
            ownerAccountID,
        };

        await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`, policy);

        handleBulkPayItemSelected({
            ...baseParams,
            policy,
            amountOwed: 0,
            isUserValidated: false,
            item: {key: CONST.IOU.PAYMENT_TYPE.ELSEWHERE, text: 'Pay elsewhere', icon: () => null, sentryLabel: CONST.SENTRY_LABEL.TEST.LABEL},
        });

        expect(baseParams.verifyAccountAndResume).not.toHaveBeenCalled();
        expect(baseParams.confirmPayment).toHaveBeenCalled();
    });

    it('should defer to verifyAccountAndResume when user is unvalidated and item is Pay via ABA', async () => {
        // Given an unvalidated user on a workspace
        const policy: Policy = {
            ...createRandomPolicy(Number(policyID)),
            id: policyID,
            ownerAccountID,
        };
        await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`, policy);

        // When they pick "Pay via ABA" from the bulk pay options
        handleBulkPayItemSelected({
            ...baseParams,
            policy,
            amountOwed: 0,
            isUserValidated: false,
            item: {
                key: CONST.PAYMENT_METHODS.ABA,
                text: 'Pay via ABA',
                icon: () => null,
                sentryLabel: CONST.SENTRY_LABEL.TEST.LABEL,
                additionalData: {paymentMethod: CONST.PAYMENT_METHODS.ABA},
            },
        });

        // Then they verify their account before anything is paid, because unlike Mark as paid, the ABA file pays out of the workspace's bank account
        expect(baseParams.verifyAccountAndResume).toHaveBeenCalled();
        expect(baseParams.confirmPayment).not.toHaveBeenCalled();
    });

    it('should defer to verifyAccountAndResume when user is unvalidated and item is a bank-funded payment type (VBBA), then resume the payment after validation', async () => {
        const policy: Policy = {
            ...createRandomPolicy(Number(policyID)),
            id: policyID,
            ownerAccountID,
        };

        await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`, policy);

        handleBulkPayItemSelected({
            ...baseParams,
            policy,
            amountOwed: 0,
            isUserValidated: false,
            item: {key: CONST.IOU.PAYMENT_TYPE.VBBA, text: 'Pay with bank account', icon: () => null, sentryLabel: CONST.SENTRY_LABEL.TEST.LABEL},
        });

        expect(baseParams.verifyAccountAndResume).toHaveBeenCalledTimes(1);
        expect(Navigation.navigate).not.toHaveBeenCalled();
        expect(baseParams.confirmPayment).not.toHaveBeenCalled();

        // Invoke the stored retry closure, which is what the hook runs once the user validates.
        const retry = baseParams.verifyAccountAndResume.mock.calls.at(0)?.at(0);
        if (!retry) {
            throw new Error('Expected verifyAccountAndResume to receive a retry callback');
        }
        retry();

        expect(baseParams.verifyAccountAndResume).toHaveBeenCalledTimes(1);
        expect(baseParams.confirmPayment).toHaveBeenCalled();
    });

    it('should call confirmPayment directly when an open business bank account is selected, even if it is not linked to the policy', async () => {
        const bankAccountID = 2409153;
        const policy: Policy = {
            ...createRandomPolicy(Number(policyID)),
            id: policyID,
            ownerAccountID,
        };

        await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`, policy);

        handleBulkPayItemSelected({
            ...baseParams,
            policy,
            amountOwed: 0,
            bankAccountList: {
                [bankAccountID]: {
                    bankCurrency: CONST.CURRENCY.USD,
                    bankCountry: CONST.COUNTRY.US,
                    accountData: {bankAccountID, type: CONST.BANK_ACCOUNT.TYPE.BUSINESS, state: CONST.BANK_ACCOUNT.STATE.OPEN},
                },
            },
            item: {
                key: CONST.PAYMENT_METHODS.BUSINESS_BANK_ACCOUNT,
                text: 'Business account',
                icon: () => null,
                sentryLabel: CONST.SENTRY_LABEL.TEST.LABEL,
                additionalData: {bankAccountID, paymentMethod: CONST.PAYMENT_METHODS.BUSINESS_BANK_ACCOUNT},
            },
        });

        expect(baseParams.triggerKYCFlow).not.toHaveBeenCalled();
        expect(baseParams.confirmPayment).toHaveBeenCalledWith(CONST.IOU.PAYMENT_TYPE.VBBA, {
            bankAccountID,
            paymentMethod: CONST.PAYMENT_METHODS.BUSINESS_BANK_ACCOUNT,
        });
    });

    it('should trigger the KYC flow when the selected business bank account is not open', async () => {
        const bankAccountID = 2409153;
        const policy: Policy = {
            ...createRandomPolicy(Number(policyID)),
            id: policyID,
            ownerAccountID,
        };

        await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`, policy);

        handleBulkPayItemSelected({
            ...baseParams,
            policy,
            amountOwed: 0,
            bankAccountList: {
                [bankAccountID]: {
                    bankCurrency: CONST.CURRENCY.USD,
                    bankCountry: CONST.COUNTRY.US,
                    accountData: {
                        bankAccountID,
                        type: CONST.BANK_ACCOUNT.TYPE.BUSINESS,
                        state: CONST.BANK_ACCOUNT.STATE.LOCKED,
                    },
                },
            },
            item: {
                key: CONST.PAYMENT_METHODS.BUSINESS_BANK_ACCOUNT,
                text: 'Business account',
                icon: () => null,
                sentryLabel: CONST.SENTRY_LABEL.TEST.LABEL,
                additionalData: {bankAccountID, paymentMethod: CONST.PAYMENT_METHODS.BUSINESS_BANK_ACCOUNT},
            },
        });

        expect(baseParams.triggerKYCFlow).toHaveBeenCalled();
        expect(baseParams.confirmPayment).not.toHaveBeenCalled();
    });

    describe('while offline', () => {
        async function setUpAdminPolicy(): Promise<Policy> {
            const policy: Policy = {
                ...createRandomPolicy(Number(policyID)),
                id: policyID,
                ownerAccountID,
                role: CONST.POLICY.ROLE.ADMIN,
            };
            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`, policy);
            return policy;
        }

        it.each([
            {name: 'a business bank account', item: {key: CONST.IOU.PAYMENT_TYPE.VBBA, text: 'Pay with bank account', icon: () => null, sentryLabel: CONST.SENTRY_LABEL.TEST.LABEL}},
            {name: 'Pay via workspace', item: {key: policyID, text: 'Pay via workspace', icon: () => null, sentryLabel: CONST.SENTRY_LABEL.TEST.LABEL}},
            {
                name: 'an invoice personal bank account',
                item: {
                    key: CONST.IOU.PAYMENT_TYPE.EXPENSIFY,
                    text: 'Personal account',
                    icon: () => null,
                    sentryLabel: CONST.SENTRY_LABEL.TEST.LABEL,
                    additionalData: {payAsBusiness: false, bankAccountID: 123, paymentMethod: CONST.PAYMENT_METHODS.PERSONAL_BANK_ACCOUNT},
                },
            },
        ] satisfies Array<{name: string; item: PopoverMenuItem}>)('should show the offline modal for $name', async ({item}) => {
            // Given an unvalidated admin who is offline
            const policy = await setUpAdminPolicy();

            // When they pick a payment method other than Mark as paid from the bulk Pay submenu
            handleBulkPayItemSelected({
                ...baseParams,
                policy,
                amountOwed: 0,
                activeAdminPolicies: [policy],
                isUserValidated: false,
                isOffline: true,
                item,
            });

            // Then only the offline modal is shown, because these payments may need KYC, verification or bank account
            // setup, which can't be completed offline
            expect(baseParams.showOfflineModal).toHaveBeenCalledTimes(1);
            expect(baseParams.confirmPayment).not.toHaveBeenCalled();
            expect(baseParams.triggerKYCFlow).not.toHaveBeenCalled();
            expect(baseParams.verifyAccountAndResume).not.toHaveBeenCalled();
            expect(Navigation.navigate).not.toHaveBeenCalled();
        });

        it('should show the offline modal for Mark as paid when all matching reports are selected', async () => {
            // Given a user who is offline with "Select all" checked
            const policy = await setUpAdminPolicy();

            // When they pick Mark as paid from the bulk Pay submenu
            handleBulkPayItemSelected({
                ...baseParams,
                policy,
                amountOwed: 0,
                areAllMatchingItemsSelected: true,
                isOffline: true,
            });

            // Then the offline modal is shown, because the server resolves which reports the search query matches
            expect(baseParams.showOfflineModal).toHaveBeenCalledTimes(1);
            expect(baseParams.confirmPayment).not.toHaveBeenCalled();
        });

        it('should hand Mark as paid to confirmPayment', async () => {
            // Given a user who is offline
            const policy = await setUpAdminPolicy();

            // When they pick Mark as paid from the bulk Pay submenu
            handleBulkPayItemSelected({
                ...baseParams,
                policy,
                amountOwed: 0,
                isOffline: true,
            });

            // Then the payment goes to confirmPayment, because Mark as paid only records a payment made outside
            // Expensify and can be queued until the user reconnects
            expect(baseParams.showOfflineModal).not.toHaveBeenCalled();
            expect(baseParams.confirmPayment).toHaveBeenCalledWith(CONST.IOU.PAYMENT_TYPE.ELSEWHERE, undefined);
        });

        it('should block Mark as paid for a locked account', async () => {
            // Given a user with a locked account who is offline
            const policy = await setUpAdminPolicy();

            // When they pick Mark as paid from the bulk Pay submenu
            handleBulkPayItemSelected({
                ...baseParams,
                policy,
                amountOwed: 0,
                isAccountLocked: true,
                isOffline: true,
            });

            // Then the locked account modal is shown and nothing is paid, because offline Mark as paid must pass
            // the same account checks as it does online
            expect(baseParams.showLockedAccountModal).toHaveBeenCalled();
            expect(baseParams.confirmPayment).not.toHaveBeenCalled();
        });

        it('should block Mark as paid for a restricted delegate', async () => {
            // Given a delegate without pay access who is offline
            const policy = await setUpAdminPolicy();

            // When they pick Mark as paid from the bulk Pay submenu
            handleBulkPayItemSelected({
                ...baseParams,
                policy,
                amountOwed: 0,
                isDelegateAccessRestricted: true,
                isOffline: true,
            });

            // Then the delegate modal is shown and nothing is paid, because a delegate's access doesn't depend on
            // the network
            expect(baseParams.showDelegateNoAccessModal).toHaveBeenCalled();
            expect(baseParams.confirmPayment).not.toHaveBeenCalled();
        });

        it('should block Mark as paid when billing is past due', async () => {
            // Given a workspace owner with an overdue balance who is offline
            const pastDate = Math.floor(Date.now() / 1000) - 86400 * 30;
            const policy = await setUpAdminPolicy();
            await Onyx.multiSet({
                [ONYXKEYS.NVP_PRIVATE_OWNER_BILLING_GRACE_PERIOD_END]: pastDate,
                [ONYXKEYS.NVP_PRIVATE_AMOUNT_OWED]: 100,
            });

            // When they pick Mark as paid from the bulk Pay submenu
            handleBulkPayItemSelected({
                ...baseParams,
                policy,
                amountOwed: 100,
                ownerBillingGracePeriodEnd: pastDate,
                isOffline: true,
            });

            // Then they are sent to the restricted action page and nothing is paid, because billable actions stay
            // restricted while the balance is overdue
            expect(Navigation.navigate).toHaveBeenCalledWith(ROUTES.RESTRICTED_ACTION.getRoute(policyID));
            expect(baseParams.confirmPayment).not.toHaveBeenCalled();
        });
    });

    describe('when nothing is owed on any selected report', () => {
        const businessAccountItem = {key: CONST.PAYMENT_METHODS.BUSINESS_BANK_ACCOUNT, text: 'Pay with business account', icon: () => null, sentryLabel: CONST.SENTRY_LABEL.TEST.LABEL};

        it('explains why instead of opening the bank account setup', async () => {
            // Given an admin with no business bank account, so the pay menu only offers to set one up
            const policy: Policy = {...createRandomPolicy(Number(policyID)), id: policyID, ownerAccountID};
            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`, policy);

            // When they pick it for a selection where every report is non-reimbursable or totals $0 or less
            handleBulkPayItemSelected({...baseParams, policy, amountOwed: 0, isBankPayBlockedForSelection: true, item: businessAccountItem});

            // Then the payment goes straight to confirmPayment, which explains why nothing can be paid through the bank account,
            // since setting up a bank account wouldn't let it pay any of these reports
            expect(baseParams.triggerKYCFlow).not.toHaveBeenCalled();
            expect(baseParams.confirmPayment).toHaveBeenCalledWith(CONST.IOU.PAYMENT_TYPE.VBBA, undefined);
        });

        it('explains why before asking an unvalidated user to validate their account', async () => {
            // Given an admin who hasn't validated their account yet
            const policy: Policy = {...createRandomPolicy(Number(policyID)), id: policyID, ownerAccountID};
            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`, policy);

            // When they pick a bank payment for a selection with nothing owed
            handleBulkPayItemSelected({...baseParams, policy, amountOwed: 0, isUserValidated: false, isBankPayBlockedForSelection: true, item: businessAccountItem});

            // Then they see why nothing can be paid right away, without the magic code screen for a payment that wouldn't happen
            expect(baseParams.verifyAccountAndResume).not.toHaveBeenCalled();
            expect(baseParams.triggerKYCFlow).not.toHaveBeenCalled();
            expect(baseParams.confirmPayment).toHaveBeenCalledWith(CONST.IOU.PAYMENT_TYPE.VBBA, undefined);
        });

        it('still shows the restricted action page when billing is past due', async () => {
            // Given a workspace whose billing is past due
            const pastDate = Math.floor(Date.now() / 1000) - 86400 * 30;
            const policy: Policy = {...createRandomPolicy(Number(policyID)), id: policyID, ownerAccountID, role: CONST.POLICY.ROLE.ADMIN};
            await Onyx.multiSet({
                [`${ONYXKEYS.COLLECTION.POLICY}${policyID}` as const]: policy,
                [ONYXKEYS.NVP_PRIVATE_OWNER_BILLING_GRACE_PERIOD_END]: pastDate,
                [ONYXKEYS.NVP_PRIVATE_AMOUNT_OWED]: 100,
            });

            // When a bank payment is picked for a selection with nothing owed
            handleBulkPayItemSelected({
                ...baseParams,
                policy,
                amountOwed: 100,
                ownerBillingGracePeriodEnd: pastDate,
                isBankPayBlockedForSelection: true,
                item: businessAccountItem,
            });

            // Then the billing restriction still comes first, since it blocks every payment on the workspace
            expect(Navigation.navigate).toHaveBeenCalledWith(ROUTES.RESTRICTED_ACTION.getRoute(policyID));
            expect(baseParams.confirmPayment).not.toHaveBeenCalled();
        });
    });
});
