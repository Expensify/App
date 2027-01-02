import {createTransaction, getMoneyRequestParticipantOptions, setMoneyRequestCommuterExclusionFields} from '@libs/actions/IOU/MoneyRequest';
import createDynamicRoute from '@libs/Navigation/helpers/dynamicRoutesUtils/createDynamicRoute';
import Navigation from '@libs/Navigation/Navigation';
import {getPolicyExpenseChat} from '@libs/ReportUtils';
import type {OptionData} from '@libs/ReportUtils';
import shouldUseDefaultExpensePolicy from '@libs/shouldUseDefaultExpensePolicy';

import handleMoneyRequestStepDistanceNavigation from '@pages/iou/request/step/IOURequestStepDistance/handleMoneyRequestStepDistanceNavigation';
import type {ReceiptFile} from '@pages/iou/request/step/IOURequestStepScan/types';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import ROUTES, {DYNAMIC_ROUTES} from '@src/ROUTES';
import type {Policy, PolicyTagLists, QuickAction, RecentWaypoint, ReportAction, ReportActions} from '@src/types/onyx';
import type {Participant} from '@src/types/onyx/IOU';
import type {SplitShares} from '@src/types/onyx/Transaction';

import type {OnyxEntry} from 'react-native-onyx';

import Onyx from 'react-native-onyx';

import type * as IOU from '../../../src/libs/actions/IOU';
import type * as SubmitWithDismissFirstMock from '../../__mocks__/submitWithDismissFirst';

import * as Split from '../../../src/libs/actions/IOU/Split';
import * as TrackExpense from '../../../src/libs/actions/IOU/TrackExpense';
import DistanceRequestUtils from '../../../src/libs/DistanceRequestUtils';
import createRandomPolicy from '../../utils/collections/policies';
import {createRandomReport, createSelfDM} from '../../utils/collections/reports';
import createRandomTransaction from '../../utils/collections/transaction';
import createMock from '../../utils/createMock';
import getOnyxValue from '../../utils/getOnyxValue';
import {convertToDisplayString, formatPhoneNumber, getCurrencyDecimalsLocal, getCurrencySymbolLocal, translateLocal} from '../../utils/TestHelper';
import waitForBatchedUpdates from '../../utils/waitForBatchedUpdates';

jest.mock('@libs/actions/IOU', () => {
    const actualNav = jest.requireActual<typeof IOU>('@libs/actions/IOU');
    return {
        ...actualNav,
    };
});

jest.mock('@libs/actions/IOU/TrackExpense', () => {
    const actual = jest.requireActual<typeof TrackExpense>('@libs/actions/IOU/TrackExpense');
    return {
        ...actual,
        trackExpense: jest.fn(),
        planTrackExpense: jest.fn(),
        commitTrackExpense: jest.fn(),
        planRequestMoney: jest.fn(),
        commitRequestMoney: jest.fn(),
    };
});

jest.mock('@libs/actions/IOU/Split', () => {
    const actualSplit = jest.requireActual<typeof Split>('@libs/actions/IOU/Split');
    return {
        ...actualSplit,
        planDistanceRequest: jest.fn(() => ({iouReport: undefined, chatReportID: 'distance-chat-id', transactionID: 'distance-written-id'})),
        commitDistanceRequest: jest.fn(),
        startSplitBill: jest.fn(),
        resetSplitShares: jest.fn(),
    };
});

jest.mock('@src/libs/Navigation/Navigation', () => ({
    navigate: jest.fn(),
    goBack: jest.fn(),
}));

jest.mock('@libs/ReportUtils', () => {
    // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment -- requireActual can't be typed without a restricted wildcard import of this module
    const actualReportUtils = jest.requireActual('@libs/ReportUtils');
    // eslint-disable-next-line @typescript-eslint/no-unsafe-return
    return {
        ...actualReportUtils,
        // eslint-disable-next-line @typescript-eslint/no-unsafe-argument, @typescript-eslint/no-unsafe-member-access
        getPolicyExpenseChat: jest.fn(actualReportUtils.getPolicyExpenseChat),
    };
});

// Pass-through spy so behavior is unchanged but the call args (incl. currentUserAccountID) can be asserted.
jest.mock('@libs/shouldUseDefaultExpensePolicy', () => {
    const actual = jest.requireActual<{default: typeof shouldUseDefaultExpensePolicy}>('@libs/shouldUseDefaultExpensePolicy');
    return {
        __esModule: true,
        default: jest.fn((...args: Parameters<typeof shouldUseDefaultExpensePolicy>) => actual.default(...args)),
    };
});

jest.mock('@libs/getCurrentPosition');

// Fire executeWrite synchronously so downstream writes can be asserted.
jest.mock('@libs/Navigation/helpers/submitWithDismissFirst', () => jest.requireActual<typeof SubmitWithDismissFirstMock>('../../__mocks__/submitWithDismissFirst'));
// Cleanup helpers are spies so the move-from-track cleanup-id contract can be asserted.
const mockCleanupAndNavigateAfterExpenseCreate = jest.fn();
const mockCleanupAfterExpenseCreate = jest.fn();
jest.mock('@libs/Navigation/helpers/cleanupAndNavigateAfterExpenseCreate', () => ({
    __esModule: true,
    default: (...args: unknown[]): void => {
        mockCleanupAndNavigateAfterExpenseCreate(...args);
    },
}));
jest.mock('@libs/Navigation/helpers/cleanupAfterExpenseCreate', () => ({
    __esModule: true,
    default: (...args: unknown[]): void => {
        mockCleanupAfterExpenseCreate(...args);
    },
}));

