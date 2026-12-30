import {act, renderHook, waitFor} from '@testing-library/react-native';

import type {PersonalDetailsByLogin} from '@components/PersonalDetailsByLoginProvider';

import useOnyx from '@hooks/useOnyx';

import {selectReusableRoute} from '@libs/actions/ReusableDistanceRoutes';
import {
    changeTransactionsReport as changeTransactionsReportAction,
    dismissDuplicateTransactionViolation,
    getDuplicateTransactionDetails,
    markAsCash,
    removeWaypoint,
    sanitizeWaypointsForAPI,
    saveWaypoint,
    setSelectedRoute,
    updateWaypoints,
} from '@libs/actions/Transaction';
import * as API from '@libs/API';
import type {ChangeTransactionsReportParams} from '@libs/API/parameters';
import DateUtils from '@libs/DateUtils';
import DistanceRequestUtils from '@libs/DistanceRequestUtils';
import {getAllNonDeletedTransactions} from '@libs/MoneyRequestReportUtils';
import {setForceOffline} from '@libs/NetworkState';
import * as NextStepUtils from '@libs/NextStepUtils';
import {rand64} from '@libs/NumberUtils';
import {isRecord} from '@libs/ObjectUtils';
import {getIOUActionForTransactionID, getOriginalMessage} from '@libs/ReportActionsUtils';
import ViolationsUtils from '@libs/Violations/ViolationsUtils';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {CardList, TransactionViolation} from '@src/types/onyx';
import type {Attendee} from '@src/types/onyx/IOU';
import type {CurrentUserPersonalDetails} from '@src/types/onyx/PersonalDetails';
import type {Unit} from '@src/types/onyx/Policy';
import type {ReportCollectionDataSet, ReportNextStep} from '@src/types/onyx/Report';
import type {OnyxData} from '@src/types/onyx/Request';
import type {TransactionCustomUnit, WaypointCollection} from '@src/types/onyx/Transaction';

import type {OnyxCollection, OnyxEntry} from 'react-native-onyx';
import type {ValueOf} from 'type-fest';

import Onyx from 'react-native-onyx';
import OnyxUtils from 'react-native-onyx/dist/OnyxUtils';
import {createCashCard} from 'tests/utils/collections/card';

import type {UpdateMoneyRequestDataKeys} from '../../src/libs/actions/IOU/UpdateMoneyRequest';
import type {PersonalDetails, Policy, PolicyTagLists, RecentWaypoint, Report, ReportAction, ReportActions, ReusableDistanceRoute, Transaction} from '../../src/types/onyx';
import type {ReportMergeUpdate} from '../utils/typeGuards';

import * as TransactionUtils from '../../src/libs/TransactionUtils';
import {removeTransactionFromDuplicateTransactionViolation} from '../../src/libs/TransactionUtils/duplicates';
import createPersonalDetails from '../utils/collections/personalDetails';
import createRandomPolicy from '../utils/collections/policies';
import createRandomPolicyCategories from '../utils/collections/policyCategory';
import {createExpenseReport, createRandomReport} from '../utils/collections/reports';
import createMock from '../utils/createMock';
import getOnyxValue from '../utils/getOnyxValue';
import * as TestHelper from '../utils/TestHelper';
import {hasDefinedProperty, parseJSONRecord, readProperty, isReportMergeUpdate, isReportStateMergeUpdate} from '../utils/typeGuards';
import waitForBatchedUpdates from '../utils/waitForBatchedUpdates';

type CapturedOnyxData = {
    optimisticData?: Array<{key: string; value: unknown}>;
    successData?: Array<{key: string; value: unknown}>;
    failureData?: Array<{key: string; value: unknown}>;
};

function isCapturedOnyxData(value: unknown): value is CapturedOnyxData {
    return typeof value === 'object' && value !== null;
}

function isChangeTransactionsReportParams(value: unknown): value is ChangeTransactionsReportParams {
    return isRecord(value) && typeof value.reportID === 'string' && typeof value.transactionList === 'string' && typeof value.transactionIDToReportActionAndThreadData === 'string';
}

function generateTransaction(values: Partial<Transaction> = {}): Transaction {
    const reportID = '1';
    const amount = 100;
    const currency = 'USD';
    const comment = '';
    const attendees: Attendee[] = [];
    const created = '2023-10-01';
    const baseValues = TransactionUtils.buildOptimisticTransaction({
        transactionParams: {
            amount,
            currency,
            reportID,
            comment,
            attendees,
            created,
        },
    });

    return {...baseValues, ...values};
}

const CURRENT_USER_ID = 1;
const CURRENT_USER_EMAIL = 'test@example.com';
const CURRENT_USER_PERSONAL_DETAILS_BY_LOGINS: PersonalDetailsByLogin = {
    [CURRENT_USER_EMAIL]: {accountID: CURRENT_USER_ID, login: CURRENT_USER_EMAIL},
};
const CURRENT_USER_CASH_CARD_ID = 777;
const FAKE_NEW_REPORT_ID = '2';
const FAKE_OLD_REPORT_ID = '3';
const FAKE_SELF_DM_REPORT_ID = '4';

type LegacyChangeTransactionsReportProps = Omit<
    Parameters<typeof changeTransactionsReportAction>[0],
    | 'transactions'
    | 'allTransactionViolation'
    | 'personalPolicyOutputCurrency'
    | 'selfDMReportActions'
    | 'delegateAccountID'
    | 'getCurrencyDecimals'
    | 'getCurrencySymbol'
    | 'rules'
    | 'personalDetailsByLogins'
> & {
    allTransactions: OnyxCollection<Transaction>;
    transactionViolations?: OnyxCollection<TransactionViolation[]>;
    personalPolicyOutputCurrency?: string;
    personalDetailsByLogins?: PersonalDetailsByLogin;
};

// Wrapper mirroring the pre-refactor signature so existing test call sites compile unchanged.
function changeTransactionsReport({
    allTransactions,
    transactionIDs,
    transactionViolations = {},
    personalPolicyOutputCurrency,
    personalDetailsByLogins = CURRENT_USER_PERSONAL_DETAILS_BY_LOGINS,
    ...rest
}: LegacyChangeTransactionsReportProps) {
    const transactions = transactionIDs.map((id) => allTransactions?.[`${ONYXKEYS.COLLECTION.TRANSACTION}${id}`]).filter((transaction): transaction is Transaction => !!transaction);
    changeTransactionsReportAction({
        transactionIDs,
        transactions,
        allTransactionViolation: transactionViolations,
        personalPolicyOutputCurrency,
        selfDMReportActions: undefined,
        delegateAccountID: undefined,
        getCurrencyDecimals: TestHelper.getCurrencyDecimalsLocal,
        getCurrencySymbol: TestHelper.getCurrencySymbolLocal,
        rules: undefined,
        personalDetailsByLogins,
        ...rest,
    });
}

function generateIOUAction(transaction: Transaction, reportID: string): ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.IOU> {
    return {
        reportActionID: rand64(),
        reportID,
        actionName: CONST.REPORT.ACTIONS.TYPE.IOU,
        actorAccountID: CURRENT_USER_ID,
        created: DateUtils.getDBTime(),
        originalMessage: {
            IOUTransactionID: transaction.transactionID,
            amount: transaction.amount,
            currency: transaction.currency,
            type: CONST.IOU.REPORT_ACTION_TYPE.CREATE,
        },
    };
}

const newReport = {
    reportID: FAKE_NEW_REPORT_ID,
    ownerAccountID: CURRENT_USER_ID,
    type: CONST.REPORT.TYPE.EXPENSE,
    stateNum: CONST.REPORT.STATE_NUM.OPEN,
    statusNum: CONST.REPORT.STATUS_NUM.OPEN,
};
const selfDM = {
    reportID: FAKE_SELF_DM_REPORT_ID,
    ownerAccountID: CURRENT_USER_ID,
    chatType: CONST.REPORT.CHAT_TYPE.SELF_DM,
};

const reportCollectionDataSet: ReportCollectionDataSet = {
    [`${ONYXKEYS.COLLECTION.REPORT}${FAKE_NEW_REPORT_ID}`]: newReport,
    [`${ONYXKEYS.COLLECTION.REPORT}${FAKE_SELF_DM_REPORT_ID}`]: selfDM,
};

