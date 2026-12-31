/* eslint-disable @typescript-eslint/no-unsafe-assignment */
import type {RenderAPI} from '@testing-library/react-native';

import type {PersonalDetailsByLogin} from '@components/PersonalDetailsByLoginProvider';

import {bulkDuplicateExpenses, bulkDuplicateReports, duplicateExpenseTransaction, duplicateReport, mergeDuplicates, resolveDuplicates} from '@libs/actions/IOU/Duplicate';
import type {BulkDuplicateReportsParams, DuplicateReportParams} from '@libs/actions/IOU/Duplicate';
import {getReportPreviewReportAction} from '@libs/actions/IOU/MoneyRequestBuilder';
import signalExpenseAddedGrowl from '@libs/actions/IOU/signalExpenseAddedGrowl';
import initOnyxDerivedValues from '@libs/actions/OnyxDerived';
import {addComment, openReport} from '@libs/actions/Report';
import {WRITE_COMMANDS} from '@libs/API/types';
import DateUtils from '@libs/DateUtils';
import isSearchTopmostFullScreenRoute from '@libs/Navigation/helpers/isSearchTopmostFullScreenRoute';
import Navigation from '@libs/Navigation/Navigation';
import {getOriginalMessage, getReportAction} from '@libs/ReportActionsUtils';
import {buildOptimisticIOUReport, buildOptimisticIOUReportAction, buildTransactionThread} from '@libs/ReportUtils';
import {toIndexMap} from '@libs/RuleUtils';
import {buildOptimisticTransaction, isTimeRequest} from '@libs/TransactionUtils';
import type {MergeDuplicatesTransactionParams} from '@libs/TransactionUtils/duplicates';

import CONST from '@src/CONST';
import IntlStore from '@src/languages/IntlStore';
import OnyxUpdateManager from '@src/libs/actions/OnyxUpdateManager';
import * as API from '@src/libs/API';
import ONYXKEYS from '@src/ONYXKEYS';
import type {OriginalMessageIOU, Policy, PolicyTagLists, RecentWaypoint, Report, ReportActions, Rule} from '@src/types/onyx';
import type {Attendee} from '@src/types/onyx/IOU';
import type ReportAction from '@src/types/onyx/ReportAction';
import type {ReportActionsCollectionDataSet} from '@src/types/onyx/ReportAction';
import type Transaction from '@src/types/onyx/Transaction';
import type {TransactionCollectionDataSet, TransactionCustomUnit} from '@src/types/onyx/Transaction';

import type {OnyxCollection, OnyxEntry, OnyxInputValue} from 'react-native-onyx';

import Onyx from 'react-native-onyx';

import createRandomPolicy from '../../utils/collections/policies';
import createRandomPolicyCategories from '../../utils/collections/policyCategory';
import createRandomReportAction from '../../utils/collections/reportActions';
import {createRandomReport} from '../../utils/collections/reports';
import createRandomTransaction from '../../utils/collections/transaction';
import createMock from '../../utils/createMock';
import getOnyxValue from '../../utils/getOnyxValue';
import initCurrencyListContext from '../../utils/initCurrencyListContext';
import {formatPhoneNumber, getCurrencyDecimalsLocal, getGlobalFetchMock, getOnyxData, getRequiredWriteCall, translateLocal} from '../../utils/TestHelper';
import {isObject} from '../../utils/typeGuards';
import waitForBatchedUpdates from '../../utils/waitForBatchedUpdates';

jest.mock('@libs/actions/IOU/signalExpenseAddedGrowl', () => jest.fn());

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
        getCurrentRoute: jest.fn(),
    },
}));

jest.mock('@react-navigation/native');

jest.mock('@libs/Navigation/helpers/isSearchTopmostFullScreenRoute', () => jest.fn());

const RORY_EMAIL = 'rory@expensifail.com';
const RORY_ACCOUNT_ID = 3;
// Mirrors the PERSONAL_DETAILS_LIST seeded in Onyx, keyed by login the way PersonalDetailsByLoginProvider builds it
const RORY_PERSONAL_DETAILS_BY_LOGINS: PersonalDetailsByLogin = {
    [RORY_EMAIL]: {accountID: RORY_ACCOUNT_ID, login: RORY_EMAIL},
};

type WriteMockCall = [string, Record<PropertyKey, unknown>, unknown?];

const isWriteMockCallForCommand =
    (command: string) =>
    (call: unknown[]): call is WriteMockCall =>
        call.at(0) === command && isObject(call.at(1));

OnyxUpdateManager();
type OptimisticUpdates = Parameters<typeof Onyx.update>[0] | undefined;

/** Applies a write's optimistic data, so assertions can read the result back out of Onyx. */
function applyOptimisticUpdates(updates: OptimisticUpdates) {
    if (!updates) {
        return;
    }
    for (const update of updates) {
        if (update.onyxMethod === Onyx.METHOD.MERGE) {
            Onyx.merge(update.key, update.value);
        } else if (update.onyxMethod === Onyx.METHOD.SET) {
            Onyx.set(update.key, update.value);
        }
    }
}

/**
 * The merge/resolve actions receive the reviewed fields together with the kept and discarded transaction objects, but
 * only `transactionID`/`transactionIDList` are sent to the API. This derives the expected API payload from the local
 * params so assertions don't expect the full transaction objects on the wire.
 */
function toExpectedDuplicateApiParams(params: MergeDuplicatesTransactionParams) {
    const {transaction, transactionList, ...apiParams} = params;
    return {
        ...apiParams,
        transactionID: transaction?.transactionID,
        transactionIDList: transactionList.map((txn) => txn.transactionID),
    };
}

/** Arguments of an `API.write` call, declared here because `no-multiple-api-calls` counts `API` tokens per function body */
type ApiWriteCall = Parameters<typeof API.write>;

/**
 * Spies on both API write entry points and funnels their calls into `sink`. Both are needed: the migrated
 * expense creations go out through `writeWhenReady`, while other commands in these flows still use `write`.
 * Split into two functions at module scope because `no-multiple-api-calls` counts `API` tokens per
 * function body.
 */
function spyOnApiWrites(sink: jest.Mock): jest.SpyInstance[] {
    return [spyOnWrite(sink), spyOnWriteWhenReady(sink)];
}

function spyOnWrite(sink: jest.Mock) {
    return jest.spyOn(API, 'write').mockImplementation((command, params, options) => {
        sink(command, params, options);
        applyOptimisticUpdates(options?.optimisticData);
        return Promise.resolve();
    });
}

function spyOnWriteWhenReady(sink: jest.Mock) {
    return jest.spyOn(API, 'writeWhenReady').mockImplementation((command, params, options) => {
        sink(command, params, options);
        applyOptimisticUpdates(options?.optimisticData);
        return Promise.resolve();
    });
}

