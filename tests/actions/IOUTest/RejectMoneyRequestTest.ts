import type {PersonalDetailsByLogin} from '@components/PersonalDetailsByLoginProvider';

import {markRejectViolationAsResolved, rejectExpenseReport, rejectMoneyRequest} from '@libs/actions/IOU/RejectMoneyRequest';
import initOnyxDerivedValues from '@libs/actions/OnyxDerived';
import {rejectMoneyRequestsOnSearch} from '@libs/actions/Search';
import {clearError} from '@libs/actions/Transaction';
import {WRITE_COMMANDS} from '@libs/API/types';
import {getAllReportActions} from '@libs/ReportActionsUtils';
import {buildOptimisticIOUReportAction, getParsedComment} from '@libs/ReportUtils';

import CONST from '@src/CONST';
import OnyxUpdateManager from '@src/libs/actions/OnyxUpdateManager';
import * as API from '@src/libs/API';
import ONYXKEYS from '@src/ONYXKEYS';
import ROUTES from '@src/ROUTES';
import type {Policy, Report, ReportAction} from '@src/types/onyx';
import type Transaction from '@src/types/onyx/Transaction';

import type {OnyxCollection, OnyxEntry} from 'react-native-onyx';

import {getReportTransactionsAndViolationsIndex} from '@selectors/ReportTransactionsAndViolations';
/* eslint-disable @typescript-eslint/no-unsafe-assignment */
import Onyx from 'react-native-onyx';

import type {MockFetch} from '../../utils/TestHelper';

import createRandomPolicy from '../../utils/collections/policies';
import {createRandomReport} from '../../utils/collections/reports';
import createRandomTransaction from '../../utils/collections/transaction';
import createMock from '../../utils/createMock';
import getOnyxValue from '../../utils/getOnyxValue';
import {getCurrencyDecimalsLocal, getGlobalFetchMock, getOnyxData, translateLocal} from '../../utils/TestHelper';
import waitForBatchedUpdates from '../../utils/waitForBatchedUpdates';

