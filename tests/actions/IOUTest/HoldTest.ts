import {changeMoneyRequestHoldStatus, getReportFromHoldRequestsOnyxData, putOnHold, putTransactionsOnHold, unholdRequest} from '@libs/actions/IOU/Hold';
import initOnyxDerivedValues from '@libs/actions/OnyxDerived';
import type {write} from '@libs/API';
import {WRITE_COMMANDS} from '@libs/API/types';
import {getMicroSecondOnyxErrorWithTranslationKey} from '@libs/ErrorUtils';
import getHoldMenuAmounts from '@libs/HoldMenuUtils';
import createDynamicRoute from '@libs/Navigation/helpers/dynamicRoutesUtils/createDynamicRoute';
import * as SequentialQueue from '@libs/Network/SequentialQueue';
// eslint-disable-next-line no-restricted-imports -- namespace import only types jest.requireActual for the PolicyUtils mock, so there is no runtime use of the billing helper
import type * as PolicyUtils from '@libs/PolicyUtils';
import {getAllReportActions, getOriginalMessage, getReportActionMessage, getSortedReportActions} from '@libs/ReportActionsUtils';
import {buildOptimisticCreatedReportAction, buildOptimisticIOUReport, buildOptimisticIOUReportAction, buildTransactionThread} from '@libs/ReportUtils';
import {buildOptimisticTransaction} from '@libs/TransactionUtils';

import type * as ReportActionSubscribers from '@userActions/Report/reportActionSubscribers';
import {notifyNewAction} from '@userActions/Report/reportActionSubscribers';

import CONST from '@src/CONST';
import IntlStore from '@src/languages/IntlStore';
import OnyxUpdateManager from '@src/libs/actions/OnyxUpdateManager';
import Navigation from '@src/libs/Navigation/Navigation';
import ONYXKEYS from '@src/ONYXKEYS';
import {DYNAMIC_ROUTES} from '@src/ROUTES';
import type {Policy, Report} from '@src/types/onyx';
import type {ReportCollectionDataSet} from '@src/types/onyx/Report';
import type ReportAction from '@src/types/onyx/ReportAction';
import type {ReportActions, ReportActionsCollectionDataSet} from '@src/types/onyx/ReportAction';
import type {TransactionCollectionDataSet} from '@src/types/onyx/Transaction';

import type {OnyxEntry, OnyxInputValue} from 'react-native-onyx';

/* eslint-disable @typescript-eslint/no-unsafe-assignment */
import Onyx from 'react-native-onyx';

import type {MockFetch} from '../../utils/TestHelper';

import createRandomPolicy from '../../utils/collections/policies';
import createMock from '../../utils/createMock';
import getOnyxValue from '../../utils/getOnyxValue';
import {convertToDisplayString, createGlobalFetchMock, expectAPICommandToHaveBeenCalled, getCurrencyDecimalsLocal} from '../../utils/TestHelper';
import {hasDefinedProperty, isObject} from '../../utils/typeGuards';
import waitForBatchedUpdates from '../../utils/waitForBatchedUpdates';

const topMostReportID = '23423423';
jest.mock('@src/libs/Navigation/Navigation', () => ({
    navigate: jest.fn(),
    dismissModal: jest.fn(),
    dismissModalWithReport: jest.fn(),
    goBack: jest.fn(),
    getTopmostReportId: jest.fn(() => topMostReportID),
    setNavigationActionToMicrotaskQueue: jest.fn(),
    removeScreenByKey: jest.fn(),
    isNavigationReady: jest.fn(() => Promise.resolve()),
    getReportRouteByID: jest.fn(),
    getActiveRouteWithoutParams: jest.fn(),
    getActiveRoute: jest.fn(),
    navigationRef: {
        getRootState: jest.fn(),
    },
}));

jest.mock('@react-navigation/native');

jest.mock('@libs/Navigation/helpers/isSearchTopmostFullScreenRoute', () => jest.fn());

jest.mock('@userActions/Report/reportActionSubscribers', () => ({
    ...jest.requireActual<typeof ReportActionSubscribers>('@userActions/Report/reportActionSubscribers'),
    notifyNewAction: jest.fn(),
}));

jest.mock('@libs/PolicyUtils', () => ({
    ...jest.requireActual<typeof PolicyUtils>('@libs/PolicyUtils'),
    isPaidGroupPolicy: jest.fn().mockReturnValue(true),
    isPolicyOwner: jest.fn().mockImplementation((policy?: OnyxEntry<Policy>, currentUserAccountID?: number) => !!currentUserAccountID && policy?.ownerAccountID === currentUserAccountID),
}));

const RORY_EMAIL = 'rory@expensifail.com';
const RORY_ACCOUNT_ID = 3;

OnyxUpdateManager();

