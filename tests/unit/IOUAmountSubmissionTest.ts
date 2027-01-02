import {getIsP2PForAmount, submitAmount} from '@libs/IOUAmountSubmission';

import {setMoneyRequestTaxAmount, setMoneyRequestTaxRate} from '@userActions/IOU/MoneyRequest';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {PersonalDetails, Policy, Report, ReportNameValuePairs, Transaction} from '@src/types/onyx';

import type {OnyxEntry} from 'react-native-onyx';

import Onyx from 'react-native-onyx';

import createRandomPolicy from '../utils/collections/policies';
import {createRandomReport} from '../utils/collections/reports';
import createRandomTransaction from '../utils/collections/transaction';
import createMock from '../utils/createMock';
import {convertToDisplayString, formatPhoneNumber, getCurrencyDecimalsLocal, getCurrencySymbolLocal, translateLocal} from '../utils/TestHelper';
import waitForBatchedUpdates from '../utils/waitForBatchedUpdates';

const CURRENT_USER_ACCOUNT_ID = 5;
const OTHER_USER_ACCOUNT_ID = 10;

jest.mock('@src/libs/Navigation/Navigation', () => ({
    navigate: jest.fn(),
    goBack: jest.fn(),
    setNavigationActionToMicrotaskQueue: jest.fn((cb: () => void) => cb()),
    dismissModal: jest.fn(),
    revealRouteBeforeDismissingModal: jest.fn(),
    navigationRef: {
        getCurrentRoute: jest.fn(() => undefined),
        getRootState: jest.fn(() => ({})),
    },
}));

// Run the executeWrite callback synchronously so we can assert on what the handler ultimately invokes.
jest.mock('@libs/Navigation/helpers/submitWithDismissFirst', () => ({
    submitWithDismissFirst: jest.fn(({executeWrite}: {executeWrite: (overrides: {shouldHandleNavigation: boolean}) => void}) => {
        executeWrite({shouldHandleNavigation: false});
    }),
}));

jest.mock('@libs/Navigation/helpers/cleanupAfterSkipConfirmSubmit', () => jest.fn());

const mockSendMoneyElsewhere = jest.fn();
const mockSendMoneyWithWallet = jest.fn();
jest.mock('@userActions/IOU/SendMoney', () => ({
    sendMoneyElsewhere: (...args: unknown[]): void => {
        mockSendMoneyElsewhere(...args);
    },
    sendMoneyWithWallet: (...args: unknown[]): void => {
        mockSendMoneyWithWallet(...args);
    },
}));

const mockTrackExpense = jest.fn();
const mockRequestMoney = jest.fn();
jest.mock('@userActions/IOU/TrackExpense', () => ({
    trackExpense: (...args: unknown[]): void => {
        mockTrackExpense(...args);
    },
    requestMoney: (...args: unknown[]): void => {
        mockRequestMoney(...args);
    },
}));

const mockSetDraftSplitTransaction = jest.fn();
jest.mock('@userActions/IOU/Split', () => ({
    setDraftSplitTransaction: (...args: unknown[]): void => {
        mockSetDraftSplitTransaction(...args);
    },
    setSplitShares: jest.fn(),
    resetSplitShares: jest.fn(),
}));

const mockUpdateMoneyRequestAmountAndCurrency = jest.fn();
jest.mock('@userActions/IOU/UpdateMoneyRequest', () => ({
    updateMoneyRequestAmountAndCurrency: (...args: unknown[]): void => {
        mockUpdateMoneyRequestAmountAndCurrency(...args);
    },
}));

jest.mock('@userActions/IOU/MoneyRequest', () => {
    const actual = jest.requireActual<Record<string, unknown>>('@userActions/IOU/MoneyRequest');
    return {
        ...actual,
        setMoneyRequestAmount: jest.fn(),
        setMoneyRequestParticipantsFromReport: jest.fn(() => Promise.resolve()),
        setMoneyRequestTaxAmount: jest.fn(),
        setMoneyRequestTaxRate: jest.fn(),
    };
});