const getReportFromUseOnyx = async (reportID: string) => {
    const {result} = renderHook(() => {
        const [report] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT}${reportID}`);
        return {report};
    });
    return result.current.report;
};

describe('Transaction', () => {
    const currentUserPersonalDetails: CurrentUserPersonalDetails = {
        ...createPersonalDetails(CURRENT_USER_ID),
        login: 'test@example.com',
        email: 'test@example.com',
        displayName: 'Current User',
        avatar: 'https://example.com/avatar.jpg',
    };
    beforeAll(() => {
        Onyx.init({
            keys: ONYXKEYS,
            initialKeyStates: {
                [ONYXKEYS.SESSION]: {accountID: CURRENT_USER_ID},
                ...reportCollectionDataSet,
            },
        });
    });

    const mockFetch = TestHelper.setupGlobalFetchMock();
    const statefulFetchImplementation = mockFetch.getMockImplementation();
    if (!statefulFetchImplementation) {
        throw new Error('Expected the stateful fetch mock implementation');
    }
    beforeEach(() => {
        mockFetch.mockReset();
        mockFetch.mockImplementation(statefulFetchImplementation);
        return Onyx.clear().then(waitForBatchedUpdates);
    });

    /* eslint-disable rulesdir/no-multiple-api-calls -- Each it callback independently spies on API.write once; the rule's ancestor token scan combines otherwise independent tests. */
    describe('changeTransactionsReport', () => {
        let reports: OnyxCollection<Report>;

        afterEach(() => {
            jest.restoreAllMocks();
        });

        async function loadReports() {
            await TestHelper.getOnyxData({
                key: ONYXKEYS.COLLECTION.REPORT,
                callback: (value) => {
                    reports = value;
                },
            });
        }

        beforeEach(loadReports);

        function createIOUAction(transaction: Transaction, reportID = transaction.reportID, type: ValueOf<typeof CONST.IOU.REPORT_ACTION_TYPE> = CONST.IOU.REPORT_ACTION_TYPE.CREATE) {
            return {
                reportActionID: rand64(),
                reportID,
                actionName: CONST.REPORT.ACTIONS.TYPE.IOU,
                actorAccountID: CURRENT_USER_ID,
                created: DateUtils.getDBTime(),
                originalMessage: {
                    IOUTransactionID: transaction.transactionID,
                    amount: transaction.amount,
                    currency: transaction.currency,
                    type,
                },
            } as ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.IOU>;
        }

        it('correctly moves the IOU report action when an unreported transaction is added to an expense report', async () => {
            const transaction = generateTransaction({
                reportID: CONST.REPORT.UNREPORTED_REPORT_ID,
            });
            const oldIOUAction = createIOUAction(transaction, '0', CONST.IOU.REPORT_ACTION_TYPE.TRACK);
            await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}${transaction.transactionID}`, transaction);
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${FAKE_SELF_DM_REPORT_ID}`, {[oldIOUAction.reportActionID]: oldIOUAction});

            const report = await getReportFromUseOnyx(FAKE_NEW_REPORT_ID);
            const allTransactions = {
                [`${ONYXKEYS.COLLECTION.TRANSACTION}${transaction.transactionID}`]: transaction,
            };

            changeTransactionsReport({
                isVendorMatchingBetaEnabled: false,
                transactionIDs: [transaction.transactionID],
                isASAPSubmitBetaEnabled: false,
                accountID: CURRENT_USER_ID,
                email: 'test@example.com',
                currentUserPersonalDetails,
                newReport: report,
                policy: undefined,
                allTransactions,
                policyTagList: undefined,
                reports,
                transactionViolations: {},
                isTrackIntentUser: false,
                cardList: undefined,
            });
            await waitForBatchedUpdates();
            const reportActions = await new Promise<OnyxEntry<ReportActions>>((resolve) => {
                const connection = Onyx.connect({
                    key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${FAKE_NEW_REPORT_ID}`,
                    callback: (value) => {
                        connection.unsubscribe();
                        resolve(value);
                    },
                });
            });

            expect(getIOUActionForTransactionID(Object.values(reportActions ?? {}), transaction.transactionID)).toBeDefined();
        });

        it('correctly moves the IOU report action when a transaction is moved from one expense report to another', async () => {
            const transaction = generateTransaction({
                reportID: FAKE_OLD_REPORT_ID,
            });
            const oldIOUAction = createIOUAction(transaction);
            await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}${transaction.transactionID}`, transaction);
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${FAKE_OLD_REPORT_ID}`, {[oldIOUAction.reportActionID]: oldIOUAction});

            const report = await getReportFromUseOnyx(FAKE_NEW_REPORT_ID);
            const allTransactions = {
                [`${ONYXKEYS.COLLECTION.TRANSACTION}${transaction.transactionID}`]: transaction,
            };

            changeTransactionsReport({
                isVendorMatchingBetaEnabled: false,
                transactionIDs: [transaction.transactionID],
                isASAPSubmitBetaEnabled: false,
                accountID: CURRENT_USER_ID,
                email: 'test@example.com',
                currentUserPersonalDetails,
                newReport: report,
                policy: undefined,
                allTransactions,
                policyTagList: undefined,
                reports,
                transactionViolations: {},
                isTrackIntentUser: false,
                cardList: undefined,
            });
            await waitForBatchedUpdates();
            const reportActions = await new Promise<OnyxEntry<ReportActions>>((resolve) => {
                const connection = Onyx.connect({
                    key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${FAKE_NEW_REPORT_ID}`,
                    callback: (value) => {
                        connection.unsubscribe();
                        resolve(value);
                    },
                });
            });

            expect(getIOUActionForTransactionID(Object.values(reportActions ?? {}), transaction.transactionID)).toBeDefined();
        });

        it('correctly handles reportNextStep parameter when moving transactions between reports', async () => {
            const mockAPIWrite = jest.spyOn(API, 'write').mockResolvedValue(undefined);

            const transaction = generateTransaction({
                reportID: FAKE_OLD_REPORT_ID,
            });
            const oldIOUAction = createIOUAction(transaction);

            const mockReportNextStep: ReportNextStep = {
                messageKey: CONST.NEXT_STEP.MESSAGE_KEY.NO_FURTHER_ACTION,
                icon: CONST.NEXT_STEP.ICONS.CHECKMARK,
            };

            await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}${transaction.transactionID}`, transaction);
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${FAKE_OLD_REPORT_ID}`, {[oldIOUAction.reportActionID]: oldIOUAction});
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${FAKE_NEW_REPORT_ID}`, {nextStep: mockReportNextStep});
            await loadReports();

            const report = await getReportFromUseOnyx(FAKE_NEW_REPORT_ID);
            const allTransactions = {
                [`${ONYXKEYS.COLLECTION.TRANSACTION}${transaction.transactionID}`]: transaction,
            };

            changeTransactionsReport({
                isVendorMatchingBetaEnabled: false,
                transactionIDs: [transaction.transactionID],
                isASAPSubmitBetaEnabled: false,
                accountID: CURRENT_USER_ID,
                email: 'test@example.com',
                currentUserPersonalDetails,
                newReport: report,
                policy: undefined,
                allTransactions,
                policyTagList: undefined,
                reports,
                transactionViolations: {},
                isTrackIntentUser: false,
                cardList: undefined,
            });
            await waitForBatchedUpdates();

            expect(mockAPIWrite).toHaveBeenCalled();

            const apiWriteCall = mockAPIWrite.mock.calls.at(0);
            const failureData = apiWriteCall?.[2]?.failureData;

            const reportFailureData = failureData?.findLast((data) => data.key === `${ONYXKEYS.COLLECTION.REPORT}${FAKE_NEW_REPORT_ID}`);

            expect(reportFailureData).toBeDefined();
            expect(reportFailureData?.value).toEqual({nextStep: mockReportNextStep, pendingFields: {nextStep: null, total: null}});

            mockAPIWrite.mockRestore();
        });

        it('correctly handles reportNextStep parameter when moving transactions to unreported report', async () => {
            const mockAPIWrite = jest.spyOn(API, 'write').mockResolvedValue(undefined);

            // Given a cash transaction for the current user
            const cardList: CardList = {
                [CURRENT_USER_CASH_CARD_ID]: createCashCard(CURRENT_USER_ID, CURRENT_USER_CASH_CARD_ID),
            };

            const transaction = generateTransaction({
                reportID: FAKE_OLD_REPORT_ID,
                cardID: CURRENT_USER_CASH_CARD_ID,
            });
            const oldIOUAction = createIOUAction(transaction);

            const mockReportNextStep: ReportNextStep = {
                messageKey: CONST.NEXT_STEP.MESSAGE_KEY.NO_FURTHER_ACTION,
                icon: CONST.NEXT_STEP.ICONS.CHECKMARK,
            };

            await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}${transaction.transactionID}`, transaction);
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${FAKE_OLD_REPORT_ID}`, {[oldIOUAction.reportActionID]: oldIOUAction});
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${FAKE_SELF_DM_REPORT_ID}`, {nextStep: mockReportNextStep});
            await loadReports();

            const report = await getReportFromUseOnyx(CONST.REPORT.UNREPORTED_REPORT_ID);
            const allTransactions = {
                [`${ONYXKEYS.COLLECTION.TRANSACTION}${transaction.transactionID}`]: transaction,
            };

            changeTransactionsReport({
                isVendorMatchingBetaEnabled: false,
                transactionIDs: [transaction.transactionID],
                isASAPSubmitBetaEnabled: false,
                accountID: CURRENT_USER_ID,
                email: 'test@example.com',
                currentUserPersonalDetails,
                newReport: report,
                policy: undefined,
                allTransactions,
                policyTagList: undefined,
                reports,
                transactionViolations: {},
                isTrackIntentUser: false,
                cardList,
            });
            await waitForBatchedUpdates();

            expect(mockAPIWrite).toHaveBeenCalled();

            const apiWriteCall = mockAPIWrite.mock.calls.at(0);
            const failureData = apiWriteCall?.[2]?.failureData;

            const reportFailureData = failureData?.findLast((data) => data.key === `${ONYXKEYS.COLLECTION.REPORT}${FAKE_SELF_DM_REPORT_ID}`);

            expect(reportFailureData).toBeDefined();
            expect(reportFailureData?.value).toEqual({nextStep: mockReportNextStep, pendingFields: {nextStep: null, total: null}});

            mockAPIWrite.mockRestore();
        });

        it('keeps sibling duplicate violations cleaned after moving a duplicate transaction to unreported', async () => {
            const mockAPIWrite = jest.spyOn(require('@libs/API'), 'write').mockImplementation(() => Promise.resolve());

            const transaction = generateTransaction({
                transactionID: 'txn_a',
                reportID: FAKE_OLD_REPORT_ID,
            });
            const siblingTransaction = generateTransaction({
                transactionID: 'txn_b',
                reportID: FAKE_OLD_REPORT_ID,
            });
            const oldIOUAction = createIOUAction(transaction);

            const duplicateViolation: TransactionViolation = {
                name: CONST.VIOLATIONS.DUPLICATED_TRANSACTION,
                type: CONST.VIOLATION_TYPES.VIOLATION,
                data: {duplicates: [siblingTransaction.transactionID]},
            };
            const siblingDuplicateViolation: TransactionViolation = {
                name: CONST.VIOLATIONS.DUPLICATED_TRANSACTION,
                type: CONST.VIOLATION_TYPES.VIOLATION,
                data: {duplicates: [transaction.transactionID]},
            };
            const missingCategoryViolation: TransactionViolation = {
                name: CONST.VIOLATIONS.MISSING_CATEGORY,
                type: CONST.VIOLATION_TYPES.VIOLATION,
            };

            await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}${transaction.transactionID}`, transaction);
            await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}${siblingTransaction.transactionID}`, siblingTransaction);
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${FAKE_OLD_REPORT_ID}`, {[oldIOUAction.reportActionID]: oldIOUAction});

            changeTransactionsReport({
                isVendorMatchingBetaEnabled: false,
                transactionIDs: [transaction.transactionID],
                isASAPSubmitBetaEnabled: false,
                accountID: CURRENT_USER_ID,
                email: 'test@example.com',
                currentUserPersonalDetails,
                policy: undefined,
                allTransactions: {
                    [`${ONYXKEYS.COLLECTION.TRANSACTION}${transaction.transactionID}`]: transaction,
                },
                policyTagList: undefined,
                transactionViolations: {
                    [`${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}${transaction.transactionID}`]: [duplicateViolation],
                    [`${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}${siblingTransaction.transactionID}`]: [siblingDuplicateViolation, missingCategoryViolation],
                },
                reports: undefined,
                isTrackIntentUser: false,
                cardList: undefined,
            });
            await waitForBatchedUpdates();

            const apiWriteCall = mockAPIWrite.mock.calls.at(0);
            const capturedOnyxData = apiWriteCall?.[2];
            const onyxData = isCapturedOnyxData(capturedOnyxData) ? capturedOnyxData : undefined;
            const siblingViolationsKey = `${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}${siblingTransaction.transactionID}`;

            expect(onyxData?.optimisticData?.find((data) => data.key === siblingViolationsKey)?.value).toEqual([missingCategoryViolation]);
            expect(onyxData?.successData?.find((data) => data.key === siblingViolationsKey)?.value).toEqual([missingCategoryViolation]);
            expect(onyxData?.failureData?.find((data) => data.key === siblingViolationsKey)?.value).toEqual([siblingDuplicateViolation, missingCategoryViolation]);

            mockAPIWrite.mockRestore();
        });

        it('removes every selected transaction from shared sibling duplicate violations when moving multiple transactions to unreported', async () => {
            const mockAPIWrite = jest.spyOn(require('@libs/API'), 'write').mockImplementation(() => Promise.resolve());

            const firstTransaction = generateTransaction({
                transactionID: 'txn_a',
                reportID: FAKE_OLD_REPORT_ID,
            });
            const secondTransaction = generateTransaction({
                transactionID: 'txn_c',
                reportID: FAKE_OLD_REPORT_ID,
            });
            const siblingTransaction = generateTransaction({
                transactionID: 'txn_b',
                reportID: FAKE_OLD_REPORT_ID,
            });
            const firstIOUAction = createIOUAction(firstTransaction);
            const secondIOUAction = createIOUAction(secondTransaction);

            const firstDuplicateViolation: TransactionViolation = {
                name: CONST.VIOLATIONS.DUPLICATED_TRANSACTION,
                type: CONST.VIOLATION_TYPES.VIOLATION,
                data: {duplicates: [siblingTransaction.transactionID]},
            };
            const secondDuplicateViolation: TransactionViolation = {
                name: CONST.VIOLATIONS.DUPLICATED_TRANSACTION,
                type: CONST.VIOLATION_TYPES.VIOLATION,
                data: {duplicates: [siblingTransaction.transactionID]},
            };
            const siblingDuplicateViolation: TransactionViolation = {
                name: CONST.VIOLATIONS.DUPLICATED_TRANSACTION,
                type: CONST.VIOLATION_TYPES.VIOLATION,
                data: {duplicates: [firstTransaction.transactionID, secondTransaction.transactionID]},
            };
            const missingCategoryViolation: TransactionViolation = {
                name: CONST.VIOLATIONS.MISSING_CATEGORY,
                type: CONST.VIOLATION_TYPES.VIOLATION,
            };

            await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}${firstTransaction.transactionID}`, firstTransaction);
            await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}${secondTransaction.transactionID}`, secondTransaction);
            await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}${siblingTransaction.transactionID}`, siblingTransaction);
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${FAKE_OLD_REPORT_ID}`, {
                [firstIOUAction.reportActionID]: firstIOUAction,
                [secondIOUAction.reportActionID]: secondIOUAction,
            });

            changeTransactionsReport({
                isVendorMatchingBetaEnabled: false,
                transactionIDs: [firstTransaction.transactionID, secondTransaction.transactionID],
                isASAPSubmitBetaEnabled: false,
                accountID: CURRENT_USER_ID,
                email: 'test@example.com',
                currentUserPersonalDetails,
                policy: undefined,
                allTransactions: {
                    [`${ONYXKEYS.COLLECTION.TRANSACTION}${firstTransaction.transactionID}`]: firstTransaction,
                    [`${ONYXKEYS.COLLECTION.TRANSACTION}${secondTransaction.transactionID}`]: secondTransaction,
                },
                policyTagList: undefined,
                transactionViolations: {
                    [`${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}${firstTransaction.transactionID}`]: [firstDuplicateViolation],
                    [`${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}${secondTransaction.transactionID}`]: [secondDuplicateViolation],
                    [`${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}${siblingTransaction.transactionID}`]: [siblingDuplicateViolation, missingCategoryViolation],
                },
                reports: undefined,
                isTrackIntentUser: false,
                cardList: undefined,
            });
            await waitForBatchedUpdates();

            const apiWriteCall = mockAPIWrite.mock.calls.at(0);
            const capturedOnyxData = apiWriteCall?.[2];
            const onyxData = isCapturedOnyxData(capturedOnyxData) ? capturedOnyxData : undefined;
            const siblingViolationsKey = `${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}${siblingTransaction.transactionID}`;
            const finalOptimisticSiblingUpdate = onyxData?.optimisticData?.findLast((data) => data.key === siblingViolationsKey);
            const finalSuccessSiblingUpdate = onyxData?.successData?.findLast((data) => data.key === siblingViolationsKey);

            expect(finalOptimisticSiblingUpdate?.value).toEqual([missingCategoryViolation]);
            expect(finalSuccessSiblingUpdate?.value).toEqual([missingCategoryViolation]);
            expect(onyxData?.failureData?.find((data) => data.key === siblingViolationsKey)?.value).toEqual([siblingDuplicateViolation, missingCategoryViolation]);

            mockAPIWrite.mockRestore();
        });

        it('correctly handles undefined reportNextStep parameter', async () => {
            const mockAPIWrite = jest.spyOn(API, 'write').mockResolvedValue(undefined);

            const transaction = generateTransaction({
                reportID: FAKE_OLD_REPORT_ID,
            });
            const oldIOUAction = createIOUAction(transaction);

            await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}${transaction.transactionID}`, transaction);
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${FAKE_OLD_REPORT_ID}`, {[oldIOUAction.reportActionID]: oldIOUAction});
            const report = await getReportFromUseOnyx(FAKE_NEW_REPORT_ID);
            const allTransactions = {
                [`${ONYXKEYS.COLLECTION.TRANSACTION}${transaction.transactionID}`]: transaction,
            };

            changeTransactionsReport({
                isVendorMatchingBetaEnabled: false,
                transactionIDs: [transaction.transactionID],
                isASAPSubmitBetaEnabled: false,
                accountID: CURRENT_USER_ID,
                email: 'test@example.com',
                currentUserPersonalDetails,
                newReport: report,
                policy: undefined,
                allTransactions,
                policyTagList: undefined,
                reports,
                transactionViolations: {},
                isTrackIntentUser: false,
                cardList: undefined,
            });
            await waitForBatchedUpdates();

            expect(mockAPIWrite).toHaveBeenCalled();

            const apiWriteCall = mockAPIWrite.mock.calls.at(0);
            const failureData = apiWriteCall?.[2]?.failureData;

            const reportFailureData = failureData?.findLast((data) => data.key === `${ONYXKEYS.COLLECTION.REPORT}${FAKE_NEW_REPORT_ID}`);

            expect(reportFailureData).toBeDefined();
            expect(reportFailureData?.value).toEqual({nextStep: null, pendingFields: {nextStep: null, total: null}});

            mockAPIWrite.mockRestore();
        });

        it('updates the source submitted report next step and reopens it when it becomes empty', async () => {
            const mockAPIWrite = jest.spyOn(API, 'write').mockResolvedValue(undefined);
            const buildOptimisticNextStepSpy = jest.spyOn(NextStepUtils, 'buildOptimisticNextStep');

            const transaction = generateTransaction({
                reportID: FAKE_OLD_REPORT_ID,
                amount: -100,
                currency: CONST.CURRENCY.USD,
            });
            const oldIOUAction = createIOUAction(transaction);
            const submittedReport: Report = {
                ...createExpenseReport(6),
                reportID: FAKE_OLD_REPORT_ID,
                ownerAccountID: CURRENT_USER_ID,
                stateNum: CONST.REPORT.STATE_NUM.SUBMITTED,
                statusNum: CONST.REPORT.STATUS_NUM.SUBMITTED,
                currency: CONST.CURRENCY.USD,
                total: -100,
            };

            await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}${transaction.transactionID}`, transaction);
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${FAKE_OLD_REPORT_ID}`, submittedReport);
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${FAKE_OLD_REPORT_ID}`, {[oldIOUAction.reportActionID]: oldIOUAction});
            const report = await getReportFromUseOnyx(FAKE_NEW_REPORT_ID);
            const allTransactions = {
                [`${ONYXKEYS.COLLECTION.TRANSACTION}${transaction.transactionID}`]: transaction,
            };

            await loadReports();
            changeTransactionsReport({
                isVendorMatchingBetaEnabled: false,
                transactionIDs: [transaction.transactionID],
                isASAPSubmitBetaEnabled: false,
                accountID: CURRENT_USER_ID,
                email: 'test@example.com',
                currentUserPersonalDetails,
                newReport: report,
                policy: undefined,
                allTransactions,
                policyTagList: undefined,
                reports,
                transactionViolations: {},
                isTrackIntentUser: false,
                cardList: undefined,
            });
            await waitForBatchedUpdates();

            try {
                const sourceNextStepCall = buildOptimisticNextStepSpy.mock.calls.find(([params]) => params.report?.reportID === FAKE_OLD_REPORT_ID);

                expect(sourceNextStepCall).toBeDefined();
                expect(sourceNextStepCall?.[0].predictedNextStatus).toBe(CONST.REPORT.STATUS_NUM.OPEN);

                const [, , onyxData] = TestHelper.getRequiredWriteCall(mockAPIWrite.mock.calls, 0);
                const reportKey: ReportMergeUpdate['key'] = `${ONYXKEYS.COLLECTION.REPORT}${FAKE_OLD_REPORT_ID}`;
                const reportUpdates = TestHelper.getRequiredOnyxUpdates(onyxData, 'optimisticData');
                const sourceReportUpdate = reportUpdates.findLast((update) => isReportMergeUpdate(update, reportKey));
                const sourceReportStateUpdate = reportUpdates.find((update) => isReportStateMergeUpdate(update, reportKey));
                if (!sourceReportUpdate || !sourceReportStateUpdate) {
                    throw new Error('Expected typed source report updates');
                }

                expect(sourceReportUpdate.value).toEqual({nextStep: {actorAccountID: 1, icon: 'hourglass', messageKey: 'waitingToAddTransactions'}, pendingFields: {nextStep: 'update'}});
                expect(sourceReportStateUpdate.value.stateNum).toBe(CONST.REPORT.STATE_NUM.OPEN);
                expect(sourceReportStateUpdate.value.statusNum).toBe(CONST.REPORT.STATUS_NUM.OPEN);
            } finally {
                buildOptimisticNextStepSpy.mockRestore();
                mockAPIWrite.mockRestore();
            }
        });

        it('updates the source submitted report next step to wait on the approver when it keeps other expenses', async () => {
            const mockAPIWrite = jest.spyOn(API, 'write').mockResolvedValue(undefined);
            const policyID = 'approvalPolicyMove';
            const approverEmail = 'approver-move@example.com';
            const approverAccountID = 555;
            const approverPersonalDetails: PersonalDetails = {accountID: approverAccountID, login: approverEmail};
            const policy: Policy = {
                ...createRandomPolicy(1),
                id: policyID,
                type: CONST.POLICY.TYPE.CORPORATE,
                approvalMode: CONST.POLICY.APPROVAL_MODE.BASIC,
                approver: approverEmail,
                employeeList: {},
            };

            const transaction = generateTransaction({
                reportID: FAKE_OLD_REPORT_ID,
                amount: -100,
                currency: CONST.CURRENCY.USD,
            });
            const oldIOUAction = createIOUAction(transaction);
            const submittedReport: Report = {
                ...createExpenseReport(7),
                reportID: FAKE_OLD_REPORT_ID,
                policyID,
                ownerAccountID: CURRENT_USER_ID,
                managerID: undefined,
                stateNum: CONST.REPORT.STATE_NUM.SUBMITTED,
                statusNum: CONST.REPORT.STATUS_NUM.SUBMITTED,
                currency: CONST.CURRENCY.USD,
                total: -300,
                transactionCount: 3,
            };

            // Given a submitted report on a basic-approval workspace that keeps other expenses after the move
            await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`, policy);
            await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}${transaction.transactionID}`, transaction);
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${FAKE_OLD_REPORT_ID}`, submittedReport);
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${FAKE_OLD_REPORT_ID}`, {[oldIOUAction.reportActionID]: oldIOUAction});
            const report = await getReportFromUseOnyx(FAKE_NEW_REPORT_ID);
            const allTransactions = {
                [`${ONYXKEYS.COLLECTION.TRANSACTION}${transaction.transactionID}`]: transaction,
            };
            await loadReports();

            // When one of its expenses is moved to another report
            changeTransactionsReport({
                isVendorMatchingBetaEnabled: false,
                transactionIDs: [transaction.transactionID],
                isASAPSubmitBetaEnabled: false,
                accountID: CURRENT_USER_ID,
                email: 'test@example.com',
                currentUserPersonalDetails,
                newReport: report,
                policy,
                allTransactions,
                policyTagList: undefined,
                reports,
                transactionViolations: {},
                isTrackIntentUser: false,
                cardList: undefined,
                personalDetailsByLogins: {...CURRENT_USER_PERSONAL_DETAILS_BY_LOGINS, [approverEmail]: approverPersonalDetails},
            });
            await waitForBatchedUpdates();

            try {
                // Then the source report stays submitted, so its optimistic next step waits on the workspace approver
                const [, , onyxData] = TestHelper.getRequiredWriteCall(mockAPIWrite.mock.calls, 0);
                const reportKey: ReportMergeUpdate['key'] = `${ONYXKEYS.COLLECTION.REPORT}${FAKE_OLD_REPORT_ID}`;
                const reportUpdates = TestHelper.getRequiredOnyxUpdates(onyxData, 'optimisticData');
                const sourceReportUpdate = reportUpdates.findLast((update) => isReportMergeUpdate(update, reportKey));
                if (!sourceReportUpdate) {
                    throw new Error('Expected a typed source report update');
                }

                expect(sourceReportUpdate.value.nextStep).toEqual({
                    actorAccountID: approverAccountID,
                    icon: CONST.NEXT_STEP.ICONS.HOURGLASS,
                    messageKey: CONST.NEXT_STEP.MESSAGE_KEY.WAITING_TO_APPROVE,
                });
            } finally {
                mockAPIWrite.mockRestore();
            }
        });

        it('correctly handles ASAP submit beta enabled when moving transactions', async () => {
            const mockAPIWrite = jest.spyOn(API, 'write').mockResolvedValue(undefined);

            const transaction = generateTransaction({
                reportID: FAKE_OLD_REPORT_ID,
            });
            const oldIOUAction = createIOUAction(transaction);

            await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}${transaction.transactionID}`, transaction);
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${FAKE_OLD_REPORT_ID}`, {[oldIOUAction.reportActionID]: oldIOUAction});
            const report = await getReportFromUseOnyx(FAKE_NEW_REPORT_ID);
            const allTransactions = {
                [`${ONYXKEYS.COLLECTION.TRANSACTION}${transaction.transactionID}`]: transaction,
            };

            changeTransactionsReport({
                isVendorMatchingBetaEnabled: false,
                transactionIDs: [transaction.transactionID],
                isASAPSubmitBetaEnabled: true,
                accountID: CURRENT_USER_ID,
                email: 'test@example.com',
                currentUserPersonalDetails,
                newReport: report,
                policy: undefined,
                allTransactions,
                policyTagList: undefined,
                reports,
                transactionViolations: {},
                isTrackIntentUser: false,
                cardList: undefined,
            });
            await waitForBatchedUpdates();

            expect(mockAPIWrite).toHaveBeenCalled();

            const [, parameters] = TestHelper.getRequiredWriteCall(mockAPIWrite.mock.calls, 0);
            if (!isChangeTransactionsReportParams(parameters)) {
                throw new Error('Expected changeTransactionsReport API.write parameters');
            }
            expect(parameters.reportID).toBe(FAKE_NEW_REPORT_ID);
            expect(parameters.transactionList).toBe(transaction.transactionID);

            mockAPIWrite.mockRestore();
        });

        it('correctly handles different account IDs and emails when moving transactions', async () => {
            const mockAPIWrite = jest.spyOn(API, 'write').mockResolvedValue(undefined);

            const transaction = generateTransaction({
                reportID: FAKE_OLD_REPORT_ID,
            });
            const oldIOUAction = createIOUAction(transaction);

            await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}${transaction.transactionID}`, transaction);
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${FAKE_OLD_REPORT_ID}`, {[oldIOUAction.reportActionID]: oldIOUAction});

            const customAccountID = 999;
            const customEmail = 'custom@example.com';
            const report = await getReportFromUseOnyx(FAKE_NEW_REPORT_ID);
            const allTransactions = {
                [`${ONYXKEYS.COLLECTION.TRANSACTION}${transaction.transactionID}`]: transaction,
            };

            changeTransactionsReport({
                isVendorMatchingBetaEnabled: false,
                transactionIDs: [transaction.transactionID],
                isASAPSubmitBetaEnabled: false,
                accountID: customAccountID,
                email: customEmail,
                currentUserPersonalDetails: {accountID: customAccountID, email: customEmail},
                newReport: report,
                policy: undefined,
                allTransactions,
                policyTagList: undefined,
                reports,
                transactionViolations: {},
                isTrackIntentUser: false,
                cardList: undefined,
            });
            await waitForBatchedUpdates();

            expect(mockAPIWrite).toHaveBeenCalled();

            const [, parameters] = TestHelper.getRequiredWriteCall(mockAPIWrite.mock.calls, 0);
            if (!isChangeTransactionsReportParams(parameters)) {
                throw new Error('Expected changeTransactionsReport API.write parameters');
            }
            expect(parameters.reportID).toBe(FAKE_NEW_REPORT_ID);
            expect(parameters.transactionList).toBe(transaction.transactionID);

            mockAPIWrite.mockRestore();
        });

        it('does not create an IOU action in the selfDM when undeleting a managed card transaction that belongs to another user', async () => {
            // Given a deleted managed card transaction whose card is not in the current user's card list, so it belongs to another user
            const transaction = generateTransaction({
                reportID: FAKE_OLD_REPORT_ID,
                managedCard: true,
                cardID: 12345,
                pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE,
            });
            await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}${transaction.transactionID}`, transaction);
            await Onyx.merge(ONYXKEYS.SELF_DM_REPORT_ID, FAKE_SELF_DM_REPORT_ID);
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${FAKE_SELF_DM_REPORT_ID}`, selfDM);
            await loadReports();

            // When the transaction is undeleted by moving it to the unreported report
            changeTransactionsReport({
                isVendorMatchingBetaEnabled: false,
                transactionIDs: [transaction.transactionID],
                isASAPSubmitBetaEnabled: false,
                accountID: CURRENT_USER_ID,
                email: 'test@example.com',
                currentUserPersonalDetails,
                policy: undefined,
                allTransactions: {[`${ONYXKEYS.COLLECTION.TRANSACTION}${transaction.transactionID}`]: transaction},
                policyTagList: undefined,
                reports,
                isTrackIntentUser: false,
                cardList: undefined,
            });
            await waitForBatchedUpdates();

            // Then no IOU action is written to the selfDM, since the current user has no access to the other user's selfDM
            const selfDMActions = await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${FAKE_SELF_DM_REPORT_ID}`);
            expect(selfDMActions).toBeUndefined();
        });

        it('should update the target report total when the currency is the same', async () => {
            const transaction = {
                ...generateTransaction({
                    reportID: CONST.REPORT.UNREPORTED_REPORT_ID,
                }),
                amount: -100,
                currency: CONST.CURRENCY.USD,
                reimbursable: false,
            };
            const oldIOUAction = createIOUAction(transaction, '0', CONST.IOU.REPORT_ACTION_TYPE.TRACK);
            const expenseReport = {
                ...createRandomReport(1, undefined),
                total: -200,
                nonReimbursableTotal: 0,
                currency: CONST.CURRENCY.USD,
            };
            await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}${transaction.transactionID}`, transaction);
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${expenseReport.reportID}`, expenseReport);
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${FAKE_SELF_DM_REPORT_ID}`, {[oldIOUAction.reportActionID]: oldIOUAction});

            const allTransactions = {
                [`${ONYXKEYS.COLLECTION.TRANSACTION}${transaction.transactionID}`]: transaction,
            };

            changeTransactionsReport({
                isVendorMatchingBetaEnabled: false,
                transactionIDs: [transaction.transactionID],
                isASAPSubmitBetaEnabled: false,
                accountID: CURRENT_USER_ID,
                email: 'test@example.com',
                currentUserPersonalDetails,
                newReport: expenseReport,
                policy: undefined,
                allTransactions,
                policyTagList: undefined,
                reports,
                transactionViolations: {},
                isTrackIntentUser: false,
                cardList: undefined,
            });
            await waitForBatchedUpdates();
            const report = await new Promise<OnyxEntry<Report>>((resolve) => {
                const connection = Onyx.connect({
                    key: `${ONYXKEYS.COLLECTION.REPORT}${expenseReport.reportID}`,
                    callback: (value) => {
                        connection.unsubscribe();
                        resolve(value);
                    },
                });
            });

            expect(report?.total).toBe(expenseReport.total + transaction.amount);
            expect(report?.nonReimbursableTotal).toBe(expenseReport.nonReimbursableTotal + transaction.amount);
        });

        it('should not update the target report total when the currency is different', async () => {
            const transaction = {
                ...generateTransaction({
                    reportID: CONST.REPORT.UNREPORTED_REPORT_ID,
                }),
                currency: 'IDR',
                reimbursable: false,
            };
            const oldIOUAction = createIOUAction(transaction, '0', CONST.IOU.REPORT_ACTION_TYPE.TRACK);
            const expenseReport = {
                ...createRandomReport(1, undefined),
                total: -200,
                nonReimbursableTotal: 0,
                currency: CONST.CURRENCY.USD,
            };
            await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}${transaction.transactionID}`, transaction);
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${expenseReport.reportID}`, expenseReport);
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${FAKE_SELF_DM_REPORT_ID}`, {[oldIOUAction.reportActionID]: oldIOUAction});

            const allTransactions = {
                [`${ONYXKEYS.COLLECTION.TRANSACTION}${transaction.transactionID}`]: transaction,
            };

            changeTransactionsReport({
                isVendorMatchingBetaEnabled: false,
                transactionIDs: [transaction.transactionID],
                isASAPSubmitBetaEnabled: false,
                accountID: CURRENT_USER_ID,
                email: 'test@example.com',
                currentUserPersonalDetails,
                newReport: expenseReport,
                policy: undefined,
                allTransactions,
                policyTagList: undefined,
                reports,
                transactionViolations: {},
                isTrackIntentUser: false,
                cardList: undefined,
            });
            await waitForBatchedUpdates();
            const report = await new Promise<OnyxEntry<Report>>((resolve) => {
                const connection = Onyx.connect({
                    key: `${ONYXKEYS.COLLECTION.REPORT}${expenseReport.reportID}`,
                    callback: (value) => {
                        connection.unsubscribe();
                        resolve(value);
                    },
                });
            });

            expect(report?.total).toBe(expenseReport.total);
            expect(report?.nonReimbursableTotal).toBe(expenseReport.nonReimbursableTotal);
        });

        it('should update target report total using convertedAmount when moving within same workspace currency', async () => {
            const oldExpenseReport = {
                ...createRandomReport(1, undefined),
                total: -3673,
                nonReimbursableTotal: 0,
                currency: 'AED',
            };
            const transaction = {
                ...generateTransaction({reportID: oldExpenseReport.reportID}),
                currency: 'USD',
                amount: -1000,
                convertedAmount: -3673,
                reimbursable: true,
            };
            const oldIOUAction = createIOUAction(transaction);
            const newExpenseReport = {
                ...createRandomReport(2, undefined),
                total: 0,
                nonReimbursableTotal: 0,
                currency: 'AED',
            };
            await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}${transaction.transactionID}`, transaction);
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${oldExpenseReport.reportID}`, oldExpenseReport);
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${newExpenseReport.reportID}`, newExpenseReport);
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${oldExpenseReport.reportID}`, {[oldIOUAction.reportActionID]: oldIOUAction});

            const allTransactions = {
                [`${ONYXKEYS.COLLECTION.TRANSACTION}${transaction.transactionID}`]: transaction,
            };

            changeTransactionsReport({
                isVendorMatchingBetaEnabled: false,
                transactionIDs: [transaction.transactionID],
                isASAPSubmitBetaEnabled: false,
                accountID: CURRENT_USER_ID,
                email: 'test@example.com',
                currentUserPersonalDetails,
                newReport: newExpenseReport,
                policy: undefined,
                allTransactions,
                policyTagList: undefined,
                reports,
                transactionViolations: {},
                isTrackIntentUser: false,
                cardList: undefined,
            });
            await waitForBatchedUpdates();
            const report = await new Promise<OnyxEntry<Report>>((resolve) => {
                const connection = Onyx.connect({
                    key: `${ONYXKEYS.COLLECTION.REPORT}${newExpenseReport.reportID}`,
                    callback: (value) => {
                        connection.unsubscribe();
                        resolve(value);
                    },
                });
            });

            expect(report?.total).toBe(transaction.convertedAmount);
        });

        it('should not update target report total when switching to workspace with different currency', async () => {
            const oldExpenseReport = {
                ...createRandomReport(1, undefined),
                total: -1503,
                nonReimbursableTotal: 0,
                currency: 'AUD',
            };
            const transaction = {
                ...generateTransaction({reportID: oldExpenseReport.reportID}),
                currency: 'USD',
                amount: -1000,
                convertedAmount: -1503,
                reimbursable: true,
            };
            const oldIOUAction = createIOUAction(transaction);
            const newExpenseReport = {
                ...createRandomReport(2, undefined),
                total: 0,
                nonReimbursableTotal: 0,
                currency: 'AED',
            };
            await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}${transaction.transactionID}`, transaction);
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${oldExpenseReport.reportID}`, oldExpenseReport);
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${newExpenseReport.reportID}`, newExpenseReport);
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${oldExpenseReport.reportID}`, {[oldIOUAction.reportActionID]: oldIOUAction});

            const allTransactions = {
                [`${ONYXKEYS.COLLECTION.TRANSACTION}${transaction.transactionID}`]: transaction,
            };

            await loadReports();
            changeTransactionsReport({
                isVendorMatchingBetaEnabled: false,
                transactionIDs: [transaction.transactionID],
                isASAPSubmitBetaEnabled: false,
                accountID: CURRENT_USER_ID,
                email: 'test@example.com',
                currentUserPersonalDetails,
                newReport: newExpenseReport,
                policy: undefined,
                allTransactions,
                policyTagList: undefined,
                reports,
                transactionViolations: {},
                isTrackIntentUser: false,
                cardList: undefined,
            });
            await waitForBatchedUpdates();
            const report = await new Promise<OnyxEntry<Report>>((resolve) => {
                const connection = Onyx.connect({
                    key: `${ONYXKEYS.COLLECTION.REPORT}${newExpenseReport.reportID}`,
                    callback: (value) => {
                        connection.unsubscribe();
                        resolve(value);
                    },
                });
            });

            expect(report?.total).toBe(0);
        });

        it('should reset the old report total to 0 and reopen it when moving the last same-currency expense', async () => {
            const oldExpenseReport = {
                ...createRandomReport(1, undefined),
                total: -200,
                nonReimbursableTotal: -200,
                currency: CONST.CURRENCY.USD,
                stateNum: CONST.REPORT.STATE_NUM.SUBMITTED,
                statusNum: CONST.REPORT.STATUS_NUM.SUBMITTED,
            };
            const transaction = {
                ...generateTransaction({
                    reportID: oldExpenseReport.reportID,
                }),
                amount: -100,
                reimbursable: false,
            };
            const oldIOUAction = createIOUAction(transaction, FAKE_OLD_REPORT_ID);
            await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}${transaction.transactionID}`, transaction);
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${oldExpenseReport.reportID}`, oldExpenseReport);
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${oldExpenseReport.reportID}`, {[oldIOUAction.reportActionID]: oldIOUAction});

            const fakeReport = await getReportFromUseOnyx(FAKE_NEW_REPORT_ID);
            const allTransactions = {
                [`${ONYXKEYS.COLLECTION.TRANSACTION}${transaction.transactionID}`]: transaction,
            };
            await loadReports();
            changeTransactionsReport({
                isVendorMatchingBetaEnabled: false,
                transactionIDs: [transaction.transactionID],
                isASAPSubmitBetaEnabled: false,
                accountID: CURRENT_USER_ID,
                email: 'test@example.com',
                currentUserPersonalDetails,
                newReport: fakeReport,
                policy: undefined,
                allTransactions,
                policyTagList: undefined,
                reports,
                transactionViolations: {},
                isTrackIntentUser: false,
                cardList: undefined,
            });
            await waitForBatchedUpdates();

            const report = await new Promise<OnyxEntry<Report>>((resolve) => {
                const connection = Onyx.connect({
                    key: `${ONYXKEYS.COLLECTION.REPORT}${oldExpenseReport.reportID}`,
                    callback: (value) => {
                        connection.unsubscribe();
                        resolve(value);
                    },
                });
            });

            expect(report?.total).toBe(0);
            expect(report?.nonReimbursableTotal).toBe(0);
            expect(report?.stateNum).toBe(CONST.REPORT.STATE_NUM.OPEN);
            expect(report?.statusNum).toBe(CONST.REPORT.STATUS_NUM.OPEN);
        });

        it('should reset the old report total to 0 when no expenses remain, even if the currency is different', async () => {
            const oldExpenseReport = {
                ...createRandomReport(1, undefined),
                total: -200,
                nonReimbursableTotal: -200,
                currency: CONST.CURRENCY.USD,
            };
            const transaction = {
                ...generateTransaction({
                    reportID: oldExpenseReport.reportID,
                }),
                reimbursable: false,
                currency: 'IDR',
            };
            const oldIOUAction = createIOUAction(transaction, FAKE_OLD_REPORT_ID);
            await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}${transaction.transactionID}`, transaction);
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${oldExpenseReport.reportID}`, oldExpenseReport);
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${oldExpenseReport.reportID}`, {[oldIOUAction.reportActionID]: oldIOUAction});

            const fakeReport = await getReportFromUseOnyx(FAKE_NEW_REPORT_ID);
            const allTransactions = {
                [`${ONYXKEYS.COLLECTION.TRANSACTION}${transaction.transactionID}`]: transaction,
            };
            await loadReports();
            changeTransactionsReport({
                isVendorMatchingBetaEnabled: false,
                transactionIDs: [transaction.transactionID],
                isASAPSubmitBetaEnabled: false,
                accountID: CURRENT_USER_ID,
                email: 'test@example.com',
                currentUserPersonalDetails,
                newReport: fakeReport,
                policy: undefined,
                allTransactions,
                policyTagList: undefined,
                reports,
                transactionViolations: {},
                isTrackIntentUser: false,
                cardList: undefined,
            });
            await waitForBatchedUpdates();

            const report = await new Promise<OnyxEntry<Report>>((resolve) => {
                const connection = Onyx.connect({
                    key: `${ONYXKEYS.COLLECTION.REPORT}${oldExpenseReport.reportID}`,
                    callback: (value) => {
                        connection.unsubscribe();
                        resolve(value);
                    },
                });
            });

            expect(report?.total).toBe(0);
            expect(report?.nonReimbursableTotal).toBe(0);
        });

        it('should reset the old report total to 0 after moving all same-currency expenses to a new report', async () => {
            const oldExpenseReport = {
                ...createRandomReport(1, undefined),
                total: -300,
                nonReimbursableTotal: -300,
                currency: CONST.CURRENCY.USD,
                transactionCount: 2,
            };
            const firstTransaction = {
                ...generateTransaction({
                    reportID: oldExpenseReport.reportID,
                }),
                amount: -100,
                reimbursable: false,
                currency: CONST.CURRENCY.USD,
            };
            const secondTransaction = {
                ...generateTransaction({
                    reportID: oldExpenseReport.reportID,
                }),
                amount: -200,
                reimbursable: false,
                currency: CONST.CURRENCY.USD,
            };
            const firstIOUAction = createIOUAction(firstTransaction, FAKE_OLD_REPORT_ID);
            const secondIOUAction = createIOUAction(secondTransaction, FAKE_OLD_REPORT_ID);
            await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}${firstTransaction.transactionID}`, firstTransaction);
            await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}${secondTransaction.transactionID}`, secondTransaction);
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${oldExpenseReport.reportID}`, oldExpenseReport);
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${oldExpenseReport.reportID}`, {
                [firstIOUAction.reportActionID]: firstIOUAction,
                [secondIOUAction.reportActionID]: secondIOUAction,
            });

            const fakeReport = await getReportFromUseOnyx(FAKE_NEW_REPORT_ID);
            const allTransactions = {
                [`${ONYXKEYS.COLLECTION.TRANSACTION}${firstTransaction.transactionID}`]: firstTransaction,
                [`${ONYXKEYS.COLLECTION.TRANSACTION}${secondTransaction.transactionID}`]: secondTransaction,
            };
            await loadReports();
            changeTransactionsReport({
                isVendorMatchingBetaEnabled: false,
                transactionIDs: [firstTransaction.transactionID, secondTransaction.transactionID],
                isASAPSubmitBetaEnabled: false,
                accountID: CURRENT_USER_ID,
                email: 'test@example.com',
                currentUserPersonalDetails,
                newReport: fakeReport,
                policy: undefined,
                allTransactions,
                policyTagList: undefined,
                reports,
                isTrackIntentUser: false,
                cardList: undefined,
            });
            await waitForBatchedUpdates();

            const report = await new Promise<OnyxEntry<Report>>((resolve) => {
                const connection = Onyx.connect({
                    key: `${ONYXKEYS.COLLECTION.REPORT}${oldExpenseReport.reportID}`,
                    callback: (value) => {
                        connection.unsubscribe();
                        resolve(value);
                    },
                });
            });

            expect(report?.total).toBe(0);
            expect(report?.nonReimbursableTotal).toBe(0);
        });

        it('should keep both reports stale and preserve the displayed totals for mixed-currency partial moves', async () => {
            const sourceExpenseReport = {
                ...createRandomReport(1, undefined),
                total: -6700,
                nonReimbursableTotal: 0,
                unheldNonReimbursableTotal: 0,
                currency: 'BGN',
                transactionCount: 3,
            };
            const destinationExpenseReport = {
                ...createRandomReport(2, undefined),
                total: 0,
                nonReimbursableTotal: 0,
                unheldNonReimbursableTotal: 0,
                currency: 'BGN',
                transactionCount: 0,
                pendingFields: {
                    createReport: CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD,
                },
            };
            const usdTransaction = {
                ...generateTransaction({
                    reportID: sourceExpenseReport.reportID,
                }),
                currency: 'USD',
                amount: -1000,
                convertedAmount: -3200,
                reimbursable: true,
            };
            const movedBgnTransaction = {
                ...generateTransaction({
                    reportID: sourceExpenseReport.reportID,
                }),
                currency: 'BGN',
                amount: -1500,
                reimbursable: true,
            };
            const remainingBgnTransaction = {
                ...generateTransaction({
                    reportID: sourceExpenseReport.reportID,
                }),
                currency: 'BGN',
                amount: -2000,
                reimbursable: true,
            };
            const allTransactions = {
                [`${ONYXKEYS.COLLECTION.TRANSACTION}${usdTransaction.transactionID}`]: usdTransaction,
                [`${ONYXKEYS.COLLECTION.TRANSACTION}${movedBgnTransaction.transactionID}`]: movedBgnTransaction,
                [`${ONYXKEYS.COLLECTION.TRANSACTION}${remainingBgnTransaction.transactionID}`]: remainingBgnTransaction,
            };
            const usdIOUAction = generateIOUAction(usdTransaction, sourceExpenseReport.reportID);
            const movedBgnIOUAction = generateIOUAction(movedBgnTransaction, sourceExpenseReport.reportID);
            const sourceIOUActions: ReportActions = {
                [usdIOUAction.reportActionID]: usdIOUAction,
                [movedBgnIOUAction.reportActionID]: movedBgnIOUAction,
            };

            mockFetch.pause();

            try {
                await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}${usdTransaction.transactionID}`, usdTransaction);
                await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}${movedBgnTransaction.transactionID}`, movedBgnTransaction);
                await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}${remainingBgnTransaction.transactionID}`, remainingBgnTransaction);
                await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${sourceExpenseReport.reportID}`, sourceExpenseReport);
                await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${destinationExpenseReport.reportID}`, destinationExpenseReport);
                await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${sourceExpenseReport.reportID}`, sourceIOUActions);

                await loadReports();
                changeTransactionsReport({
                    isVendorMatchingBetaEnabled: false,
                    transactionIDs: [usdTransaction.transactionID, movedBgnTransaction.transactionID],
                    isASAPSubmitBetaEnabled: false,
                    accountID: CURRENT_USER_ID,
                    email: 'test@example.com',
                    currentUserPersonalDetails,
                    newReport: destinationExpenseReport,
                    policy: undefined,
                    allTransactions,
                    policyTagList: undefined,
                    reports,
                    transactionViolations: {},
                    isTrackIntentUser: false,
                    cardList: undefined,
                });

                await waitForBatchedUpdates();

                const sourceReportKey = `${ONYXKEYS.COLLECTION.REPORT}${sourceExpenseReport.reportID}` as const;
                const destinationReportKey = `${ONYXKEYS.COLLECTION.REPORT}${destinationExpenseReport.reportID}` as const;
                const updatedSourceReport = await getOnyxValue(sourceReportKey);
                const updatedDestinationReport = await getOnyxValue(destinationReportKey);

                expect(updatedSourceReport?.total).toBe(sourceExpenseReport.total);
                expect(updatedDestinationReport?.total).toBe(destinationExpenseReport.total);
                expect(updatedSourceReport?.pendingFields).toMatchObject({
                    total: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE,
                    nextStep: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE,
                });
                expect(updatedDestinationReport?.pendingFields).toMatchObject({
                    createReport: CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD,
                    total: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE,
                    nextStep: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE,
                });
                expect(updatedSourceReport?.pendingFields).not.toHaveProperty('preview');
                expect(updatedDestinationReport?.pendingFields).not.toHaveProperty('preview');
            } finally {
                await mockFetch.resume();
            }
        });

        it('should show "waiting for you to submit expense" next step message when moving expense to a new report ', async () => {
            const policyID = '12346';
            const oldExpenseReportID = '5';

            const transaction = generateTransaction({reportID: oldExpenseReportID});

            const newOpenReport = {...createExpenseReport(6334), policyID, stateNum: CONST.REPORT.STATE_NUM.OPEN, statusNum: CONST.REPORT.STATUS_NUM.OPEN, ownerAccountID: CURRENT_USER_ID};

            const policy = {...createRandomPolicy(Number(policyID)), harvesting: {enabled: false}, autoReportingFrequency: CONST.POLICY.AUTO_REPORTING_FREQUENCIES.IMMEDIATE};

            const policyCategories = createRandomPolicyCategories(5);

            const userPersonalDetails: Record<number, PersonalDetails> = {
                [CURRENT_USER_ID]: {
                    login: 'test@gmail.com',
                    accountID: CURRENT_USER_ID,
                    displayName: 'You',
                },
            };

            await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}${transaction.transactionID}`, transaction);
            await Onyx.merge(`${ONYXKEYS.PERSONAL_DETAILS_LIST}`, userPersonalDetails);

            const allTransactions = {
                [`${ONYXKEYS.COLLECTION.TRANSACTION}${transaction.transactionID}`]: transaction,
            };

            changeTransactionsReport({
                isVendorMatchingBetaEnabled: false,
                transactionIDs: [transaction.transactionID],
                isASAPSubmitBetaEnabled: false,
                accountID: CURRENT_USER_ID,
                email: 'test@gmail.com',
                currentUserPersonalDetails: {accountID: CURRENT_USER_ID, email: 'test@gmail.com'},
                newReport: newOpenReport,
                policy,
                policyCategories,
                allTransactions,
                policyTagList: undefined,
                reports,
                transactionViolations: {},
                isTrackIntentUser: false,
                cardList: undefined,
            });

            await waitForBatchedUpdates();

            const report = await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT}${newOpenReport.reportID}`);
            expect(report?.nextStep?.messageKey).toEqual(CONST.NEXT_STEP.MESSAGE_KEY.WAITING_TO_SUBMIT);
        });

        it('should decrement source and increment destination transactionCount on cross-currency move', async () => {
            const sourceReportID = '901';
            const destinationReportID = '902';
            const transaction = generateTransaction({reportID: sourceReportID, currency: 'CAD'});

            const sourceReport: Report = {
                ...createExpenseReport(Number(sourceReportID)),
                reportID: sourceReportID,
                ownerAccountID: CURRENT_USER_ID,
                currency: 'USD',
                transactionCount: 1,
                stateNum: CONST.REPORT.STATE_NUM.OPEN,
                statusNum: CONST.REPORT.STATUS_NUM.OPEN,
            };
            const destinationReport: Report = {
                ...createExpenseReport(Number(destinationReportID)),
                reportID: destinationReportID,
                ownerAccountID: CURRENT_USER_ID,
                currency: 'EUR',
                transactionCount: 0,
                stateNum: CONST.REPORT.STATE_NUM.OPEN,
                statusNum: CONST.REPORT.STATUS_NUM.OPEN,
            };

            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${sourceReportID}`, sourceReport);
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${destinationReportID}`, destinationReport);
            await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}${transaction.transactionID}`, transaction);

            const allTransactions = {
                [`${ONYXKEYS.COLLECTION.TRANSACTION}${transaction.transactionID}`]: transaction,
            };

            await loadReports();
            changeTransactionsReport({
                isVendorMatchingBetaEnabled: false,
                transactionIDs: [transaction.transactionID],
                isASAPSubmitBetaEnabled: false,
                accountID: CURRENT_USER_ID,
                email: 'test@gmail.com',
                currentUserPersonalDetails: {accountID: CURRENT_USER_ID, email: 'test@gmail.com'},
                newReport: destinationReport,
                policy: undefined,
                policyCategories: undefined,
                allTransactions,
                policyTagList: undefined,
                reports,
                transactionViolations: {},
                isTrackIntentUser: false,
                cardList: undefined,
            });

            await waitForBatchedUpdates();

            const updatedSourceReport = await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT}${sourceReportID}`);
            const updatedDestinationReport = await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT}${destinationReportID}`);

            expect(updatedSourceReport?.transactionCount).toBe(0);
            expect(updatedDestinationReport?.transactionCount).toBe(1);
        });

        it('should correctly accumulate report totals when moving multiple transactions in a single batch', async () => {
            const expenseReport = {
                ...createRandomReport(1, undefined),
                total: 0,
                nonReimbursableTotal: 0,
                currency: CONST.CURRENCY.USD,
            };
            const transaction1 = {
                ...generateTransaction({reportID: FAKE_OLD_REPORT_ID}),
                amount: -100,
                currency: CONST.CURRENCY.USD,
                reimbursable: false,
            };
            const transaction2 = {
                ...generateTransaction({reportID: FAKE_OLD_REPORT_ID}),
                amount: -200,
                currency: CONST.CURRENCY.USD,
                reimbursable: false,
            };
            const oldIOUAction1 = createIOUAction(transaction1);
            const oldIOUAction2 = createIOUAction(transaction2);

            await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}${transaction1.transactionID}`, transaction1);
            await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}${transaction2.transactionID}`, transaction2);
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${expenseReport.reportID}`, expenseReport);
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${FAKE_OLD_REPORT_ID}`, {
                [oldIOUAction1.reportActionID]: oldIOUAction1,
                [oldIOUAction2.reportActionID]: oldIOUAction2,
            });

            const allTransactions = {
                [`${ONYXKEYS.COLLECTION.TRANSACTION}${transaction1.transactionID}`]: transaction1,
                [`${ONYXKEYS.COLLECTION.TRANSACTION}${transaction2.transactionID}`]: transaction2,
            };

            changeTransactionsReport({
                isVendorMatchingBetaEnabled: false,
                transactionIDs: [transaction1.transactionID, transaction2.transactionID],
                isASAPSubmitBetaEnabled: false,
                accountID: CURRENT_USER_ID,
                email: 'test@example.com',
                currentUserPersonalDetails,
                newReport: expenseReport,
                policy: undefined,
                allTransactions,
                policyTagList: undefined,
                reports,
                transactionViolations: {},
                isTrackIntentUser: false,
                cardList: undefined,
            });
            await waitForBatchedUpdates();

            const report = await new Promise<OnyxEntry<Report>>((resolve) => {
                const connection = Onyx.connect({
                    key: `${ONYXKEYS.COLLECTION.REPORT}${expenseReport.reportID}`,
                    callback: (value) => {
                        connection.unsubscribe();
                        resolve(value);
                    },
                });
            });

            expect(report?.total).toBe(expenseReport.total + transaction1.amount + transaction2.amount);
            expect(report?.nonReimbursableTotal).toBe(expenseReport.nonReimbursableTotal + transaction1.amount + transaction2.amount);
        });

        it('should not call API.write when the transaction is already on the target report', async () => {
            const mockAPIWrite = jest.spyOn(API, 'write').mockResolvedValue(undefined);

            const transaction = generateTransaction({
                reportID: FAKE_NEW_REPORT_ID,
            });
            await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}${transaction.transactionID}`, transaction);

            const report = await getReportFromUseOnyx(FAKE_NEW_REPORT_ID);
            const allTransactions = {
                [`${ONYXKEYS.COLLECTION.TRANSACTION}${transaction.transactionID}`]: transaction,
            };

            changeTransactionsReport({
                isVendorMatchingBetaEnabled: false,
                transactionIDs: [transaction.transactionID],
                isASAPSubmitBetaEnabled: false,
                accountID: CURRENT_USER_ID,
                email: 'test@example.com',
                currentUserPersonalDetails,
                newReport: report,
                policy: undefined,
                allTransactions,
                policyTagList: undefined,
                reports,
                transactionViolations: {},
                isTrackIntentUser: false,
                cardList: undefined,
            });
            await waitForBatchedUpdates();

            expect(mockAPIWrite).not.toHaveBeenCalled();
            mockAPIWrite.mockRestore();
        });

        it('should clear transaction violations when moving to unreported report', async () => {
            const transaction = generateTransaction({
                reportID: FAKE_OLD_REPORT_ID,
            });
            const oldIOUAction = createIOUAction(transaction);
            const violations: TransactionViolation[] = [
                {name: CONST.VIOLATIONS.MISSING_CATEGORY, type: 'violation'},
                {name: CONST.VIOLATIONS.RTER, type: 'warning'},
            ];

            await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}${transaction.transactionID}`, transaction);
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${FAKE_OLD_REPORT_ID}`, {[oldIOUAction.reportActionID]: oldIOUAction});
            await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}${transaction.transactionID}`, violations);

            const allTransactions = {
                [`${ONYXKEYS.COLLECTION.TRANSACTION}${transaction.transactionID}`]: transaction,
            };

            changeTransactionsReport({
                isVendorMatchingBetaEnabled: false,
                transactionIDs: [transaction.transactionID],
                isASAPSubmitBetaEnabled: false,
                accountID: CURRENT_USER_ID,
                email: 'test@example.com',
                currentUserPersonalDetails,
                newReport: undefined,
                policy: undefined,
                allTransactions,
                policyTagList: undefined,
                reports,
                transactionViolations: {},
                isTrackIntentUser: false,
                cardList: undefined,
            });
            await waitForBatchedUpdates();

            const updatedViolations = await getOnyxValue(`${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}${transaction.transactionID}`);
            expect(updatedViolations).toBeFalsy();
        });

        it('should optimistically update search snapshots when moving a transaction to unreported', async () => {
            const mockAPIWrite = jest.spyOn(API, 'write').mockResolvedValue(undefined);

            await Onyx.merge(ONYXKEYS.PERSONAL_DETAILS_LIST, {
                [CURRENT_USER_ID]: {
                    accountID: CURRENT_USER_ID,
                    displayName: 'Current User',
                    login: 'test@example.com',
                },
            });
            await Onyx.merge(ONYXKEYS.SELF_DM_REPORT_ID, FAKE_SELF_DM_REPORT_ID);

            // Given a cash transaction for the current user
            const cardList: CardList = {
                [CURRENT_USER_CASH_CARD_ID]: createCashCard(CURRENT_USER_ID, CURRENT_USER_CASH_CARD_ID),
            };

            const transaction = generateTransaction({
                reportID: FAKE_OLD_REPORT_ID,
                cardID: CURRENT_USER_CASH_CARD_ID,
            });
            const oldIOUAction = createIOUAction(transaction);
            await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}${transaction.transactionID}`, transaction);
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${FAKE_OLD_REPORT_ID}`, {[oldIOUAction.reportActionID]: oldIOUAction});

            // When the caller passes details that differ from PERSONAL_DETAILS_LIST, the snapshot should use the passed ones
            const passedCurrentUserPersonalDetails: CurrentUserPersonalDetails = {...currentUserPersonalDetails, displayName: 'Passed User'};

            changeTransactionsReport({
                transactionIDs: [transaction.transactionID],
                isASAPSubmitBetaEnabled: false,
                accountID: CURRENT_USER_ID,
                email: 'test@example.com',
                currentUserPersonalDetails: passedCurrentUserPersonalDetails,
                newReport: undefined,
                policy: undefined,
                allTransactions: {
                    [`${ONYXKEYS.COLLECTION.TRANSACTION}${transaction.transactionID}`]: transaction,
                },
                policyTagList: undefined,
                reports,
                transactionViolations: {},
                isTrackIntentUser: false,
                isVendorMatchingBetaEnabled: false,
                cardList,
            });
            await waitForBatchedUpdates();

            expect(mockAPIWrite).toHaveBeenCalled();
            const onyxData = mockAPIWrite.mock.calls.at(0)?.at(2);
            expect(isCapturedOnyxData(onyxData)).toBe(true);
            if (!isCapturedOnyxData(onyxData)) {
                throw new Error('Expected changeTransactionsReport Onyx data');
            }

            const snapshotUpdates = onyxData.optimisticData?.filter((update) => update.key.startsWith(ONYXKEYS.COLLECTION.SNAPSHOT)) ?? [];
            expect(snapshotUpdates.length).toBeGreaterThan(0);

            const hasPersonalDetails = snapshotUpdates.some((update) => {
                // eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion
                const value = update.value as {data?: Record<string, unknown>} | undefined;
                // eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion
                const personalDetails = value?.data?.[ONYXKEYS.PERSONAL_DETAILS_LIST] as Record<string, {displayName?: string}> | undefined;
                return personalDetails?.[CURRENT_USER_ID]?.displayName === passedCurrentUserPersonalDetails.displayName;
            });
            expect(hasPersonalDetails).toBe(true);

            const hasSelfDMAction = snapshotUpdates.some((update) => {
                // eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion
                const value = update.value as {data?: Record<string, unknown>} | undefined;
                // eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion
                const reportActions = value?.data?.[`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${FAKE_SELF_DM_REPORT_ID}`] as Record<string, {actorAccountID?: number}> | undefined;
                return Object.values(reportActions ?? {}).some((action) => action?.actorAccountID === CURRENT_USER_ID);
            });
            expect(hasSelfDMAction).toBe(true);

            const hasClearedOldAction = snapshotUpdates.some((update) => {
                // eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion
                const value = update.value as {data?: Record<string, unknown>} | undefined;
                // eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion
                const reportActions = value?.data?.[`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${FAKE_OLD_REPORT_ID}`] as
                    | Record<string, {originalMessage?: {IOUTransactionID?: string | null}}>
                    | undefined;
                return reportActions?.[oldIOUAction.reportActionID]?.originalMessage?.IOUTransactionID === null;
            });
            expect(hasClearedOldAction).toBe(true);

            mockAPIWrite.mockRestore();
        });

        it('should clear convertedAmount on transaction when moving between workspaces with different currencies', async () => {
            const oldExpenseReport = {
                ...createRandomReport(1, undefined),
                total: -1503,
                nonReimbursableTotal: 0,
                currency: 'AUD',
            };
            const transaction = {
                ...generateTransaction({reportID: oldExpenseReport.reportID}),
                currency: 'USD',
                amount: -1000,
                convertedAmount: -1503,
                reimbursable: true,
            };
            const oldIOUAction = createIOUAction(transaction);
            const newExpenseReport = {
                ...createRandomReport(2, undefined),
                total: 0,
                nonReimbursableTotal: 0,
                currency: 'AED',
            };

            await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}${transaction.transactionID}`, transaction);
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${oldExpenseReport.reportID}`, oldExpenseReport);
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${newExpenseReport.reportID}`, newExpenseReport);
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${oldExpenseReport.reportID}`, {[oldIOUAction.reportActionID]: oldIOUAction});

            const allTransactions = {
                [`${ONYXKEYS.COLLECTION.TRANSACTION}${transaction.transactionID}`]: transaction,
            };

            changeTransactionsReport({
                isVendorMatchingBetaEnabled: false,
                transactionIDs: [transaction.transactionID],
                isASAPSubmitBetaEnabled: false,
                accountID: CURRENT_USER_ID,
                email: 'test@example.com',
                currentUserPersonalDetails,
                newReport: newExpenseReport,
                policy: undefined,
                allTransactions,
                policyTagList: undefined,
                reports,
                transactionViolations: {},
                isTrackIntentUser: false,
                cardList: undefined,
            });
            await waitForBatchedUpdates();

            const updatedTransaction = await new Promise<OnyxEntry<Transaction>>((resolve) => {
                const connection = Onyx.connect({
                    key: `${ONYXKEYS.COLLECTION.TRANSACTION}${transaction.transactionID}`,
                    callback: (value) => {
                        connection.unsubscribe();
                        resolve(value);
                    },
                });
            });

            expect(updatedTransaction?.convertedAmount).toBeFalsy();
        });

        describe('category restrictions when moving expenses', () => {
            const sourceOwnerAccountID = 2;
            const destinationOwnerAccountID = 3;

            it.each<{
                description: string;
                visibleTo: Record<string, boolean> | undefined;
                shouldClearViolation: boolean;
                isDestinationCached: boolean;
            }>([
                {description: 'unrestricted category', visibleTo: undefined, shouldClearViolation: true, isDestinationCached: true},
                {description: 'category restricted to the destination owner', visibleTo: {[destinationOwnerAccountID]: true}, shouldClearViolation: true, isDestinationCached: false},
                {description: 'category restricted to the source owner', visibleTo: {[sourceOwnerAccountID]: true}, shouldClearViolation: false, isDestinationCached: true},
                {description: 'category restricted to the editor', visibleTo: {[CURRENT_USER_ID]: true}, shouldClearViolation: false, isDestinationCached: false},
            ])('recalculates categoryNotAllowed for $description', async ({visibleTo, shouldClearViolation, isDestinationCached}) => {
                // Given a restricted expense whose source owner, destination owner, and editor are different people
                const mockAPIWrite = jest.spyOn(API, 'write').mockResolvedValue(undefined);
                const policy = createRandomPolicy(77, CONST.POLICY.TYPE.TEAM);
                const transaction = generateTransaction({reportID: FAKE_OLD_REPORT_ID, category: 'Food'});
                const oldIOUAction = createIOUAction(transaction);
                const destinationReport = {...newReport, ownerAccountID: destinationOwnerAccountID, policyID: policy.id};
                const sourceReport = {...newReport, reportID: FAKE_OLD_REPORT_ID, ownerAccountID: sourceOwnerAccountID};
                const restrictedCategoryViolation: TransactionViolation = {
                    name: CONST.VIOLATIONS.CATEGORY_NOT_ALLOWED,
                    type: CONST.VIOLATION_TYPES.VIOLATION,
                    showInReview: true,
                };
                const violationsKey = `${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}${transaction.transactionID}` as const;

                await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}${transaction.transactionID}`, transaction);
                await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${FAKE_OLD_REPORT_ID}`, {[oldIOUAction.reportActionID]: oldIOUAction});

                // When moving the expense, an optimistic destination may not yet be in the report collection
                changeTransactionsReport({
                    isVendorMatchingBetaEnabled: false,
                    transactionIDs: [transaction.transactionID],
                    isASAPSubmitBetaEnabled: false,
                    accountID: CURRENT_USER_ID,
                    email: 'test@example.com',
                    currentUserPersonalDetails,
                    newReport: destinationReport,
                    policy,
                    policyCategories: {Food: {name: 'Food', enabled: true, visibleTo}},
                    allTransactions: {[`${ONYXKEYS.COLLECTION.TRANSACTION}${transaction.transactionID}`]: transaction},
                    policyTagList: undefined,
                    reports: {
                        [`${ONYXKEYS.COLLECTION.REPORT}${FAKE_OLD_REPORT_ID}`]: sourceReport,
                        ...(isDestinationCached ? {[`${ONYXKEYS.COLLECTION.REPORT}${FAKE_NEW_REPORT_ID}`]: destinationReport} : {}),
                    },
                    transactionViolations: {[violationsKey]: [restrictedCategoryViolation]},
                    isTrackIntentUser: false,
                    cardList: undefined,
                });
                await waitForBatchedUpdates();

                // Then the destination owner's access determines the warning before any server response, with rollback preserved
                expect(mockAPIWrite).toHaveBeenCalledTimes(1);
                const onyxData = mockAPIWrite.mock.calls.at(0)?.[2];
                const optimisticViolations = onyxData?.optimisticData?.find((data) => data.key === violationsKey)?.value;
                expect(optimisticViolations).toEqual(expect.any(Array));
                if (shouldClearViolation) {
                    expect(optimisticViolations).not.toContainEqual(restrictedCategoryViolation);
                } else {
                    expect(optimisticViolations).toContainEqual(restrictedCategoryViolation);
                }
                expect(onyxData?.optimisticData).toEqual(
                    expect.arrayContaining([
                        expect.objectContaining({
                            key: `${ONYXKEYS.COLLECTION.TRANSACTION}${transaction.transactionID}`,
                            value: expect.objectContaining({reportID: destinationReport.reportID}),
                        }),
                    ]),
                );
                expect(onyxData?.failureData?.find((data) => data.key === violationsKey)?.value).toEqual([restrictedCategoryViolation]);
            });
        });

        it('should add missingTag violation when moving to a paid policy with a single-level required tag and the transaction has no tag', async () => {
            const policyID = '77';
            const transaction = generateTransaction({reportID: FAKE_OLD_REPORT_ID});
            const existingTransaction = generateTransaction({reportID: FAKE_NEW_REPORT_ID, tag: 'Sales'});
            const oldIOUAction = createIOUAction(transaction);
            const newExpenseReport = {
                ...createExpenseReport(Number(FAKE_NEW_REPORT_ID)),
                policyID,
                stateNum: CONST.REPORT.STATE_NUM.OPEN,
                statusNum: CONST.REPORT.STATUS_NUM.OPEN,
                ownerAccountID: CURRENT_USER_ID,
            };
            const policy = {
                ...createRandomPolicy(Number(policyID), CONST.POLICY.TYPE.TEAM),
                requiresTag: true,
            };
            const policyTagList: PolicyTagLists = {
                Department: {
                    name: 'Department',
                    required: true,
                    orderWeight: 0,
                    tags: {
                        Engineering: {name: 'Engineering', enabled: true},
                        Sales: {name: 'Sales', enabled: true},
                    },
                },
            };

            await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}${existingTransaction.transactionID}`, existingTransaction);
            await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}${transaction.transactionID}`, transaction);
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${FAKE_OLD_REPORT_ID}`, {[oldIOUAction.reportActionID]: oldIOUAction});

            const lookupSpy = jest.spyOn(ViolationsUtils, 'getEnabledTagsByListName');
            const violationsSpy = jest.spyOn(ViolationsUtils, 'getViolationsOnyxData');
            const allTransactions = {
                [`${ONYXKEYS.COLLECTION.TRANSACTION}${transaction.transactionID}`]: transaction,
                [`${ONYXKEYS.COLLECTION.TRANSACTION}${existingTransaction.transactionID}`]: existingTransaction,
            };

            changeTransactionsReport({
                isVendorMatchingBetaEnabled: false,
                transactionIDs: [transaction.transactionID],
                isASAPSubmitBetaEnabled: false,
                accountID: CURRENT_USER_ID,
                email: 'test@example.com',
                currentUserPersonalDetails,
                newReport: newExpenseReport,
                policy,
                allTransactions,
                policyTagList,
                reports,
                transactionViolations: {},
                isTrackIntentUser: false,
                cardList: undefined,
            });
            await waitForBatchedUpdates();

            // The destination check must reuse the lookup built for the moved expense.
            expect(lookupSpy).toHaveBeenCalledTimes(1);
            const lookup = violationsSpy.mock.calls.at(0)?.[0].enabledTagsByListName;
            expect(lookup).toEqual(new Map([['Department', true]]));
            for (const expense of [transaction, existingTransaction]) {
                const call = violationsSpy.mock.calls.find(([params]) => params.updatedTransaction.transactionID === expense.transactionID);
                expect(call?.[0].enabledTagsByListName).toBe(lookup);
            }

            const updatedViolations = await getOnyxValue(`${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}${transaction.transactionID}`);
            expect(updatedViolations?.some((violation) => violation.name === CONST.VIOLATIONS.MISSING_TAG)).toBe(true);

            const updatedReport = await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT}${FAKE_NEW_REPORT_ID}`);
            expect(updatedReport?.nextStep?.messageKey).not.toBe(CONST.NEXT_STEP.MESSAGE_KEY.WAITING_TO_FIX_ISSUES);
        });

        it('should not show fix issues next step when moving a transaction with a receiptNotSmartScanned notice', async () => {
            const policyID = '78';
            const transaction = generateTransaction({reportID: FAKE_OLD_REPORT_ID});
            const oldIOUAction = createIOUAction(transaction);
            const receiptNoticeViolation: TransactionViolation = {
                name: CONST.VIOLATIONS.RECEIPT_NOT_SMART_SCANNED,
                type: CONST.VIOLATION_TYPES.NOTICE,
            };
            const newExpenseReport = {
                ...createExpenseReport(Number(FAKE_NEW_REPORT_ID)),
                policyID,
                stateNum: CONST.REPORT.STATE_NUM.OPEN,
                statusNum: CONST.REPORT.STATUS_NUM.OPEN,
                ownerAccountID: CURRENT_USER_ID,
            };
            const policy = createRandomPolicy(Number(policyID), CONST.POLICY.TYPE.TEAM);

            await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}${transaction.transactionID}`, transaction);
            await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}${transaction.transactionID}`, [receiptNoticeViolation]);
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${FAKE_OLD_REPORT_ID}`, {[oldIOUAction.reportActionID]: oldIOUAction});
            await waitForBatchedUpdates();

            const allTransactions = {
                [`${ONYXKEYS.COLLECTION.TRANSACTION}${transaction.transactionID}`]: transaction,
            };

            changeTransactionsReport({
                isVendorMatchingBetaEnabled: false,
                transactionIDs: [transaction.transactionID],
                isASAPSubmitBetaEnabled: false,
                accountID: CURRENT_USER_ID,
                email: 'test@example.com',
                currentUserPersonalDetails,
                newReport: newExpenseReport,
                policy,
                allTransactions,
                policyTagList: undefined,
                transactionViolations: {[`${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}${transaction.transactionID}`]: [receiptNoticeViolation]},
                reports,
                isTrackIntentUser: false,
                cardList: undefined,
            });
            await waitForBatchedUpdates();

            const updatedViolations = await getOnyxValue(`${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}${transaction.transactionID}`);
            expect(updatedViolations).toContainEqual(receiptNoticeViolation);

            const updatedReport = await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT}${FAKE_NEW_REPORT_ID}`);
            expect(updatedReport?.nextStep?.messageKey).not.toBe(CONST.NEXT_STEP.MESSAGE_KEY.WAITING_TO_FIX_ISSUES);
        });

        it('should add a missingTag violation per tag list when moving to a paid policy with dependent multi-level tags and the transaction has no tag', async () => {
            const policyID = '88';
            const transaction = generateTransaction({reportID: FAKE_OLD_REPORT_ID});
            const oldIOUAction = createIOUAction(transaction);
            const newExpenseReport = {
                ...createExpenseReport(Number(FAKE_NEW_REPORT_ID)),
                policyID,
                stateNum: CONST.REPORT.STATE_NUM.OPEN,
                statusNum: CONST.REPORT.STATUS_NUM.OPEN,
                ownerAccountID: CURRENT_USER_ID,
            };
            const policy = {
                ...createRandomPolicy(Number(policyID), CONST.POLICY.TYPE.TEAM),
                requiresTag: true,
                hasMultipleTagLists: true,
            };
            const policyTagList: PolicyTagLists = {
                Region: {
                    name: 'Region',
                    required: true,
                    orderWeight: 0,
                    tags: {
                        California: {name: 'California', enabled: true},
                    },
                },
                City: {
                    name: 'City',
                    required: true,
                    orderWeight: 1,
                    tags: {
                        SanFrancisco: {name: 'San Francisco', enabled: true, rules: {parentTagsFilter: '^California$'}},
                    },
                },
            };

            await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}${transaction.transactionID}`, transaction);
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${FAKE_OLD_REPORT_ID}`, {[oldIOUAction.reportActionID]: oldIOUAction});

            const allTransactions = {
                [`${ONYXKEYS.COLLECTION.TRANSACTION}${transaction.transactionID}`]: transaction,
            };

            changeTransactionsReport({
                isVendorMatchingBetaEnabled: false,
                transactionIDs: [transaction.transactionID],
                isASAPSubmitBetaEnabled: false,
                accountID: CURRENT_USER_ID,
                email: 'test@example.com',
                currentUserPersonalDetails,
                newReport: newExpenseReport,
                policy,
                allTransactions,
                policyTagList,
                reports,
                transactionViolations: {},
                isTrackIntentUser: false,
                cardList: undefined,
            });
            await waitForBatchedUpdates();

            const updatedViolations = await getOnyxValue(`${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}${transaction.transactionID}`);
            const missingTagViolations = updatedViolations?.filter((violation) => violation.name === CONST.VIOLATIONS.MISSING_TAG) ?? [];
            expect(missingTagViolations).toHaveLength(2);
            expect(missingTagViolations.some((violation) => violation.data?.tagName === 'Region')).toBe(true);
            expect(missingTagViolations.some((violation) => violation.data?.tagName === 'City')).toBe(true);
        });

        it('removes AUTO_REPORTED_REJECTED_EXPENSE from transaction violations when moving to a paid group policy', async () => {
            const policyID = '1001';
            const transaction = generateTransaction({reportID: FAKE_OLD_REPORT_ID});
            const oldIOUAction = createIOUAction(transaction);
            const newExpenseReport = {
                ...createExpenseReport(Number(FAKE_NEW_REPORT_ID)),
                policyID,
                stateNum: CONST.REPORT.STATE_NUM.OPEN,
                statusNum: CONST.REPORT.STATUS_NUM.OPEN,
                ownerAccountID: CURRENT_USER_ID,
            };
            const policy: Policy = {
                ...createRandomPolicy(Number(policyID), CONST.POLICY.TYPE.TEAM),
                requiresTag: false,
                requiresCategory: false,
            };

            await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}${transaction.transactionID}`, transaction);
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${FAKE_OLD_REPORT_ID}`, {[oldIOUAction.reportActionID]: oldIOUAction});
            await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}${transaction.transactionID}`, [
                {name: CONST.VIOLATIONS.AUTO_REPORTED_REJECTED_EXPENSE, type: CONST.VIOLATION_TYPES.VIOLATION, showInReview: true},
            ]);
            await waitForBatchedUpdates();

            const allTransactions = {
                [`${ONYXKEYS.COLLECTION.TRANSACTION}${transaction.transactionID}`]: transaction,
            };

            changeTransactionsReport({
                isVendorMatchingBetaEnabled: false,
                transactionIDs: [transaction.transactionID],
                isASAPSubmitBetaEnabled: false,
                accountID: CURRENT_USER_ID,
                email: 'test@example.com',
                currentUserPersonalDetails,
                newReport: newExpenseReport,
                policy,
                allTransactions,
                policyTagList: {},
                reports,
                isTrackIntentUser: false,
                cardList: undefined,
            });
            await waitForBatchedUpdates();

            const updatedViolations = await getOnyxValue(`${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}${transaction.transactionID}`);
            expect(updatedViolations?.some((violation) => violation.name === CONST.VIOLATIONS.AUTO_REPORTED_REJECTED_EXPENSE)).toBe(false);
        });

        it('should auto-select a valid distance rate when moving a distance expense with an invalid P2P rate to a workspace', async () => {
            // Given a distance expense with a P2P rate, which no workspace has, and a workspace with one valid rate
            // The spy calls through so the optimistic data still lands in Onyx
            const mockAPIWrite = jest.spyOn(API, 'write');
            const policyID = '100';
            const validRateID = 'valid_rate_1';
            const transaction = generateTransaction({
                reportID: FAKE_OLD_REPORT_ID,
                amount: -500,
                currency: 'USD',
                iouRequestType: CONST.IOU.REQUEST_TYPE.DISTANCE,
                comment: {
                    type: CONST.TRANSACTION.TYPE.CUSTOM_UNIT,
                    customUnit: {
                        name: CONST.CUSTOM_UNITS.NAME_DISTANCE,
                        customUnitRateID: CONST.CUSTOM_UNITS.FAKE_P2P_ID,
                        distanceUnit: CONST.CUSTOM_UNITS.DISTANCE_UNIT_MILES,
                        quantity: 10,
                    },
                },
            });
            const oldIOUAction = createIOUAction(transaction);

            const newExpenseReport = {
                ...createExpenseReport(Number(FAKE_NEW_REPORT_ID)),
                reportID: FAKE_NEW_REPORT_ID,
                policyID,
                ownerAccountID: CURRENT_USER_ID,
                currency: 'USD',
            };
            const policy = {
                ...createRandomPolicy(Number(policyID), CONST.POLICY.TYPE.TEAM),
                id: policyID,
                outputCurrency: 'USD',
                customUnits: {
                    distanceUnit: {
                        attributes: {unit: CONST.CUSTOM_UNITS.DISTANCE_UNIT_MILES},
                        customUnitID: 'distanceUnit',
                        defaultCategory: '',
                        enabled: true,
                        name: CONST.CUSTOM_UNITS.NAME_DISTANCE,
                        rates: {
                            [validRateID]: {
                                currency: 'USD',
                                customUnitRateID: validRateID,
                                enabled: true,
                                name: 'Default Rate',
                                rate: 6550,
                            },
                        },
                    },
                },
            };

            await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}${transaction.transactionID}`, transaction);
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${FAKE_NEW_REPORT_ID}`, newExpenseReport);
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${FAKE_OLD_REPORT_ID}`, {[oldIOUAction.reportActionID]: oldIOUAction});

            const allTransactions = {
                [`${ONYXKEYS.COLLECTION.TRANSACTION}${transaction.transactionID}`]: transaction,
            };

            // When the expense moves to a report on that workspace
            changeTransactionsReport({
                isVendorMatchingBetaEnabled: false,
                transactionIDs: [transaction.transactionID],
                isASAPSubmitBetaEnabled: false,
                accountID: CURRENT_USER_ID,
                email: 'test@example.com',
                currentUserPersonalDetails,
                newReport: newExpenseReport,
                policy,
                allTransactions,
                policyTagList: undefined,
                reports,
                transactionViolations: {},
                isTrackIntentUser: false,
                cardList: undefined,
            });
            await waitForBatchedUpdates();

            // Then the optimistic transaction uses the workspace rate, so the UI shows the right amount right away
            const updatedTransaction = await getOnyxValue(`${ONYXKEYS.COLLECTION.TRANSACTION}${transaction.transactionID}`);
            expect(updatedTransaction?.comment?.customUnit?.customUnitRateID).toBe(validRateID);
            expect(updatedTransaction?.comment?.customUnit?.defaultP2PRate).toBeUndefined();

            // And the request does not send the locally picked rate, because the backend selects the rate itself
            const [, parameters] = TestHelper.getRequiredWriteCall(mockAPIWrite.mock.calls, 0);
            expect(parameters).not.toHaveProperty('transactionIDToUpdatedCustomUnitRateID');

            mockAPIWrite.mockRestore();
        });

        it('should auto-select a valid distance rate when the current rate is disabled on a different destination workspace', async () => {
            // Given a move between workspaces, so the destination must select a rate
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${FAKE_OLD_REPORT_ID}`, {reportID: FAKE_OLD_REPORT_ID, policyID: 'otherPolicy', type: CONST.REPORT.TYPE.EXPENSE});
            await loadReports();
            const policyID = '101';
            const disabledRateID = 'disabled_rate';
            const enabledRateID = 'enabled_rate';
            const transaction = generateTransaction({
                reportID: FAKE_OLD_REPORT_ID,
                amount: -500,
                currency: 'USD',
                iouRequestType: CONST.IOU.REQUEST_TYPE.DISTANCE,
                comment: {
                    type: CONST.TRANSACTION.TYPE.CUSTOM_UNIT,
                    customUnit: {
                        name: CONST.CUSTOM_UNITS.NAME_DISTANCE,
                        customUnitRateID: disabledRateID,
                        distanceUnit: CONST.CUSTOM_UNITS.DISTANCE_UNIT_MILES,
                        quantity: 10,
                    },
                },
            });
            const oldIOUAction = createIOUAction(transaction);

            const newExpenseReport = {
                ...createExpenseReport(Number(FAKE_NEW_REPORT_ID)),
                reportID: FAKE_NEW_REPORT_ID,
                policyID,
                ownerAccountID: CURRENT_USER_ID,
                currency: 'USD',
            };
            const policy = {
                ...createRandomPolicy(Number(policyID), CONST.POLICY.TYPE.TEAM),
                id: policyID,
                outputCurrency: 'USD',
                customUnits: {
                    distanceUnit: {
                        attributes: {unit: CONST.CUSTOM_UNITS.DISTANCE_UNIT_MILES},
                        customUnitID: 'distanceUnit',
                        defaultCategory: '',
                        enabled: true,
                        name: CONST.CUSTOM_UNITS.NAME_DISTANCE,
                        rates: {
                            [disabledRateID]: {
                                currency: 'USD',
                                customUnitRateID: disabledRateID,
                                enabled: false,
                                name: 'Old Rate',
                                rate: 5000,
                            },
                            [enabledRateID]: {
                                currency: 'USD',
                                customUnitRateID: enabledRateID,
                                enabled: true,
                                name: 'Default Rate',
                                rate: 6550,
                            },
                        },
                    },
                },
            };

            await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}${transaction.transactionID}`, transaction);
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${FAKE_NEW_REPORT_ID}`, newExpenseReport);
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${FAKE_OLD_REPORT_ID}`, {[oldIOUAction.reportActionID]: oldIOUAction});

            const allTransactions = {
                [`${ONYXKEYS.COLLECTION.TRANSACTION}${transaction.transactionID}`]: transaction,
            };

            // When the disabled rate is moved to the destination workspace
            changeTransactionsReport({
                isVendorMatchingBetaEnabled: false,
                transactionIDs: [transaction.transactionID],
                isASAPSubmitBetaEnabled: false,
                accountID: CURRENT_USER_ID,
                email: 'test@example.com',
                currentUserPersonalDetails,
                newReport: newExpenseReport,
                policy,
                allTransactions,
                policyTagList: undefined,
                reports,
                transactionViolations: {},
                isTrackIntentUser: false,
                cardList: undefined,
            });
            await waitForBatchedUpdates();

            // Then the enabled destination rate is selected
            const updatedTransaction = await getOnyxValue(`${ONYXKEYS.COLLECTION.TRANSACTION}${transaction.transactionID}`);
            expect(updatedTransaction?.comment?.customUnit?.customUnitRateID).toBe(enabledRateID);
        });

        it('should not generate CUSTOM_UNIT_OUT_OF_POLICY violation when auto-selecting a valid rate during move', async () => {
            const policyID = '102';
            const validRateID = 'workspace_rate';
            const transaction = generateTransaction({
                reportID: FAKE_OLD_REPORT_ID,
                amount: -500,
                currency: 'USD',
                iouRequestType: CONST.IOU.REQUEST_TYPE.DISTANCE,
                comment: {
                    type: CONST.TRANSACTION.TYPE.CUSTOM_UNIT,
                    customUnit: {
                        name: CONST.CUSTOM_UNITS.NAME_DISTANCE,
                        customUnitRateID: CONST.CUSTOM_UNITS.FAKE_P2P_ID,
                        distanceUnit: CONST.CUSTOM_UNITS.DISTANCE_UNIT_MILES,
                        quantity: 10,
                    },
                },
            });
            const oldIOUAction = createIOUAction(transaction);

            const newExpenseReport = {
                ...createExpenseReport(Number(FAKE_NEW_REPORT_ID)),
                reportID: FAKE_NEW_REPORT_ID,
                policyID,
                ownerAccountID: CURRENT_USER_ID,
                currency: 'USD',
            };
            const policy = {
                ...createRandomPolicy(Number(policyID), CONST.POLICY.TYPE.TEAM),
                id: policyID,
                outputCurrency: 'USD',
                customUnits: {
                    distanceUnit: {
                        attributes: {unit: CONST.CUSTOM_UNITS.DISTANCE_UNIT_MILES},
                        customUnitID: 'distanceUnit',
                        defaultCategory: '',
                        enabled: true,
                        name: CONST.CUSTOM_UNITS.NAME_DISTANCE,
                        rates: {
                            [validRateID]: {
                                currency: 'USD',
                                customUnitRateID: validRateID,
                                enabled: true,
                                name: 'Default Rate',
                                rate: 6550,
                            },
                        },
                    },
                },
            };

            await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}${transaction.transactionID}`, transaction);
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${FAKE_NEW_REPORT_ID}`, newExpenseReport);
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${FAKE_OLD_REPORT_ID}`, {[oldIOUAction.reportActionID]: oldIOUAction});

            const allTransactions = {
                [`${ONYXKEYS.COLLECTION.TRANSACTION}${transaction.transactionID}`]: transaction,
            };

            changeTransactionsReport({
                isVendorMatchingBetaEnabled: false,
                transactionIDs: [transaction.transactionID],
                isASAPSubmitBetaEnabled: false,
                accountID: CURRENT_USER_ID,
                email: 'test@example.com',
                currentUserPersonalDetails,
                newReport: newExpenseReport,
                policy,
                allTransactions,
                policyTagList: undefined,
                reports,
                transactionViolations: {},
                isTrackIntentUser: false,
                cardList: undefined,
            });
            await waitForBatchedUpdates();

            const updatedViolations = await getOnyxValue(`${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}${transaction.transactionID}`);
            const customUnitViolations = updatedViolations?.filter((v) => v.name === CONST.VIOLATIONS.CUSTOM_UNIT_OUT_OF_POLICY) ?? [];
            expect(customUnitViolations).toHaveLength(0);
        });

        it('should not change the rate when moving a distance expense with a valid rate to a workspace', async () => {
            const policyID = '103';
            const validRateID = 'already_valid_rate';
            const transaction = generateTransaction({
                reportID: FAKE_OLD_REPORT_ID,
                amount: -500,
                currency: 'USD',
                iouRequestType: CONST.IOU.REQUEST_TYPE.DISTANCE,
                comment: {
                    type: CONST.TRANSACTION.TYPE.CUSTOM_UNIT,
                    customUnit: {
                        name: CONST.CUSTOM_UNITS.NAME_DISTANCE,
                        customUnitRateID: validRateID,
                        distanceUnit: CONST.CUSTOM_UNITS.DISTANCE_UNIT_MILES,
                        quantity: 10,
                    },
                },
            });
            const oldIOUAction = createIOUAction(transaction);

            const newExpenseReport = {
                ...createExpenseReport(Number(FAKE_NEW_REPORT_ID)),
                reportID: FAKE_NEW_REPORT_ID,
                policyID,
                ownerAccountID: CURRENT_USER_ID,
                currency: 'USD',
            };
            const policy = {
                ...createRandomPolicy(Number(policyID), CONST.POLICY.TYPE.TEAM),
                id: policyID,
                outputCurrency: 'USD',
                customUnits: {
                    distanceUnit: {
                        attributes: {unit: CONST.CUSTOM_UNITS.DISTANCE_UNIT_MILES},
                        customUnitID: 'distanceUnit',
                        defaultCategory: '',
                        enabled: true,
                        name: CONST.CUSTOM_UNITS.NAME_DISTANCE,
                        rates: {
                            [validRateID]: {
                                currency: 'USD',
                                customUnitRateID: validRateID,
                                enabled: true,
                                name: 'Default Rate',
                                rate: 6550,
                            },
                        },
                    },
                },
            };

            await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}${transaction.transactionID}`, transaction);
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${FAKE_NEW_REPORT_ID}`, newExpenseReport);
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${FAKE_OLD_REPORT_ID}`, {[oldIOUAction.reportActionID]: oldIOUAction});

            const allTransactions = {
                [`${ONYXKEYS.COLLECTION.TRANSACTION}${transaction.transactionID}`]: transaction,
            };

            changeTransactionsReport({
                isVendorMatchingBetaEnabled: false,
                transactionIDs: [transaction.transactionID],
                isASAPSubmitBetaEnabled: false,
                accountID: CURRENT_USER_ID,
                email: 'test@example.com',
                currentUserPersonalDetails,
                newReport: newExpenseReport,
                policy,
                allTransactions,
                policyTagList: undefined,
                reports,
                transactionViolations: {},
                isTrackIntentUser: false,
                cardList: undefined,
            });
            await waitForBatchedUpdates();

            const updatedTransaction = await getOnyxValue(`${ONYXKEYS.COLLECTION.TRANSACTION}${transaction.transactionID}`);
            // Rate should remain unchanged since it was already valid
            expect(updatedTransaction?.comment?.customUnit?.customUnitRateID).toBe(validRateID);
        });

        describe('commuter exclusion of a distance expense moving to another workspace', () => {
            const SOURCE_POLICY_ID = '201';
            const DESTINATION_POLICY_ID = '202';
            const SOURCE_RATE_ID = 'source_rate';
            const DESTINATION_RATE_ID = 'destination_rate';
            const DESTINATION_RATE = 6550;
            const SOURCE_COMMUTER_EXCLUSION: TransactionCustomUnit = {
                customUnitRateID: SOURCE_RATE_ID,
                commuterExclusion: 2,
                reimbursableDistance: 8,
                commuterExclusionMethod: CONST.POLICY.COMMUTER_EXCLUSION_METHOD.FIXED_DISTANCE,
            };

            function buildDestinationPolicy(commuterExclusions?: Policy['commuterExclusions'], rateID = DESTINATION_RATE_ID, unit: Unit = CONST.CUSTOM_UNITS.DISTANCE_UNIT_MILES): Policy {
                return {
                    ...createRandomPolicy(Number(DESTINATION_POLICY_ID), CONST.POLICY.TYPE.TEAM),
                    id: DESTINATION_POLICY_ID,
                    outputCurrency: 'USD',
                    commuterExclusions,
                    customUnits: {
                        distanceUnit: {
                            attributes: {unit},
                            customUnitID: 'distanceUnit',
                            defaultCategory: '',
                            enabled: true,
                            name: CONST.CUSTOM_UNITS.NAME_DISTANCE,
                            rates: {
                                [rateID]: {
                                    currency: 'USD',
                                    customUnitRateID: rateID,
                                    enabled: true,
                                    name: 'Default Rate',
                                    rate: DESTINATION_RATE,
                                },
                            },
                        },
                    },
                };
            }

            // Moves a 10 mi map distance expense from a report on another workspace onto a report on the destination workspace
            async function moveDistanceExpense(customUnit: TransactionCustomUnit, destinationPolicy: Policy) {
                const transaction = generateTransaction({
                    reportID: FAKE_OLD_REPORT_ID,
                    amount: -500,
                    currency: 'USD',
                    iouRequestType: CONST.IOU.REQUEST_TYPE.DISTANCE_MAP,
                    comment: {
                        type: CONST.TRANSACTION.TYPE.CUSTOM_UNIT,
                        customUnit: {
                            name: CONST.CUSTOM_UNITS.NAME_DISTANCE,
                            distanceUnit: CONST.CUSTOM_UNITS.DISTANCE_UNIT_MILES,
                            quantity: 10,
                            ...customUnit,
                        },
                    },
                });
                const oldExpenseReport = {
                    ...createExpenseReport(Number(FAKE_OLD_REPORT_ID)),
                    reportID: FAKE_OLD_REPORT_ID,
                    policyID: SOURCE_POLICY_ID,
                    ownerAccountID: CURRENT_USER_ID,
                    currency: 'USD',
                };
                const newExpenseReport = {
                    ...createExpenseReport(Number(FAKE_NEW_REPORT_ID)),
                    reportID: FAKE_NEW_REPORT_ID,
                    policyID: DESTINATION_POLICY_ID,
                    ownerAccountID: CURRENT_USER_ID,
                    currency: 'USD',
                };
                const oldIOUAction = createIOUAction(transaction);

                await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}${transaction.transactionID}`, transaction);
                await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${FAKE_OLD_REPORT_ID}`, oldExpenseReport);
                await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${FAKE_NEW_REPORT_ID}`, newExpenseReport);
                await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${FAKE_OLD_REPORT_ID}`, {[oldIOUAction.reportActionID]: oldIOUAction});

                changeTransactionsReport({
                    isVendorMatchingBetaEnabled: false,
                    transactionIDs: [transaction.transactionID],
                    isASAPSubmitBetaEnabled: false,
                    accountID: CURRENT_USER_ID,
                    email: 'test@example.com',
                    currentUserPersonalDetails,
                    newReport: newExpenseReport,
                    policy: destinationPolicy,
                    allTransactions: {[`${ONYXKEYS.COLLECTION.TRANSACTION}${transaction.transactionID}`]: transaction},
                    policyTagList: undefined,
                    reports: {
                        ...reports,
                        [`${ONYXKEYS.COLLECTION.REPORT}${FAKE_OLD_REPORT_ID}`]: oldExpenseReport,
                        [`${ONYXKEYS.COLLECTION.REPORT}${FAKE_NEW_REPORT_ID}`]: newExpenseReport,
                    },
                    transactionViolations: {},
                    isTrackIntentUser: false,
                    cardList: undefined,
                });
                await waitForBatchedUpdates();

                return getOnyxValue(`${ONYXKEYS.COLLECTION.TRANSACTION}${transaction.transactionID}`);
            }

            function getExpectedAmount(miles: number) {
                return -DistanceRequestUtils.getDistanceRequestAmount(
                    DistanceRequestUtils.convertToDistanceInMeters(miles, CONST.CUSTOM_UNITS.DISTANCE_UNIT_MILES),
                    CONST.CUSTOM_UNITS.DISTANCE_UNIT_MILES,
                    DESTINATION_RATE,
                );
            }

            it('removes the exclusion and prices the full distance on a workspace without commuter exclusions', async () => {
                // Given a 10 mi expense that reimburses 8 mi under its workspace's 2 mi commuter exclusion
                // When it moves to a workspace without commuter exclusions
                const movedTransaction = await moveDistanceExpense(SOURCE_COMMUTER_EXCLUSION, buildDestinationPolicy());

                // Then the preview drops the exclusion and prices all 10 mi at the new workspace's rate, as the server does
                expect(movedTransaction?.comment?.customUnit?.customUnitRateID).toBe(DESTINATION_RATE_ID);
                expect(movedTransaction?.comment?.customUnit?.commuterExclusion).toBeUndefined();
                expect(movedTransaction?.comment?.customUnit?.reimbursableDistance).toBeUndefined();
                expect(movedTransaction?.comment?.customUnit?.commuterExclusionMethod).toBeUndefined();
                expect(movedTransaction?.modifiedAmount).toBe(getExpectedAmount(10));
            });

            it("applies the new workspace's fixed commuter exclusion", async () => {
                // Given a 10 mi expense without a commuter exclusion
                // When it moves to a workspace that excludes 3 mi of every trip
                const movedTransaction = await moveDistanceExpense(
                    {customUnitRateID: SOURCE_RATE_ID},
                    buildDestinationPolicy({
                        method: CONST.POLICY.COMMUTER_EXCLUSION_METHOD.FIXED_DISTANCE,
                        fixedDistance: 3,
                        fixedDistanceUnit: CONST.CUSTOM_UNITS.DISTANCE_UNIT_MILES,
                    }),
                );

                // Then the preview takes 3 mi out and prices the remaining 7 mi
                expect(movedTransaction?.comment?.customUnit?.commuterExclusion).toBe(3);
                expect(movedTransaction?.comment?.customUnit?.reimbursableDistance).toBe(7);
                expect(movedTransaction?.comment?.customUnit?.commuterExclusionMethod).toBe(CONST.POLICY.COMMUTER_EXCLUSION_METHOD.FIXED_DISTANCE);
                expect(movedTransaction?.modifiedAmount).toBe(getExpectedAmount(7));
            });

            it('keeps the saved exclusion on a workspace that excludes commutes by home and office', async () => {
                // Given a 10 mi expense that reimburses 8 mi under its workspace's 2 mi commuter exclusion
                // When it moves to a workspace that excludes commutes by home and office, which only the server can match
                const movedTransaction = await moveDistanceExpense(SOURCE_COMMUTER_EXCLUSION, buildDestinationPolicy({method: CONST.POLICY.COMMUTER_EXCLUSION_METHOD.HOME_AND_OFFICE}));

                // Then the preview keeps the saved exclusion and prices the 8 mi it leaves until the server responds
                expect(movedTransaction?.comment?.customUnit?.commuterExclusion).toBe(2);
                expect(movedTransaction?.comment?.customUnit?.reimbursableDistance).toBe(8);
                expect(movedTransaction?.modifiedAmount).toBe(getExpectedAmount(8));
            });

            it('converts the saved exclusion to the unit of a home and office workspace that measures kilometers', async () => {
                // Given a 10 mi expense that reimburses 8 mi under its workspace's 2 mi commuter exclusion
                // When it moves to a kilometer workspace that excludes commutes by home and office, which only the server can match
                const movedTransaction = await moveDistanceExpense(
                    SOURCE_COMMUTER_EXCLUSION,
                    buildDestinationPolicy({method: CONST.POLICY.COMMUTER_EXCLUSION_METHOD.HOME_AND_OFFICE}, DESTINATION_RATE_ID, CONST.CUSTOM_UNITS.DISTANCE_UNIT_KILOMETERS),
                );

                // Then the saved exclusion moves to kilometers with the trip, so the preview prices the same 8 mi in kilometers
                expect(movedTransaction?.comment?.customUnit).toMatchObject({
                    distanceUnit: CONST.CUSTOM_UNITS.DISTANCE_UNIT_KILOMETERS,
                    quantity: 16.09,
                    commuterExclusion: 3.22,
                    reimbursableDistance: 12.87,
                });
                expect(movedTransaction?.modifiedAmount).toBe(
                    -DistanceRequestUtils.getDistanceRequestAmount(
                        DistanceRequestUtils.convertToDistanceInMeters(12.87, CONST.CUSTOM_UNITS.DISTANCE_UNIT_KILOMETERS),
                        CONST.CUSTOM_UNITS.DISTANCE_UNIT_KILOMETERS,
                        DESTINATION_RATE,
                    ),
                );
            });

            it('reprices an expense whose rate the new workspace also has when the exclusion changes', async () => {
                // Given a 10 mi expense that reimburses 8 mi under its workspace's 2 mi commuter exclusion, on a rate the
                // destination workspace also has
                // When it moves to that workspace, which has no commuter exclusions
                const movedTransaction = await moveDistanceExpense({...SOURCE_COMMUTER_EXCLUSION, customUnitRateID: DESTINATION_RATE_ID}, buildDestinationPolicy());

                // Then the rate is kept, but the exclusion is removed and all 10 mi are priced
                expect(movedTransaction?.comment?.customUnit?.customUnitRateID).toBe(DESTINATION_RATE_ID);
                expect(movedTransaction?.comment?.customUnit?.commuterExclusion).toBeUndefined();
                expect(movedTransaction?.modifiedAmount).toBe(getExpectedAmount(10));
            });
        });

        describe('commuter exclusion of a distance expense leaving and returning to its workspace', () => {
            const POLICY_ID = '301';
            const RATE_ID = 'workspace_rate';
            const RATE = 6550;

            // A workspace that excludes 2 mi of every trip
            const policy: Policy = {
                ...createRandomPolicy(Number(POLICY_ID), CONST.POLICY.TYPE.TEAM),
                id: POLICY_ID,
                outputCurrency: 'USD',
                commuterExclusions: {
                    method: CONST.POLICY.COMMUTER_EXCLUSION_METHOD.FIXED_DISTANCE,
                    fixedDistance: 2,
                    fixedDistanceUnit: CONST.CUSTOM_UNITS.DISTANCE_UNIT_MILES,
                },
                customUnits: {
                    distanceUnit: {
                        attributes: {unit: CONST.CUSTOM_UNITS.DISTANCE_UNIT_MILES},
                        customUnitID: 'distanceUnit',
                        defaultCategory: '',
                        enabled: true,
                        name: CONST.CUSTOM_UNITS.NAME_DISTANCE,
                        rates: {
                            [RATE_ID]: {
                                currency: 'USD',
                                customUnitRateID: RATE_ID,
                                enabled: true,
                                name: 'Default Rate',
                                rate: RATE,
                            },
                        },
                    },
                },
            };

            function buildExpenseReport(reportID: string) {
                return {
                    ...createExpenseReport(Number(reportID)),
                    reportID,
                    policyID: POLICY_ID,
                    ownerAccountID: CURRENT_USER_ID,
                    currency: 'USD',
                };
            }

            // Moves a 10 mi map distance expense on the workspace's rate from `reportID` to `destinationReport`, or out of
            // its report when there is no destination. `hold` is the ID of the action that put the expense on hold.
            async function moveDistanceExpense(reportID: string, customUnit: TransactionCustomUnit, destinationReport?: Report, hold?: string) {
                const transaction = generateTransaction({
                    reportID,
                    amount: -500,
                    currency: 'USD',
                    iouRequestType: CONST.IOU.REQUEST_TYPE.DISTANCE_MAP,
                    comment: {
                        type: CONST.TRANSACTION.TYPE.CUSTOM_UNIT,
                        hold,
                        customUnit: {
                            name: CONST.CUSTOM_UNITS.NAME_DISTANCE,
                            distanceUnit: CONST.CUSTOM_UNITS.DISTANCE_UNIT_MILES,
                            quantity: 10,
                            customUnitRateID: RATE_ID,
                            ...customUnit,
                        },
                    },
                });
                const sourceReport = reportID === CONST.REPORT.UNREPORTED_REPORT_ID ? undefined : buildExpenseReport(reportID);

                await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}${transaction.transactionID}`, transaction);
                if (sourceReport) {
                    const oldIOUAction = createIOUAction(transaction);
                    await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${reportID}`, sourceReport);
                    await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${reportID}`, {[oldIOUAction.reportActionID]: oldIOUAction});
                }

                changeTransactionsReport({
                    isVendorMatchingBetaEnabled: false,
                    transactionIDs: [transaction.transactionID],
                    isASAPSubmitBetaEnabled: false,
                    accountID: CURRENT_USER_ID,
                    email: CURRENT_USER_EMAIL,
                    currentUserPersonalDetails,
                    newReport: destinationReport,
                    // Removing an expense from its report passes the personal policy, and the workspace only through policies
                    policy: destinationReport ? policy : undefined,
                    policies: {[`${ONYXKEYS.COLLECTION.POLICY}${POLICY_ID}`]: policy},
                    allTransactions: {[`${ONYXKEYS.COLLECTION.TRANSACTION}${transaction.transactionID}`]: transaction},
                    policyTagList: undefined,
                    reports: {
                        ...reports,
                        ...(sourceReport ? {[`${ONYXKEYS.COLLECTION.REPORT}${reportID}`]: sourceReport} : {}),
                        ...(destinationReport ? {[`${ONYXKEYS.COLLECTION.REPORT}${destinationReport.reportID}`]: destinationReport} : {}),
                    },
                    transactionViolations: {},
                    isTrackIntentUser: false,
                    cardList: undefined,
                });
                await waitForBatchedUpdates();

                return getOnyxValue(`${ONYXKEYS.COLLECTION.TRANSACTION}${transaction.transactionID}`);
            }

            function getExpectedAmount(miles: number) {
                return -DistanceRequestUtils.getDistanceRequestAmount(
                    DistanceRequestUtils.convertToDistanceInMeters(miles, CONST.CUSTOM_UNITS.DISTANCE_UNIT_MILES),
                    CONST.CUSTOM_UNITS.DISTANCE_UNIT_MILES,
                    RATE,
                );
            }

            it('removes the exclusion and prices the full distance when the expense leaves its report', async () => {
                // Given a 10 mi expense that reimburses 8 mi under its workspace's 2 mi commuter exclusion
                // When it is removed from its report
                const unreportedTransaction = await moveDistanceExpense(FAKE_OLD_REPORT_ID, {
                    commuterExclusion: 2,
                    reimbursableDistance: 8,
                    commuterExclusionMethod: CONST.POLICY.COMMUTER_EXCLUSION_METHOD.FIXED_DISTANCE,
                });

                // Then the exclusion, a setting of the workspace it left, is gone and all 10 mi are priced on its rate, as the server does
                expect(unreportedTransaction?.reportID).toBe(CONST.REPORT.UNREPORTED_REPORT_ID);
                expect(unreportedTransaction?.comment?.customUnit?.customUnitRateID).toBe(RATE_ID);
                expect(unreportedTransaction?.comment?.customUnit?.commuterExclusion).toBeUndefined();
                expect(unreportedTransaction?.comment?.customUnit?.reimbursableDistance).toBeUndefined();
                expect(unreportedTransaction?.comment?.customUnit?.commuterExclusionMethod).toBeUndefined();
                expect(unreportedTransaction?.modifiedAmount).toBe(getExpectedAmount(10));
            });

            it("converts a distance saved in another unit to the workspace's unit when the expense leaves its report", async () => {
                // Given a 10 km expense with a 2 km exclusion, saved before its workspace switched to miles
                // When it is removed from its report
                const unreportedTransaction = await moveDistanceExpense(FAKE_OLD_REPORT_ID, {
                    distanceUnit: CONST.CUSTOM_UNITS.DISTANCE_UNIT_KILOMETERS,
                    commuterExclusion: 2,
                    reimbursableDistance: 8,
                    commuterExclusionMethod: CONST.POLICY.COMMUTER_EXCLUSION_METHOD.FIXED_DISTANCE,
                });

                // Then its 10 km become the workspace's 6.21 mi, all priced on the workspace's per-mile rate, as the server does
                expect(unreportedTransaction?.comment?.customUnit?.distanceUnit).toBe(CONST.CUSTOM_UNITS.DISTANCE_UNIT_MILES);
                expect(unreportedTransaction?.comment?.customUnit?.quantity).toBe(6.21);
                expect(unreportedTransaction?.modifiedAmount).toBe(getExpectedAmount(6.21));
            });

            it('keeps the exclusion when the workspace the expense leaves no longer has its rate', async () => {
                // Given a 10 mi expense that reimburses 8 mi under its workspace's 2 mi commuter exclusion, on a rate the workspace has since deleted
                // When it is removed from its report
                const unreportedTransaction = await moveDistanceExpense(FAKE_OLD_REPORT_ID, {
                    customUnitRateID: 'deletedRate',
                    commuterExclusion: 2,
                    reimbursableDistance: 8,
                    commuterExclusionMethod: CONST.POLICY.COMMUTER_EXCLUSION_METHOD.FIXED_DISTANCE,
                });

                // Then without a rate to price its full distance it keeps its exclusion, as the server does
                expect(unreportedTransaction?.reportID).toBe(CONST.REPORT.UNREPORTED_REPORT_ID);
                expect(unreportedTransaction?.comment?.customUnit?.commuterExclusion).toBe(2);
                expect(unreportedTransaction?.comment?.customUnit?.reimbursableDistance).toBe(8);
                expect(unreportedTransaction?.comment?.customUnit?.commuterExclusionMethod).toBe(CONST.POLICY.COMMUTER_EXCLUSION_METHOD.FIXED_DISTANCE);
            });

            it('releases the hold of a held expense that leaves its report', async () => {
                // Given a held 10 mi expense that reimburses 8 mi under its workspace's 2 mi commuter exclusion
                // When it is removed from its report
                const unreportedTransaction = await moveDistanceExpense(
                    FAKE_OLD_REPORT_ID,
                    {commuterExclusion: 2, reimbursableDistance: 8, commuterExclusionMethod: CONST.POLICY.COMMUTER_EXCLUSION_METHOD.FIXED_DISTANCE},
                    undefined,
                    'holdReportActionID',
                );

                // Then it is no longer held, and all 10 mi are priced
                expect(unreportedTransaction?.comment?.hold).toBeUndefined();
                expect(unreportedTransaction?.modifiedAmount).toBe(getExpectedAmount(10));
            });

            it('keeps a home and office exclusion when the expense leaves its report', async () => {
                // Given a 10 mi expense that reimburses 8 mi under a home and office exclusion, which only the backend can measure again
                // When it is removed from its report
                const unreportedTransaction = await moveDistanceExpense(FAKE_OLD_REPORT_ID, {
                    commuterExclusion: 2,
                    reimbursableDistance: 8,
                    commuterExclusionMethod: CONST.POLICY.COMMUTER_EXCLUSION_METHOD.HOME_AND_OFFICE,
                });

                // Then it keeps the exclusion, as the server does
                expect(unreportedTransaction?.reportID).toBe(CONST.REPORT.UNREPORTED_REPORT_ID);
                expect(unreportedTransaction?.comment?.customUnit?.commuterExclusion).toBe(2);
                expect(unreportedTransaction?.comment?.customUnit?.reimbursableDistance).toBe(8);
                expect(unreportedTransaction?.comment?.customUnit?.commuterExclusionMethod).toBe(CONST.POLICY.COMMUTER_EXCLUSION_METHOD.HOME_AND_OFFICE);
            });

            it("applies the workspace's exclusion when an unreported expense returns to the workspace that has its rate", async () => {
                // Given an unreported 10 mi expense on the workspace's rate, which reimburses its full distance while unreported
                // When it is added to a report on that workspace
                const reportedTransaction = await moveDistanceExpense(CONST.REPORT.UNREPORTED_REPORT_ID, {}, buildExpenseReport(FAKE_NEW_REPORT_ID));

                // Then it keeps its rate, and the workspace's 2 mi exclusion leaves 8 mi to price
                expect(reportedTransaction?.comment?.customUnit?.customUnitRateID).toBe(RATE_ID);
                expect(reportedTransaction?.comment?.customUnit?.commuterExclusion).toBe(2);
                expect(reportedTransaction?.comment?.customUnit?.reimbursableDistance).toBe(8);
                expect(reportedTransaction?.comment?.customUnit?.commuterExclusionMethod).toBe(CONST.POLICY.COMMUTER_EXCLUSION_METHOD.FIXED_DISTANCE);
                expect(reportedTransaction?.modifiedAmount).toBe(getExpectedAmount(8));
            });
        });

        describe('distance rate selection on workspace changes', () => {
            const SOURCE_POLICY_ID = 'sourcePolicy';
            const DESTINATION_POLICY_ID = 'destinationPolicy';

            function createDistancePolicy(
                policyID: string,
                rates: Record<string, {rate: number; enabled?: boolean; endDate?: string}>,
                unit: Unit = CONST.CUSTOM_UNITS.DISTANCE_UNIT_MILES,
            ): Policy {
                return {
                    ...createRandomPolicy(1, CONST.POLICY.TYPE.TEAM),
                    id: policyID,
                    outputCurrency: 'USD',
                    customUnits: {
                        distanceUnit: {
                            attributes: {unit},
                            customUnitID: 'distanceUnit',
                            defaultCategory: '',
                            enabled: true,
                            name: CONST.CUSTOM_UNITS.NAME_DISTANCE,
                            rates: Object.fromEntries(
                                Object.entries(rates).map(([customUnitRateID, {rate, enabled = true, endDate}], index) => [
                                    customUnitRateID,
                                    {currency: 'USD', customUnitRateID, enabled, name: customUnitRateID, rate, index, endDate},
                                ]),
                            ),
                        },
                    },
                };
            }

            function createDistanceTransaction(reportID: string, customUnitRateID: string): Transaction {
                return generateTransaction({
                    reportID,
                    amount: -500,
                    currency: 'USD',
                    merchant: '10.00 mi @ $0.50 / mi',
                    iouRequestType: CONST.IOU.REQUEST_TYPE.DISTANCE,
                    comment: {
                        type: CONST.TRANSACTION.TYPE.CUSTOM_UNIT,
                        customUnit: {name: CONST.CUSTOM_UNITS.NAME_DISTANCE, customUnitRateID, distanceUnit: CONST.CUSTOM_UNITS.DISTANCE_UNIT_MILES, quantity: 10},
                    },
                });
            }

            async function moveDistanceExpense(transaction: Transaction, policies: Record<string, Policy>, sourcePolicyID?: string) {
                const mockAPIWrite = jest.spyOn(API, 'write');
                const destinationReport = {
                    ...createExpenseReport(Number(FAKE_NEW_REPORT_ID)),
                    reportID: FAKE_NEW_REPORT_ID,
                    policyID: DESTINATION_POLICY_ID,
                    ownerAccountID: CURRENT_USER_ID,
                    currency: 'USD',
                    stateNum: CONST.REPORT.STATE_NUM.SUBMITTED,
                    statusNum: CONST.REPORT.STATUS_NUM.SUBMITTED,
                };
                if (sourcePolicyID) {
                    await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${FAKE_OLD_REPORT_ID}`, {reportID: FAKE_OLD_REPORT_ID, policyID: sourcePolicyID, type: CONST.REPORT.TYPE.EXPENSE});
                }
                await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}${transaction.transactionID}`, transaction);
                await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${FAKE_NEW_REPORT_ID}`, destinationReport);
                await loadReports();

                changeTransactionsReport({
                    isVendorMatchingBetaEnabled: false,
                    transactionIDs: [transaction.transactionID],
                    isASAPSubmitBetaEnabled: false,
                    accountID: CURRENT_USER_ID,
                    email: CURRENT_USER_EMAIL,
                    currentUserPersonalDetails,
                    newReport: destinationReport,
                    policy: policies[DESTINATION_POLICY_ID],
                    policies: Object.fromEntries(Object.entries(policies).map(([id, policy]) => [`${ONYXKEYS.COLLECTION.POLICY}${id}`, policy])),
                    allTransactions: {[`${ONYXKEYS.COLLECTION.TRANSACTION}${transaction.transactionID}`]: transaction},
                    policyTagList: undefined,
                    reports,
                    transactionViolations: {},
                    isTrackIntentUser: false,
                    cardList: undefined,
                });
                await waitForBatchedUpdates();

                const [, params, data] = TestHelper.getRequiredWriteCall(mockAPIWrite.mock.calls, 0);
                if (!isChangeTransactionsReportParams(params)) {
                    throw new Error('Expected ChangeTransactionsReport params');
                }
                if (!isCapturedOnyxData(data)) {
                    throw new Error('Expected ChangeTransactionsReport Onyx data');
                }
                const threadData = readProperty(parseJSONRecord(params.transactionIDToReportActionAndThreadData, 'transaction threads'), transaction.transactionID);
                const actions = (data?.optimisticData ?? [])
                    .filter((update) => update.key.startsWith(ONYXKEYS.COLLECTION.REPORT_ACTIONS))
                    .flatMap((update) => {
                        const value: unknown = update.value;
                        return isRecord(value) ? Object.values(value) : [];
                    });
                const modifiedExpenseActions = actions.filter(
                    (action): action is ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.MODIFIED_EXPENSE> =>
                        isRecord(action) && action.actionName === CONST.REPORT.ACTIONS.TYPE.MODIFIED_EXPENSE,
                );
                const movedAction = actions.find((action) => isRecord(action) && action.reportActionID === readProperty(threadData, 'movedReportActionID'));
                mockAPIWrite.mockRestore();
                return {
                    threadData,
                    modifiedExpenseActions,
                    movedAction,
                    data,
                    transaction: await getOnyxValue(`${ONYXKEYS.COLLECTION.TRANSACTION}${transaction.transactionID}`),
                    violations: await getOnyxValue(`${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}${transaction.transactionID}`),
                };
            }

            it.each(['disabledRate', 'deletedRate'])('preserves an invalid %s when moving between reports on the same workspace', async (rateID) => {
                // Given a workspace expense with a disabled or deleted rate
                const transaction = createDistanceTransaction(FAKE_OLD_REPORT_ID, rateID);
                const policies = {[DESTINATION_POLICY_ID]: createDistancePolicy(DESTINATION_POLICY_ID, {defaultRate: {rate: 67}, disabledRate: {rate: 50, enabled: false}})};

                // When its report changes without changing workspace
                const result = await moveDistanceExpense(transaction, policies, DESTINATION_POLICY_ID);

                // Then the invalid rate and amount stay unchanged and the violation remains visible
                expect(result.transaction?.comment?.customUnit?.customUnitRateID).toBe(rateID);
                expect(result.transaction?.amount).toBe(-500);
                expect(result.violations?.some((violation) => violation.name === CONST.VIOLATIONS.CUSTOM_UNIT_OUT_OF_POLICY)).toBe(true);
                expect(result.modifiedExpenseActions).toHaveLength(0);
                expect(readProperty(result.threadData, 'modifiedExpenseReportActionID')).toBeUndefined();
            });

            it('preserves the disabled rate when an unreported expense returns to its workspace', async () => {
                // Given an unreported expense that still carries its original workspace rate
                const transaction = createDistanceTransaction(CONST.REPORT.UNREPORTED_REPORT_ID, 'disabledRate');
                const policies = {[DESTINATION_POLICY_ID]: createDistancePolicy(DESTINATION_POLICY_ID, {defaultRate: {rate: 67}, disabledRate: {rate: 50, enabled: false}})};

                // When it moves back to that workspace
                const result = await moveDistanceExpense(transaction, policies);

                // Then the disabled rate does not cause a workspace change or repricing
                expect(result.transaction?.comment?.customUnit?.customUnitRateID).toBe('disabledRate');
                expect(result.transaction?.amount).toBe(-500);
                expect(result.modifiedExpenseActions).toHaveLength(0);
            });

            it.each([FAKE_OLD_REPORT_ID, CONST.REPORT.UNREPORTED_REPORT_ID])('matches the source rate and preserves an edited amount when moving from report %s', async (reportID) => {
                // Given an expense with a disabled source rate and a manually overridden amount
                const transaction = {...createDistanceTransaction(reportID, 'sourceRate'), modifiedAmount: -900};
                const policies = {
                    [SOURCE_POLICY_ID]: createDistancePolicy(SOURCE_POLICY_ID, {sourceRate: {rate: 50, enabled: false}}),
                    [DESTINATION_POLICY_ID]: createDistancePolicy(DESTINATION_POLICY_ID, {defaultRate: {rate: 67}, matchingRate: {rate: 50}}),
                };

                // When another workspace has an eligible equivalent rate
                const result = await moveDistanceExpense(transaction, policies, reportID === FAKE_OLD_REPORT_ID ? SOURCE_POLICY_ID : undefined);

                // Then only the rate ID changes, not the expense's price or merchant
                expect(result.transaction?.comment?.customUnit?.customUnitRateID).toBe('matchingRate');
                expect(result.transaction?.modifiedAmount).toBe(-900);
                expect(result.transaction?.merchant).toBe(transaction.merchant);
                expect(result.transaction?.modifiedMerchant).toBeUndefined();
                expect(result.modifiedExpenseActions).toHaveLength(0);
            });

            it.each([
                {reportID: FAKE_OLD_REPORT_ID, destinationUnit: CONST.CUSTOM_UNITS.DISTANCE_UNIT_MILES, shouldMatch: true},
                {reportID: CONST.REPORT.UNREPORTED_REPORT_ID, destinationUnit: CONST.CUSTOM_UNITS.DISTANCE_UNIT_MILES, shouldMatch: true},
                {reportID: FAKE_OLD_REPORT_ID, destinationUnit: CONST.CUSTOM_UNITS.DISTANCE_UNIT_KILOMETERS, shouldMatch: false},
                {reportID: CONST.REPORT.UNREPORTED_REPORT_ID, destinationUnit: CONST.CUSTOM_UNITS.DISTANCE_UNIT_KILOMETERS, shouldMatch: false},
            ])('uses the stored expense unit when moving from report $reportID to $destinationUnit rates', async ({reportID, destinationUnit, shouldMatch}) => {
                // Given a miles expense whose source workspace has since switched to kilometers
                const transaction = {...createDistanceTransaction(reportID, 'sourceRate'), modifiedAmount: -900};
                const policies = {
                    [SOURCE_POLICY_ID]: createDistancePolicy(SOURCE_POLICY_ID, {sourceRate: {rate: 50, enabled: false}}, CONST.CUSTOM_UNITS.DISTANCE_UNIT_KILOMETERS),
                    [DESTINATION_POLICY_ID]: createDistancePolicy(DESTINATION_POLICY_ID, {defaultRate: {rate: 67}, sameValueRate: {rate: 50}}, destinationUnit),
                };

                // When moving to a workspace whose rate unit may match the expense but not the source workspace
                const result = await moveDistanceExpense(transaction, policies, reportID === FAKE_OLD_REPORT_ID ? SOURCE_POLICY_ID : undefined);

                // Then only a genuinely equivalent rate preserves the edited amount and avoids a rate-change message
                expect(result.transaction?.comment?.customUnit?.customUnitRateID).toBe(shouldMatch ? 'sameValueRate' : 'defaultRate');
                expect(result.transaction?.comment?.customUnit?.distanceUnit).toBe(destinationUnit);
                expect(result.transaction?.comment?.customUnit?.quantity).toBe(shouldMatch ? 10 : 16.09);
                expect(result.transaction?.modifiedAmount).toBe(shouldMatch ? -900 : -1078);
                expect(result.transaction?.merchant).toBe(transaction.merchant);
                if (shouldMatch) {
                    expect(result.transaction?.modifiedMerchant).toBeUndefined();
                } else {
                    expect(result.transaction?.modifiedMerchant).not.toBe(transaction.merchant);
                }
                expect(result.modifiedExpenseActions).toHaveLength(shouldMatch ? 0 : 1);
            });

            it('reprices a fallback and sends one Concierge action ordered after the move, with cleanup on success and failure', async () => {
                // Given an expense with no equivalent rate on the destination
                const transaction = createDistanceTransaction(FAKE_OLD_REPORT_ID, 'sourceRate');
                const policies = {
                    [SOURCE_POLICY_ID]: createDistancePolicy(SOURCE_POLICY_ID, {sourceRate: {rate: 50}}),
                    [DESTINATION_POLICY_ID]: createDistancePolicy(DESTINATION_POLICY_ID, {defaultRate: {rate: 67}}),
                };

                // When the expense changes workspace
                const result = await moveDistanceExpense(transaction, policies, SOURCE_POLICY_ID);

                // Then the optimistic message and the API share an ID so the server replaces the message
                expect(result.transaction?.modifiedAmount).toBe(-670);
                expect(result.modifiedExpenseActions).toHaveLength(1);
                const action = result.modifiedExpenseActions.at(0);
                if (!action) {
                    throw new Error('Expected a Concierge rate adjustment');
                }
                expect(action?.actorAccountID).toBe(CONST.ACCOUNT_ID.CONCIERGE);
                expect(getOriginalMessage(action)).toEqual(expect.objectContaining({oldAmount: 500, amount: 670, oldMerchant: transaction.merchant}));
                expect(readProperty(result.threadData, 'modifiedExpenseReportActionID')).toBe(action?.reportActionID);
                expect(action?.created).toBe(DateUtils.addMillisecondsFromDateTime(String(readProperty(result.movedAction, 'created')), 1));
                expect(result.data.successData).toEqual(expect.arrayContaining([expect.objectContaining({value: {[action.reportActionID]: {pendingAction: null}}})]));
                expect(result.data.failureData).toEqual(expect.arrayContaining([expect.objectContaining({value: {[action.reportActionID]: null}})]));
            });

            it.each([
                {endDate: '2026-03-14', shouldReprice: true},
                {endDate: '2026-03-15', shouldReprice: false},
            ])('distinguishes an expired fallback from an eligible match ending $endDate', async ({endDate, shouldReprice}) => {
                // Given an edited expense and an equivalent destination rate whose eligibility depends on the date
                const transaction = {...createDistanceTransaction(FAKE_OLD_REPORT_ID, 'sourceRate'), created: '2026-03-15', modifiedAmount: -900};
                const policies = {
                    [SOURCE_POLICY_ID]: createDistancePolicy(SOURCE_POLICY_ID, {sourceRate: {rate: 50}}),
                    [DESTINATION_POLICY_ID]: createDistancePolicy(DESTINATION_POLICY_ID, {destinationRate: {rate: 50, endDate}}),
                };

                // When the expense moves to the new workspace
                const result = await moveDistanceExpense(transaction, policies, SOURCE_POLICY_ID);

                // Then only a valid match preserves the override; expired fallback rates still reprice
                expect(result.transaction?.modifiedAmount).toBe(shouldReprice ? -500 : -900);
                expect(result.modifiedExpenseActions).toHaveLength(shouldReprice ? 1 : 0);
            });

            it('keeps the violation when the destination has no enabled rates', async () => {
                // Given a destination with only a disabled rate
                const transaction = createDistanceTransaction(FAKE_OLD_REPORT_ID, 'sourceRate');
                const policies = {[DESTINATION_POLICY_ID]: createDistancePolicy(DESTINATION_POLICY_ID, {disabledRate: {rate: 67, enabled: false}})};

                // When a distance expense moves there
                const result = await moveDistanceExpense(transaction, policies, SOURCE_POLICY_ID);

                // Then no rate can be selected and the user is still prompted to fix the violation
                expect(result.transaction?.comment?.customUnit?.customUnitRateID).toBe('sourceRate');
                expect(result.violations?.some((violation) => violation.name === CONST.VIOLATIONS.CUSTOM_UNIT_OUT_OF_POLICY)).toBe(true);
                expect(result.modifiedExpenseActions).toHaveLength(0);
            });
        });

        describe('when all matching items are selected (jsonQuery + hash)', () => {
            const FAKE_JSON_QUERY = 'type:expense status:all';
            const FAKE_HASH = 123456;

            it('sends the search jsonQuery and hash with an empty transaction list instead of the explicit transactions', async () => {
                const mockAPIWrite = jest.spyOn(require('@libs/API'), 'write').mockImplementation(() => Promise.resolve());

                const transaction = generateTransaction({reportID: FAKE_OLD_REPORT_ID});
                await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}${transaction.transactionID}`, transaction);
                const report = await getReportFromUseOnyx(FAKE_NEW_REPORT_ID);
                const allTransactions = {
                    [`${ONYXKEYS.COLLECTION.TRANSACTION}${transaction.transactionID}`]: transaction,
                };

                changeTransactionsReport({
                    isVendorMatchingBetaEnabled: false,
                    transactionIDs: [transaction.transactionID],
                    isASAPSubmitBetaEnabled: false,
                    accountID: CURRENT_USER_ID,
                    email: 'test@example.com',
                    currentUserPersonalDetails,
                    newReport: report,
                    policy: undefined,
                    allTransactions,
                    policyTagList: undefined,
                    transactionViolations: {},
                    reports: undefined,
                    isTrackIntentUser: false,
                    jsonQuery: FAKE_JSON_QUERY,
                    hash: FAKE_HASH,
                    cardList: undefined,
                });
                await waitForBatchedUpdates();

                expect(mockAPIWrite).toHaveBeenCalled();

                const parameters = mockAPIWrite.mock.calls.at(0)?.[1];

                expect(parameters).toEqual(
                    expect.objectContaining({
                        reportID: FAKE_NEW_REPORT_ID,
                        // The list stays empty so the backend moves every matching expense from the query
                        transactionList: '',
                        jsonQuery: FAKE_JSON_QUERY,
                        hash: FAKE_HASH,
                    }),
                );

                // The loaded transaction's optimistic action and thread IDs go out so the backend reuses them
                const transactionData = parseJSONRecord(readProperty(parameters, 'transactionIDToReportActionAndThreadData'));
                expect(hasDefinedProperty(transactionData, transaction.transactionID)).toBe(true);

                mockAPIWrite.mockRestore();
            });

            it('falls back to the unreported report ID when removing all matching expenses from a report', async () => {
                const mockAPIWrite = jest.spyOn(require('@libs/API'), 'write').mockImplementation(() => Promise.resolve());

                const transaction = generateTransaction({reportID: FAKE_OLD_REPORT_ID});
                await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}${transaction.transactionID}`, transaction);
                const allTransactions = {
                    [`${ONYXKEYS.COLLECTION.TRANSACTION}${transaction.transactionID}`]: transaction,
                };

                changeTransactionsReport({
                    isVendorMatchingBetaEnabled: false,
                    transactionIDs: [transaction.transactionID],
                    isASAPSubmitBetaEnabled: false,
                    accountID: CURRENT_USER_ID,
                    email: 'test@example.com',
                    currentUserPersonalDetails,
                    newReport: undefined,
                    policy: undefined,
                    allTransactions,
                    policyTagList: undefined,
                    transactionViolations: {},
                    reports: undefined,
                    isTrackIntentUser: false,
                    jsonQuery: FAKE_JSON_QUERY,
                    hash: FAKE_HASH,
                    cardList: undefined,
                });
                await waitForBatchedUpdates();

                expect(mockAPIWrite).toHaveBeenCalled();

                const parameters = mockAPIWrite.mock.calls.at(0)?.[1];

                expect(parameters).toEqual(
                    expect.objectContaining({
                        reportID: CONST.REPORT.UNREPORTED_REPORT_ID,
                        transactionList: '',
                        jsonQuery: FAKE_JSON_QUERY,
                        hash: FAKE_HASH,
                    }),
                );

                mockAPIWrite.mockRestore();
            });

            it('optimistically flags the destination report as pending and clears it after the request succeeds', async () => {
                const destinationReport = {
                    ...createRandomReport(7, undefined),
                    ownerAccountID: CURRENT_USER_ID,
                    type: CONST.REPORT.TYPE.EXPENSE,
                };
                const destinationReportKey = `${ONYXKEYS.COLLECTION.REPORT}${destinationReport.reportID}` as const;

                mockFetch.pause();
                try {
                    await Onyx.merge(destinationReportKey, destinationReport);

                    changeTransactionsReport({
                        isVendorMatchingBetaEnabled: false,
                        transactionIDs: [],
                        isASAPSubmitBetaEnabled: false,
                        accountID: CURRENT_USER_ID,
                        email: 'test@example.com',
                        currentUserPersonalDetails,
                        newReport: destinationReport,
                        policy: undefined,
                        allTransactions: {},
                        policyTagList: undefined,
                        transactionViolations: {},
                        reports: undefined,
                        isTrackIntentUser: false,
                        jsonQuery: FAKE_JSON_QUERY,
                        hash: FAKE_HASH,
                        cardList: undefined,
                    });
                    await waitForBatchedUpdates();

                    // The destination stays pending while the request is in flight
                    const pendingReport = await getOnyxValue(destinationReportKey);
                    expect(pendingReport?.pendingFields?.reportID).toBe(CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE);
                } finally {
                    await mockFetch.resume();
                }
                await waitForBatchedUpdates();

                // The pending flag clears once the request resolves
                const resolvedReport = await getOnyxValue(destinationReportKey);
                expect(resolvedReport?.pendingFields?.reportID).toBeFalsy();
            });

            it('optimistically moves the loaded transactions so their rows leave the list before the server answers', async () => {
                const transaction = generateTransaction({reportID: FAKE_OLD_REPORT_ID});
                const transactionKey = `${ONYXKEYS.COLLECTION.TRANSACTION}${transaction.transactionID}` as const;
                await Onyx.merge(transactionKey, transaction);
                const report = await getReportFromUseOnyx(FAKE_NEW_REPORT_ID);
                const allTransactions = {[transactionKey]: transaction};

                // Pause the request instead of mocking API.write so the optimistic data really reaches Onyx
                mockFetch.pause();
                try {
                    changeTransactionsReport({
                        isVendorMatchingBetaEnabled: false,
                        transactionIDs: [transaction.transactionID],
                        isASAPSubmitBetaEnabled: false,
                        accountID: CURRENT_USER_ID,
                        email: 'test@example.com',
                        currentUserPersonalDetails,
                        newReport: report,
                        policy: undefined,
                        allTransactions,
                        policyTagList: undefined,
                        transactionViolations: {},
                        reports: undefined,
                        isTrackIntentUser: false,
                        jsonQuery: FAKE_JSON_QUERY,
                        hash: FAKE_HASH,
                        cardList: undefined,
                    });
                    await waitForBatchedUpdates();

                    // The all-matching move applies the same optimistic update as a per-page move
                    const movedTransaction = await getOnyxValue(transactionKey);
                    expect(movedTransaction?.reportID).toBe(FAKE_NEW_REPORT_ID);
                } finally {
                    await mockFetch.resume();
                }
            });

            it('uses the normal explicit-transaction path when a hash is passed without a jsonQuery', async () => {
                const mockAPIWrite = jest.spyOn(require('@libs/API'), 'write').mockImplementation(() => Promise.resolve());

                const transaction = generateTransaction({reportID: FAKE_OLD_REPORT_ID});
                await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}${transaction.transactionID}`, transaction);
                const report = await getReportFromUseOnyx(FAKE_NEW_REPORT_ID);
                const allTransactions = {
                    [`${ONYXKEYS.COLLECTION.TRANSACTION}${transaction.transactionID}`]: transaction,
                };

                changeTransactionsReport({
                    isVendorMatchingBetaEnabled: false,
                    transactionIDs: [transaction.transactionID],
                    isASAPSubmitBetaEnabled: false,
                    accountID: CURRENT_USER_ID,
                    email: 'test@example.com',
                    currentUserPersonalDetails,
                    newReport: report,
                    policy: undefined,
                    allTransactions,
                    policyTagList: undefined,
                    transactionViolations: {},
                    reports: undefined,
                    isTrackIntentUser: false,
                    jsonQuery: undefined,
                    hash: FAKE_HASH,
                    cardList: undefined,
                });
                await waitForBatchedUpdates();

                expect(mockAPIWrite).toHaveBeenCalled();

                const parameters = mockAPIWrite.mock.calls.at(0)?.[1];

                // Without a jsonQuery the explicit list goes out and no all-matching params leak through
                expect(parameters).toEqual(
                    expect.objectContaining({
                        transactionList: transaction.transactionID,
                    }),
                );
                expect(parameters).not.toHaveProperty('jsonQuery');
                expect(parameters).not.toHaveProperty('hash');

                mockAPIWrite.mockRestore();
            });
        });

        it('should not create MOVED_TRANSACTION action when moving expenses into a Draft report', async () => {
            const mockAPIWrite = jest.spyOn(API, 'write').mockImplementation(() => Promise.resolve());

            const submittedReport = {
                ...createRandomReport(10, undefined),
                stateNum: CONST.REPORT.STATE_NUM.SUBMITTED,
                statusNum: CONST.REPORT.STATUS_NUM.SUBMITTED,
                currency: CONST.CURRENCY.USD,
            };
            const transaction = generateTransaction({reportID: submittedReport.reportID});
            const oldIOUAction = createIOUAction(transaction);

            await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}${transaction.transactionID}`, transaction);
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${submittedReport.reportID}`, submittedReport);
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${submittedReport.reportID}`, {[oldIOUAction.reportActionID]: oldIOUAction});

            // FAKE_NEW_REPORT_ID is an open (draft) report, which the backend never creates the moved message on
            const report = await getReportFromUseOnyx(FAKE_NEW_REPORT_ID);
            const allTransactions = {
                [`${ONYXKEYS.COLLECTION.TRANSACTION}${transaction.transactionID}`]: transaction,
            };

            changeTransactionsReport({
                isVendorMatchingBetaEnabled: false,
                transactionIDs: [transaction.transactionID],
                isASAPSubmitBetaEnabled: false,
                accountID: CURRENT_USER_ID,
                email: 'test@example.com',
                currentUserPersonalDetails,
                newReport: report,
                policy: undefined,
                allTransactions,
                policyTagList: undefined,
                transactionViolations: {},
                reports: {[`${ONYXKEYS.COLLECTION.REPORT}${submittedReport.reportID}`]: submittedReport},
                isTrackIntentUser: false,
                cardList: undefined,
            });
            await waitForBatchedUpdates();

            expect(mockAPIWrite).toHaveBeenCalled();

            const parameters = mockAPIWrite.mock.calls.at(0)?.[1];
            const transactionData = parseJSONRecord(readProperty(parameters, 'transactionIDToReportActionAndThreadData'));

            expect(hasDefinedProperty(transactionData[transaction.transactionID], 'movedReportActionID')).toBe(false);

            mockAPIWrite.mockRestore();
        });

        it('should create MOVED_TRANSACTION action when moving expenses into a non-Draft report', async () => {
            const mockAPIWrite = jest.spyOn(API, 'write').mockImplementation(() => Promise.resolve());

            const draftReport = {
                ...createRandomReport(11, undefined),
                stateNum: CONST.REPORT.STATE_NUM.OPEN,
                statusNum: CONST.REPORT.STATUS_NUM.OPEN,
                currency: CONST.CURRENCY.USD,
            };
            const submittedDestinationReport = {
                ...createRandomReport(12, undefined),
                stateNum: CONST.REPORT.STATE_NUM.SUBMITTED,
                statusNum: CONST.REPORT.STATUS_NUM.SUBMITTED,
                currency: CONST.CURRENCY.USD,
            };
            const transaction = generateTransaction({reportID: draftReport.reportID});
            const oldIOUAction = createIOUAction(transaction);

            await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}${transaction.transactionID}`, transaction);
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${draftReport.reportID}`, draftReport);
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${submittedDestinationReport.reportID}`, submittedDestinationReport);
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${draftReport.reportID}`, {[oldIOUAction.reportActionID]: oldIOUAction});

            const report = await getReportFromUseOnyx(submittedDestinationReport.reportID);
            const allTransactions = {
                [`${ONYXKEYS.COLLECTION.TRANSACTION}${transaction.transactionID}`]: transaction,
            };

            changeTransactionsReport({
                isVendorMatchingBetaEnabled: false,
                transactionIDs: [transaction.transactionID],
                isASAPSubmitBetaEnabled: false,
                accountID: CURRENT_USER_ID,
                email: 'test@example.com',
                currentUserPersonalDetails,
                newReport: report,
                policy: undefined,
                allTransactions,
                policyTagList: undefined,
                transactionViolations: {},
                reports: {
                    [`${ONYXKEYS.COLLECTION.REPORT}${draftReport.reportID}`]: draftReport,
                    [`${ONYXKEYS.COLLECTION.REPORT}${submittedDestinationReport.reportID}`]: submittedDestinationReport,
                },
                isTrackIntentUser: false,
                cardList: undefined,
            });
            await waitForBatchedUpdates();

            expect(mockAPIWrite).toHaveBeenCalled();

            const parameters = mockAPIWrite.mock.calls.at(0)?.[1];
            const transactionData = parseJSONRecord(readProperty(parameters, 'transactionIDToReportActionAndThreadData'));

            expect(hasDefinedProperty(transactionData[transaction.transactionID], 'movedReportActionID')).toBe(true);

            mockAPIWrite.mockRestore();
        });
    });
    /* eslint-enable rulesdir/no-multiple-api-calls */

    describe('getAllNonDeletedTransactions', () => {
        it('returns the transaction when it has a pending delete action and is offline', () => {
            const transaction = generateTransaction({
                reportID: '1',
            });
            const IOUAction: OnyxEntry<ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.IOU>> = {
                reportActionID: rand64(),
                reportID: FAKE_OLD_REPORT_ID,
                actionName: CONST.REPORT.ACTIONS.TYPE.IOU,
                actorAccountID: CURRENT_USER_ID,
                created: DateUtils.getDBTime(),
                originalMessage: {
                    IOUTransactionID: transaction.transactionID,
                    amount: transaction.amount,
                    currency: transaction.currency,
                    type: CONST.IOU.REPORT_ACTION_TYPE.CREATE,
                },
                pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE,
            };
            const result = getAllNonDeletedTransactions({[transaction.transactionID]: transaction}, [IOUAction], true);
            expect(result.at(0)).toEqual(transaction);
        });
    });

    describe('saveWaypoint', () => {
        it('should save a waypoint with lat/lng and not YOUR_LOCATION_TEXT', async () => {
            const transactionID = 'txn1';
            const index = '0';
            const waypoint: RecentWaypoint = {
                address: '123 Main St',
                lat: 10,
                lng: 20,
            };
            const recentWaypointsList: RecentWaypoint[] = [];
            saveWaypoint({transactionID, index, waypoint, isDraft: false, recentWaypointsList});
            await waitForBatchedUpdates();

            const transaction = await OnyxUtils.get(`${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}`);
            const updatedRecentWaypoints = await OnyxUtils.get(ONYXKEYS.NVP_RECENT_WAYPOINTS);

            expect(transaction?.comment?.waypoints?.[`waypoint${index}`]).toEqual(waypoint);
            expect(updatedRecentWaypoints?.[0]?.address).toBe('123 Main St');
        });

        it('should not save waypoint if address is YOUR_LOCATION_TEXT', async () => {
            const transactionID = 'txn3';
            const index = '2';
            const waypoint: RecentWaypoint = {
                address: CONST.YOUR_LOCATION_TEXT,
                lat: 1,
                lng: 2,
            };
            const recentWaypointsList: RecentWaypoint[] = [];
            saveWaypoint({transactionID, index, waypoint, isDraft: false, recentWaypointsList});
            await waitForBatchedUpdates();

            const updatedRecentWaypoints = await OnyxUtils.get(ONYXKEYS.NVP_RECENT_WAYPOINTS);
            expect(updatedRecentWaypoints?.length ?? 0).toBe(0);
        });

        it('should reset amount for draft transactions', async () => {
            const transactionID = 'txn4';
            const index = '0';
            const waypoint: RecentWaypoint = {
                address: 'Draft Waypoint',
                lat: 5,
                lng: 6,
            };
            const recentWaypointsList: RecentWaypoint[] = [];
            saveWaypoint({transactionID, index, waypoint, isDraft: true, recentWaypointsList});
            await waitForBatchedUpdates();

            const transaction = await OnyxUtils.get(`${ONYXKEYS.COLLECTION.TRANSACTION_DRAFT}${transactionID}`);
            expect(transaction?.amount).toBe(CONST.IOU.DEFAULT_AMOUNT);
        });

        it('should clear errorFields and routes', async () => {
            const transactionID = 'txn5';
            const index = '0';
            const waypoint: RecentWaypoint = {
                address: 'Clear Error',
                lat: 7,
                lng: 8,
            };
            const recentWaypointsList: RecentWaypoint[] = [];
            // Ensure there is an existing transaction with errorFields and routes
            const existingTransaction = generateTransaction({transactionID, reportID: '1'});
            // Add errorFields and routes so saveWaypoint can clear them
            // Populate with realistic non-null values
            existingTransaction.errorFields = {route: {some: 'value'}};
            existingTransaction.routes = {
                route0: {
                    distance: 123,
                    geometry: {
                        coordinates: [
                            [0, 0],
                            [1, 1],
                        ],
                    },
                },
            };
            await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}`, existingTransaction);
            saveWaypoint({transactionID, index, waypoint, isDraft: false, recentWaypointsList});
            await waitForBatchedUpdates();

            const transaction = await OnyxUtils.get(`${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}`);
            expect(transaction?.errorFields?.route ?? null).toBeNull();
            expect(transaction?.routes?.route0?.distance ?? null).toBeNull();
            expect(transaction?.routes?.route0?.geometry?.coordinates ?? null).toBeNull();
        });

        it('should clear the commuter exclusion preview, which was decided for the trip being replaced', async () => {
            const transactionID = 'txn-commuter-preview';
            const index = '0';
            const waypoint: RecentWaypoint = {
                address: 'Clear Commuter Preview',
                lat: 11,
                lng: 12,
            };
            const existingTransaction = generateTransaction({transactionID, reportID: '1'});
            existingTransaction.commuterExclusionPreview = {policyID: 'policy1', hasExclusion: true, isWholeTripExcluded: true, commuteDistanceMeters: 0};
            await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}`, existingTransaction);

            saveWaypoint({transactionID, index, waypoint, isDraft: false, recentWaypointsList: []});
            await waitForBatchedUpdates();

            const transaction = await OnyxUtils.get(`${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}`);
            expect(transaction?.commuterExclusionPreview ?? null).toBeNull();
        });

        it('should clear the selected route key so it does not point at a route that no longer exists', async () => {
            const transactionID = 'txn6';
            const index = '0';
            const waypoint: RecentWaypoint = {
                address: 'Clear Selected Route',
                lat: 9,
                lng: 10,
            };
            const existingTransaction = generateTransaction({transactionID, reportID: '1'});
            existingTransaction.comment = {
                ...existingTransaction.comment,
                selectedRouteKey: 'route1',
                customUnit: {...existingTransaction.comment?.customUnit, routeDistanceMeters: 200},
            };
            existingTransaction.routes = {
                route0: {distance: 100, geometry: {coordinates: [[0, 0]]}},
                route1: {distance: 200, geometry: {coordinates: [[1, 1]]}},
            };
            await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}`, existingTransaction);

            saveWaypoint({transactionID, index, waypoint, isDraft: false, recentWaypointsList: []});
            await waitForBatchedUpdates();

            const transaction = await OnyxUtils.get(`${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}`);
            expect(transaction?.comment?.selectedRouteKey ?? null).toBeNull();

            // The route distance belongs to the old waypoints, so it must not survive to be distance-matched
            // against the refetched routes — otherwise the selection would jump to a route the user never picked.
            expect(transaction?.comment?.customUnit?.routeDistanceMeters ?? null).toBeNull();
            expect(
                TransactionUtils.getSelectedRouteKey({
                    ...existingTransaction,
                    comment: transaction?.comment,
                    routes: {route0: {distance: 500, geometry: {coordinates: [[0, 0]]}}, route1: {distance: 200, geometry: {coordinates: [[1, 1]]}}},
                }),
            ).toBe(CONST.TRANSACTION.DEFAULT_ROUTE_KEY);
        });

        it('should clear isReusedRoute so route fetching can run again', async () => {
            const transactionID = 'txn-reuse-save';
            const index = '2';
            const waypoint: RecentWaypoint = {
                address: 'New Waypoint',
                lat: 10,
                lng: 20,
            };
            const existingTransaction = generateTransaction({transactionID, reportID: '1'});
            existingTransaction.isReusedRoute = true;
            await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION_DRAFT}${transactionID}`, existingTransaction);

            saveWaypoint({transactionID, index, waypoint, isDraft: true, recentWaypointsList: []});
            await waitForBatchedUpdates();

            const transaction = await OnyxUtils.get(`${ONYXKEYS.COLLECTION.TRANSACTION_DRAFT}${transactionID}`);
            expect(transaction?.isReusedRoute ?? null).toBeNull();
        });
    });

    describe('removeWaypoint', () => {
        it('should clear the selected route key when the removed waypoint invalidates the route', async () => {
            const transactionID = 'txn7';
            const existingTransaction = generateTransaction({transactionID, reportID: '1'});
            existingTransaction.comment = {
                ...existingTransaction.comment,
                selectedRouteKey: 'route1',
                customUnit: {...existingTransaction.comment?.customUnit, routeDistanceMeters: 200},
                waypoints: {
                    waypoint0: {address: 'A', lat: 1, lng: 1},
                    waypoint1: {address: 'B', lat: 2, lng: 2},
                    waypoint2: {address: 'C', lat: 3, lng: 3},
                },
            };
            existingTransaction.routes = {
                route0: {distance: 100, geometry: {coordinates: [[0, 0]]}},
                route1: {distance: 200, geometry: {coordinates: [[1, 1]]}},
            };
            await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}`, existingTransaction);

            await removeWaypoint(existingTransaction, '1');
            await waitForBatchedUpdates();

            const transaction = await OnyxUtils.get(`${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}`);
            expect(transaction?.comment?.selectedRouteKey ?? null).toBeNull();
            expect(transaction?.comment?.customUnit?.routeDistanceMeters ?? null).toBeNull();
        });

        it('should clear isReusedRoute so route fetching can run again', async () => {
            const transactionID = 'txn-reuse-remove';
            const existingTransaction = generateTransaction({transactionID, reportID: '1'});
            existingTransaction.isReusedRoute = true;
            existingTransaction.comment = {
                ...existingTransaction.comment,
                waypoints: {
                    waypoint0: {address: 'A', lat: 1, lng: 1},
                    waypoint1: {address: 'B', lat: 2, lng: 2},
                    waypoint2: {address: 'C', lat: 3, lng: 3},
                },
            };
            await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION_DRAFT}${transactionID}`, existingTransaction);

            await removeWaypoint(existingTransaction, '1', true);
            await waitForBatchedUpdates();

            const transaction = await OnyxUtils.get(`${ONYXKEYS.COLLECTION.TRANSACTION_DRAFT}${transactionID}`);
            expect(transaction?.isReusedRoute ?? null).toBeNull();
        });
    });

    describe('updateWaypoints', () => {
        it('should clear extra existing waypoints when new waypoints are fewer', async () => {
            const transactionID = 'txn-update-waypoints-fewer';
            const existingTransaction = generateTransaction({transactionID, reportID: '1'});
            existingTransaction.comment = {
                ...existingTransaction.comment,
                waypoints: {
                    waypoint0: {address: 'A', lat: 1, lng: 1},
                    waypoint1: {address: 'B', lat: 2, lng: 2},
                    waypoint2: {address: 'C', lat: 3, lng: 3},
                },
            };
            await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION_DRAFT}${transactionID}`, existingTransaction);

            const newWaypoints: WaypointCollection = {
                waypoint0: {address: 'X', lat: 10, lng: 20},
                waypoint1: {address: 'Y', lat: 30, lng: 40},
            };

            await updateWaypoints(transactionID, newWaypoints, CONST.TRANSACTION.STATE.DRAFT, existingTransaction.comment?.waypoints);
            await waitForBatchedUpdates();

            const transaction = await OnyxUtils.get(`${ONYXKEYS.COLLECTION.TRANSACTION_DRAFT}${transactionID}`);
            expect(Object.keys(transaction?.comment?.waypoints ?? {})).toEqual(['waypoint0', 'waypoint1']);
            expect(transaction?.comment?.waypoints?.waypoint2).toBeUndefined();
        });

        it('should clear isReusedRoute so route fetching can run again', async () => {
            const transactionID = 'txn-update-waypoints-reused';
            const existingTransaction = generateTransaction({transactionID, reportID: '1'});
            existingTransaction.isReusedRoute = true;
            await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION_DRAFT}${transactionID}`, existingTransaction);

            const newWaypoints: WaypointCollection = {
                waypoint0: {address: 'X', lat: 10, lng: 20},
                waypoint1: {address: 'Y', lat: 30, lng: 40},
            };

            await updateWaypoints(transactionID, newWaypoints, CONST.TRANSACTION.STATE.DRAFT);
            await waitForBatchedUpdates();

            const transaction = await OnyxUtils.get(`${ONYXKEYS.COLLECTION.TRANSACTION_DRAFT}${transactionID}`);
            expect(transaction?.isReusedRoute ?? null).toBeNull();
        });
    });

    describe('selectReusableRoute', () => {
        it('keeps the route alternative the reused route was taken with', async () => {
            // Given a prior trip of 3.5 that took the longer of two route alternatives
            const transactionID = 'txn-select-reusable-route';
            await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION_DRAFT}${transactionID}`, generateTransaction({transactionID, reportID: '1'}));
            const route: ReusableDistanceRoute = {
                transactionID: 'source-transaction',
                inserted: '2026-10-01 12:00:00',
                distance: 3.5,
                routeDistanceMeters: 200,
                waypoints: {
                    waypoint0: {address: 'A', lat: 1, lng: 1},
                    waypoint1: {address: 'B', lat: 2, lng: 2},
                },
            };

            // When the trip is reused
            await selectReusableRoute(transactionID, route);
            await waitForBatchedUpdates();

            // Then the draft keeps the trip's distance without routing its waypoints again
            const transaction = await OnyxUtils.get(`${ONYXKEYS.COLLECTION.TRANSACTION_DRAFT}${transactionID}`);
            expect(transaction?.isReusedRoute).toBe(true);
            expect(transaction?.comment?.customUnit?.quantity).toBe(3.5);

            // And the new expense is sent with the trip's route alternative
            expect(TransactionUtils.getSelectedRouteDistance(transaction)).toBe(200);
        });

        it('converts routeDistanceMeters into the destination distanceUnit', async () => {
            // Given a prior trip of 22.8 km (22800 meters)
            const transactionID = 'txn-select-reusable-route-converted';
            await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION_DRAFT}${transactionID}`, generateTransaction({transactionID, reportID: '1'}));
            const route: ReusableDistanceRoute = {
                transactionID: 'source-transaction',
                inserted: '2026-10-01 12:00:00',
                distance: 22.8,
                routeDistanceMeters: 22800,
                waypoints: {
                    waypoint0: {address: 'A', lat: 1, lng: 1},
                    waypoint1: {address: 'B', lat: 2, lng: 2},
                },
            };

            // When the trip is reused in a workspace using miles
            await selectReusableRoute(transactionID, route, undefined, CONST.CUSTOM_UNITS.DISTANCE_UNIT_MILES);
            await waitForBatchedUpdates();

            // Then the draft converts the trip's route distance in meters to the destination unit
            const transaction = await OnyxUtils.get(`${ONYXKEYS.COLLECTION.TRANSACTION_DRAFT}${transactionID}`);
            expect(transaction?.isReusedRoute).toBe(true);
            expect(transaction?.comment?.customUnit?.quantity).toBe(14.17);
            expect(transaction?.comment?.customUnit?.distanceUnit).toBe(CONST.CUSTOM_UNITS.DISTANCE_UNIT_MILES);
            expect(transaction?.comment?.customUnit?.routeDistanceMeters).toBe(22800);
        });
    });

    describe('setSelectedRoute', () => {
        const ROUTE0_DISTANCE_METERS = 16093.44; // 10 mi
        const ROUTE1_DISTANCE_METERS = 32186.88; // 20 mi

        function buildRoutedTransaction(transactionID: string, distanceUnit?: Unit) {
            const transaction = generateTransaction({transactionID, reportID: '1'});
            transaction.comment = {
                ...transaction.comment,
                selectedRouteKey: CONST.TRANSACTION.DEFAULT_ROUTE_KEY,
                customUnit: {
                    ...transaction.comment?.customUnit,
                    quantity: 10,
                    routeDistanceMeters: ROUTE0_DISTANCE_METERS,
                    ...(distanceUnit ? {distanceUnit} : {}),
                },
            };
            transaction.routes = {
                route0: {distance: ROUTE0_DISTANCE_METERS, geometry: {coordinates: [[0, 0]]}},
                route1: {distance: ROUTE1_DISTANCE_METERS, geometry: {coordinates: [[1, 1]]}},
            };
            return transaction;
        }

        it.each([
            [CONST.TRANSACTION.STATE.CURRENT, ONYXKEYS.COLLECTION.TRANSACTION],
            [CONST.TRANSACTION.STATE.DRAFT, ONYXKEYS.COLLECTION.TRANSACTION_DRAFT],
            [CONST.TRANSACTION.STATE.SPLIT_DRAFT, ONYXKEYS.COLLECTION.SPLIT_TRANSACTION_DRAFT],
        ] as const)('writes the quantity of the newly selected route to the %s transaction', async (transactionState, keyPrefix) => {
            const transactionID = `selectedRoute_${transactionState}`;
            const existingTransaction = buildRoutedTransaction(transactionID);
            await Onyx.merge(`${keyPrefix}${transactionID}`, existingTransaction);

            await setSelectedRoute(transactionID, CONST.TRANSACTION.ALTERNATE_ROUTE_KEY, ROUTE1_DISTANCE_METERS, CONST.CUSTOM_UNITS.DISTANCE_UNIT_MILES, transactionState);
            await waitForBatchedUpdates();

            const transaction = await OnyxUtils.get(`${keyPrefix}${transactionID}`);
            expect(transaction?.comment?.selectedRouteKey).toBe(CONST.TRANSACTION.ALTERNATE_ROUTE_KEY);
            expect(transaction?.comment?.customUnit?.quantity).toBe(20);
            expect(transaction?.comment?.customUnit?.routeDistanceMeters).toBe(ROUTE1_DISTANCE_METERS);
        });

        it('makes the displayed distance follow the newly selected route instead of the stale quantity', async () => {
            const transactionID = 'selectedRoute_distance';
            const existingTransaction = buildRoutedTransaction(transactionID);
            await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}`, existingTransaction);

            await setSelectedRoute(transactionID, CONST.TRANSACTION.ALTERNATE_ROUTE_KEY, ROUTE1_DISTANCE_METERS, CONST.CUSTOM_UNITS.DISTANCE_UNIT_MILES);
            await waitForBatchedUpdates();

            const transaction = await OnyxUtils.get(`${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}`);
            expect(TransactionUtils.getDistanceInMeters(transaction, CONST.CUSTOM_UNITS.DISTANCE_UNIT_MILES)).toBeCloseTo(ROUTE1_DISTANCE_METERS, 1);

            expect(TransactionUtils.hasManualDistanceOverride(transaction)).toBe(false);
        });

        it('overwrites a manually typed distance override', async () => {
            const transactionID = 'selectedRoute_override';
            const existingTransaction = buildRoutedTransaction(transactionID);
            existingTransaction.comment = {...existingTransaction.comment, customUnit: {...existingTransaction.comment?.customUnit, quantity: 999}};
            await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}`, existingTransaction);

            await setSelectedRoute(transactionID, CONST.TRANSACTION.ALTERNATE_ROUTE_KEY, ROUTE1_DISTANCE_METERS, CONST.CUSTOM_UNITS.DISTANCE_UNIT_MILES);
            await waitForBatchedUpdates();

            const transaction = await OnyxUtils.get(`${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}`);
            expect(transaction?.comment?.customUnit?.quantity).toBe(20);
        });

        it("converts using the transaction's own distance unit", async () => {
            const transactionID = 'selectedRoute_km';
            const existingTransaction = buildRoutedTransaction(transactionID, CONST.CUSTOM_UNITS.DISTANCE_UNIT_KILOMETERS);
            await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}`, existingTransaction);

            await setSelectedRoute(transactionID, CONST.TRANSACTION.ALTERNATE_ROUTE_KEY, ROUTE1_DISTANCE_METERS, CONST.CUSTOM_UNITS.DISTANCE_UNIT_KILOMETERS);
            await waitForBatchedUpdates();

            const transaction = await OnyxUtils.get(`${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}`);
            expect(transaction?.comment?.customUnit?.quantity).toBe(32.19);
        });

        it('only writes the selected route key when the route has no distance', async () => {
            const transactionID = 'selectedRoute_noDistance';
            const existingTransaction = buildRoutedTransaction(transactionID);
            await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}`, existingTransaction);

            await setSelectedRoute(transactionID, CONST.TRANSACTION.ALTERNATE_ROUTE_KEY, undefined, CONST.CUSTOM_UNITS.DISTANCE_UNIT_MILES);
            await waitForBatchedUpdates();

            const transaction = await OnyxUtils.get(`${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}`);
            expect(transaction?.comment?.selectedRouteKey).toBe(CONST.TRANSACTION.ALTERNATE_ROUTE_KEY);
            expect(transaction?.comment?.customUnit?.quantity).toBe(10);
            expect(transaction?.comment?.customUnit?.routeDistanceMeters).toBe(ROUTE0_DISTANCE_METERS);
        });

        it('only writes the selected route key when the distance unit is unknown', async () => {
            const transactionID = 'selectedRoute_noUnit';
            const existingTransaction = buildRoutedTransaction(transactionID);
            await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}`, existingTransaction);

            await setSelectedRoute(transactionID, CONST.TRANSACTION.ALTERNATE_ROUTE_KEY, ROUTE1_DISTANCE_METERS, undefined);
            await waitForBatchedUpdates();

            const transaction = await OnyxUtils.get(`${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}`);
            expect(transaction?.comment?.selectedRouteKey).toBe(CONST.TRANSACTION.ALTERNATE_ROUTE_KEY);
            expect(transaction?.comment?.customUnit?.quantity).toBe(10);
        });
    });

    describe('sanitizeWaypointsForAPI', () => {
        it('should only include allowed fields (name, address, lat, lng)', () => {
            // Given waypoints with extra fields that should be stripped out
            const waypointsWithExtraFields = {
                waypoint0: {
                    name: 'Start Location',
                    address: '123 Main St',
                    lat: 40.7128,
                    lng: -74.006,
                    city: 'New York',
                    state: 'NY',
                    zipCode: '10001',
                    country: 'US',
                    street: '123 Main St',
                    street2: 'Apt 4B',
                    keyForList: 'unique-key-1',
                    pendingAction: 'add',
                    extraField: 'should be removed',
                },
                waypoint1: {
                    address: '456 Oak Ave',
                    lat: 40.7589,
                    lng: -73.9851,
                    city: 'New York',
                    state: 'NY',
                    zipCode: '10002',
                    keyForList: 'unique-key-2',
                    anotherExtraField: 'should also be removed',
                },
            };

            // When sanitizing the waypoints
            // Test intentionally passes extra fields not in WaypointCollection to verify they are stripped
            const sanitizedWaypoints = sanitizeWaypointsForAPI(waypointsWithExtraFields);

            // Then only allowed fields should remain
            expect(sanitizedWaypoints.waypoint0).toEqual({
                name: 'Start Location',
                address: '123 Main St',
                lat: 40.7128,
                lng: -74.006,
            });

            // waypoint1 has no name field, so it should not be included
            expect(sanitizedWaypoints.waypoint1).toEqual({
                address: '456 Oak Ave',
                lat: 40.7589,
                lng: -73.9851,
            });
        });

        it('should handle waypoints with only some allowed fields', () => {
            // Given waypoints with only address
            const waypointsWithPartialFields = {
                waypoint0: {
                    address: 'Partial Address Only',
                },
            };

            // When sanitizing the waypoints
            // Test uses a partial waypoint object to verify sanitization handles missing fields
            const sanitizedWaypoints = sanitizeWaypointsForAPI(waypointsWithPartialFields);

            // Then only the address should be present
            expect(sanitizedWaypoints.waypoint0).toEqual({
                address: 'Partial Address Only',
            });
        });

        it('should handle empty waypoints', () => {
            // Given empty waypoints
            const emptyWaypoints = {};

            // When sanitizing the waypoints
            const sanitizedWaypoints = sanitizeWaypointsForAPI(emptyWaypoints);

            // Then the result should also be empty
            expect(sanitizedWaypoints).toEqual({});
        });

        it('should skip null waypoint entries without crashing', () => {
            // Given waypoints where some entries are null (can happen during rollback of failed distance edits)
            const waypointsWithNulls = {
                waypoint0: {
                    address: '123 Main St',
                    lat: 40.7128,
                    lng: -74.006,
                },
                waypoint1: null,
                waypoint2: {
                    address: '789 Pine Rd',
                    lat: 40.73,
                    lng: -73.99,
                },
            };

            // When sanitizing the waypoints
            // Null entries can occur at runtime even though WaypointCollection type doesn't include null
            // @ts-expect-error -- rollback data can contain null waypoint entries even though the production collection type excludes null.
            const sanitizedWaypoints = sanitizeWaypointsForAPI(waypointsWithNulls);

            // Then null entries should be dropped and valid entries sanitized
            expect(sanitizedWaypoints).toEqual({
                waypoint0: {
                    address: '123 Main St',
                    lat: 40.7128,
                    lng: -74.006,
                },
                waypoint2: {
                    address: '789 Pine Rd',
                    lat: 40.73,
                    lng: -73.99,
                },
            });
            expect(sanitizedWaypoints.waypoint1).toBeUndefined();
        });
    });

    describe('markAsCash', () => {
        it('should optimistically remove RTER violation and add dismissed violation report action', async () => {
            // Given a transaction with an RTER violation
            const transactionID = 'transaction123';
            const transactionThreadReportID = 'threadReport456';
            const mockViolations: TransactionViolation[] = [
                {name: CONST.VIOLATIONS.RTER, type: 'warning'},
                {name: CONST.VIOLATIONS.MISSING_CATEGORY, type: 'violation'},
            ];

            mockFetch.pause();

            await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}${transactionID}`, mockViolations);
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${transactionThreadReportID}`, {});

            // When markAsCash is called
            markAsCash(transactionID, transactionThreadReportID, mockViolations);
            await waitForBatchedUpdates();

            // Then the RTER violation should be removed optimistically
            const optimisticViolations = await OnyxUtils.get(`${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}${transactionID}`);

            expect(optimisticViolations).toEqual([{name: CONST.VIOLATIONS.MISSING_CATEGORY, type: 'violation'}]);

            // And a dismissed violation report action should be added
            const reportActions = await OnyxUtils.get(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${transactionThreadReportID}`);

            const reportActionValues = Object.values(reportActions ?? {});
            expect(reportActionValues.length).toBe(1);
            expect(reportActionValues.at(0)?.actionName).toBe(CONST.REPORT.ACTIONS.TYPE.DISMISSED_VIOLATION);

            // After API call succeeds, the optimistic updates should persist
            await mockFetch.resume();
            await waitForBatchedUpdates();

            const finalViolations = await OnyxUtils.get(`${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}${transactionID}`);
            expect(finalViolations).toEqual([{name: CONST.VIOLATIONS.MISSING_CATEGORY, type: 'violation'}]);

            const finalReportActions = await OnyxUtils.get(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${transactionThreadReportID}`);
            const finalReportActionValues = Object.values(finalReportActions ?? {});
            expect(finalReportActionValues.length).toBe(1);
            expect(finalReportActionValues.at(0)?.actionName).toBe(CONST.REPORT.ACTIONS.TYPE.DISMISSED_VIOLATION);
        });

        it('should restore RTER violation and remove report action when API fails', async () => {
            // Given a transaction with an RTER violation
            const transactionID = 'transaction123';
            const transactionThreadReportID = 'threadReport456';
            const mockViolations: TransactionViolation[] = [{name: CONST.VIOLATIONS.RTER, type: 'warning'}];

            mockFetch.pause();

            await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}${transactionID}`, mockViolations);
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${transactionThreadReportID}`, {});

            mockFetch.fail();

            // When markAsCash is called and API fails
            markAsCash(transactionID, transactionThreadReportID, mockViolations);
            await waitForBatchedUpdates();

            await mockFetch.resume();
            await waitForBatchedUpdates();

            // Then the RTER violation should be restored to original state
            const failureViolations = await OnyxUtils.get(`${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}${transactionID}`);

            expect(failureViolations).toEqual(mockViolations);

            // And the dismissed violation report action should be removed
            const reportActions = await OnyxUtils.get(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${transactionThreadReportID}`);

            expect(Object.keys(reportActions ?? {}).length).toBe(0);
        });

        it('should handle empty transaction violations array', async () => {
            // Given a transaction with no violations
            const transactionID = 'transaction123';
            const transactionThreadReportID = 'threadReport456';
            const mockViolations: TransactionViolation[] = [];

            mockFetch.pause();

            await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}${transactionID}`, mockViolations);
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${transactionThreadReportID}`, {});

            // When markAsCash is called with empty violations array
            markAsCash(transactionID, transactionThreadReportID, mockViolations);
            await waitForBatchedUpdates();

            // Then the violations should remain empty after filtering out RTER
            const optimisticViolations = await OnyxUtils.get(`${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}${transactionID}`);

            expect(optimisticViolations).toEqual([]);

            await mockFetch.resume();
        });

        it('should work with data from useOnyx hook', async () => {
            // Given a transaction with an RTER violation loaded via useOnyx
            const transactionID = 'transaction123';
            const transactionThreadReportID = 'threadReport456';
            const mockViolations: TransactionViolation[] = [
                {name: CONST.VIOLATIONS.RTER, type: 'warning'},
                {name: CONST.VIOLATIONS.MISSING_CATEGORY, type: 'violation'},
            ];

            mockFetch.pause();

            await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}${transactionID}`, mockViolations);
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${transactionThreadReportID}`, {});

            const {result} = renderHook(() => useOnyx(`${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}${transactionID}`));

            await waitFor(() => {
                expect(result.current[0]).toBeDefined();
            });

            // When markAsCash is called with data from useOnyx hook
            await act(async () => {
                markAsCash(transactionID, transactionThreadReportID, result.current[0] ?? []);
                await waitForBatchedUpdates();
            });

            // Then the RTER violation should be removed optimistically
            await waitFor(() => {
                expect(result.current[0]).toEqual([{name: CONST.VIOLATIONS.MISSING_CATEGORY, type: 'violation'}]);
            });

            // And a dismissed violation report action should be added
            const reportActions = await OnyxUtils.get(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${transactionThreadReportID}`);

            const reportActionValues = Object.values(reportActions ?? {});
            expect(reportActionValues.length).toBe(1);
            expect(reportActionValues.at(0)?.actionName).toBe(CONST.REPORT.ACTIONS.TYPE.DISMISSED_VIOLATION);

            await mockFetch.resume();
        });
    });

    describe('getDuplicateTransactionDetails', () => {
        const TRANSACTION_ID = 'duplicateTransaction';
        const LOADING_KEY = `${ONYXKEYS.COLLECTION.RAM_ONLY_IS_LOADING_DUPLICATE_TRANSACTION_DETAILS}${TRANSACTION_ID}` as const;
        const TIMEOUT_MS = 10 * 1000;

        afterEach(async () => {
            jest.useRealTimers();
            setForceOffline(false);
            mockFetch.resume?.();
            await waitForBatchedUpdates();
        });

        it('sets the loading flag while the request is in flight and clears it when the request finishes', async () => {
            // Given a request that hasn't been answered yet
            mockFetch.pause?.();

            // When the duplicate details are requested
            getDuplicateTransactionDetails(TRANSACTION_ID);
            await waitForBatchedUpdates();

            // Then the flag is set, so the review page can show a loader instead of a partial list
            expect(await getOnyxValue(LOADING_KEY)).toBe(true);

            // When the server answers
            await mockFetch.resume?.();
            await waitForBatchedUpdates();

            // Then the flag is cleared, so the review page renders the duplicates
            expect(await getOnyxValue(LOADING_KEY)).toBe(false);
        });

        it('clears the loading flag after the timeout when the request never finishes', async () => {
            // Given a request that never gets an answer, which is what a read that throws looks like to the flag
            jest.useFakeTimers({doNotFake: ['setImmediate', 'nextTick', 'queueMicrotask']});
            mockFetch.pause?.();

            // When the duplicate details are requested and the timeout hasn't passed
            getDuplicateTransactionDetails(TRANSACTION_ID);
            await jest.advanceTimersByTimeAsync(TIMEOUT_MS - 1);

            // Then the flag is still set
            expect(await getOnyxValue(LOADING_KEY)).toBe(true);

            // When the timeout passes
            await jest.advanceTimersByTimeAsync(1);

            // Then the flag is cleared, so the user isn't stuck on the loader
            expect(await getOnyxValue(LOADING_KEY)).toBe(false);
        });

        it('does not set the loading flag offline', async () => {
            // Given the user is offline, where a read applies none of its Onyx data
            setForceOffline(true);

            // When the duplicate details are requested
            getDuplicateTransactionDetails(TRANSACTION_ID);
            await waitForBatchedUpdates();

            // Then the flag is never set, so it can't be left stuck on with nothing to clear it
            expect(await getOnyxValue(LOADING_KEY)).toBeUndefined();
        });

        it('does nothing without a transaction ID', async () => {
            // Given no transaction to look up
            const fetchCallCount = mockFetch.mock.calls.length;

            // When the duplicate details are requested
            getDuplicateTransactionDetails(undefined);
            await waitForBatchedUpdates();

            // Then no request is sent
            expect(mockFetch.mock.calls.length).toBe(fetchCallCount);
        });
    });

    describe('dismissDuplicateTransactionViolation', () => {
        it('should optimistically remove DUPLICATED_TRANSACTION violation and add dismissed violation report action', async () => {
            const transactionID = 'dismissTxn1';
            const threadReportID = 'threadDismiss1';
            const mockViolations: TransactionViolation[] = [
                {name: CONST.VIOLATIONS.DUPLICATED_TRANSACTION, type: 'warning'},
                {name: CONST.VIOLATIONS.MISSING_CATEGORY, type: 'violation'},
            ];

            mockFetch.pause();

            // Put violations into Onyx so module-level Onyx.connect in Transaction.ts picks them up
            await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}${transactionID}`, mockViolations);

            // Prepare a transaction and its IOU action so getIOUActionForReportID finds a childReportID
            const transaction = generateTransaction({transactionID, reportID: FAKE_OLD_REPORT_ID});
            const iouAction = {
                reportActionID: rand64(),
                reportID: FAKE_OLD_REPORT_ID,
                actionName: CONST.REPORT.ACTIONS.TYPE.IOU,
                childReportID: threadReportID,
                actorAccountID: CURRENT_USER_ID,
                created: DateUtils.getDBTime(),
                originalMessage: {
                    IOUTransactionID: transactionID,
                    amount: transaction.amount,
                    currency: transaction.currency,
                    type: CONST.IOU.REPORT_ACTION_TYPE.CREATE,
                },
            };
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${FAKE_OLD_REPORT_ID}`, {[iouAction.reportActionID]: iouAction});
            // Ensure transaction exists in the passed allTransactions mapping
            const allTransactions = {[`${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}`]: transaction};

            // Ensure the child report actions collection exists
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${threadReportID}`, {});

            // Call the function
            dismissDuplicateTransactionViolation({
                transactionIDs: [transactionID],
                dismissedPersonalDetails: {login: 'tester@example.com', accountID: CURRENT_USER_ID},
                expenseReport: newReport,
                policy: undefined,
                isASAPSubmitBetaEnabled: false,
                allTransactions,
                currentTransactionViolations: [{transactionID, violations: mockViolations}],
                isTrackIntentUser: false,
                personalDetailsByLogins: CURRENT_USER_PERSONAL_DETAILS_BY_LOGINS,
                rules: undefined,
            });
            await waitForBatchedUpdates();

            const optimisticViolations = await OnyxUtils.get(`${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}${transactionID}`);
            expect(optimisticViolations).toEqual([{name: CONST.VIOLATIONS.MISSING_CATEGORY, type: 'violation'}]);

            const reportActions = await OnyxUtils.get(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${threadReportID}`);
            const reportActionValues = Object.values(reportActions ?? {});
            expect(reportActionValues.length).toBe(1);
            expect(reportActionValues.at(0)?.actionName).toBe(CONST.REPORT.ACTIONS.TYPE.DISMISSED_VIOLATION);

            // Let the mocked API resolve and ensure optimistic state behaves as implementation expects:
            // The implementation clears the optimistic dismissed-violation report action on success to avoid duplicates,
            // so after the API resolves the report action should be removed while the filtered violations persist.
            await mockFetch.resume();
            await waitForBatchedUpdates();

            const finalViolations = await OnyxUtils.get(`${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}${transactionID}`);
            expect(finalViolations).toEqual([{name: CONST.VIOLATIONS.MISSING_CATEGORY, type: 'violation'}]);

            const finalReportActions = await OnyxUtils.get(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${threadReportID}`);
            const finalReportActionValues = Object.values(finalReportActions ?? {});
            // The optimistic dismissed violation report action is removed on successful API response to avoid duplicates
            expect(finalReportActionValues.length).toBe(0);
        });

        it('should restore DUPLICATED_TRANSACTION violation and remove report action when API fails', async () => {
            const transactionID = 'dismissTxn2';
            const threadReportID = 'threadDismiss2';
            const mockViolations: TransactionViolation[] = [{name: CONST.VIOLATIONS.DUPLICATED_TRANSACTION, type: 'warning'}];

            mockFetch.pause();

            await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}${transactionID}`, mockViolations);

            const transaction = generateTransaction({transactionID, reportID: FAKE_OLD_REPORT_ID});
            const iouAction = {
                reportActionID: rand64(),
                reportID: FAKE_OLD_REPORT_ID,
                actionName: CONST.REPORT.ACTIONS.TYPE.IOU,
                childReportID: threadReportID,
                actorAccountID: CURRENT_USER_ID,
                created: DateUtils.getDBTime(),
                originalMessage: {
                    IOUTransactionID: transactionID,
                    amount: transaction.amount,
                    currency: transaction.currency,
                    type: CONST.IOU.REPORT_ACTION_TYPE.CREATE,
                },
            };
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${FAKE_OLD_REPORT_ID}`, {[iouAction.reportActionID]: iouAction});
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${threadReportID}`, {});
            const allTransactions = {[`${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}`]: transaction};

            // Make the API fail
            mockFetch.fail();

            dismissDuplicateTransactionViolation({
                transactionIDs: [transactionID],
                dismissedPersonalDetails: {login: 'tester@example.com', accountID: CURRENT_USER_ID},
                expenseReport: newReport,
                policy: undefined,
                isASAPSubmitBetaEnabled: false,
                allTransactions,
                currentTransactionViolations: [{transactionID, violations: mockViolations}],
                isTrackIntentUser: false,
                personalDetailsByLogins: CURRENT_USER_PERSONAL_DETAILS_BY_LOGINS,
                rules: undefined,
            });
            await waitForBatchedUpdates();

            // Resume (the mock is set to fail) and wait for failure handling
            await mockFetch.resume();
            await waitForBatchedUpdates();

            const failureViolations = await OnyxUtils.get(`${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}${transactionID}`);
            expect(failureViolations).toEqual(mockViolations);

            const reportActions = await OnyxUtils.get(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${threadReportID}`);
            expect(Object.keys(reportActions ?? {}).length).toBe(0);
        });

        it('should preserve an existing hold when optimistic dismissal is built from a stale transaction snapshot', async () => {
            const transactionID = 'dismissTxnHold';
            const threadReportID = 'threadDismissHold';
            const transactionKey = `${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}` as const;
            const testerEmail = 'tester@example.com';
            const mockViolations: TransactionViolation[] = [{name: CONST.VIOLATIONS.DUPLICATED_TRANSACTION, type: 'warning'}];

            mockFetch.pause();

            await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}${transactionID}`, mockViolations);

            const transactionInOnyx = generateTransaction({
                transactionID,
                reportID: FAKE_OLD_REPORT_ID,
                comment: {
                    hold: 'holdReportActionID',
                    dismissedViolations: {
                        [CONST.VIOLATIONS.SMARTSCAN_FAILED]: {
                            owner: 123,
                        },
                    },
                },
            });
            await Onyx.merge(transactionKey, transactionInOnyx);

            const staleTransaction = {
                ...transactionInOnyx,
                comment: {
                    dismissedViolations: {
                        [CONST.VIOLATIONS.SMARTSCAN_FAILED]: {
                            owner: 123,
                        },
                    },
                    hold: undefined,
                },
            } as Transaction;

            const iouAction = {
                reportActionID: rand64(),
                reportID: FAKE_OLD_REPORT_ID,
                actionName: CONST.REPORT.ACTIONS.TYPE.IOU,
                childReportID: threadReportID,
                actorAccountID: CURRENT_USER_ID,
                created: DateUtils.getDBTime(),
                originalMessage: {
                    IOUTransactionID: transactionID,
                    amount: transactionInOnyx.amount,
                    currency: transactionInOnyx.currency,
                    type: CONST.IOU.REPORT_ACTION_TYPE.CREATE,
                },
            };
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${FAKE_OLD_REPORT_ID}`, {[iouAction.reportActionID]: iouAction});
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${threadReportID}`, {});

            mockFetch.fail();

            dismissDuplicateTransactionViolation({
                transactionIDs: [transactionID],
                dismissedPersonalDetails: {login: testerEmail, accountID: CURRENT_USER_ID},
                expenseReport: newReport,
                policy: undefined,
                isASAPSubmitBetaEnabled: false,
                allTransactions: {[transactionKey]: staleTransaction},
                currentTransactionViolations: [{transactionID, violations: mockViolations}],
                isTrackIntentUser: false,
                personalDetailsByLogins: CURRENT_USER_PERSONAL_DETAILS_BY_LOGINS,
                rules: undefined,
            });
            await waitForBatchedUpdates();

            const optimisticTransaction = await getOnyxValue(transactionKey);
            const duplicateDismissals = optimisticTransaction?.comment?.dismissedViolations?.[CONST.VIOLATIONS.DUPLICATED_TRANSACTION];
            expect(optimisticTransaction?.comment?.hold).toBe('holdReportActionID');
            expect(optimisticTransaction?.comment?.dismissedViolations?.[CONST.VIOLATIONS.SMARTSCAN_FAILED]).toEqual({owner: 123});
            expect(duplicateDismissals?.[testerEmail]).toEqual(expect.any(Number));

            await mockFetch.resume();
            await waitForBatchedUpdates();

            const revertedTransaction = await getOnyxValue(transactionKey);
            expect(revertedTransaction?.comment?.hold).toBe('holdReportActionID');
            expect(revertedTransaction?.comment?.dismissedViolations?.[CONST.VIOLATIONS.SMARTSCAN_FAILED]).toEqual({owner: 123});
            expect(revertedTransaction?.comment?.dismissedViolations?.[CONST.VIOLATIONS.DUPLICATED_TRANSACTION]).toBeUndefined();
        });

        it('should not modify Onyx data when tag list does not exist at given index (empty violations array)', async () => {
            const transactionID = 'dismissTxn3';
            const threadReportID = 'threadDismiss3';
            const mockViolations: TransactionViolation[] = [];

            mockFetch.pause();

            await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}${transactionID}`, mockViolations);
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${threadReportID}`, {});

            const transaction = generateTransaction({transactionID, reportID: FAKE_OLD_REPORT_ID});
            const allTransactions = {[`${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}`]: transaction};

            dismissDuplicateTransactionViolation({
                transactionIDs: [transactionID],
                dismissedPersonalDetails: {login: 'tester@example.com', accountID: CURRENT_USER_ID},
                expenseReport: newReport,
                policy: undefined,
                isASAPSubmitBetaEnabled: false,
                allTransactions,
                isTrackIntentUser: false,
                personalDetailsByLogins: CURRENT_USER_PERSONAL_DETAILS_BY_LOGINS,
                rules: undefined,
            });
            await waitForBatchedUpdates();

            const optimisticViolations = await OnyxUtils.get(`${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}${transactionID}`);
            expect(optimisticViolations).toEqual([]);

            await mockFetch.resume();
        });

        it('should only mark the transactions that have the DUPLICATED_TRANSACTION violation as dismissed', async () => {
            // Given a duplicate review of two transactions where only the draft one has the violation, as happens when the other one is on a paid report
            const flaggedTransactionID = 'dismissTxnFlagged';
            const unflaggedTransactionID = 'dismissTxnUnflagged';
            const flaggedTransactionKey = `${ONYXKEYS.COLLECTION.TRANSACTION}${flaggedTransactionID}` as const;
            const unflaggedTransactionKey = `${ONYXKEYS.COLLECTION.TRANSACTION}${unflaggedTransactionID}` as const;
            const testerEmail = 'tester@example.com';
            const duplicateViolations: TransactionViolation[] = [{name: CONST.VIOLATIONS.DUPLICATED_TRANSACTION, type: 'warning'}];
            const flaggedTransaction = generateTransaction({transactionID: flaggedTransactionID, reportID: FAKE_OLD_REPORT_ID});
            const unflaggedTransaction = generateTransaction({transactionID: unflaggedTransactionID, reportID: FAKE_NEW_REPORT_ID});

            mockFetch.pause();
            await Onyx.merge(flaggedTransactionKey, flaggedTransaction);
            await Onyx.merge(unflaggedTransactionKey, unflaggedTransaction);
            await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}${flaggedTransactionID}`, duplicateViolations);

            // When the user keeps all of them
            dismissDuplicateTransactionViolation({
                transactionIDs: [flaggedTransactionID, unflaggedTransactionID],
                dismissedPersonalDetails: {login: testerEmail, accountID: CURRENT_USER_ID},
                expenseReport: newReport,
                policy: undefined,
                isASAPSubmitBetaEnabled: false,
                allTransactions: {[flaggedTransactionKey]: flaggedTransaction, [unflaggedTransactionKey]: unflaggedTransaction},
                currentTransactionViolations: [
                    {transactionID: flaggedTransactionID, violations: duplicateViolations},
                    {transactionID: unflaggedTransactionID, violations: []},
                ],
                isTrackIntentUser: false,
                personalDetailsByLogins: CURRENT_USER_PERSONAL_DETAILS_BY_LOGINS,
                rules: undefined,
            });
            await waitForBatchedUpdates();

            // Then only the flagged transaction gets the dismissal, because a dismissal left on the other one would hide a violation the server raises on it later
            const optimisticFlaggedTransaction = await getOnyxValue(flaggedTransactionKey);
            const optimisticUnflaggedTransaction = await getOnyxValue(unflaggedTransactionKey);
            expect(optimisticFlaggedTransaction?.comment?.dismissedViolations?.[CONST.VIOLATIONS.DUPLICATED_TRANSACTION]?.[testerEmail]).toEqual(expect.any(Number));
            expect(optimisticUnflaggedTransaction?.comment?.dismissedViolations?.[CONST.VIOLATIONS.DUPLICATED_TRANSACTION]).toBeUndefined();

            await mockFetch.resume();
        });

        it('should only add the dismissed violation report action to the transactions that have the DUPLICATED_TRANSACTION violation', async () => {
            // Given a duplicate review of two transactions with their own threads, where only one of them has the violation
            const flaggedTransactionID = 'dismissActionTxnFlagged';
            const unflaggedTransactionID = 'dismissActionTxnUnflagged';
            const flaggedThreadReportID = 'threadDismissFlagged';
            const unflaggedThreadReportID = 'threadDismissUnflagged';
            const flaggedTransactionKey = `${ONYXKEYS.COLLECTION.TRANSACTION}${flaggedTransactionID}` as const;
            const unflaggedTransactionKey = `${ONYXKEYS.COLLECTION.TRANSACTION}${unflaggedTransactionID}` as const;
            const duplicateViolations: TransactionViolation[] = [{name: CONST.VIOLATIONS.DUPLICATED_TRANSACTION, type: 'warning'}];
            const flaggedTransaction = generateTransaction({transactionID: flaggedTransactionID, reportID: FAKE_OLD_REPORT_ID});
            const unflaggedTransaction = generateTransaction({transactionID: unflaggedTransactionID, reportID: FAKE_NEW_REPORT_ID});
            const buildIOUAction = (transaction: Transaction, childReportID: string) => ({
                reportActionID: rand64(),
                reportID: transaction.reportID,
                actionName: CONST.REPORT.ACTIONS.TYPE.IOU,
                childReportID,
                actorAccountID: CURRENT_USER_ID,
                created: DateUtils.getDBTime(),
                originalMessage: {
                    IOUTransactionID: transaction.transactionID,
                    amount: transaction.amount,
                    currency: transaction.currency,
                    type: CONST.IOU.REPORT_ACTION_TYPE.CREATE,
                },
            });
            const flaggedIOUAction = buildIOUAction(flaggedTransaction, flaggedThreadReportID);
            const unflaggedIOUAction = buildIOUAction(unflaggedTransaction, unflaggedThreadReportID);

            mockFetch.pause();
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${FAKE_OLD_REPORT_ID}`, {[flaggedIOUAction.reportActionID]: flaggedIOUAction});
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${FAKE_NEW_REPORT_ID}`, {[unflaggedIOUAction.reportActionID]: unflaggedIOUAction});

            // When the user keeps all of them
            dismissDuplicateTransactionViolation({
                transactionIDs: [flaggedTransactionID, unflaggedTransactionID],
                dismissedPersonalDetails: {login: 'tester@example.com', accountID: CURRENT_USER_ID},
                expenseReport: newReport,
                policy: undefined,
                isASAPSubmitBetaEnabled: false,
                allTransactions: {[flaggedTransactionKey]: flaggedTransaction, [unflaggedTransactionKey]: unflaggedTransaction},
                currentTransactionViolations: [
                    {transactionID: flaggedTransactionID, violations: duplicateViolations},
                    {transactionID: unflaggedTransactionID, violations: []},
                ],
                isTrackIntentUser: false,
                personalDetailsByLogins: CURRENT_USER_PERSONAL_DETAILS_BY_LOGINS,
                rules: undefined,
            });
            await waitForBatchedUpdates();

            // Then only the flagged transaction's thread gets the optimistic action, because the server does not add one to the other thread and it would disappear on success
            const flaggedThreadActions = await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${flaggedThreadReportID}`);
            const unflaggedThreadActions = await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${unflaggedThreadReportID}`);
            expect(Object.values(flaggedThreadActions ?? {}).filter((action) => action?.actionName === CONST.REPORT.ACTIONS.TYPE.DISMISSED_VIOLATION)).toHaveLength(1);
            expect(Object.values(unflaggedThreadActions ?? {})).toHaveLength(0);

            await mockFetch.resume();
        });

        it('should set the next step to wait on the approver when dismissing duplicates on a submitted report', async () => {
            const transactionID = 'dismissTxnApprover';
            const threadReportID = 'threadDismissApprover';
            const policyID = 'approvalPolicyDismiss';
            const approverEmail = 'approver-dismiss@example.com';
            const approverAccountID = 556;
            const approverPersonalDetails: PersonalDetails = {accountID: approverAccountID, login: approverEmail};
            const mockViolations: TransactionViolation[] = [{name: CONST.VIOLATIONS.DUPLICATED_TRANSACTION, type: 'warning'}];
            const policy: Policy = {
                ...createRandomPolicy(1),
                id: policyID,
                type: CONST.POLICY.TYPE.CORPORATE,
                approvalMode: CONST.POLICY.APPROVAL_MODE.BASIC,
                approver: approverEmail,
                employeeList: {},
            };
            const submittedReport: Report = {
                ...createExpenseReport(8),
                reportID: FAKE_OLD_REPORT_ID,
                policyID,
                ownerAccountID: CURRENT_USER_ID,
                managerID: undefined,
                stateNum: CONST.REPORT.STATE_NUM.SUBMITTED,
                statusNum: CONST.REPORT.STATUS_NUM.SUBMITTED,
                transactionCount: 2,
            };

            mockFetch.pause();

            // Given a submitted report on a basic-approval workspace whose only violation is a duplicate
            await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`, policy);
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${FAKE_OLD_REPORT_ID}`, submittedReport);
            await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}${transactionID}`, mockViolations);
            const transaction = generateTransaction({transactionID, reportID: FAKE_OLD_REPORT_ID});
            const iouAction = generateIOUAction(transaction, FAKE_OLD_REPORT_ID);
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${FAKE_OLD_REPORT_ID}`, {[iouAction.reportActionID]: {...iouAction, childReportID: threadReportID}});
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${threadReportID}`, {});

            // When the duplicate violation is dismissed
            dismissDuplicateTransactionViolation({
                transactionIDs: [transactionID],
                dismissedPersonalDetails: {login: 'tester@example.com', accountID: CURRENT_USER_ID},
                expenseReport: submittedReport,
                policy,
                isASAPSubmitBetaEnabled: false,
                allTransactions: {[`${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}`]: transaction},
                currentTransactionViolations: [{transactionID, violations: mockViolations}],
                isTrackIntentUser: false,
                personalDetailsByLogins: {...CURRENT_USER_PERSONAL_DETAILS_BY_LOGINS, [approverEmail]: approverPersonalDetails},
                rules: undefined,
            });
            await waitForBatchedUpdates();

            // Then the report stays submitted with no other violations, so its optimistic next step waits on the workspace approver
            const optimisticReport = await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT}${FAKE_OLD_REPORT_ID}`);
            expect(optimisticReport?.nextStep).toEqual({
                actorAccountID: approverAccountID,
                icon: CONST.NEXT_STEP.ICONS.HOURGLASS,
                messageKey: CONST.NEXT_STEP.MESSAGE_KEY.WAITING_TO_APPROVE,
            });

            await mockFetch.resume();
            await waitForBatchedUpdates();
        });

        describe('integration with useOnyx', () => {
            it('works when violations are read via useOnyx hook', async () => {
                const transactionID = 'dismissTxn4';
                const threadReportID = 'threadDismiss4';
                const mockViolations: TransactionViolation[] = [
                    {name: CONST.VIOLATIONS.DUPLICATED_TRANSACTION, type: 'warning'},
                    {name: CONST.VIOLATIONS.MISSING_CATEGORY, type: 'violation'},
                ];

                mockFetch.pause();

                await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}${transactionID}`, mockViolations);

                const transaction = generateTransaction({transactionID, reportID: FAKE_OLD_REPORT_ID});
                const iouAction = {
                    reportActionID: rand64(),
                    reportID: FAKE_OLD_REPORT_ID,
                    actionName: CONST.REPORT.ACTIONS.TYPE.IOU,
                    childReportID: threadReportID,
                    actorAccountID: CURRENT_USER_ID,
                    created: DateUtils.getDBTime(),
                    originalMessage: {
                        IOUTransactionID: transactionID,
                        amount: transaction.amount,
                        currency: transaction.currency,
                        type: CONST.IOU.REPORT_ACTION_TYPE.CREATE,
                    },
                };
                await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${FAKE_OLD_REPORT_ID}`, {[iouAction.reportActionID]: iouAction});
                await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${threadReportID}`, {});
                const allTransactions = {[`${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}`]: transaction};

                const {result} = renderHook(() => useOnyx(`${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}${transactionID}`));
                await waitFor(() => {
                    expect(result.current[0]).toBeDefined();
                });

                await act(async () => {
                    dismissDuplicateTransactionViolation({
                        transactionIDs: [transactionID],
                        dismissedPersonalDetails: {login: 'tester@example.com', accountID: CURRENT_USER_ID},
                        expenseReport: newReport,
                        policy: undefined,
                        isASAPSubmitBetaEnabled: false,
                        allTransactions,
                        currentTransactionViolations: [{transactionID, violations: mockViolations}],
                        isTrackIntentUser: false,
                        personalDetailsByLogins: CURRENT_USER_PERSONAL_DETAILS_BY_LOGINS,
                        rules: undefined,
                    });
                    await waitForBatchedUpdates();
                });

                // The useOnyx hook should reflect the optimistic change
                await waitFor(() => {
                    expect(result.current[0]).toEqual([{name: CONST.VIOLATIONS.MISSING_CATEGORY, type: 'violation'}]);
                });

                const reportActions = await OnyxUtils.get(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${threadReportID}`);
                const reportActionValues = Object.values(reportActions ?? {});
                expect(reportActionValues.length).toBe(1);
                expect(reportActionValues.at(0)?.actionName).toBe(CONST.REPORT.ACTIONS.TYPE.DISMISSED_VIOLATION);

                await mockFetch.resume();
            });
        });
    });
});

describe('removeTransactionFromDuplicateTransactionViolation', () => {
    const TXN_A = 'txn_a';
    const TXN_B = 'txn_b';

    function makeDuplicateViolation(duplicates: string[]): TransactionViolation {
        return {
            name: CONST.VIOLATIONS.DUPLICATED_TRANSACTION,
            type: CONST.VIOLATION_TYPES.VIOLATION,
            data: {duplicates},
        };
    }

    function makeCategoryViolation(): TransactionViolation {
        return {
            name: CONST.VIOLATIONS.MISSING_CATEGORY,
            type: CONST.VIOLATION_TYPES.VIOLATION,
        };
    }

    function makeTransactionCollection(...ids: string[]) {
        const collection: Record<string, Transaction> = {};
        for (const id of ids) {
            collection[`${ONYXKEYS.COLLECTION.TRANSACTION}${id}`] = createMock<Transaction>({transactionID: id});
        }
        return collection;
    }

    it('should push successData that re-applies cleaned partner violations', () => {
        const onyxData: OnyxData<UpdateMoneyRequestDataKeys> = {optimisticData: [], successData: [], failureData: []};

        const TXN_C = 'txn_c';
        const transactionViolations = {
            [`${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}${TXN_A}`]: [makeDuplicateViolation([TXN_B])],
            [`${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}${TXN_B}`]: [makeDuplicateViolation([TXN_A, TXN_C])],
        };

        removeTransactionFromDuplicateTransactionViolation(onyxData, TXN_A, makeTransactionCollection(TXN_A, TXN_B, TXN_C), transactionViolations);

        expect(onyxData.successData?.length).toBe(1);
        const successEntry = onyxData.successData?.at(0);
        expect(successEntry?.key).toBe(`${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}${TXN_B}`);
        expect(successEntry?.value).toEqual([
            {
                ...makeDuplicateViolation([TXN_A, TXN_C]),
                data: {duplicates: [TXN_C]},
            },
        ]);
    });

    it('should have matching optimistic and success data values', () => {
        const onyxData: OnyxData<UpdateMoneyRequestDataKeys> = {optimisticData: [], successData: [], failureData: []};

        const transactionViolations = {
            [`${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}${TXN_A}`]: [makeDuplicateViolation([TXN_B])],
            [`${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}${TXN_B}`]: [makeDuplicateViolation([TXN_A])],
        };

        removeTransactionFromDuplicateTransactionViolation(onyxData, TXN_A, makeTransactionCollection(TXN_A, TXN_B), transactionViolations);

        expect(onyxData.optimisticData?.length).toBe(1);
        expect(onyxData.successData?.length).toBe(1);

        const optimisticEntry = onyxData.optimisticData?.at(0);
        const successEntry = onyxData.successData?.at(0);
        expect(optimisticEntry?.key).toBe(successEntry?.key);
        expect(optimisticEntry?.value).toEqual(successEntry?.value);
    });

    it('should set successData value to null when removing the last duplicate reference', () => {
        const onyxData: OnyxData<UpdateMoneyRequestDataKeys> = {optimisticData: [], successData: [], failureData: []};

        const transactionViolations = {
            [`${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}${TXN_A}`]: [makeDuplicateViolation([TXN_B])],
            [`${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}${TXN_B}`]: [makeDuplicateViolation([TXN_A])],
        };

        removeTransactionFromDuplicateTransactionViolation(onyxData, TXN_A, makeTransactionCollection(TXN_A, TXN_B), transactionViolations);

        const successEntry = onyxData.successData?.at(0);
        expect(successEntry?.value).toBeNull();
    });

    it('should clean the duplicate violation of a peer whose report is not loaded', () => {
        // Given a peer on a report that is missing from Onyx, e.g. right after clearing the cache
        const onyxData: OnyxData<UpdateMoneyRequestDataKeys> = {optimisticData: [], successData: [], failureData: []};
        const transactions = {
            ...makeTransactionCollection(TXN_A),
            [`${ONYXKEYS.COLLECTION.TRANSACTION}${TXN_B}`]: createMock<Transaction>({transactionID: TXN_B, reportID: 'unloadedPeerReport'}),
        };
        const transactionViolations = {
            [`${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}${TXN_A}`]: [makeDuplicateViolation([TXN_B])],
            [`${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}${TXN_B}`]: [makeDuplicateViolation([TXN_A])],
        };

        // When transaction A is removed from the duplicate violations
        removeTransactionFromDuplicateTransactionViolation(onyxData, TXN_A, transactions, transactionViolations);

        // Then the peer's violation is still cleared, so it isn't left as a one-sided duplicate
        expect(onyxData.optimisticData?.at(0)?.key).toBe(`${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}${TXN_B}`);
        expect(onyxData.optimisticData?.at(0)?.value).toBeNull();
    });

    it('should preserve failureData for rollback with original violations', () => {
        const onyxData: OnyxData<UpdateMoneyRequestDataKeys> = {optimisticData: [], successData: [], failureData: []};

        const originalBViolations = [makeDuplicateViolation([TXN_A]), makeCategoryViolation()];
        const transactionViolations = {
            [`${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}${TXN_A}`]: [makeDuplicateViolation([TXN_B])],
            [`${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}${TXN_B}`]: originalBViolations,
        };

        removeTransactionFromDuplicateTransactionViolation(onyxData, TXN_A, makeTransactionCollection(TXN_A, TXN_B), transactionViolations);

        expect(onyxData.failureData?.length).toBe(1);
        const failureEntry = onyxData.failureData?.at(0);
        expect(failureEntry?.key).toBe(`${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}${TXN_B}`);
        expect(failureEntry?.value).toEqual(originalBViolations);
    });

    it('should preserve non-duplicate violations on partner when cleaning duplicate reference', () => {
        const onyxData: OnyxData<UpdateMoneyRequestDataKeys> = {optimisticData: [], successData: [], failureData: []};

        const transactionViolations = {
            [`${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}${TXN_A}`]: [makeDuplicateViolation([TXN_B])],
            [`${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}${TXN_B}`]: [makeDuplicateViolation([TXN_A]), makeCategoryViolation()],
        };

        removeTransactionFromDuplicateTransactionViolation(onyxData, TXN_A, makeTransactionCollection(TXN_A, TXN_B), transactionViolations);

        const successEntry = onyxData.successData?.at(0);
        expect(successEntry?.value).toEqual([makeCategoryViolation()]);

        const optimisticEntry = onyxData.optimisticData?.at(0);
        expect(optimisticEntry?.value).toEqual([makeCategoryViolation()]);
    });

    it('should not push any data when successData array is undefined', () => {
        const onyxData: OnyxData<UpdateMoneyRequestDataKeys> = {
            optimisticData: [],
            failureData: [],
        };

        const transactionViolations = {
            [`${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}${TXN_A}`]: [makeDuplicateViolation([TXN_B])],
            [`${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}${TXN_B}`]: [makeDuplicateViolation([TXN_A])],
        };

        removeTransactionFromDuplicateTransactionViolation(onyxData, TXN_A, makeTransactionCollection(TXN_A, TXN_B), transactionViolations);

        expect(onyxData.optimisticData?.length).toBe(1);
        expect(onyxData.successData).toBeUndefined();
    });
});