describe('MoneyRequest', () => {
    const currentUserAccountID = 111;
    const CURRENT_USER_EMAIL = 'test@example.com';
    const TEST_USER_ACCOUNT_ID = 123;
    const SELF_DM_REPORT_ID = '2';
    const TEST_LATITUDE = 37.7749;
    const TEST_LONGITUDE = -122.4194;

    beforeAll(() => {
        Onyx.init({
            keys: ONYXKEYS,
            initialKeyStates: {
                [ONYXKEYS.COLLECTION.SHARED_NVP_PRIVATE_USER_BILLING_GRACE_PERIOD_END]: null,
            },
        });
        return waitForBatchedUpdates();
    });

    describe('createTransaction', () => {
        const fakeTransaction = createRandomTransaction(1);
        const fakeReport = createRandomReport(1, CONST.REPORT.CHAT_TYPE.POLICY_EXPENSE_CHAT);

        const fileObj = new File([new Blob(['test'])], 'test.jpg', {type: 'image/jpeg'});
        const fakeReceiptFile: ReceiptFile = {transactionID: fakeTransaction.transactionID, file: fileObj, source: 12345};
        const fakeQuickAction: OnyxEntry<QuickAction> = {
            action: CONST.QUICK_ACTIONS.ASSIGN_TASK,
            chatReportID: 'quick_action_chat_123',
            targetAccountID: 789,
        };

        const selfDMReport = createSelfDM(Number(SELF_DM_REPORT_ID), TEST_USER_ACCOUNT_ID);

        const baseParams = {
            personalDetailsByLogins: {[CURRENT_USER_EMAIL]: {accountID: currentUserAccountID, login: CURRENT_USER_EMAIL}},
            isVendorMatchingBetaEnabled: false,
            conciergeChat: undefined,
            transactions: [fakeTransaction],
            iouType: CONST.IOU.TYPE.REQUEST,
            report: fakeReport,
            currentUserAccountID,
            currentUserEmail: CURRENT_USER_EMAIL,
            currentUserPersonalDetails: {accountID: currentUserAccountID, login: CURRENT_USER_EMAIL},
            shouldGenerateTransactionThreadReport: false,
            isASAPSubmitBetaEnabled: false,
            transactionViolations: {},
            files: [fakeReceiptFile],
            participant: {accountID: 222, login: 'test@test.com'},
            quickAction: fakeQuickAction,
            allTransactionDrafts: {},
            selfDMReport,
            isSelfTourViewed: false,
            personalDetails: {},
            recentWaypoints: [] as RecentWaypoint[],
            optimisticTransactionIDs: ['mock-txn-id'],
            optimisticChatReportID: undefined,
            currentUserLocalCurrency: undefined,
            delegateAccountID: undefined,
            isTrackIntentUser: false,
            isDraftChatReport: false,
            formatPhoneNumber,
            rules: undefined,
            allReportNameValuePairs: undefined,
        };

        beforeEach(async () => {
            baseParams.recentWaypoints = (await getOnyxValue(ONYXKEYS.NVP_RECENT_WAYPOINTS)) ?? [];
        });

        afterEach(() => {
            jest.clearAllMocks();
        });

        it('should call trackExpense for TRACK iouType', async () => {
            createTransaction({getCurrencyDecimals: getCurrencyDecimalsLocal, ...baseParams, iouType: CONST.IOU.TYPE.TRACK, allTransactionDrafts: {}, delegateAccountID: undefined});

            expect(TrackExpense.planTrackExpense).toHaveBeenCalledTimes(1);
            expect(TrackExpense.planRequestMoney).toHaveBeenCalledTimes(0);

            expect(TrackExpense.planTrackExpense).toHaveBeenCalledWith(
                expect.objectContaining({
                    report: fakeReport,
                    isDraftPolicy: false,
                    participantParams: expect.objectContaining({
                        payeeEmail: 'test@example.com',
                        payeeAccountID: 111,
                        participant: expect.objectContaining({accountID: 222, login: 'test@test.com'}),
                    }),
                    transactionParams: expect.objectContaining({
                        amount: 0,
                        currency: fakeTransaction.currency,
                        created: fakeTransaction.created,
                        receipt: expect.objectContaining({
                            source: fakeReceiptFile.source,
                            state: CONST.IOU.RECEIPT_STATE.SCAN_READY,
                        }),
                        billable: undefined,
                        reimbursable: true,
                        gpsPoint: undefined,
                    }),
                    isASAPSubmitBetaEnabled: false,
                }),
            );

            // Deferral is channel-driven; the action no longer receives a shouldDeferForSearch / shouldHandleNavigation flag.
            const lastTrackExpenseParams = jest.mocked(TrackExpense.planTrackExpense).mock.calls.at(-1)?.at(0);
            expect(lastTrackExpenseParams && 'shouldDeferForSearch' in lastTrackExpenseParams).toBeFalsy();
            expect(lastTrackExpenseParams && 'shouldHandleNavigation' in lastTrackExpenseParams).toBeFalsy();
        });

        it('threads the conciergeChat report through to trackExpense and requestMoney', () => {
            const conciergeChat = {reportID: 'concierge-create-transaction-1'};

            createTransaction({
                getCurrencyDecimals: getCurrencyDecimalsLocal,
                ...baseParams,
                conciergeChat,
                iouType: CONST.IOU.TYPE.TRACK,
            });
            expect(TrackExpense.planTrackExpense).toHaveBeenCalledWith(expect.objectContaining({conciergeChat}));

            createTransaction({
                getCurrencyDecimals: getCurrencyDecimalsLocal,
                ...baseParams,
                conciergeChat,
                iouType: CONST.IOU.TYPE.SEND,
            });
            expect(TrackExpense.planRequestMoney).toHaveBeenCalledWith(expect.objectContaining({conciergeChat}));
        });

        it('gives every receipt of one multi-scan the same flag scope, and the next multi-scan its own', () => {
            // Given two receipts scanned together
            const files = [
                {...fakeReceiptFile, transactionID: '111'},
                {...fakeReceiptFile, transactionID: '222'},
            ];

            // When their expenses are created, then the same is done again
            createTransaction({getCurrencyDecimals: getCurrencyDecimalsLocal, ...baseParams, files, iouType: CONST.IOU.TYPE.SUBMIT});
            createTransaction({getCurrencyDecimals: getCurrencyDecimalsLocal, ...baseParams, files, iouType: CONST.IOU.TYPE.SUBMIT});

            // Then the two expenses of a scan share a scope, so the second one isn't highlighted because of the first, and nothing carries over to the next scan
            const [firstScope, secondScope, nextScanScope] = jest.mocked(TrackExpense.planRequestMoney).mock.calls.map(([params]) => params.newTransactionFlagScope);
            expect(firstScope).toBeInstanceOf(Map);
            expect(secondScope).toBe(firstScope);
            expect(nextScanScope).not.toBe(firstScope);
        });

        it('plans the expense with the given current user details', () => {
            // Given current user details with a display name and avatar
            const currentUserPersonalDetails = {accountID: currentUserAccountID, login: CURRENT_USER_EMAIL, displayName: 'Current User', avatar: 'https://example.com/current-user.png'};

            // When an expense is created for another person
            createTransaction({getCurrencyDecimals: getCurrencyDecimalsLocal, ...baseParams, currentUserPersonalDetails, iouType: CONST.IOU.TYPE.SUBMIT});

            // Then the expense is planned with those current user details
            expect(TrackExpense.planRequestMoney).toHaveBeenCalledWith(expect.objectContaining({currentUserPersonalDetails}));
        });

        it('plans the expense with the RNVP collection it was given', () => {
            // Given an RNVP collection
            // eslint-disable-next-line @typescript-eslint/naming-convention
            const allReportNameValuePairs = {[`${ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS}1`]: {private_isArchived: ''}};

            // When an expense is created for another person with that collection
            createTransaction({getCurrencyDecimals: getCurrencyDecimalsLocal, ...baseParams, iouType: CONST.IOU.TYPE.SUBMIT, allReportNameValuePairs});

            // Then the expense is planned with the same collection, so planRequestMoney doesn't have to read the RNVPs from the Onyx cache
            expect(TrackExpense.planRequestMoney).toHaveBeenCalledWith(expect.objectContaining({allReportNameValuePairs}));
        });

        it('should call requestMoney for non-TRACK (SEND) iouType', () => {
            createTransaction({getCurrencyDecimals: getCurrencyDecimalsLocal, ...baseParams, iouType: CONST.IOU.TYPE.SEND, allTransactionDrafts: {}, delegateAccountID: undefined});

            expect(TrackExpense.planRequestMoney).toHaveBeenCalledTimes(1);
            expect(TrackExpense.planTrackExpense).toHaveBeenCalledTimes(0);

            expect(TrackExpense.planRequestMoney).toHaveBeenCalledWith(
                expect.objectContaining({
                    report: fakeReport,
                    participantParams: expect.objectContaining({
                        payeeEmail: 'test@example.com',
                        payeeAccountID: 111,
                        participant: expect.objectContaining({accountID: 222, login: 'test@test.com'}),
                    }),
                    gpsPoint: undefined,
                    transactionParams: expect.objectContaining({
                        amount: 0,
                        created: fakeTransaction.created,
                        currency: fakeTransaction.currency,
                        attendees: fakeTransaction.comment?.attendees,
                        merchant: '',
                        receipt: expect.objectContaining({
                            source: fakeReceiptFile.source,
                            state: CONST.IOU.RECEIPT_STATE.SCAN_READY,
                        }),
                        billable: undefined,
                        reimbursable: true,
                    }),
                    shouldGenerateTransactionThreadReport: false,
                    isASAPSubmitBetaEnabled: false,
                    currentUserAccountIDParam: 111,
                    currentUserEmailParam: 'test@example.com',
                    transactionViolations: {},
                }),
            );
        });

        it('should forward the caller-supplied policyTagList through policyParams to requestMoney', () => {
            const policyTagList = {Tag: {name: 'Tag', tags: {}, orderWeight: 0, required: false}} as PolicyTagLists;

            createTransaction({
                getCurrencyDecimals: getCurrencyDecimalsLocal,
                ...baseParams,
                iouType: CONST.IOU.TYPE.SEND,
                allTransactionDrafts: {},
                policyParams: {policy: undefined, policyTagList},
            });

            expect(TrackExpense.planRequestMoney).toHaveBeenCalledWith(
                expect.objectContaining({
                    policyParams: expect.objectContaining({policyTagList}),
                }),
            );
        });

        it('should forward the caller-supplied policyTagList through policyParams to trackExpense', () => {
            const policyTagList = {Tag: {name: 'Tag', tags: {}, orderWeight: 0, required: false}} as PolicyTagLists;

            createTransaction({
                getCurrencyDecimals: getCurrencyDecimalsLocal,
                ...baseParams,
                iouType: CONST.IOU.TYPE.TRACK,
                allTransactionDrafts: {},
                policyParams: {policy: undefined, policyTagList},
            });

            expect(TrackExpense.planTrackExpense).toHaveBeenCalledWith(
                expect.objectContaining({
                    policyParams: expect.objectContaining({policyTagList}),
                }),
            );
        });

        it('should not pass shouldDeferAPIWrite to the action (V2: deferral is channel-driven)', () => {
            const files = [
                {...fakeReceiptFile, transactionID: '111'},
                {...fakeReceiptFile, transactionID: '222'},
                {...fakeReceiptFile, transactionID: '333'},
            ];

            createTransaction({getCurrencyDecimals: getCurrencyDecimalsLocal, ...baseParams, iouType: CONST.IOU.TYPE.TRACK, files, allTransactionDrafts: {}, delegateAccountID: undefined});

            expect(TrackExpense.planTrackExpense).toHaveBeenCalledTimes(files.length);
            const trackExpenseCallsHaveDeferFlag = jest.mocked(TrackExpense.planTrackExpense).mock.calls.some(([params]) => !!params && 'shouldDeferAPIWrite' in params);
            expect(trackExpenseCallsHaveDeferFlag).toBe(false);
        });

        it('should default receipt source and state correctly when file is missing', () => {
            const files = [{...fakeReceiptFile, file: undefined}];

            createTransaction({getCurrencyDecimals: getCurrencyDecimalsLocal, ...baseParams, files, allTransactionDrafts: {}, delegateAccountID: undefined});

            expect(TrackExpense.planRequestMoney).toHaveBeenCalledWith(
                expect.objectContaining({
                    transactionParams: expect.objectContaining({
                        receipt: expect.objectContaining({
                            source: 12345,
                            state: CONST.IOU.RECEIPT_STATE.SCAN_READY,
                        }),
                    }),
                }),
            );
        });

        it('should default currentUserEmail to empty for requestMoney when not provided', () => {
            createTransaction({getCurrencyDecimals: getCurrencyDecimalsLocal, ...baseParams, currentUserEmail: undefined, allTransactionDrafts: {}, delegateAccountID: undefined});

            expect(TrackExpense.planRequestMoney).toHaveBeenCalledWith(
                expect.objectContaining({
                    currentUserEmailParam: '',
                }),
            );
        });

        it('should pass existingTransactionDraft and draftTransactionIDs to requestMoney when allTransactionDrafts is provided', () => {
            const draftTransaction = createRandomTransaction(99);
            const linkedAction = {
                reportActionID: 'action1',
                actionName: CONST.REPORT.ACTIONS.TYPE.IOU,
                created: '',
                reportID: 'report456',
                originalMessage: {
                    IOUTransactionID: draftTransaction.transactionID,
                    type: CONST.IOU.REPORT_ACTION_TYPE.CREATE,
                },
            };
            const transactionWithLinkedAction = {
                ...fakeTransaction,
                linkedTrackedExpenseReportAction: linkedAction,
            };

            createTransaction({
                getCurrencyDecimals: getCurrencyDecimalsLocal,
                ...baseParams,
                transactions: [transactionWithLinkedAction],
                allTransactionDrafts: {
                    [draftTransaction.transactionID]: draftTransaction,
                },
                delegateAccountID: undefined,
            });

            expect(TrackExpense.planRequestMoney).toHaveBeenCalledWith(
                expect.objectContaining({
                    existingTransactionDraft: draftTransaction,
                    draftTransactionIDs: [draftTransaction.transactionID],
                }),
            );
        });

        it('should default draftTransactionIDs to empty array when allTransactionDrafts is undefined', () => {
            createTransaction({getCurrencyDecimals: getCurrencyDecimalsLocal, ...baseParams, allTransactionDrafts: undefined, delegateAccountID: undefined});

            expect(TrackExpense.planRequestMoney).toHaveBeenCalledWith(
                expect.objectContaining({
                    draftTransactionIDs: [],
                }),
            );
        });

        it('should pass billable and reimbursable flags to trackExpense', () => {
            createTransaction({
                getCurrencyDecimals: getCurrencyDecimalsLocal,
                ...baseParams,
                iouType: CONST.IOU.TYPE.TRACK,
                billable: true,
                reimbursable: false,
                delegateAccountID: undefined,
            });

            expect(TrackExpense.planTrackExpense).toHaveBeenCalledWith(
                expect.objectContaining({
                    transactionParams: expect.objectContaining({
                        billable: true,
                        reimbursable: false,
                    }),
                }),
            );
        });

        it('should pass undefined existingTransactionDraft when no matching draft exists', () => {
            createTransaction({getCurrencyDecimals: getCurrencyDecimalsLocal, ...baseParams, allTransactionDrafts: {}, delegateAccountID: undefined});

            expect(TrackExpense.planRequestMoney).toHaveBeenCalledWith(
                expect.objectContaining({
                    existingTransactionDraft: undefined,
                    draftTransactionIDs: [],
                }),
            );
        });

        // getMoneyRequestInformation derives isScanRequest from existingTransaction; dropping it would silently downgrade a scanned receipt to a manual request.
        it('should pass the receipt transaction as existingTransaction to requestMoney', () => {
            createTransaction({getCurrencyDecimals: getCurrencyDecimalsLocal, ...baseParams});

            expect(TrackExpense.planRequestMoney).toHaveBeenCalledWith(expect.objectContaining({existingTransaction: fakeTransaction}));
        });

        it('should pass the receipt transaction as existingTransaction to trackExpense', () => {
            createTransaction({getCurrencyDecimals: getCurrencyDecimalsLocal, ...baseParams, iouType: CONST.IOU.TYPE.TRACK});

            expect(TrackExpense.planTrackExpense).toHaveBeenCalledWith(expect.objectContaining({existingTransaction: fakeTransaction}));
        });

        it('plans the tracked expense with the draft at the optimistic transaction ID', () => {
            // Given transaction drafts that include one at the optimistic transaction ID
            const optimisticTransactionDraft = {...fakeTransaction, transactionID: CONST.IOU.OPTIMISTIC_TRANSACTION_ID};
            const otherDraft = {...fakeTransaction, transactionID: 'other-draft'};

            // When a tracked expense is created
            createTransaction({
                getCurrencyDecimals: getCurrencyDecimalsLocal,
                ...baseParams,
                iouType: CONST.IOU.TYPE.TRACK,
                allTransactionDrafts: {
                    [otherDraft.transactionID]: otherDraft,
                    [CONST.IOU.OPTIMISTIC_TRANSACTION_ID]: optimisticTransactionDraft,
                },
                delegateAccountID: undefined,
            });

            // Then it is planned with that draft, which the expense is built from when its own transaction is missing
            expect(TrackExpense.planTrackExpense).toHaveBeenCalledWith(expect.objectContaining({existingTransactionDraft: optimisticTransactionDraft}));
        });

        it('should compute draftTransactionIDs from allTransactionDrafts', () => {
            const draft1 = createRandomTransaction(101);
            const draft2 = createRandomTransaction(102);

            createTransaction({
                getCurrencyDecimals: getCurrencyDecimalsLocal,
                ...baseParams,
                allTransactionDrafts: {
                    [draft1.transactionID]: draft1,
                    [draft2.transactionID]: draft2,
                },
                delegateAccountID: undefined,
            });

            expect(TrackExpense.planRequestMoney).toHaveBeenCalledWith(
                expect.objectContaining({
                    draftTransactionIDs: expect.arrayContaining([draft1.transactionID, draft2.transactionID]),
                }),
            );
        });

        it('should pass gpsPoint to trackExpense when provided', () => {
            const gpsPoint = {lat: TEST_LATITUDE, long: TEST_LONGITUDE};
            createTransaction({getCurrencyDecimals: getCurrencyDecimalsLocal, ...baseParams, iouType: CONST.IOU.TYPE.TRACK, gpsPoint, delegateAccountID: undefined});

            expect(TrackExpense.planTrackExpense).toHaveBeenCalledWith(
                expect.objectContaining({
                    transactionParams: expect.objectContaining({
                        gpsPoint,
                    }),
                }),
            );
        });

        it('should pass default tax code from policy when transaction has no taxCode (trackExpense)', () => {
            const policyWithTax = {
                ...createRandomPolicy(10, CONST.POLICY.TYPE.TEAM),
                outputCurrency: CONST.CURRENCY.USD,
                taxRates: {
                    defaultExternalID: 'TAX_DEFAULT_123',
                    foreignTaxDefault: 'TAX_FOREIGN_456',
                    defaultValue: '',
                    name: 'Tax',
                    taxes: {},
                },
            };
            const transactionWithoutTax = {
                ...fakeTransaction,
                taxCode: undefined,
                taxAmount: undefined,
                currency: CONST.CURRENCY.USD,
            };

            createTransaction({
                getCurrencyDecimals: getCurrencyDecimalsLocal,
                ...baseParams,
                iouType: CONST.IOU.TYPE.TRACK,
                transactions: [transactionWithoutTax],
                policyParams: {policy: policyWithTax},
                delegateAccountID: undefined,
            });

            expect(TrackExpense.planTrackExpense).toHaveBeenCalledWith(
                expect.objectContaining({
                    transactionParams: expect.objectContaining({
                        taxCode: 'TAX_DEFAULT_123',
                        taxAmount: 0,
                    }),
                }),
            );
        });

        it('should pass default tax code from policy when transaction has no taxCode (requestMoney)', () => {
            const policyWithTax = {
                ...createRandomPolicy(11, CONST.POLICY.TYPE.TEAM),
                outputCurrency: CONST.CURRENCY.USD,
                taxRates: {
                    defaultExternalID: 'TAX_DEFAULT_789',
                    foreignTaxDefault: 'TAX_FOREIGN_012',
                    defaultValue: '',
                    name: 'Tax',
                    taxes: {},
                },
            };
            const transactionWithoutTax = {
                ...fakeTransaction,
                taxCode: undefined,
                taxAmount: undefined,
                currency: CONST.CURRENCY.USD,
            };

            createTransaction({
                getCurrencyDecimals: getCurrencyDecimalsLocal,
                ...baseParams,
                iouType: CONST.IOU.TYPE.REQUEST,
                transactions: [transactionWithoutTax],
                policyParams: {policy: policyWithTax},
                delegateAccountID: undefined,
            });

            expect(TrackExpense.planRequestMoney).toHaveBeenCalledWith(
                expect.objectContaining({
                    transactionParams: expect.objectContaining({
                        taxCode: 'TAX_DEFAULT_789',
                        taxAmount: 0,
                    }),
                }),
            );
        });

        it('should use transaction taxCode when it exists instead of default', () => {
            const policyWithTax = {
                ...createRandomPolicy(12, CONST.POLICY.TYPE.TEAM),
                outputCurrency: CONST.CURRENCY.USD,
                taxRates: {
                    defaultExternalID: 'TAX_DEFAULT_SHOULD_NOT_USE',
                    foreignTaxDefault: 'TAX_FOREIGN_SHOULD_NOT_USE',
                    defaultValue: '',
                    name: 'Tax',
                    taxes: {},
                },
            };
            const transactionWithTax = {
                ...fakeTransaction,
                taxCode: 'TAX_CUSTOM_999',
                taxAmount: 500,
                currency: CONST.CURRENCY.USD,
            };

            createTransaction({
                getCurrencyDecimals: getCurrencyDecimalsLocal,
                ...baseParams,
                iouType: CONST.IOU.TYPE.TRACK,
                transactions: [transactionWithTax],
                policyParams: {policy: policyWithTax},
                delegateAccountID: undefined,
            });

            expect(TrackExpense.planTrackExpense).toHaveBeenCalledWith(
                expect.objectContaining({
                    transactionParams: expect.objectContaining({
                        taxCode: 'TAX_CUSTOM_999',
                        taxAmount: 500,
                    }),
                }),
            );
        });

        it('should pass empty taxCode and zero taxAmount when no policy and no transaction tax', () => {
            const transactionWithoutTax = {
                ...fakeTransaction,
                taxCode: undefined,
                taxAmount: undefined,
            };

            createTransaction({
                getCurrencyDecimals: getCurrencyDecimalsLocal,
                ...baseParams,
                iouType: CONST.IOU.TYPE.REQUEST,
                transactions: [transactionWithoutTax],
                policyParams: undefined,
                delegateAccountID: undefined,
            });

            expect(TrackExpense.planRequestMoney).toHaveBeenCalledWith(
                expect.objectContaining({
                    transactionParams: expect.objectContaining({
                        taxCode: '',
                        taxAmount: 0,
                    }),
                }),
            );
        });

        it('should call requestMoney once per file', () => {
            const files = [
                {...fakeReceiptFile, transactionID: '111'},
                {...fakeReceiptFile, transactionID: '222'},
                {...fakeReceiptFile, transactionID: '333'},
            ];

            createTransaction({getCurrencyDecimals: getCurrencyDecimalsLocal, ...baseParams, iouType: CONST.IOU.TYPE.SEND, files, allTransactionDrafts: {}});

            expect(TrackExpense.planRequestMoney).toHaveBeenCalledTimes(files.length);
        });

        it('should fall back to requestMoney when iouType is TRACK but report is null', () => {
            createTransaction({getCurrencyDecimals: getCurrencyDecimalsLocal, ...baseParams, iouType: CONST.IOU.TYPE.TRACK, report: undefined, allTransactionDrafts: {}});

            expect(TrackExpense.planRequestMoney).toHaveBeenCalledTimes(1);
            expect(TrackExpense.planTrackExpense).not.toHaveBeenCalled();
        });

        it('should pass policyRecentlyUsedCurrencies to requestMoney when provided', () => {
            const policyRecentlyUsedCurrencies = ['USD', 'EUR', 'GBP'];

            createTransaction({getCurrencyDecimals: getCurrencyDecimalsLocal, ...baseParams, policyRecentlyUsedCurrencies, allTransactionDrafts: {}});

            expect(TrackExpense.planRequestMoney).toHaveBeenCalledWith(
                expect.objectContaining({
                    policyRecentlyUsedCurrencies,
                }),
            );
        });

        it('should default policyRecentlyUsedCurrencies to empty array for requestMoney when not provided', () => {
            createTransaction({getCurrencyDecimals: getCurrencyDecimalsLocal, ...baseParams, policyRecentlyUsedCurrencies: undefined, allTransactionDrafts: {}});

            expect(TrackExpense.planRequestMoney).toHaveBeenCalledWith(
                expect.objectContaining({
                    policyRecentlyUsedCurrencies: [],
                }),
            );
        });

        it('should pass introSelected to trackExpense when provided', () => {
            const introSelected = {choice: CONST.ONBOARDING_CHOICES.MANAGE_TEAM, inviteType: CONST.ONBOARDING_INVITE_TYPES.IOU};

            createTransaction({getCurrencyDecimals: getCurrencyDecimalsLocal, ...baseParams, iouType: CONST.IOU.TYPE.TRACK, introSelected, allTransactionDrafts: {}});

            expect(TrackExpense.planTrackExpense).toHaveBeenCalledWith(
                expect.objectContaining({
                    introSelected,
                }),
            );
        });

        it('should pass draftTransactionIDs to trackExpense', () => {
            const draft1 = createRandomTransaction(201);
            const draft2 = createRandomTransaction(202);

            createTransaction({
                getCurrencyDecimals: getCurrencyDecimalsLocal,
                ...baseParams,
                iouType: CONST.IOU.TYPE.TRACK,
                allTransactionDrafts: {
                    [draft1.transactionID]: draft1,
                    [draft2.transactionID]: draft2,
                },
            });

            expect(TrackExpense.planTrackExpense).toHaveBeenCalledWith(
                expect.objectContaining({
                    draftTransactionIDs: expect.arrayContaining([draft1.transactionID, draft2.transactionID]),
                }),
            );
        });

        it('should default reimbursable to true when not explicitly provided', () => {
            createTransaction({getCurrencyDecimals: getCurrencyDecimalsLocal, ...baseParams, iouType: CONST.IOU.TYPE.TRACK, allTransactionDrafts: {}});

            expect(TrackExpense.planTrackExpense).toHaveBeenCalledWith(
                expect.objectContaining({
                    transactionParams: expect.objectContaining({
                        reimbursable: true,
                    }),
                }),
            );
        });

        it('should match transaction data by transactionID from the receipt file', () => {
            const transaction1 = {...createRandomTransaction(301), currency: 'EUR', created: '2025-01-01'};
            const transaction2 = {...createRandomTransaction(302), currency: 'GBP', created: '2025-06-15'};

            const files = [{...fakeReceiptFile, transactionID: transaction2.transactionID}];

            createTransaction({
                getCurrencyDecimals: getCurrencyDecimalsLocal,
                ...baseParams,
                iouType: CONST.IOU.TYPE.SEND,
                transactions: [transaction1, transaction2],
                files,
                allTransactionDrafts: {},
            });

            expect(TrackExpense.planRequestMoney).toHaveBeenCalledWith(
                expect.objectContaining({
                    transactionParams: expect.objectContaining({
                        currency: 'GBP',
                        created: '2025-06-15',
                    }),
                }),
            );
        });

        it('should pass each UI-provided optimistic transaction ID to the per-file write (so the UI can target the same id for nav)', () => {
            createTransaction({
                getCurrencyDecimals: getCurrencyDecimalsLocal,
                ...baseParams,
                iouType: CONST.IOU.TYPE.REQUEST,
                optimisticTransactionIDs: ['ui-id-1'],
                allTransactionDrafts: {},
                delegateAccountID: undefined,
            });
            const requestMoneyArg = jest.mocked(TrackExpense.planRequestMoney).mock.calls.at(0)?.at(0);
            expect(requestMoneyArg?.optimisticTransactionID).toBe('ui-id-1');
        });

        it('should forward the UI-resolved optimisticChatReportID to requestMoney (so the action builds the chat with the same id the UI navigates to)', () => {
            createTransaction({
                getCurrencyDecimals: getCurrencyDecimalsLocal,
                ...baseParams,
                iouType: CONST.IOU.TYPE.REQUEST,
                report: undefined,
                participant: {accountID: 222, login: 'test@test.com'},
                optimisticChatReportID: 'ui-resolved-chat',
                allTransactionDrafts: {},
                delegateAccountID: undefined,
            });
            const requestMoneyArg = jest.mocked(TrackExpense.planRequestMoney).mock.calls.at(0)?.at(0);
            expect(requestMoneyArg?.optimisticChatReportID).toBe('ui-resolved-chat');
        });

        it('should defer auto-submit for non-final receipts and carry existingIOUReport across a multi-file batch', () => {
            // Given a multi-file receipt batch on a workspace chat without ASAP Submit beta
            const firstIOUReport = createRandomReport(50, undefined);
            const firstReportPreviewAction = createMock<ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.REPORT_PREVIEW>>({reportActionID: 'preview-1'});
            const firstPlan = createMock<NonNullable<ReturnType<typeof TrackExpense.planRequestMoney>>>({
                iouReport: firstIOUReport,
                reportPreviewAction: firstReportPreviewAction,
                transactionID: 'tx-1',
            });
            jest.mocked(TrackExpense.planRequestMoney).mockReturnValueOnce(firstPlan);
            const files = [
                {...fakeReceiptFile, transactionID: '111'},
                {...fakeReceiptFile, transactionID: '222'},
                {...fakeReceiptFile, transactionID: '333'},
            ];

            // When createTransaction processes the batch
            createTransaction({getCurrencyDecimals: getCurrencyDecimalsLocal, ...baseParams, files, allTransactionDrafts: {}, delegateAccountID: undefined});

            // Then earlier receipts defer auto-submit, the planned receipt is written, and the next receipt reuses its report and preview
            expect(jest.mocked(TrackExpense.planRequestMoney).mock.calls.map(([params]) => params.shouldDeferAutoSubmit)).toEqual([true, true, false]);
            expect(TrackExpense.commitRequestMoney).toHaveBeenCalledWith(firstPlan);
            expect(jest.mocked(TrackExpense.planRequestMoney).mock.calls.at(1)?.at(0)?.existingIOUReport).toBe(firstIOUReport);
            expect(jest.mocked(TrackExpense.planRequestMoney).mock.calls.at(1)?.at(0)?.existingReportPreviewAction).toBe(firstReportPreviewAction);
        });

        it('should commit each planned tracked receipt and carry its report to the next receipt, skipping a receipt that cannot be planned', () => {
            // Given a two-receipt tracked batch where only the first receipt can be planned
            const firstIOUReport = createRandomReport(60, undefined);
            const firstReportPreviewAction = createMock<ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.REPORT_PREVIEW>>({reportActionID: 'track-preview-1'});
            const firstPlan = createMock<NonNullable<ReturnType<typeof TrackExpense.planTrackExpense>>>({
                iouReport: firstIOUReport,
                reportPreviewAction: firstReportPreviewAction,
                transactionID: 'track-tx-1',
            });
            jest.mocked(TrackExpense.planTrackExpense).mockReturnValueOnce(firstPlan).mockReturnValueOnce(undefined);
            const files = [
                {...fakeReceiptFile, transactionID: '111'},
                {...fakeReceiptFile, transactionID: '222'},
            ];

            // When createTransaction tracks the batch
            createTransaction({getCurrencyDecimals: getCurrencyDecimalsLocal, ...baseParams, iouType: CONST.IOU.TYPE.TRACK, files, allTransactionDrafts: {}, delegateAccountID: undefined});

            // Then only the planned receipt is written, and the second receipt is planned against the first receipt's report and preview
            expect(TrackExpense.commitTrackExpense).toHaveBeenCalledTimes(1);
            expect(TrackExpense.commitTrackExpense).toHaveBeenCalledWith(firstPlan);
            expect(jest.mocked(TrackExpense.planTrackExpense).mock.calls.at(1)?.at(0)?.existingIOUReport).toBe(firstIOUReport);
            expect(jest.mocked(TrackExpense.planTrackExpense).mock.calls.at(1)?.at(0)?.existingReportPreviewAction).toBe(firstReportPreviewAction);
        });

        it('should not defer auto-submit for multi-file scan batches on a chat report when ASAP Submit beta is enabled', () => {
            // Given two scan transactions submitted on a chat report under ASAP Submit beta
            const firstReceiptTransaction = {...createRandomTransaction(11), transactionID: '111', iouRequestType: CONST.IOU.REQUEST_TYPE.SCAN};
            const secondReceiptTransaction = {...createRandomTransaction(12), transactionID: '222', iouRequestType: CONST.IOU.REQUEST_TYPE.SCAN};
            const files = [
                {...fakeReceiptFile, transactionID: '111'},
                {...fakeReceiptFile, transactionID: '222'},
            ];

            // When createTransaction processes the batch
            createTransaction({
                getCurrencyDecimals: getCurrencyDecimalsLocal,
                ...baseParams,
                isASAPSubmitBetaEnabled: true,
                transactions: [firstReceiptTransaction, secondReceiptTransaction],
                files,
                allTransactionDrafts: {},
                delegateAccountID: undefined,
            });

            // Then neither receipt defers auto-submit because each scan creates its own report
            expect(jest.mocked(TrackExpense.planRequestMoney).mock.calls.map(([params]) => params.shouldDeferAutoSubmit)).toEqual([false, false]);
        });
    });

    describe('handleMoneyRequestStepDistanceNavigation', () => {
        const fakeReport = createRandomReport(1, CONST.REPORT.CHAT_TYPE.POLICY_EXPENSE_CHAT);
        const fakeTransaction = createRandomTransaction(1);
        const fakePolicy = createRandomPolicy(1, CONST.POLICY.TYPE.TEAM);
        const fakeQuickAction: OnyxEntry<QuickAction> = {
            action: CONST.QUICK_ACTIONS.ASSIGN_TASK,
            chatReportID: '555',
            targetAccountID: 789,
        };
        const backTo = ROUTES.REPORT_WITH_ID.getRoute('123');
        const firstSplitParticipantID = '100';
        const secondSplitParticipantID = '101';

        const selfDMReport = createSelfDM(Number(SELF_DM_REPORT_ID), TEST_USER_ACCOUNT_ID);
        const CURRENT_USER_LOGIN = 'test@test.com';
        const CURRENT_USER_ACCOUNT_ID = 1;

        const baseParams = {
            personalDetailsByLogins: {[CURRENT_USER_LOGIN]: {accountID: CURRENT_USER_ACCOUNT_ID, login: CURRENT_USER_LOGIN}},
            isVendorMatchingBetaEnabled: false,
            iouType: CONST.IOU.TYPE.CREATE,
            report: fakeReport,
            policy: fakePolicy,
            transaction: fakeTransaction,
            reportID: '1',
            transactionID: '121',
            personalDetails: {},
            waypoints: {},
            currentUserLogin: CURRENT_USER_LOGIN,
            currentUserAccountID: CURRENT_USER_ACCOUNT_ID,
            currentUserPersonalDetails: {
                accountID: CURRENT_USER_ACCOUNT_ID,
                login: CURRENT_USER_LOGIN,
                email: CURRENT_USER_LOGIN,
            },
            backToReport: undefined,
            shouldSkipConfirmation: false,
            defaultExpensePolicy: undefined,
            isArchivedExpenseReport: false,
            isAutoReporting: false,
            isASAPSubmitBetaEnabled: false,
            transactionViolations: {},
            lastSelectedDistanceRates: {},
            setDistanceRequestData: jest.fn(),
            translate: jest.fn().mockReturnValue('Pending...'),
            quickAction: fakeQuickAction,
            selfDMReport,
            recentWaypoints: [] as RecentWaypoint[],
            optimisticTransactionID: 'mock-txn-id',
            optimisticChatReportID: 'mock-chat-id',
            isDraftChatReport: false,
            isSelfTourViewed: false,
            amountOwed: 0,
            draftTransactionIDs: undefined,
            userBillingGracePeriodEnds: undefined,
            conciergeChat: undefined,
            action: CONST.IOU.ACTION.CREATE,
            currentUserLocalCurrency: undefined,
            policyTagList: {},
            isTrackIntentUser: false,
            formatPhoneNumber,
            delegateAccountID: undefined,
            participants: getMoneyRequestParticipantOptions({
                currentUserAccountID: CURRENT_USER_ACCOUNT_ID,
                report: fakeReport,
                policy: fakePolicy,
                personalDetails: {},
                conciergeReportID: undefined,
                privateIsArchived: false,
                rules: undefined,
                reportAttributesDerived: {},
                reportDraft: undefined,
                translate: translateLocal,
                convertToDisplayString,
                dateFnsLocale: undefined,
                formatPhoneNumber,
            }),
            participantsPolicyTags: {},
            rules: undefined,
            chatReportPreviewActions: undefined,
            existingTransactionDraft: undefined,
        };
        const splitShares: SplitShares = {
            [firstSplitParticipantID]: {
                amount: 10,
            },
            [secondSplitParticipantID]: {
                amount: 10,
            },
        };

        beforeEach(async () => {
            baseParams.recentWaypoints = (await getOnyxValue(ONYXKEYS.NVP_RECENT_WAYPOINTS)) ?? [];
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${fakeReport.reportID}`, {
                ...fakeReport,
                participants: {
                    [TEST_USER_ACCOUNT_ID]: {
                        notificationPreference: CONST.REPORT.NOTIFICATION_PREFERENCE.ALWAYS,
                        role: CONST.REPORT.ROLE.MEMBER,
                    },
                },
            });
        });

        afterEach(async () => {
            await Onyx.clear();
            jest.clearAllMocks();
        });

        it('should go back when backTo is provided', () => {
            handleMoneyRequestStepDistanceNavigation({
                getCurrencyDecimals: getCurrencyDecimalsLocal,
                ...baseParams,
                backTo,
                draftTransactionIDs: [baseParams.transactionID],
                delegateAccountID: undefined,
                getCurrencySymbol: getCurrencySymbolLocal,
                policyDraft: undefined,
            });

            expect(Navigation.goBack).toHaveBeenCalledWith(backTo);
        });

        it('should default draftTransactionIDs to empty array when undefined is passed', () => {
            handleMoneyRequestStepDistanceNavigation({
                getCurrencyDecimals: getCurrencyDecimalsLocal,
                ...baseParams,
                backTo,
                draftTransactionIDs: undefined,
                delegateAccountID: undefined,
                getCurrencySymbol: getCurrencySymbolLocal,
                policyDraft: undefined,
            });

            expect(Navigation.goBack).toHaveBeenCalledWith(backTo);
        });

        it('should call resetSplitShares when splitShares exists for transaction and not from manual distance step', () => {
            const splitTransaction = {
                ...fakeTransaction,
                splitShares,
            };

            handleMoneyRequestStepDistanceNavigation({
                getCurrencyDecimals: getCurrencyDecimalsLocal,
                ...baseParams,
                transaction: splitTransaction,
                manualDistance: undefined,
                shouldSkipConfirmation: true,
                iouType: CONST.IOU.TYPE.TRACK,
                draftTransactionIDs: [baseParams.transactionID],
                delegateAccountID: undefined,
                getCurrencySymbol: getCurrencySymbolLocal,
                policyDraft: undefined,
            });

            expect(Split.resetSplitShares).toHaveBeenCalledWith(splitTransaction, undefined, undefined, 1, getCurrencyDecimalsLocal);
        });

        it('threads the conciergeChat report through to trackExpense when skipping confirmation', () => {
            const conciergeChat = {reportID: 'concierge-distance-1'};
            handleMoneyRequestStepDistanceNavigation({
                getCurrencyDecimals: getCurrencyDecimalsLocal,
                ...baseParams,
                conciergeChat,
                manualDistance: 20,
                shouldSkipConfirmation: true,
                iouType: CONST.IOU.TYPE.TRACK,
                draftTransactionIDs: [baseParams.transactionID],
                delegateAccountID: undefined,
                getCurrencySymbol: getCurrencySymbolLocal,
                policyDraft: undefined,
            });

            expect(TrackExpense.trackExpense).toHaveBeenCalledWith(expect.objectContaining({conciergeChat}));
        });

        it('threads currentUserPersonalDetails through to trackExpense when skipping confirmation', () => {
            // Given a track distance expense that skips confirmation
            // When the distance step navigates
            handleMoneyRequestStepDistanceNavigation({
                getCurrencyDecimals: getCurrencyDecimalsLocal,
                ...baseParams,
                manualDistance: 20,
                shouldSkipConfirmation: true,
                iouType: CONST.IOU.TYPE.TRACK,
                draftTransactionIDs: [baseParams.transactionID],
                delegateAccountID: undefined,
                getCurrencySymbol: getCurrencySymbolLocal,
                policyDraft: undefined,
            });

            // Then trackExpense gets the caller's details instead of reading the current user from Onyx
            expect(TrackExpense.trackExpense).toHaveBeenCalledWith(expect.objectContaining({currentUserPersonalDetails: baseParams.currentUserPersonalDetails}));
        });

        it('call trackExpense for TRACK iouType when from manual distance step and skipping confirmation', async () => {
            handleMoneyRequestStepDistanceNavigation({
                getCurrencyDecimals: getCurrencyDecimalsLocal,
                ...baseParams,
                manualDistance: 20,
                shouldSkipConfirmation: true,
                iouType: CONST.IOU.TYPE.TRACK,
                draftTransactionIDs: [baseParams.transactionID],
                delegateAccountID: undefined,
                getCurrencySymbol: getCurrencySymbolLocal,
                policyDraft: undefined,
            });

            expect(Split.resetSplitShares).not.toHaveBeenCalled();

            expect(TrackExpense.trackExpense).toHaveBeenCalledWith(
                expect.objectContaining({
                    report: baseParams.report,
                    isDraftPolicy: false,
                    // Action is nav-free — UI owns navigation; draft + optimistic IDs are threaded in.
                    existingTransaction: baseParams.transaction,
                    transactionParams: expect.objectContaining({
                        amount: 0,
                        distance: 20,
                        merchant: 'Pending...',
                        customUnitRateID: '_FAKE_P2P_ID_',
                    }),
                    currentUser: {accountID: baseParams.currentUserAccountID, email: baseParams.currentUserLogin},
                }),
            );
            const distanceTrackExpenseParams = jest.mocked(TrackExpense.trackExpense).mock.calls.at(-1)?.at(0);
            expect(typeof distanceTrackExpenseParams?.optimisticTransactionID).toBe('string');
            expect(typeof distanceTrackExpenseParams?.optimisticChatReportID).toBe('string');
            expect(distanceTrackExpenseParams && 'shouldHandleNavigation' in distanceTrackExpenseParams).toBeFalsy();

            // The function must return after trackExpense and not plan a distance request
            expect(Split.planDistanceRequest).not.toHaveBeenCalled();
        });

        it.each([
            ['omits stale', 0, false],
            ['forwards commuter exclusion', 2, true],
        ])('%s modified fields when creating a distance request', (_description, commuterExclusion, shouldForwardModifiedFields) => {
            const transaction = {
                ...fakeTransaction,
                iouRequestType: CONST.IOU.REQUEST_TYPE.DISTANCE_MANUAL,
                modifiedAmount: 80,
                modifiedMerchant: '8 mi @ $0.50 / mi',
                comment: {comment: '', customUnit: {commuterExclusion, reimbursableDistance: 8, distanceUnit: CONST.CUSTOM_UNITS.DISTANCE_UNIT_MILES}},
            };

            handleMoneyRequestStepDistanceNavigation({
                getCurrencyDecimals: getCurrencyDecimalsLocal,
                ...baseParams,
                transaction,
                manualDistance: 10,
                shouldSkipConfirmation: true,
                iouType: CONST.IOU.TYPE.SUBMIT,
                draftTransactionIDs: [baseParams.transactionID],
                delegateAccountID: undefined,
                getCurrencySymbol: getCurrencySymbolLocal,
                policyDraft: undefined,
            });

            const transactionParams = jest.mocked(Split.planDistanceRequest).mock.calls.at(-1)?.at(0)?.transactionParams;
            if (shouldForwardModifiedFields) {
                expect(transactionParams).toEqual(expect.objectContaining({modifiedAmount: 80, modifiedMerchant: '8 mi @ $0.50 / mi'}));
            } else {
                expect(transactionParams).not.toHaveProperty('modifiedAmount');
                expect(transactionParams).not.toHaveProperty('modifiedMerchant');
            }
        });

        it('gives the plan the report preview actions of the report chat and none for the participant chat when skipping confirmation', () => {
            // Given a distance expense that skips confirmation from a workspace chat, whose participant is built from that chat
            const chatReportPreviewActions: ReportActions = {
                workspaceChatPreview: createMock<ReportAction>({reportActionID: 'workspaceChatPreview', actionName: CONST.REPORT.ACTIONS.TYPE.REPORT_PREVIEW}),
            };

            // When the distance step submits it
            handleMoneyRequestStepDistanceNavigation({
                getCurrencyDecimals: getCurrencyDecimalsLocal,
                ...baseParams,
                chatReportPreviewActions,
                manualDistance: 10,
                shouldSkipConfirmation: true,
                iouType: CONST.IOU.TYPE.SUBMIT,
                draftTransactionIDs: [baseParams.transactionID],
                delegateAccountID: undefined,
                getCurrencySymbol: getCurrencySymbolLocal,
                policyDraft: undefined,
            });

            // Then the planner looks up the report preview in that chat's actions. The expense can't land in another chat, so no participant chat actions are needed.
            expect(Split.planDistanceRequest).toHaveBeenCalledWith(
                expect.objectContaining({parentChatReportPreviewActions: chatReportPreviewActions, participantChatReportPreviewActions: undefined}),
            );
        });

        it('should pass the existing tracked transaction ID (not the optimistic id) to cleanup for a move-from-track distance submission', async () => {
            const EXISTING_TRACKED_TRANSACTION_ID = 'tracked-transaction-88';
            const linkedTrackedExpenseReportAction = {
                reportActionID: 'linked-action-1',
                actionName: CONST.REPORT.ACTIONS.TYPE.IOU,
                created: '',
                originalMessage: {
                    IOUTransactionID: EXISTING_TRACKED_TRANSACTION_ID,
                    IOUReportID: 'tracked-report-1',
                    type: CONST.IOU.REPORT_ACTION_TYPE.CREATE,
                },
            };
            const movedTransaction = {
                ...fakeTransaction,
                linkedTrackedExpenseReportAction,
            };

            handleMoneyRequestStepDistanceNavigation({
                getCurrencyDecimals: getCurrencyDecimalsLocal,
                ...baseParams,
                transaction: movedTransaction,
                manualDistance: 20,
                shouldSkipConfirmation: true,
                iouType: CONST.IOU.TYPE.TRACK,
                optimisticTransactionID: 'optimistic-should-be-ignored',
                draftTransactionIDs: [baseParams.transactionID],
                delegateAccountID: undefined,
                getCurrencySymbol: getCurrencySymbolLocal,
                policyDraft: undefined,
            });

            await waitForBatchedUpdates();

            expect(mockCleanupAndNavigateAfterExpenseCreate).toHaveBeenCalledTimes(1);
            expect(mockCleanupAndNavigateAfterExpenseCreate).toHaveBeenCalledWith(
                expect.objectContaining({
                    transactionID: EXISTING_TRACKED_TRANSACTION_ID,
                }),
            );
        });

        it('should commit the distance plan and pass its transaction id (not the draft or optimistic id) to cleanup for a non-track distance submission', async () => {
            // Given a non-track distance expense that skips confirmation, whose caller also holds an optimistic transaction ID
            // When the distance step submits it, which writes the expense without a confirmation page
            handleMoneyRequestStepDistanceNavigation({
                getCurrencyDecimals: getCurrencyDecimalsLocal,
                ...baseParams,
                shouldSkipConfirmation: true,
                manualDistance: 20,
                iouType: CONST.IOU.TYPE.SUBMIT,
                optimisticTransactionID: 'optimistic-should-be-ignored',
                draftTransactionIDs: [baseParams.transactionID],
                delegateAccountID: undefined,
                getCurrencySymbol: getCurrencySymbolLocal,
                policyDraft: undefined,
            });

            await waitForBatchedUpdates();

            // Then the plan is committed and cleanup targets the transaction it was written under, since neither the draft nor the optimistic ID exists afterwards
            expect(Split.commitDistanceRequest).toHaveBeenCalledWith(expect.objectContaining({transactionID: 'distance-written-id'}));
            expect(mockCleanupAndNavigateAfterExpenseCreate).toHaveBeenCalledWith(
                expect.objectContaining({
                    transactionID: 'distance-written-id',
                }),
            );
        });

        it('should not hand the self-DM chat ID to a non-track distance plan', async () => {
            // Given the chat ID every caller computes, which is the self-DM's reportID when one exists, because only the track branch uses it as a destination
            const selfDMReportID = 'self-dm-report-id';

            // When a non-track distance expense is submitted with confirmation skipped
            handleMoneyRequestStepDistanceNavigation({
                getCurrencyDecimals: getCurrencyDecimalsLocal,
                ...baseParams,
                shouldSkipConfirmation: true,
                manualDistance: 20,
                iouType: CONST.IOU.TYPE.SUBMIT,
                optimisticChatReportID: selfDMReportID,
                draftTransactionIDs: [baseParams.transactionID],
                delegateAccountID: undefined,
                getCurrencySymbol: getCurrencySymbolLocal,
                policyDraft: undefined,
            });

            await waitForBatchedUpdates();

            // Then the plan gets no chat ID, so a chat it has to build can never take the self-DM's reportID and overwrite it
            expect(jest.mocked(Split.planDistanceRequest).mock.calls.at(-1)?.at(0)?.optimisticChatReportID).toBeUndefined();
        });

        it('should call trackExpense for TRACK iouType with valid waypoints when not from manual distance step and skipping confirmation', async () => {
            const policyForMovingExpenses: Policy = {
                ...fakePolicy,
                customUnits: {
                    C3745400EBD18: {
                        attributes: {
                            unit: 'mi',
                        },
                        customUnitID: 'C3745400EBD18',
                        defaultCategory: 'Car',
                        enabled: true,
                        name: 'Distance',
                        rates: {
                            // eslint-disable-next-line hosted/naming-convention
                            '4542B77F7C3F8': {
                                currency: 'ETB',
                                customUnitRateID: '4542B77F7C3F8',
                                enabled: true,
                                index: 0,
                                name: 'Default Rate',
                                rate: 70,
                            },
                        },
                    },
                },
            };
            handleMoneyRequestStepDistanceNavigation({
                getCurrencyDecimals: getCurrencyDecimalsLocal,
                ...baseParams,
                policyForMovingExpenses,
                manualDistance: undefined,
                shouldSkipConfirmation: true,
                iouType: CONST.IOU.TYPE.TRACK,
                draftTransactionIDs: [baseParams.transactionID],
                // getMoneyRequestParticipantOptions resolves reports via ReportUtils' internal Onyx cache, which isn't
                // populated in this bare unit-test harness, so provide the policy-expense-chat participant directly.
                participants: [
                    // eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion -- minimal OptionData fixture, only the fields the assertions below check are needed
                    {
                        accountID: 0,
                        selected: true,
                        isSelected: true,
                        allReportErrors: {},
                        brickRoadIndicator: null,
                        isPolicyExpenseChat: true,
                    } as OptionData,
                ],
                delegateAccountID: undefined,
                getCurrencySymbol: getCurrencySymbolLocal,
                policyDraft: undefined,
            });

            await waitForBatchedUpdates();

            expect(Split.resetSplitShares).not.toHaveBeenCalled();

            const updatedTransaction = await getOnyxValue(`${ONYXKEYS.COLLECTION.TRANSACTION}${baseParams.transactionID}`);
            const updatedDraftTransaction = await getOnyxValue(`${ONYXKEYS.COLLECTION.TRANSACTION_DRAFT}${baseParams.transactionID}`);

            expect(updatedTransaction?.merchant).toBe('Pending...');
            expect(updatedDraftTransaction?.pendingFields).toMatchObject({
                waypoints: CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD,
            });

            expect(TrackExpense.trackExpense).toHaveBeenCalledWith(
                expect.objectContaining({
                    report: baseParams.report,
                    isDraftPolicy: false,
                    participantParams: expect.objectContaining({
                        payeeEmail: baseParams.currentUserLogin,
                        payeeAccountID: baseParams.currentUserAccountID,
                        participant: expect.objectContaining({
                            accountID: 0,
                            selected: true,
                            isSelected: true,
                            allReportErrors: {},
                            brickRoadIndicator: null,
                            isPolicyExpenseChat: true,
                        }),
                    }),
                    policyParams: expect.objectContaining({
                        policy: policyForMovingExpenses,
                    }),
                    transactionParams: expect.objectContaining({
                        amount: 0,
                        distance: undefined,
                        currency: fakeTransaction?.currency ?? 'USD',
                        created: fakeTransaction?.created ?? '',
                        merchant: 'Pending...',
                        receipt: {},
                        billable: false,
                        reimbursable: true,
                        validWaypoints: {},
                        customUnitRateID: DistanceRequestUtils.getCustomUnitRateID({
                            reportID: baseParams.report.reportID,
                            isTrackDistanceExpense: true,
                            policy: policyForMovingExpenses,
                            isPolicyExpenseChat: false,
                        }),
                    }),
                    isASAPSubmitBetaEnabled: baseParams.isASAPSubmitBetaEnabled,
                    currentUser: {accountID: baseParams.currentUserAccountID, email: baseParams.currentUserLogin},
                    quickAction: baseParams.quickAction,
                    recentWaypoints: baseParams.recentWaypoints,
                }),
            );
        });

        it('plans the distance request with the given draft transaction when skipping confirmation', () => {
            // Given a draft transaction for a non-track distance expense that skips confirmation
            const existingTransactionDraft = {...fakeTransaction, transactionID: CONST.IOU.OPTIMISTIC_TRANSACTION_ID};

            // When the distance step submits it
            handleMoneyRequestStepDistanceNavigation({
                getCurrencyDecimals: getCurrencyDecimalsLocal,
                ...baseParams,
                existingTransactionDraft,
                shouldSkipConfirmation: true,
                manualDistance: 20,
                iouType: CONST.IOU.TYPE.SUBMIT,
                draftTransactionIDs: [baseParams.transactionID],
                delegateAccountID: undefined,
                getCurrencySymbol: getCurrencySymbolLocal,
                policyDraft: undefined,
            });

            // Then the distance request is planned with that draft
            expect(Split.planDistanceRequest).toHaveBeenCalledWith(expect.objectContaining({existingTransactionDraft}));
        });

        it('tracks the distance expense with the given draft transaction when skipping confirmation', () => {
            // Given a draft transaction for a tracked distance expense that skips confirmation
            const existingTransactionDraft = {...fakeTransaction, transactionID: CONST.IOU.OPTIMISTIC_TRANSACTION_ID};

            // When the distance step submits it
            handleMoneyRequestStepDistanceNavigation({
                getCurrencyDecimals: getCurrencyDecimalsLocal,
                ...baseParams,
                existingTransactionDraft,
                shouldSkipConfirmation: true,
                manualDistance: 20,
                iouType: CONST.IOU.TYPE.TRACK,
                draftTransactionIDs: [baseParams.transactionID],
                delegateAccountID: undefined,
                getCurrencySymbol: getCurrencySymbolLocal,
                policyDraft: undefined,
            });

            // Then the expense is tracked with that draft, which it is built from when its own transaction is missing
            expect(TrackExpense.trackExpense).toHaveBeenCalledWith(expect.objectContaining({existingTransactionDraft}));
        });

        it('plans the skip-confirm distance request with the given current user details', () => {
            // Given current user details with a display name and avatar, and a submit distance expense that skips confirmation
            const currentUserPersonalDetails = {...baseParams.currentUserPersonalDetails, displayName: 'Distance User', avatar: 'https://example.com/distance-user.png'};

            // When the distance step submits it
            handleMoneyRequestStepDistanceNavigation({
                getCurrencyDecimals: getCurrencyDecimalsLocal,
                ...baseParams,
                currentUserPersonalDetails,
                shouldSkipConfirmation: true,
                manualDistance: 20,
                iouType: CONST.IOU.TYPE.SUBMIT,
                draftTransactionIDs: [baseParams.transactionID],
                delegateAccountID: undefined,
                getCurrencySymbol: getCurrencySymbolLocal,
                policyDraft: undefined,
            });

            // Then the distance request is planned with those current user details
            expect(Split.planDistanceRequest).toHaveBeenCalledWith(expect.objectContaining({currentUserPersonalDetails}));
        });

        it('plans a split distance request with the given workspace draft when skipping confirmation', () => {
            // Given a draft of the chat's workspace, which isn't saved yet
            const policyDraft = createMock<Policy>({id: baseParams.report?.policyID, autoReportingFrequency: CONST.POLICY.AUTO_REPORTING_FREQUENCIES.INSTANT});

            // When the distance step submits a split that skips confirmation
            handleMoneyRequestStepDistanceNavigation({
                getCurrencyDecimals: getCurrencyDecimalsLocal,
                ...baseParams,
                shouldSkipConfirmation: true,
                manualDistance: 20,
                iouType: CONST.IOU.TYPE.SPLIT,
                draftTransactionIDs: [baseParams.transactionID],
                delegateAccountID: undefined,
                getCurrencySymbol: getCurrencySymbolLocal,
                policyDraft,
            });

            // Then the split is planned with that workspace draft, so a new expense report follows the workspace's settings
            expect(Split.planDistanceRequest).toHaveBeenCalledWith(expect.objectContaining({iouType: CONST.IOU.TYPE.SPLIT, policyDraft}));
        });

        it('should plan a distance request for non-TRACK iouType when from manual distance step and skipping confirmation', async () => {
            // Given a manual distance of 20 entered on the distance step for a non-track expense that skips confirmation
            // When the distance step submits it, which writes the expense without a confirmation page
            handleMoneyRequestStepDistanceNavigation({
                getCurrencyDecimals: getCurrencyDecimalsLocal,
                ...baseParams,
                shouldSkipConfirmation: true,
                manualDistance: 20,
                iouType: CONST.IOU.TYPE.SUBMIT,
                draftTransactionIDs: [baseParams.transactionID],
                delegateAccountID: undefined,
                getCurrencySymbol: getCurrencySymbolLocal,
                policyDraft: undefined,
            });

            // Then the request is planned with that distance and the transaction's details, and with none of the navigation flags the action used to take
            expect(Split.planDistanceRequest).toHaveBeenCalledWith(
                expect.objectContaining({
                    report: baseParams.report,
                    // participants: getParticipantsForTest(),
                    currentUserLogin: baseParams.currentUserLogin,
                    currentUserAccountID: baseParams.currentUserAccountID,
                    iouType: CONST.IOU.TYPE.SUBMIT,
                    transactionParams: expect.objectContaining({
                        amount: 0,
                        distance: 20,
                        comment: '',
                        created: fakeTransaction?.created ?? '',
                        currency: fakeTransaction?.currency ?? 'USD',
                        merchant: 'Pending...',
                        billable: !!fakePolicy.defaultBillable,
                        reimbursable: fakePolicy?.defaultReimbursable ?? true,
                        validWaypoints: undefined,
                        customUnitRateID: CONST.CUSTOM_UNITS.FAKE_P2P_ID,
                        splitShares: fakeTransaction?.splitShares,
                        attendees: fakeTransaction?.comment?.attendees,
                    }),
                    isASAPSubmitBetaEnabled: baseParams.isASAPSubmitBetaEnabled,
                    transactionViolations: baseParams.transactionViolations,
                    quickAction: baseParams.quickAction,
                    policyRecentlyUsedCurrencies: [],
                }),
            );
            const distanceParams = jest.mocked(Split.planDistanceRequest).mock.calls.at(-1)?.at(0);
            expect(distanceParams && 'shouldHandleNavigation' in distanceParams).toBeFalsy();
            expect(distanceParams && 'shouldDeferForSearch' in distanceParams).toBeFalsy();
            expect(distanceParams && 'backToReport' in distanceParams).toBeFalsy();
        });

        it('should plan a distance request for non-TRACK iouType when not from manual distance step and skipping confirmation', () => {
            // Given a non-track distance expense that skips confirmation without a manual distance, so the route has not supplied one yet
            // When the distance step submits it, which writes the expense without a confirmation page
            handleMoneyRequestStepDistanceNavigation({
                getCurrencyDecimals: getCurrencyDecimalsLocal,
                ...baseParams,
                shouldSkipConfirmation: true,
                manualDistance: undefined,
                iouType: CONST.IOU.TYPE.SUBMIT,
                draftTransactionIDs: [baseParams.transactionID],
                delegateAccountID: undefined,
                getCurrencySymbol: getCurrencySymbolLocal,
                policyDraft: undefined,
            });

            // Then the request is planned with no distance and the transaction's details, and with none of the navigation flags the action used to take
            expect(Split.planDistanceRequest).toHaveBeenCalledWith(
                expect.objectContaining({
                    report: baseParams.report,
                    // participants: getParticipantsForTest(),
                    currentUserLogin: baseParams.currentUserLogin,
                    currentUserAccountID: baseParams.currentUserAccountID,
                    iouType: CONST.IOU.TYPE.SUBMIT,
                    transactionParams: expect.objectContaining({
                        amount: 0,
                        distance: undefined,
                        comment: '',
                        created: fakeTransaction?.created ?? '',
                        currency: fakeTransaction?.currency ?? 'USD',
                        merchant: 'Pending...',
                        billable: !!fakePolicy.defaultBillable,
                        reimbursable: fakePolicy?.defaultReimbursable ?? true,
                        validWaypoints: {},
                        customUnitRateID: CONST.CUSTOM_UNITS.FAKE_P2P_ID,
                        splitShares: fakeTransaction?.splitShares,
                        attendees: fakeTransaction?.comment?.attendees,
                    }),
                    isASAPSubmitBetaEnabled: baseParams.isASAPSubmitBetaEnabled,
                    transactionViolations: baseParams.transactionViolations,
                    quickAction: baseParams.quickAction,
                    policyRecentlyUsedCurrencies: [],
                }),
            );
            const distanceParams = jest.mocked(Split.planDistanceRequest).mock.calls.at(-1)?.at(0);
            expect(distanceParams && 'shouldHandleNavigation' in distanceParams).toBeFalsy();
            expect(distanceParams && 'shouldDeferForSearch' in distanceParams).toBeFalsy();
            expect(distanceParams && 'backToReport' in distanceParams).toBeFalsy();
        });

        it('should navigate to confirmation page when not skipping confirmation', async () => {
            handleMoneyRequestStepDistanceNavigation({
                getCurrencyDecimals: getCurrencyDecimalsLocal,
                ...baseParams,
                shouldSkipConfirmation: false,
                iouType: CONST.IOU.TYPE.SUBMIT,
                draftTransactionIDs: [baseParams.transactionID],
                delegateAccountID: undefined,
                getCurrencySymbol: getCurrencySymbolLocal,
                policyDraft: undefined,
            });

            await waitForBatchedUpdates();

            const updatedTransaction = await getOnyxValue(`${ONYXKEYS.COLLECTION.TRANSACTION_DRAFT}${baseParams.transactionID}`);
            expect(updatedTransaction).toMatchObject({
                participants: [
                    {
                        accountID: 0,
                        isPolicyExpenseChat: true,
                        reportID: fakeReport.reportID,
                        selected: true,
                    },
                ],
            });

            expect(Navigation.navigate).toHaveBeenCalledWith(
                ROUTES.MONEY_REQUEST_STEP_CONFIRMATION.getRoute(CONST.IOU.ACTION.CREATE, CONST.IOU.TYPE.SUBMIT, baseParams.transactionID, baseParams.reportID, baseParams.backToReport),
            );
        });

        it('should pass backToReport to navigateToConfirmationPage when provided', async () => {
            // Given backToReport parameter for distance navigation
            const backToReport = 'test-back-to-report';

            // When distance navigation handles the request
            handleMoneyRequestStepDistanceNavigation({
                getCurrencyDecimals: getCurrencyDecimalsLocal,
                ...baseParams,
                backToReport,
                shouldSkipConfirmation: false,
                iouType: CONST.IOU.TYPE.SUBMIT,
                draftTransactionIDs: [baseParams.transactionID],
                delegateAccountID: undefined,
                getCurrencySymbol: getCurrencySymbolLocal,
                policyDraft: undefined,
            });

            await waitForBatchedUpdates();

            // Then it should pass backToReport to navigate to confirmation page
            expect(Navigation.navigate).toHaveBeenCalledWith(
                ROUTES.MONEY_REQUEST_STEP_CONFIRMATION.getRoute(
                    CONST.IOU.ACTION.CREATE,
                    CONST.IOU.TYPE.SUBMIT,
                    baseParams.transactionID,
                    baseParams.reportID,
                    backToReport,
                    undefined,
                    undefined,
                ),
            );
        });

        it('should navigate to confirmation page for CREATE flow from global menu', async () => {
            // Given a new odometer draft with prefilled participants but no initialized rate
            const transaction = {
                ...fakeTransaction,
                isFromGlobalCreate: true,
                isFromFloatingActionButton: true,
                reportID: fakeReport.reportID,
                participants: [{accountID: 0, isPolicyExpenseChat: true, reportID: fakeReport.reportID, selected: true}],
                comment: {customUnit: {name: CONST.CUSTOM_UNITS.NAME_DISTANCE}},
            };
            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${fakePolicy.id}`, fakePolicy);

            // getPolicyExpenseChat resolves reports via ReportUtils' internal Onyx cache, which isn't populated
            // in this bare unit-test harness, so return the policy expense chat report directly.
            jest.mocked(getPolicyExpenseChat).mockReturnValueOnce(fakeReport);

            // When Next initializes the default recipient for the first time
            handleMoneyRequestStepDistanceNavigation({
                getCurrencyDecimals: getCurrencyDecimalsLocal,
                ...baseParams,
                transaction,
                odometerDistance: 100,
                report: undefined,
                defaultExpensePolicy: fakePolicy,
                isAutoReporting: true,
                iouType: CONST.IOU.TYPE.CREATE,
                draftTransactionIDs: [baseParams.transactionID],
                delegateAccountID: undefined,
                getCurrencySymbol: getCurrencySymbolLocal,
                policyDraft: undefined,
            });
            await waitForBatchedUpdates();

            // Then the default workspace and its rate are assigned rather than skipped because participants exist
            const updatedTransaction = await getOnyxValue(`${ONYXKEYS.COLLECTION.TRANSACTION_DRAFT}${baseParams.transactionID}`);
            expect(updatedTransaction).toMatchObject({
                reportID: fakeReport.reportID,
                participants: [
                    {
                        accountID: 0,
                        isPolicyExpenseChat: true,
                        reportID: fakeReport.reportID,
                        selected: true,
                    },
                ],
                comment: {
                    customUnit: {
                        customUnitRateID: CONST.CUSTOM_UNITS.FAKE_P2P_ID,
                    },
                },
            });

            expect(Navigation.navigate).toHaveBeenCalledWith(
                ROUTES.MONEY_REQUEST_STEP_CONFIRMATION.getRoute(CONST.IOU.ACTION.CREATE, CONST.IOU.TYPE.SUBMIT, baseParams.transactionID, fakeReport?.reportID),
            );
        });

        it.each([
            {unit: CONST.CUSTOM_UNITS.DISTANCE_UNIT_MILES, distance: 62.14, hasOriginReport: false},
            {unit: CONST.CUSTOM_UNITS.DISTANCE_UNIT_MILES, distance: 124.27, hasOriginReport: false},
            {unit: CONST.CUSTOM_UNITS.DISTANCE_UNIT_KILOMETERS, distance: 100, hasOriginReport: false},
            {unit: CONST.CUSTOM_UNITS.DISTANCE_UNIT_MILES, distance: 62.14, hasOriginReport: true},
        ])('preserves the selected odometer workspace and latest $distance $unit (origin report: $hasOriginReport)', async ({unit, distance, hasOriginReport}) => {
            // Given a workspace chosen on confirmation and a stale transaction quantity after editing the readings
            const selectedReportID = 'selected-workspace-report';
            const transaction = {
                ...fakeTransaction,
                transactionID: baseParams.transactionID,
                isFromGlobalCreate: true,
                isFromFloatingActionButton: true,
                reportID: selectedReportID,
                participants: [{accountID: 0, isPolicyExpenseChat: true, reportID: selectedReportID, selected: true}],
                iouRequestType: CONST.IOU.REQUEST_TYPE.DISTANCE_ODOMETER,
                comment: {
                    odometerStart: 1000,
                    odometerEnd: 1100,
                    odometerUnit: CONST.CUSTOM_UNITS.DISTANCE_UNIT_KILOMETERS,
                    customUnit: {name: CONST.CUSTOM_UNITS.NAME_DISTANCE, customUnitRateID: 'selected-rate', distanceUnit: unit, quantity: 1},
                },
            };
            const latestTransaction = {...transaction, comment: {...transaction.comment, customUnit: {...transaction.comment.customUnit, quantity: distance}}};
            await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION_DRAFT}${baseParams.transactionID}`, latestTransaction);

            // When Next runs again, the originating route and its participants still point at the default workspace
            handleMoneyRequestStepDistanceNavigation({
                ...baseParams,
                transaction,
                report: hasOriginReport ? fakeReport : undefined,
                iouType: CONST.IOU.TYPE.SUBMIT,
                defaultExpensePolicy: fakePolicy,
                odometerDistance: distance,
                unit,
                getCurrencyDecimals: getCurrencyDecimalsLocal,
                getCurrencySymbol: getCurrencySymbolLocal,
                policyDraft: undefined,
            });
            await waitForBatchedUpdates();

            // Then the selected recipient, rate, readings and freshly saved distance survive without another conversion
            expect(await getOnyxValue(`${ONYXKEYS.COLLECTION.TRANSACTION_DRAFT}${baseParams.transactionID}`)).toEqual(latestTransaction);
            expect(Navigation.navigate).toHaveBeenCalledWith(
                ROUTES.MONEY_REQUEST_STEP_CONFIRMATION.getRoute(CONST.IOU.ACTION.CREATE, CONST.IOU.TYPE.SUBMIT, baseParams.transactionID, selectedReportID),
            );
        });

        it.each([
            {sourceUnit: CONST.CUSTOM_UNITS.DISTANCE_UNIT_MILES, targetUnit: CONST.CUSTOM_UNITS.DISTANCE_UNIT_KILOMETERS, distance: 62.14, expectedDistance: 100, isGPS: false},
            {sourceUnit: CONST.CUSTOM_UNITS.DISTANCE_UNIT_MILES, targetUnit: CONST.CUSTOM_UNITS.DISTANCE_UNIT_KILOMETERS, distance: 124.28, expectedDistance: 200.01, isGPS: false},
            {sourceUnit: CONST.CUSTOM_UNITS.DISTANCE_UNIT_KILOMETERS, targetUnit: CONST.CUSTOM_UNITS.DISTANCE_UNIT_MILES, distance: 100, expectedDistance: 62.14, isGPS: false},
            {sourceUnit: CONST.CUSTOM_UNITS.DISTANCE_UNIT_KILOMETERS, targetUnit: CONST.CUSTOM_UNITS.DISTANCE_UNIT_KILOMETERS, distance: 100, expectedDistance: 100, isGPS: false},
            {sourceUnit: CONST.CUSTOM_UNITS.DISTANCE_UNIT_MILES, targetUnit: CONST.CUSTOM_UNITS.DISTANCE_UNIT_KILOMETERS, distance: 62.14, expectedDistance: 100, isGPS: true},
            {sourceUnit: CONST.CUSTOM_UNITS.DISTANCE_UNIT_KILOMETERS, targetUnit: CONST.CUSTOM_UNITS.DISTANCE_UNIT_KILOMETERS, distance: 100, expectedDistance: 100, isGPS: true},
        ])('initializes default recipient with $distance $sourceUnit converted to $targetUnit (GPS: $isGPS)', async ({sourceUnit, targetUnit, distance, expectedDistance, isGPS}) => {
            // Given a draft without a selected recipient whose transaction prop has a stale quantity
            const rateID = 'default-distance-rate';
            const defaultPolicy: Policy = {
                ...fakePolicy,
                autoReporting: true,
                customUnits: {
                    distance: {
                        customUnitID: 'distance',
                        name: CONST.CUSTOM_UNITS.NAME_DISTANCE,
                        attributes: {unit: targetUnit},
                        rates: {[rateID]: {customUnitRateID: rateID, name: 'Default rate', rate: 70, currency: CONST.CURRENCY.USD, enabled: true}},
                    },
                },
            };
            const transaction = {
                ...fakeTransaction,
                transactionID: baseParams.transactionID,
                isFromGlobalCreate: true,
                isFromFloatingActionButton: true,
                reportID: 'other-workspace-report',
                participants: [],
                iouRequestType: isGPS ? CONST.IOU.REQUEST_TYPE.DISTANCE_GPS : CONST.IOU.REQUEST_TYPE.DISTANCE_ODOMETER,
                comment: {
                    odometerStart: 1000,
                    odometerEnd: 1100,
                    odometerUnit: CONST.CUSTOM_UNITS.DISTANCE_UNIT_KILOMETERS,
                    customUnit: {name: CONST.CUSTOM_UNITS.NAME_DISTANCE, customUnitRateID: 'other-rate', distanceUnit: sourceUnit, quantity: 1},
                },
            };
            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${defaultPolicy.id}`, defaultPolicy);
            await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION_DRAFT}${baseParams.transactionID}`, transaction);
            jest.mocked(getPolicyExpenseChat).mockReturnValueOnce(fakeReport);

            // When the first Next selects the default workspace, using the distance just entered rather than the stale quantity
            handleMoneyRequestStepDistanceNavigation({
                ...baseParams,
                transaction,
                report: undefined,
                defaultExpensePolicy: defaultPolicy,
                isAutoReporting: true,
                odometerDistance: isGPS ? undefined : distance,
                gpsDistance: isGPS ? distance + 10 : undefined,
                gpsModifiedDistance: isGPS ? distance : undefined,
                gpsCoordinates: isGPS ? '[]' : undefined,
                unit: sourceUnit,
                getCurrencyDecimals: getCurrencyDecimalsLocal,
                getCurrencySymbol: getCurrencySymbolLocal,
                policyDraft: undefined,
            });
            await waitForBatchedUpdates();

            // Then recipient, rate and distance agree, without converting the raw readings or their original unit
            const updatedTransaction = await getOnyxValue(`${ONYXKEYS.COLLECTION.TRANSACTION_DRAFT}${baseParams.transactionID}`);
            expect(updatedTransaction).toMatchObject({
                reportID: fakeReport.reportID,
                participants: [{accountID: 0, isPolicyExpenseChat: true, reportID: fakeReport.reportID, selected: true}],
                comment: {
                    odometerStart: 1000,
                    odometerEnd: 1100,
                    odometerUnit: CONST.CUSTOM_UNITS.DISTANCE_UNIT_KILOMETERS,
                    customUnit: {customUnitRateID: rateID, distanceUnit: targetUnit, quantity: expectedDistance},
                },
            });
        });

        it('should use UNREPORTED_REPORT_ID for transaction when autoReporting is disabled', async () => {
            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${fakePolicy.id}`, fakePolicy);

            const defaultExpensePolicy = {
                ...fakePolicy,
                autoReporting: false,
            };

            handleMoneyRequestStepDistanceNavigation({
                getCurrencyDecimals: getCurrencyDecimalsLocal,
                ...baseParams,
                report: undefined,
                defaultExpensePolicy,
                iouType: CONST.IOU.TYPE.CREATE,
                draftTransactionIDs: [baseParams.transactionID],
                delegateAccountID: undefined,
                getCurrencySymbol: getCurrencySymbolLocal,
                policyDraft: undefined,
            });
            await waitForBatchedUpdates();

            const updatedTransaction = await getOnyxValue(`${ONYXKEYS.COLLECTION.TRANSACTION_DRAFT}${baseParams.transactionID}`);
            expect(updatedTransaction?.reportID).toBe(CONST.REPORT.UNREPORTED_REPORT_ID);
        });

        it('should navigate to participants page when the user click create expense option (combined submit/track flow)', () => {
            handleMoneyRequestStepDistanceNavigation({
                getCurrencyDecimals: getCurrencyDecimalsLocal,
                ...baseParams,
                iouType: CONST.IOU.TYPE.CREATE,
                draftTransactionIDs: [baseParams.transactionID],
                delegateAccountID: undefined,
                getCurrencySymbol: getCurrencySymbolLocal,
                policyDraft: undefined,
            });

            expect(Navigation.navigate).toHaveBeenCalledWith(
                createDynamicRoute(
                    DYNAMIC_ROUTES.MONEY_REQUEST_STEP_PARTICIPANTS.getRoute({
                        action: CONST.IOU.ACTION.CREATE,
                        iouType: CONST.IOU.TYPE.CREATE,
                        transactionID: baseParams.transactionID,
                        reportID: baseParams.reportID,
                    }),
                    ROUTES.MONEY_REQUEST_CREATE.getRoute(CONST.IOU.ACTION.CREATE, CONST.IOU.TYPE.CREATE, baseParams.transactionID, baseParams.reportID),
                ),
            );
        });

        it('should pass amountOwed through to shouldUseDefaultExpensePolicy and navigate to participants page when no default policy', () => {
            handleMoneyRequestStepDistanceNavigation({
                getCurrencyDecimals: getCurrencyDecimalsLocal,
                ...baseParams,
                report: undefined,
                defaultExpensePolicy: undefined,
                iouType: CONST.IOU.TYPE.CREATE,
                amountOwed: 8010,
                delegateAccountID: undefined,
                getCurrencySymbol: getCurrencySymbolLocal,
                policyDraft: undefined,
            });

            expect(Navigation.navigate).toHaveBeenCalledWith(
                createDynamicRoute(
                    DYNAMIC_ROUTES.MONEY_REQUEST_STEP_PARTICIPANTS.getRoute({
                        action: CONST.IOU.ACTION.CREATE,
                        iouType: CONST.IOU.TYPE.CREATE,
                        transactionID: baseParams.transactionID,
                        reportID: baseParams.reportID,
                    }),
                    ROUTES.MONEY_REQUEST_CREATE.getRoute(CONST.IOU.ACTION.CREATE, CONST.IOU.TYPE.CREATE, baseParams.transactionID, baseParams.reportID),
                ),
            );
        });

        it('should pass ownerBillingGracePeriodEnd through to shouldUseDefaultExpensePolicy', () => {
            const pastDate = Math.floor(Date.now() / 1000) - 86400 * 30;
            handleMoneyRequestStepDistanceNavigation({
                getCurrencyDecimals: getCurrencyDecimalsLocal,
                ...baseParams,
                report: undefined,
                defaultExpensePolicy: undefined,
                iouType: CONST.IOU.TYPE.CREATE,
                amountOwed: 100,
                ownerBillingGracePeriodEnd: pastDate,
                delegateAccountID: undefined,
                getCurrencySymbol: getCurrencySymbolLocal,
                policyDraft: undefined,
            });

            expect(Navigation.navigate).toHaveBeenCalledWith(
                createDynamicRoute(
                    DYNAMIC_ROUTES.MONEY_REQUEST_STEP_PARTICIPANTS.getRoute({
                        action: CONST.IOU.ACTION.CREATE,
                        iouType: CONST.IOU.TYPE.CREATE,
                        transactionID: baseParams.transactionID,
                        reportID: baseParams.reportID,
                    }),
                    ROUTES.MONEY_REQUEST_CREATE.getRoute(CONST.IOU.ACTION.CREATE, CONST.IOU.TYPE.CREATE, baseParams.transactionID, baseParams.reportID),
                ),
            );
        });

        it('should pass currentUserAccountID to shouldUseDefaultExpensePolicy so the billing restriction uses the explicit account, not the deprecated session value', () => {
            handleMoneyRequestStepDistanceNavigation({
                getCurrencyDecimals: getCurrencyDecimalsLocal,
                ...baseParams,
                report: undefined,
                defaultExpensePolicy: fakePolicy,
                iouType: CONST.IOU.TYPE.CREATE,
                delegateAccountID: undefined,
                getCurrencySymbol: getCurrencySymbolLocal,
                policyDraft: undefined,
            });

            const lastCallArgs = jest.mocked(shouldUseDefaultExpensePolicy).mock.calls.at(-1) ?? [];
            expect(lastCallArgs.at(5)).toBe(baseParams.currentUserAccountID);
        });

        it('should call setDistanceRequestData with the provided participants when report exists', async () => {
            handleMoneyRequestStepDistanceNavigation({
                getCurrencyDecimals: getCurrencyDecimalsLocal,
                ...baseParams,
                iouType: CONST.IOU.TYPE.SUBMIT,
                shouldSkipConfirmation: false,
                isArchivedExpenseReport: false,
                draftTransactionIDs: [baseParams.transactionID],
                delegateAccountID: undefined,
                getCurrencySymbol: getCurrencySymbolLocal,
                policyDraft: undefined,
            });

            await waitForBatchedUpdates();
            expect(baseParams.setDistanceRequestData).toHaveBeenCalledWith(baseParams.participants);
        });

        it('should forward a participant marked as disabled to setDistanceRequestData', async () => {
            let capturedParticipants: Array<Participant | OptionData> = [];
            handleMoneyRequestStepDistanceNavigation({
                getCurrencyDecimals: getCurrencyDecimalsLocal,
                ...baseParams,
                iouType: CONST.IOU.TYPE.SUBMIT,
                shouldSkipConfirmation: false,
                isArchivedExpenseReport: false,
                draftTransactionIDs: [baseParams.transactionID],
                // eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion -- test fixture forwarding the real OptionData baseParams.participants already produced, with isDisabled overridden
                participants: [{...baseParams.participants.at(0), isDisabled: true} as OptionData],
                setDistanceRequestData: (participants) => {
                    capturedParticipants = participants;
                },
                delegateAccountID: undefined,
                getCurrencySymbol: getCurrencySymbolLocal,
                policyDraft: undefined,
            });

            await waitForBatchedUpdates();
            expect(capturedParticipants.length).toBeGreaterThan(0);
            expect(capturedParticipants.at(0)).toMatchObject({isDisabled: true});
        });

        it('should forward a participant not marked as disabled to setDistanceRequestData', async () => {
            let capturedParticipants: Array<Participant | OptionData> = [];
            handleMoneyRequestStepDistanceNavigation({
                getCurrencyDecimals: getCurrencyDecimalsLocal,
                ...baseParams,
                iouType: CONST.IOU.TYPE.SUBMIT,
                shouldSkipConfirmation: false,
                isArchivedExpenseReport: false,
                draftTransactionIDs: [baseParams.transactionID],
                // eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion -- test fixture forwarding the real OptionData baseParams.participants already produced, with isDisabled overridden
                participants: [{...baseParams.participants.at(0), isDisabled: false} as OptionData],
                setDistanceRequestData: (participants) => {
                    capturedParticipants = participants;
                },
                delegateAccountID: undefined,
                getCurrencySymbol: getCurrencySymbolLocal,
                policyDraft: undefined,
            });

            await waitForBatchedUpdates();
            expect(capturedParticipants.length).toBeGreaterThan(0);
            expect(capturedParticipants.at(0)).toMatchObject({isDisabled: false});
        });

        it('should NOT call resetSplitShares when odometerDistance is provided (isOdometerDistance = true)', () => {
            const splitTransaction = {
                ...fakeTransaction,
                splitShares,
            };

            handleMoneyRequestStepDistanceNavigation({
                getCurrencyDecimals: getCurrencyDecimalsLocal,
                ...baseParams,
                transaction: splitTransaction,
                odometerDistance: 15,
                manualDistance: undefined,
                shouldSkipConfirmation: true,
                iouType: CONST.IOU.TYPE.TRACK,
                draftTransactionIDs: [baseParams.transactionID],
                getCurrencySymbol: getCurrencySymbolLocal,
                policyDraft: undefined,
            });

            expect(Split.resetSplitShares).not.toHaveBeenCalled();
        });

        it('should forward the original odometer unit and readings when tracking without confirmation', () => {
            // Given readings entered in kilometers for a distance now displayed in miles
            const odometerUnit = CONST.CUSTOM_UNITS.DISTANCE_UNIT_KILOMETERS;

            // When tracking immediately without waiting for the draft's Onyx writes
            handleMoneyRequestStepDistanceNavigation({
                getCurrencyDecimals: getCurrencyDecimalsLocal,
                ...baseParams,
                odometerDistance: 15.53,
                odometerStart: 1000,
                odometerEnd: 1025,
                odometerUnit,
                unit: CONST.CUSTOM_UNITS.DISTANCE_UNIT_MILES,
                manualDistance: undefined,
                shouldSkipConfirmation: true,
                iouType: CONST.IOU.TYPE.TRACK,
                draftTransactionIDs: [baseParams.transactionID],
                getCurrencySymbol: getCurrencySymbolLocal,
                policyDraft: undefined,
            });

            // Then the original unit accompanies the readings rather than the destination unit
            expect(TrackExpense.trackExpense).toHaveBeenCalledWith(
                expect.objectContaining({
                    transactionParams: expect.objectContaining({
                        distance: 15.53,
                        odometerStart: 1000,
                        odometerEnd: 1025,
                        odometerUnit,
                        validWaypoints: undefined,
                    }),
                }),
            );
            expect(Split.planDistanceRequest).not.toHaveBeenCalled();
        });

        it('should forward the original odometer unit and readings when submitting without confirmation', () => {
            // Given readings entered in kilometers for an expense using a miles rate
            const odometerUnit = CONST.CUSTOM_UNITS.DISTANCE_UNIT_KILOMETERS;

            // When submitting immediately without waiting for the draft's Onyx writes
            handleMoneyRequestStepDistanceNavigation({
                getCurrencyDecimals: getCurrencyDecimalsLocal,
                ...baseParams,
                odometerDistance: 15.53,
                odometerStart: 1000,
                odometerEnd: 1025,
                odometerUnit,
                unit: CONST.CUSTOM_UNITS.DISTANCE_UNIT_MILES,
                manualDistance: undefined,
                shouldSkipConfirmation: true,
                iouType: CONST.IOU.TYPE.SUBMIT,
                draftTransactionIDs: [baseParams.transactionID],
                getCurrencySymbol: getCurrencySymbolLocal,
                policyDraft: undefined,
            });

            // Then the create request retains the readings' unit so the backend can convert them
            expect(Split.planDistanceRequest).toHaveBeenCalledWith(
                expect.objectContaining({
                    transactionParams: expect.objectContaining({
                        distance: 15.53,
                        odometerStart: 1000,
                        odometerEnd: 1025,
                        odometerUnit,
                        validWaypoints: undefined,
                    }),
                }),
            );
            expect(TrackExpense.trackExpense).not.toHaveBeenCalled();
        });

        it('should call trackExpense with gpsDistance as distance and forward gpsCoordinates', () => {
            handleMoneyRequestStepDistanceNavigation({
                getCurrencyDecimals: getCurrencyDecimalsLocal,
                ...baseParams,
                gpsDistance: 5000,
                gpsCoordinates: '37.7749,-122.4194',
                manualDistance: undefined,
                shouldSkipConfirmation: true,
                iouType: CONST.IOU.TYPE.TRACK,
                draftTransactionIDs: [baseParams.transactionID],
                getCurrencySymbol: getCurrencySymbolLocal,
                policyDraft: undefined,
            });

            expect(TrackExpense.trackExpense).toHaveBeenCalledWith(
                expect.objectContaining({
                    transactionParams: expect.objectContaining({
                        distance: 5000,
                        gpsCoordinates: '37.7749,-122.4194',
                    }),
                }),
            );
            expect(Split.planDistanceRequest).not.toHaveBeenCalled();
        });

        it('should plan a distance request with gpsDistance as distance and forward gpsCoordinates for non-TRACK iouType', () => {
            // Given a non-track GPS distance expense that skips confirmation
            // When the distance step submits it, which writes the expense without a confirmation page
            handleMoneyRequestStepDistanceNavigation({
                getCurrencyDecimals: getCurrencyDecimalsLocal,
                ...baseParams,
                gpsDistance: 3000,
                gpsCoordinates: '40.7128,-74.0060',
                manualDistance: undefined,
                shouldSkipConfirmation: true,
                iouType: CONST.IOU.TYPE.SUBMIT,
                draftTransactionIDs: [baseParams.transactionID],
                getCurrencySymbol: getCurrencySymbolLocal,
                policyDraft: undefined,
            });

            // Then the GPS distance and coordinates go into the plan, and the expense is not tracked instead
            expect(Split.planDistanceRequest).toHaveBeenCalledWith(
                expect.objectContaining({
                    transactionParams: expect.objectContaining({
                        distance: 3000,
                        gpsCoordinates: '40.7128,-74.0060',
                    }),
                }),
            );
            expect(TrackExpense.trackExpense).not.toHaveBeenCalled();
        });

        it('should navigate to participants page when isArchivedExpenseReport is true even when report exists', () => {
            handleMoneyRequestStepDistanceNavigation({
                getCurrencyDecimals: getCurrencyDecimalsLocal,
                ...baseParams,
                report: fakeReport,
                isArchivedExpenseReport: true,
                defaultExpensePolicy: undefined,
                iouType: CONST.IOU.TYPE.SUBMIT,
                draftTransactionIDs: [baseParams.transactionID],
                getCurrencySymbol: getCurrencySymbolLocal,
                policyDraft: undefined,
            });

            expect(Navigation.navigate).toHaveBeenCalledWith(
                createDynamicRoute(
                    DYNAMIC_ROUTES.MONEY_REQUEST_STEP_PARTICIPANTS.getRoute({
                        action: CONST.IOU.ACTION.CREATE,
                        iouType: CONST.IOU.TYPE.SUBMIT,
                        transactionID: baseParams.transactionID,
                        reportID: baseParams.reportID,
                    }),
                    ROUTES.MONEY_REQUEST_CREATE.getRoute(CONST.IOU.ACTION.CREATE, CONST.IOU.TYPE.SUBMIT, baseParams.transactionID, baseParams.reportID),
                ),
            );
            expect(Split.planDistanceRequest).not.toHaveBeenCalled();
            expect(TrackExpense.trackExpense).not.toHaveBeenCalled();
        });
    });

    describe('setMoneyRequestCommuterExclusionFields', () => {
        const COMMUTER_TRANSACTION_ID = 'commuter-transaction-1';
        const COMMUTER_RATE_ID = 'commuterRate1';
        const COMMUTER_CUSTOM_UNIT_ID = 'commuterCustomUnit1';
        const ROUTE_DISTANCE_METERS = DistanceRequestUtils.convertToDistanceInMeters(4, CONST.CUSTOM_UNITS.DISTANCE_UNIT_MILES);
        const commuterPolicy = {
            ...createRandomPolicy(9, CONST.POLICY.TYPE.TEAM),
            outputCurrency: CONST.CURRENCY.USD,
            customUnits: {
                [COMMUTER_CUSTOM_UNIT_ID]: {
                    customUnitID: COMMUTER_CUSTOM_UNIT_ID,
                    name: CONST.CUSTOM_UNITS.NAME_DISTANCE,
                    enabled: true,
                    attributes: {unit: CONST.CUSTOM_UNITS.DISTANCE_UNIT_MILES},
                    rates: {
                        [COMMUTER_RATE_ID]: {
                            customUnitRateID: COMMUTER_RATE_ID,
                            name: 'Default Rate',
                            rate: 67,
                            currency: CONST.CURRENCY.USD,
                            enabled: true,
                            attributes: {},
                            subRates: [],
                        },
                    },
                },
            },
            commuterExclusions: {
                method: CONST.POLICY.COMMUTER_EXCLUSION_METHOD.FIXED_DISTANCE,
                fixedDistance: 1,
                fixedDistanceUnit: CONST.CUSTOM_UNITS.DISTANCE_UNIT_MILES,
            },
        } as Policy;
        const commuterTransaction = {
            ...createRandomTransaction(9),
            transactionID: COMMUTER_TRANSACTION_ID,
            currency: CONST.CURRENCY.USD,
            comment: {
                customUnit: {
                    customUnitRateID: COMMUTER_RATE_ID,
                    distanceUnit: CONST.CUSTOM_UNITS.DISTANCE_UNIT_MILES,
                    routeDistanceMeters: ROUTE_DISTANCE_METERS,
                },
            },
        };
        const commuterFieldParams = {
            transactionID: COMMUTER_TRANSACTION_ID,
            policy: commuterPolicy,
            customUnitRateID: COMMUTER_RATE_ID,
            routeDistanceMeters: ROUTE_DISTANCE_METERS,
            distanceUnit: CONST.CUSTOM_UNITS.DISTANCE_UNIT_MILES,
            translate: translateLocal,
            toLocaleDigit: (digit: string) => digit,
            getCurrencySymbol: getCurrencySymbolLocal,
        };

        afterEach(async () => {
            await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION_DRAFT}${COMMUTER_TRANSACTION_ID}`, null);
            await waitForBatchedUpdates();
        });

        it('applies the workspace commuter exclusion to a workspace expense', async () => {
            setMoneyRequestCommuterExclusionFields({...commuterFieldParams, transaction: commuterTransaction, isPolicyExpenseChat: true});
            await waitForBatchedUpdates();

            // The 1 mile exclusion leaves 3 of the 4 route miles reimbursable, and the amount follows the reimbursable distance
            const draft = await getOnyxValue(`${ONYXKEYS.COLLECTION.TRANSACTION_DRAFT}${COMMUTER_TRANSACTION_ID}`);
            expect(draft?.comment?.customUnit?.commuterExclusion).toBe(1);
            expect(draft?.comment?.customUnit?.reimbursableDistance).toBe(3);
            expect(draft?.modifiedAmount).toBe(201);
        });

        it('clears commuter fields for a self-DM expense created on a workspace rate', async () => {
            // A workspace participant was selected first, so the draft already carries the exclusion
            await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION_DRAFT}${COMMUTER_TRANSACTION_ID}`, {
                modifiedAmount: 201,
                modifiedMerchant: '3.00 mi @ $0.67 / mi',
                comment: {customUnit: {commuterExclusion: 1, reimbursableDistance: 3}},
            });
            await waitForBatchedUpdates();

            const transactionWithExclusion = {
                ...commuterTransaction,
                comment: {customUnit: {...commuterTransaction.comment.customUnit, commuterExclusion: 1, reimbursableDistance: 3}},
            };
            setMoneyRequestCommuterExclusionFields({...commuterFieldParams, transaction: transactionWithExclusion, isPolicyExpenseChat: false});
            await waitForBatchedUpdates();

            const draft = await getOnyxValue(`${ONYXKEYS.COLLECTION.TRANSACTION_DRAFT}${COMMUTER_TRANSACTION_ID}`);
            expect(draft?.comment?.customUnit?.commuterExclusion).toBeUndefined();
            expect(draft?.comment?.customUnit?.reimbursableDistance).toBeUndefined();
            expect(draft?.comment?.customUnit?.commuterExclusionMethod).toBeUndefined();
            expect(draft?.modifiedAmount).toBeUndefined();
            expect(draft?.modifiedMerchant).toBeUndefined();
        });
    });

    describe('getMoneyRequestParticipantOptions', () => {
        const fakeReport = createRandomReport(1, CONST.REPORT.CHAT_TYPE.POLICY_EXPENSE_CHAT);
        const fakePolicy = createRandomPolicy(1, CONST.POLICY.TYPE.TEAM);

        beforeEach(async () => {
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${fakeReport.reportID}`, {
                ...fakeReport,
                participants: {
                    [TEST_USER_ACCOUNT_ID]: {
                        notificationPreference: CONST.REPORT.NOTIFICATION_PREFERENCE.ALWAYS,
                        role: CONST.REPORT.ROLE.MEMBER,
                    },
                },
            });
        });

        afterEach(async () => {
            await Onyx.clear();
        });

        it('should return participants when conciergeReportID is undefined', () => {
            const participants = getMoneyRequestParticipantOptions({
                currentUserAccountID,
                report: fakeReport,
                policy: fakePolicy,
                personalDetails: {},
                conciergeReportID: undefined,
                privateIsArchived: undefined,
                reportAttributesDerived: undefined,
                reportDraft: undefined,
                rules: undefined,
                translate: translateLocal,
                convertToDisplayString,
                dateFnsLocale: undefined,
                formatPhoneNumber,
            });
            expect(Array.isArray(participants)).toBe(true);
        });

        it('should return participants when conciergeReportID is provided', () => {
            const participants = getMoneyRequestParticipantOptions({
                currentUserAccountID,
                report: fakeReport,
                policy: fakePolicy,
                personalDetails: {},
                conciergeReportID: 'concierge123',
                privateIsArchived: undefined,
                reportAttributesDerived: undefined,
                reportDraft: undefined,
                rules: undefined,
                translate: translateLocal,
                convertToDisplayString,
                dateFnsLocale: undefined,
                formatPhoneNumber,
            });
            expect(Array.isArray(participants)).toBe(true);
        });

        it('should pass conciergeReportID through to getReportOption for policy expense chat participants', () => {
            const participants = getMoneyRequestParticipantOptions({
                currentUserAccountID,
                report: fakeReport,
                policy: fakePolicy,
                personalDetails: {},
                conciergeReportID: 'concierge456',
                privateIsArchived: undefined,
                reportAttributesDerived: undefined,
                reportDraft: undefined,
                rules: undefined,
                translate: translateLocal,
                convertToDisplayString,
                dateFnsLocale: undefined,
                formatPhoneNumber,
            });
            // For policy expense chat, participants have accountID 0 and go through getReportOption
            // which uses conciergeReportID for identifying concierge chat
            expect(Array.isArray(participants)).toBe(true);
            expect(participants.length).toBeGreaterThan(0);
        });

        it('should return participants with privateIsArchived passed through', () => {
            const participants = getMoneyRequestParticipantOptions({
                currentUserAccountID,
                report: fakeReport,
                policy: fakePolicy,
                personalDetails: {},
                conciergeReportID: undefined,
                privateIsArchived: true,
                reportAttributesDerived: undefined,
                reportDraft: undefined,
                rules: undefined,
                translate: translateLocal,
                convertToDisplayString,
                dateFnsLocale: undefined,
                formatPhoneNumber,
            });
            expect(Array.isArray(participants)).toBe(true);
        });

        it('should return participants for report with no chat participants (DM-like)', () => {
            const dmReport = {
                ...createRandomReport(2, undefined),
                participants: {},
            };
            const participants = getMoneyRequestParticipantOptions({
                currentUserAccountID,
                report: dmReport,
                policy: fakePolicy,
                personalDetails: {},
                conciergeReportID: undefined,
                privateIsArchived: undefined,
                reportAttributesDerived: undefined,
                reportDraft: undefined,
                rules: undefined,
                translate: translateLocal,
                convertToDisplayString,
                dateFnsLocale: undefined,
                formatPhoneNumber,
            });
            expect(Array.isArray(participants)).toBe(true);
        });

        it('should mark policy expense chat participant as disabled when reportDrafts contains the report', () => {
            const participants = getMoneyRequestParticipantOptions({
                currentUserAccountID,
                report: fakeReport,
                policy: fakePolicy,
                personalDetails: {},
                conciergeReportID: undefined,
                privateIsArchived: undefined,
                reportAttributesDerived: undefined,
                reportDraft: fakeReport,
                rules: undefined,
                translate: translateLocal,
                convertToDisplayString,
                dateFnsLocale: undefined,
                formatPhoneNumber,
            });
            expect(Array.isArray(participants)).toBe(true);
            expect(participants.length).toBeGreaterThan(0);
            expect(participants.at(0)).toMatchObject({isDisabled: true});
        });

        it('should not mark participant as disabled when reportDraft is undefined', () => {
            const participants = getMoneyRequestParticipantOptions({
                currentUserAccountID,
                report: fakeReport,
                policy: fakePolicy,
                personalDetails: {},
                conciergeReportID: undefined,
                privateIsArchived: undefined,
                reportAttributesDerived: undefined,
                reportDraft: undefined,
                rules: undefined,
                translate: translateLocal,
                convertToDisplayString,
                dateFnsLocale: undefined,
                formatPhoneNumber,
            });
            expect(Array.isArray(participants)).toBe(true);
            expect(participants.length).toBeGreaterThan(0);
            expect(participants.at(0)).toMatchObject({isDisabled: false});
        });

        it('should not mark participant as disabled when reportDrafts is undefined', () => {
            const participants = getMoneyRequestParticipantOptions({
                currentUserAccountID,
                report: fakeReport,
                policy: fakePolicy,
                personalDetails: {},
                conciergeReportID: undefined,
                privateIsArchived: undefined,
                reportAttributesDerived: undefined,
                reportDraft: undefined,
                rules: undefined,
                translate: translateLocal,
                convertToDisplayString,
                dateFnsLocale: undefined,
                formatPhoneNumber,
            });
            expect(Array.isArray(participants)).toBe(true);
            expect(participants.length).toBeGreaterThan(0);
            // When reportDraft is undefined, getReportOrDraftReport falls back to the deprecatedAllReportsDraft collection,
            // and since no draft is set, isDisabled should be false
            expect(participants.at(0)).toMatchObject({isDisabled: false});
        });
    });

    describe('shouldUseDefaultExpensePolicy', () => {
        const fakePolicy = createRandomPolicy(1, CONST.POLICY.TYPE.TEAM);

        it('should return true when iouType is CREATE with a paid group policy and no billing restrictions', () => {
            const policy = {
                ...fakePolicy,
                type: CONST.POLICY.TYPE.TEAM,
            };

            expect(shouldUseDefaultExpensePolicy(CONST.IOU.TYPE.CREATE, policy, 0, undefined, undefined, currentUserAccountID)).toBe(true);
        });

        it('should return false when iouType is not CREATE', () => {
            const policy = {
                ...fakePolicy,
                type: CONST.POLICY.TYPE.TEAM,
            };

            expect(shouldUseDefaultExpensePolicy(CONST.IOU.TYPE.SUBMIT, policy, 0, undefined, undefined, currentUserAccountID)).toBe(false);
            expect(shouldUseDefaultExpensePolicy(CONST.IOU.TYPE.TRACK, policy, 0, undefined, undefined, currentUserAccountID)).toBe(false);
            expect(shouldUseDefaultExpensePolicy(CONST.IOU.TYPE.SPLIT, policy, 0, undefined, undefined, currentUserAccountID)).toBe(false);
        });

        it('should return false when policy is not a paid group policy', () => {
            const policy = {
                ...fakePolicy,
                type: CONST.POLICY.TYPE.PERSONAL,
            };

            expect(shouldUseDefaultExpensePolicy(CONST.IOU.TYPE.CREATE, policy, 0, undefined, undefined, currentUserAccountID)).toBe(false);
        });

        it('should return false when policy is not a group policy', () => {
            const policy = {
                ...fakePolicy,
                type: CONST.POLICY.TYPE.PERSONAL,
            };

            expect(shouldUseDefaultExpensePolicy(CONST.IOU.TYPE.CREATE, policy, 0, undefined, undefined, currentUserAccountID)).toBe(false);
        });

        it('should return false when policy is undefined', () => {
            expect(shouldUseDefaultExpensePolicy(CONST.IOU.TYPE.CREATE, undefined, 0, undefined, undefined, currentUserAccountID)).toBe(false);
        });

        it('should return false when policy is null', () => {
            expect(shouldUseDefaultExpensePolicy(CONST.IOU.TYPE.CREATE, null, 0, undefined, undefined, currentUserAccountID)).toBe(false);
        });

        it('should handle amountOwed being undefined', () => {
            const policy = {
                ...fakePolicy,
                type: CONST.POLICY.TYPE.TEAM,
            };

            expect(shouldUseDefaultExpensePolicy(CONST.IOU.TYPE.CREATE, policy, undefined, undefined, undefined, currentUserAccountID)).toBe(true);
        });

        it('should pass ownerBillingGracePeriodEnd through to shouldRestrictUserBillableActions', async () => {
            const policy = {
                ...fakePolicy,
                type: CONST.POLICY.TYPE.TEAM,
                ownerAccountID: TEST_USER_ACCOUNT_ID,
            };
            const pastDate = Math.floor(Date.now() / 1000) - 86400 * 30;

            await Onyx.set(ONYXKEYS.SESSION, {accountID: TEST_USER_ACCOUNT_ID});
            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${policy.id}`, policy);

            expect(shouldUseDefaultExpensePolicy(CONST.IOU.TYPE.CREATE, policy, 100, undefined, pastDate, TEST_USER_ACCOUNT_ID)).toBe(false);

            await Onyx.clear();
        });
    });
});