const mockSetTransactionReport = jest.fn();
jest.mock('@userActions/Transaction', () => ({
    setTransactionReport: (...args: unknown[]): void => {
        mockSetTransactionReport(...args);
    },
}));

describe('AmountSubmission', () => {
    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
        return waitForBatchedUpdates();
    });

    beforeEach(async () => {
        await Onyx.clear();
        await waitForBatchedUpdates();
    });

    describe('getIsP2PForAmount', () => {
        it('returns true for a P2P chat with another participant', () => {
            const p2pChat: Report = {
                ...createRandomReport(11, undefined),
                participants: {
                    [CURRENT_USER_ACCOUNT_ID]: {notificationPreference: CONST.REPORT.NOTIFICATION_PREFERENCE.ALWAYS},
                    [OTHER_USER_ACCOUNT_ID]: {notificationPreference: CONST.REPORT.NOTIFICATION_PREFERENCE.ALWAYS},
                },
            };

            const result = getIsP2PForAmount({chatReportForP2P: p2pChat, currentUserAccountID: CURRENT_USER_ACCOUNT_ID});
            expect(result).toBe(true);
        });

        it('returns false for a self-DM', () => {
            const selfDMChat: Report = createRandomReport(12, CONST.REPORT.CHAT_TYPE.SELF_DM);

            const result = getIsP2PForAmount({chatReportForP2P: selfDMChat, currentUserAccountID: CURRENT_USER_ACCOUNT_ID});
            expect(result).toBe(false);
        });

        it('returns false for a policy expense chat', () => {
            const policyExpenseChat: Report = createRandomReport(13, CONST.REPORT.CHAT_TYPE.POLICY_EXPENSE_CHAT);

            const result = getIsP2PForAmount({chatReportForP2P: policyExpenseChat, currentUserAccountID: CURRENT_USER_ACCOUNT_ID});
            expect(result).toBe(false);
        });

        it('returns false when chatReportForP2P is undefined', () => {
            const result = getIsP2PForAmount({chatReportForP2P: undefined, currentUserAccountID: CURRENT_USER_ACCOUNT_ID});
            expect(result).toBe(false);
        });

        it('returns false when the chat report only contains the current user as participant', () => {
            const soloReport: Report = {
                ...createRandomReport(14, undefined),
                participants: {
                    [CURRENT_USER_ACCOUNT_ID]: {notificationPreference: CONST.REPORT.NOTIFICATION_PREFERENCE.ALWAYS},
                },
            };

            const result = getIsP2PForAmount({chatReportForP2P: soloReport, currentUserAccountID: CURRENT_USER_ACCOUNT_ID});
            expect(result).toBe(false);
        });
    });

    describe('submitAmount', () => {
        const buildBaseArgs = (overrides: Partial<Parameters<typeof submitAmount>[0]> = {}): Parameters<typeof submitAmount>[0] => {
            const baseReport: Report = {
                ...createRandomReport(100, undefined),
                reportID: 'report-100',
                participants: {
                    [CURRENT_USER_ACCOUNT_ID]: {notificationPreference: CONST.REPORT.NOTIFICATION_PREFERENCE.ALWAYS},
                    [OTHER_USER_ACCOUNT_ID]: {notificationPreference: CONST.REPORT.NOTIFICATION_PREFERENCE.ALWAYS},
                },
            };
            const currentUserPersonalDetails: PersonalDetails = {
                accountID: CURRENT_USER_ACCOUNT_ID,
                login: 'me@test.com',
                localCurrencyCode: CONST.CURRENCY.USD,
            };
            return {
                isVendorMatchingBetaEnabled: false,
                report: baseReport,
                translate: translateLocal,
                dateFnsLocale: undefined,
                convertToDisplayString,
                getCurrencyDecimals: getCurrencyDecimalsLocal,
                getCurrencySymbol: getCurrencySymbolLocal,
                transaction: undefined,
                splitDraftTransaction: undefined,
                policy: undefined,
                policyTags: undefined,
                reportPolicyTags: undefined,
                isDraftChatReport: undefined,
                selectedCurrency: CONST.CURRENCY.USD,
                decimals: 2,
                iouType: CONST.IOU.TYPE.SUBMIT,
                transactionID: 'tx-1',
                reportID: 'report-100',
                action: CONST.IOU.ACTION.CREATE,
                backTo: undefined,
                backToReport: undefined,
                shouldKeepUserInput: false,
                shouldSkipConfirmation: false,
                isReportArchived: false,
                currentUserPersonalDetails,
                delegateAccountID: undefined,
                selfDMReport: undefined,
                defaultExpensePolicy: undefined,
                personalPolicy: undefined,
                navigateBack: jest.fn(),
                amount: '10',
                paymentMethod: undefined,
                formatPhoneNumber,
                allPersonalDetails: {},
                allReports: {},
                allReportDrafts: {},
                allReportNVPs: {},
                transactionDrafts: {},
                transactionViolations: {},
                storedTransaction: undefined,
                policyCategories: undefined,
                userBillingGracePeriodEnds: {},
                duplicateTransactions: {},
                duplicateTransactionViolations: {},
                reportAttributes: undefined,
                isASAPSubmitBetaEnabled: false,
                quickAction: undefined,
                onboarding: undefined,
                introSelected: undefined,
                recentWaypoints: undefined,
                policyRecentlyUsedCurrencies: undefined,
                amountOwed: undefined,
                ownerBillingGracePeriodEnd: undefined,
                conciergeReportID: undefined,
                conciergeChat: undefined,
                isTrackIntentUser: false,
                rules: undefined,
                ...overrides,
            };
        };

        beforeEach(() => {
            mockSendMoneyElsewhere.mockClear();
            mockSendMoneyWithWallet.mockClear();
            mockTrackExpense.mockClear();
            mockRequestMoney.mockClear();
            mockSetDraftSplitTransaction.mockClear();
            mockUpdateMoneyRequestAmountAndCurrency.mockClear();
            mockSetTransactionReport.mockClear();
            jest.mocked(setMoneyRequestTaxRate).mockClear();
            jest.mocked(setMoneyRequestTaxAmount).mockClear();
        });

        const taxPolicy: Policy = {
            ...createRandomPolicy(200, CONST.POLICY.TYPE.TEAM, 'Tax Workspace'),
            outputCurrency: CONST.CURRENCY.USD,
            tax: {trackingEnabled: true},
            taxRates: {
                name: 'Tax',
                defaultExternalID: 'idDefault',
                foreignTaxDefault: 'idForeign',
                defaultValue: '5%',
                taxes: {
                    idDefault: {name: 'Default', value: '5%'},
                    idForeign: {name: 'Foreign', value: '10%'},
                    idManual: {name: 'Manual', value: '7%'},
                },
            },
        };

        // The create-flow tax recompute only runs on a policy expense chat with tax tracking enabled, so tax tests
        // start from a workspace chat report (mirrors continuing an expense from a tax-enabled workspace chat).
        const taxReport: Report = {
            ...createRandomReport(100, undefined),
            reportID: 'report-100',
            chatType: CONST.REPORT.CHAT_TYPE.POLICY_EXPENSE_CHAT,
            policyID: '200',
        };

        const buildTaxTransaction = (taxCode: string): Transaction => ({
            transactionID: 'tx-1',
            amount: -1000,
            currency: CONST.CURRENCY.USD,
            created: '2024-01-01',
            merchant: 'Test',
            reportID: 'report-100',
            comment: {},
            taxCode,
        });

        it('applies the new currency default tax rate on create when currency changes and tax is the auto-applied default', () => {
            submitAmount(
                buildBaseArgs({
                    report: taxReport,
                    action: CONST.IOU.ACTION.CREATE,
                    iouType: CONST.IOU.TYPE.SUBMIT,
                    policy: taxPolicy,
                    transaction: buildTaxTransaction('idDefault'),
                    selectedCurrency: CONST.CURRENCY.EUR,
                    amount: '10',
                }),
            );

            expect(setMoneyRequestTaxRate).toHaveBeenCalledWith('tx-1', 'idForeign');
        });

        it('preserves a manually selected tax rate on create when currency changes', () => {
            submitAmount(
                buildBaseArgs({
                    report: taxReport,
                    action: CONST.IOU.ACTION.CREATE,
                    iouType: CONST.IOU.TYPE.SUBMIT,
                    policy: taxPolicy,
                    transaction: buildTaxTransaction('idManual'),
                    selectedCurrency: CONST.CURRENCY.EUR,
                    amount: '10',
                }),
            );

            expect(setMoneyRequestTaxRate).not.toHaveBeenCalled();
        });

        it('does not change the tax rate on create when the currency is unchanged', () => {
            submitAmount(
                buildBaseArgs({
                    report: taxReport,
                    action: CONST.IOU.ACTION.CREATE,
                    iouType: CONST.IOU.TYPE.SUBMIT,
                    policy: taxPolicy,
                    transaction: buildTaxTransaction('idDefault'),
                    selectedCurrency: CONST.CURRENCY.USD,
                    amount: '10',
                }),
            );

            expect(setMoneyRequestTaxRate).not.toHaveBeenCalled();
        });

        it('does not write a tax code or amount on create when the workspace has tax tracking disabled', () => {
            submitAmount(
                buildBaseArgs({
                    report: taxReport,
                    action: CONST.IOU.ACTION.CREATE,
                    iouType: CONST.IOU.TYPE.SUBMIT,
                    policy: {...taxPolicy, tax: {trackingEnabled: false}},
                    transaction: buildTaxTransaction('idDefault'),
                    selectedCurrency: CONST.CURRENCY.EUR,
                    amount: '10',
                }),
            );

            expect(setMoneyRequestTaxRate).not.toHaveBeenCalled();
            expect(setMoneyRequestTaxAmount).not.toHaveBeenCalled();
        });

        it('applies the new currency default tax rate on create from the FAB flow (no report) when the workspace is resolved from the participant', () => {
            // Global-create (FAB) flow: there is no report context, so the workspace/tax tracking must be recognized
            // from the transaction's selected policy-expense-chat participant instead of from `report`.
            submitAmount(
                buildBaseArgs({
                    report: undefined,
                    action: CONST.IOU.ACTION.CREATE,
                    iouType: CONST.IOU.TYPE.SUBMIT,
                    policy: taxPolicy,
                    transaction: {...buildTaxTransaction('idDefault'), participants: [{isPolicyExpenseChat: true, policyID: '200'}]},
                    selectedCurrency: CONST.CURRENCY.EUR,
                    amount: '10',
                }),
            );

            expect(setMoneyRequestTaxRate).toHaveBeenCalledWith('tx-1', 'idForeign');
        });

        it('applies the new currency default tax rate on edit when currency changes and tax is the auto-applied default', () => {
            submitAmount(
                buildBaseArgs({
                    action: CONST.IOU.ACTION.EDIT,
                    iouType: CONST.IOU.TYPE.SUBMIT,
                    policy: taxPolicy,
                    transaction: buildTaxTransaction('idDefault'),
                    selectedCurrency: CONST.CURRENCY.EUR,
                    amount: '10',
                }),
            );

            expect(mockUpdateMoneyRequestAmountAndCurrency).toHaveBeenCalledWith(expect.objectContaining({taxCode: 'idForeign'}));
        });

        it('preserves a manually selected tax rate on edit when currency changes', () => {
            submitAmount(
                buildBaseArgs({
                    action: CONST.IOU.ACTION.EDIT,
                    iouType: CONST.IOU.TYPE.SUBMIT,
                    policy: taxPolicy,
                    transaction: buildTaxTransaction('idManual'),
                    selectedCurrency: CONST.CURRENCY.EUR,
                    amount: '10',
                }),
            );

            expect(mockUpdateMoneyRequestAmountAndCurrency).toHaveBeenCalledWith(expect.objectContaining({taxCode: 'idManual'}));
        });

        it('heals a tax code that is not a valid policy rate to the currency default on edit', () => {
            submitAmount(
                buildBaseArgs({
                    action: CONST.IOU.ACTION.EDIT,
                    iouType: CONST.IOU.TYPE.SUBMIT,
                    policy: taxPolicy,
                    transaction: buildTaxTransaction('idNoLongerExists'),
                    selectedCurrency: CONST.CURRENCY.EUR,
                    amount: '10',
                }),
            );

            expect(mockUpdateMoneyRequestAmountAndCurrency).toHaveBeenCalledWith(expect.objectContaining({taxCode: 'idForeign'}));
        });

        it('preserves a tax code whose stored value drifted from the policy on edit (heals only missing codes)', () => {
            submitAmount(
                buildBaseArgs({
                    action: CONST.IOU.ACTION.EDIT,
                    iouType: CONST.IOU.TYPE.SUBMIT,
                    policy: taxPolicy,
                    // The code still exists on the policy, but its stored value is stale (e.g. an admin edited the
                    // rate's percentage after this expense was created). The currency is unchanged, so the only reason
                    // to swap the code would be an invalid one — but a drifted value is not invalid, so it is preserved.
                    transaction: {...buildTaxTransaction('idManual'), taxValue: '3%'},
                    selectedCurrency: CONST.CURRENCY.USD,
                    amount: '20',
                }),
            );

            expect(mockUpdateMoneyRequestAmountAndCurrency).toHaveBeenCalledWith(expect.objectContaining({taxCode: 'idManual'}));
        });

        it('preserves an intentionally-cleared tax (empty code) on edit when only the amount changes', () => {
            submitAmount(
                buildBaseArgs({
                    action: CONST.IOU.ACTION.EDIT,
                    iouType: CONST.IOU.TYPE.SUBMIT,
                    policy: taxPolicy,
                    // The user deliberately cleared the tax (`taxCode === ''`). Editing only the amount (same currency)
                    // must not re-add the workspace default tax — an empty code is a legitimate persisted selection.
                    transaction: buildTaxTransaction(''),
                    selectedCurrency: CONST.CURRENCY.USD,
                    amount: '20',
                }),
            );

            expect(mockUpdateMoneyRequestAmountAndCurrency).toHaveBeenCalledWith(expect.objectContaining({taxCode: ''}));
        });

        it("passes the expense report's RNVP on edit so the write can recalculate a formula report title", () => {
            // Given a saved expense whose expense report has an RNVP entry marking its title as a formula
            const parentReportID = 'expense-report-1';
            const parentReportNameValuePairs = {
                // eslint-disable-next-line hosted/naming-convention
                expensify_text_title: createMock<NonNullable<ReportNameValuePairs['expensify_text_title']>>({type: CONST.REPORT_FIELD_TYPES.FORMULA, defaultValue: '{report:total}'}),
            };

            // When its amount is edited
            submitAmount(
                buildBaseArgs({
                    action: CONST.IOU.ACTION.EDIT,
                    iouType: CONST.IOU.TYPE.SUBMIT,
                    report: {...createRandomReport(100, undefined), reportID: 'report-100', parentReportID},
                    transaction: buildTaxTransaction('idDefault'),
                    allReportNVPs: {[`${ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS}${parentReportID}`]: parentReportNameValuePairs},
                    amount: '25',
                }),
            );

            // Then the write gets the expense report's RNVP, which it needs to tell a formula title from a manual one
            expect(mockUpdateMoneyRequestAmountAndCurrency).toHaveBeenCalledWith(expect.objectContaining({parentReportNameValuePairs}));
        });

        it('calls sendMoneyElsewhere on non-edit + skip-confirm + PAY (non-wallet)', () => {
            submitAmount(
                buildBaseArgs({
                    iouType: CONST.IOU.TYPE.PAY,
                    shouldSkipConfirmation: true,
                    paymentMethod: undefined,
                }),
            );

            expect(mockSendMoneyElsewhere).toHaveBeenCalledTimes(1);
            expect(mockSendMoneyWithWallet).not.toHaveBeenCalled();
        });

        it('calls sendMoneyWithWallet on non-edit + skip-confirm + PAY + EXPENSIFY payment method', () => {
            submitAmount(
                buildBaseArgs({
                    iouType: CONST.IOU.TYPE.PAY,
                    shouldSkipConfirmation: true,
                    paymentMethod: CONST.IOU.PAYMENT_TYPE.EXPENSIFY,
                }),
            );

            expect(mockSendMoneyWithWallet).toHaveBeenCalledTimes(1);
            expect(mockSendMoneyElsewhere).not.toHaveBeenCalled();
        });

        it('calls trackExpense on non-edit + skip-confirm + TRACK', () => {
            submitAmount(
                buildBaseArgs({
                    iouType: CONST.IOU.TYPE.TRACK,
                    shouldSkipConfirmation: true,
                }),
            );

            expect(mockTrackExpense).toHaveBeenCalledTimes(1);
        });

        it('tracks the skip-confirm expense with the draft at the optimistic transaction ID', () => {
            // Given transaction drafts that include one at the optimistic transaction ID
            const optimisticTransactionDraft = {...createRandomTransaction(1), transactionID: CONST.IOU.OPTIMISTIC_TRANSACTION_ID};
            const otherDraft = {...createRandomTransaction(2), transactionID: 'other-draft'};

            // When a tracked expense that skips confirmation is submitted
            submitAmount(
                buildBaseArgs({
                    iouType: CONST.IOU.TYPE.TRACK,
                    shouldSkipConfirmation: true,
                    transactionDrafts: {
                        [otherDraft.transactionID]: otherDraft,
                        [CONST.IOU.OPTIMISTIC_TRANSACTION_ID]: optimisticTransactionDraft,
                    },
                }),
            );

            // Then the expense is tracked with that draft, which it is built from
            expect(mockTrackExpense).toHaveBeenCalledWith(expect.objectContaining({existingTransactionDraft: optimisticTransactionDraft}));
        });

        it('calls requestMoney on non-edit + skip-confirm + SUBMIT', () => {
            submitAmount(
                buildBaseArgs({
                    iouType: CONST.IOU.TYPE.SUBMIT,
                    shouldSkipConfirmation: true,
                }),
            );

            expect(mockRequestMoney).toHaveBeenCalledTimes(1);
        });

        it('requests the skip-confirm expense with the given current user details', () => {
            // Given current user details with a display name and avatar
            const currentUserPersonalDetails: PersonalDetails = {
                accountID: CURRENT_USER_ACCOUNT_ID,
                login: 'me@test.com',
                displayName: 'Me Tester',
                avatar: 'https://example.com/me.png',
            };

            // When a skip-confirm expense is submitted for another person
            submitAmount(
                buildBaseArgs({
                    iouType: CONST.IOU.TYPE.SUBMIT,
                    shouldSkipConfirmation: true,
                    currentUserPersonalDetails,
                }),
            );

            // Then the expense is requested with those current user details
            expect(mockRequestMoney).toHaveBeenCalledWith(expect.objectContaining({currentUserPersonalDetails}));
        });

        it('requests the skip-confirm expense with the RNVP collection', () => {
            // Given an RNVP collection in the submit args
            // eslint-disable-next-line @typescript-eslint/naming-convention
            const allReportNVPs = {[`${ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS}1`]: {private_isArchived: ''}};

            // When a skip-confirm expense is submitted for another person
            submitAmount(
                buildBaseArgs({
                    iouType: CONST.IOU.TYPE.SUBMIT,
                    shouldSkipConfirmation: true,
                    allReportNVPs,
                }),
            );

            // Then the expense is requested with that collection, so requestMoney doesn't have to read the RNVPs from the Onyx cache
            expect(mockRequestMoney).toHaveBeenCalledWith(expect.objectContaining({allReportNameValuePairs: allReportNVPs}));
        });

        it('calls requestMoney on non-edit + skip-confirm + REQUEST', () => {
            submitAmount(
                buildBaseArgs({
                    iouType: CONST.IOU.TYPE.REQUEST,
                    shouldSkipConfirmation: true,
                }),
            );

            expect(mockRequestMoney).toHaveBeenCalledTimes(1);
        });

        it('calls setTransactionReport when CREATE iouType + no report context + default expense policy applies', () => {
            const defaultExpensePolicy: OnyxEntry<Policy> = {
                id: 'policy-1',
                type: CONST.POLICY.TYPE.TEAM,
                role: CONST.POLICY.ROLE.ADMIN,
                name: 'Test Workspace',
                owner: 'me@test.com',
                outputCurrency: CONST.CURRENCY.USD,
                autoReporting: false,
            } as Policy;

            submitAmount(
                buildBaseArgs({
                    iouType: CONST.IOU.TYPE.CREATE,
                    report: undefined,
                    transaction: undefined,
                    defaultExpensePolicy,
                }),
            );

            expect(mockSetTransactionReport).toHaveBeenCalledTimes(1);
        });

        it('navigateBack is called on edit when amount and currency are unchanged', () => {
            const navigateBack = jest.fn();
            const tx: Transaction = {
                transactionID: 'tx-1',
                amount: -1000,
                currency: CONST.CURRENCY.USD,
                created: '2024-01-01',
                merchant: 'Test',
                reportID: 'report-100',
                comment: {},
            };

            submitAmount(
                buildBaseArgs({
                    action: CONST.IOU.ACTION.EDIT,
                    transaction: tx,
                    selectedCurrency: CONST.CURRENCY.USD,
                    amount: '10',
                    navigateBack,
                }),
            );

            expect(navigateBack).toHaveBeenCalledTimes(1);
            expect(mockUpdateMoneyRequestAmountAndCurrency).not.toHaveBeenCalled();
        });

        it('calls setDraftSplitTransaction on edit + split bill', () => {
            const splitDraft: Transaction = {
                transactionID: 'split-1',
                amount: -1000,
                currency: CONST.CURRENCY.USD,
                created: '2024-01-01',
                merchant: 'Test',
                reportID: 'report-100',
                comment: {},
            };

            submitAmount(
                buildBaseArgs({
                    action: CONST.IOU.ACTION.EDIT,
                    iouType: CONST.IOU.TYPE.SPLIT,
                    transaction: splitDraft,
                    splitDraftTransaction: splitDraft,
                    selectedCurrency: CONST.CURRENCY.USD,
                    amount: '25',
                }),
            );

            expect(mockSetDraftSplitTransaction).toHaveBeenCalledTimes(1);
            expect(mockUpdateMoneyRequestAmountAndCurrency).not.toHaveBeenCalled();
        });

        it('calls updateMoneyRequestAmountAndCurrency on edit + non-split when amount changes', () => {
            const tx: Transaction = {
                transactionID: 'tx-1',
                amount: -1000,
                currency: CONST.CURRENCY.USD,
                created: '2024-01-01',
                merchant: 'Test',
                reportID: 'report-100',
                comment: {},
            };

            submitAmount(
                buildBaseArgs({
                    action: CONST.IOU.ACTION.EDIT,
                    transaction: tx,
                    selectedCurrency: CONST.CURRENCY.USD,
                    amount: '99',
                }),
            );

            expect(mockUpdateMoneyRequestAmountAndCurrency).toHaveBeenCalledTimes(1);
            expect(mockUpdateMoneyRequestAmountAndCurrency).toHaveBeenCalledWith(
                expect.objectContaining({
                    transactionID: 'tx-1',
                    currency: CONST.CURRENCY.USD,
                }),
            );
        });
    });
});