jest.mock('@src/libs/Navigation/Navigation', () => ({
    navigate: jest.fn(),
    dismissModal: jest.fn(),
    dismissModalWithReport: jest.fn(),
    goBack: jest.fn(),
    getTopmostReportId: jest.fn(() => '23423423'),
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

jest.mock('@src/libs/actions/Report/reportActionSubscribers', () => ({
    ...jest.requireActual<Record<string, unknown>>('@src/libs/actions/Report/reportActionSubscribers'),
    notifyNewAction: jest.fn(),
}));
jest.mock('@libs/Navigation/helpers/isSearchTopmostFullScreenRoute', () => jest.fn());

const RORY_EMAIL = 'rory@expensifail.com';
const RORY_ACCOUNT_ID = 3;

OnyxUpdateManager();

describe('actions/IOU/RejectMoneyRequest', () => {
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
    });

    beforeEach(() => {
        mockFetch = getGlobalFetchMock();
        global.fetch = mockFetch;
        return Onyx.clear().then(waitForBatchedUpdates);
    });

    afterEach(() => {
        mockFetch?.mockClear();
    });

    describe('rejectMoneyRequest', () => {
        const amount = 10000;
        const comment = 'This expense is rejected';
        let chatReport: OnyxEntry<Report>;
        let iouReport: OnyxEntry<Report>;
        let transaction: OnyxEntry<Transaction>;
        let policy: OnyxEntry<Policy>;
        const TEST_USER_ACCOUNT_ID = 1;
        const TEST_USER_EMAIL = 'test@email.com';
        const MANAGER_ACCOUNT_ID = 2;
        const MANAGER_EMAIL = 'manager@email.com';
        const MANAGER_PERSONAL_DETAILS_BY_LOGINS: PersonalDetailsByLogin = {
            [MANAGER_EMAIL]: {accountID: MANAGER_ACCOUNT_ID, login: MANAGER_EMAIL},
        };
        const ADMIN_ACCOUNT_ID = 3;

        beforeEach(async () => {
            // Set up test data
            policy = createRandomPolicy(1);
            // The manager approves the report, so a new report a rejected expense moves to gets the manager as its manager
            policy.approver = MANAGER_EMAIL;
            policy.role = CONST.POLICY.ROLE.ADMIN;
            policy.autoReporting = true;
            policy.autoReportingFrequency = CONST.POLICY.AUTO_REPORTING_FREQUENCIES.WEEKLY;

            chatReport = {
                ...createRandomReport(1, CONST.REPORT.CHAT_TYPE.POLICY_EXPENSE_CHAT),
                policyID: policy?.id,
                type: CONST.REPORT.TYPE.CHAT,
            };

            iouReport = {
                ...createRandomReport(2, undefined),
                type: CONST.REPORT.TYPE.IOU,
                ownerAccountID: TEST_USER_ACCOUNT_ID,
                managerID: MANAGER_ACCOUNT_ID,
                total: amount,
                currency: CONST.CURRENCY.USD,
                stateNum: CONST.REPORT.STATE_NUM.SUBMITTED,
                statusNum: CONST.REPORT.STATUS_NUM.SUBMITTED,
                policyID: policy?.id,
                chatReportID: chatReport?.reportID,
            };

            transaction = {
                ...createRandomTransaction(1),
                reportID: iouReport?.reportID,
                amount,
                currency: CONST.CURRENCY.USD,
                merchant: 'Test Merchant',
                transactionID: '1',
            };

            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${policy?.id}`, policy);
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${chatReport?.reportID}`, chatReport);
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${iouReport?.reportID}`, iouReport);
            await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION}${transaction?.transactionID}`, transaction);
            await Onyx.set(ONYXKEYS.SESSION, {accountID: ADMIN_ACCOUNT_ID});
            await waitForBatchedUpdates();
        });

        afterEach(async () => {
            await Onyx.clear();
            jest.clearAllMocks();
        });

        it('should reject a money request and return navigation route', async () => {
            // Given: An expense report (not IOU) for testing state update
            const expenseReport = {...iouReport, type: CONST.REPORT.TYPE.EXPENSE};
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${iouReport?.reportID}`, expenseReport);
            await waitForBatchedUpdates();

            // When: Reject the money request
            if (!transaction?.transactionID || !iouReport?.reportID) {
                throw new Error('Required transaction or report data is missing');
            }
            const result = rejectMoneyRequest({
                personalDetailsByLogins: {},
                transactionID: transaction.transactionID,
                transaction: await getOnyxValue(`${ONYXKEYS.COLLECTION.TRANSACTION}${transaction.transactionID}`),
                reportID: iouReport.reportID,
                comment,
                policy,
                currentUserAccountIDParam: TEST_USER_ACCOUNT_ID,
                currentUserLogin: TEST_USER_EMAIL,
                isASAPSubmitBetaEnabled: true,
                delegateAccountID: undefined,
                getCurrencyDecimals: getCurrencyDecimalsLocal,
                rules: undefined,
                reportTransactionsCollection: {[transaction.transactionID]: transaction},
                isChatReportArchived: false,
                allReports: await getOnyxValue(ONYXKEYS.COLLECTION.REPORT),
            });

            // Then: Should return navigation route to chat report
            expect(result).toBe(ROUTES.REPORT_WITH_ID.getRoute(iouReport.reportID));
        });

        it('should reject the transaction it is given, even when that transaction is not stored in Onyx', async () => {
            // eslint-disable-next-line rulesdir/no-multiple-api-calls -- the spy only captures the reject write so the test can inspect its params, it never sends a request
            const writeSpy = jest.spyOn(API, 'write').mockImplementation(jest.fn());
            if (!transaction?.transactionID || !iouReport?.reportID) {
                throw new Error('Required transaction or report data is missing');
            }

            // Given: An expense report whose transaction was removed from Onyx, so the reject can only use the transaction the caller passes in
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${iouReport.reportID}`, {...iouReport, type: CONST.REPORT.TYPE.EXPENSE});
            await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION}${transaction.transactionID}`, null);
            await waitForBatchedUpdates();

            // When: Rejecting the passed-in transaction
            const result = rejectMoneyRequest({
                transactionID: transaction.transactionID,
                transaction,
                reportID: iouReport.reportID,
                comment,
                policy,
                currentUserAccountIDParam: TEST_USER_ACCOUNT_ID,
                currentUserLogin: TEST_USER_EMAIL,
                isASAPSubmitBetaEnabled: true,
                delegateAccountID: undefined,
                getCurrencyDecimals: getCurrencyDecimalsLocal,
                rules: undefined,
                personalDetailsByLogins: MANAGER_PERSONAL_DETAILS_BY_LOGINS,
                reportTransactionsCollection: {[transaction.transactionID]: transaction},
                isChatReportArchived: false,
                allReports: await getOnyxValue(ONYXKEYS.COLLECTION.REPORT),
            });

            // Then: The reject is sent for that transaction and the user is sent back to the report
            expect(writeSpy).toHaveBeenCalledWith(WRITE_COMMANDS.REJECT_MONEY_REQUEST, expect.objectContaining({transactionID: transaction.transactionID}), expect.anything());
            expect(result).toBe(ROUTES.REPORT_WITH_ID.getRoute(iouReport.reportID));
            writeSpy.mockRestore();
        });

        it('should add AUTO_REPORTED_REJECTED_EXPENSE violation for expense reports', async () => {
            // Given: An expense report (not IOU)
            const expenseReport = {...iouReport, type: CONST.REPORT.TYPE.EXPENSE};
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${iouReport?.reportID}`, expenseReport);
            await waitForBatchedUpdates();

            // When: Reject the money request
            if (!transaction?.transactionID || !iouReport?.reportID) {
                throw new Error('Required transaction or report data is missing');
            }
            rejectMoneyRequest({
                personalDetailsByLogins: {},
                transactionID: transaction.transactionID,
                transaction: await getOnyxValue(`${ONYXKEYS.COLLECTION.TRANSACTION}${transaction.transactionID}`),
                reportID: iouReport.reportID,
                comment,
                policy,
                currentUserAccountIDParam: TEST_USER_ACCOUNT_ID,
                currentUserLogin: TEST_USER_EMAIL,
                isASAPSubmitBetaEnabled: true,
                delegateAccountID: undefined,
                getCurrencyDecimals: getCurrencyDecimalsLocal,
                rules: undefined,
                reportTransactionsCollection: {[transaction.transactionID]: transaction},
                isChatReportArchived: false,
                allReports: await getOnyxValue(ONYXKEYS.COLLECTION.REPORT),
            });
            await waitForBatchedUpdates();

            // Then: Verify violation is added
            const violations = await getOnyxValue(`${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}${transaction?.transactionID}`);
            expect(violations).toEqual(
                expect.arrayContaining([
                    expect.objectContaining({
                        name: CONST.VIOLATIONS.AUTO_REPORTED_REJECTED_EXPENSE,
                        type: CONST.VIOLATION_TYPES.WARNING,
                        data: expect.objectContaining({
                            comment,
                        }),
                    }),
                ]),
            );
        });

        it('should the createdIOUReportActionID parameter not be undefined when rejecting an expense to an open report', async () => {
            // Mock API.write for this test
            // eslint-disable-next-line rulesdir/no-multiple-api-calls -- the spy only captures the reject write so the test can inspect its params, it never sends a request
            const writeSpy = jest.spyOn(API, 'write').mockImplementation(jest.fn());

            const openingReport = {
                ...createRandomReport(3, undefined),
                type: CONST.REPORT.TYPE.EXPENSE,
                ownerAccountID: TEST_USER_ACCOUNT_ID,
                managerID: MANAGER_ACCOUNT_ID,
                total: 0,
                currency: CONST.CURRENCY.USD,
                stateNum: CONST.REPORT.STATE_NUM.OPEN,
                statusNum: CONST.REPORT.STATUS_NUM.OPEN,
                policyID: policy?.id,
                chatReportID: chatReport?.reportID,
            };

            const secondTransaction = {
                ...createRandomTransaction(2),
                reportID: iouReport?.reportID,
                amount,
                currency: CONST.CURRENCY.USD,
                merchant: 'Test Merchant',
                transactionID: '2',
            };

            // Given: An expense report (not IOU)
            const expenseReport = {...iouReport, type: CONST.REPORT.TYPE.EXPENSE, total: amount * 2};
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${expenseReport.reportID}`, expenseReport);
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${openingReport.reportID}`, openingReport);
            await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION}${secondTransaction.transactionID}`, secondTransaction);
            await waitForBatchedUpdates();

            // When: Reject the money request
            if (!transaction?.transactionID || !iouReport?.reportID) {
                throw new Error('Required transaction or report data is missing');
            }
            rejectMoneyRequest({
                personalDetailsByLogins: {},
                transactionID: transaction.transactionID,
                transaction: await getOnyxValue(`${ONYXKEYS.COLLECTION.TRANSACTION}${transaction.transactionID}`),
                reportID: iouReport.reportID,
                comment,
                policy,
                currentUserAccountIDParam: TEST_USER_ACCOUNT_ID,
                currentUserLogin: TEST_USER_EMAIL,
                isASAPSubmitBetaEnabled: true,
                delegateAccountID: undefined,
                getCurrencyDecimals: getCurrencyDecimalsLocal,
                rules: undefined,
                reportTransactionsCollection: {[transaction.transactionID]: transaction, [secondTransaction.transactionID]: secondTransaction},
                isChatReportArchived: false,
                allReports: await getOnyxValue(ONYXKEYS.COLLECTION.REPORT),
            });
            await waitForBatchedUpdates();

            // Then: createdIOUReportActionID shouldn't be undefined
            expect(writeSpy).toHaveBeenCalledWith(
                expect.anything(),
                expect.not.objectContaining({
                    createdIOUReportActionID: undefined,
                }),
                expect.anything(),
            );
            writeSpy.mockRestore();
        });

        it('moves the rejected expense to an open report from the passed allReports instead of the global Onyx collection', async () => {
            // eslint-disable-next-line rulesdir/no-multiple-api-calls
            const writeSpy = jest.spyOn(API, 'write').mockImplementation(jest.fn());

            const openReportOnlyInParam = {
                ...createRandomReport(3, undefined),
                type: CONST.REPORT.TYPE.EXPENSE,
                ownerAccountID: TEST_USER_ACCOUNT_ID,
                managerID: MANAGER_ACCOUNT_ID,
                total: 0,
                currency: CONST.CURRENCY.USD,
                stateNum: CONST.REPORT.STATE_NUM.OPEN,
                statusNum: CONST.REPORT.STATUS_NUM.OPEN,
                policyID: policy?.id,
                chatReportID: chatReport?.reportID,
            };

            const secondTransaction = {
                ...createRandomTransaction(2),
                reportID: iouReport?.reportID,
                amount,
                currency: CONST.CURRENCY.USD,
                merchant: 'Test Merchant',
                transactionID: '2',
            };

            // Given: An expense report with two expenses in Onyx, and an open report that exists only in the
            // passed allReports (not in Onyx), to prove the function looks up the open report from the parameter.
            const expenseReport = {...iouReport, type: CONST.REPORT.TYPE.EXPENSE, total: amount * 2};
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${expenseReport.reportID}`, expenseReport);
            await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION}${secondTransaction.transactionID}`, secondTransaction);
            await waitForBatchedUpdates();

            const onyxReports = await getOnyxValue(ONYXKEYS.COLLECTION.REPORT);
            expect(onyxReports?.[`${ONYXKEYS.COLLECTION.REPORT}${openReportOnlyInParam.reportID}`]).toBeUndefined();
            const passedReports = {...onyxReports, [`${ONYXKEYS.COLLECTION.REPORT}${openReportOnlyInParam.reportID}`]: openReportOnlyInParam};

            // When: Reject one of the expenses with the open report passed in allReports
            if (!transaction?.transactionID || !iouReport?.reportID) {
                throw new Error('Required transaction or report data is missing');
            }
            rejectMoneyRequest({
                personalDetailsByLogins: {},
                transactionID: transaction.transactionID,
                transaction: await getOnyxValue(`${ONYXKEYS.COLLECTION.TRANSACTION}${transaction.transactionID}`),
                reportID: iouReport.reportID,
                comment,
                policy,
                currentUserAccountIDParam: TEST_USER_ACCOUNT_ID,
                currentUserLogin: TEST_USER_EMAIL,
                isASAPSubmitBetaEnabled: true,
                delegateAccountID: undefined,
                getCurrencyDecimals: getCurrencyDecimalsLocal,
                rules: undefined,
                reportTransactionsCollection: {[transaction.transactionID]: transaction, [secondTransaction.transactionID]: secondTransaction},
                isChatReportArchived: false,
                allReports: passedReports,
            });
            await waitForBatchedUpdates();

            // Then: The expense is moved to the open report from the parameter rather than a newly created one
            expect(writeSpy).toHaveBeenCalledWith(WRITE_COMMANDS.REJECT_MONEY_REQUEST, expect.objectContaining({rejectedToReportID: openReportOnlyInParam.reportID}), expect.anything());
            writeSpy.mockRestore();
        });

        it('should reuse the same rejected report when rejecting multiple expenses from the same report', async () => {
            const secondTransaction = {
                ...createRandomTransaction(2),
                reportID: iouReport?.reportID,
                amount,
                currency: CONST.CURRENCY.USD,
                merchant: 'Second Test Merchant',
                transactionID: '2',
            };

            const expenseReport = {...iouReport, type: CONST.REPORT.TYPE.EXPENSE, total: amount * 2};
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${expenseReport.reportID}`, expenseReport);
            await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION}${secondTransaction.transactionID}`, secondTransaction);
            await waitForBatchedUpdates();

            const sharedRejectedToReportID = '9999';
            let existingRejectedReport: OnyxEntry<Report>;
            const setExistingRejectedReport = (nextRejectedReport: OnyxEntry<Report>) => {
                existingRejectedReport = nextRejectedReport;
            };

            if (!transaction?.transactionID || !iouReport?.reportID) {
                throw new Error('Required transaction or report data is missing');
            }

            rejectMoneyRequest({
                personalDetailsByLogins: MANAGER_PERSONAL_DETAILS_BY_LOGINS,
                transactionID: transaction.transactionID,
                transaction: await getOnyxValue(`${ONYXKEYS.COLLECTION.TRANSACTION}${transaction.transactionID}`),
                reportID: iouReport.reportID,
                comment,
                policy,
                currentUserAccountIDParam: TEST_USER_ACCOUNT_ID,
                currentUserLogin: TEST_USER_EMAIL,
                isASAPSubmitBetaEnabled: true,
                delegateAccountID: undefined,
                getCurrencyDecimals: getCurrencyDecimalsLocal,
                rules: undefined,
                reportTransactionsCollection: {[transaction.transactionID]: transaction, [secondTransaction.transactionID]: secondTransaction},
                isChatReportArchived: false,
                allReports: await getOnyxValue(ONYXKEYS.COLLECTION.REPORT),
                options: {
                    sharedRejectedToReportID,
                    existingRejectedReport,
                    setExistingRejectedReport,
                },
            });

            rejectMoneyRequest({
                personalDetailsByLogins: MANAGER_PERSONAL_DETAILS_BY_LOGINS,
                transactionID: secondTransaction.transactionID,
                transaction: await getOnyxValue(`${ONYXKEYS.COLLECTION.TRANSACTION}${secondTransaction.transactionID}`),
                reportID: iouReport.reportID,
                comment,
                policy,
                currentUserAccountIDParam: TEST_USER_ACCOUNT_ID,
                currentUserLogin: TEST_USER_EMAIL,
                isASAPSubmitBetaEnabled: true,
                delegateAccountID: undefined,
                getCurrencyDecimals: getCurrencyDecimalsLocal,
                rules: undefined,
                reportTransactionsCollection: {[transaction.transactionID]: transaction, [secondTransaction.transactionID]: secondTransaction},
                isChatReportArchived: false,
                allReports: await getOnyxValue(ONYXKEYS.COLLECTION.REPORT),
                options: {
                    sharedRejectedToReportID,
                    existingRejectedReport,
                    setExistingRejectedReport,
                },
            });
            await waitForBatchedUpdates();

            let allReports: OnyxCollection<Report>;
            await getOnyxData({
                key: ONYXKEYS.COLLECTION.REPORT,
                callback: (reports) => {
                    allReports = reports;
                },
            });
            const rejectedReports = Object.values(allReports ?? {}).filter(
                (reportCandidate) =>
                    reportCandidate?.reportID !== expenseReport.reportID &&
                    reportCandidate?.chatReportID === chatReport?.reportID &&
                    reportCandidate?.type === CONST.REPORT.TYPE.EXPENSE &&
                    reportCandidate?.ownerAccountID === TEST_USER_ACCOUNT_ID,
            );

            expect(rejectedReports).toHaveLength(1);
            expect(rejectedReports.at(0)?.reportID).toBe(sharedRejectedToReportID);

            const firstRejectedTransaction = await getOnyxValue(`${ONYXKEYS.COLLECTION.TRANSACTION}${transaction.transactionID}`);
            const secondRejectedTransaction = await getOnyxValue(`${ONYXKEYS.COLLECTION.TRANSACTION}${secondTransaction.transactionID}`);

            expect(firstRejectedTransaction?.reportID).toBe(sharedRejectedToReportID);
            expect(secondRejectedTransaction?.reportID).toBe(sharedRejectedToReportID);
        });

        describe('when the expense has already moved off the report', () => {
            const MOVED_TO_REPORT_ID = '999';
            const ERROR_TIMESTAMP = '1770000000000000';

            // The copy Web-Expensify returns for this case, reported under its own `reject` error field
            const SERVER_REJECT_ERROR = {[ERROR_TIMESTAMP]: 'The expense has already been moved or rejected.'};

            /** Puts a second expense on the report so rejecting moves the expense off it instead of deleting the report. */
            async function addSecondExpenseToReport() {
                const secondTransaction = {
                    ...createRandomTransaction(2),
                    reportID: iouReport?.reportID,
                    amount,
                    currency: CONST.CURRENCY.USD,
                    merchant: 'Second Test Merchant',
                    transactionID: '2',
                };
                await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION}${secondTransaction.transactionID}`, secondTransaction);
                await waitForBatchedUpdates();
                return secondTransaction;
            }

            it('should not send a reject for an expense the server has already moved elsewhere', async () => {
                if (!transaction?.transactionID || !iouReport?.reportID) {
                    throw new Error('Required transaction or report data is missing');
                }

                // Given: The expense now sits on a different report, so the copy on this report is stale
                await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}${transaction.transactionID}`, {reportID: MOVED_TO_REPORT_ID});
                await waitForBatchedUpdates();

                // When: Rejecting it from the report it is no longer on
                const result = rejectMoneyRequest({
                    personalDetailsByLogins: {},
                    transactionID: transaction.transactionID,
                    transaction: await getOnyxValue(`${ONYXKEYS.COLLECTION.TRANSACTION}${transaction.transactionID}`),
                    reportID: iouReport.reportID,
                    comment,
                    policy,
                    currentUserAccountIDParam: TEST_USER_ACCOUNT_ID,
                    currentUserLogin: TEST_USER_EMAIL,
                    isASAPSubmitBetaEnabled: true,
                    delegateAccountID: undefined,
                    getCurrencyDecimals: getCurrencyDecimalsLocal,
                    rules: undefined,
                    reportTransactionsCollection: {},
                    isChatReportArchived: false,
                    allReports: await getOnyxValue(ONYXKEYS.COLLECTION.REPORT),
                });

                await waitForBatchedUpdates();

                // Then: There is nowhere to navigate back to, and nothing was applied optimistically —
                // the expense stays put on the report the server moved it to
                expect(result).toBeUndefined();
                const untouchedTransaction = await getOnyxValue(`${ONYXKEYS.COLLECTION.TRANSACTION}${transaction.transactionID}`);
                expect(untouchedTransaction?.reportID).toBe(MOVED_TO_REPORT_ID);
            });

            it('should put the expense back on the report with an error when the reject fails', async () => {
                if (!transaction?.transactionID || !iouReport?.reportID) {
                    throw new Error('Required transaction or report data is missing');
                }
                const secondTransaction = await addSecondExpenseToReport();

                // When: The server rejects the request
                mockFetch?.fail?.();
                rejectMoneyRequest({
                    personalDetailsByLogins: {},
                    transactionID: transaction.transactionID,
                    transaction: await getOnyxValue(`${ONYXKEYS.COLLECTION.TRANSACTION}${transaction.transactionID}`),
                    reportID: iouReport.reportID,
                    comment,
                    policy,
                    currentUserAccountIDParam: TEST_USER_ACCOUNT_ID,
                    currentUserLogin: TEST_USER_EMAIL,
                    isASAPSubmitBetaEnabled: true,
                    delegateAccountID: undefined,
                    getCurrencyDecimals: getCurrencyDecimalsLocal,
                    rules: undefined,
                    reportTransactionsCollection: {[transaction.transactionID]: transaction, [secondTransaction.transactionID]: secondTransaction},
                    isChatReportArchived: false,
                    allReports: await getOnyxValue(ONYXKEYS.COLLECTION.REPORT),
                });
                await waitForBatchedUpdates();

                // Then: The expense returns to the report carrying a translated rejection error
                const rejectedTransaction = await getOnyxValue(`${ONYXKEYS.COLLECTION.TRANSACTION}${transaction.transactionID}`);
                expect(rejectedTransaction?.reportID).toBe(iouReport.reportID);
                expect(Object.values(rejectedTransaction?.errorFields?.reject ?? {})).toEqual([translateLocal('iou.rejectReport.couldNotRejectExpense')]);
            });

            it('should keep the expense on the report with an error when a reject queued offline fails on reconnection', async () => {
                if (!transaction?.transactionID || !iouReport?.reportID) {
                    throw new Error('Required transaction or report data is missing');
                }
                // Given: An expense report with delayed submission enabled, so rejecting moves the expense to another report
                await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${iouReport.reportID}`, {...iouReport, type: CONST.REPORT.TYPE.EXPENSE});
                const secondTransaction = await addSecondExpenseToReport();

                // When: The expense is rejected while offline
                mockFetch?.pause?.();
                rejectMoneyRequest({
                    personalDetailsByLogins: MANAGER_PERSONAL_DETAILS_BY_LOGINS,
                    transactionID: transaction.transactionID,
                    transaction: await getOnyxValue(`${ONYXKEYS.COLLECTION.TRANSACTION}${transaction.transactionID}`),
                    reportID: iouReport.reportID,
                    comment,
                    policy,
                    currentUserAccountIDParam: TEST_USER_ACCOUNT_ID,
                    currentUserLogin: TEST_USER_EMAIL,
                    isASAPSubmitBetaEnabled: true,
                    delegateAccountID: undefined,
                    getCurrencyDecimals: getCurrencyDecimalsLocal,
                    rules: undefined,
                    reportTransactionsCollection: {[transaction.transactionID]: transaction, [secondTransaction.transactionID]: secondTransaction},
                    isChatReportArchived: false,
                    allReports: await getOnyxValue(ONYXKEYS.COLLECTION.REPORT),
                });
                await waitForBatchedUpdates();

                // And: The queued request fails once the user is back online
                mockFetch?.fail?.();
                await mockFetch?.resume?.();
                await waitForBatchedUpdates();

                // Then: The expense is back on the report with an error to dismiss instead of silently reappearing
                const rejectedTransaction = await getOnyxValue(`${ONYXKEYS.COLLECTION.TRANSACTION}${transaction.transactionID}`);
                expect(rejectedTransaction?.reportID).toBe(iouReport.reportID);
                expect(Object.values(rejectedTransaction?.errorFields?.reject ?? {})).toEqual([translateLocal('iou.rejectReport.couldNotRejectExpense')]);
            });

            it('should keep the expense listed on the report it was rejected from once the move it lost to lands', async () => {
                if (!transaction?.transactionID || !iouReport?.reportID) {
                    throw new Error('Required transaction or report data is missing');
                }
                await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${iouReport.reportID}`, {...iouReport, type: CONST.REPORT.TYPE.EXPENSE});
                const secondTransaction = await addSecondExpenseToReport();

                // Given: The server refuses the reject because another member has already moved the expense
                mockFetch?.mockAPICommand?.(WRITE_COMMANDS.REJECT_MONEY_REQUEST, () => ({
                    jsonCode: CONST.JSON_CODE.EXP_ERROR,
                    onyxData: [
                        {
                            onyxMethod: Onyx.METHOD.MERGE,
                            key: `${ONYXKEYS.COLLECTION.TRANSACTION}${transaction?.transactionID}`,
                            value: {errorFields: {reject: SERVER_REJECT_ERROR}},
                        },
                    ],
                }));

                // When: The expense is rejected while offline and the queued request fails on reconnection
                mockFetch?.pause?.();
                rejectMoneyRequest({
                    personalDetailsByLogins: MANAGER_PERSONAL_DETAILS_BY_LOGINS,
                    transactionID: transaction.transactionID,
                    transaction: await getOnyxValue(`${ONYXKEYS.COLLECTION.TRANSACTION}${transaction.transactionID}`),
                    reportID: iouReport.reportID,
                    comment,
                    policy,
                    currentUserAccountIDParam: TEST_USER_ACCOUNT_ID,
                    currentUserLogin: TEST_USER_EMAIL,
                    isASAPSubmitBetaEnabled: true,
                    delegateAccountID: undefined,
                    getCurrencyDecimals: getCurrencyDecimalsLocal,
                    rules: undefined,
                    reportTransactionsCollection: {[transaction.transactionID]: transaction, [secondTransaction.transactionID]: secondTransaction},
                    isChatReportArchived: false,
                    allReports: await getOnyxValue(ONYXKEYS.COLLECTION.REPORT),
                });
                await waitForBatchedUpdates();
                await mockFetch?.resume?.();
                await waitForBatchedUpdates();

                // And: The other member's move lands afterwards, taking the expense off this report on the server
                await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}${transaction.transactionID}`, {reportID: MOVED_TO_REPORT_ID});
                await waitForBatchedUpdates();

                // Then: The stale copy stays listed on the report it was rejected from so the error can be dismissed there
                const rejectedTransaction = await getOnyxValue(`${ONYXKEYS.COLLECTION.TRANSACTION}${transaction.transactionID}`);
                expect(rejectedTransaction?.rejectFailedFromReportID).toBe(iouReport.reportID);
                const reportTransactionsAndViolations = getReportTransactionsAndViolationsIndex(
                    await getOnyxValue(ONYXKEYS.COLLECTION.TRANSACTION),
                    await getOnyxValue(ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS),
                );
                expect(Object.keys(reportTransactionsAndViolations?.[iouReport.reportID]?.transactions ?? {})).toContain(`${ONYXKEYS.COLLECTION.TRANSACTION}${transaction.transactionID}`);
                expect(reportTransactionsAndViolations?.[MOVED_TO_REPORT_ID]?.transactions ?? {}).toEqual({});
            });

            it('should clear an earlier rejection error when the expense is rejected again', async () => {
                if (!transaction?.transactionID || !iouReport?.reportID) {
                    throw new Error('Required transaction or report data is missing');
                }
                const secondTransaction = await addSecondExpenseToReport();

                // Given: The expense still shows the error left by an earlier failed reject
                await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}${transaction.transactionID}`, {
                    errors: {[ERROR_TIMESTAMP]: translateLocal('iou.rejectReport.couldNotRejectExpense')},
                    errorFields: {reject: SERVER_REJECT_ERROR},
                });
                await waitForBatchedUpdates();

                // When: Rejecting it again
                rejectMoneyRequest({
                    personalDetailsByLogins: {},
                    transactionID: transaction.transactionID,
                    transaction: await getOnyxValue(`${ONYXKEYS.COLLECTION.TRANSACTION}${transaction.transactionID}`),
                    reportID: iouReport.reportID,
                    comment,
                    policy,
                    currentUserAccountIDParam: TEST_USER_ACCOUNT_ID,
                    currentUserLogin: TEST_USER_EMAIL,
                    isASAPSubmitBetaEnabled: true,
                    delegateAccountID: undefined,
                    getCurrencyDecimals: getCurrencyDecimalsLocal,
                    rules: undefined,
                    reportTransactionsCollection: {[transaction.transactionID]: transaction, [secondTransaction.transactionID]: secondTransaction},
                    isChatReportArchived: false,
                    allReports: await getOnyxValue(ONYXKEYS.COLLECTION.REPORT),
                });
                await waitForBatchedUpdates();

                // Then: The stale error is gone, so the retry does not show the previous failure
                const rejectedTransaction = await getOnyxValue(`${ONYXKEYS.COLLECTION.TRANSACTION}${transaction.transactionID}`);
                expect(rejectedTransaction?.errors).toBeFalsy();
                expect(rejectedTransaction?.errorFields?.reject).toBeFalsy();
            });

            it('should clear the reject error and report pin when its reject error is dismissed', async () => {
                if (!transaction?.transactionID) {
                    throw new Error('Required transaction data is missing');
                }

                // Given: An expense the server reported as already moved, pinned to the original report
                await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}${transaction.transactionID}`, {
                    errorFields: {reject: SERVER_REJECT_ERROR},
                    rejectFailedFromReportID: iouReport?.reportID,
                });
                await waitForBatchedUpdates();

                // When: The user dismisses the error
                clearError(transaction.transactionID);
                await waitForBatchedUpdates();

                // Then: The error and the report pin are cleared. The transaction record itself is preserved
                const dismissedTransaction = await getOnyxValue(`${ONYXKEYS.COLLECTION.TRANSACTION}${transaction.transactionID}`);
                expect(dismissedTransaction?.errorFields?.reject).toBeFalsy();
                expect(dismissedTransaction?.rejectFailedFromReportID).toBeFalsy();
                expect(dismissedTransaction).toBeTruthy();
            });
        });

        it('should not create movedTransactionAction when rejecting an expense to a new draft report', async () => {
            // eslint-disable-next-line rulesdir/no-multiple-api-calls
            const writeSpy = jest.spyOn(API, 'write').mockImplementation(() => Promise.resolve());

            const secondTransaction = {
                ...createRandomTransaction(2),
                reportID: iouReport?.reportID,
                amount,
                currency: CONST.CURRENCY.USD,
                merchant: 'Test Merchant',
                transactionID: '2',
            };

            // Given: An expense report (not IOU) with multiple expenses
            const expenseReport = {...iouReport, type: CONST.REPORT.TYPE.EXPENSE, total: amount * 2};
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${expenseReport.reportID}`, expenseReport);
            await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION}${secondTransaction.transactionID}`, secondTransaction);
            await waitForBatchedUpdates();

            // When: Reject the money request (no existing open report, so a new draft report will be created)
            if (!transaction?.transactionID || !iouReport?.reportID) {
                throw new Error('Required transaction or report data is missing');
            }
            rejectMoneyRequest({
                personalDetailsByLogins: MANAGER_PERSONAL_DETAILS_BY_LOGINS,
                transactionID: transaction.transactionID,
                transaction: await getOnyxValue(`${ONYXKEYS.COLLECTION.TRANSACTION}${transaction.transactionID}`),
                reportID: iouReport.reportID,
                comment,
                policy,
                currentUserAccountIDParam: TEST_USER_ACCOUNT_ID,
                currentUserLogin: TEST_USER_EMAIL,
                isASAPSubmitBetaEnabled: true,
                delegateAccountID: undefined,
                getCurrencyDecimals: getCurrencyDecimalsLocal,
                rules: undefined,
                reportTransactionsCollection: {[transaction.transactionID]: transaction, [secondTransaction.transactionID]: secondTransaction},
                isChatReportArchived: false,
                allReports: await getOnyxValue(ONYXKEYS.COLLECTION.REPORT),
            });
            await waitForBatchedUpdates();

            // Then: expenseMovedReportActionID should not be present because we don't create
            // movedTransactionAction when moving to a new draft report
            const params = writeSpy.mock.calls.at(0)?.[1];
            expect(writeSpy).toHaveBeenCalled();
            expect(params).not.toHaveProperty('expenseMovedReportActionID');
            writeSpy.mockRestore();
        });
    });

    describe('rejectExpenseReport', () => {
        const comment = 'This report is rejected';
        const TEST_USER_ACCOUNT_ID = 1;
        const SUBMITTER_ACCOUNT_ID = 2;
        const APPROVER_ACCOUNT_ID = 3;
        const CURRENT_USER_DISPLAY_NAME = 'Test User';
        const CURRENT_USER_AVATAR = 'https://example.com/avatar.png';

        let policy: Policy;
        let expenseReport: Report;

        beforeEach(async () => {
            policy = createRandomPolicy(1);

            expenseReport = {
                ...createRandomReport(1, undefined),
                type: CONST.REPORT.TYPE.EXPENSE,
                ownerAccountID: SUBMITTER_ACCOUNT_ID,
                managerID: APPROVER_ACCOUNT_ID,
                total: 10000,
                currency: CONST.CURRENCY.USD,
                stateNum: CONST.REPORT.STATE_NUM.SUBMITTED,
                statusNum: CONST.REPORT.STATUS_NUM.SUBMITTED,
                policyID: policy.id,
            };

            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${policy.id}`, policy);
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${expenseReport.reportID}`, expenseReport);
            await Onyx.set(ONYXKEYS.SESSION, {accountID: TEST_USER_ACCOUNT_ID});
            await waitForBatchedUpdates();
        });

        afterEach(async () => {
            await Onyx.clear();
            jest.clearAllMocks();
        });

        it('should call API.write with REJECT_EXPENSE_REPORT command', async () => {
            // eslint-disable-next-line rulesdir/no-multiple-api-calls
            const writeSpy = jest.spyOn(API, 'write').mockImplementation(jest.fn());

            rejectExpenseReport(expenseReport, SUBMITTER_ACCOUNT_ID, comment, TEST_USER_ACCOUNT_ID, CURRENT_USER_DISPLAY_NAME, CURRENT_USER_AVATAR, false, undefined, undefined);
            await waitForBatchedUpdates();

            expect(writeSpy).toHaveBeenCalledWith(
                WRITE_COMMANDS.REJECT_EXPENSE_REPORT,
                expect.objectContaining({
                    reportID: expenseReport.reportID,
                    targetAccountID: SUBMITTER_ACCOUNT_ID,
                    comment: getParsedComment(comment),
                }),
                expect.anything(),
            );
            writeSpy.mockRestore();
        });

        it('queues getParsedComment output for REJECT_EXPENSE_REPORT when reject reason contains markdown', async () => {
            const markdownComment = 'Rejected because **important**';

            // eslint-disable-next-line rulesdir/no-multiple-api-calls
            const writeSpy = jest.spyOn(API, 'write').mockImplementation(jest.fn());

            rejectExpenseReport(expenseReport, SUBMITTER_ACCOUNT_ID, markdownComment, TEST_USER_ACCOUNT_ID, CURRENT_USER_DISPLAY_NAME, CURRENT_USER_AVATAR, false, undefined, undefined);
            await waitForBatchedUpdates();

            expect(writeSpy).toHaveBeenCalledWith(
                WRITE_COMMANDS.REJECT_EXPENSE_REPORT,
                expect.objectContaining({
                    comment: getParsedComment(markdownComment),
                }),
                expect.anything(),
            );
            writeSpy.mockRestore();
        });

        it('sends the additional Onyx data with the reject request', async () => {
            // Given the extra updates a caller like Search adds, e.g. the row's loading state, so they succeed or roll back with this report's reject
            // eslint-disable-next-line rulesdir/no-multiple-api-calls -- the spy only captures the one REJECT_EXPENSE_REPORT write so the test can inspect it, it never sends a request
            const writeSpy = jest.spyOn(API, 'write').mockImplementation(jest.fn());
            const loadingKey = `${ONYXKEYS.COLLECTION.RAM_ONLY_REPORT_LOADING_STATE}${expenseReport.reportID}` as const;
            const additionalOnyxData = {
                optimisticData: [{onyxMethod: Onyx.METHOD.MERGE, key: loadingKey, value: {isActionLoading: true}}],
                successData: [{onyxMethod: Onyx.METHOD.MERGE, key: loadingKey, value: {isActionLoading: false}}],
                failureData: [{onyxMethod: Onyx.METHOD.MERGE, key: loadingKey, value: {isActionLoading: false}}],
            };

            // When the report is rejected with that data
            rejectExpenseReport(
                expenseReport,
                SUBMITTER_ACCOUNT_ID,
                comment,
                TEST_USER_ACCOUNT_ID,
                CURRENT_USER_DISPLAY_NAME,
                CURRENT_USER_AVATAR,
                false,
                undefined,
                undefined,
                additionalOnyxData,
            );
            await waitForBatchedUpdates();

            // Then the request carries the extra updates next to its own, so the server's answer for this report settles them
            expect(writeSpy).toHaveBeenCalledWith(
                WRITE_COMMANDS.REJECT_EXPENSE_REPORT,
                expect.anything(),
                expect.objectContaining({
                    optimisticData: expect.arrayContaining([...additionalOnyxData.optimisticData, expect.objectContaining({key: `${ONYXKEYS.COLLECTION.REPORT}${expenseReport.reportID}`})]),
                    successData: expect.arrayContaining(additionalOnyxData.successData),
                    failureData: expect.arrayContaining(additionalOnyxData.failureData),
                }),
            );
            writeSpy.mockRestore();
        });

        it('should optimistically update the report when rejecting to submitter', async () => {
            rejectExpenseReport(expenseReport, SUBMITTER_ACCOUNT_ID, comment, TEST_USER_ACCOUNT_ID, CURRENT_USER_DISPLAY_NAME, CURRENT_USER_AVATAR, false, undefined, undefined);
            await waitForBatchedUpdates();

            const updatedReport = await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT}${expenseReport.reportID}`);
            expect(updatedReport?.managerID).toBe(SUBMITTER_ACCOUNT_ID);
            expect(updatedReport?.stateNum).toBe(CONST.REPORT.STATE_NUM.OPEN);
            expect(updatedReport?.statusNum).toBe(CONST.REPORT.STATUS_NUM.OPEN);
        });

        it('should optimistically update the report when rejecting to a previous approver', async () => {
            rejectExpenseReport(expenseReport, APPROVER_ACCOUNT_ID, comment, TEST_USER_ACCOUNT_ID, CURRENT_USER_DISPLAY_NAME, CURRENT_USER_AVATAR, false, undefined, undefined);
            await waitForBatchedUpdates();

            const updatedReport = await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT}${expenseReport.reportID}`);
            expect(updatedReport?.managerID).toBe(APPROVER_ACCOUNT_ID);
            expect(updatedReport?.stateNum).toBe(CONST.REPORT.STATE_NUM.SUBMITTED);
            expect(updatedReport?.statusNum).toBe(CONST.REPORT.STATUS_NUM.SUBMITTED);
        });

        it('should create optimistic report actions with passed user details', async () => {
            rejectExpenseReport(expenseReport, SUBMITTER_ACCOUNT_ID, comment, TEST_USER_ACCOUNT_ID, CURRENT_USER_DISPLAY_NAME, CURRENT_USER_AVATAR, false, undefined, undefined);
            await waitForBatchedUpdates();

            const reportActions = await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${expenseReport.reportID}`);
            const actions = Object.values(reportActions ?? {});

            const rejectAction = actions.find((action) => action?.actionName === CONST.REPORT.ACTIONS.TYPE.REJECTED_TO_SUBMITTER);
            expect(rejectAction).toBeDefined();
            expect(rejectAction?.actorAccountID).toBe(TEST_USER_ACCOUNT_ID);
            expect(rejectAction?.person?.[0]?.text).toBe(CURRENT_USER_DISPLAY_NAME);
            expect(rejectAction?.avatar).toBe(CURRENT_USER_AVATAR);

            const commentAction = actions.find((action) => action?.actionName === CONST.REPORT.ACTIONS.TYPE.ADD_COMMENT);
            expect(commentAction).toBeDefined();
            expect(commentAction?.actorAccountID).toBe(TEST_USER_ACCOUNT_ID);
            expect(commentAction?.person?.[0]?.text).toBe(CURRENT_USER_DISPLAY_NAME);
            expect(commentAction?.avatar).toBe(CURRENT_USER_AVATAR);
        });

        it('deletes a bill optimistically, clears its actions on success, and restores it on failure when rejecting to the start', async () => {
            // Given a submitted bill that the approver rejects back to the invoice sender
            const vendorAccountID = 5;
            const billReport: Report = {...expenseReport, type: CONST.REPORT.TYPE.BILL, billSenderAccountID: vendorAccountID};
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${billReport.reportID}`, billReport);
            await waitForBatchedUpdates();
            // eslint-disable-next-line rulesdir/no-multiple-api-calls -- Spies on API.write to verify the optimistic, success, and failure Onyx payloads
            const writeSpy = jest.spyOn(API, 'write').mockImplementation(jest.fn());

            // When rejectExpenseReport runs targeting the invoice sender
            rejectExpenseReport(billReport, vendorAccountID, comment, TEST_USER_ACCOUNT_ID, CURRENT_USER_DISPLAY_NAME, CURRENT_USER_AVATAR, false, undefined, undefined);
            await waitForBatchedUpdates();

            // Then the bill is deleted optimistically, success cleans up actions without resurrecting the report, and failure restores the bill with an error
            expect(writeSpy).toHaveBeenCalledWith(
                WRITE_COMMANDS.REJECT_EXPENSE_REPORT,
                expect.objectContaining({
                    reportID: billReport.reportID,
                    targetAccountID: vendorAccountID,
                }),
                expect.objectContaining({
                    optimisticData: [
                        expect.objectContaining({
                            onyxMethod: Onyx.METHOD.SET,
                            key: `${ONYXKEYS.COLLECTION.REPORT}${billReport.reportID}`,
                            value: null,
                        }),
                    ],
                    successData: [
                        expect.objectContaining({
                            onyxMethod: Onyx.METHOD.SET,
                            key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${billReport.reportID}`,
                            value: null,
                        }),
                    ],
                    failureData: [
                        expect.objectContaining({
                            onyxMethod: Onyx.METHOD.SET,
                            key: `${ONYXKEYS.COLLECTION.REPORT}${billReport.reportID}`,
                            value: expect.objectContaining({
                                reportID: billReport.reportID,
                                errors: expect.any(Object),
                            }),
                        }),
                    ],
                }),
            );
            writeSpy.mockRestore();
        });

        it('keeps a bill submitted with its receiver as the manager when rejecting to the bill receiver', async () => {
            // Given a submitted bill whose receiver was its last approver
            const billReport: Report = {...expenseReport, type: CONST.REPORT.TYPE.BILL, billSenderAccountID: 5};
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${billReport.reportID}`, billReport);
            await waitForBatchedUpdates();

            // When rejectExpenseReport runs targeting the bill receiver
            rejectExpenseReport(billReport, SUBMITTER_ACCOUNT_ID, comment, TEST_USER_ACCOUNT_ID, CURRENT_USER_DISPLAY_NAME, CURRENT_USER_AVATAR, false, undefined, undefined);
            await waitForBatchedUpdates();

            // Then the bill stays submitted and moves to its receiver, because only the invoice sender target deletes it
            const updatedBill = await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT}${billReport.reportID}`);
            expect(updatedBill?.managerID).toBe(SUBMITTER_ACCOUNT_ID);
            expect(updatedBill?.stateNum).toBe(CONST.REPORT.STATE_NUM.SUBMITTED);
        });

        it.each([CONST.REPORT.STATUS_NUM.SUBMITTED, CONST.REPORT.STATUS_NUM.CLOSED])('keeps a bill submitted with status %s when rejecting to a previous approver', async (statusNum) => {
            // Given a submitted bill, which can have a closed status after a canceled payment
            const billReport: Report = {...expenseReport, type: CONST.REPORT.TYPE.BILL, statusNum};
            const previousApproverID = 4;
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${billReport.reportID}`, billReport);
            await waitForBatchedUpdates();

            // When rejectExpenseReport runs targeting the previous approver
            rejectExpenseReport(billReport, previousApproverID, comment, TEST_USER_ACCOUNT_ID, CURRENT_USER_DISPLAY_NAME, CURRENT_USER_AVATAR, false, undefined, undefined);
            await waitForBatchedUpdates();

            // Then the bill keeps its state and status and moves to the previous approver
            const updatedBill = await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT}${billReport.reportID}`);
            expect(updatedBill?.managerID).toBe(previousApproverID);
            expect(updatedBill?.stateNum).toBe(CONST.REPORT.STATE_NUM.SUBMITTED);
            expect(updatedBill?.statusNum).toBe(statusNum);
        });
    });

    describe('markRejectViolationAsResolved', () => {
        let transaction: OnyxEntry<Transaction>;
        let iouReport: OnyxEntry<Report>;

        const rejectViolations = [
            {
                name: CONST.VIOLATIONS.AUTO_REPORTED_REJECTED_EXPENSE,
                type: CONST.VIOLATION_TYPES.WARNING,
                data: {comment: 'Test reject reason'},
            },
        ];

        beforeEach(async () => {
            transaction = createRandomTransaction(1);
            iouReport = createRandomReport(1, undefined);

            await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION}${transaction?.transactionID}`, transaction);
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${iouReport?.reportID}`, iouReport);
            await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}${transaction?.transactionID}`, rejectViolations);
            await waitForBatchedUpdates();
        });

        afterEach(async () => {
            await Onyx.clear();
            jest.clearAllMocks();
        });

        it('should remove AUTO_REPORTED_REJECTED_EXPENSE violation when online', async () => {
            // When: Mark violation as resolved while online
            if (!transaction?.transactionID || !iouReport?.reportID) {
                throw new Error('Required transaction or report data is missing');
            }
            markRejectViolationAsResolved(transaction.transactionID, false, rejectViolations, iouReport.reportID, undefined);
            await waitForBatchedUpdates();

            // Then: Verify violation is removed
            const violations = await getOnyxValue(`${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}${transaction?.transactionID}`);
            expect(violations).not.toEqual(
                expect.arrayContaining([
                    expect.objectContaining({
                        name: CONST.VIOLATIONS.AUTO_REPORTED_REJECTED_EXPENSE,
                    }),
                ]),
            );
        });

        it('should remove AUTO_REPORTED_REJECTED_EXPENSE violation when offline', async () => {
            // When: Mark violation as resolved while offline
            if (!transaction?.transactionID || !iouReport?.reportID) {
                throw new Error('Required transaction or report data is missing');
            }
            markRejectViolationAsResolved(transaction.transactionID, true, rejectViolations, iouReport.reportID, undefined);
            await waitForBatchedUpdates();

            // Then: Verify violation is removed
            const violations = await getOnyxValue(`${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}${transaction?.transactionID}`);
            expect(violations).not.toEqual(
                expect.arrayContaining([
                    expect.objectContaining({
                        name: CONST.VIOLATIONS.AUTO_REPORTED_REJECTED_EXPENSE,
                    }),
                ]),
            );
        });

        it('should call API.write with MARK_TRANSACTION_VIOLATION_AS_RESOLVED command', async () => {
            // eslint-disable-next-line rulesdir/no-multiple-api-calls
            const writeSpy = jest.spyOn(API, 'write').mockImplementation(jest.fn());

            if (!transaction?.transactionID || !iouReport?.reportID) {
                throw new Error('Required transaction or report data is missing');
            }

            // When: Mark violation as resolved
            markRejectViolationAsResolved(transaction.transactionID, false, rejectViolations, iouReport.reportID, undefined);
            await waitForBatchedUpdates();

            // Then: API.write should be called with the correct command and transactionID
            expect(writeSpy).toHaveBeenCalledWith(
                WRITE_COMMANDS.MARK_TRANSACTION_VIOLATION_AS_RESOLVED,
                expect.objectContaining({
                    transactionID: transaction.transactionID,
                }),
                expect.anything(),
            );
            writeSpy.mockRestore();
        });

        it('should call notifyNewAction after resolving the violation', async () => {
            const {notifyNewAction} = require('@src/libs/actions/Report/reportActionSubscribers');

            if (!transaction?.transactionID || !iouReport?.reportID) {
                throw new Error('Required transaction or report data is missing');
            }

            // When: Mark violation as resolved while online
            markRejectViolationAsResolved(transaction.transactionID, false, rejectViolations, iouReport.reportID, undefined);
            await waitForBatchedUpdates();

            // Then: notifyNewAction should be called
            expect(notifyNewAction).toHaveBeenCalled();
        });

        it('should not make API call or notify when reportID is undefined', async () => {
            // eslint-disable-next-line rulesdir/no-multiple-api-calls
            const writeSpy = jest.spyOn(API, 'write').mockImplementation(jest.fn());

            const {notifyNewAction} = require('@src/libs/actions/Report/reportActionSubscribers');

            if (!transaction?.transactionID) {
                throw new Error('Required transaction data is missing');
            }

            // When: Mark violation as resolved without reportID
            markRejectViolationAsResolved(transaction.transactionID, false, rejectViolations, undefined, undefined);
            await waitForBatchedUpdates();

            // Then: API.write should not be called
            expect(writeSpy).not.toHaveBeenCalled();

            // Then: notifyNewAction should not be called
            expect(notifyNewAction).not.toHaveBeenCalled();

            writeSpy.mockRestore();
        });

        it('uses the passed transactionViolations parameter instead of the global Onyx collection', async () => {
            // eslint-disable-next-line rulesdir/no-multiple-api-calls
            const writeSpy = jest.spyOn(API, 'write').mockImplementation(jest.fn());

            if (!transaction?.transactionID || !iouReport?.reportID) {
                throw new Error('Required transaction or report data is missing');
            }

            // Given: Onyx holds an empty violation set, different from what is passed in,
            // to prove the function relies on the parameter and not the global collection.
            await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}${transaction.transactionID}`, []);
            await waitForBatchedUpdates();

            const passedViolations = [
                {name: CONST.VIOLATIONS.AUTO_REPORTED_REJECTED_EXPENSE, type: CONST.VIOLATION_TYPES.WARNING, data: {comment: 'Test reject reason'}},
                {name: CONST.VIOLATIONS.MISSING_CATEGORY, type: CONST.VIOLATION_TYPES.VIOLATION},
            ];

            // When: Mark violation as resolved with the passed violations
            markRejectViolationAsResolved(transaction.transactionID, false, passedViolations, iouReport.reportID, undefined);
            await waitForBatchedUpdates();

            // Then: the optimistic update removes only AUTO_REPORTED_REJECTED_EXPENSE and keeps the other
            // violation from the parameter — proving the parameter (not the empty Onyx value) was used.
            expect(writeSpy).toHaveBeenCalledWith(
                WRITE_COMMANDS.MARK_TRANSACTION_VIOLATION_AS_RESOLVED,
                expect.anything(),
                expect.objectContaining({
                    optimisticData: expect.arrayContaining([
                        expect.objectContaining({
                            key: `${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}${transaction.transactionID}`,
                            value: [{name: CONST.VIOLATIONS.MISSING_CATEGORY, type: CONST.VIOLATION_TYPES.VIOLATION}],
                        }),
                    ]),
                }),
            );

            writeSpy.mockRestore();
        });

        describe('when the resolved report is a transaction thread', () => {
            const threadReportID = '2';
            let iouAction: ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.IOU>;
            let secondIOUAction: ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.IOU>;

            beforeEach(async () => {
                if (!transaction?.transactionID || !iouReport?.reportID) {
                    throw new Error('Required transaction or report data is missing');
                }
                iouAction = createMock<ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.IOU>>({
                    reportActionID: '10',
                    actionName: CONST.REPORT.ACTIONS.TYPE.IOU,
                    childReportID: threadReportID,
                    message: [{type: 'COMMENT', html: 'USD 1.00 expense', text: 'USD 1.00 expense'}],
                    originalMessage: {
                        IOUTransactionID: transaction.transactionID,
                        IOUReportID: iouReport.reportID,
                        type: CONST.IOU.REPORT_ACTION_TYPE.CREATE,
                        amount: 100,
                        currency: CONST.CURRENCY.USD,
                    },
                });
                secondIOUAction = createMock<ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.IOU>>({
                    reportActionID: '11',
                    actionName: CONST.REPORT.ACTIONS.TYPE.IOU,
                    childReportID: '3',
                    message: [{type: 'COMMENT', html: 'USD 2.00 expense', text: 'USD 2.00 expense'}],
                    originalMessage: {
                        IOUTransactionID: 'other-transaction',
                        IOUReportID: iouReport.reportID,
                        type: CONST.IOU.REPORT_ACTION_TYPE.CREATE,
                        amount: 200,
                        currency: CONST.CURRENCY.USD,
                    },
                });
                const threadReport: Report = {...createRandomReport(Number(threadReportID), undefined), parentReportID: iouReport.reportID, parentReportActionID: iouAction.reportActionID};

                // The shared fixture has no report type, and only IOU, expense and invoice reports can be one-transaction reports
                await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${iouReport.reportID}`, {type: CONST.REPORT.TYPE.IOU});
                await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${threadReport.reportID}`, threadReport);
                await waitForBatchedUpdates();
            });

            it('should notify the parent report when the passed parent report actions show the thread is its only expense', async () => {
                // eslint-disable-next-line rulesdir/no-multiple-api-calls
                const writeSpy = jest.spyOn(API, 'write').mockImplementation(jest.fn());
                const {notifyNewAction} = require('@src/libs/actions/Report/reportActionSubscribers');

                if (!transaction?.transactionID || !iouReport?.reportID) {
                    throw new Error('Required transaction or report data is missing');
                }

                // Given the parent's actions hold a single IOU action whose child is the thread
                const parentReportActions = {[iouAction.reportActionID]: iouAction};

                // When marking the violation as resolved from the thread
                markRejectViolationAsResolved(transaction.transactionID, false, rejectViolations, threadReportID, parentReportActions);
                await waitForBatchedUpdates();

                // Then the new action is announced on the one-transaction parent, which is the report the user is looking at
                expect(notifyNewAction).toHaveBeenCalledWith(iouReport.reportID, undefined, true);
                writeSpy.mockRestore();
            });

            it('should notify the thread itself when the passed parent report actions hold more than one expense', async () => {
                // eslint-disable-next-line rulesdir/no-multiple-api-calls
                const writeSpy = jest.spyOn(API, 'write').mockImplementation(jest.fn());
                const {notifyNewAction} = require('@src/libs/actions/Report/reportActionSubscribers');

                if (!transaction?.transactionID) {
                    throw new Error('Required transaction data is missing');
                }

                // Given the parent's actions hold two expenses, so it is not a one-transaction report
                const parentReportActions = {[iouAction.reportActionID]: iouAction, [secondIOUAction.reportActionID]: secondIOUAction};

                // When marking the violation as resolved from the thread
                markRejectViolationAsResolved(transaction.transactionID, false, rejectViolations, threadReportID, parentReportActions);
                await waitForBatchedUpdates();

                // Then the new action is announced on the thread, because the parent still shows the full expense list
                expect(notifyNewAction).toHaveBeenCalledWith(threadReportID, undefined, true);
                writeSpy.mockRestore();
            });
        });

        it('indexes report actions once per report during bulk reject from Search', async () => {
            const bulkPolicy: Policy = {
                ...createRandomPolicy(99),
                autoReporting: true,
                autoReportingFrequency: CONST.POLICY.AUTO_REPORTING_FREQUENCIES.WEEKLY,
            };
            const bulkChatReport: Report = {
                ...createRandomReport(901, CONST.REPORT.CHAT_TYPE.POLICY_EXPENSE_CHAT),
                policyID: bulkPolicy.id,
                type: CONST.REPORT.TYPE.CHAT,
            };
            const bulkExpenseReport: Report = {
                ...createRandomReport(902, undefined),
                type: CONST.REPORT.TYPE.EXPENSE,
                chatReportID: bulkChatReport.reportID,
                policyID: bulkPolicy.id,
                ownerAccountID: 1,
                managerID: 2,
                transactionCount: 3,
            };
            const txList = ['bulkRejTx1', 'bulkRejTx2', 'bulkRejTx3'].map((id, idx) => ({
                ...createRandomTransaction(910 + idx),
                transactionID: id,
                reportID: bulkExpenseReport.reportID,
                amount: 1000,
                currency: 'USD',
            }));
            const reportActions: Record<string, ReportAction> = {};
            const allTransactions: OnyxCollection<Transaction> = {};
            const reportTransactionsCollection: Record<string, Transaction> = {};
            for (const tx of txList) {
                allTransactions[`${ONYXKEYS.COLLECTION.TRANSACTION}${tx.transactionID}`] = tx;
                reportTransactionsCollection[`${ONYXKEYS.COLLECTION.TRANSACTION}${tx.transactionID}`] = tx;
                const action = buildOptimisticIOUReportAction({
                    type: CONST.IOU.REPORT_ACTION_TYPE.CREATE,
                    amount: tx.amount,
                    currency: tx.currency,
                    comment: '',
                    participants: [],
                    transactionID: tx.transactionID,
                    iouReportID: bulkExpenseReport.reportID,
                    getCurrencyDecimals: getCurrencyDecimalsLocal,
                });
                action.childReportID = `thread_${tx.transactionID}`;
                reportActions[action.reportActionID] = action;
            }

            await Onyx.multiSet({
                [`${ONYXKEYS.COLLECTION.POLICY}${bulkPolicy.id}`]: bulkPolicy,
                [`${ONYXKEYS.COLLECTION.REPORT}${bulkChatReport.reportID}`]: bulkChatReport,
                [`${ONYXKEYS.COLLECTION.REPORT}${bulkExpenseReport.reportID}`]: bulkExpenseReport,
                [`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${bulkExpenseReport.reportID}`]: reportActions,
                ...allTransactions,
            });
            await waitForBatchedUpdates();

            const storedReportActions = getAllReportActions(bulkExpenseReport.reportID);
            // eslint-disable-next-line rulesdir/no-multiple-api-calls
            const writeSpy = jest.spyOn(API, 'write').mockImplementation(jest.fn());
            const valuesSpy = jest.spyOn(Object, 'values');
            try {
                rejectMoneyRequestsOnSearch({
                    hash: 777,
                    selectedTransactions: {
                        bulkRejTx1: {reportID: bulkExpenseReport.reportID},
                        bulkRejTx2: {reportID: bulkExpenseReport.reportID},
                        bulkRejTx3: {reportID: bulkExpenseReport.reportID},
                    },
                    comment: 'bulk reject test',
                    allPolicies: {[`${ONYXKEYS.COLLECTION.POLICY}${bulkPolicy.id}`]: bulkPolicy},
                    allReports: {
                        [`${ONYXKEYS.COLLECTION.REPORT}${bulkChatReport.reportID}`]: bulkChatReport,
                        [`${ONYXKEYS.COLLECTION.REPORT}${bulkExpenseReport.reportID}`]: bulkExpenseReport,
                    },
                    allReportNameValuePairs: {},
                    currentUserAccountIDParam: 2,
                    currentUserLogin: 'manager@email.com',
                    isASAPSubmitBetaEnabled: false,
                    delegateAccountID: undefined,
                    getCurrencyDecimals: getCurrencyDecimalsLocal,
                    allReportsTransactionsAndViolations: {
                        [bulkExpenseReport.reportID]: {transactions: reportTransactionsCollection, violations: {}},
                    },
                    allTransactions,
                    rules: undefined,
                    personalDetailsByLogins: {},
                });

                const scansForReport = valuesSpy.mock.calls.filter(([arg]) => arg === storedReportActions).length;
                expect(scansForReport).toBe(1);
                expect(writeSpy).toHaveBeenCalledWith(WRITE_COMMANDS.REJECT_MONEY_REQUEST_IN_BULK, expect.objectContaining({reportID: bulkExpenseReport.reportID}), expect.anything());
            } finally {
                valuesSpy.mockRestore();
                writeSpy.mockRestore();
            }
        });
    });
});