describe('actions/Duplicate', () => {
    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
        initOnyxDerivedValues();
        IntlStore.load(CONST.LOCALES.EN);
        return waitForBatchedUpdates();
    });

    describe('mergeDuplicates', () => {
        let writeSpy: jest.Mock<void, ApiWriteCall>;
        let apiSpies: jest.SpyInstance[];
        let currencyListProvider: RenderAPI;

        beforeEach(async () => {
            jest.clearAllMocks();
            global.fetch = getGlobalFetchMock();

            writeSpy = jest.fn();
            apiSpies = spyOnApiWrites(writeSpy);
            await Onyx.clear();
            currencyListProvider = await initCurrencyListContext({
                keys: ONYXKEYS,
                initialKeyStates: {
                    [ONYXKEYS.SESSION]: {accountID: RORY_ACCOUNT_ID, email: RORY_EMAIL},
                    [ONYXKEYS.PERSONAL_DETAILS_LIST]: {[RORY_ACCOUNT_ID]: {accountID: RORY_ACCOUNT_ID, login: RORY_EMAIL}},
                },
            });
        });

        afterEach(() => {
            currencyListProvider.unmount();
            for (const spy of apiSpies) {
                spy.mockRestore();
            }
        });

        const createMockTransaction = (id: string, reportID: string, amount = 100): Transaction => ({
            ...createRandomTransaction(Number(id)),
            transactionID: id,
            reportID,
            amount,
            created: '2024-01-01 12:00:00',
            currency: 'EUR',
            merchant: 'Test Merchant',
            modifiedMerchant: 'Updated Merchant',
            comment: {comment: 'Updated comment'},
            category: 'Travel',
            tag: 'UpdatedProject',
            billable: true,
            reimbursable: false,
        });

        const createMockReport = (reportID: string, total = 300): Report => ({
            ...createRandomReport(Number(reportID), undefined),
            reportID,
            type: CONST.REPORT.TYPE.EXPENSE,
            total,
        });

        const createMockViolations = () => [
            {name: CONST.VIOLATIONS.DUPLICATED_TRANSACTION, type: CONST.VIOLATION_TYPES.VIOLATION},
            {name: CONST.VIOLATIONS.MISSING_CATEGORY, type: CONST.VIOLATION_TYPES.VIOLATION},
        ];

        const createMockIouAction = (transactionID: string, reportActionID: string, childReportID: string, reportID?: string): ReportAction => ({
            reportActionID,
            actionName: CONST.REPORT.ACTIONS.TYPE.IOU,
            created: '2024-01-01 12:00:00',
            reportID,
            originalMessage: createMock<OriginalMessageIOU>({
                IOUTransactionID: transactionID,
                type: CONST.IOU.REPORT_ACTION_TYPE.CREATE,
            }),
            message: [{type: 'TEXT', text: 'Test IOU message'}],
            childReportID,
        });

        it('should merge duplicate transactions successfully', async () => {
            // Given: Set up test data with main transaction and duplicates
            const reportID = 'report123';
            const mainTransactionID = 'main123';
            const duplicate1ID = 'dup456';
            const duplicate2ID = 'dup789';
            const childReportID = 'child123';

            const mainTransaction = createMockTransaction(mainTransactionID, reportID, 150);
            const duplicateTransaction1 = createMockTransaction(duplicate1ID, reportID, 100);
            const duplicateTransaction2 = createMockTransaction(duplicate2ID, reportID, 50);
            const expenseReport = createMockReport(reportID, 300);

            const mainViolations = createMockViolations();
            const duplicate1Violations = createMockViolations();
            const duplicate2Violations = createMockViolations();

            const iouAction1 = createMockIouAction(duplicate1ID, 'action456', childReportID);
            const iouAction2 = createMockIouAction(duplicate2ID, 'action789', childReportID);

            await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION}${mainTransactionID}`, mainTransaction);
            await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION}${duplicate1ID}`, duplicateTransaction1);
            await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION}${duplicate2ID}`, duplicateTransaction2);
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${reportID}`, expenseReport);
            await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}${mainTransactionID}`, mainViolations);
            await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}${duplicate1ID}`, duplicate1Violations);
            await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}${duplicate2ID}`, duplicate2Violations);
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${reportID}`, {
                action456: iouAction1,
                action789: iouAction2,
            });
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${childReportID}`, {});
            await waitForBatchedUpdates();

            const mergeParams: MergeDuplicatesTransactionParams = {
                transaction: mainTransaction,
                transactionList: [duplicateTransaction1, duplicateTransaction2],
                created: '2024-01-01 12:00:00',
                merchant: 'Updated Merchant',
                amount: 200,
                currency: CONST.CURRENCY.EUR,
                category: 'Travel',
                comment: 'Updated comment',
                billable: true,
                reimbursable: false,
                tag: 'UpdatedProject',
                taxCode: '',
                receiptID: 123,
                reportID,
            };

            // When: Call mergeDuplicates
            mergeDuplicates({
                ...mergeParams,
                currentUserLogin: RORY_EMAIL,
                currentUserAccountID: RORY_ACCOUNT_ID,
                allTransactionViolations: {
                    [`${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}${mainTransactionID}`]: mainViolations,
                    [`${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}${duplicate1ID}`]: duplicate1Violations,
                    [`${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}${duplicate2ID}`]: duplicate2Violations,
                },
                allReportNameValuePairsList: {},
                allReportsList: {
                    [`${ONYXKEYS.COLLECTION.REPORT}${reportID}`]: expenseReport,
                },
                allReportActionsList: {
                    [`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${reportID}`]: {action456: iouAction1, action789: iouAction2},
                    [`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${childReportID}`]: {},
                },
            });
            await waitForBatchedUpdates();

            // Then: Verify main transaction was updated
            const updatedMainTransaction = await getOnyxValue(`${ONYXKEYS.COLLECTION.TRANSACTION}${mainTransactionID}`);
            expect(updatedMainTransaction).toMatchObject({
                billable: true,
                comment: {comment: 'Updated comment'},
                category: 'Travel',
                created: '2024-01-01 12:00:00',
                currency: CONST.CURRENCY.EUR,
                modifiedMerchant: 'Updated Merchant',
                reimbursable: false,
                tag: 'UpdatedProject',
            });

            // Then: Verify duplicate transactions were removed
            const removedDuplicate1 = await getOnyxValue(`${ONYXKEYS.COLLECTION.TRANSACTION}${duplicate1ID}`);
            const removedDuplicate2 = await getOnyxValue(`${ONYXKEYS.COLLECTION.TRANSACTION}${duplicate2ID}`);
            expect(removedDuplicate1).toBeFalsy();
            expect(removedDuplicate2).toBeFalsy();

            // Then: Verify violations were filtered to remove DUPLICATED_TRANSACTION
            const updatedMainViolations = await getOnyxValue(`${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}${mainTransactionID}`);
            const updatedDup1Violations = await getOnyxValue(`${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}${duplicate1ID}`);
            const updatedDup2Violations = await getOnyxValue(`${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}${duplicate2ID}`);

            expect(updatedMainViolations).toEqual([{name: CONST.VIOLATIONS.MISSING_CATEGORY, type: CONST.VIOLATION_TYPES.VIOLATION}]);
            expect(updatedDup1Violations).toEqual([{name: CONST.VIOLATIONS.MISSING_CATEGORY, type: CONST.VIOLATION_TYPES.VIOLATION}]);
            expect(updatedDup2Violations).toEqual([{name: CONST.VIOLATIONS.MISSING_CATEGORY, type: CONST.VIOLATION_TYPES.VIOLATION}]);

            // Then: Verify expense report total was updated
            const updatedReport = await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT}${reportID}`);
            expect(updatedReport?.total).toBe(150); // 300 - 100 - 50 = 150

            // Then: Verify IOU actions were marked as deleted
            const updatedReportActions = await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${reportID}`);
            expect(getOriginalMessage(updatedReportActions?.action456)).toHaveProperty('deleted');
            expect(getOriginalMessage(updatedReportActions?.action789)).toHaveProperty('deleted');

            // Then: Verify API was called with correct parameters
            expect(writeSpy).toHaveBeenCalledWith(
                WRITE_COMMANDS.MERGE_DUPLICATES,
                expect.objectContaining(toExpectedDuplicateApiParams(mergeParams)),
                expect.objectContaining({
                    optimisticData: expect.arrayContaining([]),
                    failureData: expect.arrayContaining([]),
                }),
            );
        });

        it('sets an error on the kept transaction when the merge fails', async () => {
            // Given a kept expense and two duplicates on the same report
            const reportID = 'reportWithFailedMerge';
            const mainTransactionID = 'mainFailed';
            const duplicate1ID = 'dupFailed1';
            const duplicate2ID = 'dupFailed2';
            const mainTransaction = createMockTransaction(mainTransactionID, reportID, 150);
            const duplicateTransaction1 = createMockTransaction(duplicate1ID, reportID, 100);
            const duplicateTransaction2 = createMockTransaction(duplicate2ID, reportID, 50);
            const ERROR_TIMESTAMP = 1700000000000000;
            const microsecondsSpy = jest.spyOn(DateUtils, 'getMicroseconds').mockReturnValue(ERROR_TIMESTAMP);

            // When the merge is sent
            mergeDuplicates({
                transaction: mainTransaction,
                transactionList: [duplicateTransaction1, duplicateTransaction2],
                created: '2024-01-01 12:00:00',
                merchant: 'Updated Merchant',
                amount: 200,
                currency: CONST.CURRENCY.EUR,
                category: 'Travel',
                comment: 'Updated comment',
                billable: true,
                reimbursable: false,
                tag: 'UpdatedProject',
                taxCode: '',
                receiptID: 123,
                reportID,
                currentUserLogin: RORY_EMAIL,
                currentUserAccountID: RORY_ACCOUNT_ID,
                allTransactionViolations: {},
                allReportNameValuePairsList: {},
                allReportsList: {[`${ONYXKEYS.COLLECTION.REPORT}${reportID}`]: createMockReport(reportID, 300)},
                allReportActionsList: {},
            });
            await waitForBatchedUpdates();

            microsecondsSpy.mockRestore();

            // Then the kept expense gets an error, because the review screen has already closed and nothing else would show the failure
            expect(writeSpy).toHaveBeenCalledWith(
                WRITE_COMMANDS.MERGE_DUPLICATES,
                expect.anything(),
                expect.objectContaining({
                    failureData: expect.arrayContaining([
                        expect.objectContaining({
                            key: `${ONYXKEYS.COLLECTION.TRANSACTION}${mainTransactionID}`,
                            value: {errors: {[ERROR_TIMESTAMP]: translateLocal('iou.error.genericMergeDuplicatesFailureMessage')}},
                        }),
                    ]),
                }),
            );
        });

        it('clears the error from an earlier failed merge when the merge is sent again', async () => {
            // Given a kept expense with an error from an earlier failed merge and a receipt upload error
            const reportID = 'reportWithRetriedMerge';
            const mainTransactionID = 'mainRetried';
            const duplicateID = 'dupRetried';
            const EARLIER_ERROR_TIMESTAMP = 1700000000000000;
            const RECEIPT_ERROR_TIMESTAMP = 1700000000000001;
            const receiptError = translateLocal('iou.error.receiptFailureMessageShort');
            const mainTransaction = {
                ...createMockTransaction(mainTransactionID, reportID, 150),
                errors: {
                    [EARLIER_ERROR_TIMESTAMP]: translateLocal('iou.error.genericMergeDuplicatesFailureMessage'),
                    [RECEIPT_ERROR_TIMESTAMP]: receiptError,
                },
            };
            const duplicateTransaction = createMockTransaction(duplicateID, reportID, 100);
            await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION}${mainTransactionID}`, mainTransaction);
            await waitForBatchedUpdates();

            // When the user merges again
            mergeDuplicates({
                transaction: mainTransaction,
                transactionList: [duplicateTransaction],
                created: '2024-01-01 12:00:00',
                merchant: 'Updated Merchant',
                amount: 150,
                currency: CONST.CURRENCY.EUR,
                category: 'Travel',
                comment: 'Updated comment',
                billable: true,
                reimbursable: false,
                tag: 'UpdatedProject',
                taxCode: '',
                receiptID: 123,
                reportID,
                currentUserLogin: RORY_EMAIL,
                currentUserAccountID: RORY_ACCOUNT_ID,
                allTransactionViolations: {},
                allReportNameValuePairsList: {},
                allReportsList: {[`${ONYXKEYS.COLLECTION.REPORT}${reportID}`]: createMockReport(reportID, 250)},
                allReportActionsList: {},
            });
            await waitForBatchedUpdates();

            // Then only the merge error is cleared, because the server never clears it and the merge doesn't fix the receipt
            const keptTransaction = await getOnyxValue(`${ONYXKEYS.COLLECTION.TRANSACTION}${mainTransactionID}`);
            expect(keptTransaction?.errors).toEqual({[RECEIPT_ERROR_TIMESTAMP]: receiptError});
        });

        it('shows one merge error when the merge fails again', async () => {
            // Given a kept expense that still shows the error from an earlier failed merge
            const reportID = 'reportWithSecondFailedMerge';
            const mainTransactionID = 'mainFailedTwice';
            const duplicateID = 'dupFailedTwice';
            const EARLIER_ERROR_TIMESTAMP = 1700000000000000;
            const mergeFailureMessage = translateLocal('iou.error.genericMergeDuplicatesFailureMessage');
            const mainTransaction = {...createMockTransaction(mainTransactionID, reportID, 150), errors: {[EARLIER_ERROR_TIMESTAMP]: mergeFailureMessage}};
            const duplicateTransaction = createMockTransaction(duplicateID, reportID, 100);
            await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION}${mainTransactionID}`, mainTransaction);
            await waitForBatchedUpdates();

            // When the merge is sent again and fails
            mergeDuplicates({
                transaction: mainTransaction,
                transactionList: [duplicateTransaction],
                created: '2024-01-01 12:00:00',
                merchant: 'Updated Merchant',
                amount: 150,
                currency: CONST.CURRENCY.EUR,
                category: 'Travel',
                comment: 'Updated comment',
                billable: true,
                reimbursable: false,
                tag: 'UpdatedProject',
                taxCode: '',
                receiptID: 123,
                reportID,
                currentUserLogin: RORY_EMAIL,
                currentUserAccountID: RORY_ACCOUNT_ID,
                allTransactionViolations: {},
                allReportNameValuePairsList: {},
                allReportsList: {[`${ONYXKEYS.COLLECTION.REPORT}${reportID}`]: createMockReport(reportID, 250)},
                allReportActionsList: {},
            });
            await waitForBatchedUpdates();
            const [, , onyxData] = writeSpy.mock.calls.at(-1) ?? [];
            await Onyx.update(onyxData?.failureData ?? []);
            await waitForBatchedUpdates();

            // Then the expense shows the merge error once, because the restored copy still carries the earlier one
            const keptTransaction = await getOnyxValue(`${ONYXKEYS.COLLECTION.TRANSACTION}${mainTransactionID}`);
            expect(Object.values(keptTransaction?.errors ?? {})).toEqual([mergeFailureMessage]);
        });

        it('threads allReportActionsList into the transaction-thread cleanup instead of relying on the deprecated report-actions cache', async () => {
            // Given: A duplicate whose transaction thread already has report actions cached in Onyx
            const reportID = 'report456';
            const mainTransactionID = 'main456';
            const duplicate1ID = 'dup999';
            const childReportID = 'child456';

            const mainTransaction = createMockTransaction(mainTransactionID, reportID);
            const duplicateTransaction1 = createMockTransaction(duplicate1ID, reportID, 100);
            const expenseReport = createMockReport(reportID, 200);
            const mainViolations = createMockViolations();
            const duplicate1Violations = createMockViolations();

            const iouAction1 = createMockIouAction(duplicate1ID, 'action789', childReportID);

            // The value already cached via the deprecated Onyx.connect-backed report actions accessor —
            // deliberately different from what's passed via allReportActionsList below.
            const cachedChildReportActions = {staleComment: createMock<ReportAction>({reportActionID: 'staleComment', actionName: CONST.REPORT.ACTIONS.TYPE.ADD_COMMENT})};

            await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION}${mainTransactionID}`, mainTransaction);
            await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION}${duplicate1ID}`, duplicateTransaction1);
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${reportID}`, expenseReport);
            await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}${mainTransactionID}`, mainViolations);
            await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}${duplicate1ID}`, duplicate1Violations);
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${reportID}`, {action789: iouAction1});
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${childReportID}`, cachedChildReportActions);
            await waitForBatchedUpdates();

            // The value explicitly passed in for the child report's actions, distinct from the cached one above.
            const passedInChildReportActions = {freshComment: createMock<ReportAction>({reportActionID: 'freshComment', actionName: CONST.REPORT.ACTIONS.TYPE.ADD_COMMENT})};

            // When: Call mergeDuplicates, passing allReportActionsList with a DIFFERENT value for the child report
            mergeDuplicates({
                transaction: mainTransaction,
                transactionList: [duplicateTransaction1],
                created: '2024-01-01 12:00:00',
                merchant: 'Updated Merchant',
                amount: 200,
                currency: CONST.CURRENCY.EUR,
                category: 'Travel',
                comment: 'Updated comment',
                billable: true,
                reimbursable: false,
                tag: 'UpdatedProject',
                taxCode: '',
                receiptID: 123,
                reportID,
                currentUserLogin: RORY_EMAIL,
                currentUserAccountID: RORY_ACCOUNT_ID,
                allTransactionViolations: {
                    [`${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}${mainTransactionID}`]: mainViolations,
                    [`${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}${duplicate1ID}`]: duplicate1Violations,
                },
                allReportActionsList: {
                    [`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${reportID}`]: {action789: iouAction1},
                    [`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${childReportID}`]: passedInChildReportActions,
                },
                allReportNameValuePairsList: {},
                allReportsList: {
                    [`${ONYXKEYS.COLLECTION.REPORT}${reportID}`]: expenseReport,
                },
            });
            await waitForBatchedUpdates();

            // Then: The rollback data for the transaction thread restores the PASSED-IN actions, not the stale
            // cached ones — proving getCleanUpTransactionThreadReportOnyxData used the explicit allReportActionsList slice.
            expect(writeSpy).toHaveBeenCalledWith(
                WRITE_COMMANDS.MERGE_DUPLICATES,
                expect.anything(),
                expect.objectContaining({
                    failureData: expect.arrayContaining([
                        expect.objectContaining({
                            key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${childReportID}`,
                            value: passedInChildReportActions,
                        }),
                    ]),
                }),
            );
        });

        it('threads allReportsList into the transaction-thread cleanup instead of relying on the deprecated reports cache', async () => {
            // Given: A duplicate whose expense report and transaction thread are already cached in Onyx
            const reportID = 'reportReports';
            const mainTransactionID = 'mainReports';
            const duplicate1ID = 'dupReports';
            const childReportID = 'childReports';

            const mainTransaction = createMockTransaction(mainTransactionID, reportID);
            const duplicateTransaction1 = createMockTransaction(duplicate1ID, reportID, 100);
            const mainViolations = createMockViolations();
            const duplicate1Violations = createMockViolations();

            const iouAction1 = createMockIouAction(duplicate1ID, 'action789', childReportID);

            // The values already cached via the deprecated Onyx.connect-backed reports accessor —
            // deliberately different from what's passed via allReportsList below.
            const cachedExpenseReport = createMockReport(reportID, 500);
            const cachedThreadReport = createMockReport(childReportID, 999);

            await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION}${mainTransactionID}`, mainTransaction);
            await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION}${duplicate1ID}`, duplicateTransaction1);
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${reportID}`, cachedExpenseReport);
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${childReportID}`, cachedThreadReport);
            await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}${mainTransactionID}`, mainViolations);
            await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}${duplicate1ID}`, duplicate1Violations);
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${reportID}`, {action789: iouAction1});
            await waitForBatchedUpdates();

            // The reports explicitly passed in, distinct from the cached ones above.
            const passedExpenseReport = createMockReport(reportID, 200);
            const passedThreadReport = createMockReport(childReportID, 42);

            // When: Call mergeDuplicates, passing allReportsList with DIFFERENT values for the source and child reports
            mergeDuplicates({
                transaction: mainTransaction,
                transactionList: [duplicateTransaction1],
                created: '2024-01-01 12:00:00',
                merchant: 'Updated Merchant',
                amount: 200,
                currency: CONST.CURRENCY.EUR,
                category: 'Travel',
                comment: 'Updated comment',
                billable: true,
                reimbursable: false,
                tag: 'UpdatedProject',
                taxCode: '',
                receiptID: 123,
                reportID,
                currentUserLogin: RORY_EMAIL,
                currentUserAccountID: RORY_ACCOUNT_ID,
                allTransactionViolations: {
                    [`${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}${mainTransactionID}`]: mainViolations,
                    [`${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}${duplicate1ID}`]: duplicate1Violations,
                },
                allReportNameValuePairsList: {},
                allReportsList: {
                    [`${ONYXKEYS.COLLECTION.REPORT}${reportID}`]: passedExpenseReport,
                    [`${ONYXKEYS.COLLECTION.REPORT}${childReportID}`]: passedThreadReport,
                },
                allReportActionsList: {
                    [`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${reportID}`]: {action789: iouAction1},
                    [`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${childReportID}`]: {},
                },
            });
            await waitForBatchedUpdates();

            // Then: The source-report total math and the transaction-thread rollback data use the PASSED-IN reports,
            // not the stale cached ones — proving mergeDuplicates used the explicit allReportsList slice instead of
            // the deprecated reports cache.
            expect(writeSpy).toHaveBeenCalledWith(
                WRITE_COMMANDS.MERGE_DUPLICATES,
                expect.anything(),
                expect.objectContaining({
                    optimisticData: expect.arrayContaining([
                        expect.objectContaining({
                            key: `${ONYXKEYS.COLLECTION.REPORT}${reportID}`,
                            value: expect.objectContaining({total: (passedExpenseReport.total ?? 0) - duplicateTransaction1.amount}),
                        }),
                    ]),
                }),
            );
            expect(writeSpy).toHaveBeenCalledWith(
                WRITE_COMMANDS.MERGE_DUPLICATES,
                expect.anything(),
                expect.objectContaining({
                    failureData: expect.arrayContaining([
                        expect.objectContaining({
                            key: `${ONYXKEYS.COLLECTION.REPORT}${childReportID}`,
                            value: passedThreadReport,
                        }),
                    ]),
                }),
            );
        });

        it('should handle empty duplicate transaction list', async () => {
            // Given: Set up test data with only main transaction
            const reportID = 'report123';
            const mainTransactionID = 'main123';
            const mainTransaction = createMockTransaction(mainTransactionID, reportID);
            const expenseReport = createMockReport(reportID, 150);

            await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION}${mainTransactionID}`, mainTransaction);
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${reportID}`, expenseReport);
            await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}${mainTransactionID}`, []);
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${reportID}`, {});
            await waitForBatchedUpdates();

            const mergeParams: MergeDuplicatesTransactionParams = {
                transaction: mainTransaction,
                transactionList: [],
                created: '2024-01-01 12:00:00',
                merchant: 'Updated Merchant',
                amount: 200,
                currency: CONST.CURRENCY.EUR,
                category: 'Travel',
                comment: 'Updated comment',
                billable: true,
                reimbursable: false,
                tag: 'UpdatedProject',
                receiptID: 123,
                reportID,
            };

            // When: Call mergeDuplicates with empty duplicate list
            mergeDuplicates({
                ...mergeParams,
                currentUserLogin: RORY_EMAIL,
                currentUserAccountID: RORY_ACCOUNT_ID,
                allTransactionViolations: {[`${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}${mainTransactionID}`]: []},
                allReportNameValuePairsList: {},
                allReportsList: {
                    [`${ONYXKEYS.COLLECTION.REPORT}${reportID}`]: expenseReport,
                },
                allReportActionsList: {[`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${reportID}`]: {}},
            });
            await waitForBatchedUpdates();

            // Then: Verify main transaction was still updated
            const updatedMainTransaction = await getOnyxValue(`${ONYXKEYS.COLLECTION.TRANSACTION}${mainTransactionID}`);
            expect(updatedMainTransaction).toMatchObject({
                billable: true,
                comment: {comment: 'Updated comment'},
                category: 'Travel',
                modifiedMerchant: 'Updated Merchant',
            });

            // Then: Verify expense report total remained unchanged (no duplicates to subtract)
            const updatedReport = await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT}${reportID}`);
            expect(updatedReport?.total).toBe(150);
        });

        it('should return early when transactionID is undefined', async () => {
            // Given: Params with undefined transaction
            const mergeParams: MergeDuplicatesTransactionParams = {
                transaction: undefined,
                transactionList: [],
                created: '2024-01-01 12:00:00',
                merchant: 'Updated Merchant',
                amount: 200,
                currency: CONST.CURRENCY.EUR,
                category: 'Travel',
                comment: 'Updated comment',
                billable: true,
                reimbursable: false,
                tag: 'UpdatedProject',
                receiptID: 123,
                reportID: 'report123',
            };

            // When: Call mergeDuplicates with undefined transaction
            mergeDuplicates({
                ...mergeParams,
                currentUserLogin: RORY_EMAIL,
                currentUserAccountID: RORY_ACCOUNT_ID,
                allTransactionViolations: {},
                allReportNameValuePairsList: {},
                allReportsList: {},
                allReportActionsList: undefined,
            });
            await waitForBatchedUpdates();

            // Then: Verify API was not called
            expect(writeSpy).not.toHaveBeenCalled();
        });

        it('should handle missing expense report gracefully', async () => {
            // Given: Set up test data without expense report
            const reportID = 'report123';
            const mainTransactionID = 'main123';
            const duplicate1ID = 'dup456';

            const mainTransaction = createMockTransaction(mainTransactionID, reportID);
            const duplicateTransaction = createMockTransaction(duplicate1ID, reportID, 50);

            await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION}${mainTransactionID}`, mainTransaction);
            await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION}${duplicate1ID}`, duplicateTransaction);
            await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}${mainTransactionID}`, []);
            await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}${duplicate1ID}`, []);
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${reportID}`, {});
            await waitForBatchedUpdates();

            const mergeParams: MergeDuplicatesTransactionParams = {
                transaction: mainTransaction,
                transactionList: [duplicateTransaction],
                created: '2024-01-01 12:00:00',
                merchant: 'Updated Merchant',
                amount: 200,
                currency: CONST.CURRENCY.EUR,
                category: 'Travel',
                comment: 'Updated comment',
                billable: true,
                reimbursable: false,
                tag: 'UpdatedProject',
                receiptID: 123,
                reportID,
            };

            // When: Call mergeDuplicates without expense report
            mergeDuplicates({
                ...mergeParams,
                currentUserLogin: RORY_EMAIL,
                currentUserAccountID: RORY_ACCOUNT_ID,
                allTransactionViolations: {
                    [`${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}${mainTransactionID}`]: [],
                    [`${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}${duplicate1ID}`]: [],
                },
                allReportNameValuePairsList: {},
                allReportsList: {},
                allReportActionsList: {[`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${reportID}`]: {}},
            });
            await waitForBatchedUpdates();

            // Then: Verify function completed without errors
            const updatedMainTransaction = await getOnyxValue(`${ONYXKEYS.COLLECTION.TRANSACTION}${mainTransactionID}`);
            expect(updatedMainTransaction).toMatchObject({
                category: 'Travel',
                modifiedMerchant: 'Updated Merchant',
            });

            // Then: Verify API was still called
            expect(writeSpy).toHaveBeenCalledWith(WRITE_COMMANDS.MERGE_DUPLICATES, expect.objectContaining({}), expect.objectContaining({}));
        });

        it('should delete the thread reports of the duplicated transactions and update the comment count of the preview report', async () => {
            // Given: Set up test data with main transaction and duplicates
            const chatReportID = 'report123';
            const reportID = 'report456';
            const mainTransactionID = 'main123';
            const duplicate1ID = 'dup456';
            const duplicate2ID = 'dup789';
            const previewActionID = 'action123';
            const iouAction1ID = 'action456';
            const iouAction2ID = 'action789';

            const chatReport: Report = {
                ...createRandomReport(0, undefined),
                policyID: CONST.POLICY.ID_FAKE,
                parentReportID: undefined,
                parentReportActionID: undefined,
                reportID: chatReportID,
                type: 'chat',
            };
            let previewAction: OnyxEntry<ReportAction> = {
                ...createRandomReportAction(0),
                actionName: CONST.REPORT.ACTIONS.TYPE.REPORT_PREVIEW,
                reportActionID: previewActionID,
                childMoneyRequestCount: 3,
                childVisibleActionCount: 0,
                originalMessage: {linkedReportID: reportID},
            };
            const expenseReport: Report = {
                ...createMockReport(reportID, 300),
                chatReportID: chatReport.reportID,
                parentReportID: chatReport.reportID,
                parentReportActionID: previewAction.reportActionID,
            };
            const mainTransaction = createMockTransaction(mainTransactionID, reportID, 100);
            const duplicateTransaction1 = createMockTransaction(duplicate1ID, reportID, 100);
            const duplicateTransaction2 = createMockTransaction(duplicate2ID, reportID, 100);

            const mainViolations = createMockViolations();
            const duplicate1Violations = createMockViolations();
            const duplicate2Violations = createMockViolations();

            let iouAction1: OnyxEntry<ReportAction> = createMockIouAction(duplicate1ID, iouAction1ID, '', reportID);
            let iouAction2: OnyxEntry<ReportAction> = createMockIouAction(duplicate2ID, iouAction2ID, '', reportID);

            await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION}${mainTransactionID}`, mainTransaction);
            await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION}${duplicate1ID}`, duplicateTransaction1);
            await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION}${duplicate2ID}`, duplicateTransaction2);
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${reportID}`, expenseReport);
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${chatReportID}`, chatReport);
            await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}${mainTransactionID}`, mainViolations);
            await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}${duplicate1ID}`, duplicate1Violations);
            await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}${duplicate2ID}`, duplicate2Violations);
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${chatReportID}`, {
                [previewActionID]: previewAction,
            });
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${reportID}`, {
                [iouAction1ID]: iouAction1,
                [iouAction2ID]: iouAction2,
            });
            await waitForBatchedUpdates();

            const transactionThreadReport1 = buildTransactionThread(iouAction1, expenseReport, RORY_ACCOUNT_ID);
            const transactionThreadReport2 = buildTransactionThread(iouAction2, expenseReport, RORY_ACCOUNT_ID);

            expect(transactionThreadReport1.participants).toEqual({
                [RORY_ACCOUNT_ID]: {notificationPreference: CONST.REPORT.NOTIFICATION_PREFERENCE.HIDDEN, role: CONST.REPORT.ROLE.ADMIN},
            });
            expect(transactionThreadReport2.participants).toEqual({
                [RORY_ACCOUNT_ID]: {notificationPreference: CONST.REPORT.NOTIFICATION_PREFERENCE.HIDDEN, role: CONST.REPORT.ROLE.ADMIN},
            });

            const allPersonalDetails = await getOnyxValue(ONYXKEYS.PERSONAL_DETAILS_LIST);
            const participantAccountIDs = Object.keys(transactionThreadReport1.participants ?? {}).map(Number);
            jest.advanceTimersByTime(10);
            const participants = participantAccountIDs.flatMap((accountID) => {
                const login = allPersonalDetails?.[accountID]?.login;
                return login ? [{login, accountID, accountIDForOptimisticData: accountID}] : [];
            });
            openReport({
                conciergeChat: undefined,
                hasReportActions: true,
                reportID: transactionThreadReport1.reportID,
                introSelected: undefined,
                hasCompletedGuidedSetupFlow: undefined,
                personalDetails: allPersonalDetails,
                participants,
                newReportObject: transactionThreadReport1,
                parentReportActionID: iouAction1?.reportActionID,
                currentUserAccountID: RORY_ACCOUNT_ID,
            });
            openReport({
                conciergeChat: undefined,
                hasReportActions: true,
                reportID: transactionThreadReport2.reportID,
                introSelected: undefined,
                hasCompletedGuidedSetupFlow: undefined,
                personalDetails: allPersonalDetails,
                participants,
                newReportObject: transactionThreadReport1,
                parentReportActionID: iouAction2?.reportActionID,
                currentUserAccountID: RORY_ACCOUNT_ID,
            });
            await waitForBatchedUpdates();

            let transactionThreadReportActions1: OnyxEntry<ReportActions>;
            let transactionThreadReportActions2: OnyxEntry<ReportActions>;
            Onyx.connect({
                key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${transactionThreadReport1.reportID}`,
                callback: (val) => (transactionThreadReportActions1 = val),
            });
            Onyx.connect({
                key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${transactionThreadReport2.reportID}`,
                callback: (val) => (transactionThreadReportActions2 = val),
            });
            await waitForBatchedUpdates();

            await new Promise<void>((resolve) => {
                const connection = Onyx.connect({
                    key: `${ONYXKEYS.COLLECTION.REPORT}${transactionThreadReport1.reportID}`,
                    callback: (report) => {
                        connection.unsubscribe();
                        expect(report).toBeTruthy();
                        resolve();
                    },
                });
            });
            await new Promise<void>((resolve) => {
                const connection = Onyx.connect({
                    key: `${ONYXKEYS.COLLECTION.REPORT}${transactionThreadReport2.reportID}`,
                    callback: (report) => {
                        connection.unsubscribe();
                        expect(report).toBeTruthy();
                        resolve();
                    },
                });
            });

            jest.advanceTimersByTime(10);

            // When a comment is added
            const addCommentToThread = async (thread: Report, iouActionID: string, message: string) => {
                const updatedIouAction = getReportAction(expenseReport.reportID, iouActionID);
                const updatedPreviewAction = getReportAction(chatReport.reportID, previewActionID);
                const ancestors = [];
                ancestors.push(...(updatedIouAction ? [{report: expenseReport, reportAction: updatedIouAction, shouldDisplayNewMarker: false}] : []));
                ancestors.push(...(updatedPreviewAction ? [{report: chatReport, reportAction: updatedPreviewAction, shouldDisplayNewMarker: false}] : []));
                addComment({
                    report: thread,
                    notifyReportID: thread.reportID,
                    ancestors,
                    text: message,
                    timezoneParam: CONST.DEFAULT_TIME_ZONE,
                    currentUserAccountID: RORY_ACCOUNT_ID,
                    delegateAccountID: undefined,
                    conciergeReportID: undefined,
                });
                await waitForBatchedUpdates();
            };
            await addCommentToThread(transactionThreadReport1, iouAction1ID, 'Testing a comment');
            await addCommentToThread(transactionThreadReport1, iouAction1ID, 'Testing a comment1');
            await addCommentToThread(transactionThreadReport2, iouAction2ID, 'Testing a comment2');

            // Then the report should have 3 actions
            expect(Object.values(transactionThreadReportActions1 ?? {}).length).toBe(3);
            // And the report should have 2 actions
            expect(Object.values(transactionThreadReportActions2 ?? {}).length).toBe(2);

            iouAction1 = getReportAction(expenseReport.reportID, iouAction1ID);
            iouAction2 = getReportAction(expenseReport.reportID, iouAction2ID);
            previewAction = getReportAction(chatReport.reportID, previewActionID);
            expect(iouAction1?.childVisibleActionCount).toBe(2);
            expect(iouAction2?.childVisibleActionCount).toBe(1);
            expect(previewAction?.childVisibleActionCount).toBe(3);
            if (!iouAction1 || !iouAction2) {
                throw new Error('Expected iouAction1 and iouAction2 to be defined after fetching from Onyx.');
            }

            await waitForBatchedUpdates();

            const mergeParams: MergeDuplicatesTransactionParams = {
                transaction: mainTransaction,
                transactionList: [duplicateTransaction1, duplicateTransaction2],
                created: '2024-01-01 12:00:00',
                merchant: 'Updated Merchant',
                amount: 100,
                currency: CONST.CURRENCY.EUR,
                category: 'Travel',
                comment: 'Updated comment',
                billable: true,
                reimbursable: false,
                tag: 'UpdatedProject',
                taxCode: '',
                receiptID: 123,
                reportID,
            };

            // Mirror what the page passes: the full REPORT collection from useOnyx(ONYXKEYS.COLLECTION.REPORT),
            // including the transaction thread reports created optimistically above.
            const allReportsList = {
                [`${ONYXKEYS.COLLECTION.REPORT}${chatReportID}`]: chatReport,
                [`${ONYXKEYS.COLLECTION.REPORT}${reportID}`]: expenseReport,
                [`${ONYXKEYS.COLLECTION.REPORT}${transactionThreadReport1.reportID}`]: transactionThreadReport1,
                [`${ONYXKEYS.COLLECTION.REPORT}${transactionThreadReport2.reportID}`]: transactionThreadReport2,
            };

            // When: Call mergeDuplicates
            mergeDuplicates({
                ...mergeParams,
                currentUserLogin: RORY_EMAIL,
                currentUserAccountID: RORY_ACCOUNT_ID,
                allTransactionViolations: {
                    [`${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}${mainTransactionID}`]: mainViolations,
                    [`${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}${duplicate1ID}`]: duplicate1Violations,
                    [`${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}${duplicate2ID}`]: duplicate2Violations,
                },
                allReportsList,
                allReportNameValuePairsList: {},
                allReportActionsList: {[`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${reportID}`]: {[iouAction1ID]: iouAction1, [iouAction2ID]: iouAction2}},
            });
            await waitForBatchedUpdates();

            // Then we expect the reportPreview to update with new childVisibleActionCount
            previewAction = getReportPreviewReportAction(chatReport?.reportID, expenseReport?.reportID) ?? undefined;
            expect(previewAction).toBeTruthy();
            expect(previewAction?.childVisibleActionCount).toEqual(0);
            expect(previewAction?.childCommenterCount).toEqual(0);

            // Then the transaction thread report should be ready to be deleted
            await new Promise<void>((resolve) => {
                const connection = Onyx.connect({
                    key: `${ONYXKEYS.COLLECTION.REPORT}${transactionThreadReport1.reportID}`,
                    callback: (report) => {
                        connection.unsubscribe();
                        expect(report?.reportID).toBeFalsy();
                        resolve();
                    },
                });
            });

            await new Promise<void>((resolve) => {
                const connection = Onyx.connect({
                    key: `${ONYXKEYS.COLLECTION.REPORT}${transactionThreadReport2.reportID}`,
                    callback: (report) => {
                        connection.unsubscribe();
                        expect(report?.reportID).toBeFalsy();
                        resolve();
                    },
                });
            });

            // Then the transaction thread report should be deleted in the success onyx data
            expect(writeSpy).toHaveBeenCalledWith(
                WRITE_COMMANDS.MERGE_DUPLICATES,
                expect.objectContaining(toExpectedDuplicateApiParams(mergeParams)),
                expect.objectContaining({
                    successData: expect.arrayContaining([
                        expect.objectContaining({key: `${ONYXKEYS.COLLECTION.REPORT}${transactionThreadReport1.reportID}`, value: null}),
                        expect.objectContaining({key: `${ONYXKEYS.COLLECTION.REPORT}${transactionThreadReport2.reportID}`, value: null}),
                    ]),
                }),
            );
        });

        it('should create an optimistic transaction thread report when transactionThreadReportID is provided', async () => {
            // Given: Set up test data with main transaction and a duplicate, plus an IOU action for the main transaction
            const reportID = 'report123';
            const chatReportID = 'chatReport123';
            const mainTransactionID = 'main123';
            const duplicate1ID = 'dup456';
            const optimisticTransactionThreadReportID = 'optimisticThread999';

            const mainTransaction = createMockTransaction(mainTransactionID, reportID, 150);
            const duplicateTransaction1 = createMockTransaction(duplicate1ID, reportID, 100);
            const expenseReport: Report = {
                ...createMockReport(reportID, 250),
                chatReportID,
                parentReportID: chatReportID,
            };

            const mainViolations = createMockViolations();
            const duplicate1Violations = createMockViolations();

            // Create an IOU action for the main transaction so getIOUActionForReportID can find it
            const mainIouAction = createMockIouAction(mainTransactionID, 'mainAction123', '', reportID);
            const dupIouAction = createMockIouAction(duplicate1ID, 'action456', '', reportID);

            await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION}${mainTransactionID}`, mainTransaction);
            await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION}${duplicate1ID}`, duplicateTransaction1);
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${reportID}`, expenseReport);
            await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}${mainTransactionID}`, mainViolations);
            await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}${duplicate1ID}`, duplicate1Violations);
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${reportID}`, {
                mainAction123: mainIouAction,
                action456: dupIouAction,
            });
            await waitForBatchedUpdates();

            const mergeParams: MergeDuplicatesTransactionParams = {
                transaction: mainTransaction,
                transactionList: [duplicateTransaction1],
                transactionThreadReportID: optimisticTransactionThreadReportID,
                created: '2024-01-01 12:00:00',
                merchant: 'Updated Merchant',
                amount: 200,
                currency: CONST.CURRENCY.EUR,
                category: 'Travel',
                comment: 'Updated comment',
                billable: true,
                reimbursable: false,
                tag: 'UpdatedProject',
                receiptID: 123,
                reportID,
            };

            // When: Call mergeDuplicates with transactionThreadReportID
            mergeDuplicates({
                ...mergeParams,
                currentUserLogin: RORY_EMAIL,
                currentUserAccountID: RORY_ACCOUNT_ID,
                allTransactionViolations: {
                    [`${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}${mainTransactionID}`]: mainViolations,
                    [`${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}${duplicate1ID}`]: duplicate1Violations,
                },
                allReportNameValuePairsList: {},
                allReportsList: {
                    [`${ONYXKEYS.COLLECTION.REPORT}${reportID}`]: expenseReport,
                },
                allReportActionsList: {[`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${reportID}`]: {mainAction123: mainIouAction, action456: dupIouAction}},
            });
            await waitForBatchedUpdates();

            // Then: Verify the optimistic transaction thread report was created
            const optimisticThreadReport = await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT}${optimisticTransactionThreadReportID}`);
            expect(optimisticThreadReport).toBeTruthy();
            expect(optimisticThreadReport?.pendingFields?.createChat).toBe(CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD);

            // Then: Verify API was called with the transactionThreadReportID and createdReportActionIDForThread
            expect(writeSpy).toHaveBeenCalledWith(
                WRITE_COMMANDS.MERGE_DUPLICATES,
                expect.objectContaining({
                    transactionThreadReportID: optimisticTransactionThreadReportID,
                    createdReportActionIDForThread: expect.any(String),
                }),
                expect.objectContaining({
                    optimisticData: expect.arrayContaining([
                        expect.objectContaining({
                            key: `${ONYXKEYS.COLLECTION.REPORT}${optimisticTransactionThreadReportID}`,
                        }),
                    ]),
                }),
            );
        });

        it('should handle cross-report duplicates by cleaning up IOU actions and totals in each source report', async () => {
            // Given: Duplicate transactions in different reports
            const keptReportID = 'reportA';
            const crossReportID = 'reportB';
            const mainTransactionID = 'mainTx';
            const crossReportDuplicateID = 'crossDupTx';
            const childReportIDMain = 'childMain';
            const childReportIDCross = 'childCross';

            const mainTransaction = createMockTransaction(mainTransactionID, keptReportID, 100);
            const crossDuplicateTransaction = createMockTransaction(crossReportDuplicateID, crossReportID, 100);

            const keptReport = createMockReport(keptReportID, 200);
            const crossReport = createMockReport(crossReportID, 200);

            const mainViolations = createMockViolations();
            const crossDuplicateViolations = createMockViolations();

            const mainIouAction = createMockIouAction(mainTransactionID, 'actionMain', childReportIDMain);
            const crossIouAction = createMockIouAction(crossReportDuplicateID, 'actionCross', childReportIDCross);

            await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION}${mainTransactionID}`, mainTransaction);
            await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION}${crossReportDuplicateID}`, crossDuplicateTransaction);
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${keptReportID}`, keptReport);
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${crossReportID}`, crossReport);
            await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}${mainTransactionID}`, mainViolations);
            await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}${crossReportDuplicateID}`, crossDuplicateViolations);
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${keptReportID}`, {
                actionMain: mainIouAction,
            });
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${crossReportID}`, {
                actionCross: crossIouAction,
            });
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${childReportIDMain}`, {});
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${childReportIDCross}`, {});
            await waitForBatchedUpdates();

            const mergeParams: MergeDuplicatesTransactionParams = {
                transaction: mainTransaction,
                transactionList: [crossDuplicateTransaction],
                created: '2024-01-01 12:00:00',
                merchant: 'Updated Merchant',
                amount: 100,
                currency: CONST.CURRENCY.EUR,
                category: 'Travel',
                comment: 'Updated comment',
                billable: true,
                reimbursable: false,
                tag: 'UpdatedProject',
                receiptID: 123,
                reportID: keptReportID,
            };

            // When: Call mergeDuplicates with cross-report duplicates
            mergeDuplicates({
                ...mergeParams,
                currentUserLogin: RORY_EMAIL,
                currentUserAccountID: RORY_ACCOUNT_ID,
                allTransactionViolations: {
                    [`${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}${mainTransactionID}`]: mainViolations,
                    [`${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}${crossReportDuplicateID}`]: crossDuplicateViolations,
                },
                allReportNameValuePairsList: {},
                allReportsList: {
                    [`${ONYXKEYS.COLLECTION.REPORT}${keptReportID}`]: keptReport,
                    [`${ONYXKEYS.COLLECTION.REPORT}${crossReportID}`]: crossReport,
                },
                allReportActionsList: {
                    [`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${keptReportID}`]: {actionMain: mainIouAction},
                    [`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${crossReportID}`]: {actionCross: crossIouAction},
                },
            });
            await waitForBatchedUpdates();

            // Then: cross-report IOU action was soft-deleted
            const crossReportActions = await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${crossReportID}`);
            expect(getOriginalMessage(crossReportActions?.actionCross)).toHaveProperty('deleted');

            // Then: kept report total was NOT decremented (kept transaction stays)
            const updatedKeptReport = await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT}${keptReportID}`);
            expect(updatedKeptReport?.total).toBe(200);

            // Then: cross-report total WAS decremented
            const updatedCrossReport = await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT}${crossReportID}`);
            expect(updatedCrossReport?.total).toBe(100); // 200 - 100 = 100

            // Then: duplicate transaction was removed
            const removedDuplicate = await getOnyxValue(`${ONYXKEYS.COLLECTION.TRANSACTION}${crossReportDuplicateID}`);
            expect(removedDuplicate).toBeFalsy();

            // Then: Verify API was called with correct parameters
            expect(writeSpy).toHaveBeenCalledWith(
                WRITE_COMMANDS.MERGE_DUPLICATES,
                expect.objectContaining({
                    transactionID: mainTransactionID,
                    transactionIDList: [crossReportDuplicateID],
                }),
                expect.objectContaining({
                    optimisticData: expect.arrayContaining([]),
                    failureData: expect.arrayContaining([]),
                }),
            );
        });
    });

    describe('resolveDuplicates', () => {
        let writeSpy: jest.Mock;
        let apiSpies: jest.SpyInstance[];

        beforeEach(() => {
            jest.clearAllMocks();
            global.fetch = getGlobalFetchMock();
            writeSpy = jest.fn();
            apiSpies = spyOnApiWrites(writeSpy);
            return Onyx.clear();
        });

        afterEach(() => {
            for (const spy of apiSpies) {
                spy.mockRestore();
            }
        });

        const createMockTransaction = (id: string, reportID: string, amount = 100): Transaction => ({
            ...createRandomTransaction(Number(id)),
            transactionID: id,
            reportID,
            amount,
            created: '2024-01-01 12:00:00',
            currency: 'EUR',
            merchant: 'Test Merchant',
            modifiedMerchant: 'Updated Merchant',
            comment: {comment: 'Updated comment'},
            category: 'Travel',
            tag: 'UpdatedProject',
            billable: true,
            reimbursable: false,
        });

        const createMockViolations = () => [
            {name: CONST.VIOLATIONS.DUPLICATED_TRANSACTION, type: CONST.VIOLATION_TYPES.VIOLATION},
            {name: CONST.VIOLATIONS.MISSING_CATEGORY, type: CONST.VIOLATION_TYPES.VIOLATION},
        ];

        const createMockIouAction = (transactionID: string, reportActionID: string, childReportID?: string): ReportAction => ({
            reportActionID,
            actionName: CONST.REPORT.ACTIONS.TYPE.IOU,
            created: '2024-01-01 12:00:00',
            originalMessage: createMock<OriginalMessageIOU>({
                IOUTransactionID: transactionID,
                type: CONST.IOU.REPORT_ACTION_TYPE.CREATE,
            }),
            message: [{type: 'TEXT', text: 'Test IOU message'}],
            childReportID,
        });

        it('should resolve duplicate transactions successfully', async () => {
            // Given: Set up test data with main transaction and duplicates
            const reportID = 'report123';
            const mainTransactionID = 'main123';
            const duplicate1ID = 'dup456';
            const duplicate2ID = 'dup789';
            const childReportID1 = 'child456';
            const childReportID2 = 'child789';
            const mainChildReportID = 'mainChild123';

            const mainTransaction = createMockTransaction(mainTransactionID, reportID, 150);
            const duplicateTransaction1 = createMockTransaction(duplicate1ID, reportID, 100);
            const duplicateTransaction2 = createMockTransaction(duplicate2ID, reportID, 50);

            const mainViolations = createMockViolations();
            const duplicate1Violations = createMockViolations();
            const duplicate2Violations = createMockViolations();

            const iouAction1 = createMockIouAction(duplicate1ID, 'action456', childReportID1);
            const iouAction2 = createMockIouAction(duplicate2ID, 'action789', childReportID2);
            const mainIouAction = createMockIouAction(mainTransactionID, 'mainAction123', mainChildReportID);

            await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION}${mainTransactionID}`, mainTransaction);
            await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION}${duplicate1ID}`, duplicateTransaction1);
            await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION}${duplicate2ID}`, duplicateTransaction2);
            await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}${mainTransactionID}`, mainViolations);
            await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}${duplicate1ID}`, duplicate1Violations);
            await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}${duplicate2ID}`, duplicate2Violations);
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${reportID}`, {
                action456: iouAction1,
                action789: iouAction2,
                mainAction123: mainIouAction,
            });
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${childReportID1}`, {});
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${childReportID2}`, {});
            await waitForBatchedUpdates();

            const resolveParams = {
                transaction: mainTransaction,
                transactionList: [duplicateTransaction1, duplicateTransaction2],
                created: '2024-01-01 12:00:00',
                merchant: 'Updated Merchant',
                amount: 200,
                currency: CONST.CURRENCY.EUR,
                category: 'Travel',
                comment: 'Updated comment',
                billable: true,
                reimbursable: false,
                tag: 'UpdatedProject',
                receiptID: 123,
                reportID,
                transactionThreadReportIDMap: {
                    [duplicate1ID]: childReportID1,
                    [duplicate2ID]: childReportID2,
                },
                delegateAccountID: undefined,
            };

            // When: Call resolveDuplicates
            resolveDuplicates({
                ...resolveParams,
                allTransactionViolations: {
                    [`${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}${mainTransactionID}`]: mainViolations,
                    [`${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}${duplicate1ID}`]: duplicate1Violations,
                    [`${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}${duplicate2ID}`]: duplicate2Violations,
                },
                allReportActionsList: {
                    [`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${reportID}`]: {action456: iouAction1, action789: iouAction2, mainAction123: mainIouAction},
                },
            });
            await waitForBatchedUpdates();

            // Then: Verify main transaction was updated
            const updatedMainTransaction = await getOnyxValue(`${ONYXKEYS.COLLECTION.TRANSACTION}${mainTransactionID}`);
            expect(updatedMainTransaction).toMatchObject({
                billable: true,
                comment: {comment: 'Updated comment'},
                category: 'Travel',
                created: '2024-01-01 12:00:00',
                currency: CONST.CURRENCY.EUR,
                modifiedMerchant: 'Updated Merchant',
                reimbursable: false,
                tag: 'UpdatedProject',
            });

            // Then: Verify duplicate transactions still exist (unlike mergeDuplicates)
            const duplicateTransaction1Updated = await getOnyxValue(`${ONYXKEYS.COLLECTION.TRANSACTION}${duplicate1ID}`);
            const duplicateTransaction2Updated = await getOnyxValue(`${ONYXKEYS.COLLECTION.TRANSACTION}${duplicate2ID}`);
            expect(duplicateTransaction1Updated).not.toBeNull();
            expect(duplicateTransaction2Updated).not.toBeNull();

            // Then: Verify violations were updated - main transaction should not have DUPLICATED_TRANSACTION or HOLD
            const updatedMainViolations = await getOnyxValue(`${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}${mainTransactionID}`);
            expect(updatedMainViolations).toEqual([{name: CONST.VIOLATIONS.MISSING_CATEGORY, type: CONST.VIOLATION_TYPES.VIOLATION}]);

            // Then: Verify duplicate transactions have HOLD violation added but DUPLICATED_TRANSACTION removed
            const updatedDup1Violations = await getOnyxValue(`${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}${duplicate1ID}`);
            const updatedDup2Violations = await getOnyxValue(`${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}${duplicate2ID}`);

            expect(updatedDup1Violations).toEqual(
                expect.arrayContaining([
                    {name: CONST.VIOLATIONS.HOLD, type: CONST.VIOLATION_TYPES.VIOLATION},
                    {name: CONST.VIOLATIONS.MISSING_CATEGORY, type: CONST.VIOLATION_TYPES.VIOLATION},
                ]),
            );
            expect(updatedDup2Violations).toEqual(
                expect.arrayContaining([
                    {name: CONST.VIOLATIONS.HOLD, type: CONST.VIOLATION_TYPES.VIOLATION},
                    {name: CONST.VIOLATIONS.MISSING_CATEGORY, type: CONST.VIOLATION_TYPES.VIOLATION},
                ]),
            );

            // Then: Verify hold report actions were created in child report threads
            const childReportActions1 = await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${childReportID1}`);
            const childReportActions2 = await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${childReportID2}`);

            // Should have hold actions added
            expect(Object.keys(childReportActions1 ?? {})).toHaveLength(1);
            expect(Object.keys(childReportActions2 ?? {})).toHaveLength(1);

            // Then: Verify dismissed violation action was created in main transaction thread
            const mainChildReportActions = await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${mainChildReportID}`);
            expect(Object.keys(mainChildReportActions ?? {})).toHaveLength(1);

            // Then: Verify API was called with correct parameters
            expect(writeSpy).toHaveBeenCalledWith(
                WRITE_COMMANDS.RESOLVE_DUPLICATES,
                expect.objectContaining({
                    transactionID: mainTransactionID,
                    transactionIDList: [duplicate1ID, duplicate2ID],
                    reportActionIDList: expect.arrayContaining([]),

                    dismissedViolationReportActionID: expect.anything(),
                }),
                expect.objectContaining({
                    optimisticData: expect.arrayContaining([]),
                    failureData: expect.arrayContaining([]),
                }),
            );

            // Then: Verify the full transaction objects were not spread into the API payload
            const [, parameters] = getRequiredWriteCall(writeSpy.mock.calls, 0);
            expect(parameters).not.toHaveProperty('transaction');
            expect(parameters).not.toHaveProperty('transactionList');
        });

        it('should return early when transactionID is undefined', async () => {
            // Given: Params with undefined transactionID
            const resolveParams = {
                transaction: undefined,
                transactionList: [],
                created: '2024-01-01 12:00:00',
                merchant: 'Updated Merchant',
                amount: 200,
                currency: CONST.CURRENCY.EUR,
                category: 'Travel',
                comment: 'Updated comment',
                billable: true,
                reimbursable: false,
                tag: 'UpdatedProject',
                receiptID: 123,
                reportID: 'report123',
                transactionThreadReportIDMap: {},
                delegateAccountID: undefined,
            };

            // When: Call resolveDuplicates with undefined transactionID
            resolveDuplicates({...resolveParams, allTransactionViolations: {}, allReportActionsList: undefined});
            await waitForBatchedUpdates();

            // Then: Verify API was not called
            expect(writeSpy).not.toHaveBeenCalled();
        });

        it('should handle empty duplicate transaction list', async () => {
            // Given: Set up test data with only main transaction
            const reportID = 'report123';
            const mainTransactionID = 'main123';
            const mainChildReportID = 'mainChild123';

            const mainTransaction = createMockTransaction(mainTransactionID, reportID);
            const mainViolations = createMockViolations();
            const mainIouAction = createMockIouAction(mainTransactionID, 'mainAction123', mainChildReportID);

            await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION}${mainTransactionID}`, mainTransaction);
            await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}${mainTransactionID}`, mainViolations);
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${reportID}`, {
                mainAction123: mainIouAction,
            });
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${mainChildReportID}`, {});
            await waitForBatchedUpdates();

            const resolveParams = {
                transaction: mainTransaction,
                transactionList: [],
                created: '2024-01-01 12:00:00',
                merchant: 'Updated Merchant',
                amount: 200,
                currency: CONST.CURRENCY.EUR,
                category: 'Travel',
                comment: 'Updated comment',
                billable: true,
                reimbursable: false,
                tag: 'UpdatedProject',
                receiptID: 123,
                reportID,
                transactionThreadReportIDMap: {},
                delegateAccountID: undefined,
            };

            // When: Call resolveDuplicates with empty duplicate list
            resolveDuplicates({
                ...resolveParams,
                allTransactionViolations: {[`${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}${mainTransactionID}`]: mainViolations},
                allReportActionsList: {[`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${reportID}`]: {mainAction123: mainIouAction}},
            });
            await waitForBatchedUpdates();

            // Then: Verify main transaction was still updated
            const updatedMainTransaction = await getOnyxValue(`${ONYXKEYS.COLLECTION.TRANSACTION}${mainTransactionID}`);
            expect(updatedMainTransaction).toMatchObject({
                billable: true,
                category: 'Travel',
                modifiedMerchant: 'Updated Merchant',
            });

            // Then: Verify main transaction violations were still filtered
            const updatedMainViolations = await getOnyxValue(`${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}${mainTransactionID}`);
            expect(updatedMainViolations).toEqual([{name: CONST.VIOLATIONS.MISSING_CATEGORY, type: CONST.VIOLATION_TYPES.VIOLATION}]);

            // Then: Verify API was called
            expect(API.write).toHaveBeenCalledWith(WRITE_COMMANDS.RESOLVE_DUPLICATES, expect.objectContaining({}), expect.objectContaining({}));
        });

        it('should handle missing IOU actions gracefully', async () => {
            // Given: Set up test data without IOU actions
            const reportID = 'report123';
            const mainTransactionID = 'main123';
            const duplicate1ID = 'dup456';

            const mainTransaction = createMockTransaction(mainTransactionID, reportID);
            const duplicateTransaction = createMockTransaction(duplicate1ID, reportID);
            const mainViolations = createMockViolations();
            const duplicateViolations = createMockViolations();

            await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION}${mainTransactionID}`, mainTransaction);
            await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION}${duplicate1ID}`, duplicateTransaction);
            await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}${mainTransactionID}`, mainViolations);
            await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}${duplicate1ID}`, duplicateViolations);
            // A non-money-request action and an IOU action with no IOUTransactionID should both be filtered out without matching.
            const commentAction = createMock<ReportAction>({reportActionID: 'commentAction', actionName: CONST.REPORT.ACTIONS.TYPE.ADD_COMMENT});
            const iouActionWithoutTransactionID = createMock<ReportAction>({
                reportActionID: 'iouActionWithoutTransactionID',
                actionName: CONST.REPORT.ACTIONS.TYPE.IOU,
                originalMessage: createMock<OriginalMessageIOU>({type: CONST.IOU.REPORT_ACTION_TYPE.CREATE}),
            });
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${reportID}`, {commentAction, iouActionWithoutTransactionID});
            await waitForBatchedUpdates();

            const resolveParams = {
                transaction: mainTransaction,
                transactionList: [duplicateTransaction],
                created: '2024-01-01 12:00:00',
                merchant: 'Updated Merchant',
                amount: 200,
                currency: CONST.CURRENCY.EUR,
                category: 'Travel',
                comment: 'Updated comment',
                billable: true,
                reimbursable: false,
                tag: 'UpdatedProject',
                receiptID: 123,
                reportID,
                transactionThreadReportIDMap: {},
                delegateAccountID: undefined,
            };

            // When: Call resolveDuplicates without matching IOU actions
            resolveDuplicates({
                ...resolveParams,
                allTransactionViolations: {
                    [`${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}${mainTransactionID}`]: mainViolations,
                    [`${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}${duplicate1ID}`]: duplicateViolations,
                },
                allReportActionsList: {[`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${reportID}`]: {commentAction, iouActionWithoutTransactionID}},
            });
            await waitForBatchedUpdates();

            // Then: Verify function completed without errors
            const updatedMainTransaction = await getOnyxValue(`${ONYXKEYS.COLLECTION.TRANSACTION}${mainTransactionID}`);
            expect(updatedMainTransaction).toMatchObject({
                category: 'Travel',
                modifiedMerchant: 'Updated Merchant',
            });

            // Then: Verify violations were still processed
            const updatedDuplicateViolations = await getOnyxValue(`${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}${duplicate1ID}`);
            expect(updatedDuplicateViolations).toEqual(
                expect.arrayContaining([
                    {name: CONST.VIOLATIONS.HOLD, type: CONST.VIOLATION_TYPES.VIOLATION},
                    {name: CONST.VIOLATIONS.MISSING_CATEGORY, type: CONST.VIOLATION_TYPES.VIOLATION},
                ]),
            );

            // Then: Verify the duplicate with no IOU action is skipped from the server payload
            expect(writeSpy).toHaveBeenCalledWith(WRITE_COMMANDS.RESOLVE_DUPLICATES, expect.objectContaining({transactionIDList: [], reportActionIDList: []}), expect.objectContaining({}));
        });

        it('should still resolve duplicates when the held duplicate transaction thread is missing', async () => {
            // Given: A duplicate whose IOU action exists but has no transaction thread (childReportID),
            // with an empty transactionThreadReportIDMap (admin resolving from the workspace chat without opening the expenses)
            const reportID = 'report123';
            const mainTransactionID = 'main123';
            const duplicate1ID = 'dup456';
            const mainChildReportID = 'mainChild123';

            const mainTransaction = createMockTransaction(mainTransactionID, reportID, 150);
            const duplicateTransaction = createMockTransaction(duplicate1ID, reportID, 100);
            const mainViolations = createMockViolations();
            const duplicateViolations = createMockViolations();

            const mainIouAction = createMockIouAction(mainTransactionID, 'mainAction123', mainChildReportID);
            // The duplicate's IOU action exists, but its transaction thread was never created
            const duplicateIouAction = createMockIouAction(duplicate1ID, 'action456');

            await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION}${mainTransactionID}`, mainTransaction);
            await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION}${duplicate1ID}`, duplicateTransaction);
            await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}${mainTransactionID}`, mainViolations);
            await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}${duplicate1ID}`, duplicateViolations);
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${reportID}`, {
                mainAction123: mainIouAction,
                action456: duplicateIouAction,
            });
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${mainChildReportID}`, {});
            await waitForBatchedUpdates();

            const resolveParams = {
                transaction: mainTransaction,
                transactionList: [duplicateTransaction],
                created: '2024-01-01 12:00:00',
                merchant: 'Updated Merchant',
                amount: 200,
                currency: CONST.CURRENCY.EUR,
                category: 'Travel',
                comment: 'Updated comment',
                billable: true,
                reimbursable: false,
                tag: 'UpdatedProject',
                receiptID: 123,
                reportID,
                transactionThreadReportIDMap: {},
                delegateAccountID: undefined,
            };

            // When: Call resolveDuplicates while the duplicate has no thread
            resolveDuplicates({
                ...resolveParams,
                allTransactionViolations: {
                    [`${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}${mainTransactionID}`]: mainViolations,
                    [`${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}${duplicate1ID}`]: duplicateViolations,
                },
                allReportActionsList: {[`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${reportID}`]: {mainAction123: mainIouAction, action456: duplicateIouAction}},
            });
            await waitForBatchedUpdates();

            // Then: The duplicate is still sent to the backend instead of being silently dropped
            expect(writeSpy).toHaveBeenCalledWith(
                WRITE_COMMANDS.RESOLVE_DUPLICATES,
                expect.objectContaining({
                    transactionID: mainTransactionID,
                    transactionIDList: [duplicate1ID],
                    reportActionIDList: expect.arrayContaining([expect.any(String)]),
                    dismissedViolationReportActionID: expect.anything(),
                }),
                expect.objectContaining({}),
            );

            // And: The duplicate transaction is optimistically put on hold
            const updatedDuplicate = await getOnyxValue(`${ONYXKEYS.COLLECTION.TRANSACTION}${duplicate1ID}`);
            expect(updatedDuplicate?.comment?.hold).toBeDefined();
        });

        it('should restore the pre-existing comment.hold value in failureData', async () => {
            // Given: A duplicate transaction that already carries a hold before it is resolved again
            const reportID = 'report123';
            const mainTransactionID = 'main123';
            const duplicate1ID = 'dup456';
            const childReportID1 = 'child456';
            const mainChildReportID = 'mainChild123';
            const preExistingHoldID = 'preExistingHold789';

            const mainTransaction = createMockTransaction(mainTransactionID, reportID, 150);
            const duplicateTransaction: Transaction = {
                ...createMockTransaction(duplicate1ID, reportID, 100),
                comment: {comment: 'Updated comment', hold: preExistingHoldID},
            };
            const mainViolations = createMockViolations();
            const duplicateViolations = createMockViolations();

            const mainIouAction = createMockIouAction(mainTransactionID, 'mainAction123', mainChildReportID);
            const duplicateIouAction = createMockIouAction(duplicate1ID, 'action456', childReportID1);

            await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION}${mainTransactionID}`, mainTransaction);
            await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION}${duplicate1ID}`, duplicateTransaction);
            await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}${mainTransactionID}`, mainViolations);
            await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}${duplicate1ID}`, duplicateViolations);
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${reportID}`, {
                mainAction123: mainIouAction,
                action456: duplicateIouAction,
            });
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${childReportID1}`, {});
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${mainChildReportID}`, {});
            await waitForBatchedUpdates();

            const resolveParams = {
                transaction: mainTransaction,
                transactionList: [duplicateTransaction],
                created: '2024-01-01 12:00:00',
                merchant: 'Updated Merchant',
                amount: 200,
                currency: CONST.CURRENCY.EUR,
                category: 'Travel',
                comment: 'Updated comment',
                billable: true,
                reimbursable: false,
                tag: 'UpdatedProject',
                receiptID: 123,
                reportID,
                transactionThreadReportIDMap: {
                    [duplicate1ID]: childReportID1,
                },
                delegateAccountID: undefined,
            };

            // When: Call resolveDuplicates
            resolveDuplicates({
                ...resolveParams,
                allTransactionViolations: {
                    [`${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}${mainTransactionID}`]: mainViolations,
                    [`${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}${duplicate1ID}`]: duplicateViolations,
                },
                allReportActionsList: {[`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${reportID}`]: {mainAction123: mainIouAction, action456: duplicateIouAction}},
            });
            await waitForBatchedUpdates();

            // Then: failureData restores the duplicate's original comment.hold instead of clearing it
            expect(writeSpy).toHaveBeenCalledWith(
                WRITE_COMMANDS.RESOLVE_DUPLICATES,
                expect.objectContaining({transactionID: mainTransactionID, transactionIDList: [duplicate1ID]}),
                expect.objectContaining({
                    failureData: expect.arrayContaining([
                        expect.objectContaining({
                            key: `${ONYXKEYS.COLLECTION.TRANSACTION}${duplicate1ID}`,
                            value: {comment: {hold: preExistingHoldID}},
                        }),
                    ]),
                }),
            );
        });

        it('should not write a report action to an undefined thread when the kept transaction thread is missing', async () => {
            // Given: The kept (selected) transaction has no IOU action/thread, while the duplicate has both
            const reportID = 'report123';
            const mainTransactionID = 'main123';
            const duplicate1ID = 'dup456';
            const childReportID1 = 'child456';

            const mainTransaction = createMockTransaction(mainTransactionID, reportID, 150);
            const duplicateTransaction = createMockTransaction(duplicate1ID, reportID, 100);
            const mainViolations = createMockViolations();
            const duplicateViolations = createMockViolations();

            const duplicateIouAction = createMockIouAction(duplicate1ID, 'action456', childReportID1);

            await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION}${mainTransactionID}`, mainTransaction);
            await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION}${duplicate1ID}`, duplicateTransaction);
            await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}${mainTransactionID}`, mainViolations);
            await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}${duplicate1ID}`, duplicateViolations);
            // Only the duplicate has an IOU action; the kept transaction's thread cannot be resolved
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${reportID}`, {
                action456: duplicateIouAction,
            });
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${childReportID1}`, {});
            await waitForBatchedUpdates();

            const resolveParams = {
                transaction: mainTransaction,
                transactionList: [duplicateTransaction],
                created: '2024-01-01 12:00:00',
                merchant: 'Updated Merchant',
                amount: 200,
                currency: CONST.CURRENCY.EUR,
                category: 'Travel',
                comment: 'Updated comment',
                billable: true,
                reimbursable: false,
                tag: 'UpdatedProject',
                receiptID: 123,
                reportID,
                transactionThreadReportIDMap: {
                    [duplicate1ID]: childReportID1,
                },
                delegateAccountID: undefined,
            };

            // When: Call resolveDuplicates while the kept transaction has no thread
            resolveDuplicates({
                ...resolveParams,
                allTransactionViolations: {
                    [`${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}${mainTransactionID}`]: mainViolations,
                    [`${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}${duplicate1ID}`]: duplicateViolations,
                },
                allReportActionsList: {[`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${reportID}`]: {action456: duplicateIouAction}},
            });
            await waitForBatchedUpdates();

            // Then: No report action is written to the malformed `reportActions_undefined` key
            const undefinedThreadActions = await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}undefined`);
            expect(undefinedThreadActions).toBeFalsy();

            // And: The dismissed-violation action id is still sent so the backend records the dismissal
            expect(writeSpy).toHaveBeenCalledWith(
                WRITE_COMMANDS.RESOLVE_DUPLICATES,
                expect.objectContaining({
                    transactionID: mainTransactionID,
                    transactionIDList: [duplicate1ID],
                    dismissedViolationReportActionID: expect.anything(),
                }),
                expect.objectContaining({}),
            );
        });

        it('should handle cross-report duplicates by finding IOU actions in each transaction own report', async () => {
            // Given: Duplicate transactions that belong to different reports
            const reportA = 'reportA';
            const reportB = 'reportB';
            const mainTransactionID = 'mainTx';
            const crossReportDuplicateID = 'crossDupTx';
            const childReportIDMain = 'childMain';
            const childReportIDCross = 'childCross';

            // Main transaction lives in reportA
            const mainTransaction = createMockTransaction(mainTransactionID, reportA, 100);
            // Duplicate transaction lives in reportB (cross-report duplicate)
            const crossDuplicateTransaction = createMockTransaction(crossReportDuplicateID, reportB, 100);

            const mainViolations = createMockViolations();
            const crossDuplicateViolations = createMockViolations();

            // IOU actions live in their respective transaction reports
            const mainIouAction = createMockIouAction(mainTransactionID, 'actionMain', childReportIDMain);
            const crossIouAction = createMockIouAction(crossReportDuplicateID, 'actionCross', childReportIDCross);

            await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION}${mainTransactionID}`, mainTransaction);
            await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION}${crossReportDuplicateID}`, crossDuplicateTransaction);
            await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}${mainTransactionID}`, mainViolations);
            await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}${crossReportDuplicateID}`, crossDuplicateViolations);
            // Each IOU action is stored under its own report's report actions
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${reportA}`, {
                actionMain: mainIouAction,
            });
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${reportB}`, {
                actionCross: crossIouAction,
            });
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${childReportIDCross}`, {});
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${childReportIDMain}`, {});
            await waitForBatchedUpdates();

            const resolveParams = {
                transaction: mainTransaction,
                transactionList: [crossDuplicateTransaction],
                created: '2024-01-01 12:00:00',
                merchant: 'Updated Merchant',
                amount: 100,
                currency: CONST.CURRENCY.EUR,
                category: 'Travel',
                comment: 'Updated comment',
                billable: true,
                reimbursable: false,
                tag: 'UpdatedProject',
                receiptID: 123,
                reportID: reportA,
                transactionThreadReportIDMap: {
                    [crossReportDuplicateID]: childReportIDCross,
                },
                delegateAccountID: undefined,
            };

            // When: Call resolveDuplicates with cross-report duplicates
            resolveDuplicates({
                ...resolveParams,
                allTransactionViolations: {
                    [`${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}${mainTransactionID}`]: mainViolations,
                    [`${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}${crossReportDuplicateID}`]: crossDuplicateViolations,
                },
                allReportActionsList: {
                    [`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${reportA}`]: {actionMain: mainIouAction},
                    [`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${reportB}`]: {actionCross: crossIouAction},
                },
            });
            await waitForBatchedUpdates();

            // Then: The cross-report duplicate transaction should be put on hold
            const updatedCrossDuplicate = await getOnyxValue(`${ONYXKEYS.COLLECTION.TRANSACTION}${crossReportDuplicateID}`);
            expect(updatedCrossDuplicate?.comment?.hold).toBeDefined();

            // Then: Hold report action should be created in the cross-report duplicate's child report thread
            const crossChildReportActions = await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${childReportIDCross}`);
            expect(Object.keys(crossChildReportActions ?? {})).toHaveLength(1);

            // Then: The cross-report duplicate should have HOLD violation but no DUPLICATED_TRANSACTION
            const updatedCrossViolations = await getOnyxValue(`${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}${crossReportDuplicateID}`);
            expect(updatedCrossViolations).toEqual(
                expect.arrayContaining([
                    {name: CONST.VIOLATIONS.HOLD, type: CONST.VIOLATION_TYPES.VIOLATION},
                    {name: CONST.VIOLATIONS.MISSING_CATEGORY, type: CONST.VIOLATION_TYPES.VIOLATION},
                ]),
            );
            expect(updatedCrossViolations).not.toEqual(expect.arrayContaining([{name: CONST.VIOLATIONS.DUPLICATED_TRANSACTION, type: CONST.VIOLATION_TYPES.VIOLATION}]));

            // Then: Verify API was called with correct parameters
            expect(writeSpy).toHaveBeenCalledWith(
                WRITE_COMMANDS.RESOLVE_DUPLICATES,
                expect.objectContaining({
                    transactionID: mainTransactionID,
                    transactionIDList: [crossReportDuplicateID],
                }),
                expect.objectContaining({
                    optimisticData: expect.arrayContaining([]),
                    failureData: expect.arrayContaining([]),
                }),
            );
        });
    });

    describe('duplicateExpenseTransaction', () => {
        let writeSpy: jest.Mock;
        let apiSpies: jest.SpyInstance[];
        let recentWaypoints: RecentWaypoint[] = [];
        let targetPolicyTags: OnyxEntry<PolicyTagLists>;

        const mockOptimisticChatReportID = '789';
        const mockOptimisticIOUReportID = '987';
        const mockIsASAPSubmitBetaEnabled = false;
        const mockPersonalDetails = {
            [RORY_ACCOUNT_ID]: {
                accountID: RORY_ACCOUNT_ID,
                login: RORY_EMAIL,
                displayName: 'Rory',
            },
        };

        const mockTransaction = createRandomTransaction(1);
        const mockPolicy = createRandomPolicy(1);
        const policyExpenseChat = createRandomReport(1, CONST.REPORT.CHAT_TYPE.POLICY_EXPENSE_CHAT);
        const fakePolicyCategories = createRandomPolicyCategories(3);

        beforeEach(async () => {
            jest.clearAllMocks();
            global.fetch = getGlobalFetchMock();
            writeSpy = jest.fn();
            apiSpies = spyOnApiWrites(writeSpy);
            recentWaypoints = (await getOnyxValue(ONYXKEYS.NVP_RECENT_WAYPOINTS)) ?? [];
            await getOnyxData({
                key: `${ONYXKEYS.COLLECTION.POLICY_TAGS}`,
                callback: (value) => {
                    targetPolicyTags = value?.[`${ONYXKEYS.COLLECTION.POLICY_TAGS}${mockPolicy.id}`] ?? {};
                },
            });
            return Onyx.clear();
        });

        afterEach(() => {
            for (const spy of apiSpies) {
                spy.mockRestore();
            }
        });

        it('threads the conciergeChat report through to planRequestMoney', () => {
            // Given a cash expense to duplicate and the user's Concierge chat
            const planRequestMoneySpy = jest.spyOn(require('@libs/actions/IOU/TrackExpense'), 'planRequestMoney');
            const conciergeChat = {reportID: 'concierge-duplicate-1'};

            // When it is duplicated
            duplicateExpenseTransaction({
                isVendorMatchingBetaEnabled: false,
                personalDetailsByLogins: RORY_PERSONAL_DETAILS_BY_LOGINS,
                conciergeChat,
                getCurrencyDecimals: getCurrencyDecimalsLocal,
                participantsPolicyTags: {},
                transaction: {...mockTransaction, amount: mockTransaction.amount * -1},
                optimisticChatReportID: mockOptimisticChatReportID,
                optimisticIOUReportID: mockOptimisticIOUReportID,
                isASAPSubmitBetaEnabled: mockIsASAPSubmitBetaEnabled,
                introSelected: undefined,
                quickAction: undefined,
                policyRecentlyUsedCurrencies: [],
                isSelfTourViewed: false,
                customUnitPolicyID: '',
                targetPolicy: mockPolicy,
                targetPolicyCategories: fakePolicyCategories,
                targetReport: policyExpenseChat,
                existingTransactionDraft: undefined,
                optimisticTransactionDraft: undefined,
                personalDetails: mockPersonalDetails,
                recentWaypoints,
                targetPolicyTags,
                policyTagList: targetPolicyTags ?? {},
                currentUser: {accountID: RORY_ACCOUNT_ID, email: RORY_EMAIL},
                currentUserPersonalDetails: {accountID: RORY_ACCOUNT_ID, login: RORY_EMAIL},
                currentUserLocalCurrency: undefined,
                delegateAccountID: undefined,
                isTrackIntentUser: false,
                formatPhoneNumber,
                rules: undefined,
                policyDraft: undefined,
            });

            // Then the planner gets that chat, which it needs to build the onboarding data for a test-drive expense
            expect(planRequestMoneySpy).toHaveBeenCalledWith(expect.objectContaining({conciergeChat}));
            planRequestMoneySpy.mockRestore();
        });

        it('plans the duplicated cash expense with the given current user details', () => {
            // Given a cash expense to duplicate and current user details with a display name and avatar
            const planRequestMoneySpy = jest.spyOn(require('@libs/actions/IOU/TrackExpense'), 'planRequestMoney');
            const currentUserPersonalDetails = {accountID: RORY_ACCOUNT_ID, login: RORY_EMAIL, displayName: 'Rory Duplicator', avatar: 'https://example.com/rory-duplicator.png'};

            // When it is duplicated
            duplicateExpenseTransaction({
                isVendorMatchingBetaEnabled: false,
                personalDetailsByLogins: RORY_PERSONAL_DETAILS_BY_LOGINS,
                conciergeChat: undefined,
                getCurrencyDecimals: getCurrencyDecimalsLocal,
                participantsPolicyTags: {},
                transaction: {...mockTransaction, amount: mockTransaction.amount * -1},
                optimisticChatReportID: mockOptimisticChatReportID,
                optimisticIOUReportID: mockOptimisticIOUReportID,
                isASAPSubmitBetaEnabled: mockIsASAPSubmitBetaEnabled,
                introSelected: undefined,
                quickAction: undefined,
                policyRecentlyUsedCurrencies: [],
                isSelfTourViewed: false,
                customUnitPolicyID: '',
                targetPolicy: mockPolicy,
                targetPolicyCategories: fakePolicyCategories,
                targetReport: policyExpenseChat,
                existingTransactionDraft: undefined,
                optimisticTransactionDraft: undefined,
                personalDetails: mockPersonalDetails,
                recentWaypoints,
                targetPolicyTags,
                policyTagList: targetPolicyTags ?? {},
                currentUser: {accountID: RORY_ACCOUNT_ID, email: RORY_EMAIL},
                currentUserPersonalDetails,
                currentUserLocalCurrency: undefined,
                delegateAccountID: undefined,
                isTrackIntentUser: false,
                formatPhoneNumber,
                rules: undefined,
                policyDraft: undefined,
            });

            // Then the duplicate is planned with those current user details
            expect(planRequestMoneySpy).toHaveBeenCalledWith(expect.objectContaining({currentUserPersonalDetails}));
            planRequestMoneySpy.mockRestore();
        });

        it('should create a duplicate expense successfully', async () => {
            const {waypoints, ...restOfComment} = mockTransaction.comment ?? {};
            const mockCashExpenseTransaction = {
                ...mockTransaction,
                amount: mockTransaction.amount * -1,
                comment: {
                    ...restOfComment,
                },
            };

            await Onyx.clear();

            duplicateExpenseTransaction({
                isVendorMatchingBetaEnabled: false,
                personalDetailsByLogins: RORY_PERSONAL_DETAILS_BY_LOGINS,
                conciergeChat: undefined,
                transaction: mockCashExpenseTransaction,
                optimisticChatReportID: mockOptimisticChatReportID,
                optimisticIOUReportID: mockOptimisticIOUReportID,
                isASAPSubmitBetaEnabled: mockIsASAPSubmitBetaEnabled,
                introSelected: undefined,
                quickAction: undefined,
                policyRecentlyUsedCurrencies: [],
                isSelfTourViewed: false,
                customUnitPolicyID: '',
                targetPolicy: mockPolicy,
                targetPolicyCategories: fakePolicyCategories,
                targetReport: policyExpenseChat,
                existingTransactionDraft: undefined,
                optimisticTransactionDraft: undefined,
                personalDetails: mockPersonalDetails,
                recentWaypoints,
                targetPolicyTags,
                policyTagList: targetPolicyTags ?? {},
                currentUser: {accountID: RORY_ACCOUNT_ID, email: RORY_EMAIL},
                currentUserPersonalDetails: {accountID: RORY_ACCOUNT_ID, login: RORY_EMAIL},
                currentUserLocalCurrency: undefined,
                delegateAccountID: undefined,
                isTrackIntentUser: false,
                formatPhoneNumber,
                getCurrencyDecimals: getCurrencyDecimalsLocal,
                participantsPolicyTags: {},
                rules: undefined,
                policyDraft: undefined,
            });

            await waitForBatchedUpdates();

            let duplicatedTransaction: OnyxEntry<Transaction>;

            await getOnyxData({
                key: ONYXKEYS.COLLECTION.TRANSACTION,
                callback: (allTransactions) => {
                    duplicatedTransaction = Object.values(allTransactions ?? {}).find((t) => !!t);
                },
            });

            // Verify that a duplicated transaction was created
            expect(duplicatedTransaction).toBeDefined();
            expect(duplicatedTransaction?.transactionID).toBeDefined();
            // The duplicated transaction should have a different transactionID than the original
            expect(duplicatedTransaction?.transactionID).not.toBe(mockCashExpenseTransaction.transactionID);
        });

        it.each<{
            description: string;
            attendees: Attendee[] | undefined;
            modifiedAttendees?: Attendee[];
            expectedAttendees: Attendee[];
        }>([
            {description: 'blank placeholders', attendees: [{displayName: '', avatarUrl: ''}], expectedAttendees: []},
            {description: 'whitespace-only placeholders', attendees: [{email: '  ', displayName: ' \t ', avatarUrl: 'avatar.png'}], expectedAttendees: []},
            {
                description: 'mixed blank, name-only, and valid attendees',
                attendees: [
                    {displayName: '', avatarUrl: ''},
                    {displayName: 'Guest', avatarUrl: 'guest.png'},
                    {email: 'attendee@example.com', displayName: 'Attendee', avatarUrl: ''},
                ],
                expectedAttendees: [
                    {email: '', displayName: 'Guest', avatarUrl: 'guest.png'},
                    {email: 'attendee@example.com', displayName: 'Attendee', avatarUrl: ''},
                ],
            },
            {
                description: 'a name-only attendee with a missing avatar',
                attendees: [createMock<Attendee>({displayName: '  Guest  '})],
                expectedAttendees: [{email: '', displayName: 'Guest', avatarUrl: ''}],
            },
            {
                description: 'an email-only attendee',
                attendees: [createMock<Attendee>({email: '  attendee@example.com  '})],
                expectedAttendees: [{email: 'attendee@example.com', displayName: 'attendee@example.com', avatarUrl: ''}],
            },
            {
                description: 'valid attendees',
                attendees: [{email: 'attendee@example.com', displayName: 'Attendee', avatarUrl: ''}],
                expectedAttendees: [{email: 'attendee@example.com', displayName: 'Attendee', avatarUrl: ''}],
            },
            {description: 'missing attendees', attendees: undefined, expectedAttendees: []},
            {description: 'an empty attendee list', attendees: [], expectedAttendees: []},
            {
                description: 'blank modified attendees overriding valid originals',
                attendees: [{email: 'attendee@example.com', displayName: 'Attendee', avatarUrl: ''}],
                modifiedAttendees: [{displayName: '', avatarUrl: ''}],
                expectedAttendees: [],
            },
            {
                description: 'empty modified attendees overriding valid originals',
                attendees: [{email: 'attendee@example.com', displayName: 'Attendee', avatarUrl: ''}],
                modifiedAttendees: [],
                expectedAttendees: [],
            },
        ])('sanitizes attendees when duplicating an expense with $description', async ({attendees, modifiedAttendees, expectedAttendees}) => {
            // Given saved attendees that may have blank placeholders or missing API fields
            const sourceTransaction: Transaction = {
                ...mockTransaction,
                amount: -1000,
                comment: {attendees},
                modifiedAttendees,
            };
            await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION}${sourceTransaction.transactionID}`, sourceTransaction);

            // When the expense is duplicated through the creation planner
            duplicateExpenseTransaction({
                isVendorMatchingBetaEnabled: false,
                personalDetailsByLogins: RORY_PERSONAL_DETAILS_BY_LOGINS,
                conciergeChat: undefined,
                transaction: sourceTransaction,
                optimisticChatReportID: mockOptimisticChatReportID,
                optimisticIOUReportID: mockOptimisticIOUReportID,
                isASAPSubmitBetaEnabled: mockIsASAPSubmitBetaEnabled,
                introSelected: undefined,
                quickAction: undefined,
                policyRecentlyUsedCurrencies: [],
                isSelfTourViewed: false,
                customUnitPolicyID: '',
                targetPolicy: mockPolicy,
                targetPolicyCategories: fakePolicyCategories,
                targetReport: policyExpenseChat,
                existingTransactionDraft: undefined,
                optimisticTransactionDraft: undefined,
                personalDetails: mockPersonalDetails,
                recentWaypoints,
                targetPolicyTags,
                policyTagList: targetPolicyTags ?? {},
                currentUser: {accountID: RORY_ACCOUNT_ID, email: RORY_EMAIL},
                currentUserPersonalDetails: {accountID: RORY_ACCOUNT_ID, login: RORY_EMAIL},
                currentUserLocalCurrency: undefined,
                delegateAccountID: undefined,
                isTrackIntentUser: false,
                formatPhoneNumber,
                getCurrencyDecimals: getCurrencyDecimalsLocal,
                participantsPolicyTags: {},
                rules: undefined,
                policyDraft: undefined,
            });
            await waitForBatchedUpdates();

            // Then the request and optimistic copy have the required fields without modifying the source
            const requestCalls = writeSpy.mock.calls.filter(isWriteMockCallForCommand(WRITE_COMMANDS.REQUEST_MONEY));
            expect(requestCalls).toHaveLength(1);
            const [, params] = getRequiredWriteCall(requestCalls);
            expect(JSON.parse(String(params.attendees))).toEqual(expectedAttendees);
            const duplicate = await getOnyxValue(`${ONYXKEYS.COLLECTION.TRANSACTION}${String(params.transactionID)}`);
            expect(duplicate?.comment?.attendees).toEqual(expectedAttendees);
            expect(await getOnyxValue(`${ONYXKEYS.COLLECTION.TRANSACTION}${sourceTransaction.transactionID}`)).toEqual(sourceTransaction);
        });

        it('should add the duplicate to the open expense report passed as targetReport', async () => {
            // Given an open expense report on a workspace, while the workspace chat points at a different report
            const sourcePolicy: Policy = {...createRandomPolicy(42), type: CONST.POLICY.TYPE.TEAM, role: CONST.POLICY.ROLE.USER, pendingAction: null, autoReporting: false};
            const sourceChatReport: Report = {
                ...createRandomReport(42, CONST.REPORT.CHAT_TYPE.POLICY_EXPENSE_CHAT),
                policyID: sourcePolicy.id,
                ownerAccountID: RORY_ACCOUNT_ID,
                iouReportID: 'another-report',
                hasOutstandingChildRequest: false,
            };
            const sourceExpenseReport: Report = {
                ...createRandomReport(43, undefined),
                type: CONST.REPORT.TYPE.EXPENSE,
                policyID: sourcePolicy.id,
                chatReportID: sourceChatReport.reportID,
                ownerAccountID: RORY_ACCOUNT_ID,
                stateNum: CONST.REPORT.STATE_NUM.OPEN,
                statusNum: CONST.REPORT.STATUS_NUM.OPEN,
                errorFields: undefined,
                pendingFields: undefined,
            };
            const {waypoints, ...restOfComment} = mockTransaction.comment ?? {};
            // Expense reports store a refund and its edited tax with the opposite sign to their displayed values
            const sourceTransaction: Transaction = {
                ...mockTransaction,
                reportID: sourceExpenseReport.reportID,
                amount: 1000,
                taxAmount: 48,
                taxCode: 'tax-rate-5',
                comment: restOfComment,
            };

            await Onyx.set(ONYXKEYS.SESSION, {accountID: RORY_ACCOUNT_ID, email: RORY_EMAIL});
            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${sourcePolicy.id}`, sourcePolicy);
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${sourceChatReport.reportID}`, sourceChatReport);
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${sourceExpenseReport.reportID}`, sourceExpenseReport);
            await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION}${sourceTransaction.transactionID}`, sourceTransaction);
            await waitForBatchedUpdates();

            // When the expense is duplicated with that expense report as the target
            duplicateExpenseTransaction({
                isVendorMatchingBetaEnabled: false,
                personalDetailsByLogins: RORY_PERSONAL_DETAILS_BY_LOGINS,
                conciergeChat: undefined,
                transaction: sourceTransaction,
                optimisticChatReportID: mockOptimisticChatReportID,
                optimisticIOUReportID: mockOptimisticIOUReportID,
                isASAPSubmitBetaEnabled: mockIsASAPSubmitBetaEnabled,
                introSelected: undefined,
                quickAction: undefined,
                policyRecentlyUsedCurrencies: [],
                isSelfTourViewed: false,
                customUnitPolicyID: sourcePolicy.id,
                targetPolicy: sourcePolicy,
                targetPolicyCategories: fakePolicyCategories,
                targetReport: sourceExpenseReport,
                existingTransactionDraft: undefined,
                optimisticTransactionDraft: undefined,
                personalDetails: mockPersonalDetails,
                recentWaypoints,
                targetPolicyTags: {},
                policyTagList: {},
                currentUser: {accountID: RORY_ACCOUNT_ID, email: RORY_EMAIL},
                currentUserPersonalDetails: {accountID: RORY_ACCOUNT_ID, login: RORY_EMAIL},
                currentUserLocalCurrency: undefined,
                delegateAccountID: undefined,
                isTrackIntentUser: false,
                formatPhoneNumber,
                getCurrencyDecimals: getCurrencyDecimalsLocal,
                participantsPolicyTags: {},
                rules: undefined,
                policyDraft: undefined,
            });
            await waitForBatchedUpdates();

            // Then the duplicate is requested on the source expense report, not on the report the workspace chat points at
            expect(writeSpy).toHaveBeenCalledWith(
                WRITE_COMMANDS.REQUEST_MONEY,
                expect.objectContaining({iouReportID: sourceExpenseReport.reportID, amount: -1000, signedTaxAmount: -48, taxCode: sourceTransaction.taxCode}),
                expect.objectContaining({}),
            );
            const [, params] = getRequiredWriteCall(writeSpy.mock.calls);
            expect(params).not.toHaveProperty('taxAmount');
            const duplicate = await getOnyxValue(`${ONYXKEYS.COLLECTION.TRANSACTION}${String(params.transactionID)}`);
            expect(duplicate).toEqual(expect.objectContaining({amount: 1000, taxAmount: 48, taxCode: sourceTransaction.taxCode}));
            expect(await getOnyxValue(`${ONYXKEYS.COLLECTION.TRANSACTION}${sourceTransaction.transactionID}`)).toEqual(sourceTransaction);
        });

        it('should create a duplicate time expense successfully', async () => {
            const transactionID = 'time-1';
            const HOURLY_RATE = 9.99;
            const HOURS_WORKED = 15;
            const AMOUNT_CENTS = Math.round(HOURS_WORKED * HOURLY_RATE * 100);

            const mockTimeExpenseTransaction = {
                ...mockTransaction,
                transactionID,
                amount: AMOUNT_CENTS,
                iouRequestType: CONST.IOU.REQUEST_TYPE.TIME,
                comment: {
                    type: 'time' as const,
                    units: {
                        unit: 'h' as const,
                        count: HOURS_WORKED,
                        rate: HOURLY_RATE,
                    },
                },
            };

            await Onyx.clear();

            duplicateExpenseTransaction({
                isVendorMatchingBetaEnabled: false,
                personalDetailsByLogins: RORY_PERSONAL_DETAILS_BY_LOGINS,
                conciergeChat: undefined,
                transaction: mockTimeExpenseTransaction,
                optimisticChatReportID: mockOptimisticChatReportID,
                optimisticIOUReportID: mockOptimisticIOUReportID,
                isASAPSubmitBetaEnabled: mockIsASAPSubmitBetaEnabled,
                introSelected: undefined,
                quickAction: undefined,
                policyRecentlyUsedCurrencies: [],
                isSelfTourViewed: false,
                customUnitPolicyID: '',
                targetPolicy: mockPolicy,
                targetPolicyCategories: fakePolicyCategories,
                targetReport: policyExpenseChat,
                existingTransactionDraft: undefined,
                optimisticTransactionDraft: undefined,
                personalDetails: mockPersonalDetails,
                recentWaypoints,
                targetPolicyTags,
                policyTagList: targetPolicyTags ?? {},
                currentUser: {accountID: RORY_ACCOUNT_ID, email: RORY_EMAIL},
                currentUserPersonalDetails: {accountID: RORY_ACCOUNT_ID, login: RORY_EMAIL},
                currentUserLocalCurrency: undefined,
                delegateAccountID: undefined,
                isTrackIntentUser: false,
                formatPhoneNumber,
                getCurrencyDecimals: getCurrencyDecimalsLocal,
                participantsPolicyTags: {},
                rules: undefined,
                policyDraft: undefined,
            });

            await waitForBatchedUpdates();

            let duplicatedTransaction: OnyxEntry<Transaction>;

            await getOnyxData({
                key: ONYXKEYS.COLLECTION.TRANSACTION,
                callback: (allTransactions) => {
                    const transactions = Object.values(allTransactions ?? {}).filter((t) => !!t);
                    expect(transactions).toHaveLength(1);
                    duplicatedTransaction = transactions.at(0);
                },
            });

            expect(duplicatedTransaction?.transactionID).not.toBe(transactionID);
            expect(duplicatedTransaction?.comment?.units?.count).toEqual(HOURS_WORKED);
            expect(duplicatedTransaction?.comment?.units?.rate).toEqual(HOURLY_RATE);
            expect(duplicatedTransaction?.comment?.units?.unit).toBe('h');
            expect(duplicatedTransaction?.comment?.type).toBe('time');
            expect(isTimeRequest(duplicatedTransaction)).toBeTruthy();
        });

        it('should duplicate a scan expense as a manual expense when a target workspace is provided', async () => {
            const transactionID = 'scan-workspace-1';
            const mockScanExpenseTransaction = {
                ...mockTransaction,
                transactionID,
                amount: mockTransaction.amount * -1,
                iouRequestType: CONST.IOU.REQUEST_TYPE.SCAN,
                receipt: {source: 'https://example.com/receipt.jpg', state: CONST.IOU.RECEIPT_STATE.OPEN},
            };

            await Onyx.clear();

            duplicateExpenseTransaction({
                isVendorMatchingBetaEnabled: false,
                personalDetailsByLogins: RORY_PERSONAL_DETAILS_BY_LOGINS,
                conciergeChat: undefined,
                transaction: mockScanExpenseTransaction,
                optimisticChatReportID: mockOptimisticChatReportID,
                optimisticIOUReportID: mockOptimisticIOUReportID,
                isASAPSubmitBetaEnabled: mockIsASAPSubmitBetaEnabled,
                introSelected: undefined,
                quickAction: undefined,
                policyRecentlyUsedCurrencies: [],
                isSelfTourViewed: false,
                customUnitPolicyID: '',
                targetPolicy: mockPolicy,
                targetPolicyCategories: fakePolicyCategories,
                targetReport: policyExpenseChat,
                existingTransactionDraft: undefined,
                optimisticTransactionDraft: undefined,
                personalDetails: mockPersonalDetails,
                recentWaypoints,
                targetPolicyTags,
                policyTagList: targetPolicyTags ?? {},
                currentUser: {accountID: RORY_ACCOUNT_ID, email: RORY_EMAIL},
                currentUserPersonalDetails: {accountID: RORY_ACCOUNT_ID, login: RORY_EMAIL},
                currentUserLocalCurrency: undefined,
                delegateAccountID: undefined,
                isTrackIntentUser: false,
                formatPhoneNumber,
                getCurrencyDecimals: getCurrencyDecimalsLocal,
                participantsPolicyTags: {},
                rules: undefined,
                policyDraft: undefined,
            });

            await waitForBatchedUpdates();

            let duplicatedTransaction: OnyxEntry<Transaction>;
            await getOnyxData({
                key: ONYXKEYS.COLLECTION.TRANSACTION,
                callback: (allTransactions) => {
                    duplicatedTransaction = Object.values(allTransactions ?? {}).find((t) => !!t);
                },
            });

            expect(duplicatedTransaction?.transactionID).not.toBe(transactionID);
            expect(duplicatedTransaction?.iouRequestType).toBe(CONST.IOU.REQUEST_TYPE.MANUAL);
        });

        it('should duplicate a scan expense as a manual expense when no targetPolicy is provided', async () => {
            const transactionID = 'scan-unreported-1';
            const mockScanExpenseTransaction = {
                ...mockTransaction,
                transactionID,
                amount: mockTransaction.amount * -1,
                iouRequestType: CONST.IOU.REQUEST_TYPE.SCAN,
                receipt: {source: 'https://example.com/receipt.jpg', state: CONST.IOU.RECEIPT_STATE.OPEN},
            };

            await Onyx.clear();

            duplicateExpenseTransaction({
                isVendorMatchingBetaEnabled: false,
                personalDetailsByLogins: RORY_PERSONAL_DETAILS_BY_LOGINS,
                conciergeChat: undefined,
                transaction: mockScanExpenseTransaction,
                optimisticChatReportID: mockOptimisticChatReportID,
                optimisticIOUReportID: mockOptimisticIOUReportID,
                isASAPSubmitBetaEnabled: mockIsASAPSubmitBetaEnabled,
                introSelected: undefined,
                quickAction: undefined,
                policyRecentlyUsedCurrencies: [],
                isSelfTourViewed: false,
                customUnitPolicyID: '',
                targetPolicy: undefined,
                targetPolicyCategories: undefined,
                targetReport: undefined,
                existingTransactionDraft: undefined,
                optimisticTransactionDraft: undefined,
                personalDetails: {},
                recentWaypoints,
                targetPolicyTags,
                policyTagList: targetPolicyTags ?? {},
                currentUser: {accountID: RORY_ACCOUNT_ID, email: RORY_EMAIL},
                currentUserPersonalDetails: {accountID: RORY_ACCOUNT_ID, login: RORY_EMAIL},
                currentUserLocalCurrency: undefined,
                delegateAccountID: undefined,
                isTrackIntentUser: false,
                formatPhoneNumber,
                getCurrencyDecimals: getCurrencyDecimalsLocal,
                participantsPolicyTags: {},
                rules: undefined,
                policyDraft: undefined,
            });

            await waitForBatchedUpdates();

            let duplicatedTransaction: OnyxEntry<Transaction>;
            await getOnyxData({
                key: ONYXKEYS.COLLECTION.TRANSACTION,
                callback: (allTransactions) => {
                    duplicatedTransaction = Object.values(allTransactions ?? {}).find((t) => !!t);
                },
            });

            expect(duplicatedTransaction?.transactionID).not.toBe(transactionID);
            expect(duplicatedTransaction?.iouRequestType).toBe(CONST.IOU.REQUEST_TYPE.MANUAL);
        });

        it.each([
            ['no target policy is provided', undefined, 'reported-source'],
            ['a target policy is provided for an unreported source', mockPolicy, CONST.REPORT.UNREPORTED_REPORT_ID],
        ])('should duplicate a GPS distance expense as manual distance when %s', async (_description, targetPolicy, reportID) => {
            const transactionID = 'gps-unreported-1';
            const mockGPSDistanceTransaction = {
                ...mockTransaction,
                transactionID,
                reportID,
                amount: mockTransaction.amount * -1,
                iouRequestType: CONST.IOU.REQUEST_TYPE.DISTANCE_GPS,
                comment: {
                    type: CONST.TRANSACTION.TYPE.CUSTOM_UNIT,
                    customUnit: {
                        distanceUnit: CONST.CUSTOM_UNITS.DISTANCE_UNIT_MILES,
                        name: CONST.CUSTOM_UNITS.NAME_DISTANCE,
                        quantity: 56.78,
                    },
                    waypoints: {
                        waypoint0: {address: 'Start', lat: 37.7749, lng: -122.4194},
                        waypoint1: {address: 'End', lat: 34.0522, lng: -118.2437},
                    },
                },
            };

            await Onyx.clear();

            duplicateExpenseTransaction({
                isVendorMatchingBetaEnabled: false,
                personalDetailsByLogins: RORY_PERSONAL_DETAILS_BY_LOGINS,
                conciergeChat: undefined,
                transaction: mockGPSDistanceTransaction,
                optimisticChatReportID: mockOptimisticChatReportID,
                optimisticIOUReportID: mockOptimisticIOUReportID,
                isASAPSubmitBetaEnabled: mockIsASAPSubmitBetaEnabled,
                introSelected: undefined,
                quickAction: undefined,
                policyRecentlyUsedCurrencies: [],
                isSelfTourViewed: false,
                customUnitPolicyID: targetPolicy?.id,
                targetPolicy,
                targetPolicyCategories: targetPolicy ? fakePolicyCategories : undefined,
                targetReport: targetPolicy ? policyExpenseChat : undefined,
                existingTransactionDraft: undefined,
                optimisticTransactionDraft: undefined,
                personalDetails: {},
                recentWaypoints,
                targetPolicyTags,
                policyTagList: targetPolicyTags ?? {},
                currentUser: {accountID: RORY_ACCOUNT_ID, email: RORY_EMAIL},
                currentUserPersonalDetails: {accountID: RORY_ACCOUNT_ID, login: RORY_EMAIL},
                currentUserLocalCurrency: undefined,
                delegateAccountID: undefined,
                isTrackIntentUser: false,
                formatPhoneNumber,
                getCurrencyDecimals: getCurrencyDecimalsLocal,
                participantsPolicyTags: {},
                rules: undefined,
                policyDraft: undefined,
            });

            await waitForBatchedUpdates();

            const trackExpenseCall = writeSpy.mock.calls.find(isWriteMockCallForCommand(WRITE_COMMANDS.TRACK_EXPENSE));
            expect(trackExpenseCall).toBeDefined();
            expect(trackExpenseCall?.[1]).toEqual(
                expect.objectContaining({
                    distance: 56.78,
                    distanceRequestType: CONST.IOU.REQUEST_TYPE.DISTANCE_MANUAL,
                    waypoints: undefined,
                }),
            );

            let duplicatedTransaction: OnyxEntry<Transaction>;
            await getOnyxData({
                key: ONYXKEYS.COLLECTION.TRANSACTION,
                callback: (allTransactions) => {
                    duplicatedTransaction = Object.values(allTransactions ?? {}).find((t) => !!t);
                },
            });

            expect(duplicatedTransaction?.transactionID).not.toBe(transactionID);
            expect(duplicatedTransaction?.iouRequestType).toBe(CONST.IOU.REQUEST_TYPE.DISTANCE_MANUAL);
            expect(duplicatedTransaction?.comment?.waypoints).toBeUndefined();
            expect(duplicatedTransaction?.comment?.customUnit?.quantity).toBe(56.78);
        });

        it('should keep reported workspace GPS distance duplicates as GPS with waypoints', async () => {
            const transactionID = 'gps-reported-1';
            const mockGPSDistanceTransaction = {
                ...mockTransaction,
                transactionID,
                reportID: 'reported-gps-report',
                amount: mockTransaction.amount * -1,
                iouRequestType: CONST.IOU.REQUEST_TYPE.DISTANCE_GPS,
                comment: {
                    type: CONST.TRANSACTION.TYPE.CUSTOM_UNIT,
                    customUnit: {
                        distanceUnit: CONST.CUSTOM_UNITS.DISTANCE_UNIT_MILES,
                        name: CONST.CUSTOM_UNITS.NAME_DISTANCE,
                        quantity: 56.78,
                    },
                    waypoints: {
                        waypoint0: {address: 'Start', lat: 37.7749, lng: -122.4194},
                        waypoint1: {address: 'End', lat: 34.0522, lng: -118.2437},
                    },
                },
            };

            await Onyx.clear();

            duplicateExpenseTransaction({
                isVendorMatchingBetaEnabled: false,
                personalDetailsByLogins: RORY_PERSONAL_DETAILS_BY_LOGINS,
                conciergeChat: undefined,
                transaction: mockGPSDistanceTransaction,
                optimisticChatReportID: mockOptimisticChatReportID,
                optimisticIOUReportID: mockOptimisticIOUReportID,
                isASAPSubmitBetaEnabled: mockIsASAPSubmitBetaEnabled,
                introSelected: undefined,
                quickAction: undefined,
                policyRecentlyUsedCurrencies: [],
                isSelfTourViewed: false,
                customUnitPolicyID: mockPolicy.id,
                targetPolicy: mockPolicy,
                targetPolicyCategories: fakePolicyCategories,
                targetReport: policyExpenseChat,
                existingTransactionDraft: undefined,
                optimisticTransactionDraft: undefined,
                personalDetails: {},
                recentWaypoints,
                targetPolicyTags,
                policyTagList: targetPolicyTags ?? {},
                currentUser: {accountID: RORY_ACCOUNT_ID, email: RORY_EMAIL},
                currentUserPersonalDetails: {accountID: RORY_ACCOUNT_ID, login: RORY_EMAIL},
                currentUserLocalCurrency: undefined,
                delegateAccountID: undefined,
                isTrackIntentUser: false,
                formatPhoneNumber,
                getCurrencyDecimals: getCurrencyDecimalsLocal,
                participantsPolicyTags: {},
                rules: undefined,
                policyDraft: undefined,
            });

            await waitForBatchedUpdates();

            const distanceCall = writeSpy.mock.calls.find(isWriteMockCallForCommand(WRITE_COMMANDS.CREATE_DISTANCE_REQUEST));
            expect(distanceCall).toBeDefined();
            expect(writeSpy.mock.calls.find(isWriteMockCallForCommand(WRITE_COMMANDS.TRACK_EXPENSE))).toBeUndefined();
            expect(distanceCall?.[1]).toEqual(
                expect.objectContaining({
                    distanceRequestType: CONST.IOU.REQUEST_TYPE.DISTANCE_GPS,
                }),
            );
            expect(distanceCall?.[1]?.waypoints).toBeDefined();
            expect(distanceCall?.[1]?.waypoints).not.toBe('null');

            let duplicatedTransaction: OnyxEntry<Transaction>;
            await getOnyxData({
                key: ONYXKEYS.COLLECTION.TRANSACTION,
                callback: (allTransactions) => {
                    duplicatedTransaction = Object.values(allTransactions ?? {}).find((t) => !!t);
                },
            });

            expect(duplicatedTransaction?.transactionID).not.toBe(transactionID);
            expect(duplicatedTransaction?.iouRequestType).toBe(CONST.IOU.REQUEST_TYPE.DISTANCE_GPS);
        });

        it('should create a duplicate expense successfully (previously with transaction drafts)', async () => {
            const {waypoints, ...restOfComment} = mockTransaction.comment ?? {};
            const mockCashExpenseTransaction = {
                ...mockTransaction,
                amount: mockTransaction.amount * -1,
                comment: {
                    ...restOfComment,
                },
            };

            await Onyx.clear();

            duplicateExpenseTransaction({
                isVendorMatchingBetaEnabled: false,
                personalDetailsByLogins: RORY_PERSONAL_DETAILS_BY_LOGINS,
                conciergeChat: undefined,
                transaction: mockCashExpenseTransaction,
                optimisticChatReportID: mockOptimisticChatReportID,
                optimisticIOUReportID: mockOptimisticIOUReportID,
                isASAPSubmitBetaEnabled: mockIsASAPSubmitBetaEnabled,
                introSelected: undefined,
                quickAction: undefined,
                policyRecentlyUsedCurrencies: [],
                isSelfTourViewed: false,
                customUnitPolicyID: '',
                targetPolicy: mockPolicy,
                targetPolicyCategories: fakePolicyCategories,
                targetReport: policyExpenseChat,
                existingTransactionDraft: undefined,
                optimisticTransactionDraft: undefined,
                personalDetails: {},
                recentWaypoints: [],
                targetPolicyTags,
                policyTagList: targetPolicyTags ?? {},
                currentUser: {accountID: RORY_ACCOUNT_ID, email: RORY_EMAIL},
                currentUserPersonalDetails: {accountID: RORY_ACCOUNT_ID, login: RORY_EMAIL},
                currentUserLocalCurrency: undefined,
                delegateAccountID: undefined,
                isTrackIntentUser: false,
                formatPhoneNumber,
                getCurrencyDecimals: getCurrencyDecimalsLocal,
                participantsPolicyTags: {},
                rules: undefined,
                policyDraft: undefined,
            });

            await waitForBatchedUpdates();

            let duplicatedTransaction: OnyxEntry<Transaction>;

            await getOnyxData({
                key: ONYXKEYS.COLLECTION.TRANSACTION,
                callback: (allTransactions) => {
                    duplicatedTransaction = Object.values(allTransactions ?? {}).find((t) => !!t);
                },
            });

            // Verify that a duplicated transaction was created
            expect(duplicatedTransaction).toBeDefined();
            expect(duplicatedTransaction?.transactionID).toBeDefined();
            // The duplicated transaction should have a different transactionID than the original
            expect(duplicatedTransaction?.transactionID).not.toBe(mockCashExpenseTransaction.transactionID);
        });

        it('should create a duplicate expense successfully (previously with undefined transaction drafts)', async () => {
            const {waypoints, ...restOfComment} = mockTransaction.comment ?? {};
            const mockCashExpenseTransaction = {
                ...mockTransaction,
                amount: mockTransaction.amount * -1,
                comment: {
                    ...restOfComment,
                },
            };

            await Onyx.clear();

            duplicateExpenseTransaction({
                isVendorMatchingBetaEnabled: false,
                personalDetailsByLogins: RORY_PERSONAL_DETAILS_BY_LOGINS,
                conciergeChat: undefined,
                transaction: mockCashExpenseTransaction,
                optimisticChatReportID: mockOptimisticChatReportID,
                optimisticIOUReportID: mockOptimisticIOUReportID,
                isASAPSubmitBetaEnabled: mockIsASAPSubmitBetaEnabled,
                introSelected: undefined,
                quickAction: undefined,
                policyRecentlyUsedCurrencies: [],
                targetPolicy: mockPolicy,
                targetPolicyCategories: fakePolicyCategories,
                targetReport: policyExpenseChat,
                isSelfTourViewed: false,
                existingTransactionDraft: undefined,
                optimisticTransactionDraft: undefined,
                personalDetails: {},
                recentWaypoints: [],
                targetPolicyTags,
                policyTagList: targetPolicyTags ?? {},
                currentUser: {accountID: RORY_ACCOUNT_ID, email: RORY_EMAIL},
                currentUserPersonalDetails: {accountID: RORY_ACCOUNT_ID, login: RORY_EMAIL},
                currentUserLocalCurrency: undefined,
                delegateAccountID: undefined,
                isTrackIntentUser: false,
                formatPhoneNumber,
                getCurrencyDecimals: getCurrencyDecimalsLocal,
                participantsPolicyTags: {},
                rules: undefined,
                policyDraft: undefined,
            });

            await waitForBatchedUpdates();

            let duplicatedTransaction: OnyxEntry<Transaction>;

            await getOnyxData({
                key: ONYXKEYS.COLLECTION.TRANSACTION,
                callback: (allTransactions) => {
                    duplicatedTransaction = Object.values(allTransactions ?? {}).find((t) => !!t);
                },
            });

            // Verify that a duplicated transaction was created
            expect(duplicatedTransaction).toBeDefined();
            expect(duplicatedTransaction?.transactionID).toBeDefined();
            expect(duplicatedTransaction?.transactionID).not.toBe(mockCashExpenseTransaction.transactionID);
        });

        it('should create a duplicate time expense successfully (previously with transaction drafts)', async () => {
            const transactionID = 'time-2';
            const HOURLY_RATE = 12.5;
            const HOURS_WORKED = 8;
            const AMOUNT_CENTS = Math.round(HOURS_WORKED * HOURLY_RATE * 100);

            const mockTimeExpenseTransaction = {
                ...mockTransaction,
                transactionID,
                amount: AMOUNT_CENTS,
                iouRequestType: CONST.IOU.REQUEST_TYPE.TIME,
                comment: {
                    type: 'time' as const,
                    units: {
                        unit: 'h' as const,
                        count: HOURS_WORKED,
                        rate: HOURLY_RATE,
                    },
                },
            };

            await Onyx.clear();

            duplicateExpenseTransaction({
                isVendorMatchingBetaEnabled: false,
                personalDetailsByLogins: RORY_PERSONAL_DETAILS_BY_LOGINS,
                conciergeChat: undefined,
                transaction: mockTimeExpenseTransaction,
                optimisticChatReportID: mockOptimisticChatReportID,
                optimisticIOUReportID: mockOptimisticIOUReportID,
                isASAPSubmitBetaEnabled: mockIsASAPSubmitBetaEnabled,
                introSelected: undefined,
                quickAction: undefined,
                policyRecentlyUsedCurrencies: [],
                targetPolicy: mockPolicy,
                targetPolicyCategories: fakePolicyCategories,
                targetReport: policyExpenseChat,
                isSelfTourViewed: false,
                existingTransactionDraft: undefined,
                optimisticTransactionDraft: undefined,
                personalDetails: {},
                recentWaypoints: [],
                targetPolicyTags,
                policyTagList: targetPolicyTags ?? {},
                currentUser: {accountID: RORY_ACCOUNT_ID, email: RORY_EMAIL},
                currentUserPersonalDetails: {accountID: RORY_ACCOUNT_ID, login: RORY_EMAIL},
                currentUserLocalCurrency: undefined,
                delegateAccountID: undefined,
                isTrackIntentUser: false,
                formatPhoneNumber,
                getCurrencyDecimals: getCurrencyDecimalsLocal,
                participantsPolicyTags: {},
                rules: undefined,
                policyDraft: undefined,
            });

            await waitForBatchedUpdates();

            let duplicatedTransaction: OnyxEntry<Transaction>;

            await getOnyxData({
                key: ONYXKEYS.COLLECTION.TRANSACTION,
                callback: (allTransactions) => {
                    const transactions = Object.values(allTransactions ?? {}).filter((t) => !!t);
                    expect(transactions).toHaveLength(1);
                    duplicatedTransaction = transactions.at(0);
                },
            });

            expect(duplicatedTransaction?.transactionID).not.toBe(transactionID);
            expect(duplicatedTransaction?.comment?.units?.count).toEqual(HOURS_WORKED);
            expect(duplicatedTransaction?.comment?.units?.rate).toEqual(HOURLY_RATE);
            expect(duplicatedTransaction?.comment?.units?.unit).toBe('h');
            expect(duplicatedTransaction?.comment?.type).toBe('time');
            expect(isTimeRequest(duplicatedTransaction)).toBeTruthy();
        });

        it('should return early when transaction is undefined', async () => {
            await Onyx.clear();

            duplicateExpenseTransaction({
                isVendorMatchingBetaEnabled: false,
                personalDetailsByLogins: RORY_PERSONAL_DETAILS_BY_LOGINS,
                conciergeChat: undefined,
                transaction: undefined,
                optimisticChatReportID: mockOptimisticChatReportID,
                optimisticIOUReportID: mockOptimisticIOUReportID,
                isASAPSubmitBetaEnabled: mockIsASAPSubmitBetaEnabled,
                introSelected: undefined,
                quickAction: undefined,
                policyRecentlyUsedCurrencies: [],
                isSelfTourViewed: false,
                customUnitPolicyID: '',
                targetPolicy: mockPolicy,
                targetPolicyCategories: fakePolicyCategories,
                targetReport: policyExpenseChat,
                existingTransactionDraft: undefined,
                optimisticTransactionDraft: undefined,
                personalDetails: {},
                recentWaypoints: [],
                targetPolicyTags,
                policyTagList: targetPolicyTags ?? {},
                currentUser: {accountID: RORY_ACCOUNT_ID, email: RORY_EMAIL},
                currentUserPersonalDetails: {accountID: RORY_ACCOUNT_ID, login: RORY_EMAIL},
                currentUserLocalCurrency: undefined,
                delegateAccountID: undefined,
                isTrackIntentUser: false,
                formatPhoneNumber,
                getCurrencyDecimals: getCurrencyDecimalsLocal,
                participantsPolicyTags: {},
                rules: undefined,
                policyDraft: undefined,
            });

            await waitForBatchedUpdates();

            // Verify API was NOT called since transaction is undefined
            expect(writeSpy).not.toHaveBeenCalled();
        });

        it('should call trackExpense when no targetPolicy is provided', async () => {
            const {waypoints, ...restOfComment} = mockTransaction.comment ?? {};
            const mockCashExpenseTransaction = {
                ...mockTransaction,
                amount: mockTransaction.amount * -1,
                comment: {
                    ...restOfComment,
                },
            };

            await Onyx.clear();

            duplicateExpenseTransaction({
                isVendorMatchingBetaEnabled: false,
                personalDetailsByLogins: RORY_PERSONAL_DETAILS_BY_LOGINS,
                conciergeChat: undefined,
                transaction: mockCashExpenseTransaction,
                optimisticChatReportID: mockOptimisticChatReportID,
                optimisticIOUReportID: mockOptimisticIOUReportID,
                isASAPSubmitBetaEnabled: mockIsASAPSubmitBetaEnabled,
                introSelected: undefined,
                quickAction: undefined,
                policyRecentlyUsedCurrencies: [],
                isSelfTourViewed: false,
                customUnitPolicyID: '',
                targetPolicy: undefined,
                targetPolicyCategories: undefined,
                targetReport: undefined,
                existingTransactionDraft: undefined,
                optimisticTransactionDraft: undefined,
                personalDetails: {},
                recentWaypoints: [],
                targetPolicyTags,
                policyTagList: targetPolicyTags ?? {},
                currentUser: {accountID: RORY_ACCOUNT_ID, email: RORY_EMAIL},
                currentUserPersonalDetails: {accountID: RORY_ACCOUNT_ID, login: RORY_EMAIL},
                currentUserLocalCurrency: undefined,
                delegateAccountID: undefined,
                isTrackIntentUser: false,
                formatPhoneNumber,
                getCurrencyDecimals: getCurrencyDecimalsLocal,
                participantsPolicyTags: {},
                rules: undefined,
                policyDraft: undefined,
            });

            await waitForBatchedUpdates();

            // Verify API was called with TRACK_EXPENSE (trackExpense path, not requestMoney)
            expect(writeSpy).toHaveBeenCalledWith(WRITE_COMMANDS.TRACK_EXPENSE, expect.objectContaining({}), expect.objectContaining({}));
        });

        it('should call trackExpense when the source expense is unreported even though a targetPolicy is provided', async () => {
            const {waypoints, ...restOfComment} = mockTransaction.comment ?? {};
            const mockUnreportedTransaction = {
                ...mockTransaction,
                reportID: CONST.REPORT.UNREPORTED_REPORT_ID,
                amount: mockTransaction.amount * -1,
                comment: {
                    ...restOfComment,
                },
            };

            await Onyx.clear();

            duplicateExpenseTransaction({
                isVendorMatchingBetaEnabled: false,
                personalDetailsByLogins: RORY_PERSONAL_DETAILS_BY_LOGINS,
                conciergeChat: undefined,
                transaction: mockUnreportedTransaction,
                optimisticChatReportID: mockOptimisticChatReportID,
                optimisticIOUReportID: mockOptimisticIOUReportID,
                isASAPSubmitBetaEnabled: mockIsASAPSubmitBetaEnabled,
                introSelected: undefined,
                quickAction: undefined,
                policyRecentlyUsedCurrencies: [],
                isSelfTourViewed: false,
                customUnitPolicyID: '',
                targetPolicy: mockPolicy,
                targetPolicyCategories: fakePolicyCategories,
                targetReport: policyExpenseChat,
                existingTransactionDraft: undefined,
                optimisticTransactionDraft: undefined,
                personalDetails: mockPersonalDetails,
                recentWaypoints,
                targetPolicyTags,
                policyTagList: targetPolicyTags ?? {},
                currentUser: {accountID: RORY_ACCOUNT_ID, email: RORY_EMAIL},
                currentUserPersonalDetails: {accountID: RORY_ACCOUNT_ID, login: RORY_EMAIL},
                currentUserLocalCurrency: undefined,
                delegateAccountID: undefined,
                isTrackIntentUser: false,
                formatPhoneNumber,
                getCurrencyDecimals: getCurrencyDecimalsLocal,
                participantsPolicyTags: {},
                rules: undefined,
                policyDraft: undefined,
            });

            await waitForBatchedUpdates();

            expect(writeSpy).toHaveBeenCalledWith(WRITE_COMMANDS.TRACK_EXPENSE, expect.objectContaining({}), expect.objectContaining({}));
            expect(writeSpy).not.toHaveBeenCalledWith(WRITE_COMMANDS.REQUEST_MONEY, expect.objectContaining({}), expect.objectContaining({}));
        });

        it('should plan and commit a distance request for distance transactions', async () => {
            // Given a distance expense, which duplicates through the distance plan rather than through requestMoney
            const mockDistanceTransaction = {
                ...mockTransaction,
                amount: mockTransaction.amount * -1,
                iouRequestType: CONST.IOU.REQUEST_TYPE.DISTANCE_MAP,
                comment: {
                    type: 'customUnit' as const,
                    customUnit: {
                        name: CONST.CUSTOM_UNITS.NAME_DISTANCE,
                    },
                },
            };

            await Onyx.clear();

            // When it is duplicated on its own, outside a bulk action
            duplicateExpenseTransaction({
                isVendorMatchingBetaEnabled: false,
                personalDetailsByLogins: RORY_PERSONAL_DETAILS_BY_LOGINS,
                conciergeChat: undefined,
                transaction: mockDistanceTransaction,
                optimisticChatReportID: mockOptimisticChatReportID,
                optimisticIOUReportID: mockOptimisticIOUReportID,
                isASAPSubmitBetaEnabled: mockIsASAPSubmitBetaEnabled,
                introSelected: undefined,
                quickAction: undefined,
                policyRecentlyUsedCurrencies: [],
                isSelfTourViewed: false,
                customUnitPolicyID: '',
                targetPolicy: mockPolicy,
                targetPolicyCategories: fakePolicyCategories,
                targetReport: policyExpenseChat,
                existingTransactionDraft: undefined,
                optimisticTransactionDraft: undefined,
                personalDetails: mockPersonalDetails,
                recentWaypoints,
                targetPolicyTags,
                policyTagList: targetPolicyTags ?? {},
                currentUser: {accountID: RORY_ACCOUNT_ID, email: RORY_EMAIL},
                currentUserPersonalDetails: {accountID: RORY_ACCOUNT_ID, login: RORY_EMAIL},
                currentUserLocalCurrency: undefined,
                delegateAccountID: undefined,
                isTrackIntentUser: false,
                formatPhoneNumber,
                getCurrencyDecimals: getCurrencyDecimalsLocal,
                participantsPolicyTags: {},
                rules: undefined,
                policyDraft: undefined,
            });

            await waitForBatchedUpdates();

            // Then it is written through the distance command, and the action does not navigate
            expect(writeSpy).toHaveBeenCalledWith(WRITE_COMMANDS.CREATE_DISTANCE_REQUEST, expect.objectContaining({}), expect.objectContaining({}));
            expect(Navigation.dismissModal).not.toHaveBeenCalled();
        });

        it('plans a distance duplicate with the given optimistic transaction draft', async () => {
            // Given a distance expense to duplicate to a workspace and the draft at the optimistic transaction ID
            const planDistanceRequestSpy = jest.spyOn(require('@libs/actions/IOU/Split'), 'planDistanceRequest');
            const optimisticTransactionDraft: Transaction = {...createRandomTransaction(9), transactionID: CONST.IOU.OPTIMISTIC_TRANSACTION_ID};
            const mockDistanceTransaction = {
                ...mockTransaction,
                amount: mockTransaction.amount * -1,
                iouRequestType: CONST.IOU.REQUEST_TYPE.DISTANCE_MAP,
                comment: {type: 'customUnit' as const, customUnit: {name: CONST.CUSTOM_UNITS.NAME_DISTANCE}},
            };

            // When it is duplicated
            duplicateExpenseTransaction({
                isVendorMatchingBetaEnabled: false,
                personalDetailsByLogins: RORY_PERSONAL_DETAILS_BY_LOGINS,
                conciergeChat: undefined,
                transaction: mockDistanceTransaction,
                optimisticChatReportID: mockOptimisticChatReportID,
                optimisticIOUReportID: mockOptimisticIOUReportID,
                isASAPSubmitBetaEnabled: mockIsASAPSubmitBetaEnabled,
                introSelected: undefined,
                quickAction: undefined,
                policyRecentlyUsedCurrencies: [],
                isSelfTourViewed: false,
                customUnitPolicyID: '',
                targetPolicy: mockPolicy,
                targetPolicyCategories: fakePolicyCategories,
                targetReport: policyExpenseChat,
                existingTransactionDraft: undefined,
                optimisticTransactionDraft,
                personalDetails: mockPersonalDetails,
                recentWaypoints,
                targetPolicyTags,
                policyTagList: targetPolicyTags ?? {},
                currentUser: {accountID: RORY_ACCOUNT_ID, email: RORY_EMAIL},
                currentUserPersonalDetails: {accountID: RORY_ACCOUNT_ID, login: RORY_EMAIL},
                currentUserLocalCurrency: undefined,
                delegateAccountID: undefined,
                isTrackIntentUser: false,
                formatPhoneNumber,
                getCurrencyDecimals: getCurrencyDecimalsLocal,
                participantsPolicyTags: {},
                rules: undefined,
                policyDraft: undefined,
            });
            await waitForBatchedUpdates();

            // Then the distance request is planned with that draft
            expect(planDistanceRequestSpy).toHaveBeenCalledWith(expect.objectContaining({existingTransactionDraft: optimisticTransactionDraft}));
            planDistanceRequestSpy.mockRestore();
        });

        it('plans a self DM duplicate with the given optimistic transaction draft', async () => {
            // Given an expense to duplicate without a workspace and the draft at the optimistic transaction ID
            const planTrackExpenseSpy = jest.spyOn(require('@libs/actions/IOU/TrackExpense'), 'planTrackExpense');
            const optimisticTransactionDraft: Transaction = {...createRandomTransaction(9), transactionID: CONST.IOU.OPTIMISTIC_TRANSACTION_ID};
            const mockDistanceTransaction = {
                ...mockTransaction,
                amount: mockTransaction.amount * -1,
                iouRequestType: CONST.IOU.REQUEST_TYPE.DISTANCE_MAP,
                comment: {type: 'customUnit' as const, customUnit: {name: CONST.CUSTOM_UNITS.NAME_DISTANCE}},
            };

            // When it is duplicated
            duplicateExpenseTransaction({
                isVendorMatchingBetaEnabled: false,
                personalDetailsByLogins: RORY_PERSONAL_DETAILS_BY_LOGINS,
                conciergeChat: undefined,
                transaction: mockDistanceTransaction,
                optimisticChatReportID: mockOptimisticChatReportID,
                optimisticIOUReportID: mockOptimisticIOUReportID,
                isASAPSubmitBetaEnabled: mockIsASAPSubmitBetaEnabled,
                introSelected: undefined,
                quickAction: undefined,
                policyRecentlyUsedCurrencies: [],
                isSelfTourViewed: false,
                customUnitPolicyID: '',
                targetPolicy: undefined,
                targetPolicyCategories: fakePolicyCategories,
                targetReport: policyExpenseChat,
                existingTransactionDraft: undefined,
                optimisticTransactionDraft,
                personalDetails: mockPersonalDetails,
                recentWaypoints,
                targetPolicyTags,
                policyTagList: targetPolicyTags ?? {},
                currentUser: {accountID: RORY_ACCOUNT_ID, email: RORY_EMAIL},
                currentUserPersonalDetails: {accountID: RORY_ACCOUNT_ID, login: RORY_EMAIL},
                currentUserLocalCurrency: undefined,
                delegateAccountID: undefined,
                isTrackIntentUser: false,
                formatPhoneNumber,
                getCurrencyDecimals: getCurrencyDecimalsLocal,
                participantsPolicyTags: {},
                rules: undefined,
                policyDraft: undefined,
            });
            await waitForBatchedUpdates();

            // Then the tracked expense is planned with that draft
            expect(planTrackExpenseSpy).toHaveBeenCalledWith(expect.objectContaining({existingTransactionDraft: optimisticTransactionDraft}));
            planTrackExpenseSpy.mockRestore();
        });

        it('should not corrupt modifiedCreated or leak top-level Transaction fields when duplicating a distance expense', async () => {
            const transactionID = 'distance-shim-shape';
            const mockDistanceTransaction = {
                ...mockTransaction,
                transactionID,
                amount: -1000,
                iouRequestType: CONST.IOU.REQUEST_TYPE.DISTANCE_MAP,
                comment: {
                    type: 'customUnit' as const,
                    customUnit: {
                        name: CONST.CUSTOM_UNITS.NAME_DISTANCE,
                        distanceUnit: CONST.CUSTOM_UNITS.DISTANCE_UNIT_MILES,
                        quantity: 10,
                    },
                    waypoints: {waypoint0: {address: 'A', lat: 1, lng: 1, keyForList: 'wp0'}},
                },
            };

            await Onyx.clear();

            duplicateExpenseTransaction({
                isVendorMatchingBetaEnabled: false,
                personalDetailsByLogins: RORY_PERSONAL_DETAILS_BY_LOGINS,
                conciergeChat: undefined,
                transaction: mockDistanceTransaction,
                optimisticChatReportID: mockOptimisticChatReportID,
                optimisticIOUReportID: mockOptimisticIOUReportID,
                isASAPSubmitBetaEnabled: mockIsASAPSubmitBetaEnabled,
                introSelected: undefined,
                quickAction: undefined,
                policyRecentlyUsedCurrencies: [],
                isSelfTourViewed: false,
                customUnitPolicyID: '',
                targetPolicy: mockPolicy,
                targetPolicyCategories: fakePolicyCategories,
                targetReport: policyExpenseChat,
                existingTransactionDraft: undefined,
                optimisticTransactionDraft: undefined,
                personalDetails: mockPersonalDetails,
                recentWaypoints,
                targetPolicyTags,
                policyTagList: targetPolicyTags ?? {},
                currentUser: {accountID: RORY_ACCOUNT_ID, email: RORY_EMAIL},
                currentUserPersonalDetails: {accountID: RORY_ACCOUNT_ID, login: RORY_EMAIL},
                currentUserLocalCurrency: undefined,
                delegateAccountID: undefined,
                isTrackIntentUser: false,
                formatPhoneNumber,
                getCurrencyDecimals: getCurrencyDecimalsLocal,
                participantsPolicyTags: {},
                rules: undefined,
                policyDraft: undefined,
            });

            await waitForBatchedUpdates();

            let duplicatedTransaction: OnyxEntry<Transaction>;
            await getOnyxData({
                key: ONYXKEYS.COLLECTION.TRANSACTION,
                callback: (allTransactions) => {
                    duplicatedTransaction = Object.values(allTransactions ?? {}).find((t) => !!t && t.transactionID !== transactionID);
                },
            });

            expect(duplicatedTransaction).toBeDefined();
            expect(duplicatedTransaction?.modifiedCreated).not.toBe('');
            const persistedTransaction = duplicatedTransaction ?? {};
            expect(Reflect.get(persistedTransaction, 'distance')).toBeUndefined();
            expect(Reflect.get(persistedTransaction, 'validWaypoints')).toBeUndefined();
            expect(Reflect.get(persistedTransaction, 'customUnitRateID')).toBeUndefined();
        });

        it.each([
            {description: 'workspace', targetPolicy: mockPolicy, command: WRITE_COMMANDS.CREATE_DISTANCE_REQUEST},
            {description: 'self DM', targetPolicy: undefined, command: WRITE_COMMANDS.TRACK_EXPENSE},
        ])('preserves the alternate route and sanitizes attendees when duplicating a map distance expense to a $description', async ({targetPolicy, command}) => {
            // Given a saved map distance expense that uses an alternate route, so only routeDistanceMeters records which route was picked
            const transactionID = 'distance-alternate-route';
            const alternateRouteDistanceMeters = 16093.4;
            const mockDistanceTransaction = {
                ...mockTransaction,
                transactionID,
                amount: -1000,
                iouRequestType: CONST.IOU.REQUEST_TYPE.DISTANCE_MAP,
                comment: {
                    type: CONST.TRANSACTION.TYPE.CUSTOM_UNIT,
                    customUnit: {
                        name: CONST.CUSTOM_UNITS.NAME_DISTANCE,
                        distanceUnit: CONST.CUSTOM_UNITS.DISTANCE_UNIT_MILES,
                        quantity: 10,
                        routeDistanceMeters: alternateRouteDistanceMeters,
                    },
                    attendees: [{displayName: '', avatarUrl: ''}, createMock<Attendee>({displayName: 'Guest'})],
                    waypoints: {
                        waypoint0: {address: 'Start', lat: 37.7749, lng: -122.4194},
                        waypoint1: {address: 'End', lat: 34.0522, lng: -118.2437},
                    },
                },
            };

            await Onyx.clear();

            // When the expense is duplicated
            duplicateExpenseTransaction({
                isVendorMatchingBetaEnabled: false,
                personalDetailsByLogins: RORY_PERSONAL_DETAILS_BY_LOGINS,
                conciergeChat: undefined,
                transaction: mockDistanceTransaction,
                optimisticChatReportID: mockOptimisticChatReportID,
                optimisticIOUReportID: mockOptimisticIOUReportID,
                isASAPSubmitBetaEnabled: mockIsASAPSubmitBetaEnabled,
                introSelected: undefined,
                quickAction: undefined,
                policyRecentlyUsedCurrencies: [],
                isSelfTourViewed: false,
                customUnitPolicyID: mockPolicy.id,
                targetPolicy,
                targetPolicyCategories: fakePolicyCategories,
                targetReport: policyExpenseChat,
                existingTransactionDraft: undefined,
                optimisticTransactionDraft: undefined,
                personalDetails: mockPersonalDetails,
                recentWaypoints,
                targetPolicyTags,
                policyTagList: targetPolicyTags ?? {},
                currentUser: {accountID: RORY_ACCOUNT_ID, email: RORY_EMAIL},
                currentUserPersonalDetails: {accountID: RORY_ACCOUNT_ID, login: RORY_EMAIL},
                currentUserLocalCurrency: undefined,
                delegateAccountID: undefined,
                isTrackIntentUser: false,
                formatPhoneNumber,
                getCurrencyDecimals: getCurrencyDecimalsLocal,
                participantsPolicyTags: {},
                rules: undefined,
                policyDraft: undefined,
            });

            await waitForBatchedUpdates();

            // Then the backend receives the alternate route's distance, so it doesn't recalculate the duplicate with the primary route
            const writeCall = writeSpy.mock.calls.find(isWriteMockCallForCommand(command));
            expect(writeCall?.[1]).toEqual(expect.objectContaining({selectedRouteDistance: alternateRouteDistanceMeters}));
            const expectedAttendees = [{email: '', displayName: 'Guest', avatarUrl: ''}];
            expect(JSON.parse(String(writeCall?.[1].attendees))).toEqual(expectedAttendees);
            // The existing-transaction merge must not restore the source's malformed attendees.
            const duplicate = await getOnyxValue(`${ONYXKEYS.COLLECTION.TRANSACTION}${String(writeCall?.[1].transactionID)}`);
            expect(duplicate?.comment?.attendees).toEqual(expectedAttendees);
        });

        it('should send CreatePerDiemRequest without blank attendees for per diem transactions', async () => {
            // Given a per diem expense with a complete custom unit and a blank attendee inherited from a saved expense
            const mockPerDiemTransaction = {
                ...mockTransaction,
                amount: mockTransaction.amount * -1,
                iouRequestType: CONST.IOU.REQUEST_TYPE.PER_DIEM,
                comment: {
                    attendees: [{displayName: '', avatarUrl: ''}],
                    type: 'customUnit' as const,
                    customUnit: {
                        name: CONST.CUSTOM_UNITS.NAME_PER_DIEM_INTERNATIONAL,
                        customUnitID: 'unit-123',
                        customUnitRateID: 'rate-456',
                        subRates: [{id: 'subrate-1', quantity: 1, name: 'Full Day', rate: 100, currency: 'USD'}],
                        attributes: {
                            dates: {
                                start: '2024-01-01',
                                end: '2024-01-02',
                            },
                        },
                    },
                },
            };

            await Onyx.clear();

            // When the per diem expense is duplicated
            duplicateExpenseTransaction({
                isVendorMatchingBetaEnabled: false,
                personalDetailsByLogins: RORY_PERSONAL_DETAILS_BY_LOGINS,
                conciergeChat: undefined,
                transaction: mockPerDiemTransaction,
                optimisticChatReportID: mockOptimisticChatReportID,
                optimisticIOUReportID: mockOptimisticIOUReportID,
                isASAPSubmitBetaEnabled: mockIsASAPSubmitBetaEnabled,
                introSelected: undefined,
                quickAction: undefined,
                policyRecentlyUsedCurrencies: [],
                isSelfTourViewed: false,
                customUnitPolicyID: '',
                targetPolicy: mockPolicy,
                targetPolicyCategories: fakePolicyCategories,
                targetReport: policyExpenseChat,
                existingTransactionDraft: undefined,
                optimisticTransactionDraft: undefined,
                personalDetails: {},
                recentWaypoints: [],
                targetPolicyTags,
                policyTagList: targetPolicyTags ?? {},
                currentUser: {accountID: RORY_ACCOUNT_ID, email: RORY_EMAIL},
                currentUserPersonalDetails: {accountID: RORY_ACCOUNT_ID, login: RORY_EMAIL},
                currentUserLocalCurrency: undefined,
                delegateAccountID: undefined,
                isTrackIntentUser: false,
                formatPhoneNumber,
                getCurrencyDecimals: getCurrencyDecimalsLocal,
                participantsPolicyTags: {},
                rules: undefined,
                policyDraft: undefined,
            });

            await waitForBatchedUpdates();

            // Then it is written through the per diem command, since a regular request would lose its destination and days, and the action does not navigate
            // And neither the API request nor the optimistic copy contains the blank attendee
            expect(writeSpy).toHaveBeenCalledWith(WRITE_COMMANDS.CREATE_PER_DIEM_REQUEST, expect.objectContaining({attendees: '[]'}), expect.objectContaining({}));
            const requestCalls = writeSpy.mock.calls.filter(isWriteMockCallForCommand(WRITE_COMMANDS.CREATE_PER_DIEM_REQUEST));
            const [, params] = getRequiredWriteCall(requestCalls);
            const duplicate = await getOnyxValue(`${ONYXKEYS.COLLECTION.TRANSACTION}${String(params.transactionID)}`);
            expect(duplicate?.comment?.attendees).toEqual([]);
            expect(Navigation.dismissModal).not.toHaveBeenCalled();
        });

        it('per diem expense created in Expensify Classic before its workspace price and currency changed', async () => {
            // Given a workspace whose per diem sub-rate now costs 60.00 EUR
            const targetPolicy: Policy = {
                ...mockPolicy,
                customUnits: {
                    perDiemUnit: {
                        customUnitID: 'perDiemUnit',
                        name: CONST.CUSTOM_UNITS.NAME_PER_DIEM_INTERNATIONAL,
                        rates: {
                            polandRate: {
                                customUnitRateID: 'polandRate',
                                name: 'Poland',
                                currency: 'EUR',
                                subRates: [{id: 'subrate-1', name: 'Full Day', rate: 6000}],
                            },
                        },
                    },
                },
            };

            // And a 12 x 50.00 PLN per diem expense saved by Expensify Classic, which stores dates with a time zone offset, and sub-rates without a price and with the quantity as a string
            // eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion -- The sub-rate type requires a numeric quantity and a price, but Expensify Classic data has neither
            const classicSubRates = [{key: '0', id: 'subrate-1', name: 'Full Day', quantity: '12'}] as unknown as TransactionCustomUnit['subRates'];
            const classicPerDiemTransaction = {
                ...mockTransaction,
                amount: -60000,
                currency: 'PLN',
                iouRequestType: CONST.IOU.REQUEST_TYPE.PER_DIEM,
                comment: {
                    type: 'customUnit' as const,
                    customUnit: {
                        name: CONST.CUSTOM_UNITS.NAME_PER_DIEM_INTERNATIONAL,
                        customUnitID: 'perDiemUnit',
                        customUnitRateID: 'polandRate',
                        subRates: classicSubRates,
                        attributes: {
                            dates: {
                                start: '2026-07-31T05:30:00.000+02:00',
                                end: '2026-07-31T20:00:00.000+02:00',
                            },
                        },
                    },
                },
            };

            // When the expense is duplicated in New Expensify
            duplicateExpenseTransaction({
                isVendorMatchingBetaEnabled: false,
                personalDetailsByLogins: RORY_PERSONAL_DETAILS_BY_LOGINS,
                conciergeChat: undefined,
                transaction: classicPerDiemTransaction,
                optimisticChatReportID: mockOptimisticChatReportID,
                optimisticIOUReportID: mockOptimisticIOUReportID,
                isASAPSubmitBetaEnabled: mockIsASAPSubmitBetaEnabled,
                introSelected: undefined,
                quickAction: undefined,
                policyRecentlyUsedCurrencies: [],
                isSelfTourViewed: false,
                customUnitPolicyID: '',
                targetPolicy,
                targetPolicyCategories: fakePolicyCategories,
                targetReport: policyExpenseChat,
                existingTransactionDraft: undefined,
                optimisticTransactionDraft: undefined,
                personalDetails: {},
                recentWaypoints: [],
                targetPolicyTags,
                policyTagList: targetPolicyTags ?? {},
                currentUser: {accountID: RORY_ACCOUNT_ID, email: RORY_EMAIL},
                currentUserPersonalDetails: {accountID: RORY_ACCOUNT_ID, login: RORY_EMAIL},
                currentUserLocalCurrency: undefined,
                delegateAccountID: undefined,
                isTrackIntentUser: false,
                formatPhoneNumber,
                getCurrencyDecimals: getCurrencyDecimalsLocal,
                participantsPolicyTags: {},
                rules: undefined,
                policyDraft: undefined,
            });
            await waitForBatchedUpdates();

            // Then the server gets the dates in the format it accepts, keeping the time the user entered, so it doesn't reject the request
            const writeCall = writeSpy.mock.calls.find(isWriteMockCallForCommand(WRITE_COMMANDS.CREATE_PER_DIEM_REQUEST));
            expect(writeCall?.[1]).toEqual(expect.objectContaining({startDateTime: '2026-07-31 05:30:00', endDateTime: '2026-07-31 20:00:00'}));

            // And the sub-rate carries a numeric quantity, because the server rejects a string, and the workspace's current price and
            // currency, which the server prices the copy with, so the receipt it draws from the request matches the copy
            expect(JSON.parse(String(writeCall?.[1]?.subRates))).toEqual([expect.objectContaining({id: 'subrate-1', quantity: 12, rate: 6000})]);
            expect(writeCall?.[1]).toEqual(expect.objectContaining({currency: 'EUR'}));

            // And the copy shows that price and currency while it's being created, so it doesn't change when the server responds
            const copiedPerDiem = await getOnyxValue(`${ONYXKEYS.COLLECTION.TRANSACTION}${String(writeCall?.[1]?.transactionID)}`);
            expect(copiedPerDiem?.amount).toBe(-72000);
            expect(copiedPerDiem?.currency).toBe('EUR');
        });

        it('should not pass linkedTrackedExpenseReportAction.childReportID as transactionThreadReportID to the API', async () => {
            // Given a transaction with linkedTrackedExpenseReportAction set
            // This simulates a split expense that was removed from a report, where the
            // linkedTrackedExpenseReportAction.childReportID points to an already-existing report
            const existingLinkedReportActionChildReportID = 'existing-linked-child-789';

            const {waypoints, ...restOfComment} = mockTransaction.comment ?? {};
            const mockTransactionWithLinkedAction = {
                ...mockTransaction,
                amount: mockTransaction.amount * -1,
                linkedTrackedExpenseReportAction: createMock<ReportAction>({
                    reportActionID: 'linked-action-123',
                    childReportID: existingLinkedReportActionChildReportID,
                    actionName: 'IOU',
                    created: '2024-01-01 00:00:00',
                }),
                comment: {
                    ...restOfComment,
                },
            };

            // Seed Onyx with a report whose reportID matches linkedTrackedExpenseReportAction.childReportID.
            // This simulates the real-world scenario where the original expense's transaction thread
            // report already exists in the user's local data. Without this seed, buildTransactionThread
            // would find no existing report in Onyx and generate a fresh ID regardless, causing the
            // test to pass even without the fix. With this seed, buildTransactionThread calls
            // getReportOrDraftReport({reportID: existingTransactionThreadReportID}), finds this report, and
            // reuses its ID as transactionThreadReportID — which is exactly the collision the fix prevents.
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${existingLinkedReportActionChildReportID}`, {
                reportID: existingLinkedReportActionChildReportID,
                reportName: 'Existing Transaction Thread',
                type: CONST.REPORT.TYPE.CHAT,
            });
            await waitForBatchedUpdates();

            // When duplicating the transaction
            duplicateExpenseTransaction({
                isVendorMatchingBetaEnabled: false,
                personalDetailsByLogins: RORY_PERSONAL_DETAILS_BY_LOGINS,
                conciergeChat: undefined,
                transaction: mockTransactionWithLinkedAction,
                optimisticChatReportID: mockOptimisticChatReportID,
                optimisticIOUReportID: mockOptimisticIOUReportID,
                isASAPSubmitBetaEnabled: mockIsASAPSubmitBetaEnabled,
                introSelected: undefined,
                quickAction: undefined,
                policyRecentlyUsedCurrencies: [],
                isSelfTourViewed: false,
                customUnitPolicyID: '',
                targetPolicy: mockPolicy,
                targetPolicyCategories: fakePolicyCategories,
                targetReport: policyExpenseChat,
                existingTransactionDraft: undefined,
                optimisticTransactionDraft: undefined,
                personalDetails: {},
                recentWaypoints,
                targetPolicyTags,
                policyTagList: targetPolicyTags ?? {},
                currentUser: {accountID: RORY_ACCOUNT_ID, email: RORY_EMAIL},
                currentUserPersonalDetails: {accountID: RORY_ACCOUNT_ID, login: RORY_EMAIL},
                currentUserLocalCurrency: undefined,
                delegateAccountID: undefined,
                isTrackIntentUser: false,
                formatPhoneNumber,
                getCurrencyDecimals: getCurrencyDecimalsLocal,
                participantsPolicyTags: {},
                rules: undefined,
                policyDraft: undefined,
            });

            await waitForBatchedUpdates();

            // Then the API should have been called with REQUEST_MONEY
            const requestMoneyCall = writeSpy.mock.calls.find(isWriteMockCallForCommand(WRITE_COMMANDS.REQUEST_MONEY));
            expect(requestMoneyCall).toBeDefined();

            // And the transactionThreadReportID in the API call should NOT be the childReportID
            // from the original transaction's linkedTrackedExpenseReportAction.
            // If it were, the backend would try to create a report with an ID that already exists,
            // causing a unique constraint violation.
            expect(requestMoneyCall?.[1].transactionThreadReportID).not.toBe(existingLinkedReportActionChildReportID);
        });

        it('should call trackExpense API when targetPolicy is not provided', async () => {
            const {waypoints, ...restOfComment} = mockTransaction.comment ?? {};
            const mockCashExpenseTransaction = {
                ...mockTransaction,
                amount: mockTransaction.amount * -1,
                comment: {
                    ...restOfComment,
                },
            };

            await Onyx.clear();

            // When duplicating the transaction without targetPolicy
            duplicateExpenseTransaction({
                isVendorMatchingBetaEnabled: false,
                personalDetailsByLogins: RORY_PERSONAL_DETAILS_BY_LOGINS,
                conciergeChat: undefined,
                transaction: mockCashExpenseTransaction,
                optimisticChatReportID: mockOptimisticChatReportID,
                optimisticIOUReportID: mockOptimisticIOUReportID,
                isASAPSubmitBetaEnabled: mockIsASAPSubmitBetaEnabled,
                introSelected: undefined,
                quickAction: undefined,
                policyRecentlyUsedCurrencies: [],
                isSelfTourViewed: false,
                customUnitPolicyID: '',
                targetPolicy: undefined,
                targetPolicyCategories: undefined,
                targetReport: undefined,
                existingTransactionDraft: undefined,
                optimisticTransactionDraft: undefined,
                personalDetails: {},
                recentWaypoints,
                targetPolicyTags,
                policyTagList: targetPolicyTags ?? {},
                currentUser: {accountID: RORY_ACCOUNT_ID, email: RORY_EMAIL},
                currentUserPersonalDetails: {accountID: RORY_ACCOUNT_ID, login: RORY_EMAIL},
                currentUserLocalCurrency: undefined,
                delegateAccountID: undefined,
                isTrackIntentUser: false,
                formatPhoneNumber,
                getCurrencyDecimals: getCurrencyDecimalsLocal,
                participantsPolicyTags: {},
                rules: undefined,
                policyDraft: undefined,
            });

            await waitForBatchedUpdates();

            // Then the API should have been called with TRACK_EXPENSE instead of REQUEST_MONEY
            const trackExpenseCall = writeSpy.mock.calls.find(isWriteMockCallForCommand(WRITE_COMMANDS.TRACK_EXPENSE));
            const requestMoneyCall = writeSpy.mock.calls.find(isWriteMockCallForCommand(WRITE_COMMANDS.REQUEST_MONEY));

            expect(trackExpenseCall).toBeDefined();
            expect(requestMoneyCall).toBeUndefined();

            // Then a transaction should be created successfully
            let duplicatedTransaction: OnyxEntry<Transaction>;

            await getOnyxData({
                key: ONYXKEYS.COLLECTION.TRANSACTION,
                callback: (allTransactions) => {
                    duplicatedTransaction = Object.values(allTransactions ?? {}).find((t) => !!t);
                },
            });

            expect(duplicatedTransaction).toBeDefined();
            expect(duplicatedTransaction?.transactionID).not.toBe(mockCashExpenseTransaction.transactionID);
        });

        it('should preserve all transaction fields when duplicating Cash expense', async () => {
            // Given a transaction with all fields populated using mockTransaction values
            const {waypoints, ...restOfComment} = mockTransaction.comment ?? {};
            const mockCashExpense: Transaction = {
                ...mockTransaction,
                amount: mockTransaction.amount * -1,
                comment: {
                    ...restOfComment,
                },
            };

            await Onyx.clear();

            // When duplicating the transaction
            duplicateExpenseTransaction({
                isVendorMatchingBetaEnabled: false,
                personalDetailsByLogins: RORY_PERSONAL_DETAILS_BY_LOGINS,
                conciergeChat: undefined,
                transaction: mockCashExpense,
                optimisticChatReportID: mockOptimisticChatReportID,
                optimisticIOUReportID: mockOptimisticIOUReportID,
                isASAPSubmitBetaEnabled: mockIsASAPSubmitBetaEnabled,
                introSelected: undefined,
                quickAction: undefined,
                policyRecentlyUsedCurrencies: [],
                isSelfTourViewed: false,
                customUnitPolicyID: '',
                targetPolicy: mockPolicy,
                targetPolicyCategories: fakePolicyCategories,
                targetReport: policyExpenseChat,
                existingTransactionDraft: undefined,
                optimisticTransactionDraft: undefined,
                personalDetails: {},
                recentWaypoints,
                targetPolicyTags,
                policyTagList: targetPolicyTags ?? {},
                currentUser: {accountID: RORY_ACCOUNT_ID, email: RORY_EMAIL},
                currentUserPersonalDetails: {accountID: RORY_ACCOUNT_ID, login: RORY_EMAIL},
                currentUserLocalCurrency: undefined,
                delegateAccountID: undefined,
                isTrackIntentUser: false,
                formatPhoneNumber,
                getCurrencyDecimals: getCurrencyDecimalsLocal,
                participantsPolicyTags: {},
                rules: undefined,
                policyDraft: undefined,
            });

            await waitForBatchedUpdates();

            // The duplicated transaction should have all fields preserved
            let duplicatedTransaction: OnyxEntry<Transaction>;

            await getOnyxData({
                key: ONYXKEYS.COLLECTION.TRANSACTION,
                callback: (allTransactions) => {
                    duplicatedTransaction = Object.values(allTransactions ?? {}).find((t) => !!t);
                },
            });

            expect(duplicatedTransaction).toBeDefined();
            expect(duplicatedTransaction?.transactionID).not.toBe(mockCashExpense.transactionID);
            expect(duplicatedTransaction?.category).toBe(mockTransaction.category);
            expect(duplicatedTransaction?.tag).toBe(mockTransaction.tag);
            expect(duplicatedTransaction?.billable).toBe(mockTransaction.billable);
            expect(duplicatedTransaction?.reimbursable).toBe(mockTransaction.reimbursable);
            expect(duplicatedTransaction?.currency).toBe(mockTransaction.currency);
            expect(Math.abs(duplicatedTransaction?.amount ?? 0)).toBe(Math.abs(mockTransaction.amount));
        });

        it('should preserve the selected vendor when duplicating a workspace expense', async () => {
            // Given a workspace cash expense with a selected vendor
            const {waypoints, ...restOfComment} = mockTransaction.comment ?? {};
            const mockCashExpense: Transaction = {
                ...mockTransaction,
                amount: mockTransaction.amount * -1,
                comment: {
                    ...restOfComment,
                    vendor: {
                        externalID: 'vendor_123',
                        name: 'Acme Supplies',
                        wasManuallySet: true,
                    },
                },
            };

            await Onyx.clear();
            const apiWriteSpy = jest.fn();
            const writeMocks = spyOnApiWrites(apiWriteSpy);

            // When duplicating the expense into the workspace
            duplicateExpenseTransaction({
                isVendorMatchingBetaEnabled: false,
                personalDetailsByLogins: RORY_PERSONAL_DETAILS_BY_LOGINS,
                conciergeChat: undefined,
                transaction: mockCashExpense,
                optimisticChatReportID: mockOptimisticChatReportID,
                optimisticIOUReportID: mockOptimisticIOUReportID,
                isASAPSubmitBetaEnabled: mockIsASAPSubmitBetaEnabled,
                introSelected: undefined,
                quickAction: undefined,
                policyRecentlyUsedCurrencies: [],
                isSelfTourViewed: false,
                customUnitPolicyID: '',
                targetPolicy: mockPolicy,
                targetPolicyCategories: fakePolicyCategories,
                targetReport: policyExpenseChat,
                existingTransactionDraft: undefined,
                optimisticTransactionDraft: undefined,
                personalDetails: {},
                recentWaypoints,
                targetPolicyTags,
                policyTagList: targetPolicyTags ?? {},
                currentUser: {accountID: RORY_ACCOUNT_ID, email: RORY_EMAIL},
                currentUserPersonalDetails: {accountID: RORY_ACCOUNT_ID, login: RORY_EMAIL},
                currentUserLocalCurrency: undefined,
                delegateAccountID: undefined,
                isTrackIntentUser: false,
                formatPhoneNumber,
                getCurrencyDecimals: getCurrencyDecimalsLocal,
                participantsPolicyTags: {},
                rules: undefined,
                policyDraft: undefined,
            });

            await waitForBatchedUpdates();
            for (const mock of writeMocks) {
                mock.mockRestore();
            }

            // Then the optimistic duplicate and outgoing RequestMoney call preserve the vendor
            let duplicatedTransaction: OnyxEntry<Transaction>;

            await getOnyxData({
                key: ONYXKEYS.COLLECTION.TRANSACTION,
                callback: (allTransactions) => {
                    duplicatedTransaction = Object.values(allTransactions ?? {}).find((t) => !!t);
                },
            });

            expect(duplicatedTransaction?.comment?.vendor).toEqual({
                externalID: 'vendor_123',
                name: 'Acme Supplies',
                wasManuallySet: true,
            });

            const requestMoneyCall = apiWriteSpy.mock.calls.find(isWriteMockCallForCommand(WRITE_COMMANDS.REQUEST_MONEY));
            expect(requestMoneyCall?.[1]).toEqual(
                expect.objectContaining({
                    vendorID: 'vendor_123',
                    vendorName: 'Acme Supplies',
                }),
            );
        });
    });

    describe('resolveDuplicate', () => {
        test('Resolving duplicates of two transaction by keeping one of them should properly set the other one on hold even if the transaction thread reports do not exist in onyx', () => {
            // Given two duplicate transactions
            const iouReport = buildOptimisticIOUReport(1, 2, 100, '1', 'USD', getCurrencyDecimalsLocal);
            const transaction1 = buildOptimisticTransaction({
                transactionParams: {
                    amount: 100,
                    currency: 'USD',
                    reportID: iouReport.reportID,
                },
            });
            const transaction2 = buildOptimisticTransaction({
                transactionParams: {
                    amount: 100,
                    currency: 'USD',
                    reportID: iouReport.reportID,
                },
            });
            const transactionCollectionDataSet: TransactionCollectionDataSet = {
                [`${ONYXKEYS.COLLECTION.TRANSACTION}${transaction1.transactionID}`]: transaction1,
                [`${ONYXKEYS.COLLECTION.TRANSACTION}${transaction2.transactionID}`]: transaction2,
            };
            const iouActions: ReportAction[] = [];
            for (const transaction of [transaction1, transaction2]) {
                iouActions.push(
                    buildOptimisticIOUReportAction({
                        type: CONST.IOU.REPORT_ACTION_TYPE.CREATE,
                        amount: transaction.amount,
                        currency: transaction.currency,
                        comment: '',
                        participants: [],
                        transactionID: transaction.transactionID,
                        getCurrencyDecimals: getCurrencyDecimalsLocal,
                    }),
                );
            }
            const actions: OnyxInputValue<ReportActions> = {};
            for (const iouAction of iouActions) {
                actions[`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${iouAction.reportActionID}`] = iouAction;
            }
            const actionCollectionDataSet: ReportActionsCollectionDataSet = {[`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${iouReport.reportID}`]: actions};
            const allReportActionsList: OnyxCollection<ReportActions> = {
                [`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${iouReport.reportID}`]: Object.fromEntries(iouActions.map((iouAction) => [iouAction.reportActionID, iouAction])),
            };

            return waitForBatchedUpdates()
                .then(() => Onyx.multiSet({...transactionCollectionDataSet, ...actionCollectionDataSet}))
                .then(() => {
                    // When resolving duplicates with transaction thread reports no existing in onyx
                    resolveDuplicates({
                        ...transaction1,
                        transaction: transaction1,
                        transactionList: [transaction2],
                        receiptID: 1,
                        category: '',
                        comment: '',
                        billable: false,
                        reimbursable: true,
                        tag: '',
                        transactionThreadReportIDMap: {
                            [transaction2.transactionID]: 'transactionThread-2',
                        },
                        allTransactionViolations: {},
                        allReportActionsList,
                        delegateAccountID: undefined,
                    });
                    return waitForBatchedUpdates();
                })
                .then(() => {
                    return new Promise<void>((resolve) => {
                        const connection = Onyx.connect({
                            key: `${ONYXKEYS.COLLECTION.TRANSACTION}${transaction2.transactionID}`,
                            callback: (transaction) => {
                                connection.unsubscribe();
                                // Then the duplicate transaction should correctly be set on hold.
                                expect(transaction?.comment?.hold).toBeDefined();
                                resolve();
                            },
                        });
                    });
                });
        });
    });

    describe('duplicateReport', () => {
        let writeSpy: jest.Mock;
        let apiSpies: jest.SpyInstance[];

        const mockPolicy = createRandomPolicy(1);
        const mockPolicyCategories = createRandomPolicyCategories(3);
        const mockPersonalDetails = {
            [RORY_ACCOUNT_ID]: {
                accountID: RORY_ACCOUNT_ID,
                login: RORY_EMAIL,
                displayName: 'Rory',
            },
        };
        const mockOwnerPersonalDetails = {
            accountID: RORY_ACCOUNT_ID,
            login: RORY_EMAIL,
            displayName: 'Rory',
        };

        const mockTranslate: DuplicateReportParams['translate'] = (path, ...args) => {
            if (path === 'common.copyOfReportName') {
                return `Copy of ${String(args.at(0))}`;
            }
            return path;
        };

        const createCashTransaction = (id: string, overrides: Partial<Transaction> = {}): Transaction => ({
            ...createRandomTransaction(Number(id)),
            transactionID: id,
            amount: -500,
            merchant: 'Test Merchant',
            modifiedMerchant: '',
            currency: CONST.CURRENCY.USD,
            cardNumber: '',
            cardName: CONST.EXPENSE.TYPE.CASH_CARD_NAME,
            managedCard: false,
            bank: '',
            receipt: {},
            ...overrides,
        });

        const POLICY_EXPENSE_CHAT_REPORT_ID = 'policyExpenseChatReport';

        const getDefaultParams = (sourceTransactions: Transaction[], overrides: Partial<DuplicateReportParams> = {}): DuplicateReportParams => ({
            isVendorMatchingBetaEnabled: false,
            personalDetailsByLogins: RORY_PERSONAL_DETAILS_BY_LOGINS,
            sourceReport: undefined,
            sourceReportTransactions: sourceTransactions,
            sourceReportName: 'Original Report',
            targetPolicy: mockPolicy,
            targetPolicyCategories: mockPolicyCategories,
            targetPolicyTags: {},
            parentChatReport: {
                reportID: POLICY_EXPENSE_CHAT_REPORT_ID,
                policyID: mockPolicy.id,
                chatType: CONST.REPORT.CHAT_TYPE.POLICY_EXPENSE_CHAT,
                ownerAccountID: RORY_ACCOUNT_ID,
                type: CONST.REPORT.TYPE.CHAT,
            },
            ownerPersonalDetails: mockOwnerPersonalDetails,
            isASAPSubmitBetaEnabled: false,
            personalDetails: mockPersonalDetails,
            quickAction: undefined,
            policyRecentlyUsedCurrencies: [],
            isSelfTourViewed: false,
            transactionViolations: {},
            translate: mockTranslate,
            currentUserAccountID: RORY_ACCOUNT_ID,
            currentUserLogin: RORY_EMAIL,
            recentWaypoints: [],
            isTrackIntentUser: false,
            delegateAccountID: undefined,
            formatPhoneNumber,
            getCurrencyDecimals: getCurrencyDecimalsLocal,
            participantsPolicyTags: {},
            conciergeChat: undefined,
            rules: undefined,
            policyDraft: undefined,
            optimisticTransactionDraft: undefined,
            ...overrides,
        });

        const countWriteCommandCalls = (command: string) => writeSpy.mock.calls.filter((call: unknown[]) => call.at(0) === command).length;

        beforeEach(async () => {
            jest.clearAllMocks();
            global.fetch = getGlobalFetchMock();
            writeSpy = jest.fn();
            apiSpies = spyOnApiWrites(writeSpy);
            await Onyx.clear();
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${POLICY_EXPENSE_CHAT_REPORT_ID}`, {
                reportID: POLICY_EXPENSE_CHAT_REPORT_ID,
                policyID: mockPolicy.id,
                chatType: CONST.REPORT.CHAT_TYPE.POLICY_EXPENSE_CHAT,
                ownerAccountID: RORY_ACCOUNT_ID,
                type: CONST.REPORT.TYPE.CHAT,
            });
            await waitForBatchedUpdates();
        });

        afterEach(() => {
            for (const spy of apiSpies) {
                spy.mockRestore();
            }
        });

        it('plans distance copies with the given optimistic transaction draft', async () => {
            // Given a report with a distance expense and the draft at the optimistic transaction ID
            const planDistanceRequestSpy = jest.spyOn(require('@libs/actions/IOU/Split'), 'planDistanceRequest');
            const optimisticTransactionDraft: Transaction = {...createRandomTransaction(9), transactionID: CONST.IOU.OPTIMISTIC_TRANSACTION_ID};
            const distanceTransaction = createCashTransaction('distance_tx1', {
                iouRequestType: CONST.IOU.REQUEST_TYPE.DISTANCE_MAP,
                comment: {type: 'customUnit', customUnit: {name: CONST.CUSTOM_UNITS.NAME_DISTANCE}},
            });

            // When the report is duplicated
            duplicateReport(getDefaultParams([distanceTransaction], {optimisticTransactionDraft}));
            await waitForBatchedUpdates();

            // Then the distance copy is planned with that draft
            expect(planDistanceRequestSpy).toHaveBeenCalledWith(expect.objectContaining({existingTransactionDraft: optimisticTransactionDraft}));
            planDistanceRequestSpy.mockRestore();
        });

        it('should create a new report and duplicate all eligible transactions', async () => {
            const tx1 = createCashTransaction('tx1');
            const tx2 = createCashTransaction('tx2', {merchant: 'Coffee Shop'});

            duplicateReport(getDefaultParams([tx1, tx2]));
            await waitForBatchedUpdates();

            expect(countWriteCommandCalls(WRITE_COMMANDS.CREATE_APP_REPORT)).toBe(1);
            expect(countWriteCommandCalls(WRITE_COMMANDS.REQUEST_MONEY)).toBe(2);

            const createReportCall = writeSpy.mock.calls.find(isWriteMockCallForCommand(WRITE_COMMANDS.CREATE_APP_REPORT));
            expect(createReportCall?.[1]).toEqual(expect.objectContaining({reportName: 'Copy of Original Report'}));

            expect(Navigation.navigate).not.toHaveBeenCalled();
        });

        it('preserves the signed tax when duplicating a report with a negative expense', async () => {
            // Given a refund whose nonzero tax was edited and saved with the expense report storage sign
            const sourceReport: Report = {reportID: 'source-report', type: CONST.REPORT.TYPE.EXPENSE, policyID: mockPolicy.id};
            const sourceTransaction = createCashTransaction('refund', {reportID: sourceReport.reportID, amount: 1000, taxAmount: 48, taxCode: 'tax-rate-5'});
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${sourceReport.reportID}`, sourceReport);
            await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION}${sourceTransaction.transactionID}`, sourceTransaction);
            await waitForBatchedUpdates();

            // When the whole report is duplicated, its expense uses the same signed API contract
            duplicateReport(getDefaultParams([sourceTransaction], {sourceReport}));
            await waitForBatchedUpdates();

            // Then the duplicate keeps the original tax and the source remains unchanged
            const requestCalls = writeSpy.mock.calls.filter(isWriteMockCallForCommand(WRITE_COMMANDS.REQUEST_MONEY));
            expect(requestCalls).toHaveLength(1);
            const [, params] = getRequiredWriteCall(requestCalls);
            expect(params).toEqual(expect.objectContaining({amount: -1000, signedTaxAmount: -48, taxCode: sourceTransaction.taxCode}));
            expect(params).not.toHaveProperty('taxAmount');
            const duplicate = await getOnyxValue(`${ONYXKEYS.COLLECTION.TRANSACTION}${String(params.transactionID)}`);
            expect(duplicate).toEqual(expect.objectContaining({amount: 1000, taxAmount: 48, taxCode: sourceTransaction.taxCode}));
            expect(await getOnyxValue(`${ONYXKEYS.COLLECTION.TRANSACTION}${sourceTransaction.transactionID}`)).toEqual(sourceTransaction);
        });

        it('sanitizes attendees when duplicating a report', async () => {
            // Given a report containing both blank-only and mixed attendee lists
            const guest = {displayName: 'Guest', avatarUrl: ''};
            const blank = {displayName: '', avatarUrl: ''};
            const blankTransaction = createCashTransaction('blank-attendees', {comment: {attendees: [blank]}});
            const mixedTransaction = createCashTransaction('mixed-attendees', {comment: {attendees: [blank, guest]}});

            // When the entire report is duplicated through the shared transaction parameter builder
            duplicateReport(getDefaultParams([blankTransaction, mixedTransaction]));
            await waitForBatchedUpdates();

            // Then both the requests and optimistic copies keep only the guest with all required API fields
            const requestCalls = writeSpy.mock.calls.filter(isWriteMockCallForCommand(WRITE_COMMANDS.REQUEST_MONEY));
            expect(requestCalls).toHaveLength(2);
            expect(requestCalls.map(([, params]): unknown => JSON.parse(String(params.attendees)))).toEqual([[], [{...guest, email: ''}]]);
            for (const [, params] of requestCalls) {
                const duplicate = await getOnyxValue(`${ONYXKEYS.COLLECTION.TRANSACTION}${String(params.transactionID)}`);
                expect(duplicate?.comment?.attendees).toEqual(JSON.parse(String(params.attendees)));
            }
        });

        it('should filter out credit card import transactions', async () => {
            const cashTx = createCashTransaction('cash1');
            const cardTx = createCashTransaction('card1', {
                transactionType: CONST.SEARCH.TRANSACTION_TYPE.CARD,
            });
            const cashTx2 = createCashTransaction('cash2');

            duplicateReport(getDefaultParams([cashTx, cardTx, cashTx2]));
            await waitForBatchedUpdates();

            expect(countWriteCommandCalls(WRITE_COMMANDS.CREATE_APP_REPORT)).toBe(1);
            expect(countWriteCommandCalls(WRITE_COMMANDS.REQUEST_MONEY)).toBe(2);
        });

        it('should filter out accountant (Expensiworks) transactions', async () => {
            const normalTx = createCashTransaction('normal1');
            const accountantTx = createCashTransaction('acct1', {
                accountant: {accountID: 999, login: 'accountant@test.com'},
            });

            duplicateReport(getDefaultParams([normalTx, accountantTx]));
            await waitForBatchedUpdates();

            expect(countWriteCommandCalls(WRITE_COMMANDS.CREATE_APP_REPORT)).toBe(1);
            expect(countWriteCommandCalls(WRITE_COMMANDS.REQUEST_MONEY)).toBe(1);
        });

        it('should filter out scanning transactions', async () => {
            const normalTx = createCashTransaction('normal1');
            const scanningTx = createCashTransaction('scan1', {
                merchant: CONST.TRANSACTION.PARTIAL_TRANSACTION_MERCHANT,
                receipt: {
                    source: 'receipt.jpg',
                    state: CONST.IOU.RECEIPT_STATE.SCANNING,
                },
            });

            duplicateReport(getDefaultParams([normalTx, scanningTx]));
            await waitForBatchedUpdates();

            expect(countWriteCommandCalls(WRITE_COMMANDS.CREATE_APP_REPORT)).toBe(1);
            expect(countWriteCommandCalls(WRITE_COMMANDS.REQUEST_MONEY)).toBe(1);
        });

        it('should route distance transactions through the distance plan', async () => {
            // Given a report holding one cash expense and one distance expense
            const cashTx = createCashTransaction('cash1');
            const distanceTx = createCashTransaction('dist1', {
                iouRequestType: CONST.IOU.REQUEST_TYPE.DISTANCE,
                comment: {
                    type: CONST.TRANSACTION.TYPE.CUSTOM_UNIT,
                    customUnit: {
                        distanceUnit: CONST.CUSTOM_UNITS.DISTANCE_UNIT_MILES,
                        name: CONST.CUSTOM_UNITS.NAME_DISTANCE,
                    },
                },
            });

            // When the report is duplicated
            duplicateReport(getDefaultParams([cashTx, distanceTx]));
            await waitForBatchedUpdates();

            // Then one new report is created and each expense is written through its own command, with no navigation from the action
            expect(countWriteCommandCalls(WRITE_COMMANDS.CREATE_APP_REPORT)).toBe(1);
            expect(countWriteCommandCalls(WRITE_COMMANDS.REQUEST_MONEY)).toBe(1);
            expect(countWriteCommandCalls(WRITE_COMMANDS.CREATE_DISTANCE_REQUEST)).toBe(1);
            expect(Navigation.dismissModal).not.toHaveBeenCalled();
        });

        it('should send CreatePerDiemRequest for each per diem transaction', async () => {
            // Given a report holding one cash expense and one per diem expense
            const cashTx = createCashTransaction('cash1');
            const perDiemTx = createCashTransaction('pd1', {
                iouRequestType: CONST.IOU.REQUEST_TYPE.PER_DIEM,
                comment: {
                    type: CONST.TRANSACTION.TYPE.CUSTOM_UNIT,
                    customUnit: {
                        name: CONST.CUSTOM_UNITS.NAME_PER_DIEM_INTERNATIONAL,
                        customUnitID: 'unit1',
                        customUnitRateID: 'rate1',
                        subRates: [{id: 'sub1', quantity: 1, name: 'Full Day', rate: 100}],
                        attributes: {dates: {start: '2024-01-01', end: '2024-01-02'}},
                    },
                },
            });

            // When the report is duplicated
            duplicateReport(getDefaultParams([cashTx, perDiemTx]));
            await waitForBatchedUpdates();

            // Then one new report is created and each expense is written through its own command, with no navigation from the action
            expect(countWriteCommandCalls(WRITE_COMMANDS.CREATE_APP_REPORT)).toBe(1);
            expect(countWriteCommandCalls(WRITE_COMMANDS.REQUEST_MONEY)).toBe(1);
            expect(countWriteCommandCalls(WRITE_COMMANDS.CREATE_PER_DIEM_REQUEST)).toBe(1);
            expect(Navigation.dismissModal).not.toHaveBeenCalled();
        });

        it('should duplicate a scan expense as a manual expense', async () => {
            const scanExpenseTx = createCashTransaction('scan-completed-1', {
                iouRequestType: CONST.IOU.REQUEST_TYPE.SCAN,
                receipt: {source: 'https://example.com/receipt.jpg', state: CONST.IOU.RECEIPT_STATE.OPEN},
            });

            duplicateReport(getDefaultParams([scanExpenseTx]));
            await waitForBatchedUpdates();

            let duplicatedTransaction: OnyxEntry<Transaction>;
            await getOnyxData({
                key: ONYXKEYS.COLLECTION.TRANSACTION,
                callback: (allTransactions) => {
                    duplicatedTransaction = Object.values(allTransactions ?? {}).find((t) => !!t && t.transactionID !== scanExpenseTx.transactionID);
                },
            });

            expect(duplicatedTransaction).toBeDefined();
            expect(duplicatedTransaction?.iouRequestType).toBe(CONST.IOU.REQUEST_TYPE.MANUAL);
        });

        it('should not duplicate expenses when no target policy exists', async () => {
            const tx1 = createCashTransaction('tx1');
            const tx2 = createCashTransaction('tx2');

            duplicateReport(getDefaultParams([tx1, tx2], {targetPolicy: undefined}));
            await waitForBatchedUpdates();

            expect(countWriteCommandCalls(WRITE_COMMANDS.CREATE_APP_REPORT)).toBe(0);
            expect(countWriteCommandCalls(WRITE_COMMANDS.REQUEST_MONEY)).toBe(0);

            expect(Navigation.navigate).not.toHaveBeenCalled();
        });

        it('should still create the report when all transactions are ineligible', async () => {
            const cardTx = createCashTransaction('card1', {
                transactionType: CONST.SEARCH.TRANSACTION_TYPE.CARD,
            });
            const accountantTx = createCashTransaction('acct1', {
                accountant: {accountID: 999, login: 'accountant@test.com'},
            });

            duplicateReport(getDefaultParams([cardTx, accountantTx]));
            await waitForBatchedUpdates();

            expect(countWriteCommandCalls(WRITE_COMMANDS.CREATE_APP_REPORT)).toBe(1);
            expect(countWriteCommandCalls(WRITE_COMMANDS.REQUEST_MONEY)).toBe(0);

            expect(Navigation.navigate).not.toHaveBeenCalled();
        });

        it('should set duplicated transaction dates to today', async () => {
            const oldDate = '2023-06-15';
            const tx = createCashTransaction('tx1', {created: oldDate});

            duplicateReport(getDefaultParams([tx]));
            await waitForBatchedUpdates();

            const requestMoneyCall = writeSpy.mock.calls.find(isWriteMockCallForCommand(WRITE_COMMANDS.REQUEST_MONEY));
            expect(requestMoneyCall).toBeDefined();

            const today = new Date().toISOString().slice(0, 10);
            expect(requestMoneyCall?.[1]).toEqual(expect.objectContaining({created: today}));
        });

        it('should clear receipt data from duplicated transactions', async () => {
            const txWithReceipt = createCashTransaction('tx1', {
                receipt: {source: 'https://example.com/receipt.jpg', state: CONST.IOU.RECEIPT_STATE.OPEN},
            });

            duplicateReport(getDefaultParams([txWithReceipt]));
            await waitForBatchedUpdates();

            const requestMoneyCall = writeSpy.mock.calls.find(isWriteMockCallForCommand(WRITE_COMMANDS.REQUEST_MONEY));
            expect(requestMoneyCall).toBeDefined();
            expect(requestMoneyCall?.[1]).toEqual(expect.objectContaining({receipt: undefined}));
        });

        it('should use modifiedMerchant when available', async () => {
            const tx = createCashTransaction('tx1', {
                merchant: 'Original Merchant',
                modifiedMerchant: 'Modified Merchant',
            });

            duplicateReport(getDefaultParams([tx]));
            await waitForBatchedUpdates();

            const requestMoneyCall = writeSpy.mock.calls.find(isWriteMockCallForCommand(WRITE_COMMANDS.REQUEST_MONEY));
            expect(requestMoneyCall).toBeDefined();
            expect(requestMoneyCall?.[1]).toEqual(expect.objectContaining({merchant: 'Modified Merchant'}));
        });

        it('should pass the same reportPreviewReportActionID to all expense calls', async () => {
            const tx1 = createCashTransaction('tx1');
            const tx2 = createCashTransaction('tx2');
            const tx3 = createCashTransaction('tx3');

            duplicateReport(getDefaultParams([tx1, tx2, tx3]));
            await waitForBatchedUpdates();

            const requestMoneyCalls = writeSpy.mock.calls.filter(isWriteMockCallForCommand(WRITE_COMMANDS.REQUEST_MONEY));
            expect(requestMoneyCalls).toHaveLength(3);

            const firstPreviewID = requestMoneyCalls.at(0)?.[1]?.reportPreviewReportActionID;
            expect(firstPreviewID).toBeDefined();
            for (const call of requestMoneyCalls) {
                expect(call[1].reportPreviewReportActionID).toBe(firstPreviewID);
            }
        });

        it('should not highlight any copy in the new report', async () => {
            // Given a report with two cash expenses, a distance expense and a per diem, since each type is planned by its own function and all but the first copy land on a report that already holds one
            const distanceTx = createCashTransaction('dist1', {
                iouRequestType: CONST.IOU.REQUEST_TYPE.DISTANCE,
                comment: {
                    type: CONST.TRANSACTION.TYPE.CUSTOM_UNIT,
                    customUnit: {
                        distanceUnit: CONST.CUSTOM_UNITS.DISTANCE_UNIT_MILES,
                        name: CONST.CUSTOM_UNITS.NAME_DISTANCE,
                    },
                },
            });
            const perDiemTx = createCashTransaction('pd1', {
                iouRequestType: CONST.IOU.REQUEST_TYPE.PER_DIEM,
                comment: {
                    type: CONST.TRANSACTION.TYPE.CUSTOM_UNIT,
                    customUnit: {
                        name: CONST.CUSTOM_UNITS.NAME_PER_DIEM_INTERNATIONAL,
                        customUnitID: 'unit1',
                        customUnitRateID: 'rate1',
                        subRates: [{id: 'sub1', quantity: 1, name: 'Full Day', rate: 100}],
                        attributes: {dates: {start: '2024-01-01', end: '2024-01-02'}},
                    },
                },
            });
            const transactions = [createCashTransaction('tx1'), createCashTransaction('tx2'), distanceTx, perDiemTx];
            const targetPolicy: Policy = {
                ...mockPolicy,
                type: CONST.POLICY.TYPE.TEAM,
                role: CONST.POLICY.ROLE.ADMIN,
                autoReporting: false,
                harvesting: {enabled: false},
                approvalMode: CONST.POLICY.APPROVAL_MODE.BASIC,
            };
            // The new report only accepts expenses from its submitter, so the user has to be signed in
            await Onyx.merge(ONYXKEYS.SESSION, {accountID: RORY_ACCOUNT_ID, email: RORY_EMAIL});
            await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${targetPolicy.id}`, targetPolicy);
            await waitForBatchedUpdates();

            // When the report is duplicated
            duplicateReport(getDefaultParams(transactions, {targetPolicy}));
            await waitForBatchedUpdates();

            // Then all four copies land on the same new report
            const copyReportID = String(writeSpy.mock.calls.find(isWriteMockCallForCommand(WRITE_COMMANDS.REQUEST_MONEY))?.[1].iouReportID);
            const allTransactions = await getOnyxValue(ONYXKEYS.COLLECTION.TRANSACTION);
            expect(Object.values(allTransactions ?? {}).filter((transaction) => transaction?.reportID === copyReportID)).toHaveLength(4);

            // And none is flagged as new, because the report showed no rows when the user duplicated it
            expect((await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT_METADATA}${copyReportID}`))?.pendingNewTransactionIDs).toBeUndefined();
        });

        it('should target the same chat report for all expense calls', async () => {
            const tx1 = createCashTransaction('tx1');
            const tx2 = createCashTransaction('tx2');

            duplicateReport(getDefaultParams([tx1, tx2]));
            await waitForBatchedUpdates();

            const requestMoneyCalls = writeSpy.mock.calls.filter(isWriteMockCallForCommand(WRITE_COMMANDS.REQUEST_MONEY));
            expect(requestMoneyCalls).toHaveLength(2);

            const firstChatReportID = requestMoneyCalls.at(0)?.[1]?.chatReportID;
            const secondChatReportID = requestMoneyCalls.at(1)?.[1]?.chatReportID;
            expect(firstChatReportID).toBeDefined();
            expect(firstChatReportID).toBe(secondChatReportID);
        });

        it('should filter out partial (incomplete) transactions', async () => {
            const normalTx = createCashTransaction('normal1');
            const partialTx = createCashTransaction('partial1', {
                amount: 0,
                merchant: CONST.TRANSACTION.PARTIAL_TRANSACTION_MERCHANT,
            });

            duplicateReport(getDefaultParams([normalTx, partialTx]));
            await waitForBatchedUpdates();

            expect(countWriteCommandCalls(WRITE_COMMANDS.CREATE_APP_REPORT)).toBe(1);
            expect(countWriteCommandCalls(WRITE_COMMANDS.REQUEST_MONEY)).toBe(1);
        });

        it('should handle mixed eligible and ineligible transactions correctly', async () => {
            const cashTx = createCashTransaction('cash1');
            const cardTx = createCashTransaction('card1', {transactionType: CONST.SEARCH.TRANSACTION_TYPE.CARD});
            const accountantTx = createCashTransaction('acct1', {accountant: {accountID: 999, login: 'a@test.com'}});
            const cashTx2 = createCashTransaction('cash2');
            const scanningTx = createCashTransaction('scan1', {
                merchant: CONST.TRANSACTION.PARTIAL_TRANSACTION_MERCHANT,
                receipt: {source: 'r.jpg', state: CONST.IOU.RECEIPT_STATE.SCANNING},
            });

            duplicateReport(getDefaultParams([cashTx, cardTx, accountantTx, cashTx2, scanningTx]));
            await waitForBatchedUpdates();

            expect(countWriteCommandCalls(WRITE_COMMANDS.CREATE_APP_REPORT)).toBe(1);
            expect(countWriteCommandCalls(WRITE_COMMANDS.REQUEST_MONEY)).toBe(2);
        });

        it('should strip waypoints and use stored distance for split distance expenses', async () => {
            const splitDistanceTx = createCashTransaction('splitDist1', {
                iouRequestType: CONST.IOU.REQUEST_TYPE.DISTANCE,
                comment: {
                    originalTransactionID: 'origTx1',
                    source: 'split',
                    type: CONST.TRANSACTION.TYPE.CUSTOM_UNIT,
                    customUnit: {
                        distanceUnit: CONST.CUSTOM_UNITS.DISTANCE_UNIT_MILES,
                        name: CONST.CUSTOM_UNITS.NAME_DISTANCE,
                        quantity: 42,
                    },
                },
            });

            duplicateReport(getDefaultParams([splitDistanceTx]));
            await waitForBatchedUpdates();

            const distanceCall = writeSpy.mock.calls.find(isWriteMockCallForCommand(WRITE_COMMANDS.CREATE_DISTANCE_REQUEST));
            expect(distanceCall).toBeDefined();
            expect(distanceCall?.[1]).toEqual(expect.objectContaining({waypoints: 'null'}));
        });

        it('should omit the source vendor when duplicating a report into a different workspace', async () => {
            // Given a source report from another workspace with a vendor-tagged expense
            const vendorTx = createCashTransaction('vendorTx1', {
                comment: {
                    vendor: {
                        externalID: 'vendor_other_workspace',
                        name: 'Other Workspace Vendor',
                        wasManuallySet: true,
                    },
                },
            });
            const defaultParams = getDefaultParams([vendorTx]);

            // When duplicating that report into a different target workspace
            duplicateReport({
                ...defaultParams,
                sourceReport: {
                    ...createRandomReport(1, undefined),
                    policyID: 'different_source_policy_id',
                },
            });
            await waitForBatchedUpdates();

            // Then the outgoing RequestMoney call does not carry over the source workspace's vendor ID
            const requestMoneyCall = writeSpy.mock.calls.find(isWriteMockCallForCommand(WRITE_COMMANDS.REQUEST_MONEY));
            expect(requestMoneyCall).toBeDefined();
            expect(requestMoneyCall?.[1]).not.toHaveProperty('vendorID');
            expect(requestMoneyCall?.[1]).not.toHaveProperty('vendorName');
        });

        it('should preserve waypoints for non-split distance expenses', async () => {
            const distanceTx = createCashTransaction('dist1', {
                iouRequestType: CONST.IOU.REQUEST_TYPE.DISTANCE,
                comment: {
                    type: CONST.TRANSACTION.TYPE.CUSTOM_UNIT,
                    customUnit: {
                        distanceUnit: CONST.CUSTOM_UNITS.DISTANCE_UNIT_MILES,
                        name: CONST.CUSTOM_UNITS.NAME_DISTANCE,
                    },
                    waypoints: {
                        waypoint0: {lat: 37.7749, lng: -122.4194, address: 'San Francisco'},
                        waypoint1: {lat: 34.0522, lng: -118.2437, address: 'Los Angeles'},
                    },
                },
            });

            duplicateReport(getDefaultParams([distanceTx]));
            await waitForBatchedUpdates();

            const distanceCall = writeSpy.mock.calls.find(isWriteMockCallForCommand(WRITE_COMMANDS.CREATE_DISTANCE_REQUEST));
            expect(distanceCall).toBeDefined();

            const waypoints = distanceCall?.[1]?.waypoints;
            expect(waypoints).toBeDefined();
            expect(waypoints).not.toBe('null');
            expect(distanceCall?.[1]).toEqual(
                expect.objectContaining({
                    distanceRequestType: CONST.IOU.REQUEST_TYPE.DISTANCE,
                }),
            );
        });

        it('should correctly route a report with mixed cash, distance, and per diem transactions', async () => {
            const cashTx = createCashTransaction('cash1');
            const distanceTx = createCashTransaction('dist1', {
                iouRequestType: CONST.IOU.REQUEST_TYPE.DISTANCE,
                comment: {
                    type: CONST.TRANSACTION.TYPE.CUSTOM_UNIT,
                    customUnit: {
                        distanceUnit: CONST.CUSTOM_UNITS.DISTANCE_UNIT_MILES,
                        name: CONST.CUSTOM_UNITS.NAME_DISTANCE,
                    },
                },
            });
            const perDiemTx = createCashTransaction('pd1', {
                iouRequestType: CONST.IOU.REQUEST_TYPE.PER_DIEM,
                comment: {
                    type: CONST.TRANSACTION.TYPE.CUSTOM_UNIT,
                    customUnit: {
                        name: CONST.CUSTOM_UNITS.NAME_PER_DIEM_INTERNATIONAL,
                        customUnitID: 'unit1',
                        customUnitRateID: 'rate1',
                        subRates: [{id: 'sub1', quantity: 1, name: 'Full Day', rate: 100}],
                        attributes: {dates: {start: '2024-01-01', end: '2024-01-02'}},
                    },
                },
            });
            const cashTx2 = createCashTransaction('cash2');

            duplicateReport(getDefaultParams([cashTx, distanceTx, perDiemTx, cashTx2]));
            await waitForBatchedUpdates();

            expect(countWriteCommandCalls(WRITE_COMMANDS.CREATE_APP_REPORT)).toBe(1);
            expect(countWriteCommandCalls(WRITE_COMMANDS.REQUEST_MONEY)).toBe(2);
            expect(countWriteCommandCalls(WRITE_COMMANDS.CREATE_DISTANCE_REQUEST)).toBe(1);
            expect(countWriteCommandCalls(WRITE_COMMANDS.CREATE_PER_DIEM_REQUEST)).toBe(1);
        });

        it('should preserve transaction fields like category, tag, and currency', async () => {
            const tx = createCashTransaction('tx1', {
                category: 'Travel',
                tag: 'Business',
                currency: 'EUR',
                amount: -1500,
                billable: true,
            });

            duplicateReport(getDefaultParams([tx]));
            await waitForBatchedUpdates();

            const requestMoneyCall = writeSpy.mock.calls.find(isWriteMockCallForCommand(WRITE_COMMANDS.REQUEST_MONEY));
            expect(requestMoneyCall).toBeDefined();
            expect(requestMoneyCall?.[1]).toEqual(
                expect.objectContaining({
                    category: 'Travel',
                    tag: 'Business',
                    currency: 'EUR',
                    amount: 1500,
                    billable: true,
                }),
            );
        });

        it('should strip originalTransactionID and source when duplicating split distance expenses', async () => {
            const splitDistanceTx = createCashTransaction('splitDist1', {
                iouRequestType: CONST.IOU.REQUEST_TYPE.DISTANCE,
                comment: {
                    originalTransactionID: 'origParent123',
                    source: 'split',
                    type: CONST.TRANSACTION.TYPE.CUSTOM_UNIT,
                    customUnit: {
                        distanceUnit: CONST.CUSTOM_UNITS.DISTANCE_UNIT_MILES,
                        name: CONST.CUSTOM_UNITS.NAME_DISTANCE,
                        quantity: 10,
                    },
                },
            });

            duplicateReport(getDefaultParams([splitDistanceTx]));
            await waitForBatchedUpdates();

            const distanceCall = writeSpy.mock.calls.find(isWriteMockCallForCommand(WRITE_COMMANDS.CREATE_DISTANCE_REQUEST));
            expect(distanceCall).toBeDefined();

            let duplicatedTransactions: Transaction[] = [];
            await getOnyxData({
                key: ONYXKEYS.COLLECTION.TRANSACTION,
                callback: (allTransactions) => {
                    duplicatedTransactions = Object.values(allTransactions ?? {}).filter((tx): tx is Transaction => !!tx && tx.transactionID !== splitDistanceTx.transactionID);
                },
            });
            expect(duplicatedTransactions.length).toBeGreaterThan(0);
            for (const tx of duplicatedTransactions) {
                expect(tx.comment?.originalTransactionID).toBeFalsy();
                expect(tx.comment?.source).not.toBe('split');
            }
        });

        it('should clear modifiedAmount from duplicated transactions', async () => {
            const tx = createCashTransaction('tx1', {
                modifiedAmount: 999,
            });

            duplicateReport(getDefaultParams([tx]));
            await waitForBatchedUpdates();

            const requestMoneyCall = writeSpy.mock.calls.find(isWriteMockCallForCommand(WRITE_COMMANDS.REQUEST_MONEY));
            expect(requestMoneyCall).toBeDefined();
            expect(requestMoneyCall?.[1]?.modifiedAmount).toBeUndefined();
        });

        it('should not create any expense calls for an empty transactions array', async () => {
            duplicateReport(getDefaultParams([]));
            await waitForBatchedUpdates();

            expect(countWriteCommandCalls(WRITE_COMMANDS.CREATE_APP_REPORT)).toBe(1);
            expect(countWriteCommandCalls(WRITE_COMMANDS.REQUEST_MONEY)).toBe(0);
            expect(countWriteCommandCalls(WRITE_COMMANDS.CREATE_DISTANCE_REQUEST)).toBe(0);
            expect(countWriteCommandCalls(WRITE_COMMANDS.CREATE_PER_DIEM_REQUEST)).toBe(0);
        });

        /**
         * Duplicates a report whose expenses may be in a different currency than the report itself, and returns the copy.
         * `sourceCurrency` is the source report's (and, unless overridden, the target policy's) currency.
         */
        const duplicateCrossCurrencyReport = async (
            transactions: Array<Partial<Transaction>>,
            {sourceCurrency = 'INR', outputCurrency = sourceCurrency, customUnits}: {sourceCurrency?: string; outputCurrency?: string; customUnits?: Policy['customUnits']} = {},
        ) => {
            const targetPolicy: Policy = {
                ...mockPolicy,
                customUnits,
                type: CONST.POLICY.TYPE.TEAM,
                outputCurrency,
                autoReporting: false,
                harvesting: {enabled: false},
                approvalMode: CONST.POLICY.APPROVAL_MODE.BASIC,
                reimbursementChoice: CONST.POLICY.REIMBURSEMENT_CHOICES.REIMBURSEMENT_YES,
            };
            const SOURCE_REPORT_ID = 'sourceReport94009';
            const sourceReport: Report = {
                reportID: SOURCE_REPORT_ID,
                policyID: targetPolicy.id,
                chatReportID: POLICY_EXPENSE_CHAT_REPORT_ID,
                type: CONST.REPORT.TYPE.EXPENSE,
                currency: sourceCurrency,
                ownerAccountID: RORY_ACCOUNT_ID,
                stateNum: CONST.REPORT.STATE_NUM.OPEN,
                statusNum: CONST.REPORT.STATUS_NUM.OPEN,
            };
            await Onyx.merge(ONYXKEYS.SESSION, {accountID: RORY_ACCOUNT_ID, email: RORY_EMAIL});
            await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${targetPolicy.id}`, targetPolicy);
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${SOURCE_REPORT_ID}`, sourceReport);
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${POLICY_EXPENSE_CHAT_REPORT_ID}`, {policyID: targetPolicy.id});
            await waitForBatchedUpdates();

            const txs = transactions.map((overrides, index) => createCashTransaction(`dupTx${index}`, {reportID: SOURCE_REPORT_ID, ...overrides}));

            duplicateReport(getDefaultParams(txs, {targetPolicy, sourceReport}));
            await waitForBatchedUpdates();

            const allReports = await getOnyxValue(ONYXKEYS.COLLECTION.REPORT);
            return Object.values(allReports ?? {}).find((r) => r?.reportName === 'Copy of Original Report');
        };

        it('should total a duplicate whose expenses are in a different currency than the report', async () => {
            // 500 AUD -> 46000 INR and 600 AUD -> 54000 INR. Expense report totals are stored negative.
            const copy = await duplicateCrossCurrencyReport([
                {currency: 'AUD', amount: -500, convertedAmount: -46000, reimbursable: true},
                {currency: 'AUD', amount: -600, convertedAmount: -54000, reimbursable: true},
            ]);

            expect(copy?.currency).toBe('INR');
            expect(copy?.total).toBe(-100000);
            expect(copy?.reimbursableTotal).toBe(-100000);
            expect(copy?.unheldReimbursableTotal).toBe(-100000);
            expect(copy?.nonReimbursableTotal).toBe(0);
        });

        it('should keep totalling a same-currency duplicate correctly', async () => {
            const copy = await duplicateCrossCurrencyReport([
                {currency: 'INR', amount: -46000, reimbursable: true},
                {currency: 'INR', amount: -54000, reimbursable: true},
            ]);

            expect(copy?.total).toBe(-100000);
            expect(copy?.reimbursableTotal).toBe(-100000);
            expect(copy?.nonReimbursableTotal).toBe(0);
        });

        it('should split a cross-currency duplicate across the reimbursable and non-reimbursable totals', async () => {
            const copy = await duplicateCrossCurrencyReport([
                {currency: 'AUD', amount: -500, convertedAmount: -46000, reimbursable: true},
                {currency: 'AUD', amount: -600, convertedAmount: -54000, reimbursable: false},
                {currency: 'INR', amount: -20000, reimbursable: true},
            ]);

            expect(copy?.total).toBe(-120000);
            expect(copy?.reimbursableTotal).toBe(-66000);
            expect(copy?.unheldReimbursableTotal).toBe(-66000);
            expect(copy?.nonReimbursableTotal).toBe(-54000);
        });

        it('should measure an expense by its edited currency, not the one it was created with', async () => {
            // Created in the report's own currency, then edited to USD: the stored conversion is the value that counts.
            const copy = await duplicateCrossCurrencyReport([{currency: 'INR', amount: -46000, modifiedCurrency: 'USD', modifiedAmount: -550, convertedAmount: -47000, reimbursable: true}]);

            expect(copy?.total).toBe(-47000);
            expect(copy?.reimbursableTotal).toBe(-47000);
        });

        it('should apply a cross-currency total that legitimately comes to zero', async () => {
            // A refund cancelling out an expense. The running total for the last copy is 0, which must be written as 0
            // rather than read as "no total to apply" and leave the report showing the first expense on its own.
            const copy = await duplicateCrossCurrencyReport([
                {currency: 'AUD', amount: -500, convertedAmount: -46000, reimbursable: true},
                {currency: 'AUD', amount: 500, convertedAmount: 46000, reimbursable: true},
            ]);

            expect(copy?.total).toBe(0);
            expect(copy?.reimbursableTotal).toBe(0);
        });

        it('should not fabricate a total when duplicating into a workspace with a different output currency', async () => {
            // The stored conversion is expressed in the source report's currency, so it says nothing about GBP.
            const copy = await duplicateCrossCurrencyReport([{currency: 'AUD', amount: -500, convertedAmount: -46000, reimbursable: true}], {
                sourceCurrency: 'INR',
                outputCurrency: 'GBP',
            });

            expect(copy?.currency).toBe('GBP');
            expect(copy?.total).toBe(0);
        });

        it('should total a per diem expense whose rate currency differs from the report currency', async () => {
            // Given a report holding only a per diem expense in another currency, which can happen because a per diem rate carries its own currency
            // When the report is duplicated
            const copy = await duplicateCrossCurrencyReport([
                {
                    currency: 'AUD',
                    amount: -500,
                    convertedAmount: -46000,
                    reimbursable: true,
                    iouRequestType: CONST.IOU.REQUEST_TYPE.PER_DIEM,
                    comment: {
                        type: CONST.TRANSACTION.TYPE.CUSTOM_UNIT,
                        customUnit: {
                            name: CONST.CUSTOM_UNITS.NAME_PER_DIEM_INTERNATIONAL,
                            customUnitID: 'unit1',
                            customUnitRateID: 'rate1',
                            subRates: [{id: 'sub1', quantity: 1, name: 'Full Day', rate: 500}],
                            attributes: {dates: {start: '2024-01-01', end: '2024-01-02'}},
                        },
                    },
                },
            ]);

            // Then the copy has the converted total, which shows the total overrides reach planPerDiemExpense too. Without them the report would keep the zero it was seeded with.
            expect(copy?.total).toBe(-46000);
            expect(copy?.reimbursableTotal).toBe(-46000);
        });

        it('should total a per diem expense at the workspace price and currency its copy is created with', async () => {
            // Given a workspace whose per diem sub-rate now costs 60.00
            const customUnits: Policy['customUnits'] = {
                perDiemUnit: {
                    customUnitID: 'perDiemUnit',
                    name: CONST.CUSTOM_UNITS.NAME_PER_DIEM_INTERNATIONAL,
                    rates: {polandRate: {customUnitRateID: 'polandRate', name: 'Poland', currency: 'INR', subRates: [{id: 'subrate-1', name: 'Full Day', rate: 6000}]}},
                },
            };

            // And a 50.00 per diem expense saved by Expensify Classic, which doesn't save a sub-rate's price, so its copy takes the workspace's current price
            // eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion -- The sub-rate type requires a numeric quantity and a price, but Expensify Classic data has neither
            const classicSubRates = [{key: '0', id: 'subrate-1', name: 'Full Day', quantity: '1'}] as unknown as TransactionCustomUnit['subRates'];
            const classicPerDiem: Partial<Transaction> = {
                currency: 'INR',
                amount: -5000,
                reimbursable: true,
                iouRequestType: CONST.IOU.REQUEST_TYPE.PER_DIEM,
                comment: {
                    type: CONST.TRANSACTION.TYPE.CUSTOM_UNIT,
                    customUnit: {
                        name: CONST.CUSTOM_UNITS.NAME_PER_DIEM_INTERNATIONAL,
                        customUnitID: 'perDiemUnit',
                        customUnitRateID: 'polandRate',
                        subRates: classicSubRates,
                        attributes: {dates: {start: '2026-07-31T05:30:00.000+02:00', end: '2026-07-31T20:00:00.000+02:00'}},
                    },
                },
            };

            // When its report is duplicated
            const copy = await duplicateCrossCurrencyReport([classicPerDiem], {customUnits});

            // Then the copy's total matches the 60.00 expense it holds, so the report and its expense agree while offline
            const allTransactions = await getOnyxValue(ONYXKEYS.COLLECTION.TRANSACTION);
            const copiedPerDiem = Object.values(allTransactions ?? {}).find((transaction) => transaction?.reportID === copy?.reportID);
            expect(copiedPerDiem?.amount).toBe(-6000);
            expect(copy?.total).toBe(-6000);
            expect(copy?.reimbursableTotal).toBe(-6000);
            expect(copy?.unheldReimbursableTotal).toBe(-6000);

            // When a per diem created in New Expensify at 50.00 AUD, before the workspace changed the rate to 60.00 INR, is duplicated
            await Onyx.clear();
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${POLICY_EXPENSE_CHAT_REPORT_ID}`, {reportID: POLICY_EXPENSE_CHAT_REPORT_ID, type: CONST.REPORT.TYPE.CHAT});
            const newDotPerDiem: Partial<Transaction> = {
                ...classicPerDiem,
                currency: 'AUD',
                convertedAmount: -46000,
                comment: {
                    ...classicPerDiem.comment,
                    customUnit: {...classicPerDiem.comment?.customUnit, subRates: [{id: 'subrate-1', name: 'Full Day', quantity: 1, rate: 5000}]},
                },
            };
            const repricedCopy = await duplicateCrossCurrencyReport([newDotPerDiem], {customUnits});

            // Then the copy is totalled at the 60.00 INR the server creates its expense with, not from the source's out-of-date conversion
            expect(repricedCopy?.total).toBe(-6000);
            expect(repricedCopy?.reimbursableTotal).toBe(-6000);

            // When the workspace's rate is now in a currency other than the report's
            await Onyx.clear();
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${POLICY_EXPENSE_CHAT_REPORT_ID}`, {reportID: POLICY_EXPENSE_CHAT_REPORT_ID, type: CONST.REPORT.TYPE.CHAT});
            const audCustomUnits: Policy['customUnits'] = {
                perDiemUnit: {
                    customUnitID: 'perDiemUnit',
                    name: CONST.CUSTOM_UNITS.NAME_PER_DIEM_INTERNATIONAL,
                    rates: {polandRate: {customUnitRateID: 'polandRate', name: 'Poland', currency: 'AUD', subRates: [{id: 'subrate-1', name: 'Full Day', rate: 6000}]}},
                },
            };
            const crossCurrencyCopy = await duplicateCrossCurrencyReport([classicPerDiem], {customUnits: audCustomUnits});

            // Then the copy doesn't guess a conversion, and leaves the total to the server
            expect(crossCurrencyCopy?.total).toBe(0);
            expect(crossCurrencyCopy?.reimbursableTotal).toBe(0);

            // When the workspace deleted the sub-rate, so neither it nor the Expensify Classic expense has a price for it
            await Onyx.clear();
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${POLICY_EXPENSE_CHAT_REPORT_ID}`, {reportID: POLICY_EXPENSE_CHAT_REPORT_ID, type: CONST.REPORT.TYPE.CHAT});
            const deletedSubRateCustomUnits: Policy['customUnits'] = {
                perDiemUnit: {
                    customUnitID: 'perDiemUnit',
                    name: CONST.CUSTOM_UNITS.NAME_PER_DIEM_INTERNATIONAL,
                    rates: {polandRate: {customUnitRateID: 'polandRate', name: 'Poland', currency: 'INR', subRates: []}},
                },
            };
            const unpricedCopy = await duplicateCrossCurrencyReport([classicPerDiem], {customUnits: deletedSubRateCustomUnits});

            // Then that sub-rate is priced at 0, so the copy's total is a number rather than NaN
            expect(unpricedCopy?.total).toBe(0);
            expect(unpricedCopy?.reimbursableTotal).toBe(0);
        });

        it('should not fabricate a total from a conversion that predates an unsynced amount edit', async () => {
            // Only the server recomputes convertedAmount, so while the edit is pending the stored conversion still
            // describes the amount the expense had before it was edited.
            const copy = await duplicateCrossCurrencyReport([
                {currency: 'AUD', amount: -500, convertedAmount: -46000, reimbursable: true},
                {
                    currency: 'AUD',
                    amount: -600,
                    modifiedAmount: -900,
                    convertedAmount: -54000,
                    pendingFields: {amount: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE},
                    reimbursable: true,
                },
            ]);

            expect(copy?.total).toBe(0);
            expect(copy?.reimbursableTotal).toBe(0);
        });

        it('should not fabricate a total when an expense is missing the conversion it needs', async () => {
            const copy = await duplicateCrossCurrencyReport([
                {currency: 'AUD', amount: -500, convertedAmount: -46000, reimbursable: true},
                {currency: 'AUD', amount: -600, convertedAmount: undefined, reimbursable: true},
            ]);

            expect(copy?.total).toBe(0);
            expect(copy?.reimbursableTotal).toBe(0);
        });

        it('should pass shouldPlaySound false to individual expense calls', async () => {
            const tx1 = createCashTransaction('tx1');
            const tx2 = createCashTransaction('tx2');

            duplicateReport(getDefaultParams([tx1, tx2]));
            await waitForBatchedUpdates();

            const requestMoneyCalls = writeSpy.mock.calls.filter(isWriteMockCallForCommand(WRITE_COMMANDS.REQUEST_MONEY));
            expect(requestMoneyCalls).toHaveLength(2);

            for (const call of requestMoneyCalls) {
                expect(call[1]).not.toEqual(expect.objectContaining({shouldPlaySound: true}));
            }
        });
    });

    describe('bulkDuplicateExpenses', () => {
        let writeSpy: jest.Mock;
        let apiSpies: jest.SpyInstance[];

        const mockPolicy: Policy = {
            ...createRandomPolicy(1),
            type: CONST.POLICY.TYPE.TEAM,
            autoReporting: false,
            harvesting: {enabled: false},
            approvalMode: CONST.POLICY.APPROVAL_MODE.BASIC,
        };
        const fakePolicyCategories = createRandomPolicyCategories(3);
        const policyExpenseChat = createRandomReport(1, CONST.REPORT.CHAT_TYPE.POLICY_EXPENSE_CHAT);

        beforeEach(async () => {
            jest.clearAllMocks();
            global.fetch = getGlobalFetchMock();
            writeSpy = jest.fn();
            apiSpies = spyOnApiWrites(writeSpy);
            await Onyx.clear();
            await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${mockPolicy.id}`, mockPolicy);
            await waitForBatchedUpdates();
        });

        afterEach(() => {
            for (const spy of apiSpies) {
                spy.mockRestore();
            }
        });

        it('plans distance duplicates with the draft at the optimistic transaction ID', async () => {
            // Given a distance expense to bulk duplicate to a workspace and a saved draft at the optimistic transaction ID
            const planDistanceRequestSpy = jest.spyOn(require('@libs/actions/IOU/Split'), 'planDistanceRequest');
            const optimisticTransactionDraft: Transaction = {...createRandomTransaction(9), transactionID: CONST.IOU.OPTIMISTIC_TRANSACTION_ID};
            const distanceTransaction: Transaction = {
                ...createRandomTransaction(1),
                transactionID: 'bulk_distance_1',
                amount: -500,
                currency: 'USD',
                iouRequestType: CONST.IOU.REQUEST_TYPE.DISTANCE_MAP,
                comment: {type: 'customUnit', customUnit: {name: CONST.CUSTOM_UNITS.NAME_DISTANCE}},
            };

            // When it is duplicated
            bulkDuplicateExpenses({
                isVendorMatchingBetaEnabled: false,
                personalDetailsByLogins: RORY_PERSONAL_DETAILS_BY_LOGINS,
                conciergeChat: undefined,
                transactionIDs: ['bulk_distance_1'],
                allTransactions: {[`${ONYXKEYS.COLLECTION.TRANSACTION}bulk_distance_1`]: distanceTransaction},
                sourcePolicyIDMap: {},
                targetPolicy: mockPolicy,
                targetPolicyCategories: fakePolicyCategories,
                targetPolicyTags: {},
                targetReport: policyExpenseChat,
                policyTagList: {},
                personalDetails: {[RORY_ACCOUNT_ID]: {accountID: RORY_ACCOUNT_ID, login: RORY_EMAIL}},
                isASAPSubmitBetaEnabled: false,
                introSelected: undefined,
                quickAction: undefined,
                policyRecentlyUsedCurrencies: [],
                isSelfTourViewed: false,
                transactionDrafts: {[CONST.IOU.OPTIMISTIC_TRANSACTION_ID]: optimisticTransactionDraft},
                recentWaypoints: [],
                currentUser: {accountID: RORY_ACCOUNT_ID, email: RORY_EMAIL},
                currentUserPersonalDetails: {accountID: RORY_ACCOUNT_ID, login: RORY_EMAIL},
                currentUserLocalCurrency: undefined,
                delegateAccountID: undefined,
                isTrackIntentUser: false,
                formatPhoneNumber,
                getCurrencyDecimals: getCurrencyDecimalsLocal,
                participantsPolicyTags: {},
                rules: undefined,
                policyDraft: undefined,
            });
            await waitForBatchedUpdates();

            // Then the distance request is planned with that draft
            expect(planDistanceRequestSpy).toHaveBeenCalledWith(expect.objectContaining({existingTransactionDraft: optimisticTransactionDraft}));
            planDistanceRequestSpy.mockRestore();
        });

        it('plans self DM duplicates with the draft at the optimistic transaction ID', async () => {
            // Given an expense to bulk duplicate without a workspace and a saved draft at the optimistic transaction ID
            const planTrackExpenseSpy = jest.spyOn(require('@libs/actions/IOU/TrackExpense'), 'planTrackExpense');
            const optimisticTransactionDraft: Transaction = {...createRandomTransaction(9), transactionID: CONST.IOU.OPTIMISTIC_TRANSACTION_ID};
            const distanceTransaction: Transaction = {
                ...createRandomTransaction(1),
                transactionID: 'bulk_distance_1',
                amount: -500,
                currency: 'USD',
                iouRequestType: CONST.IOU.REQUEST_TYPE.DISTANCE_MAP,
                comment: {type: 'customUnit', customUnit: {name: CONST.CUSTOM_UNITS.NAME_DISTANCE}},
            };

            // When it is duplicated
            bulkDuplicateExpenses({
                isVendorMatchingBetaEnabled: false,
                personalDetailsByLogins: RORY_PERSONAL_DETAILS_BY_LOGINS,
                conciergeChat: undefined,
                transactionIDs: ['bulk_distance_1'],
                allTransactions: {[`${ONYXKEYS.COLLECTION.TRANSACTION}bulk_distance_1`]: distanceTransaction},
                sourcePolicyIDMap: {},
                targetPolicy: undefined,
                targetPolicyCategories: fakePolicyCategories,
                targetPolicyTags: {},
                targetReport: policyExpenseChat,
                policyTagList: {},
                personalDetails: {[RORY_ACCOUNT_ID]: {accountID: RORY_ACCOUNT_ID, login: RORY_EMAIL}},
                isASAPSubmitBetaEnabled: false,
                introSelected: undefined,
                quickAction: undefined,
                policyRecentlyUsedCurrencies: [],
                isSelfTourViewed: false,
                transactionDrafts: {[CONST.IOU.OPTIMISTIC_TRANSACTION_ID]: optimisticTransactionDraft},
                recentWaypoints: [],
                currentUser: {accountID: RORY_ACCOUNT_ID, email: RORY_EMAIL},
                currentUserPersonalDetails: {accountID: RORY_ACCOUNT_ID, login: RORY_EMAIL},
                currentUserLocalCurrency: undefined,
                delegateAccountID: undefined,
                isTrackIntentUser: false,
                formatPhoneNumber,
                getCurrencyDecimals: getCurrencyDecimalsLocal,
                participantsPolicyTags: {},
                rules: undefined,
                policyDraft: undefined,
            });
            await waitForBatchedUpdates();

            // Then the tracked expense is planned with that draft
            expect(planTrackExpenseSpy).toHaveBeenCalledWith(expect.objectContaining({existingTransactionDraft: optimisticTransactionDraft}));
            planTrackExpenseSpy.mockRestore();
        });

        it('should create a single IOU report for multiple bulk-duplicated expenses', async () => {
            // Given bulk duplication is initiated from Spend
            jest.mocked(isSearchTopmostFullScreenRoute).mockReturnValue(true);
            const tx1: Transaction = {
                ...createRandomTransaction(1),
                transactionID: 'bulk_1',
                amount: -500,
                currency: 'USD',
            };
            const tx2: Transaction = {
                ...createRandomTransaction(2),
                transactionID: 'bulk_2',
                amount: -300,
                currency: 'USD',
            };
            const tx3: Transaction = {
                ...createRandomTransaction(3),
                transactionID: 'bulk_3',
                amount: -200,
                currency: 'USD',
            };
            const allTransactions = {
                [`${ONYXKEYS.COLLECTION.TRANSACTION}bulk_1`]: tx1,
                [`${ONYXKEYS.COLLECTION.TRANSACTION}bulk_2`]: tx2,
                [`${ONYXKEYS.COLLECTION.TRANSACTION}bulk_3`]: tx3,
            };

            // When the selected expenses are duplicated
            bulkDuplicateExpenses({
                isVendorMatchingBetaEnabled: false,
                personalDetailsByLogins: RORY_PERSONAL_DETAILS_BY_LOGINS,
                conciergeChat: undefined,
                transactionIDs: ['bulk_1', 'bulk_2', 'bulk_3'],
                allTransactions,
                sourcePolicyIDMap: {},
                targetPolicy: mockPolicy,
                targetPolicyCategories: fakePolicyCategories,
                targetPolicyTags: {},
                targetReport: policyExpenseChat,
                policyTagList: {},
                personalDetails: {[RORY_ACCOUNT_ID]: {accountID: RORY_ACCOUNT_ID, login: RORY_EMAIL}},
                isASAPSubmitBetaEnabled: false,
                introSelected: undefined,
                quickAction: undefined,
                policyRecentlyUsedCurrencies: [],
                isSelfTourViewed: false,
                transactionDrafts: undefined,
                recentWaypoints: [],
                currentUser: {accountID: RORY_ACCOUNT_ID, email: RORY_EMAIL},
                currentUserPersonalDetails: {accountID: RORY_ACCOUNT_ID, login: RORY_EMAIL},
                currentUserLocalCurrency: undefined,
                delegateAccountID: undefined,
                isTrackIntentUser: false,
                formatPhoneNumber,
                getCurrencyDecimals: getCurrencyDecimalsLocal,
                participantsPolicyTags: {},
                rules: undefined,
                policyDraft: undefined,
            });

            await waitForBatchedUpdates();

            const requestMoneyCalls = writeSpy.mock.calls.filter(isWriteMockCallForCommand(WRITE_COMMANDS.REQUEST_MONEY));
            expect(requestMoneyCalls).toHaveLength(3);

            const iouReportIDs = new Set(requestMoneyCalls.map((call) => String(call[1].iouReportID)));
            expect(iouReportIDs.size).toBe(1);

            // Then the expense-added growl is signaled
            expect(signalExpenseAddedGrowl).toHaveBeenCalledTimes(1);
            expect(jest.mocked(signalExpenseAddedGrowl).mock.calls.at(0)?.at(1)).toBe(CONST.SEARCH.DATA_TYPES.EXPENSE);

            // And no copy is flagged as new, since every copy lands on a report this action created, though the later ones look like an insertion by count
            const [copyReportID] = [...iouReportIDs];
            expect((await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT_METADATA}${copyReportID}`))?.pendingNewTransactionIDs).toBeUndefined();
        });

        it('should still duplicate the expenses when no personal details are loaded', async () => {
            // Given an expense to duplicate while the personal details list has not loaded yet
            jest.mocked(isSearchTopmostFullScreenRoute).mockReturnValue(true);
            const transaction: Transaction = {
                ...createRandomTransaction(1),
                transactionID: 'bulk_1',
                amount: -500,
                currency: 'USD',
            };

            // When the expense is duplicated
            bulkDuplicateExpenses({
                isVendorMatchingBetaEnabled: false,
                personalDetailsByLogins: RORY_PERSONAL_DETAILS_BY_LOGINS,
                conciergeChat: undefined,
                transactionIDs: ['bulk_1'],
                allTransactions: {[`${ONYXKEYS.COLLECTION.TRANSACTION}bulk_1`]: transaction},
                sourcePolicyIDMap: {},
                targetPolicy: mockPolicy,
                targetPolicyCategories: fakePolicyCategories,
                targetPolicyTags: {},
                targetReport: policyExpenseChat,
                policyTagList: {},
                personalDetails: undefined,
                isASAPSubmitBetaEnabled: false,
                introSelected: undefined,
                quickAction: undefined,
                policyRecentlyUsedCurrencies: [],
                isSelfTourViewed: false,
                transactionDrafts: undefined,
                recentWaypoints: [],
                currentUser: {accountID: RORY_ACCOUNT_ID, email: RORY_EMAIL},
                currentUserPersonalDetails: {accountID: RORY_ACCOUNT_ID, login: RORY_EMAIL},
                currentUserLocalCurrency: undefined,
                delegateAccountID: undefined,
                isTrackIntentUser: false,
                formatPhoneNumber,
                getCurrencyDecimals: getCurrencyDecimalsLocal,
                participantsPolicyTags: {},
                rules: undefined,
                policyDraft: undefined,
            });
            await waitForBatchedUpdates();

            // Then the copy is still created, since mention names are only a nice-to-have for the copied description
            expect(writeSpy.mock.calls.filter(isWriteMockCallForCommand(WRITE_COMMANDS.REQUEST_MONEY))).toHaveLength(1);
        });

        it('should keep the mentioned user login in the duplicated expense description', async () => {
            // Given an expense whose description mentions a user by accountID, with that user's personal details loaded
            jest.mocked(isSearchTopmostFullScreenRoute).mockReturnValue(true);
            const mentionedAccountID = 9876;
            const mentionedLogin = 'mentioned@test.com';
            const transaction: Transaction = {
                ...createRandomTransaction(1),
                transactionID: 'bulk_1',
                amount: -500,
                currency: 'USD',
                comment: {comment: `<mention-user accountID="${mentionedAccountID}"></mention-user> please check`},
            };

            // When the expense is duplicated
            bulkDuplicateExpenses({
                isVendorMatchingBetaEnabled: false,
                personalDetailsByLogins: RORY_PERSONAL_DETAILS_BY_LOGINS,
                conciergeChat: undefined,
                transactionIDs: ['bulk_1'],
                allTransactions: {[`${ONYXKEYS.COLLECTION.TRANSACTION}bulk_1`]: transaction},
                sourcePolicyIDMap: {},
                targetPolicy: mockPolicy,
                targetPolicyCategories: fakePolicyCategories,
                targetPolicyTags: {},
                targetReport: policyExpenseChat,
                policyTagList: {},
                personalDetails: {[mentionedAccountID]: {accountID: mentionedAccountID, login: mentionedLogin}},
                isASAPSubmitBetaEnabled: false,
                introSelected: undefined,
                quickAction: undefined,
                policyRecentlyUsedCurrencies: [],
                isSelfTourViewed: false,
                transactionDrafts: undefined,
                recentWaypoints: [],
                currentUser: {accountID: RORY_ACCOUNT_ID, email: RORY_EMAIL},
                currentUserPersonalDetails: {accountID: RORY_ACCOUNT_ID, login: RORY_EMAIL},
                currentUserLocalCurrency: undefined,
                delegateAccountID: undefined,
                isTrackIntentUser: false,
                formatPhoneNumber,
                getCurrencyDecimals: getCurrencyDecimalsLocal,
                participantsPolicyTags: {},
                rules: undefined,
                policyDraft: undefined,
            });
            await waitForBatchedUpdates();

            // Then the copy's description names the mentioned user by login, since the accountID-only tag is resolved through the passed personal details
            const requestMoneyCalls = writeSpy.mock.calls.filter(isWriteMockCallForCommand(WRITE_COMMANDS.REQUEST_MONEY));
            expect(requestMoneyCalls).toHaveLength(1);
            expect(requestMoneyCalls.at(0)?.[1].comment).toContain(`@${mentionedLogin}`);
        });

        it('should read each written transaction ID from the distance plan when bulk-duplicating distance expenses', async () => {
            // Given three reported distance expenses selected in Spend, which take the distance branch the sibling test above does not reach
            jest.mocked(isSearchTopmostFullScreenRoute).mockReturnValue(true);
            const buildDistanceTransaction = (seed: number, transactionID: string): Transaction => ({
                ...createRandomTransaction(seed),
                transactionID,
                amount: -500 * seed,
                currency: 'USD',
                iouRequestType: CONST.IOU.REQUEST_TYPE.DISTANCE,
                comment: {
                    type: CONST.TRANSACTION.TYPE.CUSTOM_UNIT,
                    customUnit: {distanceUnit: CONST.CUSTOM_UNITS.DISTANCE_UNIT_MILES, name: CONST.CUSTOM_UNITS.NAME_DISTANCE, quantity: 10 * seed},
                    waypoints: {
                        waypoint0: {address: 'Start', lat: 37.7749, lng: -122.4194},
                        waypoint1: {address: 'End', lat: 34.0522, lng: -118.2437},
                    },
                },
            });
            const distanceTransactionIDs = ['bulk_distance_1', 'bulk_distance_2', 'bulk_distance_3'];
            const allTransactions = Object.fromEntries(
                distanceTransactionIDs.map((transactionID, index) => [`${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}`, buildDistanceTransaction(index + 1, transactionID)]),
            );

            // When they are duplicated in one bulk action
            bulkDuplicateExpenses({
                isVendorMatchingBetaEnabled: false,
                personalDetailsByLogins: RORY_PERSONAL_DETAILS_BY_LOGINS,
                conciergeChat: undefined,
                transactionIDs: distanceTransactionIDs,
                allTransactions,
                sourcePolicyIDMap: {},
                targetPolicy: mockPolicy,
                targetPolicyCategories: fakePolicyCategories,
                targetPolicyTags: {},
                targetReport: policyExpenseChat,
                policyTagList: {},
                personalDetails: {[RORY_ACCOUNT_ID]: {accountID: RORY_ACCOUNT_ID, login: RORY_EMAIL}},
                isASAPSubmitBetaEnabled: false,
                introSelected: undefined,
                quickAction: undefined,
                policyRecentlyUsedCurrencies: [],
                isSelfTourViewed: false,
                transactionDrafts: undefined,
                recentWaypoints: [],
                currentUser: {accountID: RORY_ACCOUNT_ID, email: RORY_EMAIL},
                currentUserPersonalDetails: {accountID: RORY_ACCOUNT_ID, login: RORY_EMAIL},
                currentUserLocalCurrency: undefined,
                delegateAccountID: undefined,
                isTrackIntentUser: false,
                formatPhoneNumber,
                getCurrencyDecimals: getCurrencyDecimalsLocal,
                participantsPolicyTags: {},
                rules: undefined,
                policyDraft: undefined,
            });

            await waitForBatchedUpdates();

            // Then each selected expense is written once through the distance command
            const distanceCalls = writeSpy.mock.calls.filter(isWriteMockCallForCommand(WRITE_COMMANDS.CREATE_DISTANCE_REQUEST));
            expect(distanceCalls).toHaveLength(3);

            // Then the growl names the transaction the last duplicate was written at. The loop reads that ID from the distance plan, so losing it leaves the growl without a target.
            expect(signalExpenseAddedGrowl).toHaveBeenCalledTimes(1);
            expect(jest.mocked(signalExpenseAddedGrowl).mock.calls.at(0)?.at(0)).toBe(distanceCalls.at(-1)?.[1].transactionID);
            expect(jest.mocked(signalExpenseAddedGrowl).mock.calls.at(0)?.at(1)).toBe(CONST.SEARCH.DATA_TYPES.EXPENSE);
        });

        it('should keep adding per diem copies to one report when one in the middle cannot be planned', async () => {
            // Given three per diem expenses selected in Spend, where the second lost its sub-rates and so cannot be copied
            jest.mocked(isSearchTopmostFullScreenRoute).mockReturnValue(true);
            const buildPerDiemTransaction = (seed: number, transactionID: string, subRates: TransactionCustomUnit['subRates']): Transaction => ({
                ...createRandomTransaction(seed),
                transactionID,
                currency: CONST.CURRENCY.USD,
                iouRequestType: CONST.IOU.REQUEST_TYPE.PER_DIEM,
                comment: {
                    type: CONST.TRANSACTION.TYPE.CUSTOM_UNIT,
                    customUnit: {
                        name: CONST.CUSTOM_UNITS.NAME_PER_DIEM_INTERNATIONAL,
                        customUnitID: 'unit-123',
                        customUnitRateID: 'rate-456',
                        subRates,
                        attributes: {dates: {start: '2024-01-01 00:00:00', end: '2024-01-02 00:00:00'}},
                    },
                },
            });
            const allTransactions = {
                [`${ONYXKEYS.COLLECTION.TRANSACTION}bulk_per_diem_1`]: buildPerDiemTransaction(1, 'bulk_per_diem_1', [{id: 'full-day', quantity: 1, name: 'Full Day', rate: 10000}]),
                [`${ONYXKEYS.COLLECTION.TRANSACTION}bulk_per_diem_2`]: buildPerDiemTransaction(2, 'bulk_per_diem_2', []),
                [`${ONYXKEYS.COLLECTION.TRANSACTION}bulk_per_diem_3`]: buildPerDiemTransaction(3, 'bulk_per_diem_3', [{id: 'half-day', quantity: 1, name: 'Half Day', rate: 5000}]),
            };

            // Given the first copy has not reached Onyx by the time the third one is planned, so its report can only come from the batch itself
            const heldUpdates: Array<() => void> = [];
            const recordWriteAndHoldUpdates = (command: string, params: unknown, options?: {optimisticData?: OptimisticUpdates}) => {
                writeSpy(command, params, options);
                heldUpdates.push(() => applyOptimisticUpdates(options?.optimisticData));
                return Promise.resolve();
            };
            for (const spy of apiSpies) {
                spy.mockImplementation(recordWriteAndHoldUpdates);
            }

            // When they are duplicated in one bulk action
            bulkDuplicateExpenses({
                isVendorMatchingBetaEnabled: false,
                personalDetailsByLogins: RORY_PERSONAL_DETAILS_BY_LOGINS,
                conciergeChat: undefined,
                transactionIDs: ['bulk_per_diem_1', 'bulk_per_diem_2', 'bulk_per_diem_3'],
                allTransactions,
                sourcePolicyIDMap: {},
                targetPolicy: {...mockPolicy, outputCurrency: CONST.CURRENCY.USD},
                targetPolicyCategories: fakePolicyCategories,
                targetPolicyTags: {},
                targetReport: policyExpenseChat,
                policyTagList: {},
                personalDetails: {[RORY_ACCOUNT_ID]: {accountID: RORY_ACCOUNT_ID, login: RORY_EMAIL}},
                isASAPSubmitBetaEnabled: false,
                introSelected: undefined,
                quickAction: undefined,
                policyRecentlyUsedCurrencies: [],
                isSelfTourViewed: false,
                transactionDrafts: undefined,
                recentWaypoints: [],
                currentUser: {accountID: RORY_ACCOUNT_ID, email: RORY_EMAIL},
                currentUserPersonalDetails: {accountID: RORY_ACCOUNT_ID, login: RORY_EMAIL},
                currentUserLocalCurrency: undefined,
                delegateAccountID: undefined,
                isTrackIntentUser: false,
                formatPhoneNumber,
                getCurrencyDecimals: getCurrencyDecimalsLocal,
                participantsPolicyTags: {},
                rules: undefined,
                policyDraft: undefined,
            });
            for (const applyHeldUpdate of heldUpdates) {
                applyHeldUpdate();
            }
            await waitForBatchedUpdates();

            // Then only the two complete expenses are written, both onto the same report
            const perDiemCalls = writeSpy.mock.calls.filter(isWriteMockCallForCommand(WRITE_COMMANDS.CREATE_PER_DIEM_REQUEST));
            expect(perDiemCalls).toHaveLength(2);
            const copyReportID = String(perDiemCalls.at(0)?.[1].iouReportID);
            expect(perDiemCalls.at(1)?.[1].iouReportID).toBe(copyReportID);

            // Then the report counts both copies, so the expense that was skipped did not make the batch forget the first one
            const copyReport = await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT}${copyReportID}`);
            expect(copyReport?.total).toBe(-15000);

            // Then the growl names the last copy that was written
            expect(signalExpenseAddedGrowl).toHaveBeenCalledTimes(1);
            expect(signalExpenseAddedGrowl).toHaveBeenCalledWith(perDiemCalls.at(-1)?.[1].transactionID, CONST.SEARCH.DATA_TYPES.EXPENSE);
        });

        it('should not defer auto submit or signal the growl outside Spend when the last selected expense is unreported', async () => {
            // Given bulk duplication is initiated outside Spend
            jest.mocked(isSearchTopmostFullScreenRoute).mockReturnValue(false);
            const reportedTransaction: Transaction = {
                ...createRandomTransaction(1),
                transactionID: 'bulk_reported',
                amount: -500,
                currency: 'USD',
            };
            const unreportedTransaction: Transaction = {
                ...createRandomTransaction(2),
                transactionID: 'bulk_unreported',
                reportID: CONST.REPORT.UNREPORTED_REPORT_ID,
                amount: -300,
                currency: 'USD',
            };
            const allTransactions = {
                [`${ONYXKEYS.COLLECTION.TRANSACTION}bulk_reported`]: reportedTransaction,
                [`${ONYXKEYS.COLLECTION.TRANSACTION}bulk_unreported`]: unreportedTransaction,
            };

            // When the selected expenses are duplicated
            bulkDuplicateExpenses({
                isVendorMatchingBetaEnabled: false,
                personalDetailsByLogins: RORY_PERSONAL_DETAILS_BY_LOGINS,
                conciergeChat: undefined,
                transactionIDs: ['bulk_reported', 'bulk_unreported'],
                allTransactions,
                sourcePolicyIDMap: {},
                targetPolicy: mockPolicy,
                targetPolicyCategories: fakePolicyCategories,
                targetPolicyTags: {},
                targetReport: policyExpenseChat,
                policyTagList: {},
                personalDetails: {[RORY_ACCOUNT_ID]: {accountID: RORY_ACCOUNT_ID, login: RORY_EMAIL}},
                isASAPSubmitBetaEnabled: false,
                introSelected: undefined,
                quickAction: undefined,
                policyRecentlyUsedCurrencies: [],
                isSelfTourViewed: false,
                transactionDrafts: undefined,
                recentWaypoints: [],
                currentUser: {accountID: RORY_ACCOUNT_ID, email: RORY_EMAIL},
                currentUserPersonalDetails: {accountID: RORY_ACCOUNT_ID, login: RORY_EMAIL},
                currentUserLocalCurrency: undefined,
                delegateAccountID: undefined,
                isTrackIntentUser: false,
                formatPhoneNumber,
                getCurrencyDecimals: getCurrencyDecimalsLocal,
                participantsPolicyTags: {},
                rules: undefined,
                policyDraft: undefined,
            });

            await waitForBatchedUpdates();

            const requestMoneyCalls = writeSpy.mock.calls.filter(isWriteMockCallForCommand(WRITE_COMMANDS.REQUEST_MONEY));
            const trackExpenseCalls = writeSpy.mock.calls.filter(isWriteMockCallForCommand(WRITE_COMMANDS.TRACK_EXPENSE));
            expect(requestMoneyCalls).toHaveLength(1);
            expect(trackExpenseCalls).toHaveLength(1);
            expect(requestMoneyCalls.at(0)?.[1].shouldDeferAutoSubmit).toBeFalsy();

            // Then the expense-added growl is not signaled
            expect(signalExpenseAddedGrowl).not.toHaveBeenCalled();
        });

        it('should add every bulk-duplicated expense to the open expense report passed as targetReport', async () => {
            // Given an open expense report on a workspace, while the workspace chat points at a different, newer report
            const sourceChatReport: Report = {
                ...createRandomReport(42, CONST.REPORT.CHAT_TYPE.POLICY_EXPENSE_CHAT),
                policyID: mockPolicy.id,
                ownerAccountID: RORY_ACCOUNT_ID,
                iouReportID: 'newest-report',
                hasOutstandingChildRequest: false,
            };
            const sourceExpenseReport: Report = {
                ...createRandomReport(43, undefined),
                type: CONST.REPORT.TYPE.EXPENSE,
                policyID: mockPolicy.id,
                chatReportID: sourceChatReport.reportID,
                ownerAccountID: RORY_ACCOUNT_ID,
                stateNum: CONST.REPORT.STATE_NUM.OPEN,
                statusNum: CONST.REPORT.STATUS_NUM.OPEN,
                currency: 'USD',
                errorFields: undefined,
                pendingFields: undefined,
            };
            const tx1: Transaction = {...createRandomTransaction(1), transactionID: 'bulk_source_1', reportID: sourceExpenseReport.reportID, amount: -500, currency: 'USD'};
            const tx2: Transaction = {...createRandomTransaction(2), transactionID: 'bulk_source_2', reportID: sourceExpenseReport.reportID, amount: -300, currency: 'USD'};
            const allTransactions = {
                [`${ONYXKEYS.COLLECTION.TRANSACTION}bulk_source_1`]: tx1,
                [`${ONYXKEYS.COLLECTION.TRANSACTION}bulk_source_2`]: tx2,
            };

            await Onyx.set(ONYXKEYS.SESSION, {accountID: RORY_ACCOUNT_ID, email: RORY_EMAIL});
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${sourceChatReport.reportID}`, sourceChatReport);
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${sourceExpenseReport.reportID}`, sourceExpenseReport);
            await waitForBatchedUpdates();

            // When both expenses are bulk duplicated with that expense report as the target
            bulkDuplicateExpenses({
                isVendorMatchingBetaEnabled: false,
                personalDetailsByLogins: RORY_PERSONAL_DETAILS_BY_LOGINS,
                conciergeChat: undefined,
                transactionIDs: ['bulk_source_1', 'bulk_source_2'],
                allTransactions,
                sourcePolicyIDMap: {},
                targetPolicy: mockPolicy,
                targetPolicyCategories: fakePolicyCategories,
                targetPolicyTags: {},
                targetReport: sourceExpenseReport,
                policyTagList: {},
                personalDetails: {[RORY_ACCOUNT_ID]: {accountID: RORY_ACCOUNT_ID, login: RORY_EMAIL}},
                isASAPSubmitBetaEnabled: false,
                introSelected: undefined,
                quickAction: undefined,
                policyRecentlyUsedCurrencies: [],
                isSelfTourViewed: false,
                transactionDrafts: undefined,
                recentWaypoints: [],
                currentUser: {accountID: RORY_ACCOUNT_ID, email: RORY_EMAIL},
                currentUserPersonalDetails: {accountID: RORY_ACCOUNT_ID, login: RORY_EMAIL},
                currentUserLocalCurrency: undefined,
                delegateAccountID: undefined,
                isTrackIntentUser: false,
                formatPhoneNumber,
                getCurrencyDecimals: getCurrencyDecimalsLocal,
                participantsPolicyTags: {},
                rules: undefined,
                policyDraft: undefined,
            });
            await waitForBatchedUpdates();

            // Then every copy is requested on the source expense report, not on the report the workspace chat points at
            const requestMoneyCalls = writeSpy.mock.calls.filter(isWriteMockCallForCommand(WRITE_COMMANDS.REQUEST_MONEY));
            expect(requestMoneyCalls).toHaveLength(2);
            for (const call of requestMoneyCalls) {
                expect(call[1].iouReportID).toBe(sourceExpenseReport.reportID);
            }
        });

        it('should keep every copy on an open expense report target when instant submit would otherwise split them', async () => {
            // Given a workspace with instant submit, no approvals and payments off, which closes a report as soon as it is auto-submitted,
            // and an open (for example retracted) expense report on it that already holds a reimbursable expense
            const instantSubmitPolicy: Policy = {
                ...mockPolicy,
                autoReporting: true,
                autoReportingFrequency: CONST.POLICY.AUTO_REPORTING_FREQUENCIES.INSTANT,
                approvalMode: CONST.POLICY.APPROVAL_MODE.OPTIONAL,
                reimbursementChoice: CONST.POLICY.REIMBURSEMENT_CHOICES.REIMBURSEMENT_NO,
            };
            const sourceChatReport: Report = {
                ...createRandomReport(52, CONST.REPORT.CHAT_TYPE.POLICY_EXPENSE_CHAT),
                policyID: instantSubmitPolicy.id,
                ownerAccountID: RORY_ACCOUNT_ID,
                iouReportID: 'newest-report',
                hasOutstandingChildRequest: false,
            };
            const sourceExpenseReport: Report = {
                ...createRandomReport(53, undefined),
                type: CONST.REPORT.TYPE.EXPENSE,
                policyID: instantSubmitPolicy.id,
                chatReportID: sourceChatReport.reportID,
                ownerAccountID: RORY_ACCOUNT_ID,
                stateNum: CONST.REPORT.STATE_NUM.OPEN,
                statusNum: CONST.REPORT.STATUS_NUM.OPEN,
                currency: 'USD',
                total: -800,
                nonReimbursableTotal: 0,
                errorFields: undefined,
                pendingFields: undefined,
            };
            const tx1: Transaction = {
                ...createRandomTransaction(1),
                transactionID: 'instant_source_1',
                reportID: sourceExpenseReport.reportID,
                amount: -500,
                currency: 'USD',
                reimbursable: true,
            };
            const tx2: Transaction = {
                ...createRandomTransaction(2),
                transactionID: 'instant_source_2',
                reportID: sourceExpenseReport.reportID,
                amount: -300,
                currency: 'USD',
                reimbursable: true,
            };
            const allTransactions = {
                [`${ONYXKEYS.COLLECTION.TRANSACTION}instant_source_1`]: tx1,
                [`${ONYXKEYS.COLLECTION.TRANSACTION}instant_source_2`]: tx2,
            };

            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${instantSubmitPolicy.id}`, instantSubmitPolicy);
            await Onyx.set(ONYXKEYS.SESSION, {accountID: RORY_ACCOUNT_ID, email: RORY_EMAIL});
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${sourceChatReport.reportID}`, sourceChatReport);
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${sourceExpenseReport.reportID}`, sourceExpenseReport);
            await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION}instant_source_1`, tx1);
            await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION}instant_source_2`, tx2);
            await waitForBatchedUpdates();

            // When both expenses are bulk duplicated with that expense report as the target
            bulkDuplicateExpenses({
                isVendorMatchingBetaEnabled: false,
                personalDetailsByLogins: RORY_PERSONAL_DETAILS_BY_LOGINS,
                conciergeChat: undefined,
                transactionIDs: ['instant_source_1', 'instant_source_2'],
                allTransactions,
                sourcePolicyIDMap: {},
                targetPolicy: instantSubmitPolicy,
                targetPolicyCategories: fakePolicyCategories,
                targetPolicyTags: {},
                targetReport: sourceExpenseReport,
                policyTagList: {},
                personalDetails: {[RORY_ACCOUNT_ID]: {accountID: RORY_ACCOUNT_ID, login: RORY_EMAIL}},
                isASAPSubmitBetaEnabled: false,
                introSelected: undefined,
                quickAction: undefined,
                policyRecentlyUsedCurrencies: [],
                isSelfTourViewed: false,
                transactionDrafts: undefined,
                recentWaypoints: [],
                currentUser: {accountID: RORY_ACCOUNT_ID, email: RORY_EMAIL},
                currentUserPersonalDetails: {accountID: RORY_ACCOUNT_ID, login: RORY_EMAIL},
                currentUserLocalCurrency: undefined,
                delegateAccountID: undefined,
                isTrackIntentUser: false,
                formatPhoneNumber,
                getCurrencyDecimals: getCurrencyDecimalsLocal,
                participantsPolicyTags: {},
                rules: undefined,
                policyDraft: undefined,
            });
            await waitForBatchedUpdates();

            // Then both copies land on the source report and only the last one lets the server auto-submit it, so the server
            // doesn't close the report before the second copy arrives
            const requestMoneyCalls = writeSpy.mock.calls.filter(isWriteMockCallForCommand(WRITE_COMMANDS.REQUEST_MONEY));
            expect(requestMoneyCalls.map((call) => call[1].iouReportID)).toEqual([sourceExpenseReport.reportID, sourceExpenseReport.reportID]);
            expect(requestMoneyCalls.map((call) => call[1].shouldDeferAutoSubmit)).toEqual([true, false]);

            // And the optimistic total counts both copies instead of being rebuilt from the report as it was before the first copy
            const updatedSourceReport = await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT}${sourceExpenseReport.reportID}`);
            expect(updatedSourceReport?.total).toBe(-1600);
        });

        it('should finalize the shared optimistic report state when a bulk duplicate batch ends with a distance expense', async () => {
            // Given an Instant Submit workspace (ASAP Submit beta off) with a regular expense followed by a manual distance expense
            const instantSubmitPolicy: Policy = {
                ...mockPolicy,
                autoReporting: true,
                autoReportingFrequency: CONST.POLICY.AUTO_REPORTING_FREQUENCIES.INSTANT,
                approvalMode: CONST.POLICY.APPROVAL_MODE.BASIC,
            };
            const chatReport: Report = {
                ...createRandomReport(55, CONST.REPORT.CHAT_TYPE.POLICY_EXPENSE_CHAT),
                policyID: instantSubmitPolicy.id,
                ownerAccountID: RORY_ACCOUNT_ID,
                iouReportID: undefined,
                hasOutstandingChildRequest: false,
            };
            const regularTransaction: Transaction = {
                ...createRandomTransaction(1),
                transactionID: 'mixed_regular_1',
                reportID: 'source-report-1',
                amount: -500,
                currency: 'USD',
                reimbursable: true,
            };
            const distanceTransaction: Transaction = {
                ...createRandomTransaction(2),
                transactionID: 'mixed_distance_2',
                reportID: 'source-report-1',
                iouRequestType: CONST.IOU.REQUEST_TYPE.DISTANCE_MANUAL,
                amount: -700,
                currency: 'USD',
                reimbursable: true,
                comment: {
                    type: CONST.TRANSACTION.TYPE.CUSTOM_UNIT,
                    customUnit: {
                        name: CONST.CUSTOM_UNITS.NAME_DISTANCE,
                        customUnitRateID: 'rate-1',
                        quantity: 10,
                        distanceUnit: CONST.CUSTOM_UNITS.DISTANCE_UNIT_MILES,
                    },
                },
            };

            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${instantSubmitPolicy.id}`, instantSubmitPolicy);
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${chatReport.reportID}`, chatReport);

            // When both expenses are bulk-duplicated onto the workspace chat
            bulkDuplicateExpenses({
                isVendorMatchingBetaEnabled: false,
                personalDetailsByLogins: RORY_PERSONAL_DETAILS_BY_LOGINS,
                transactionIDs: [regularTransaction.transactionID, distanceTransaction.transactionID],
                allTransactions: {
                    [`${ONYXKEYS.COLLECTION.TRANSACTION}${regularTransaction.transactionID}`]: regularTransaction,
                    [`${ONYXKEYS.COLLECTION.TRANSACTION}${distanceTransaction.transactionID}`]: distanceTransaction,
                },
                sourcePolicyIDMap: {},
                targetPolicy: instantSubmitPolicy,
                targetPolicyCategories: {},
                targetPolicyTags: {},
                targetReport: chatReport,
                policyTagList: {},
                personalDetails: {[RORY_ACCOUNT_ID]: {accountID: RORY_ACCOUNT_ID, login: RORY_EMAIL}},
                isASAPSubmitBetaEnabled: false,
                introSelected: undefined,
                quickAction: undefined,
                policyRecentlyUsedCurrencies: [],
                isSelfTourViewed: false,
                transactionDrafts: undefined,
                recentWaypoints: [],
                currentUser: {accountID: RORY_ACCOUNT_ID, email: RORY_EMAIL},
                currentUserPersonalDetails: {accountID: RORY_ACCOUNT_ID, login: RORY_EMAIL},
                conciergeChat: undefined,
                currentUserLocalCurrency: undefined,
                delegateAccountID: undefined,
                isTrackIntentUser: false,
                formatPhoneNumber,
                getCurrencyDecimals: getCurrencyDecimalsLocal,
                participantsPolicyTags: {},
                rules: undefined,
                policyDraft: undefined,
            });
            await waitForBatchedUpdates();

            // Then the final distance item finalizes the shared optimistic report from OPEN to SUBMITTED
            const requestMoneyCall = writeSpy.mock.calls.find(isWriteMockCallForCommand(WRITE_COMMANDS.REQUEST_MONEY));
            const distanceCall = writeSpy.mock.calls.find(isWriteMockCallForCommand(WRITE_COMMANDS.CREATE_DISTANCE_REQUEST));
            expect(requestMoneyCall?.[1].shouldDeferAutoSubmit).toBe(true);
            expect(distanceCall?.[1].shouldDeferAutoSubmit).toBe(false);
            const sharedReportID = requestMoneyCall?.[1].iouReportID;
            expect(sharedReportID).toBeTruthy();
            expect(distanceCall?.[1].iouReportID).toBe(sharedReportID);
            const updatedReport = await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT}${String(sharedReportID)}`);
            expect(updatedReport?.stateNum).toBe(CONST.REPORT.STATE_NUM.SUBMITTED);
            expect(updatedReport?.statusNum).toBe(CONST.REPORT.STATUS_NUM.SUBMITTED);
        });

        it('should move the remaining copies to a new report when a copy makes the expense report target stop accepting expenses', async () => {
            // Given a submitted expense report still waiting on its first approver, on a workspace whose approval rule sends
            // reports over 1000 to a different approver. The submitter can only add expenses while the report stays with its first approver.
            const firstApproverEmail = 'first.approver@expensifail.com';
            const firstApproverAccountID = 41;
            const overLimitApproverEmail = 'over.limit.approver@expensifail.com';
            const overLimitApproverAccountID = 42;
            const approvalPolicy: Policy = {...mockPolicy, approver: firstApproverEmail};
            const overLimitRuleKey = `${ONYXKEYS.COLLECTION.RULE}1`;
            const rules: OnyxCollection<Rule> = {
                [overLimitRuleKey]: {
                    scope: CONST.RULES.SCOPE.POLICY,
                    scopeID: approvalPolicy.id,
                    triggers: toIndexMap([CONST.RULES.TRIGGERS.REPORT_SUBMIT]),
                    filters: {
                        operator: CONST.SEARCH.SYNTAX_OPERATORS.AND,
                        left: {operator: CONST.SEARCH.SYNTAX_OPERATORS.EQUAL_TO, left: CONST.SEARCH.SYNTAX_FILTER_KEYS.FROM, right: RORY_EMAIL},
                        right: {operator: CONST.SEARCH.SYNTAX_OPERATORS.GREATER_THAN, left: CONST.SEARCH.SYNTAX_FILTER_KEYS.AMOUNT, right: 1000},
                    },
                    actions: toIndexMap([{name: CONST.RULES.ACTIONS.FORWARD_TO, approver: overLimitApproverEmail}]),
                },
            };
            const sourceChatReport: Report = {
                ...createRandomReport(62, CONST.REPORT.CHAT_TYPE.POLICY_EXPENSE_CHAT),
                policyID: approvalPolicy.id,
                ownerAccountID: RORY_ACCOUNT_ID,
                hasOutstandingChildRequest: false,
            };
            const sourceExpenseReport: Report = {
                ...createRandomReport(63, undefined),
                type: CONST.REPORT.TYPE.EXPENSE,
                policyID: approvalPolicy.id,
                chatReportID: sourceChatReport.reportID,
                ownerAccountID: RORY_ACCOUNT_ID,
                managerID: firstApproverAccountID,
                stateNum: CONST.REPORT.STATE_NUM.SUBMITTED,
                statusNum: CONST.REPORT.STATUS_NUM.SUBMITTED,
                currency: 'USD',
                total: -800,
                nonReimbursableTotal: 0,
                errorFields: undefined,
                pendingFields: undefined,
            };
            const tx1: Transaction = {...createRandomTransaction(1), transactionID: 'limit_source_1', reportID: sourceExpenseReport.reportID, amount: -500, currency: 'USD'};
            const tx2: Transaction = {...createRandomTransaction(2), transactionID: 'limit_source_2', reportID: sourceExpenseReport.reportID, amount: -300, currency: 'USD'};
            const allTransactions = {
                [`${ONYXKEYS.COLLECTION.TRANSACTION}limit_source_1`]: tx1,
                [`${ONYXKEYS.COLLECTION.TRANSACTION}limit_source_2`]: tx2,
            };

            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${approvalPolicy.id}`, approvalPolicy);
            await Onyx.set(ONYXKEYS.SESSION, {accountID: RORY_ACCOUNT_ID, email: RORY_EMAIL});
            await Onyx.set(ONYXKEYS.PERSONAL_DETAILS_LIST, {
                [RORY_ACCOUNT_ID]: {accountID: RORY_ACCOUNT_ID, login: RORY_EMAIL},
                [firstApproverAccountID]: {accountID: firstApproverAccountID, login: firstApproverEmail},
                [overLimitApproverAccountID]: {accountID: overLimitApproverAccountID, login: overLimitApproverEmail},
            });
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${sourceChatReport.reportID}`, sourceChatReport);
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${sourceExpenseReport.reportID}`, sourceExpenseReport);
            await waitForBatchedUpdates();

            // When both expenses are bulk duplicated onto that report, so the first copy raises its total from 800 to 1300
            bulkDuplicateExpenses({
                isVendorMatchingBetaEnabled: false,
                personalDetailsByLogins: {
                    ...RORY_PERSONAL_DETAILS_BY_LOGINS,
                    [firstApproverEmail]: {accountID: firstApproverAccountID, login: firstApproverEmail},
                    [overLimitApproverEmail]: {accountID: overLimitApproverAccountID, login: overLimitApproverEmail},
                },
                conciergeChat: undefined,
                transactionIDs: ['limit_source_1', 'limit_source_2'],
                allTransactions,
                sourcePolicyIDMap: {},
                targetPolicy: approvalPolicy,
                targetPolicyCategories: fakePolicyCategories,
                targetPolicyTags: {},
                targetReport: sourceExpenseReport,
                policyTagList: {},
                personalDetails: {
                    [RORY_ACCOUNT_ID]: {accountID: RORY_ACCOUNT_ID, login: RORY_EMAIL},
                    [firstApproverAccountID]: {accountID: firstApproverAccountID, login: firstApproverEmail},
                },
                isASAPSubmitBetaEnabled: false,
                introSelected: undefined,
                quickAction: undefined,
                policyRecentlyUsedCurrencies: [],
                isSelfTourViewed: false,
                transactionDrafts: undefined,
                recentWaypoints: [],
                currentUser: {accountID: RORY_ACCOUNT_ID, email: RORY_EMAIL},
                currentUserPersonalDetails: {accountID: RORY_ACCOUNT_ID, login: RORY_EMAIL},
                currentUserLocalCurrency: undefined,
                delegateAccountID: undefined,
                isTrackIntentUser: false,
                formatPhoneNumber,
                getCurrencyDecimals: getCurrencyDecimalsLocal,
                participantsPolicyTags: {},
                rules,
                policyDraft: undefined,
            });
            await waitForBatchedUpdates();

            // Then the first copy lands on the source report, and the second goes to a new report in the same workspace chat,
            // because the source report now belongs to the over-limit approver and the submitter can't add to it anymore
            const requestMoneyCalls = writeSpy.mock.calls.filter(isWriteMockCallForCommand(WRITE_COMMANDS.REQUEST_MONEY));
            expect(requestMoneyCalls).toHaveLength(2);
            expect(requestMoneyCalls.at(0)?.[1].iouReportID).toBe(sourceExpenseReport.reportID);
            expect(requestMoneyCalls.at(1)?.[1].iouReportID).not.toBe(sourceExpenseReport.reportID);
            expect(requestMoneyCalls.at(1)?.[1].chatReportID).toBe(sourceChatReport.reportID);

            // And the source report's optimistic total only counts the first copy, instead of a total rebuilt from the report before any copy
            const updatedSourceReport = await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT}${sourceExpenseReport.reportID}`);
            expect(updatedSourceReport?.total).toBe(-1300);
        });
    });

    describe('bulkDuplicateReports', () => {
        let writeSpy: jest.Mock;
        let apiSpies: jest.SpyInstance[];

        const SOURCE_POLICY_ID = 'sourcePolicy1';
        const DEFAULT_POLICY_ID = 'defaultPolicy1';
        const OTHER_POLICY_ID = 'otherPolicy1';

        const sourcePolicy = {
            ...createRandomPolicy(100, CONST.POLICY.TYPE.TEAM, 'Source WS'),
            id: SOURCE_POLICY_ID,
            role: CONST.POLICY.ROLE.USER,
            pendingAction: undefined,
            employeeList: {[RORY_EMAIL]: {email: RORY_EMAIL, role: CONST.POLICY.ROLE.USER}},
        };

        const defaultPolicy = {
            ...createRandomPolicy(200, CONST.POLICY.TYPE.TEAM, 'Default WS'),
            id: DEFAULT_POLICY_ID,
            role: CONST.POLICY.ROLE.USER,
            pendingAction: undefined,
            employeeList: {[RORY_EMAIL]: {email: RORY_EMAIL, role: CONST.POLICY.ROLE.USER}},
        };

        const inaccessiblePolicy = createMock<Policy>({
            ...createRandomPolicy(300, CONST.POLICY.TYPE.TEAM, 'Inaccessible WS'),
            id: OTHER_POLICY_ID,
            role: undefined,
            pendingAction: undefined,
            employeeList: {},
        });

        const ACTIVE_PEC_REPORT_ID = 'activePEC';
        const activePolicyExpenseChat: Report = {
            reportID: ACTIVE_PEC_REPORT_ID,
            policyID: DEFAULT_POLICY_ID,
            chatType: CONST.REPORT.CHAT_TYPE.POLICY_EXPENSE_CHAT,
            ownerAccountID: RORY_ACCOUNT_ID,
            type: CONST.REPORT.TYPE.CHAT,
        };

        const mockTranslate: BulkDuplicateReportsParams['translate'] = (path, ...args) => {
            if (path === 'common.copyOfReportName') {
                return `Copy of ${String(args.at(0))}`;
            }
            return path;
        };

        const createCashTransaction = (id: string, reportID: string, overrides: Partial<Transaction> = {}): Transaction => ({
            ...createRandomTransaction(Number(id.replaceAll(/\D/g, '')) || 1),
            transactionID: id,
            reportID,
            amount: -500,
            merchant: 'Test Merchant',
            modifiedMerchant: '',
            currency: CONST.CURRENCY.USD,
            cardNumber: '',
            cardName: CONST.EXPENSE.TYPE.CASH_CARD_NAME,
            managedCard: false,
            bank: '',
            receipt: {},
            ...overrides,
        });

        const getDefaultBulkParams = (reportIDs: string[], overrides: Partial<BulkDuplicateReportsParams> = {}): BulkDuplicateReportsParams => ({
            isVendorMatchingBetaEnabled: false,
            personalDetailsByLogins: RORY_PERSONAL_DETAILS_BY_LOGINS,
            selectedReports: reportIDs.map((id) => ({
                reportID: id,
                policyID: undefined,
                action: CONST.SEARCH.ACTION_TYPES.DONE,
                canPay: false,
                canApprove: false,
                canSubmit: false,
                canChangeApprover: false,
                canReject: false,
                total: 0,
                chatReportID: undefined,
            })),
            allReports: {},
            allTransactions: {},
            searchData: undefined,
            allPolicies: createMock<BulkDuplicateReportsParams['allPolicies']>({
                [`${ONYXKEYS.COLLECTION.POLICY}${SOURCE_POLICY_ID}`]: sourcePolicy,
                [`${ONYXKEYS.COLLECTION.POLICY}${DEFAULT_POLICY_ID}`]: defaultPolicy,
                [`${ONYXKEYS.COLLECTION.POLICY}${OTHER_POLICY_ID}`]: inaccessiblePolicy,
            }),
            allPolicyCategories: {},
            allPolicyTags: {},
            defaultExpensePolicy: defaultPolicy,
            activePolicyExpenseChat,
            ownerPersonalDetails: {accountID: RORY_ACCOUNT_ID, login: RORY_EMAIL, displayName: 'Rory'},
            currentUserLogin: RORY_EMAIL,
            currentUserAccountID: RORY_ACCOUNT_ID,
            getActiveSessionAccountID: () => Promise.resolve(RORY_ACCOUNT_ID),
            isASAPSubmitBetaEnabled: false,
            personalDetails: {[RORY_ACCOUNT_ID]: {accountID: RORY_ACCOUNT_ID, login: RORY_EMAIL, displayName: 'Rory'}},
            quickAction: undefined,
            policyRecentlyUsedCurrencies: [],
            isSelfTourViewed: false,
            transactionViolations: {},
            translate: mockTranslate,
            recentWaypoints: [],
            delegateAccountID: undefined,
            isTrackIntentUser: false,
            formatPhoneNumber,
            getCurrencyDecimals: getCurrencyDecimalsLocal,
            conciergeChat: undefined,
            rules: undefined,
            allPolicyDrafts: {},
            optimisticTransactionDraft: undefined,
            ...overrides,
        });

        const countWriteCommandCalls = (command: string) => writeSpy.mock.calls.filter((call: unknown[]) => call.at(0) === command).length;

        beforeEach(async () => {
            jest.clearAllMocks();
            global.fetch = getGlobalFetchMock();
            writeSpy = jest.fn();
            apiSpies = spyOnApiWrites(writeSpy);
            await Onyx.clear();
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${ACTIVE_PEC_REPORT_ID}`, activePolicyExpenseChat);
            await waitForBatchedUpdates();
        });

        afterEach(() => {
            for (const spy of apiSpies) {
                spy.mockRestore();
            }
        });

        it('plans distance copies with the given optimistic transaction draft', async () => {
            // Given a selected report with a distance expense and the draft at the optimistic transaction ID
            const planDistanceRequestSpy = jest.spyOn(require('@libs/actions/IOU/Split'), 'planDistanceRequest');
            const optimisticTransactionDraft: Transaction = {...createRandomTransaction(9), transactionID: CONST.IOU.OPTIMISTIC_TRANSACTION_ID};
            const report: Report = {
                reportID: 'rpt_distance',
                policyID: SOURCE_POLICY_ID,
                ownerAccountID: RORY_ACCOUNT_ID,
                type: CONST.REPORT.TYPE.EXPENSE,
                reportName: 'Distance Report',
                chatReportID: ACTIVE_PEC_REPORT_ID,
            };
            const distanceTransaction = createCashTransaction('distance_tx1', 'rpt_distance', {
                iouRequestType: CONST.IOU.REQUEST_TYPE.DISTANCE_MAP,
                comment: {type: 'customUnit', customUnit: {name: CONST.CUSTOM_UNITS.NAME_DISTANCE}},
            });

            // When the selected report is duplicated
            await bulkDuplicateReports(
                getDefaultBulkParams(['rpt_distance'], {
                    allReports: {
                        [`${ONYXKEYS.COLLECTION.REPORT}rpt_distance`]: report,
                        [`${ONYXKEYS.COLLECTION.REPORT}${ACTIVE_PEC_REPORT_ID}`]: activePolicyExpenseChat,
                    },
                    allTransactions: {[`${ONYXKEYS.COLLECTION.TRANSACTION}distance_tx1`]: distanceTransaction},
                    optimisticTransactionDraft,
                }),
            );
            await waitForBatchedUpdates();

            // Then the distance copy is planned with that draft
            expect(planDistanceRequestSpy).toHaveBeenCalledWith(expect.objectContaining({existingTransactionDraft: optimisticTransactionDraft}));
            planDistanceRequestSpy.mockRestore();
        });

        it('should duplicate multiple reports, calling CREATE_APP_REPORT for each', async () => {
            const report1: Report = {
                reportID: 'rpt1',
                policyID: SOURCE_POLICY_ID,
                ownerAccountID: RORY_ACCOUNT_ID,
                type: CONST.REPORT.TYPE.EXPENSE,
                reportName: 'Report 1',
                chatReportID: ACTIVE_PEC_REPORT_ID,
            };
            const report2: Report = {
                reportID: 'rpt2',
                policyID: SOURCE_POLICY_ID,
                ownerAccountID: RORY_ACCOUNT_ID,
                type: CONST.REPORT.TYPE.EXPENSE,
                reportName: 'Report 2',
                chatReportID: ACTIVE_PEC_REPORT_ID,
            };

            const tx1 = createCashTransaction('tx1', 'rpt1');
            const tx2 = createCashTransaction('tx2', 'rpt2');

            const allReports = {
                [`${ONYXKEYS.COLLECTION.REPORT}rpt1`]: report1,
                [`${ONYXKEYS.COLLECTION.REPORT}rpt2`]: report2,
                [`${ONYXKEYS.COLLECTION.REPORT}${ACTIVE_PEC_REPORT_ID}`]: activePolicyExpenseChat,
            };
            const allTransactions = {
                [`${ONYXKEYS.COLLECTION.TRANSACTION}tx1`]: tx1,
                [`${ONYXKEYS.COLLECTION.TRANSACTION}tx2`]: tx2,
            };

            await bulkDuplicateReports(getDefaultBulkParams(['rpt1', 'rpt2'], {allReports, allTransactions}));
            await waitForBatchedUpdates();

            expect(countWriteCommandCalls(WRITE_COMMANDS.CREATE_APP_REPORT)).toBe(2);
            expect(countWriteCommandCalls(WRITE_COMMANDS.REQUEST_MONEY)).toBe(2);
        });

        it('should not duplicate every selected report in a single synchronous pass', async () => {
            const reportIDs = ['rpt1', 'rpt2', 'rpt3'];
            const allReports: Record<string, Report> = {
                [`${ONYXKEYS.COLLECTION.REPORT}${ACTIVE_PEC_REPORT_ID}`]: activePolicyExpenseChat,
            };
            const allTransactions: Record<string, Transaction> = {};

            for (const reportID of reportIDs) {
                allReports[`${ONYXKEYS.COLLECTION.REPORT}${reportID}`] = {
                    reportID,
                    policyID: SOURCE_POLICY_ID,
                    ownerAccountID: RORY_ACCOUNT_ID,
                    type: CONST.REPORT.TYPE.EXPENSE,
                    reportName: `Report ${reportID}`,
                    chatReportID: ACTIVE_PEC_REPORT_ID,
                };
                allTransactions[`${ONYXKEYS.COLLECTION.TRANSACTION}tx-${reportID}`] = createCashTransaction(`1${reportID.slice(-1)}`, reportID);
            }

            const duplicating = bulkDuplicateReports(getDefaultBulkParams(reportIDs, {allReports, allTransactions}));

            expect(countWriteCommandCalls(WRITE_COMMANDS.CREATE_APP_REPORT)).toBe(1);
            expect(countWriteCommandCalls(WRITE_COMMANDS.REQUEST_MONEY)).toBe(1);

            await duplicating;
            await waitForBatchedUpdates();

            expect(countWriteCommandCalls(WRITE_COMMANDS.CREATE_APP_REPORT)).toBe(3);
            expect(countWriteCommandCalls(WRITE_COMMANDS.REQUEST_MONEY)).toBe(3);
        });

        it('should duplicate only the first report when the active session account differs from currentUserAccountID', async () => {
            // Given three reports to duplicate and an active session that belongs to another account once the first report is done
            const reportIDs = ['rpt1', 'rpt2', 'rpt3'];
            const allReports: Record<string, Report> = {
                [`${ONYXKEYS.COLLECTION.REPORT}${ACTIVE_PEC_REPORT_ID}`]: activePolicyExpenseChat,
            };
            const allTransactions: Record<string, Transaction> = {};
            for (const reportID of reportIDs) {
                allReports[`${ONYXKEYS.COLLECTION.REPORT}${reportID}`] = {
                    reportID,
                    policyID: SOURCE_POLICY_ID,
                    ownerAccountID: RORY_ACCOUNT_ID,
                    type: CONST.REPORT.TYPE.EXPENSE,
                    reportName: `Report ${reportID}`,
                    chatReportID: ACTIVE_PEC_REPORT_ID,
                };
                allTransactions[`${ONYXKEYS.COLLECTION.TRANSACTION}tx-${reportID}`] = createCashTransaction(`1${reportID.slice(-1)}`, reportID);
            }

            // When the reports are duplicated
            await bulkDuplicateReports(getDefaultBulkParams(reportIDs, {allReports, allTransactions, getActiveSessionAccountID: () => Promise.resolve(RORY_ACCOUNT_ID + 1)}));

            // Then only the first report is duplicated, so the other account gets none of the remaining reports
            expect(countWriteCommandCalls(WRITE_COMMANDS.CREATE_APP_REPORT)).toBe(1);
            expect(countWriteCommandCalls(WRITE_COMMANDS.REQUEST_MONEY)).toBe(1);
        });

        it('should use source policy when accessible, and fall back to default policy when not', async () => {
            const chatForSource: Report = {
                reportID: 'chatSource',
                policyID: SOURCE_POLICY_ID,
                type: CONST.REPORT.TYPE.CHAT,
                chatType: CONST.REPORT.CHAT_TYPE.POLICY_EXPENSE_CHAT,
                ownerAccountID: RORY_ACCOUNT_ID,
            };
            const report1: Report = {
                reportID: 'rpt1',
                policyID: SOURCE_POLICY_ID,
                ownerAccountID: RORY_ACCOUNT_ID,
                type: CONST.REPORT.TYPE.EXPENSE,
                reportName: 'Source Policy Report',
                chatReportID: 'chatSource',
            };
            const report2: Report = {
                reportID: 'rpt2',
                policyID: OTHER_POLICY_ID,
                ownerAccountID: RORY_ACCOUNT_ID,
                type: CONST.REPORT.TYPE.EXPENSE,
                reportName: 'Inaccessible Policy Report',
                chatReportID: 'chatOther',
            };

            const tx1 = createCashTransaction('tx1', 'rpt1');
            const tx2 = createCashTransaction('tx2', 'rpt2');
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}chatSource`, chatForSource);

            const sourceCategories = {Travel: {name: 'Travel', enabled: true, areCommentsRequired: false, externalID: '', origin: ''}};
            const defaultCategories = {Office: {name: 'Office', enabled: true, areCommentsRequired: false, externalID: '', origin: ''}};

            const allReports = {
                [`${ONYXKEYS.COLLECTION.REPORT}rpt1`]: report1,
                [`${ONYXKEYS.COLLECTION.REPORT}rpt2`]: report2,
                [`${ONYXKEYS.COLLECTION.REPORT}chatSource`]: chatForSource,
                [`${ONYXKEYS.COLLECTION.REPORT}${ACTIVE_PEC_REPORT_ID}`]: activePolicyExpenseChat,
            };
            const allTransactions = {
                [`${ONYXKEYS.COLLECTION.TRANSACTION}tx1`]: tx1,
                [`${ONYXKEYS.COLLECTION.TRANSACTION}tx2`]: tx2,
            };

            await bulkDuplicateReports(
                getDefaultBulkParams(['rpt1', 'rpt2'], {
                    allReports,
                    allTransactions,
                    allPolicyCategories: {
                        [`${ONYXKEYS.COLLECTION.POLICY_CATEGORIES}${SOURCE_POLICY_ID}`]: sourceCategories,
                        [`${ONYXKEYS.COLLECTION.POLICY_CATEGORIES}${DEFAULT_POLICY_ID}`]: defaultCategories,
                    },
                }),
            );
            await waitForBatchedUpdates();

            expect(countWriteCommandCalls(WRITE_COMMANDS.CREATE_APP_REPORT)).toBe(2);
            expect(countWriteCommandCalls(WRITE_COMMANDS.REQUEST_MONEY)).toBe(2);

            const createReportCalls = writeSpy.mock.calls.filter(isWriteMockCallForCommand(WRITE_COMMANDS.CREATE_APP_REPORT));
            expect(createReportCalls).toHaveLength(2);

            const reportNames = createReportCalls.map((call) => call[1].reportName);
            expect(reportNames).toContain('Copy of Source Policy Report');
            expect(reportNames).toContain('Copy of Inaccessible Policy Report');
        });

        it('should still duplicate the report when no personal details are loaded', async () => {
            // Given a report to duplicate while the personal details list has not loaded yet
            const report1: Report = {
                reportID: 'rpt1',
                policyID: SOURCE_POLICY_ID,
                ownerAccountID: RORY_ACCOUNT_ID,
                type: CONST.REPORT.TYPE.EXPENSE,
                reportName: 'Report 1',
                chatReportID: ACTIVE_PEC_REPORT_ID,
            };
            const allReports = {
                [`${ONYXKEYS.COLLECTION.REPORT}rpt1`]: report1,
                [`${ONYXKEYS.COLLECTION.REPORT}${ACTIVE_PEC_REPORT_ID}`]: activePolicyExpenseChat,
            };
            const allTransactions = {
                [`${ONYXKEYS.COLLECTION.TRANSACTION}tx1`]: createCashTransaction('tx1', 'rpt1'),
            };

            // When the report is duplicated
            await bulkDuplicateReports(getDefaultBulkParams(['rpt1'], {allReports, allTransactions, personalDetails: undefined}));
            await waitForBatchedUpdates();

            // Then the copy is still created, since mention names are only a nice-to-have for the copied descriptions
            expect(countWriteCommandCalls(WRITE_COMMANDS.CREATE_APP_REPORT)).toBe(1);
            expect(countWriteCommandCalls(WRITE_COMMANDS.REQUEST_MONEY)).toBe(1);
        });

        it('should keep the mentioned user login in the duplicated report expense descriptions', async () => {
            // Given a report whose expense description mentions a user by accountID, with that user's personal details loaded
            const mentionedAccountID = 9876;
            const mentionedLogin = 'mentioned@test.com';
            const report1: Report = {
                reportID: 'rpt1',
                policyID: SOURCE_POLICY_ID,
                ownerAccountID: RORY_ACCOUNT_ID,
                type: CONST.REPORT.TYPE.EXPENSE,
                reportName: 'Report 1',
                chatReportID: ACTIVE_PEC_REPORT_ID,
            };
            const allReports = {
                [`${ONYXKEYS.COLLECTION.REPORT}rpt1`]: report1,
                [`${ONYXKEYS.COLLECTION.REPORT}${ACTIVE_PEC_REPORT_ID}`]: activePolicyExpenseChat,
            };
            const allTransactions = {
                [`${ONYXKEYS.COLLECTION.TRANSACTION}tx1`]: {
                    ...createCashTransaction('tx1', 'rpt1'),
                    comment: {comment: `<mention-user accountID="${mentionedAccountID}"></mention-user> please check`},
                },
            };
            const personalDetails = {[mentionedAccountID]: {accountID: mentionedAccountID, login: mentionedLogin}};

            // When the report is duplicated
            await bulkDuplicateReports(getDefaultBulkParams(['rpt1'], {allReports, allTransactions, personalDetails}));
            await waitForBatchedUpdates();

            // Then the copied expense's description names the mentioned user by login, since the accountID-only tag is resolved through the passed personal details
            const requestMoneyCalls = writeSpy.mock.calls.filter(isWriteMockCallForCommand(WRITE_COMMANDS.REQUEST_MONEY));
            expect(requestMoneyCalls).toHaveLength(1);
            expect(requestMoneyCalls.at(0)?.[1].comment).toContain(`@${mentionedLogin}`);
        });

        it('should filter out pending-delete transactions', async () => {
            const report1: Report = {
                reportID: 'rpt1',
                policyID: SOURCE_POLICY_ID,
                ownerAccountID: RORY_ACCOUNT_ID,
                type: CONST.REPORT.TYPE.EXPENSE,
                reportName: 'Report 1',
                chatReportID: ACTIVE_PEC_REPORT_ID,
            };

            const normalTx = createCashTransaction('tx1', 'rpt1');
            const deletedTx = createCashTransaction('tx2', 'rpt1', {
                pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE,
            });

            const allReports = {
                [`${ONYXKEYS.COLLECTION.REPORT}rpt1`]: report1,
                [`${ONYXKEYS.COLLECTION.REPORT}${ACTIVE_PEC_REPORT_ID}`]: activePolicyExpenseChat,
            };
            const allTransactions = {
                [`${ONYXKEYS.COLLECTION.TRANSACTION}tx1`]: normalTx,
                [`${ONYXKEYS.COLLECTION.TRANSACTION}tx2`]: deletedTx,
            };

            await bulkDuplicateReports(getDefaultBulkParams(['rpt1'], {allReports, allTransactions}));
            await waitForBatchedUpdates();

            expect(countWriteCommandCalls(WRITE_COMMANDS.CREATE_APP_REPORT)).toBe(1);
            expect(countWriteCommandCalls(WRITE_COMMANDS.REQUEST_MONEY)).toBe(1);
        });

        it('should fall back to activePolicyExpenseChat when source chat report is missing', async () => {
            const report1: Report = {
                reportID: 'rpt1',
                policyID: SOURCE_POLICY_ID,
                ownerAccountID: RORY_ACCOUNT_ID,
                type: CONST.REPORT.TYPE.EXPENSE,
                reportName: 'Orphan Report',
                chatReportID: 'nonexistentChat',
            };

            const tx1 = createCashTransaction('tx1', 'rpt1');

            const allReports = {
                [`${ONYXKEYS.COLLECTION.REPORT}rpt1`]: report1,
                [`${ONYXKEYS.COLLECTION.REPORT}${ACTIVE_PEC_REPORT_ID}`]: activePolicyExpenseChat,
            };
            const allTransactions = {
                [`${ONYXKEYS.COLLECTION.TRANSACTION}tx1`]: tx1,
            };

            await bulkDuplicateReports(getDefaultBulkParams(['rpt1'], {allReports, allTransactions}));
            await waitForBatchedUpdates();

            expect(countWriteCommandCalls(WRITE_COMMANDS.CREATE_APP_REPORT)).toBe(1);

            const requestMoneyCall = writeSpy.mock.calls.find(isWriteMockCallForCommand(WRITE_COMMANDS.REQUEST_MONEY));
            expect(requestMoneyCall).toBeDefined();
            expect(requestMoneyCall?.[1]?.chatReportID).toBe(ACTIVE_PEC_REPORT_ID);
        });

        it('should use activePolicyExpenseChat when source policy is inaccessible', async () => {
            const report1: Report = {
                reportID: 'rpt1',
                policyID: OTHER_POLICY_ID,
                ownerAccountID: RORY_ACCOUNT_ID,
                type: CONST.REPORT.TYPE.EXPENSE,
                reportName: 'Cross Policy Report',
                chatReportID: 'chatOther',
            };
            const chatOther: Report = {
                reportID: 'chatOther',
                policyID: OTHER_POLICY_ID,
                type: CONST.REPORT.TYPE.CHAT,
                chatType: CONST.REPORT.CHAT_TYPE.POLICY_EXPENSE_CHAT,
                ownerAccountID: RORY_ACCOUNT_ID,
            };

            const tx1 = createCashTransaction('tx1', 'rpt1');

            const allReports = {
                [`${ONYXKEYS.COLLECTION.REPORT}rpt1`]: report1,
                [`${ONYXKEYS.COLLECTION.REPORT}chatOther`]: chatOther,
                [`${ONYXKEYS.COLLECTION.REPORT}${ACTIVE_PEC_REPORT_ID}`]: activePolicyExpenseChat,
            };
            const allTransactions = {
                [`${ONYXKEYS.COLLECTION.TRANSACTION}tx1`]: tx1,
            };

            await bulkDuplicateReports(getDefaultBulkParams(['rpt1'], {allReports, allTransactions}));
            await waitForBatchedUpdates();

            expect(countWriteCommandCalls(WRITE_COMMANDS.CREATE_APP_REPORT)).toBe(1);

            const requestMoneyCall = writeSpy.mock.calls.find(isWriteMockCallForCommand(WRITE_COMMANDS.REQUEST_MONEY));
            expect(requestMoneyCall).toBeDefined();
            expect(requestMoneyCall?.[1]?.chatReportID).toBe(ACTIVE_PEC_REPORT_ID);
        });

        it('should use activePolicyExpenseChat when the source policy is archived', async () => {
            // Given a report on a workspace the user still belongs to but that has since been archived
            const report1: Report = {
                reportID: 'rpt1',
                policyID: SOURCE_POLICY_ID,
                ownerAccountID: RORY_ACCOUNT_ID,
                type: CONST.REPORT.TYPE.EXPENSE,
                reportName: 'Archived Workspace Report',
                chatReportID: 'chatSource',
            };
            const chatSource: Report = {
                reportID: 'chatSource',
                policyID: SOURCE_POLICY_ID,
                type: CONST.REPORT.TYPE.CHAT,
                chatType: CONST.REPORT.CHAT_TYPE.POLICY_EXPENSE_CHAT,
                ownerAccountID: RORY_ACCOUNT_ID,
            };
            const allReports = {
                [`${ONYXKEYS.COLLECTION.REPORT}rpt1`]: report1,
                [`${ONYXKEYS.COLLECTION.REPORT}chatSource`]: chatSource,
                [`${ONYXKEYS.COLLECTION.REPORT}${ACTIVE_PEC_REPORT_ID}`]: activePolicyExpenseChat,
            };
            const allTransactions = {
                [`${ONYXKEYS.COLLECTION.TRANSACTION}tx1`]: createCashTransaction('tx1', 'rpt1'),
            };
            const allPolicies = createMock<BulkDuplicateReportsParams['allPolicies']>({
                [`${ONYXKEYS.COLLECTION.POLICY}${SOURCE_POLICY_ID}`]: {...sourcePolicy, archivedDate: '2024-01-01'},
                [`${ONYXKEYS.COLLECTION.POLICY}${DEFAULT_POLICY_ID}`]: defaultPolicy,
            });

            // When the report is duplicated
            await bulkDuplicateReports(getDefaultBulkParams(['rpt1'], {allReports, allTransactions, allPolicies}));
            await waitForBatchedUpdates();

            // Then the copy goes to the default workspace, because nothing new can be created on an archived one
            const requestMoneyCall = writeSpy.mock.calls.find(isWriteMockCallForCommand(WRITE_COMMANDS.REQUEST_MONEY));
            expect(requestMoneyCall?.[1]?.chatReportID).toBe(ACTIVE_PEC_REPORT_ID);
        });

        it('should skip reports with no transactions available', async () => {
            const report1: Report = {
                reportID: 'rpt1',
                policyID: SOURCE_POLICY_ID,
                ownerAccountID: RORY_ACCOUNT_ID,
                type: CONST.REPORT.TYPE.EXPENSE,
                reportName: 'Real Report',
                chatReportID: ACTIVE_PEC_REPORT_ID,
            };

            const tx1 = createCashTransaction('tx1', 'rpt1');

            const allReports = {
                [`${ONYXKEYS.COLLECTION.REPORT}rpt1`]: report1,
                [`${ONYXKEYS.COLLECTION.REPORT}${ACTIVE_PEC_REPORT_ID}`]: activePolicyExpenseChat,
            };
            const allTransactions = {
                [`${ONYXKEYS.COLLECTION.TRANSACTION}tx1`]: tx1,
            };

            await bulkDuplicateReports(getDefaultBulkParams(['rpt1', 'nonexistent1', 'nonexistent2'], {allReports, allTransactions}));
            await waitForBatchedUpdates();

            expect(countWriteCommandCalls(WRITE_COMMANDS.CREATE_APP_REPORT)).toBe(1);
            expect(countWriteCommandCalls(WRITE_COMMANDS.REQUEST_MONEY)).toBe(1);
        });

        it('should create empty reports for reports with no transactions', async () => {
            const report1: Report = {
                reportID: 'rpt1',
                policyID: SOURCE_POLICY_ID,
                ownerAccountID: RORY_ACCOUNT_ID,
                type: CONST.REPORT.TYPE.EXPENSE,
                reportName: 'Empty Report',
                chatReportID: ACTIVE_PEC_REPORT_ID,
            };

            const allReports = {
                [`${ONYXKEYS.COLLECTION.REPORT}rpt1`]: report1,
                [`${ONYXKEYS.COLLECTION.REPORT}${ACTIVE_PEC_REPORT_ID}`]: activePolicyExpenseChat,
            };

            await bulkDuplicateReports(getDefaultBulkParams(['rpt1'], {allReports}));
            await waitForBatchedUpdates();

            expect(countWriteCommandCalls(WRITE_COMMANDS.CREATE_APP_REPORT)).toBe(1);
            expect(countWriteCommandCalls(WRITE_COMMANDS.REQUEST_MONEY)).toBe(0);
        });

        it('should group transactions correctly per report when duplicating multiple reports', async () => {
            const report1: Report = {
                reportID: 'rpt1',
                policyID: SOURCE_POLICY_ID,
                ownerAccountID: RORY_ACCOUNT_ID,
                type: CONST.REPORT.TYPE.EXPENSE,
                reportName: 'Report 1',
                chatReportID: ACTIVE_PEC_REPORT_ID,
            };
            const report2: Report = {
                reportID: 'rpt2',
                policyID: SOURCE_POLICY_ID,
                ownerAccountID: RORY_ACCOUNT_ID,
                type: CONST.REPORT.TYPE.EXPENSE,
                reportName: 'Report 2',
                chatReportID: ACTIVE_PEC_REPORT_ID,
            };

            const tx1 = createCashTransaction('tx1', 'rpt1', {merchant: 'Merchant A'});
            const tx2 = createCashTransaction('tx2', 'rpt1', {merchant: 'Merchant B'});
            const tx3 = createCashTransaction('tx3', 'rpt2', {merchant: 'Merchant C'});

            const allReports = {
                [`${ONYXKEYS.COLLECTION.REPORT}rpt1`]: report1,
                [`${ONYXKEYS.COLLECTION.REPORT}rpt2`]: report2,
                [`${ONYXKEYS.COLLECTION.REPORT}${ACTIVE_PEC_REPORT_ID}`]: activePolicyExpenseChat,
            };
            const allTransactions = {
                [`${ONYXKEYS.COLLECTION.TRANSACTION}tx1`]: tx1,
                [`${ONYXKEYS.COLLECTION.TRANSACTION}tx2`]: tx2,
                [`${ONYXKEYS.COLLECTION.TRANSACTION}tx3`]: tx3,
            };

            await bulkDuplicateReports(getDefaultBulkParams(['rpt1', 'rpt2'], {allReports, allTransactions}));
            await waitForBatchedUpdates();

            expect(countWriteCommandCalls(WRITE_COMMANDS.CREATE_APP_REPORT)).toBe(2);
            expect(countWriteCommandCalls(WRITE_COMMANDS.REQUEST_MONEY)).toBe(3);
        });

        it('should resolve categories and tags from source policy when accessible, default policy otherwise', async () => {
            const chatForSource: Report = {
                reportID: 'chatSource',
                policyID: SOURCE_POLICY_ID,
                type: CONST.REPORT.TYPE.CHAT,
                chatType: CONST.REPORT.CHAT_TYPE.POLICY_EXPENSE_CHAT,
                ownerAccountID: RORY_ACCOUNT_ID,
            };
            const report1: Report = {
                reportID: 'rpt1',
                policyID: SOURCE_POLICY_ID,
                ownerAccountID: RORY_ACCOUNT_ID,
                type: CONST.REPORT.TYPE.EXPENSE,
                reportName: 'Source Report',
                chatReportID: 'chatSource',
            };
            const report2: Report = {
                reportID: 'rpt2',
                policyID: OTHER_POLICY_ID,
                ownerAccountID: RORY_ACCOUNT_ID,
                type: CONST.REPORT.TYPE.EXPENSE,
                reportName: 'Other Report',
                chatReportID: 'chatOther',
            };

            const tx1 = createCashTransaction('tx1', 'rpt1', {category: 'Travel'});
            const tx2 = createCashTransaction('tx2', 'rpt2', {category: 'Office'});
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}chatSource`, chatForSource);

            const sourceTags: PolicyTagLists = {
                Department: {
                    name: 'Department',
                    orderWeight: 0,
                    required: false,
                    tags: {Engineering: {name: 'Engineering', enabled: true, errors: null, rules: undefined}},
                },
            };

            const allReports = {
                [`${ONYXKEYS.COLLECTION.REPORT}rpt1`]: report1,
                [`${ONYXKEYS.COLLECTION.REPORT}rpt2`]: report2,
                [`${ONYXKEYS.COLLECTION.REPORT}chatSource`]: chatForSource,
                [`${ONYXKEYS.COLLECTION.REPORT}${ACTIVE_PEC_REPORT_ID}`]: activePolicyExpenseChat,
            };
            const allTransactions = {
                [`${ONYXKEYS.COLLECTION.TRANSACTION}tx1`]: tx1,
                [`${ONYXKEYS.COLLECTION.TRANSACTION}tx2`]: tx2,
            };

            await bulkDuplicateReports(
                getDefaultBulkParams(['rpt1', 'rpt2'], {
                    allReports,
                    allTransactions,
                    allPolicyTags: {
                        [`${ONYXKEYS.COLLECTION.POLICY_TAGS}${SOURCE_POLICY_ID}`]: sourceTags,
                    },
                }),
            );
            await waitForBatchedUpdates();

            expect(countWriteCommandCalls(WRITE_COMMANDS.CREATE_APP_REPORT)).toBe(2);
        });

        it('should handle parentReportID fallback when chatReportID is undefined', async () => {
            const parentChat: Report = {
                reportID: 'parentChat',
                policyID: SOURCE_POLICY_ID,
                type: CONST.REPORT.TYPE.CHAT,
                chatType: CONST.REPORT.CHAT_TYPE.POLICY_EXPENSE_CHAT,
                ownerAccountID: RORY_ACCOUNT_ID,
            };
            const report1: Report = {
                reportID: 'rpt1',
                policyID: SOURCE_POLICY_ID,
                ownerAccountID: RORY_ACCOUNT_ID,
                type: CONST.REPORT.TYPE.EXPENSE,
                reportName: 'Report with parentReportID',
                parentReportID: 'parentChat',
            };

            const tx1 = createCashTransaction('tx1', 'rpt1');
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}parentChat`, parentChat);

            const allReports = {
                [`${ONYXKEYS.COLLECTION.REPORT}rpt1`]: report1,
                [`${ONYXKEYS.COLLECTION.REPORT}parentChat`]: parentChat,
                [`${ONYXKEYS.COLLECTION.REPORT}${ACTIVE_PEC_REPORT_ID}`]: activePolicyExpenseChat,
            };
            const allTransactions = {
                [`${ONYXKEYS.COLLECTION.TRANSACTION}tx1`]: tx1,
            };

            await bulkDuplicateReports(getDefaultBulkParams(['rpt1'], {allReports, allTransactions}));
            await waitForBatchedUpdates();

            expect(countWriteCommandCalls(WRITE_COMMANDS.CREATE_APP_REPORT)).toBe(1);

            const requestMoneyCall = writeSpy.mock.calls.find(isWriteMockCallForCommand(WRITE_COMMANDS.REQUEST_MONEY));
            expect(requestMoneyCall).toBeDefined();
            expect(requestMoneyCall?.[1]?.chatReportID).toBe('parentChat');
        });
    });
});