describe('actions/IOU/Hold', () => {
    let mockFetch: MockFetch;
    beforeAll(() => {
        Onyx.init({
            keys: ONYXKEYS,
            initialKeyStates: {
                [ONYXKEYS.SESSION]: {accountID: RORY_ACCOUNT_ID, email: RORY_EMAIL},
                [ONYXKEYS.PERSONAL_DETAILS_LIST]: {[RORY_ACCOUNT_ID]: {accountID: RORY_ACCOUNT_ID, login: RORY_EMAIL}},
            },
        });
        initOnyxDerivedValues();
        IntlStore.load(CONST.LOCALES.EN);
        return waitForBatchedUpdates();
    });

    beforeEach(() => {
        jest.clearAllTimers();
        mockFetch = createGlobalFetchMock();
        globalThis.fetch = mockFetch;
        return Onyx.clear().then(waitForBatchedUpdates);
    });

    afterEach(() => {
        jest.clearAllMocks();
    });

    describe('putOnHold', () => {
        test.each([undefined])('preserves an unloaded existing thread %p and its rollback', async (initialReport) => {
            // Given an existing thread ID whose report is not loaded in Onyx.
            const transaction = buildOptimisticTransaction({transactionParams: {amount: 100, currency: 'USD', reportID: 'parent'}});
            const request = jest.spyOn(jest.requireActual<{write: typeof write}>('@libs/API'), 'write').mockResolvedValue(undefined);
            // When the real action puts the transaction on hold without creating another thread.
            putOnHold({
                transactionID: transaction.transactionID,
                transaction,
                comment: 'Review',
                initialReportID: 'existing-thread',
                initialReport,
                transactionReport: undefined,
                transactionReportActions: undefined,
                isOffline: true,
                currentUserLogin: RORY_EMAIL,
                currentUserAccountID: RORY_ACCOUNT_ID,
                transactionViolations: undefined,
                isTrackIntentUser: undefined,
                delegateAccountID: undefined,
                rules: undefined,
            });
            const data = request.mock.calls.at(0)?.[2];
            expect(data).toBeDefined();
            expect(request.mock.calls.at(0)?.[1]).not.toHaveProperty('transactionThreadReportID');
            expect(data?.optimisticData?.filter((update) => update.onyxMethod === Onyx.METHOD.SET)).toEqual([]);
            const rollback = data?.failureData?.find((update) => update.key === `${ONYXKEYS.COLLECTION.REPORT}existing-thread`);
            expect(rollback).toBeDefined();
            expect(rollback?.value).toEqual({lastVisibleActionCreated: undefined});
            await Onyx.update(data?.optimisticData ?? []);
            // Then the original thread receives the comment and the rollback removes the held state.
            expect(await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}existing-thread`)).toBeDefined();
            expect((await getOnyxValue(`${ONYXKEYS.COLLECTION.TRANSACTION}${transaction.transactionID}`))?.comment?.hold).toBeTruthy();
            await Onyx.update(data?.failureData ?? []);
            expect((await getOnyxValue(`${ONYXKEYS.COLLECTION.TRANSACTION}${transaction.transactionID}`))?.comment).not.toHaveProperty('hold');
            request.mockRestore();
        });

        it('creates and links a new thread and clears it on failure', async () => {
            // Given an IOU action without a transaction thread, as produced during expense creation.
            const report = buildOptimisticIOUReport(1, 2, 100, '99', 'USD', getCurrencyDecimalsLocal);
            const transaction = buildOptimisticTransaction({transactionParams: {amount: 100, currency: 'USD', reportID: report.reportID}});
            const action = buildOptimisticIOUReportAction({
                type: CONST.IOU.REPORT_ACTION_TYPE.CREATE,
                amount: 100,
                currency: 'USD',
                comment: '',
                participants: [],
                transactionID: transaction.transactionID,
                getCurrencyDecimals: getCurrencyDecimalsLocal,
            });
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${report.reportID}`, report);
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${report.reportID}`, {[action.reportActionID]: action});
            await waitForBatchedUpdates();
            const request = jest.spyOn(jest.requireActual<{write: typeof write}>('@libs/API'), 'write').mockResolvedValue(undefined);
            // When the production action creates the complete thread before its SET and link updates.
            putOnHold({
                transactionID: transaction.transactionID,
                transaction,
                comment: 'Review',
                initialReportID: undefined,
                initialReport: undefined,
                transactionReport: undefined,
                transactionReportActions: undefined,
                isOffline: true,
                currentUserLogin: RORY_EMAIL,
                currentUserAccountID: RORY_ACCOUNT_ID,
                transactionViolations: undefined,
                isTrackIntentUser: undefined,
                delegateAccountID: undefined,
                rules: undefined,
            });
            const data = request.mock.calls.at(0)?.[2];
            const params = request.mock.calls.at(0)?.[1];
            expect(data).toBeDefined();
            expect(params).toHaveProperty('transactionThreadReportID');
            const threadID = params && 'transactionThreadReportID' in params ? params.transactionThreadReportID : undefined;
            expect(typeof threadID).toBe('string');
            const threadUpdate = data?.optimisticData?.find((update) => update.onyxMethod === Onyx.METHOD.SET && update.key.startsWith(ONYXKEYS.COLLECTION.REPORT));
            expect(threadUpdate).toBeDefined();
            await Onyx.update(data?.optimisticData ?? []);
            const parentActions = await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${report.reportID}`);
            // Then real Onyx links the parent action to the created thread and rollback restores that link.
            expect(parentActions?.[action.reportActionID]).toHaveProperty('childReportID', threadID);
            await Onyx.update(data?.failureData ?? []);
            const reverted = await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${report.reportID}`);
            expect(reverted?.[action.reportActionID]).not.toHaveProperty('childReportID');
            expect(await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT}${threadID}`)).toBeFalsy();
            request.mockRestore();
        });

        test("should update the transaction thread report's lastVisibleActionCreated to the optimistically added hold comment report action created timestamp", () => {
            const iouReport = buildOptimisticIOUReport(1, 2, 100, '1', 'USD', getCurrencyDecimalsLocal);
            const transaction = buildOptimisticTransaction({
                transactionParams: {
                    amount: 100,
                    currency: 'USD',
                    reportID: iouReport.reportID,
                },
            });

            const transactionCollectionDataSet: TransactionCollectionDataSet = {
                [`${ONYXKEYS.COLLECTION.TRANSACTION}${transaction.transactionID}`]: transaction,
            };
            const iouAction: ReportAction = buildOptimisticIOUReportAction({
                type: CONST.IOU.REPORT_ACTION_TYPE.CREATE,
                amount: transaction.amount,
                currency: transaction.currency,
                comment: '',
                participants: [],
                transactionID: transaction.transactionID,
                getCurrencyDecimals: getCurrencyDecimalsLocal,
            });
            const transactionThread = buildTransactionThread(iouAction, iouReport, RORY_ACCOUNT_ID);

            const actions: OnyxInputValue<ReportActions> = {[`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${iouAction.reportActionID}`]: iouAction};
            const reportCollectionDataSet: ReportCollectionDataSet = {
                [`${ONYXKEYS.COLLECTION.REPORT}${transactionThread.reportID}`]: transactionThread,
                [`${ONYXKEYS.COLLECTION.REPORT}${iouReport.reportID}`]: iouReport,
            };
            const actionCollectionDataSet: ReportActionsCollectionDataSet = {[`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${iouReport.reportID}`]: actions};
            const comment = 'hold reason';

            return waitForBatchedUpdates()
                .then(() => Onyx.multiSet({...reportCollectionDataSet, ...transactionCollectionDataSet, ...actionCollectionDataSet}))
                .then(() => {
                    // When an expense is put on hold
                    putOnHold({
                        transactionID: transaction.transactionID,
                        transaction,
                        comment,
                        initialReportID: transactionThread.reportID,
                        initialReport: transactionThread,
                        transactionReport: iouReport,
                        transactionReportActions: undefined,
                        isOffline: false,
                        currentUserLogin: RORY_EMAIL,
                        currentUserAccountID: RORY_ACCOUNT_ID,
                        transactionViolations: undefined,
                        isTrackIntentUser: false,
                        delegateAccountID: undefined,
                        rules: undefined,
                    });
                    return waitForBatchedUpdates();
                })
                .then(() => {
                    return new Promise<void>((resolve) => {
                        const connection = Onyx.connect({
                            key: `${ONYXKEYS.COLLECTION.REPORT}${transactionThread.reportID}`,
                            callback: (report) => {
                                connection.unsubscribe();
                                const lastVisibleActionCreated = report?.lastVisibleActionCreated;
                                const connection2 = Onyx.connect({
                                    key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${transactionThread.reportID}`,
                                    callback: (reportActions) => {
                                        connection2.unsubscribe();
                                        resolve();
                                        const lastAction = getSortedReportActions(Object.values(reportActions ?? {}), true).at(0);
                                        const message = getReportActionMessage(lastAction);
                                        // Then the transaction thread report lastVisibleActionCreated should equal the hold comment action created timestamp.
                                        expect(message?.text).toBe(comment);
                                        expect(lastVisibleActionCreated).toBe(lastAction?.created);
                                    },
                                });
                            },
                        });
                    });
                });
        });

        test('should create transaction thread optimistically when initialReportID is undefined', () => {
            const iouReport = buildOptimisticIOUReport(1, 2, 100, '1', 'USD', getCurrencyDecimalsLocal);
            const transaction = buildOptimisticTransaction({
                transactionParams: {
                    amount: 100,
                    currency: 'USD',
                    reportID: iouReport.reportID,
                },
            });
            const transactionCollectionDataSet: TransactionCollectionDataSet = {
                [`${ONYXKEYS.COLLECTION.TRANSACTION}${transaction.transactionID}`]: transaction,
            };
            const iouAction: ReportAction = buildOptimisticIOUReportAction({
                type: CONST.IOU.REPORT_ACTION_TYPE.CREATE,
                amount: transaction.amount,
                currency: transaction.currency,
                comment: '',
                participants: [],
                transactionID: transaction.transactionID,
                getCurrencyDecimals: getCurrencyDecimalsLocal,
            });
            const actions: OnyxInputValue<ReportActions> = {[iouAction.reportActionID]: iouAction};
            const reportCollectionDataSet: ReportCollectionDataSet = {
                [`${ONYXKEYS.COLLECTION.REPORT}${iouReport.reportID}`]: iouReport,
            };
            const actionCollectionDataSet: ReportActionsCollectionDataSet = {
                [`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${iouReport.reportID}`]: actions,
            };
            const comment = 'hold reason for new thread';

            return waitForBatchedUpdates()
                .then(() => Onyx.multiSet({...reportCollectionDataSet, ...transactionCollectionDataSet, ...actionCollectionDataSet}))
                .then(() => {
                    // When an expense is put on hold without existing transaction thread (undefined initialReportID)
                    putOnHold({
                        transactionID: transaction.transactionID,
                        transaction,
                        comment,
                        initialReportID: undefined,
                        initialReport: undefined,
                        transactionReport: iouReport,
                        transactionReportActions: undefined,
                        isOffline: false,
                        currentUserLogin: RORY_EMAIL,
                        currentUserAccountID: RORY_ACCOUNT_ID,
                        transactionViolations: undefined,
                        isTrackIntentUser: false,
                        delegateAccountID: undefined,
                        rules: undefined,
                    });
                    return waitForBatchedUpdates();
                })
                .then(() => {
                    return new Promise<void>((resolve) => {
                        const connection = Onyx.connect({
                            key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${iouReport.reportID}`,
                            callback: (reportActions) => {
                                connection.unsubscribe();
                                const updatedIOUAction = reportActions?.[iouAction.reportActionID];
                                // Verify that IOU action now has childReportID set optimistically
                                expect(updatedIOUAction?.childReportID).toBeDefined();
                                resolve();
                            },
                        });
                    });
                });
        });

        test.each([
            [CONST.REPORT.STATUS_NUM.OPEN, true],
            [CONST.REPORT.STATUS_NUM.SUBMITTED, false],
            [CONST.REPORT.STATUS_NUM.APPROVED, false],
            [CONST.REPORT.STATUS_NUM.REIMBURSED, false],
        ])('should build the optimistic next step only for an open report (statusNum %p, builds next step: %p)', (statusNum, shouldBuildNextStep) => {
            // Given an expense report with the given status
            const iouReport: Report = {...buildOptimisticIOUReport(1, 2, 100, '1', 'USD', getCurrencyDecimalsLocal), statusNum};
            const transaction = buildOptimisticTransaction({transactionParams: {amount: 100, currency: 'USD', reportID: iouReport.reportID}});
            const request = jest.spyOn(jest.requireActual<{write: typeof write}>('@libs/API'), 'write').mockResolvedValue(undefined);

            // When an expense in that report is put on hold
            putOnHold({
                transactionID: transaction.transactionID,
                transaction,
                comment: 'hold reason',
                initialReportID: 'existing-thread',
                initialReport: undefined,
                transactionReport: iouReport,
                transactionReportActions: undefined,
                isOffline: true,
                currentUserLogin: RORY_EMAIL,
                currentUserAccountID: RORY_ACCOUNT_ID,
                transactionViolations: undefined,
                isTrackIntentUser: false,
                delegateAccountID: undefined,
                rules: undefined,
            });

            // Then the next step is only rebuilt for an open report, because holding doesn't change the next step of a report past the open status
            const nextStepUpdate = request.mock.calls
                .at(0)?.[2]
                ?.optimisticData?.find((update) => update.key === `${ONYXKEYS.COLLECTION.REPORT}${iouReport.reportID}` && isObject(update.value) && 'nextStep' in update.value);
            expect(!!nextStepUpdate).toBe(shouldBuildNextStep);
            request.mockRestore();
        });
    });

    describe('putTransactionsOnHold', () => {
        test.each([false, true])('keeps the payment amounts correct after bulk hold and partial unhold (reverse order: %p)', async (shouldReverseOrder) => {
            // Given two reimbursable expenses on the same $29 expense report.
            const expenseReport: Report = {
                ...buildOptimisticIOUReport(1, 2, -2900, '1', 'USD', getCurrencyDecimalsLocal),
                type: CONST.REPORT.TYPE.EXPENSE,
                total: -2900,
                reimbursableTotal: -2900,
                nonReimbursableTotal: 0,
                unheldTotal: -2900,
                unheldReimbursableTotal: -2900,
                unheldNonReimbursableTotal: 0,
            };
            const transactions = [1400, 1500].map((amount) =>
                buildOptimisticTransaction({transactionParams: {amount: -amount, currency: 'USD', reportID: expenseReport.reportID, reimbursable: true}}),
            );
            const reportActions = Object.fromEntries(
                transactions.map((transaction) => {
                    const action = buildOptimisticIOUReportAction({
                        type: CONST.IOU.REPORT_ACTION_TYPE.CREATE,
                        amount: transaction.amount,
                        currency: transaction.currency,
                        comment: '',
                        participants: [],
                        transactionID: transaction.transactionID,
                        getCurrencyDecimals: getCurrencyDecimalsLocal,
                    });
                    return [action.reportActionID, action];
                }),
            );
            const reportCollectionDataSet: ReportCollectionDataSet = {[`${ONYXKEYS.COLLECTION.REPORT}${expenseReport.reportID}`]: expenseReport};
            const actionCollectionDataSet: ReportActionsCollectionDataSet = {[`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${expenseReport.reportID}`]: reportActions};
            const transactionCollectionDataSet: TransactionCollectionDataSet = Object.fromEntries(
                transactions.map((transaction) => [`${ONYXKEYS.COLLECTION.TRANSACTION}${transaction.transactionID}`, transaction]),
            );
            await Onyx.multiSet({...reportCollectionDataSet, ...transactionCollectionDataSet, ...actionCollectionDataSet});
            await waitForBatchedUpdates();

            // When both expenses are held in one synchronous loop, each deduction must include the previous one.
            const transactionsID = transactions.map((transaction) => transaction.transactionID);
            putTransactionsOnHold({
                transactionsID: shouldReverseOrder ? transactionsID.toReversed() : transactionsID,
                allReports: {[`${ONYXKEYS.COLLECTION.REPORT}${expenseReport.reportID}`]: expenseReport},
                comment: 'Review expenses',
                reportID: expenseReport.reportID,
                reportActions,
                isOffline: false,
                currentUserLogin: RORY_EMAIL,
                currentUserAccountID: RORY_ACCOUNT_ID,
                allTransactionViolations: undefined,
                transactions,
                isTrackIntentUser: false,
                delegateAccountID: undefined,
                rules: undefined,
            });
            await waitForBatchedUpdates();

            // Then no amount is payable until an expense is unheld.
            const heldReport = await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT}${expenseReport.reportID}`);
            expect(heldReport).toMatchObject({unheldTotal: 0, unheldReimbursableTotal: 0, unheldNonReimbursableTotal: 0});
            const heldTransaction = await getOnyxValue(`${ONYXKEYS.COLLECTION.TRANSACTION}${transactions[1].transactionID}`);
            const updatedActions = await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${expenseReport.reportID}`);
            const threadReportID = updatedActions?.[Object.values(reportActions)[1].reportActionID]?.childReportID;
            if (!threadReportID) {
                throw new Error('Expected the bulk hold to create a thread for the $15 expense');
            }

            // When only the $15 expense is unheld, use the report totals left by the bulk hold.
            const optimisticUnheldReport = unholdRequest({
                transactionID: transactions[1].transactionID,
                reportID: threadReportID,
                transactionReport: heldReport,
                report: undefined,
                transaction: heldTransaction,
                policy: undefined,
                isOffline: false,
                currentUserLogin: RORY_EMAIL,
                currentUserAccountID: RORY_ACCOUNT_ID,
                transactionViolations: undefined,
                isTrackIntentUser: false,
                delegateAccountID: undefined,
                rules: undefined,
            });
            await waitForBatchedUpdates();

            // Then the real payment formatter offers $15 for unheld expenses and $29 for the full report.
            expect(optimisticUnheldReport).toMatchObject({unheldTotal: -1500, unheldReimbursableTotal: -1500, unheldNonReimbursableTotal: 0});
            const unheldReport = await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT}${expenseReport.reportID}`);
            const updatedTransactions = await Promise.all(transactions.map((transaction) => getOnyxValue(`${ONYXKEYS.COLLECTION.TRANSACTION}${transaction.transactionID}`)));
            expect(unheldReport).toMatchObject({unheldTotal: -1500, unheldReimbursableTotal: -1500, unheldNonReimbursableTotal: 0});
            expect(
                getHoldMenuAmounts(
                    unheldReport,
                    true,
                    updatedTransactions.filter((transaction) => !!transaction),
                    convertToDisplayString,
                ),
            ).toMatchObject({
                nonHeldAmount: '$15.00',
                fullAmount: '$29.00',
            });
        });

        test('should call putOnHold for each transaction ID', () => {
            const iouReport = buildOptimisticIOUReport(1, 2, 300, '1', 'USD', getCurrencyDecimalsLocal);
            const transaction1 = buildOptimisticTransaction({
                transactionParams: {
                    amount: 100,
                    currency: 'USD',
                    reportID: iouReport.reportID,
                },
            });
            const transaction2 = buildOptimisticTransaction({
                transactionParams: {
                    amount: 200,
                    currency: 'USD',
                    reportID: iouReport.reportID,
                },
            });

            const iouAction1: ReportAction = buildOptimisticIOUReportAction({
                type: CONST.IOU.REPORT_ACTION_TYPE.CREATE,
                amount: transaction1.amount,
                currency: transaction1.currency,
                comment: '',
                participants: [],
                transactionID: transaction1.transactionID,
                getCurrencyDecimals: getCurrencyDecimalsLocal,
            });
            const iouAction2: ReportAction = buildOptimisticIOUReportAction({
                type: CONST.IOU.REPORT_ACTION_TYPE.CREATE,
                amount: transaction2.amount,
                currency: transaction2.currency,
                comment: '',
                participants: [],
                transactionID: transaction2.transactionID,
                getCurrencyDecimals: getCurrencyDecimalsLocal,
            });
            const transactionThread1 = buildTransactionThread(iouAction1, iouReport, RORY_ACCOUNT_ID);
            const transactionThread2 = buildTransactionThread(iouAction2, iouReport, RORY_ACCOUNT_ID);

            const transactionCollectionDataSet: TransactionCollectionDataSet = {
                [`${ONYXKEYS.COLLECTION.TRANSACTION}${transaction1.transactionID}`]: transaction1,
                [`${ONYXKEYS.COLLECTION.TRANSACTION}${transaction2.transactionID}`]: transaction2,
            };
            const reportCollectionDataSet: ReportCollectionDataSet = {
                [`${ONYXKEYS.COLLECTION.REPORT}${iouReport.reportID}`]: iouReport,
                [`${ONYXKEYS.COLLECTION.REPORT}${transactionThread1.reportID}`]: transactionThread1,
                [`${ONYXKEYS.COLLECTION.REPORT}${transactionThread2.reportID}`]: transactionThread2,
            };
            const actionCollectionDataSet: ReportActionsCollectionDataSet = {
                [`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${iouReport.reportID}`]: {
                    [iouAction1.reportActionID]: iouAction1,
                    [iouAction2.reportActionID]: iouAction2,
                },
            };
            const comment = 'bulk hold reason';

            return waitForBatchedUpdates()
                .then(() => Onyx.multiSet({...reportCollectionDataSet, ...transactionCollectionDataSet, ...actionCollectionDataSet}))
                .then(() => {
                    // When multiple transactions are put on hold
                    putTransactionsOnHold({
                        transactionsID: [transaction1.transactionID, transaction2.transactionID],
                        allReports: {
                            [`${ONYXKEYS.COLLECTION.REPORT}${iouReport.reportID}`]: iouReport,
                            [`${ONYXKEYS.COLLECTION.REPORT}${transactionThread1.reportID}`]: transactionThread1,
                            [`${ONYXKEYS.COLLECTION.REPORT}${transactionThread2.reportID}`]: transactionThread2,
                        },
                        comment,
                        reportID: iouReport.reportID,
                        reportActions: undefined,
                        isOffline: false,
                        currentUserLogin: RORY_EMAIL,
                        currentUserAccountID: RORY_ACCOUNT_ID,
                        allTransactionViolations: undefined,
                        transactions: [transaction1, transaction2],
                        isTrackIntentUser: false,
                        delegateAccountID: undefined,
                        rules: undefined,
                    });
                    return waitForBatchedUpdates();
                })
                .then(() => {
                    return new Promise<void>((resolve) => {
                        let checkedCount = 0;
                        const checkBothTransactions = () => {
                            checkedCount += 1;
                            if (checkedCount === 2) {
                                resolve();
                            }
                        };

                        const connection1 = Onyx.connect({
                            key: `${ONYXKEYS.COLLECTION.TRANSACTION}${transaction1.transactionID}`,
                            callback: (updatedTransaction1) => {
                                connection1.unsubscribe();
                                // Both transactions should have pending hold action set
                                expect(updatedTransaction1?.comment?.hold).toBeDefined();
                                checkBothTransactions();
                            },
                        });
                        const connection2 = Onyx.connect({
                            key: `${ONYXKEYS.COLLECTION.TRANSACTION}${transaction2.transactionID}`,
                            callback: (updatedTransaction2) => {
                                connection2.unsubscribe();
                                expect(updatedTransaction2?.comment?.hold).toBeDefined();
                                checkBothTransactions();
                            },
                        });
                    });
                })
                .then(() => mockFetch.resume());
        });

        test('should invoke navigation for each transaction when isOffline is true', () => {
            const iouReport = buildOptimisticIOUReport(1, 2, 300, '1', 'USD', getCurrencyDecimalsLocal);
            const transaction1 = buildOptimisticTransaction({
                transactionParams: {
                    amount: 100,
                    currency: 'USD',
                    reportID: iouReport.reportID,
                },
            });
            const transaction2 = buildOptimisticTransaction({
                transactionParams: {
                    amount: 200,
                    currency: 'USD',
                    reportID: iouReport.reportID,
                },
            });
            const iouAction1: ReportAction = buildOptimisticIOUReportAction({
                type: CONST.IOU.REPORT_ACTION_TYPE.CREATE,
                amount: transaction1.amount,
                currency: transaction1.currency,
                comment: '',
                participants: [],
                transactionID: transaction1.transactionID,
                getCurrencyDecimals: getCurrencyDecimalsLocal,
            });
            const iouAction2: ReportAction = buildOptimisticIOUReportAction({
                type: CONST.IOU.REPORT_ACTION_TYPE.CREATE,
                amount: transaction2.amount,
                currency: transaction2.currency,
                comment: '',
                participants: [],
                transactionID: transaction2.transactionID,
                getCurrencyDecimals: getCurrencyDecimalsLocal,
            });
            const transactionThread1 = buildTransactionThread(iouAction1, iouReport, RORY_ACCOUNT_ID);
            const transactionThread2 = buildTransactionThread(iouAction2, iouReport, RORY_ACCOUNT_ID);

            const transactionCollectionDataSet: TransactionCollectionDataSet = {
                [`${ONYXKEYS.COLLECTION.TRANSACTION}${transaction1.transactionID}`]: transaction1,
                [`${ONYXKEYS.COLLECTION.TRANSACTION}${transaction2.transactionID}`]: transaction2,
            };
            const reportCollectionDataSet: ReportCollectionDataSet = {
                [`${ONYXKEYS.COLLECTION.REPORT}${iouReport.reportID}`]: iouReport,
                [`${ONYXKEYS.COLLECTION.REPORT}${transactionThread1.reportID}`]: transactionThread1,
                [`${ONYXKEYS.COLLECTION.REPORT}${transactionThread2.reportID}`]: transactionThread2,
            };
            const actionCollectionDataSet: ReportActionsCollectionDataSet = {
                [`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${iouReport.reportID}`]: {
                    [iouAction1.reportActionID]: iouAction1,
                    [iouAction2.reportActionID]: iouAction2,
                },
            };
            const comment = 'offline hold reason';

            return waitForBatchedUpdates()
                .then(() => Onyx.multiSet({...reportCollectionDataSet, ...transactionCollectionDataSet, ...actionCollectionDataSet}))
                .then(() => {
                    jest.mocked(Navigation.setNavigationActionToMicrotaskQueue).mockClear();
                    // When transactions are put on hold while offline (isOffline: true)
                    putTransactionsOnHold({
                        transactionsID: [transaction1.transactionID, transaction2.transactionID],
                        allReports: {
                            [`${ONYXKEYS.COLLECTION.REPORT}${iouReport.reportID}`]: iouReport,
                            [`${ONYXKEYS.COLLECTION.REPORT}${transactionThread1.reportID}`]: transactionThread1,
                            [`${ONYXKEYS.COLLECTION.REPORT}${transactionThread2.reportID}`]: transactionThread2,
                        },
                        comment,
                        reportID: iouReport.reportID,
                        reportActions: undefined,
                        isOffline: true,
                        currentUserLogin: RORY_EMAIL,
                        currentUserAccountID: RORY_ACCOUNT_ID,
                        allTransactionViolations: undefined,
                        transactions: [transaction1, transaction2],
                        isTrackIntentUser: false,
                        delegateAccountID: undefined,
                        rules: undefined,
                    });
                    return waitForBatchedUpdates();
                })
                .then(() => {
                    // Navigation should be called once for each transaction (putOnHold called for each)
                    expect(Navigation.setNavigationActionToMicrotaskQueue).toHaveBeenCalledTimes(2);
                    return mockFetch.resume();
                });
        });

        test('should still hold a transaction missing from the transactions list, without touching report totals for it', () => {
            const iouReport = buildOptimisticIOUReport(1, 2, 300, '1', 'USD', getCurrencyDecimalsLocal);
            const transaction1 = buildOptimisticTransaction({
                transactionParams: {
                    amount: 100,
                    currency: 'USD',
                    reportID: iouReport.reportID,
                },
            });
            const transaction2 = buildOptimisticTransaction({
                transactionParams: {
                    amount: 200,
                    currency: 'USD',
                    reportID: iouReport.reportID,
                },
            });

            const iouAction1: ReportAction = buildOptimisticIOUReportAction({
                type: CONST.IOU.REPORT_ACTION_TYPE.CREATE,
                amount: transaction1.amount,
                currency: transaction1.currency,
                comment: '',
                participants: [],
                transactionID: transaction1.transactionID,
                getCurrencyDecimals: getCurrencyDecimalsLocal,
            });
            const iouAction2: ReportAction = buildOptimisticIOUReportAction({
                type: CONST.IOU.REPORT_ACTION_TYPE.CREATE,
                amount: transaction2.amount,
                currency: transaction2.currency,
                comment: '',
                participants: [],
                transactionID: transaction2.transactionID,
                getCurrencyDecimals: getCurrencyDecimalsLocal,
            });
            const transactionThread1 = buildTransactionThread(iouAction1, iouReport, RORY_ACCOUNT_ID);
            const transactionThread2 = buildTransactionThread(iouAction2, iouReport, RORY_ACCOUNT_ID);

            const transactionCollectionDataSet: TransactionCollectionDataSet = {
                [`${ONYXKEYS.COLLECTION.TRANSACTION}${transaction1.transactionID}`]: transaction1,
                [`${ONYXKEYS.COLLECTION.TRANSACTION}${transaction2.transactionID}`]: transaction2,
            };
            const reportCollectionDataSet: ReportCollectionDataSet = {
                [`${ONYXKEYS.COLLECTION.REPORT}${iouReport.reportID}`]: iouReport,
                [`${ONYXKEYS.COLLECTION.REPORT}${transactionThread1.reportID}`]: transactionThread1,
                [`${ONYXKEYS.COLLECTION.REPORT}${transactionThread2.reportID}`]: transactionThread2,
            };
            const actionCollectionDataSet: ReportActionsCollectionDataSet = {
                [`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${iouReport.reportID}`]: {
                    [iouAction1.reportActionID]: iouAction1,
                    [iouAction2.reportActionID]: iouAction2,
                },
            };
            const comment = 'bulk hold reason';

            return waitForBatchedUpdates()
                .then(() => Onyx.multiSet({...reportCollectionDataSet, ...transactionCollectionDataSet, ...actionCollectionDataSet}))
                .then(() => {
                    // When one of the two transaction IDs has no matching entry in the transactions list
                    putTransactionsOnHold({
                        transactionsID: [transaction1.transactionID, transaction2.transactionID],
                        allReports: {
                            [`${ONYXKEYS.COLLECTION.REPORT}${iouReport.reportID}`]: iouReport,
                            [`${ONYXKEYS.COLLECTION.REPORT}${transactionThread1.reportID}`]: transactionThread1,
                            [`${ONYXKEYS.COLLECTION.REPORT}${transactionThread2.reportID}`]: transactionThread2,
                        },
                        comment,
                        reportID: iouReport.reportID,
                        reportActions: undefined,
                        isOffline: false,
                        currentUserLogin: RORY_EMAIL,
                        currentUserAccountID: RORY_ACCOUNT_ID,
                        allTransactionViolations: undefined,
                        transactions: [transaction1],
                        isTrackIntentUser: false,
                        delegateAccountID: undefined,
                        rules: undefined,
                    });
                    return waitForBatchedUpdates();
                })
                .then(async () => {
                    const updatedTransaction2 = await getOnyxValue(`${ONYXKEYS.COLLECTION.TRANSACTION}${transaction2.transactionID}`);
                    const transaction2Violations = await getOnyxValue(`${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}${transaction2.transactionID}`);
                    const updatedReport = await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT}${iouReport.reportID}`);

                    // Then the transaction that was missing from the list still gets the hold action and violation
                    expect(updatedTransaction2?.comment?.hold).toBeDefined();
                    expect(transaction2Violations).toEqual(expect.arrayContaining([expect.objectContaining({name: CONST.VIOLATIONS.HOLD})]));

                    // And the report totals only account for the transaction that was present, so the missing
                    // transaction's amount is never deducted
                    expect(updatedReport?.unheldTotal).toBe(200);

                    return mockFetch.resume();
                });
        });

        test('should hold each expense in the thread of its first IOU action, and create a thread for an expense without one', async () => {
            // Given an expense report where expense 1 has two IOU actions pointing at different threads, and expense 2 has no IOU action
            const iouReport = buildOptimisticIOUReport(1, 2, 300, '1', 'USD', getCurrencyDecimalsLocal);
            const transaction1 = buildOptimisticTransaction({transactionParams: {amount: 100, currency: 'USD', reportID: iouReport.reportID}});
            const transaction2 = buildOptimisticTransaction({transactionParams: {amount: 200, currency: 'USD', reportID: iouReport.reportID}});
            const buildIOUAction = (childReportID: string): ReportAction => ({
                ...buildOptimisticIOUReportAction({
                    type: CONST.IOU.REPORT_ACTION_TYPE.CREATE,
                    amount: transaction1.amount,
                    currency: transaction1.currency,
                    comment: '',
                    participants: [],
                    transactionID: transaction1.transactionID,
                    getCurrencyDecimals: getCurrencyDecimalsLocal,
                }),
                childReportID,
            });
            const firstIOUAction = buildIOUAction('firstThread');
            const secondIOUAction = buildIOUAction('secondThread');
            await Onyx.multiSet({
                [`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${iouReport.reportID}`]: {
                    [firstIOUAction.reportActionID]: firstIOUAction,
                    [secondIOUAction.reportActionID]: secondIOUAction,
                },
            } as ReportActionsCollectionDataSet);
            const writeSpy = jest.spyOn(jest.requireActual<{write: typeof write}>('@libs/API'), 'write').mockResolvedValue(undefined);

            // When both expenses are put on hold in bulk
            putTransactionsOnHold({
                transactionsID: [transaction1.transactionID, transaction2.transactionID],
                allReports: {[`${ONYXKEYS.COLLECTION.REPORT}${iouReport.reportID}`]: iouReport},
                comment: 'bulk hold reason',
                reportID: iouReport.reportID,
                reportActions: undefined,
                isOffline: false,
                currentUserLogin: RORY_EMAIL,
                currentUserAccountID: RORY_ACCOUNT_ID,
                allTransactionViolations: undefined,
                transactions: [transaction1, transaction2],
                isTrackIntentUser: false,
                delegateAccountID: undefined,
                rules: undefined,
            });

            // Then expense 1 is held in the thread of its first IOU action, like the single-transaction lookup picks
            const holdWrites = writeSpy.mock.calls.filter(([command]) => command === WRITE_COMMANDS.HOLD_MONEY_REQUEST);
            expect(holdWrites).toHaveLength(2);
            const firstOptimisticKeys = holdWrites.at(0)?.[2]?.optimisticData?.map((update) => update.key);
            expect(firstOptimisticKeys).toContain(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}firstThread`);
            expect(firstOptimisticKeys).not.toContain(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}secondThread`);
            expect(holdWrites.at(0)?.[1]).not.toHaveProperty('transactionThreadReportID');

            // And expense 2, which has no IOU action, gets a new thread
            expect(holdWrites.at(1)?.[1]).toHaveProperty('transactionThreadReportID');
            writeSpy.mockRestore();
        });
    });

    describe('putOnHold with isOffline', () => {
        test('should pass isOffline to getDisplayedReportID affecting which reportID is used for navigation', () => {
            const iouReport = buildOptimisticIOUReport(1, 2, 100, '1', 'USD', getCurrencyDecimalsLocal);
            const transaction = buildOptimisticTransaction({
                transactionParams: {
                    amount: 100,
                    currency: 'USD',
                    reportID: iouReport.reportID,
                },
            });
            const iouAction: ReportAction = buildOptimisticIOUReportAction({
                type: CONST.IOU.REPORT_ACTION_TYPE.CREATE,
                amount: transaction.amount,
                currency: transaction.currency,
                comment: '',
                participants: [],
                transactionID: transaction.transactionID,
                getCurrencyDecimals: getCurrencyDecimalsLocal,
            });
            const transactionThread = buildTransactionThread(iouAction, iouReport, RORY_ACCOUNT_ID);

            const transactionCollectionDataSet: TransactionCollectionDataSet = {
                [`${ONYXKEYS.COLLECTION.TRANSACTION}${transaction.transactionID}`]: transaction,
            };
            const reportCollectionDataSet: ReportCollectionDataSet = {
                [`${ONYXKEYS.COLLECTION.REPORT}${transactionThread.reportID}`]: transactionThread,
                [`${ONYXKEYS.COLLECTION.REPORT}${iouReport.reportID}`]: iouReport,
            };
            const iouReportActions = {[iouAction.reportActionID]: iouAction};
            const actionCollectionDataSet: ReportActionsCollectionDataSet = {[`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${iouReport.reportID}`]: iouReportActions};
            const comment = 'hold reason';

            return waitForBatchedUpdates()
                .then(() => Onyx.multiSet({...reportCollectionDataSet, ...transactionCollectionDataSet, ...actionCollectionDataSet}))
                .then(() => {
                    jest.mocked(Navigation.setNavigationActionToMicrotaskQueue).mockClear();
                    putOnHold({
                        transactionID: transaction.transactionID,
                        transaction,
                        comment,
                        initialReportID: transactionThread.reportID,
                        initialReport: transactionThread,
                        transactionReport: iouReport,
                        transactionReportActions: iouReportActions,
                        isOffline: false,
                        currentUserLogin: RORY_EMAIL,
                        currentUserAccountID: RORY_ACCOUNT_ID,
                        transactionViolations: undefined,
                        isTrackIntentUser: false,
                        delegateAccountID: undefined,
                        rules: undefined,
                    });
                    return waitForBatchedUpdates();
                })
                .then(() => {
                    // Navigation should be called for isOffline: false
                    expect(Navigation.setNavigationActionToMicrotaskQueue).toHaveBeenCalledTimes(1);

                    jest.mocked(Navigation.setNavigationActionToMicrotaskQueue).mockClear();
                    putOnHold({
                        transactionID: transaction.transactionID,
                        transaction,
                        comment,
                        initialReportID: transactionThread.reportID,
                        initialReport: transactionThread,
                        transactionReport: iouReport,
                        transactionReportActions: iouReportActions,
                        isOffline: true,
                        currentUserLogin: RORY_EMAIL,
                        currentUserAccountID: RORY_ACCOUNT_ID,
                        transactionViolations: undefined,
                        isTrackIntentUser: false,
                        delegateAccountID: undefined,
                        rules: undefined,
                    });
                    return waitForBatchedUpdates();
                })
                .then(() => {
                    // Navigation should also be called for isOffline: true
                    expect(Navigation.setNavigationActionToMicrotaskQueue).toHaveBeenCalledTimes(1);
                });
        });
    });

    describe('putOnHold with transactionReportActions', () => {
        function buildTwoExpenseFixtures() {
            const iouReport = buildOptimisticIOUReport(1, 2, 300, '1', 'USD', getCurrencyDecimalsLocal);
            const buildExpense = (amount: number) => {
                const transaction = buildOptimisticTransaction({transactionParams: {amount, currency: 'USD', reportID: iouReport.reportID}});
                const iouAction: ReportAction = buildOptimisticIOUReportAction({
                    type: CONST.IOU.REPORT_ACTION_TYPE.CREATE,
                    amount,
                    currency: 'USD',
                    comment: '',
                    participants: [],
                    transactionID: transaction.transactionID,
                    iouReportID: iouReport.reportID,
                    getCurrencyDecimals: getCurrencyDecimalsLocal,
                });
                const transactionThread = buildTransactionThread(iouAction, iouReport, RORY_ACCOUNT_ID);
                iouAction.childReportID = transactionThread.reportID;
                return {transaction, iouAction, transactionThread};
            };
            const heldExpense = buildExpense(100);
            const otherExpense = buildExpense(200);
            const reports = {
                [`${ONYXKEYS.COLLECTION.REPORT}${iouReport.reportID}`]: iouReport,
                [`${ONYXKEYS.COLLECTION.REPORT}${heldExpense.transactionThread.reportID}`]: heldExpense.transactionThread,
                [`${ONYXKEYS.COLLECTION.REPORT}${otherExpense.transactionThread.reportID}`]: otherExpense.transactionThread,
            };
            const reportCollectionDataSet: ReportCollectionDataSet = reports;
            const transactionCollectionDataSet: TransactionCollectionDataSet = {
                [`${ONYXKEYS.COLLECTION.TRANSACTION}${heldExpense.transaction.transactionID}`]: heldExpense.transaction,
                [`${ONYXKEYS.COLLECTION.TRANSACTION}${otherExpense.transaction.transactionID}`]: otherExpense.transaction,
            };
            const heldExpenseActions: ReportActions = {[heldExpense.iouAction.reportActionID]: heldExpense.iouAction};
            const bothExpensesActions: ReportActions = {...heldExpenseActions, [otherExpense.iouAction.reportActionID]: otherExpense.iouAction};
            const seedOnyx = async (iouReportActions: ReportActions) => {
                const actionCollectionDataSet: ReportActionsCollectionDataSet = {[`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${iouReport.reportID}`]: iouReportActions};
                await Onyx.multiSet({...reportCollectionDataSet, ...transactionCollectionDataSet, ...actionCollectionDataSet});
                await waitForBatchedUpdates();
            };
            return {iouReport, heldExpense, otherExpense, reports, heldExpenseActions, bothExpensesActions, seedOnyx};
        }

        function holdFromThread({iouReport, heldExpense}: ReturnType<typeof buildTwoExpenseFixtures>, transactionReportActions: ReportActions) {
            putOnHold({
                transactionID: heldExpense.transaction.transactionID,
                transaction: heldExpense.transaction,
                comment: 'hold reason',
                initialReportID: heldExpense.transactionThread.reportID,
                initialReport: heldExpense.transactionThread,
                transactionReport: iouReport,
                transactionReportActions,
                isOffline: false,
                currentUserLogin: RORY_EMAIL,
                currentUserAccountID: RORY_ACCOUNT_ID,
                transactionViolations: undefined,
                isTrackIntentUser: false,
                delegateAccountID: undefined,
                rules: undefined,
            });
        }

        // Navigation is mocked, so the queued announcements are run by hand to see which report each one targets
        function runQueuedNavigationActions() {
            for (const [navigationAction] of jest.mocked(Navigation.setNavigationActionToMicrotaskQueue).mock.calls) {
                navigationAction();
            }
        }

        test('announces the hold on the expense report when the passed actions show the held expense is its only one', async () => {
            // Given Onyx knows both expenses of the report, while the passed actions hold only the expense being held
            const fixtures = buildTwoExpenseFixtures();
            await fixtures.seedOnyx(fixtures.bothExpensesActions);

            // When the expense is put on hold from its thread
            holdFromThread(fixtures, fixtures.heldExpenseActions);
            await waitForBatchedUpdates();
            runQueuedNavigationActions();

            // Then the passed actions win over the Onyx collection, so the thread counts as the report's only expense and the report is announced
            expect(notifyNewAction).toHaveBeenCalledWith(fixtures.iouReport.reportID, undefined, true);
        });

        test('announces the hold on the thread when the passed actions hold another expense', async () => {
            // Given Onyx knows only the held expense, while the passed actions hold both expenses of the report
            const fixtures = buildTwoExpenseFixtures();
            await fixtures.seedOnyx(fixtures.heldExpenseActions);

            // When the expense is put on hold from its thread
            holdFromThread(fixtures, fixtures.bothExpensesActions);
            await waitForBatchedUpdates();
            runQueuedNavigationActions();

            // Then the passed actions win over the Onyx collection, so the report has two expenses and the thread itself is announced
            expect(notifyNewAction).toHaveBeenCalledWith(fixtures.heldExpense.transactionThread.reportID, undefined, true);
        });

        test('hands the report actions to every expense it puts on hold in bulk', async () => {
            // Given Onyx knows both expenses, which the bulk hold needs to find each thread, while the passed actions hold only the first expense
            const {iouReport, heldExpense, otherExpense, reports, heldExpenseActions, bothExpensesActions, seedOnyx} = buildTwoExpenseFixtures();
            await seedOnyx(bothExpensesActions);

            // When both expenses are put on hold at once
            putTransactionsOnHold({
                transactionsID: [heldExpense.transaction.transactionID, otherExpense.transaction.transactionID],
                allReports: reports,
                comment: 'bulk hold reason',
                reportID: iouReport.reportID,
                reportActions: heldExpenseActions,
                isOffline: false,
                currentUserLogin: RORY_EMAIL,
                currentUserAccountID: RORY_ACCOUNT_ID,
                allTransactionViolations: undefined,
                transactions: [heldExpense.transaction, otherExpense.transaction],
                isTrackIntentUser: false,
                delegateAccountID: undefined,
                rules: undefined,
            });
            await waitForBatchedUpdates();
            runQueuedNavigationActions();

            // Then each hold is judged by the passed actions: by that list the first expense is the report's only one, so the report is announced,
            // while the second expense, which that list lacks, is announced on its own thread
            expect(notifyNewAction).toHaveBeenNthCalledWith(1, iouReport.reportID, undefined, true);
            expect(notifyNewAction).toHaveBeenNthCalledWith(2, otherExpense.transactionThread.reportID, undefined, true);
        });

        test('indexes report actions once across all held expenses instead of rescanning per expense', async () => {
            // Given a report with three expenses that do not have transaction threads yet, so putOnHold must resolve each IOU action to create and link its thread
            const iouReport = buildOptimisticIOUReport(1, 2, 300, '1', 'USD', getCurrencyDecimalsLocal);
            const transactions = [1, 2, 3].map((index) =>
                buildOptimisticTransaction({
                    transactionParams: {
                        amount: 100 * index,
                        currency: 'USD',
                        reportID: iouReport.reportID,
                    },
                }),
            );
            const reportActions: ReportActions = {};
            for (const transaction of transactions) {
                const action = buildOptimisticIOUReportAction({
                    type: CONST.IOU.REPORT_ACTION_TYPE.CREATE,
                    amount: transaction.amount,
                    currency: transaction.currency,
                    comment: '',
                    participants: [],
                    transactionID: transaction.transactionID,
                    getCurrencyDecimals: getCurrencyDecimalsLocal,
                });
                reportActions[action.reportActionID] = action;
            }
            await Onyx.multiSet({
                [`${ONYXKEYS.COLLECTION.REPORT}${iouReport.reportID}`]: iouReport,
                [`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${iouReport.reportID}`]: reportActions,
            });
            await waitForBatchedUpdates();

            const storedReportActions = getAllReportActions(iouReport.reportID);
            const requestSpy = jest.spyOn(jest.requireActual<{write: typeof write}>('@libs/API'), 'write').mockResolvedValue(undefined);
            const valuesSpy = jest.spyOn(Object, 'values');
            try {
                putTransactionsOnHold({
                    transactionsID: transactions.map((transaction) => transaction.transactionID),
                    allReports: {[`${ONYXKEYS.COLLECTION.REPORT}${iouReport.reportID}`]: iouReport},
                    comment: 'bulk hold reason',
                    reportID: iouReport.reportID,
                    reportActions,
                    isOffline: true,
                    currentUserLogin: RORY_EMAIL,
                    currentUserAccountID: RORY_ACCOUNT_ID,
                    allTransactionViolations: undefined,
                    transactions,
                    isTrackIntentUser: false,
                    delegateAccountID: undefined,
                    rules: undefined,
                });

                const scansForReport = valuesSpy.mock.calls.filter(([arg]) => arg === storedReportActions).length;
                expect(scansForReport).toBe(1);
                expect(requestSpy).toHaveBeenCalledTimes(3);
                for (const call of requestSpy.mock.calls) {
                    const optimisticData = call[2]?.optimisticData ?? [];
                    const linksParentAction = optimisticData.some((update) => update.key === `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${iouReport.reportID}`);
                    expect(linksParentAction).toBe(true);
                }
            } finally {
                valuesSpy.mockRestore();
                requestSpy.mockRestore();
            }
        });
    });

    describe('changeMoneyRequestHoldStatus', () => {
        function buildHoldFixtures() {
            const policyID = '577';
            const policy: Policy = {
                ...createRandomPolicy(Number(policyID)),
            };
            const iouReport: Report = {
                ...buildOptimisticIOUReport(1, 2, 100, '1', 'USD', getCurrencyDecimalsLocal),
                policyID,
            };
            const transaction = buildOptimisticTransaction({
                transactionParams: {
                    amount: 100,
                    currency: 'USD',
                    reportID: iouReport.reportID,
                },
            });
            const iouAction: ReportAction = buildOptimisticIOUReportAction({
                type: CONST.IOU.REPORT_ACTION_TYPE.CREATE,
                amount: transaction.amount,
                currency: transaction.currency,
                comment: '',
                participants: [],
                transactionID: transaction.transactionID,
                iouReportID: iouReport.reportID,
                getCurrencyDecimals: getCurrencyDecimalsLocal,
            });
            const transactionThread = buildTransactionThread(iouAction, iouReport, RORY_ACCOUNT_ID);
            iouAction.childReportID = transactionThread.reportID;

            const reportCollectionDataSet: ReportCollectionDataSet = {
                [`${ONYXKEYS.COLLECTION.REPORT}${transactionThread.reportID}`]: transactionThread,
                [`${ONYXKEYS.COLLECTION.REPORT}${iouReport.reportID}`]: iouReport,
            };
            const transactionCollectionDataSet: TransactionCollectionDataSet = {
                [`${ONYXKEYS.COLLECTION.TRANSACTION}${transaction.transactionID}`]: transaction,
            };
            const actionCollectionDataSet: ReportActionsCollectionDataSet = {
                [`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${iouReport.reportID}`]: {[iouAction.reportActionID]: iouAction},
            };
            const onyxData = {...reportCollectionDataSet, ...transactionCollectionDataSet, ...actionCollectionDataSet};
            return {policy, iouReport, transaction, iouAction, transactionThread, onyxData};
        }

        function getReportActions(reportID: string): Promise<ReportActions | undefined> {
            return new Promise((resolve) => {
                const connection = Onyx.connect({
                    key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${reportID}`,
                    callback: (reportActions) => {
                        connection.unsubscribe();
                        resolve(reportActions);
                    },
                });
            });
        }

        beforeEach(() => {
            jest.mocked(Navigation.navigate).mockClear();
        });

        test('should navigate to the hold reason page when the transaction is not on hold', async () => {
            // Given an expense that is not on hold
            const {policy, transaction, iouAction, transactionThread, onyxData} = buildHoldFixtures();
            await Onyx.multiSet(onyxData);
            await waitForBatchedUpdates();

            // When the hold status is changed
            changeMoneyRequestHoldStatus({
                reportAction: iouAction,
                iouTransaction: transaction,
                iouTransactionReport: undefined,
                reportActionChildReport: undefined,
                policy,
                isOffline: false,
                currentUserLogin: RORY_EMAIL,
                currentUserAccountID: RORY_ACCOUNT_ID,
                transactionViolations: undefined,
                isTrackIntentUser: false,
                delegateAccountID: undefined,
                rules: undefined,
            });

            // Then the user is sent to the hold reason page instead of the expense being touched
            expect(Navigation.navigate).toHaveBeenCalledWith(createDynamicRoute(DYNAMIC_ROUTES.MONEY_REQUEST_HOLD_REASON.getRoute(transaction.transactionID, transactionThread.reportID)));
        });

        test('should unhold the transaction when it is already on hold', async () => {
            // Given an expense that was put on hold
            const {policy, iouReport, transaction, iouAction, transactionThread, onyxData} = buildHoldFixtures();
            await Onyx.multiSet(onyxData);
            await waitForBatchedUpdates();
            putOnHold({
                transactionID: transaction.transactionID,
                transaction,
                comment: 'hold reason',
                initialReportID: transactionThread.reportID,
                initialReport: transactionThread,
                transactionReport: iouReport,
                transactionReportActions: undefined,
                isOffline: false,
                currentUserLogin: RORY_EMAIL,
                currentUserAccountID: RORY_ACCOUNT_ID,
                transactionViolations: undefined,
                isTrackIntentUser: false,
                delegateAccountID: undefined,
                rules: undefined,
            });
            await waitForBatchedUpdates();
            jest.mocked(Navigation.navigate).mockClear();
            const heldTransaction = {...transaction, comment: {...transaction.comment, hold: 'holdActionID'}};
            const heldIOUReport = await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT}${iouReport.reportID}`);

            // When the hold status is changed
            changeMoneyRequestHoldStatus({
                reportAction: iouAction,
                iouTransaction: heldTransaction,
                iouTransactionReport: iouReport,
                reportActionChildReport: transactionThread,
                policy,
                isOffline: false,
                currentUserLogin: RORY_EMAIL,
                currentUserAccountID: RORY_ACCOUNT_ID,
                transactionViolations: undefined,
                isTrackIntentUser: false,
                delegateAccountID: undefined,
                rules: undefined,
            });
            await waitForBatchedUpdates();

            // Then an unhold action is added to the transaction thread report the IOU action points at, and no navigation happens
            const threadActions = await getReportActions(transactionThread.reportID);
            const unholdAction = Object.values(threadActions ?? {}).find((action) => action.actionName === CONST.REPORT.ACTIONS.TYPE.UNHOLD);
            expect(unholdAction).toBeDefined();
            expect(Navigation.navigate).not.toHaveBeenCalled();

            // And the IOU report totals are refunded on the transaction report, so swapping the two reports fails the test
            const unheldIOUReport = await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT}${iouReport.reportID}`);
            expect(unheldIOUReport?.unheldTotal).not.toBe(heldIOUReport?.unheldTotal);
        });
    });

    describe('unholdRequest', () => {
        test("should update the transaction thread report's lastVisibleActionCreated to the optimistically added unhold report action created timestamp", () => {
            const policyID = '577';
            const policy: Policy = {
                ...createRandomPolicy(Number(policyID)),
            };
            const iouReport: Report = {
                ...buildOptimisticIOUReport(1, 2, 100, '1', 'USD', getCurrencyDecimalsLocal),
                policyID,
            };
            const transaction = buildOptimisticTransaction({
                transactionParams: {
                    amount: 100,
                    currency: 'USD',
                    reportID: iouReport.reportID,
                },
            });

            const transactionCollectionDataSet: TransactionCollectionDataSet = {
                [`${ONYXKEYS.COLLECTION.TRANSACTION}${transaction.transactionID}`]: transaction,
            };
            const iouAction: ReportAction = buildOptimisticIOUReportAction({
                type: CONST.IOU.REPORT_ACTION_TYPE.CREATE,
                amount: transaction.amount,
                currency: transaction.currency,
                comment: '',
                participants: [],
                transactionID: transaction.transactionID,
                getCurrencyDecimals: getCurrencyDecimalsLocal,
            });
            const transactionThread = buildTransactionThread(iouAction, iouReport, RORY_ACCOUNT_ID);

            const actions: OnyxInputValue<ReportActions> = {[`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${iouAction.reportActionID}`]: iouAction};
            const reportCollectionDataSet: ReportCollectionDataSet = {
                [`${ONYXKEYS.COLLECTION.REPORT}${transactionThread.reportID}`]: transactionThread,
                [`${ONYXKEYS.COLLECTION.REPORT}${iouReport.reportID}`]: iouReport,
            };
            const actionCollectionDataSet: ReportActionsCollectionDataSet = {[`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${iouReport.reportID}`]: actions};
            const comment = 'hold reason';

            return waitForBatchedUpdates()
                .then(() => Onyx.multiSet({...reportCollectionDataSet, ...transactionCollectionDataSet, ...actionCollectionDataSet}))
                .then(() => {
                    putOnHold({
                        transactionID: transaction.transactionID,
                        transaction,
                        comment,
                        initialReportID: transactionThread.reportID,
                        initialReport: transactionThread,
                        transactionReport: iouReport,
                        transactionReportActions: undefined,
                        isOffline: false,
                        currentUserLogin: RORY_EMAIL,
                        currentUserAccountID: RORY_ACCOUNT_ID,
                        transactionViolations: undefined,
                        isTrackIntentUser: false,
                        delegateAccountID: undefined,
                        rules: undefined,
                    });
                    return waitForBatchedUpdates();
                })
                .then(() => {
                    // When an expense is unhold
                    unholdRequest({
                        transactionID: transaction.transactionID,
                        reportID: transactionThread.reportID,
                        transactionReport: iouReport,
                        report: transactionThread,
                        transaction,
                        policy,
                        isOffline: false,
                        currentUserLogin: RORY_EMAIL,
                        currentUserAccountID: RORY_ACCOUNT_ID,
                        transactionViolations: [{name: CONST.VIOLATIONS.HOLD, type: CONST.VIOLATION_TYPES.VIOLATION, showInReview: true}],
                        isTrackIntentUser: false,
                        delegateAccountID: undefined,
                        rules: undefined,
                    });
                    return waitForBatchedUpdates();
                })
                .then(() => {
                    return new Promise<void>((resolve) => {
                        const connection = Onyx.connect({
                            key: `${ONYXKEYS.COLLECTION.REPORT}${transactionThread.reportID}`,
                            callback: (report) => {
                                connection.unsubscribe();
                                const lastVisibleActionCreated = report?.lastVisibleActionCreated;
                                const connection2 = Onyx.connect({
                                    key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${transactionThread.reportID}`,
                                    callback: (reportActions) => {
                                        connection2.unsubscribe();
                                        resolve();
                                        const lastAction = getSortedReportActions(Object.values(reportActions ?? {}), true).at(0);
                                        // Then the transaction thread report lastVisibleActionCreated should equal the unhold action created timestamp.
                                        expect(lastAction?.actionName).toBe(CONST.REPORT.ACTIONS.TYPE.UNHOLD);
                                        expect(lastVisibleActionCreated).toBe(lastAction?.created);
                                    },
                                });
                            },
                        });
                    });
                });
        });

        test('should rollback unhold request on API failure', () => {
            const policyID = '577';
            const policy: Policy = {
                ...createRandomPolicy(Number(policyID)),
            };
            const iouReport: Report = {
                ...buildOptimisticIOUReport(1, 2, 100, '1', 'USD', getCurrencyDecimalsLocal),
                policyID,
            };
            const transaction = buildOptimisticTransaction({
                transactionParams: {
                    amount: 100,
                    currency: 'USD',
                    reportID: iouReport.reportID,
                },
            });

            const transactionCollectionDataSet: TransactionCollectionDataSet = {
                [`${ONYXKEYS.COLLECTION.TRANSACTION}${transaction.transactionID}`]: transaction,
            };
            const iouAction: ReportAction = buildOptimisticIOUReportAction({
                type: CONST.IOU.REPORT_ACTION_TYPE.CREATE,
                amount: transaction.amount,
                currency: transaction.currency,
                comment: '',
                participants: [],
                transactionID: transaction.transactionID,
                getCurrencyDecimals: getCurrencyDecimalsLocal,
            });
            const transactionThread = buildTransactionThread(iouAction, iouReport, RORY_ACCOUNT_ID);

            const actions: OnyxInputValue<ReportActions> = {[`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${iouAction.reportActionID}`]: iouAction};
            const reportCollectionDataSet: ReportCollectionDataSet = {
                [`${ONYXKEYS.COLLECTION.REPORT}${transactionThread.reportID}`]: transactionThread,
                [`${ONYXKEYS.COLLECTION.REPORT}${iouReport.reportID}`]: iouReport,
            };
            const actionCollectionDataSet: ReportActionsCollectionDataSet = {[`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${iouReport.reportID}`]: actions};
            const comment = 'hold reason';

            return waitForBatchedUpdates()
                .then(() => Onyx.multiSet({...reportCollectionDataSet, ...transactionCollectionDataSet, ...actionCollectionDataSet}))
                .then(() => {
                    putOnHold({
                        transactionID: transaction.transactionID,
                        transaction,
                        comment,
                        initialReportID: transactionThread.reportID,
                        initialReport: transactionThread,
                        transactionReport: iouReport,
                        transactionReportActions: undefined,
                        isOffline: false,
                        currentUserLogin: RORY_EMAIL,
                        currentUserAccountID: RORY_ACCOUNT_ID,
                        transactionViolations: undefined,
                        isTrackIntentUser: false,
                        delegateAccountID: undefined,
                        rules: undefined,
                    });
                    return waitForBatchedUpdates();
                })
                .then(async () => {
                    mockFetch.fail();
                    mockFetch.resume();
                    const updatedTransaction = await getOnyxValue(`${ONYXKEYS.COLLECTION.TRANSACTION}${transaction.transactionID}`);
                    unholdRequest({
                        transactionID: transaction.transactionID,
                        reportID: transactionThread.reportID,
                        transaction: updatedTransaction,
                        transactionReport: iouReport,
                        report: transactionThread,
                        policy,
                        isOffline: false,
                        currentUserLogin: RORY_EMAIL,
                        currentUserAccountID: RORY_ACCOUNT_ID,
                        transactionViolations: [{name: CONST.VIOLATIONS.HOLD, type: CONST.VIOLATION_TYPES.VIOLATION, showInReview: true}],
                        isTrackIntentUser: false,
                        delegateAccountID: undefined,
                        rules: undefined,
                    });
                    return waitForBatchedUpdates();
                })
                .then(async () => {
                    const updatedTransaction = await getOnyxValue(`${ONYXKEYS.COLLECTION.TRANSACTION}${transaction.transactionID}`);
                    expect(updatedTransaction?.pendingAction).toBeFalsy();
                    expect(updatedTransaction?.comment?.hold).toBeTruthy();
                    expect(Object.values(updatedTransaction?.errors ?? {})).toEqual(
                        Object.values(getMicroSecondOnyxErrorWithTranslationKey('iou.error.genericUnholdExpenseFailureMessage') ?? {}),
                    );
                });
        });

        test('should unhold optimistically while offline and sync the request after reconnecting', async () => {
            // Given a held expense, which the Search bulk "Remove hold" action can unhold while offline
            const policyID = '577';
            const policy: Policy = {
                ...createRandomPolicy(Number(policyID)),
            };
            const iouReport: Report = {
                ...buildOptimisticIOUReport(1, 2, 100, '1', 'USD', getCurrencyDecimalsLocal),
                policyID,
            };
            const transaction = buildOptimisticTransaction({
                transactionParams: {
                    amount: 100,
                    currency: 'USD',
                    reportID: iouReport.reportID,
                },
            });
            const iouAction: ReportAction = buildOptimisticIOUReportAction({
                type: CONST.IOU.REPORT_ACTION_TYPE.CREATE,
                amount: transaction.amount,
                currency: transaction.currency,
                comment: '',
                participants: [],
                transactionID: transaction.transactionID,
                getCurrencyDecimals: getCurrencyDecimalsLocal,
            });
            const transactionThread = buildTransactionThread(iouAction, iouReport, RORY_ACCOUNT_ID);

            const transactionCollectionDataSet: TransactionCollectionDataSet = {
                [`${ONYXKEYS.COLLECTION.TRANSACTION}${transaction.transactionID}`]: transaction,
            };
            const reportCollectionDataSet: ReportCollectionDataSet = {
                [`${ONYXKEYS.COLLECTION.REPORT}${transactionThread.reportID}`]: transactionThread,
                [`${ONYXKEYS.COLLECTION.REPORT}${iouReport.reportID}`]: iouReport,
            };
            const actionCollectionDataSet: ReportActionsCollectionDataSet = {
                [`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${iouReport.reportID}`]: {[iouAction.reportActionID]: iouAction},
            };
            await Onyx.multiSet({...reportCollectionDataSet, ...transactionCollectionDataSet, ...actionCollectionDataSet});
            putOnHold({
                transactionID: transaction.transactionID,
                transaction,
                comment: 'hold reason',
                initialReportID: transactionThread.reportID,
                initialReport: transactionThread,
                transactionReport: iouReport,
                transactionReportActions: undefined,
                isOffline: false,
                currentUserLogin: RORY_EMAIL,
                currentUserAccountID: RORY_ACCOUNT_ID,
                transactionViolations: undefined,
                isTrackIntentUser: false,
                delegateAccountID: undefined,
                rules: undefined,
            });
            await waitForBatchedUpdates();
            const heldTransaction = await getOnyxValue(`${ONYXKEYS.COLLECTION.TRANSACTION}${transaction.transactionID}`);
            expect(heldTransaction?.comment?.hold).toBeTruthy();

            // When the user goes offline and removes the hold
            await Onyx.set(ONYXKEYS.NETWORK, {shouldForceOffline: true});
            jest.mocked(globalThis.fetch).mockClear();
            unholdRequest({
                transactionID: transaction.transactionID,
                transaction: heldTransaction,
                reportID: transactionThread.reportID,
                transactionReport: iouReport,
                report: transactionThread,
                policy,
                isOffline: true,
                currentUserLogin: RORY_EMAIL,
                currentUserAccountID: RORY_ACCOUNT_ID,
                transactionViolations: [{name: CONST.VIOLATIONS.HOLD, type: CONST.VIOLATION_TYPES.VIOLATION, showInReview: true}],
                isTrackIntentUser: false,
                delegateAccountID: undefined,
                rules: undefined,
            });
            await waitForBatchedUpdates();

            // Then the hold is cleared optimistically with a pending update, and the request waits in the queue
            const offlineTransaction = await getOnyxValue(`${ONYXKEYS.COLLECTION.TRANSACTION}${transaction.transactionID}`);
            expect(offlineTransaction?.comment?.hold).toBeFalsy();
            expect(offlineTransaction?.pendingAction).toBe(CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE);
            expectAPICommandToHaveBeenCalled(WRITE_COMMANDS.UNHOLD_MONEY_REQUEST, 0);

            // When the user reconnects
            await Onyx.set(ONYXKEYS.NETWORK, {shouldForceOffline: false});
            SequentialQueue.flush();
            await waitForBatchedUpdates();

            // Then the queued unhold is sent and the pending update clears with the hold still removed
            expectAPICommandToHaveBeenCalled(WRITE_COMMANDS.UNHOLD_MONEY_REQUEST, 1);
            const syncedTransaction = await getOnyxValue(`${ONYXKEYS.COLLECTION.TRANSACTION}${transaction.transactionID}`);
            expect(syncedTransaction?.pendingAction).toBeFalsy();
            expect(syncedTransaction?.comment?.hold).toBeFalsy();
        });

        test.each([
            [CONST.REPORT.STATUS_NUM.OPEN, true],
            [CONST.REPORT.STATUS_NUM.SUBMITTED, false],
            [CONST.REPORT.STATUS_NUM.APPROVED, false],
            [CONST.REPORT.STATUS_NUM.REIMBURSED, false],
        ])('should build the optimistic next step only for an open report (statusNum %p, builds next step: %p)', (statusNum, shouldBuildNextStep) => {
            // Given a held expense in an expense report with the given status
            const policy: Policy = createRandomPolicy(577);
            const iouReport: Report = {...buildOptimisticIOUReport(1, 2, 100, '1', 'USD', getCurrencyDecimalsLocal), policyID: policy.id, statusNum};
            const transaction = buildOptimisticTransaction({transactionParams: {amount: 100, currency: 'USD', reportID: iouReport.reportID}});
            const request = jest.spyOn(jest.requireActual<{write: typeof write}>('@libs/API'), 'write').mockResolvedValue(undefined);

            // When the hold is removed
            unholdRequest({
                transactionID: transaction.transactionID,
                transaction,
                reportID: 'existing-thread',
                transactionReport: iouReport,
                report: undefined,
                policy,
                isOffline: false,
                currentUserLogin: RORY_EMAIL,
                currentUserAccountID: RORY_ACCOUNT_ID,
                transactionViolations: [{name: CONST.VIOLATIONS.HOLD, type: CONST.VIOLATION_TYPES.VIOLATION, showInReview: true}],
                isTrackIntentUser: false,
                delegateAccountID: undefined,
                rules: undefined,
            });

            // Then the next step is only rebuilt for an open report, because unholding doesn't change the next step of a report past the open status
            const nextStepUpdate = request.mock.calls
                .at(0)?.[2]
                ?.optimisticData?.find((update) => update.key === `${ONYXKEYS.COLLECTION.REPORT}${iouReport.reportID}` && isObject(update.value) && 'nextStep' in update.value);
            expect(!!nextStepUpdate).toBe(shouldBuildNextStep);
            request.mockRestore();
        });
    });

    describe('getReportFromHoldRequestsOnyxData', () => {
        const buildHeldTransaction = (reportID: string, amount: number) => {
            const transaction = buildOptimisticTransaction({
                transactionParams: {amount, currency: 'USD', reportID},
            });
            return {
                ...transaction,
                comment: {...transaction.comment, hold: 'hold-reason'},
            };
        };

        test.each(['ordinary IOU', 'general action', 'missing original message', 'legacy original message'])(
            'selects only IOU actions and restores %s through real Onyx',
            async (scenario) => {
                // Given an ordinary IOU action, or an action with no IOUTransactionID next to a passed-in transaction stored under the transaction_undefined key.
                const report = buildOptimisticIOUReport(1, 2, 100, '99', 'USD', getCurrencyDecimalsLocal);
                const transaction = buildHeldTransaction(report.reportID, 100);
                if (scenario !== 'ordinary IOU') {
                    transaction.transactionID = 'undefined';
                }
                const action: ReportAction =
                    scenario === 'general action'
                        ? buildOptimisticCreatedReportAction({emailCreatingAction: RORY_EMAIL})
                        : buildOptimisticIOUReportAction({
                              type: CONST.IOU.REPORT_ACTION_TYPE.CREATE,
                              amount: 100,
                              currency: 'USD',
                              comment: '',
                              participants: [],
                              transactionID: transaction.transactionID,
                              getCurrencyDecimals: getCurrencyDecimalsLocal,
                          });
                if (scenario === 'missing original message') {
                    // eslint-disable-next-line @typescript-eslint/no-deprecated -- This case represents stored actions before original-message migration.
                    delete action.originalMessage;
                    action.message = [];
                }
                if (scenario === 'legacy original message') {
                    // @ts-expect-error Historical primitive message data is intentionally malformed at this one stored field.
                    // eslint-disable-next-line @typescript-eslint/no-deprecated -- Legacy actions can store a primitive in this field.
                    action.originalMessage = 'Legacy message';
                }
                const chatReport = createMock<Report>({reportID: '99', iouReportID: report.reportID});
                const actionsKey = `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${report.reportID}` as const;
                await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${report.reportID}`, report);
                await Onyx.set(actionsKey, {[action.reportActionID]: action});
                await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION}${transaction.transactionID}`, transaction);
                await waitForBatchedUpdates();
                // When the actual report-move seam selects actions linked to held transactions.
                const result = getReportFromHoldRequestsOnyxData({
                    personalDetailsByLogins: {},
                    chatReport,
                    iouReport: report,
                    iouReportTransactions: [transaction],
                    recipient: {accountID: 1},
                    policy: undefined,
                    delegateAccountID: undefined,
                    isASAPSubmitBetaEnabled: false,
                    getCurrencyDecimals: getCurrencyDecimalsLocal,
                    rules: undefined,
                });
                if (scenario !== 'ordinary IOU') {
                    // Then an action without an IOUTransactionID is not matched to the transaction_undefined entry, so nothing is copied or moved.
                    expect(result.optimisticHoldReportExpenseActionIDs).toEqual([]);
                    await Onyx.update(result.optimisticData);
                    expect(await getOnyxValue(actionsKey)).toEqual({[action.reportActionID]: action});
                    expect(await getOnyxValue(`${ONYXKEYS.COLLECTION.TRANSACTION}${transaction.transactionID}`)).toEqual(transaction);
                    return;
                }
                expect(result.optimisticHoldReportExpenseActionIDs).toHaveLength(1);
                const copiedID = result.optimisticHoldReportExpenseActionIDs.at(0)?.optimisticReportActionID;
                await Onyx.update(result.optimisticData);
                // Then the actual store contains the copied IOU action.
                const copied = await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${result.optimisticHoldReportID}`);
                expect(copiedID).toBeDefined();
                if (copiedID === undefined) {
                    throw new Error('Expected the copied hold action ID');
                }
                expect(copied?.[copiedID]).toMatchObject({actionName: action.actionName, reportID: result.optimisticHoldReportID});
                expect(getOriginalMessage(copied?.[copiedID])).toEqual(getOriginalMessage(action));
                await Onyx.update(result.failureData);
                const restored = await getOnyxValue(actionsKey);
                expect(restored?.[action.reportActionID]).toEqual(action);
            },
        );

        const buildScenario = (overrides: {
            total: number;
            nonReimbursableTotal: number;
            unheldTotal?: number;
            unheldNonReimbursableTotal?: number;
            reimbursableTotal?: number;
            unheldReimbursableTotal?: number;
            heldAmount?: number;
        }) => {
            const baseIouReport = buildOptimisticIOUReport(1, 2, overrides.total, '99', 'USD', getCurrencyDecimalsLocal);
            const iouReport: Report = {
                ...baseIouReport,
                total: overrides.total,
                nonReimbursableTotal: overrides.nonReimbursableTotal,
                unheldTotal: overrides.unheldTotal,
                unheldNonReimbursableTotal: overrides.unheldNonReimbursableTotal,
                reimbursableTotal: overrides.reimbursableTotal ?? overrides.total - overrides.nonReimbursableTotal,
                unheldReimbursableTotal: overrides.unheldReimbursableTotal ?? (overrides.unheldTotal ?? 0) - (overrides.unheldNonReimbursableTotal ?? 0),
            };
            const chatReport = createMock<Report>({
                reportID: '99',
                iouReportID: iouReport.reportID,
                lastVisibleActionCreated: '2026-01-01 00:00:00.000',
            });

            const heldAmount = overrides.heldAmount ?? 0;
            const heldTransaction = heldAmount > 0 ? buildHeldTransaction(iouReport.reportID, heldAmount) : undefined;
            const heldIouAction = heldTransaction
                ? buildOptimisticIOUReportAction({
                      type: CONST.IOU.REPORT_ACTION_TYPE.CREATE,
                      amount: heldTransaction.amount,
                      currency: 'USD',
                      comment: '',
                      participants: [],
                      transactionID: heldTransaction.transactionID,
                      getCurrencyDecimals: getCurrencyDecimalsLocal,
                  })
                : undefined;

            const reportCollection: ReportCollectionDataSet = {
                [`${ONYXKEYS.COLLECTION.REPORT}${iouReport.reportID}`]: iouReport,
                [`${ONYXKEYS.COLLECTION.REPORT}${chatReport.reportID}`]: chatReport,
            };
            const transactionCollection: TransactionCollectionDataSet = heldTransaction ? {[`${ONYXKEYS.COLLECTION.TRANSACTION}${heldTransaction.transactionID}`]: heldTransaction} : {};
            const actionCollection: ReportActionsCollectionDataSet = heldIouAction
                ? {
                      [`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${iouReport.reportID}`]: {
                          [heldIouAction.reportActionID]: heldIouAction,
                      },
                  }
                : {};

            return {chatReport, iouReport, heldTransaction, reportCollection, transactionCollection, actionCollection};
        };

        test('should optimistically update original report total to unheldTotal when held transactions are moved out', () => {
            const {chatReport, iouReport, heldTransaction, reportCollection, transactionCollection, actionCollection} = buildScenario({
                total: 300,
                nonReimbursableTotal: 50,
                unheldTotal: 200,
                unheldNonReimbursableTotal: 30,
                heldAmount: 100,
            });

            return waitForBatchedUpdates()
                .then(() => Onyx.multiSet({...reportCollection, ...transactionCollection, ...actionCollection}))
                .then(() => {
                    const result = getReportFromHoldRequestsOnyxData({
                        personalDetailsByLogins: {},
                        chatReport,
                        iouReport,
                        iouReportTransactions: heldTransaction ? [heldTransaction] : [],
                        recipient: {accountID: 1},
                        policy: undefined,
                        delegateAccountID: undefined,
                        isASAPSubmitBetaEnabled: false,
                        getCurrencyDecimals: getCurrencyDecimalsLocal,
                        rules: undefined,
                    });
                    const totalsUpdate = result.optimisticData.find((entry) => entry.onyxMethod === Onyx.METHOD.MERGE && entry.key === `${ONYXKEYS.COLLECTION.REPORT}${iouReport.reportID}`);
                    expect(totalsUpdate).toBeDefined();
                    expect(totalsUpdate?.value).toEqual({total: 200, nonReimbursableTotal: 30, reimbursableTotal: 170});
                });
        });

        test('should include matching failureData entry to restore original totals on rollback', () => {
            const {chatReport, iouReport, heldTransaction, reportCollection, transactionCollection, actionCollection} = buildScenario({
                total: 300,
                nonReimbursableTotal: 50,
                unheldTotal: 200,
                unheldNonReimbursableTotal: 30,
                heldAmount: 100,
            });

            return waitForBatchedUpdates()
                .then(() => Onyx.multiSet({...reportCollection, ...transactionCollection, ...actionCollection}))
                .then(() => {
                    const result = getReportFromHoldRequestsOnyxData({
                        personalDetailsByLogins: {},
                        chatReport,
                        iouReport,
                        iouReportTransactions: heldTransaction ? [heldTransaction] : [],
                        recipient: {accountID: 1},
                        policy: undefined,
                        delegateAccountID: undefined,
                        isASAPSubmitBetaEnabled: false,
                        getCurrencyDecimals: getCurrencyDecimalsLocal,
                        rules: undefined,
                    });
                    const restorationEntries = result.failureData.filter(
                        (entry) => entry.onyxMethod === Onyx.METHOD.MERGE && entry.key === `${ONYXKEYS.COLLECTION.REPORT}${iouReport.reportID}`,
                    );
                    const totalsRestore = restorationEntries.find((entry) => {
                        const value = entry.value;
                        return isObject(value) && (hasDefinedProperty(value, 'total') || hasDefinedProperty(value, 'nonReimbursableTotal'));
                    });
                    expect(totalsRestore?.value).toEqual({total: 300, nonReimbursableTotal: 50, reimbursableTotal: 250});
                });
        });

        test('should restore the transaction thread parent on rollback, so the thread does not point at a report that is gone', () => {
            const {chatReport, iouReport, heldTransaction, reportCollection, transactionCollection, actionCollection} = buildScenario({
                total: 300,
                nonReimbursableTotal: 50,
                unheldTotal: 200,
                unheldNonReimbursableTotal: 30,
                heldAmount: 100,
            });
            const threadReportID = '424242';
            const heldActions = actionCollection[`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${iouReport.reportID}`] ?? {};
            const heldAction = Object.values(heldActions).at(0);
            const heldActionID = heldAction?.reportActionID;
            if (heldAction) {
                heldAction.childReportID = threadReportID;
            }
            const threadReport = createMock<Report>({
                reportID: threadReportID,
                parentReportID: iouReport.reportID,
                parentReportActionID: heldActionID,
                chatReportID: iouReport.reportID,
            });
            const threadKey = `${ONYXKEYS.COLLECTION.REPORT}${threadReportID}`;

            return waitForBatchedUpdates()
                .then(() => Onyx.multiSet({...reportCollection, [threadKey]: threadReport, ...transactionCollection, ...actionCollection}))
                .then(() => {
                    const result = getReportFromHoldRequestsOnyxData({
                        personalDetailsByLogins: {},
                        chatReport,
                        iouReport,
                        iouReportTransactions: heldTransaction ? [heldTransaction] : [],
                        recipient: {accountID: 1},
                        policy: undefined,
                        isASAPSubmitBetaEnabled: false,
                        delegateAccountID: undefined,
                        getCurrencyDecimals: getCurrencyDecimalsLocal,
                        rules: undefined,
                    });
                    const move = result.optimisticData.find((entry) => entry.onyxMethod === Onyx.METHOD.MERGE_COLLECTION && entry.key === ONYXKEYS.COLLECTION.REPORT);
                    const rollback = result.failureData.find((entry) => entry.onyxMethod === Onyx.METHOD.MERGE_COLLECTION && entry.key === ONYXKEYS.COLLECTION.REPORT);
                    const movedThread = Object.entries(move?.value ?? {}).find(([key]) => key === threadKey)?.[1];
                    const restoredThread = Object.entries(rollback?.value ?? {}).find(([key]) => key === threadKey)?.[1];

                    expect(movedThread).toEqual({
                        parentReportActionID: expect.any(String),
                        parentReportID: result.optimisticHoldReportID,
                        chatReportID: result.optimisticHoldReportID,
                    });
                    expect(restoredThread).toEqual({
                        parentReportActionID: heldActionID,
                        parentReportID: iouReport.reportID,
                        chatReportID: iouReport.reportID,
                    });
                });
        });

        test('should not push a totals update when no held transactions exist', () => {
            const {chatReport, iouReport, heldTransaction, reportCollection, transactionCollection, actionCollection} = buildScenario({
                total: 300,
                nonReimbursableTotal: 50,
                unheldTotal: 300,
                unheldNonReimbursableTotal: 50,
                heldAmount: 0,
            });

            return waitForBatchedUpdates()
                .then(() => Onyx.multiSet({...reportCollection, ...transactionCollection, ...actionCollection}))
                .then(() => {
                    const result = getReportFromHoldRequestsOnyxData({
                        personalDetailsByLogins: {},
                        chatReport,
                        iouReport,
                        iouReportTransactions: heldTransaction ? [heldTransaction] : [],
                        recipient: {accountID: 1},
                        policy: undefined,
                        delegateAccountID: undefined,
                        isASAPSubmitBetaEnabled: false,
                        getCurrencyDecimals: getCurrencyDecimalsLocal,
                        rules: undefined,
                    });
                    const totalsUpdates = result.optimisticData.filter((entry) => {
                        const value = entry.value;
                        return (
                            entry.key === `${ONYXKEYS.COLLECTION.REPORT}${iouReport.reportID}` &&
                            isObject(value) &&
                            (hasDefinedProperty(value, 'total') || hasDefinedProperty(value, 'nonReimbursableTotal'))
                        );
                    });
                    expect(totalsUpdates).toEqual([]);
                });
        });

        test('should not push a totals update when iouReport.unheldTotal is undefined', () => {
            const {chatReport, iouReport, heldTransaction, reportCollection, transactionCollection, actionCollection} = buildScenario({
                total: 300,
                nonReimbursableTotal: 50,
                unheldTotal: undefined,
                unheldNonReimbursableTotal: undefined,
                heldAmount: 100,
            });

            return waitForBatchedUpdates()
                .then(() => Onyx.multiSet({...reportCollection, ...transactionCollection, ...actionCollection}))
                .then(() => {
                    const result = getReportFromHoldRequestsOnyxData({
                        personalDetailsByLogins: {},
                        chatReport,
                        iouReport,
                        iouReportTransactions: heldTransaction ? [heldTransaction] : [],
                        recipient: {accountID: 1},
                        policy: undefined,
                        delegateAccountID: undefined,
                        isASAPSubmitBetaEnabled: false,
                        getCurrencyDecimals: getCurrencyDecimalsLocal,
                        rules: undefined,
                    });
                    const totalsUpdates = result.optimisticData.filter((entry) => {
                        const value = entry.value;
                        return (
                            entry.key === `${ONYXKEYS.COLLECTION.REPORT}${iouReport.reportID}` &&
                            isObject(value) &&
                            (hasDefinedProperty(value, 'total') || hasDefinedProperty(value, 'nonReimbursableTotal'))
                        );
                    });
                    expect(totalsUpdates).toEqual([]);
                });
        });

        const buildScanFailedTransaction = (reportID: string, amount: number) => {
            const transaction = buildOptimisticTransaction({
                transactionParams: {amount, currency: 'USD', reportID},
            });
            return {
                ...transaction,
                merchant: CONST.TRANSACTION.PARTIAL_TRANSACTION_MERCHANT,
                iouRequestType: CONST.IOU.REQUEST_TYPE.SCAN,
                receipt: {state: CONST.IOU.RECEIPT_STATE.SCAN_FAILED, source: 'receipt.jpg'},
            };
        };

        const buildScanFailedScenario = (iouReportOverrides: Partial<Report>, scanFailedAmount: number, validAmount: number) => {
            const baseIouReport = buildOptimisticIOUReport(1, 2, iouReportOverrides.total ?? 0, '99', 'USD', getCurrencyDecimalsLocal);
            const iouReport: Report = {
                ...baseIouReport,
                ...iouReportOverrides,
            };
            const chatReport: Report = {
                reportID: '99',
                iouReportID: iouReport.reportID,
                chatType: CONST.REPORT.CHAT_TYPE.POLICY_EXPENSE_CHAT,
                lastVisibleActionCreated: '2026-01-01 00:00:00.000',
            } as Report;

            const scanFailedTransaction = buildScanFailedTransaction(iouReport.reportID, scanFailedAmount);
            const validTransaction = buildOptimisticTransaction({
                transactionParams: {amount: validAmount, currency: 'USD', reportID: iouReport.reportID, merchant: 'Valid merchant'},
            });

            const buildIouAction = (transactionID: string, amount: number) =>
                buildOptimisticIOUReportAction({
                    type: CONST.IOU.REPORT_ACTION_TYPE.CREATE,
                    amount,
                    currency: 'USD',
                    comment: '',
                    participants: [],
                    transactionID,
                    getCurrencyDecimals: getCurrencyDecimalsLocal,
                });
            const scanFailedIouAction = buildIouAction(scanFailedTransaction.transactionID, scanFailedTransaction.amount);
            const validIouAction = buildIouAction(validTransaction.transactionID, validTransaction.amount);

            const reportCollection: ReportCollectionDataSet = {
                [`${ONYXKEYS.COLLECTION.REPORT}${iouReport.reportID}`]: iouReport,
                [`${ONYXKEYS.COLLECTION.REPORT}${chatReport.reportID}`]: chatReport,
            };
            const transactionCollection: TransactionCollectionDataSet = {
                [`${ONYXKEYS.COLLECTION.TRANSACTION}${scanFailedTransaction.transactionID}`]: scanFailedTransaction,
                [`${ONYXKEYS.COLLECTION.TRANSACTION}${validTransaction.transactionID}`]: validTransaction,
            };
            const actionCollection: ReportActionsCollectionDataSet = {
                [`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${iouReport.reportID}`]: {
                    [scanFailedIouAction.reportActionID]: scanFailedIouAction,
                    [validIouAction.reportActionID]: validIouAction,
                },
            };

            return {chatReport, iouReport, scanFailedTransaction, validTransaction, reportCollection, transactionCollection, actionCollection};
        };

        // The backend only moves a scan-failed expense out when it has neither a merchant nor an amount, so the moved
        // expense contributes nothing to either report's totals.
        const buildMixedExpenseReportScenario = (scanFailedAmount = 0) =>
            buildScanFailedScenario(
                {
                    type: CONST.REPORT.TYPE.EXPENSE,
                    total: -3000,
                    nonReimbursableTotal: 0,
                    reimbursableTotal: -3000,
                    unheldTotal: -3000,
                    unheldNonReimbursableTotal: 0,
                    unheldReimbursableTotal: -3000,
                },
                scanFailedAmount,
                -3000,
            );

        test('should move only the scan-failed transactions and leave the totals of the report they came from untouched', () => {
            const {chatReport, iouReport, scanFailedTransaction, validTransaction, reportCollection, transactionCollection, actionCollection} = buildMixedExpenseReportScenario();

            return waitForBatchedUpdates()
                .then(() => Onyx.multiSet({...reportCollection, ...transactionCollection, ...actionCollection}))
                .then(() => {
                    const result = getReportFromHoldRequestsOnyxData({
                        personalDetailsByLogins: {},
                        chatReport,
                        iouReport,
                        iouReportTransactions: [scanFailedTransaction, validTransaction],
                        recipient: {accountID: 1},
                        policy: undefined,
                        isASAPSubmitBetaEnabled: false,
                        delegateAccountID: undefined,
                        getCurrencyDecimals: getCurrencyDecimalsLocal,
                        shouldMoveHeldTransactions: false,
                        shouldMoveScanFailedTransactions: true,
                        rules: undefined,
                    });

                    const transactionUpdate = result.optimisticData.find((entry) => entry.onyxMethod === Onyx.METHOD.MERGE_COLLECTION && entry.key === ONYXKEYS.COLLECTION.TRANSACTION);
                    expect(transactionUpdate?.value).toEqual({
                        [`${ONYXKEYS.COLLECTION.TRANSACTION}${scanFailedTransaction.transactionID}`]: {reportID: result.optimisticHoldReportID},
                    });
                    expect(Object.keys(transactionUpdate?.value ?? {})).not.toContain(`${ONYXKEYS.COLLECTION.TRANSACTION}${validTransaction.transactionID}`);

                    const newReportUpdate = result.optimisticData.find(
                        (entry) => entry.onyxMethod === Onyx.METHOD.MERGE && entry.key === `${ONYXKEYS.COLLECTION.REPORT}${result.optimisticHoldReportID}`,
                    );
                    expect(newReportUpdate?.value).toEqual(
                        expect.objectContaining({
                            // The expense-report sign flip turns the empty total into -0
                            total: -0,
                            unheldTotal: 0,
                            unheldNonReimbursableTotal: 0,
                            unheldReimbursableTotal: 0,
                        }),
                    );

                    const totalsUpdate = result.optimisticData.find((entry) => entry.onyxMethod === Onyx.METHOD.MERGE && entry.key === `${ONYXKEYS.COLLECTION.REPORT}${iouReport.reportID}`);
                    expect(totalsUpdate).toBeUndefined();
                });
        });

        test('should keep the optimistic report in successData, so a user viewing it is never dropped onto a removed report', () => {
            const {chatReport, iouReport, scanFailedTransaction, validTransaction, reportCollection, transactionCollection, actionCollection} = buildMixedExpenseReportScenario();

            return waitForBatchedUpdates()
                .then(() => Onyx.multiSet({...reportCollection, ...transactionCollection, ...actionCollection}))
                .then(() => {
                    const result = getReportFromHoldRequestsOnyxData({
                        personalDetailsByLogins: {},
                        chatReport,
                        iouReport,
                        iouReportTransactions: [scanFailedTransaction, validTransaction],
                        recipient: {accountID: 1},
                        policy: undefined,
                        isASAPSubmitBetaEnabled: false,
                        delegateAccountID: undefined,
                        getCurrencyDecimals: getCurrencyDecimalsLocal,
                        shouldMoveHeldTransactions: false,
                        shouldMoveScanFailedTransactions: true,
                        rules: undefined,
                    });

                    // The backend answers with a report of its own, so the optimistic one still has to go — but only once
                    // that report is known, which is what the HandleMovedScanFailedExpenses middleware reconciles.
                    expect(result.successData).not.toEqual(
                        expect.arrayContaining([
                            expect.objectContaining({key: `${ONYXKEYS.COLLECTION.REPORT}${result.optimisticHoldReportID}`, value: null}),
                            expect.objectContaining({key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${result.optimisticHoldReportID}`, value: null}),
                        ]),
                    );
                });
        });

        test('should keep the optimistic report on success when only held transactions are moved', () => {
            const {chatReport, iouReport, scanFailedTransaction, validTransaction, reportCollection, transactionCollection, actionCollection} = buildMixedExpenseReportScenario();

            return waitForBatchedUpdates()
                .then(() => Onyx.multiSet({...reportCollection, ...transactionCollection, ...actionCollection}))
                .then(() => {
                    const result = getReportFromHoldRequestsOnyxData({
                        personalDetailsByLogins: {},
                        chatReport,
                        iouReport,
                        iouReportTransactions: [scanFailedTransaction, validTransaction],
                        recipient: {accountID: 1},
                        policy: undefined,
                        isASAPSubmitBetaEnabled: false,
                        delegateAccountID: undefined,
                        getCurrencyDecimals: getCurrencyDecimalsLocal,
                        rules: undefined,
                    });

                    expect(result.successData).not.toEqual(
                        expect.arrayContaining([expect.objectContaining({key: `${ONYXKEYS.COLLECTION.REPORT}${result.optimisticHoldReportID}`, value: null})]),
                    );
                });
        });

        test('should not move scan-failed transactions when shouldMoveScanFailedTransactions is disabled', () => {
            const {chatReport, iouReport, scanFailedTransaction, validTransaction, reportCollection, transactionCollection, actionCollection} = buildMixedExpenseReportScenario();

            return waitForBatchedUpdates()
                .then(() => Onyx.multiSet({...reportCollection, ...transactionCollection, ...actionCollection}))
                .then(() => {
                    const result = getReportFromHoldRequestsOnyxData({
                        personalDetailsByLogins: {},
                        chatReport,
                        iouReport,
                        iouReportTransactions: [scanFailedTransaction, validTransaction],
                        recipient: {accountID: 1},
                        policy: undefined,
                        isASAPSubmitBetaEnabled: false,
                        delegateAccountID: undefined,
                        getCurrencyDecimals: getCurrencyDecimalsLocal,
                        rules: undefined,
                    });

                    const transactionUpdate = result.optimisticData.find((entry) => entry.onyxMethod === Onyx.METHOD.MERGE_COLLECTION && entry.key === ONYXKEYS.COLLECTION.TRANSACTION);
                    expect(Object.keys(transactionUpdate?.value ?? {})).not.toContain(`${ONYXKEYS.COLLECTION.TRANSACTION}${scanFailedTransaction.transactionID}`);
                });
        });

        test('should not move a scan-failed transaction that has an amount, because the backend leaves it in the report', () => {
            const {chatReport, iouReport, scanFailedTransaction, validTransaction, reportCollection, transactionCollection, actionCollection} = buildMixedExpenseReportScenario(-5000);

            return waitForBatchedUpdates()
                .then(() => Onyx.multiSet({...reportCollection, ...transactionCollection, ...actionCollection}))
                .then(() => {
                    const result = getReportFromHoldRequestsOnyxData({
                        personalDetailsByLogins: {},
                        chatReport,
                        iouReport,
                        iouReportTransactions: [scanFailedTransaction, validTransaction],
                        recipient: {accountID: 1},
                        policy: undefined,
                        isASAPSubmitBetaEnabled: false,
                        delegateAccountID: undefined,
                        getCurrencyDecimals: getCurrencyDecimalsLocal,
                        shouldMoveHeldTransactions: false,
                        shouldMoveScanFailedTransactions: true,
                        rules: undefined,
                    });

                    const transactionUpdate = result.optimisticData.find((entry) => entry.onyxMethod === Onyx.METHOD.MERGE_COLLECTION && entry.key === ONYXKEYS.COLLECTION.TRANSACTION);
                    expect(Object.keys(transactionUpdate?.value ?? {})).not.toContain(`${ONYXKEYS.COLLECTION.TRANSACTION}${scanFailedTransaction.transactionID}`);
                });
        });

        test('should move the held transactions it is given, even when they are not stored in Onyx', async () => {
            // Given a report whose held transaction is only passed in by the caller and was never written to Onyx,
            // so the move can only find it in the report transactions it receives
            const {chatReport, iouReport, heldTransaction, reportCollection, actionCollection} = buildScenario({
                total: 300,
                nonReimbursableTotal: 50,
                unheldTotal: 200,
                unheldNonReimbursableTotal: 30,
                heldAmount: 100,
            });
            await Onyx.multiSet({...reportCollection, ...actionCollection});
            await waitForBatchedUpdates();

            // When the held expenses are moved onto their own report
            const result = getReportFromHoldRequestsOnyxData({
                chatReport,
                iouReport,
                iouReportTransactions: heldTransaction ? [heldTransaction] : [],
                recipient: {accountID: 1},
                policy: undefined,
                delegateAccountID: undefined,
                isASAPSubmitBetaEnabled: false,
                getCurrencyDecimals: getCurrencyDecimalsLocal,
                rules: undefined,
                personalDetailsByLogins: {},
            });

            // Then the held transaction is moved to the new report
            const transactionUpdate = result.optimisticData.find((entry) => entry.onyxMethod === Onyx.METHOD.MERGE_COLLECTION && entry.key === ONYXKEYS.COLLECTION.TRANSACTION);
            expect(transactionUpdate?.value).toEqual({
                [`${ONYXKEYS.COLLECTION.TRANSACTION}${heldTransaction?.transactionID}`]: {reportID: result.optimisticHoldReportID},
            });
        });

        test('should not move a held transaction that is missing from the report transactions it is given', async () => {
            // Given a held transaction that is stored in Onyx but is not among the report transactions the caller passes in
            const {chatReport, iouReport, reportCollection, transactionCollection, actionCollection} = buildScenario({
                total: 300,
                nonReimbursableTotal: 50,
                unheldTotal: 200,
                unheldNonReimbursableTotal: 30,
                heldAmount: 100,
            });
            await Onyx.multiSet({...reportCollection, ...transactionCollection, ...actionCollection});
            await waitForBatchedUpdates();

            // When the held expenses are moved with no report transactions
            const result = getReportFromHoldRequestsOnyxData({
                chatReport,
                iouReport,
                iouReportTransactions: [],
                recipient: {accountID: 1},
                policy: undefined,
                delegateAccountID: undefined,
                isASAPSubmitBetaEnabled: false,
                getCurrencyDecimals: getCurrencyDecimalsLocal,
                rules: undefined,
                personalDetailsByLogins: {},
            });

            // Then nothing is moved, because only the transactions passed in are checked
            expect(result.optimisticHoldReportExpenseActionIDs).toEqual([]);
        });

        test('builds a held expense report from the expense report when the policy chat is not loaded', async () => {
            // Given a submitted expense report whose policy chat was never opened, which is what a vacation delegate has locally
            const chatReportID = '99';
            const baseIouReport = buildOptimisticIOUReport(1, 2, -300, chatReportID, 'USD', getCurrencyDecimalsLocal);
            const iouReport: Report = {
                ...baseIouReport,
                type: CONST.REPORT.TYPE.EXPENSE,
                policyID: 'policy-1',
                total: -300,
                nonReimbursableTotal: 0,
                unheldTotal: -200,
                unheldNonReimbursableTotal: 0,
                reimbursableTotal: -300,
                unheldReimbursableTotal: -200,
            };
            const heldTransaction = buildHeldTransaction(iouReport.reportID, -100);
            const heldIouAction = buildOptimisticIOUReportAction({
                type: CONST.IOU.REPORT_ACTION_TYPE.CREATE,
                amount: heldTransaction.amount,
                currency: 'USD',
                comment: '',
                participants: [],
                transactionID: heldTransaction.transactionID,
                getCurrencyDecimals: getCurrencyDecimalsLocal,
            });
            const reportCollection: ReportCollectionDataSet = {
                [`${ONYXKEYS.COLLECTION.REPORT}${iouReport.reportID}`]: iouReport,
            };
            const transactionCollection: TransactionCollectionDataSet = {
                [`${ONYXKEYS.COLLECTION.TRANSACTION}${heldTransaction.transactionID}`]: heldTransaction,
            };
            const actionCollection: ReportActionsCollectionDataSet = {
                [`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${iouReport.reportID}`]: {
                    [heldIouAction.reportActionID]: heldIouAction,
                },
            };
            await Onyx.multiSet({...reportCollection, ...transactionCollection, ...actionCollection});
            await waitForBatchedUpdates();

            // When the held expenses are moved onto their own report without a chat report
            const result = getReportFromHoldRequestsOnyxData({
                personalDetailsByLogins: {},
                chatReport: undefined,
                iouReport,
                iouReportTransactions: [heldTransaction],
                recipient: {accountID: 1},
                policy: undefined,
                isASAPSubmitBetaEnabled: false,
                isApprovalFlow: true,
                delegateAccountID: undefined,
                getCurrencyDecimals: getCurrencyDecimalsLocal,
                rules: undefined,
            });

            // Then the new report is an expense report for only the held amount, still tied to the expense report's chat
            const newReportUpdate = result.optimisticData.find(
                (entry) => entry.onyxMethod === Onyx.METHOD.MERGE && entry.key === `${ONYXKEYS.COLLECTION.REPORT}${result.optimisticHoldReportID}`,
            );
            expect(newReportUpdate?.value).toEqual(
                expect.objectContaining({
                    type: CONST.REPORT.TYPE.EXPENSE,
                    chatReportID,
                    total: -100,
                }),
            );

            // And the report being approved keeps only the unheld total, so returning to it does not show the held amount again
            const totalsUpdate = result.optimisticData.find((entry) => entry.onyxMethod === Onyx.METHOD.MERGE && entry.key === `${ONYXKEYS.COLLECTION.REPORT}${iouReport.reportID}`);
            expect(totalsUpdate?.value).toEqual({total: -200, nonReimbursableTotal: 0, reimbursableTotal: -200});

            // And nothing is written against the missing chat report
            const chatReportKey = `${ONYXKEYS.COLLECTION.REPORT}${chatReportID}`;
            const chatReportActionsKey = `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${chatReportID}`;
            expect(result.optimisticData.some((entry) => entry.key === chatReportKey || entry.key === chatReportActionsKey)).toBe(false);
            expect(result.successData.some((entry) => entry.key === chatReportActionsKey)).toBe(false);
            expect(result.failureData.some((entry) => entry.key === chatReportKey || entry.key === chatReportActionsKey)).toBe(false);
            expect(result.optimisticHoldActionID).toEqual(expect.any(String));
        });
    });
});
