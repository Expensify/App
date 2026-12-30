import type {LocaleContextProps, LocalizedTranslate} from '@components/LocaleContextProvider';
import type {PersonalDetailsByLogin} from '@components/PersonalDetailsByLoginProvider';
import type {SelectedReports} from '@components/Search/types';

import {buildAccountIDToNameMap} from '@hooks/useAccountIDToNameMap';
import type {CurrencyListActionsContextType} from '@hooks/useCurrencyList';
import {getPolicyTagsSelector} from '@hooks/useParticipantsPolicyTags';

import * as API from '@libs/API';
import type {MergeDuplicatesParams, ResolveDuplicatesParams} from '@libs/API/parameters';
import {WRITE_COMMANDS} from '@libs/API/types';
import {normalizeAttendeesForAPI} from '@libs/AttendeeUtils';
import DateUtils from '@libs/DateUtils';
import {getMicroSecondOnyxErrorWithTranslationKey} from '@libs/ErrorUtils';
import {getExistingTransactionID} from '@libs/IOUUtils';
import {translate as translateWithLocale} from '@libs/Localize';
import isSearchTopmostFullScreenRoute from '@libs/Navigation/helpers/isSearchTopmostFullScreenRoute';
import * as NumberUtils from '@libs/NumberUtils';
import Parser from '@libs/Parser';
import {canCreateReportOnPolicy, getPerDiemRateCustomUnitRate, getReimbursementChoice, isInstantSubmitEnabled, isSubmitAndClose} from '@libs/PolicyUtils';
import {getIOUActionForReportID, getOriginalMessage, isMoneyRequestAction} from '@libs/ReportActionsUtils';
import {
    buildOptimisticCreatedReportAction,
    buildOptimisticDismissedViolationReportAction,
    buildOptimisticHoldReportAction,
    buildOptimisticResolvedDuplicatesReportAction,
    buildTransactionThread,
    canAddTransaction,
    generateReportID,
    getReimbursableTotal,
    getTransactionDetails,
    isArchivedReport,
    isExpenseReport,
} from '@libs/ReportUtils';
import {isTransactionEntry} from '@libs/SearchUIUtils';
import playSound, {SOUNDS} from '@libs/Sound';
import {
    getAmount,
    getConvertedAmount,
    getCurrency,
    getReimbursable,
    getRequestType,
    getTransactionType,
    getWaypoints,
    hasCustomUnitOutOfPolicyViolation,
    isDistanceRequest,
    isExpenseSplit,
    isFromCreditCardImport,
    isGPSDistanceRequest,
    isMapDistanceRequest,
    isOdometerDistanceRequest,
    isPartialTransaction,
    isPerDiemRequest,
    isScanning,
} from '@libs/TransactionUtils';
import type {MergeDuplicatesTransactionParams} from '@libs/TransactionUtils/duplicates';

import type {CurrentUser} from '@userActions/Policy/Policy';
import {createNewReport} from '@userActions/Report';

import CONST from '@src/CONST';
import IntlStore from '@src/languages/IntlStore';
import ONYXKEYS from '@src/ONYXKEYS';
import type * as OnyxTypes from '@src/types/onyx';
import type {Participant} from '@src/types/onyx/IOU';
import type {CurrentUserPersonalDetails} from '@src/types/onyx/PersonalDetails';
import type {SearchResultDataType} from '@src/types/onyx/SearchResults';
import type {TransactionCustomUnit, WaypointCollection} from '@src/types/onyx/Transaction';

import type {NullishDeep, OnyxCollection, OnyxEntry, OnyxUpdate} from 'react-native-onyx';
import type {PartialDeep} from 'type-fest';

import {format} from 'date-fns';
import Onyx from 'react-native-onyx';

import type {RequestMoneyInformation} from './MoneyRequestBuilder';
import type {NewTransactionFlagScope} from './PendingNewTransactions';
import type {PerDiemExpenseInformation} from './PerDiem';
import type {CreateDistanceRequestInformation} from './Split';
import type {CreateTrackExpenseParams} from './TrackExpense';

import {getAllReports, getIOUAndChatReportForIOUAction} from '.';
import {getCleanUpTransactionThreadReportOnyxData} from './DeleteMoneyRequest';
import {getMoneyRequestParticipantsFromReport} from './MoneyRequest';
import {commitPerDiemExpense, computePerDiemExpenseAmount, planPerDiemExpense} from './PerDiem';
import signalExpenseAddedGrowl from './signalExpenseAddedGrowl';
import {commitDistanceRequest, planDistanceRequest} from './Split';
import {commitRequestMoney, commitTrackExpense, planRequestMoney, planTrackExpense} from './TrackExpense';

// Captures the date and the time of day from a per diem date saved by Expensify Classic, like 2026-07-31T05:30:00.000+02:00
const CLASSIC_PER_DIEM_DATE_REGEX = /^(\d{4}-\d{2}-\d{2})T(\d{2}:\d{2}:\d{2}).*$/;

/**
 * Builds the custom unit and currency a duplicated per diem expense is created with. Expensify Classic saves per diem dates
 * with a time zone offset, like 2026-07-31T05:30:00.000+02:00, and saves sub-rates without their price and with the quantity
 * as a string ("12"). CreatePerDiemRequest rejects those dates and string quantities, so the copy keeps the time the user
 * entered (2026-07-31 05:30:00) and sends the quantity as a number.
 *
 * CreatePerDiemRequest prices the copy from the workspace's current sub-rate prices and rate currency, whatever the request
 * says, but draws the receipt from the prices and currency in the request. So the copy takes the workspace's prices and
 * currency too, keeping the source's only for a sub-rate or rate the workspace no longer has. For example, a 10 x 16.00 EUR
 * per diem whose workspace price is now 10.00 USD is copied as 100.00 USD, and its receipt shows 10.00 USD.
 */
function buildDuplicatePerDiem(sourceCustomUnit: TransactionCustomUnit, sourceCurrency: string, policy: OnyxEntry<OnyxTypes.Policy>): {customUnit: TransactionCustomUnit; currency: string} {
    const sourceDates = sourceCustomUnit.attributes?.dates;
    const policyRate = sourceCustomUnit.customUnitRateID ? getPerDiemRateCustomUnitRate(policy, sourceCustomUnit.customUnitRateID) : undefined;
    const policySubRates = policyRate?.subRates ?? [];
    const customUnit: TransactionCustomUnit = {
        ...sourceCustomUnit,
        attributes: sourceDates
            ? {
                  ...sourceCustomUnit.attributes,
                  dates: {
                      start: sourceDates.start.replace(CLASSIC_PER_DIEM_DATE_REGEX, '$1 $2'),
                      end: sourceDates.end.replace(CLASSIC_PER_DIEM_DATE_REGEX, '$1 $2'),
                  },
              }
            : sourceCustomUnit.attributes,
        subRates: sourceCustomUnit.subRates?.map((subRate) => ({
            ...subRate,
            quantity: Number(subRate.quantity),
            // An Expensify Classic sub-rate has no saved price, so once the workspace deletes it neither side has one
            rate: policySubRates.find((policySubRate) => policySubRate.id === subRate.id)?.rate ?? subRate.rate ?? 0,
        })),
    };
    return {customUnit, currency: policyRate?.currency ?? sourceCurrency};
}

function getIOUActionForTransactions(
    transactionIDList: Array<string | undefined>,
    iouReportActions: OnyxEntry<OnyxTypes.ReportActions>,
): Array<OnyxTypes.ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.IOU>> {
    return Object.values(iouReportActions ?? {})?.filter((reportAction): reportAction is OnyxTypes.ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.IOU> => {
        if (!isMoneyRequestAction(reportAction)) {
            return false;
        }
        const message = getOriginalMessage(reportAction);
        if (!message?.IOUTransactionID) {
            return false;
        }
        return transactionIDList.includes(message.IOUTransactionID);
    });
}

/** Duplicating can reach every expense type, including per diem, which needs `personalDetailsByLogins`. */
type DuplicateRequestMoneyInformation = RequestMoneyInformation & {
    personalDetailsByLogins: PersonalDetailsByLogin;
};

/** A copy of an expense that is planned but not written yet, with the command its plan is written with. */
type DuplicateExpensePlan =
    | {command: typeof WRITE_COMMANDS.CREATE_DISTANCE_REQUEST; plan: ReturnType<typeof planDistanceRequest>}
    | {command: typeof WRITE_COMMANDS.CREATE_PER_DIEM_REQUEST; plan: NonNullable<ReturnType<typeof planPerDiemExpense>>}
    | {command: typeof WRITE_COMMANDS.REQUEST_MONEY; plan: NonNullable<ReturnType<typeof planRequestMoney>>}
    | {command: typeof WRITE_COMMANDS.TRACK_EXPENSE; plan: NonNullable<ReturnType<typeof planTrackExpense>>};

type DiscardedSource = {
    amount: number;
    reimbursableAmount: number;
    actions: Array<OnyxTypes.ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.IOU>>;
};

function buildSoftDeleteReportActionUpdate(
    reportAction: OnyxTypes.ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.IOU>,
    deletedTime: string | null,
): NullishDeep<PartialDeep<OnyxTypes.ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.IOU>>> {
    if (deletedTime === null) {
        return {originalMessage: {deleted: null}, message: reportAction.message};
    }
    const firstMessage = Array.isArray(reportAction.message) ? reportAction.message.at(0) : null;
    return {
        originalMessage: {deleted: deletedTime},
        ...(firstMessage && {message: [{...firstMessage, deleted: deletedTime}, ...(Array.isArray(reportAction.message) ? reportAction.message.slice(1) : [])]}),
        ...(!Array.isArray(reportAction.message) && {message: {deleted: deletedTime}}),
    };
}

type DuplicateTransactionParams = {
    transactionID: string | undefined;
    originalSelectedTransaction: OnyxEntry<OnyxTypes.Transaction>;
    billable: boolean;
    comment: string;
    category: string;
    created: string;
    currency: string;
    merchant: string;
    reimbursable: boolean;
    tag: string;
    taxCode?: string;
    taxAmount?: number;
    taxValue?: string;
};

function buildOptimisticTransactionData({
    transactionID,
    originalSelectedTransaction,
    billable,
    comment,
    category,
    created,
    currency,
    merchant,
    reimbursable,
    tag,
    taxCode,
    taxAmount,
    taxValue,
}: DuplicateTransactionParams): OnyxUpdate<typeof ONYXKEYS.COLLECTION.TRANSACTION> {
    return {
        onyxMethod: Onyx.METHOD.MERGE,
        key: `${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}`,
        value: {
            ...originalSelectedTransaction,
            billable,
            comment: {
                comment,
            },
            category,
            created,
            currency,
            modifiedMerchant: merchant,
            reimbursable,
            tag,
            taxCode: taxCode ?? originalSelectedTransaction?.taxCode,
            taxAmount: taxAmount ?? originalSelectedTransaction?.taxAmount,
            taxValue: taxValue ?? originalSelectedTransaction?.taxValue,
            // Clear `taxName` to stay consistent with the server response,
            // and avoid retaining an outdated value that doesn't match the new `taxCode`.
            taxName: taxCode ? null : originalSelectedTransaction?.taxName,
        },
    };
}

function buildFailureTransactionData(transactionID: string, originalSelectedTransaction: OnyxTypes.Transaction): OnyxUpdate<typeof ONYXKEYS.COLLECTION.TRANSACTION> {
    return {
        onyxMethod: Onyx.METHOD.MERGE,
        key: `${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}`,
        value: originalSelectedTransaction,
    };
}

type MergeDuplicatesFuncParams = MergeDuplicatesTransactionParams & {
    currentUserLogin: string;
    currentUserAccountID: number;
    taxAmount?: number;
    taxValue?: string;
    allTransactionViolations: OnyxCollection<OnyxTypes.TransactionViolations>;
    allReportActionsList: OnyxCollection<OnyxTypes.ReportActions>;
    allReportsList: OnyxCollection<OnyxTypes.Report>;
    allReportNameValuePairsList: OnyxCollection<OnyxTypes.ReportNameValuePairs>;
};

type ResolveDuplicatesFuncParams = MergeDuplicatesTransactionParams & {
    taxAmount?: number;
    taxValue?: string;
    transactionThreadReportIDMap: Record<string, string | undefined>;
    allTransactionViolations: OnyxCollection<OnyxTypes.TransactionViolations>;
    allReportActionsList: OnyxCollection<OnyxTypes.ReportActions>;
    delegateAccountID: number | undefined;
};

/** Merge several transactions into one by updating the fields of the one we want to keep and deleting the rest */
function mergeDuplicates({
    transactionThreadReportID: optimisticTransactionThreadReportID,
    currentUserLogin,
    currentUserAccountID,
    taxAmount,
    taxValue,
    allTransactionViolations,
    allReportActionsList,
    allReportsList,
    allReportNameValuePairsList,
    ...params
}: MergeDuplicatesFuncParams) {
    const {transaction: originalSelectedTransaction, transactionList, ...restParams} = params;

    if (!originalSelectedTransaction?.transactionID) {
        return;
    }

    const transactionIDList = transactionList.map((txn) => txn.transactionID);
    const allParams: MergeDuplicatesParams = {...restParams, transactionID: originalSelectedTransaction.transactionID, transactionIDList};

    const optimisticTransactionData = buildOptimisticTransactionData({
        transactionID: originalSelectedTransaction.transactionID,
        originalSelectedTransaction,
        billable: params.billable,
        comment: params.comment,
        category: params.category,
        created: params.created,
        currency: params.currency,
        merchant: params.merchant,
        reimbursable: params.reimbursable,
        tag: params.tag,
        taxCode: params.taxCode,
        taxAmount,
        taxValue,
    });

    const failureTransactionData = buildFailureTransactionData(originalSelectedTransaction.transactionID, originalSelectedTransaction);

    // The server never clears this client-side error, so a successful retry would keep the red dot unless it is removed here
    const mergeFailureMessage = translateWithLocale(IntlStore.getCurrentLocale(), 'iou.error.genericMergeDuplicatesFailureMessage');
    const staleMergeErrors = Object.fromEntries(
        Object.entries(originalSelectedTransaction.errors ?? {})
            .filter(([, message]) => message === mergeFailureMessage)
            .map(([errorKey]) => [errorKey, null]),
    );
    const optimisticClearTransactionErrorData: OnyxUpdate<typeof ONYXKEYS.COLLECTION.TRANSACTION> = {
        onyxMethod: Onyx.METHOD.MERGE,
        key: `${ONYXKEYS.COLLECTION.TRANSACTION}${originalSelectedTransaction.transactionID}`,
        value: {errors: staleMergeErrors},
    };

    // The failure data restores the queue-time copy, which still has the earlier merge error, so it is cleared again here
    const failureTransactionErrorData: OnyxUpdate<typeof ONYXKEYS.COLLECTION.TRANSACTION> = {
        onyxMethod: Onyx.METHOD.MERGE,
        key: `${ONYXKEYS.COLLECTION.TRANSACTION}${originalSelectedTransaction.transactionID}`,
        value: {errors: {...staleMergeErrors, ...getMicroSecondOnyxErrorWithTranslationKey('iou.error.genericMergeDuplicatesFailureMessage')}},
    };

    const optimisticTransactionDuplicatesData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.TRANSACTION>> = transactionList.map((txn) => ({
        onyxMethod: Onyx.METHOD.SET,
        key: `${ONYXKEYS.COLLECTION.TRANSACTION}${txn.transactionID}`,
        value: null,
    }));

    const failureTransactionDuplicatesData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.TRANSACTION>> = transactionList.map((txn) => ({
        onyxMethod: Onyx.METHOD.MERGE,
        key: `${ONYXKEYS.COLLECTION.TRANSACTION}${txn.transactionID}`,
        value: txn,
    }));

    const optimisticTransactionViolations: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS>> = [...transactionIDList, originalSelectedTransaction.transactionID].map(
        (id) => {
            const violations = allTransactionViolations?.[`${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}${id}`] ?? [];
            return {
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}${id}`,
                value: violations.filter((violation) => violation.name !== CONST.VIOLATIONS.DUPLICATED_TRANSACTION),
            };
        },
    );

    const failureTransactionViolations: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS>> = [...transactionIDList, originalSelectedTransaction.transactionID].map((id) => {
        const violations = allTransactionViolations?.[`${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}${id}`] ?? [];
        return {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}${id}`,
            value: violations,
        };
    });

    const expenseReport = allReportsList?.[`${ONYXKEYS.COLLECTION.REPORT}${params.reportID}`];

    // Group each discarded duplicate's IOU action and amount by its own source report so the
    // soft-delete MERGE and total decrement target the correct keys when duplicates span reports.
    const sources = new Map<string, DiscardedSource>();
    for (const transaction of transactionList) {
        if (!transaction?.reportID) {
            continue;
        }
        const entry = sources.get(transaction.reportID) ?? {amount: 0, reimbursableAmount: 0, actions: []};
        entry.amount += transaction.amount;
        if (transaction.reimbursable) {
            entry.reimbursableAmount += transaction.amount;
        }
        entry.actions.push(...getIOUActionForTransactions([transaction.transactionID], allReportActionsList?.[`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${transaction.reportID}`]));
        sources.set(transaction.reportID, entry);
    }
    const deletedTime = DateUtils.getDBTime();
    const expenseReportOptimisticData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.REPORT>> = [];
    const expenseReportFailureData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.REPORT>> = [];
    const expenseReportActionsOptimisticData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.REPORT_ACTIONS>> = [];
    const expenseReportActionsFailureData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.REPORT_ACTIONS>> = [];
    const cleanUpTransactionThreadReportsOptimisticData = [];
    const cleanUpTransactionThreadReportsSuccessData = [];
    const cleanUpTransactionThreadReportsFailureData = [];
    for (const [sourceReportID, {amount, reimbursableAmount, actions}] of sources) {
        const sourceReport = allReportsList?.[`${ONYXKEYS.COLLECTION.REPORT}${sourceReportID}`];
        const sourceReimbursableTotal = getReimbursableTotal(sourceReport);
        expenseReportOptimisticData.push({
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT}${sourceReportID}`,
            value: {total: (sourceReport?.total ?? 0) - amount, reimbursableTotal: sourceReimbursableTotal - reimbursableAmount},
        });
        expenseReportFailureData.push({
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT}${sourceReportID}`,
            value: {total: sourceReport?.total, reimbursableTotal: sourceReimbursableTotal},
        });
        expenseReportActionsOptimisticData.push({
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${sourceReportID}`,
            value: Object.fromEntries(actions.map((a) => [a.reportActionID, buildSoftDeleteReportActionUpdate(a, deletedTime)])),
        });
        expenseReportActionsFailureData.push({
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${sourceReportID}`,
            value: Object.fromEntries(actions.map((a) => [a.reportActionID, buildSoftDeleteReportActionUpdate(a, null)])),
        });

        // Reset the report-preview accumulator per source so each source report's chat parent
        // gets its own flushed update (and we don't leak one source's preview action into another).
        let updatedReportPreviewAction;
        for (const [index, iouAction] of actions.entries()) {
            const transactionThreadID = iouAction.childReportID;
            const transactionThread = allReportsList?.[`${ONYXKEYS.COLLECTION.REPORT}${transactionThreadID}`];
            const {chatReport, iouReport} = getIOUAndChatReportForIOUAction(iouAction, allReportsList);
            const cleanUp = getCleanUpTransactionThreadReportOnyxData({
                transactionThreadID,
                shouldDeleteTransactionThread: !!transactionThreadID,
                reportAction: iouAction,
                updatedReportPreviewAction,
                shouldAddUpdatedReportPreviewActionToOnyxData: index === actions.length - 1,
                currentUserAccountID,
                transactionThread,
                iouReport,
                chatReport,
                isArchivedIOUReport: isArchivedReport(allReportNameValuePairsList?.[`${ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS}${iouReport?.reportID}`]),
                transactionThreadReportActionsParam: allReportActionsList?.[`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${transactionThreadID}`],
            });
            cleanUpTransactionThreadReportsOptimisticData.push(...cleanUp.optimisticData);
            cleanUpTransactionThreadReportsSuccessData.push(...cleanUp.successData);
            cleanUpTransactionThreadReportsFailureData.push(...cleanUp.failureData);
            updatedReportPreviewAction = cleanUp.updatedReportPreviewAction;
        }
    }
    const optimisticReportAction = buildOptimisticResolvedDuplicatesReportAction();

    const transactionThreadReportID =
        optimisticTransactionThreadReportID ??
        (params.reportID
            ? getIOUActionForTransactions([originalSelectedTransaction.transactionID], allReportActionsList?.[`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${params.reportID}`]).at(0)?.childReportID
            : undefined);
    const optimisticReportActionData: OnyxUpdate<typeof ONYXKEYS.COLLECTION.REPORT_ACTIONS> = {
        onyxMethod: Onyx.METHOD.MERGE,
        key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${transactionThreadReportID}`,
        value: {
            [optimisticReportAction.reportActionID]: optimisticReportAction,
        },
    };

    const failureReportActionData: OnyxUpdate<typeof ONYXKEYS.COLLECTION.REPORT_ACTIONS> = {
        onyxMethod: Onyx.METHOD.MERGE,
        key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${transactionThreadReportID}`,
        value: {
            [optimisticReportAction.reportActionID]: null,
        },
    };

    const optimisticData: Array<
        OnyxUpdate<typeof ONYXKEYS.COLLECTION.TRANSACTION | typeof ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS | typeof ONYXKEYS.COLLECTION.REPORT | typeof ONYXKEYS.COLLECTION.REPORT_ACTIONS>
    > = [];
    const failureData: Array<
        OnyxUpdate<typeof ONYXKEYS.COLLECTION.TRANSACTION | typeof ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS | typeof ONYXKEYS.COLLECTION.REPORT | typeof ONYXKEYS.COLLECTION.REPORT_ACTIONS>
    > = [];
    const successData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.REPORT_ACTIONS | typeof ONYXKEYS.COLLECTION.REPORT>> = [];

    optimisticData.push(
        optimisticTransactionData,
        optimisticClearTransactionErrorData,
        ...optimisticTransactionDuplicatesData,
        ...optimisticTransactionViolations,
        ...expenseReportOptimisticData,
        ...expenseReportActionsOptimisticData,
        optimisticReportActionData,
        ...cleanUpTransactionThreadReportsOptimisticData,
    );
    successData.push(...cleanUpTransactionThreadReportsSuccessData);
    failureData.push(
        failureTransactionData,
        failureTransactionErrorData,
        ...failureTransactionDuplicatesData,
        ...failureTransactionViolations,
        ...expenseReportFailureData,
        ...expenseReportActionsFailureData,
        failureReportActionData,
        ...cleanUpTransactionThreadReportsFailureData,
    );

    if (optimisticTransactionThreadReportID) {
        const iouAction = getIOUActionForReportID(params.reportID, originalSelectedTransaction.transactionID);
        const optimisticCreatedAction = buildOptimisticCreatedReportAction({emailCreatingAction: currentUserLogin});
        const optimisticTransactionThreadReport = buildTransactionThread(iouAction, expenseReport, currentUserAccountID, undefined, optimisticTransactionThreadReportID);

        allParams.transactionThreadReportID = optimisticTransactionThreadReportID;
        allParams.createdReportActionIDForThread = optimisticCreatedAction?.reportActionID;
        optimisticTransactionThreadReport.pendingFields = {
            createChat: CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD,
        };

        optimisticData.push(
            {
                onyxMethod: Onyx.METHOD.SET,
                key: `${ONYXKEYS.COLLECTION.REPORT}${optimisticTransactionThreadReportID}`,
                value: optimisticTransactionThreadReport,
            },
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${optimisticTransactionThreadReportID}`,
                value: {[optimisticCreatedAction.reportActionID]: optimisticCreatedAction},
            },
        );

        failureData.push(
            {
                onyxMethod: Onyx.METHOD.SET,
                key: `${ONYXKEYS.COLLECTION.REPORT}${optimisticTransactionThreadReportID}`,
                value: null,
            },
            {
                onyxMethod: Onyx.METHOD.SET,
                key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${optimisticTransactionThreadReportID}`,
                value: null,
            },
        );

        if (iouAction?.reportActionID) {
            // Context: Right now updates provided in one Onyx.update can reach component in different renders.
            // This is because `Onyx.merge` is batched and `Onyx.set` is not, so it may not be necessary after https://github.com/Expensify/App/issues/71207 is resolved.
            // Setting up the transactions null values (removing of the transactions) happens faster than setting of optimistic childReportID,
            // though both updates come from one optimistic data.
            // To escape unexpected effects we setting the childReportID using Onyx.merge, making sure it will be in place when transactions are cleared out.
            Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${optimisticTransactionThreadReport?.parentReportID}`, {
                [iouAction?.reportActionID]: {childReportID: optimisticTransactionThreadReportID, childType: CONST.REPORT.TYPE.CHAT},
            });
            optimisticData.push({
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${optimisticTransactionThreadReport?.parentReportID}`,
                value: {[iouAction?.reportActionID]: {childReportID: optimisticTransactionThreadReportID, childType: CONST.REPORT.TYPE.CHAT}},
            });
            failureData.push({
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${optimisticTransactionThreadReport?.parentReportID}`,
                value: {[iouAction?.reportActionID]: {childReportID: null, childType: null}},
            });
        }

        successData.push({
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${optimisticTransactionThreadReportID}`,
            value: {[optimisticCreatedAction.reportActionID]: {pendingAction: null}},
        });
    }

    API.write(WRITE_COMMANDS.MERGE_DUPLICATES, {...allParams, reportActionID: optimisticReportAction.reportActionID}, {optimisticData, failureData, successData});
}

/** Instead of merging the duplicates, it updates the transaction we want to keep and puts the others on hold without deleting them */
function resolveDuplicates({
    taxAmount,
    taxValue,
    transactionThreadReportIDMap,
    allTransactionViolations,
    allReportActionsList,
    delegateAccountID,
    transaction: originalSelectedTransaction,
    transactionList,
    ...params
}: ResolveDuplicatesFuncParams) {
    if (!originalSelectedTransaction?.transactionID) {
        return;
    }

    const optimisticTransactionData = buildOptimisticTransactionData({
        transactionID: originalSelectedTransaction.transactionID,
        originalSelectedTransaction,
        billable: params.billable,
        comment: params.comment,
        category: params.category,
        created: params.created,
        currency: params.currency,
        merchant: params.merchant,
        reimbursable: params.reimbursable,
        tag: params.tag,
        taxCode: params.taxCode,
        taxAmount,
        taxValue,
    });

    const failureTransactionData = buildFailureTransactionData(originalSelectedTransaction.transactionID, originalSelectedTransaction);
    const transactionIDList = transactionList.map((txn) => txn.transactionID);

    const optimisticTransactionViolations: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS>> = [...transactionIDList, originalSelectedTransaction.transactionID].map(
        (id) => {
            const violations = allTransactionViolations?.[`${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}${id}`] ?? [];
            const newViolation = {name: CONST.VIOLATIONS.HOLD, type: CONST.VIOLATION_TYPES.VIOLATION};
            const updatedViolations = id === originalSelectedTransaction.transactionID ? violations : [...violations, newViolation];
            return {
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}${id}`,
                value: updatedViolations.filter((violation) => violation.name !== CONST.VIOLATIONS.DUPLICATED_TRANSACTION),
            };
        },
    );

    const failureTransactionViolations: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS>> = [...transactionIDList, originalSelectedTransaction.transactionID].map((id) => {
        const violations = allTransactionViolations?.[`${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}${id}`] ?? [];
        return {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}${id}`,
            value: violations,
        };
    });

    const optimisticHoldActions: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.REPORT_ACTIONS>> = [];
    const failureHoldActions: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.REPORT_ACTIONS>> = [];
    const reportActionIDList: string[] = [];
    const resolvedTransactionIDList: string[] = [];
    const optimisticHoldTransactionActions: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.TRANSACTION>> = [];
    const failureHoldTransactionActions: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.TRANSACTION>> = [];

    for (const transaction of transactionList) {
        const iouAction = getIOUActionForTransactions([transaction.transactionID], allReportActionsList?.[`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${transaction.reportID}`]).at(0);
        if (!iouAction) {
            continue;
        }

        const createdReportAction = buildOptimisticHoldReportAction(delegateAccountID);
        reportActionIDList.push(createdReportAction.reportActionID);
        resolvedTransactionIDList.push(transaction.transactionID);
        optimisticHoldTransactionActions.push({
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.TRANSACTION}${transaction.transactionID}`,
            value: {
                comment: {
                    hold: createdReportAction.reportActionID,
                },
            },
        });
        failureHoldTransactionActions.push({
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.TRANSACTION}${transaction.transactionID}`,
            value: {
                comment: {
                    hold: transaction.comment?.hold ?? null,
                },
            },
        });

        const transactionThreadReportID = transactionThreadReportIDMap[transaction.transactionID] ?? iouAction.childReportID;
        if (!transactionThreadReportID) {
            continue;
        }
        optimisticHoldActions.push({
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${transactionThreadReportID}`,
            value: {
                [createdReportAction.reportActionID]: createdReportAction,
            },
        });
        failureHoldActions.push({
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${transactionThreadReportID}`,
            value: {
                [createdReportAction.reportActionID]: {
                    errors: getMicroSecondOnyxErrorWithTranslationKey('iou.error.genericHoldExpenseFailureMessage'),
                },
            },
        });
    }

    const keptTransactionThreadReportID = params.reportID
        ? getIOUActionForTransactions([originalSelectedTransaction.transactionID], allReportActionsList?.[`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${params.reportID}`]).at(0)?.childReportID
        : undefined;
    const optimisticReportAction = buildOptimisticDismissedViolationReportAction({
        reason: 'manual',
        violationName: CONST.VIOLATIONS.DUPLICATED_TRANSACTION,
    });

    const optimisticData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.TRANSACTION | typeof ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS | typeof ONYXKEYS.COLLECTION.REPORT_ACTIONS>> = [];
    const failureData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.TRANSACTION | typeof ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS | typeof ONYXKEYS.COLLECTION.REPORT_ACTIONS>> = [];

    optimisticData.push(optimisticTransactionData, ...optimisticTransactionViolations, ...optimisticHoldActions, ...optimisticHoldTransactionActions);
    failureData.push(failureTransactionData, ...failureTransactionViolations, ...failureHoldActions, ...failureHoldTransactionActions);

    if (keptTransactionThreadReportID) {
        optimisticData.push({
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${keptTransactionThreadReportID}`,
            value: {
                [optimisticReportAction.reportActionID]: optimisticReportAction,
            },
        });
        failureData.push({
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${keptTransactionThreadReportID}`,
            value: {
                [optimisticReportAction.reportActionID]: null,
            },
        });
    }
    const {reportID, receiptID, ...otherParams} = params;

    const parameters: ResolveDuplicatesParams = {
        ...otherParams,
        transactionID: originalSelectedTransaction.transactionID,
        reportActionIDList,
        transactionIDList: resolvedTransactionIDList,
        dismissedViolationReportActionID: optimisticReportAction.reportActionID,
    };

    API.write(WRITE_COMMANDS.RESOLVE_DUPLICATES, parameters, {optimisticData, failureData});
}

function shouldDuplicateAsManualDistance(transaction: OnyxTypes.Transaction, shouldDuplicateSelfDMExpense: boolean) {
    return shouldDuplicateSelfDMExpense && isGPSDistanceRequest(transaction);
}

/**
 * Builds the transactionParams object and computes waypoints used when duplicating a transaction.
 * Shared between duplicateExpenseTransaction and duplicateReport.
 */
function buildDuplicateTransactionParams(
    transaction: OnyxTypes.Transaction,
    transactionDetails: ReturnType<typeof getTransactionDetails>,
    shouldDuplicateSelfDMExpense = false,
    accountIDToName?: Record<string, string>,
    shouldPreserveVendor = !shouldDuplicateSelfDMExpense,
) {
    const {linkedTrackedExpenseReportAction, ...transactionWithoutLinkedAction} = transaction;
    const isManualDistanceDuplicate = shouldDuplicateAsManualDistance(transaction, shouldDuplicateSelfDMExpense);
    const shouldKeepWaypoints = !isExpenseSplit(transaction) && !isManualDistanceDuplicate;
    const waypoints = shouldKeepWaypoints ? getWaypoints(transaction) : undefined;
    const attendees = normalizeAttendeesForAPI(transactionDetails?.attendees);

    const transactionParams = {
        ...transactionWithoutLinkedAction,
        ...transactionDetails,
        amount: transactionDetails?.amount ?? 0,
        taxAmount: transactionDetails?.taxAmount ?? 0,
        convertedAmount: undefined,
        originalAmount: undefined,
        actionableWhisperReportActionID: undefined,
        attendees,
        // A vendor is an accounting-system value tied to a workspace, so it is only carried over for
        // workspace duplicates, not self-DM/unreported ones. wasManuallySet is set to true here so that the
        // backend auto-matcher treats the duplicate's vendor as a deliberate selection and won't overwrite it.
        vendor:
            shouldPreserveVendor && transaction.comment?.vendor?.externalID
                ? {
                      externalID: transaction.comment.vendor.externalID,
                      name: transaction.comment.vendor.name,
                      wasManuallySet: true,
                  }
                : undefined,
        comment: Parser.htmlToMarkdown(transactionDetails?.comment ?? '', {accountIDToName}),
        created: format(new Date(), CONST.DATE.FNS_FORMAT_STRING),
        customUnitRateID: transaction.comment?.customUnit?.customUnitRateID,
        isFromGlobalCreate: undefined,
        isLinkedTrackedExpenseReportArchived: undefined,
        isTestDrive: transaction.receipt?.isTestDriveReceipt,
        linkedTrackedExpenseReportID: undefined,
        merchant: transaction.modifiedMerchant ? transaction.modifiedMerchant : (transaction.merchant ?? ''),
        modifiedAmount: undefined,
        originalTransactionID: undefined,
        odometerStart: transaction.comment?.odometerStart ?? undefined,
        odometerEnd: transaction.comment?.odometerEnd ?? undefined,
        odometerUnit: transaction.comment?.odometerUnit ?? undefined,
        receipt: undefined,
        source: undefined,
        waypoints,
        type: transaction.comment?.type,
        count: transaction.comment?.units?.count,
        rate: transaction.comment?.units?.rate,
        unit: transaction.comment?.units?.unit,
        // Saved expenses don't keep `routes`, so the selected route's distance only survives in routeDistanceMeters.
        // Without it, the backend recalculates the duplicate using the primary route instead of the alternate route.
        selectedRouteDistance: isMapDistanceRequest(transaction) && shouldKeepWaypoints ? (transaction.comment?.customUnit?.routeDistanceMeters ?? undefined) : undefined,
    };

    if (isDistanceRequest(transaction) && (isExpenseSplit(transaction) || isOdometerDistanceRequest(transaction) || isManualDistanceDuplicate)) {
        // Completed GPS expenses store their measured distance in customUnit.quantity; duplicating as manual uses that saved value because the raw GPS track is no longer available.
        transactionParams.distance = transaction.comment?.customUnit?.quantity ?? undefined;
    }

    return {transactionParams, waypoints};
}

/**
 * Returns the request type the duplicate should be created with. SCAN sources become MANUAL because
 * `buildDuplicateTransactionParams` strips the receipt — without one, the duplicate cannot be a scan request.
 * GPS distance sources become manual distance requests for self-DM duplicates because the saved transaction
 * does not contain the raw GPS track needed to create another GPS request.
 */
function getDuplicateRequestType(transaction: OnyxTypes.Transaction, shouldDuplicateSelfDMExpense = false) {
    const sourceRequestType = getRequestType(transaction);
    if (sourceRequestType === CONST.IOU.REQUEST_TYPE.SCAN) {
        return CONST.IOU.REQUEST_TYPE.MANUAL;
    }
    if (shouldDuplicateAsManualDistance(transaction, shouldDuplicateSelfDMExpense)) {
        return CONST.IOU.REQUEST_TYPE.DISTANCE_MANUAL;
    }
    return sourceRequestType;
}

/**
 * Plans a duplicate expense with the planner for its transaction type, or returns undefined when that planner has nothing to send.
 * Shared between planDuplicateExpense and duplicateReport.
 */
function planExpenseByType({
    translate,
    transactionType,
    params,
    transaction,
    transactionDetails,
    waypoints,
    participants,
    policyRecentlyUsedCurrencies,
    quickAction,
    customUnitPolicyID,
    personalDetails,
    recentWaypoints,
    isTrackIntentUser,
    formatPhoneNumber,
    participantsPolicyTags,
    policyTags,
    rules,
    accountIDToName,
    policyDraft,
    optimisticTransactionDraft,
}: {
    transactionType: string;
    translate: LocalizedTranslate;
    params: DuplicateRequestMoneyInformation;
    transaction: OnyxTypes.Transaction;
    transactionDetails: ReturnType<typeof getTransactionDetails>;
    waypoints: WaypointCollection | undefined;
    participants: Participant[];
    policyRecentlyUsedCurrencies: string[];
    quickAction: OnyxEntry<OnyxTypes.QuickAction>;
    customUnitPolicyID?: string;
    personalDetails: OnyxEntry<OnyxTypes.PersonalDetailsList>;
    recentWaypoints: OnyxEntry<OnyxTypes.RecentWaypoint[]>;
    isTrackIntentUser: boolean | undefined;
    formatPhoneNumber: LocaleContextProps['formatPhoneNumber'];
    participantsPolicyTags: OnyxTypes.ParticipantsPolicyTags;
    policyTags: OnyxTypes.PolicyTagLists;
    rules: OnyxCollection<OnyxTypes.Rule>;
    accountIDToName?: Record<string, string>;

    /** Draft of the target workspace, used when a distance expense creates an expense report for a workspace that isn't saved yet. */
    policyDraft: OnyxEntry<OnyxTypes.Policy>;
    /** The draft transaction at CONST.IOU.OPTIMISTIC_TRANSACTION_ID, passed to the distance request plan */
    optimisticTransactionDraft: OnyxEntry<OnyxTypes.Transaction>;
}): DuplicateExpensePlan | undefined {
    switch (transactionType) {
        case CONST.SEARCH.TRANSACTION_TYPE.DISTANCE: {
            const duplicateRequestType = getDuplicateRequestType(transaction);
            const distanceParams: CreateDistanceRequestInformation = {
                translate,
                ...params,
                participants,
                currentUserLogin: params.currentUserEmailParam,
                currentUserAccountID: params.currentUserAccountIDParam,
                existingTransaction: {
                    iouRequestType: duplicateRequestType,
                    amount: 0,
                    currency: '',
                    created: '',
                    merchant: '',
                    reportID: '1',
                    transactionID: '1',
                    comment: {
                        ...transaction.comment,
                        hold: undefined,
                        originalTransactionID: undefined,
                        source: undefined,
                        waypoints,
                    },
                },
                transactionParams: {
                    ...(params.transactionParams ?? {}),
                    comment: Parser.htmlToMarkdown(transactionDetails?.comment ?? '', {accountIDToName}),
                    validWaypoints: waypoints,
                    modifiedAmount: transactionDetails?.amount,
                    distanceRequestType: duplicateRequestType,
                },
                policyRecentlyUsedCurrencies: policyRecentlyUsedCurrencies ?? [],
                quickAction,
                customUnitPolicyID,
                personalDetails,
                recentWaypoints,
                formatPhoneNumber,
                participantsPolicyTags,
                rules,
                policyDraft,
                existingTransactionDraft: optimisticTransactionDraft,
            };
            return {command: WRITE_COMMANDS.CREATE_DISTANCE_REQUEST, plan: planDistanceRequest(distanceParams)};
        }
        case CONST.SEARCH.TRANSACTION_TYPE.PER_DIEM: {
            const perDiemParams: PerDiemExpenseInformation = {
                ...params,
                transactionParams: {
                    ...(params.transactionParams ?? {}),
                    comment: transactionDetails?.comment ?? '',
                    ...buildDuplicatePerDiem(transaction.comment?.customUnit ?? {}, getCurrency(transaction), params.policyParams?.policy),
                },
                hasViolations: false,
                customUnitPolicyID,
                isTrackIntentUser,
                formatPhoneNumber,
                policyTags,
                rules,
            };
            const perDiemExpensePlan = planPerDiemExpense(perDiemParams);
            return perDiemExpensePlan && {command: WRITE_COMMANDS.CREATE_PER_DIEM_REQUEST, plan: perDiemExpensePlan};
        }
        default: {
            const requestMoneyPlan = planRequestMoney(params);
            return requestMoneyPlan && {command: WRITE_COMMANDS.REQUEST_MONEY, plan: requestMoneyPlan};
        }
    }
}

/** Sends a copy planned by planExpenseByType or planDuplicateExpense, using the commit function that matches its command. */
function commitDuplicateExpense(duplicate: DuplicateExpensePlan) {
    switch (duplicate.command) {
        case WRITE_COMMANDS.CREATE_DISTANCE_REQUEST:
            commitDistanceRequest(duplicate.plan);
            break;
        case WRITE_COMMANDS.CREATE_PER_DIEM_REQUEST:
            commitPerDiemExpense(duplicate.plan);
            break;
        case WRITE_COMMANDS.TRACK_EXPENSE:
            commitTrackExpense(duplicate.plan);
            break;
        case WRITE_COMMANDS.REQUEST_MONEY:
            commitRequestMoney(duplicate.plan);
            break;
        default:
            // TypeScript fails here when a command in DuplicateExpensePlan has no case above.
            duplicate satisfies never;
    }
}

type DuplicateExpenseTransactionParams = {
    translate: LocalizedTranslate;
    transaction: OnyxEntry<OnyxTypes.Transaction>;
    optimisticChatReportID: string;
    optimisticIOUReportID: string;
    isASAPSubmitBetaEnabled: boolean;
    introSelected: OnyxEntry<OnyxTypes.IntroSelected>;
    quickAction: OnyxEntry<OnyxTypes.QuickAction>;
    policyRecentlyUsedCurrencies: string[];
    isSelfTourViewed: boolean;
    customUnitPolicyID?: string;
    targetPolicy?: OnyxEntry<OnyxTypes.Policy>;
    targetPolicyCategories?: OnyxEntry<OnyxTypes.PolicyCategories>;
    targetReport?: OnyxTypes.Report;
    existingTransactionDraft: OnyxEntry<OnyxTypes.Transaction>;
    /** The draft transaction at CONST.IOU.OPTIMISTIC_TRANSACTION_ID, passed to the distance request plan */
    optimisticTransactionDraft: OnyxEntry<OnyxTypes.Transaction>;
    personalDetails: OnyxEntry<OnyxTypes.PersonalDetailsList>;
    recentWaypoints: OnyxEntry<OnyxTypes.RecentWaypoint[]>;
    targetPolicyTags: OnyxEntry<OnyxTypes.PolicyTagLists>;
    shouldPlaySound?: boolean;
    shouldDeferAutoSubmit?: boolean;
    newTransactionFlagScope?: NewTransactionFlagScope;
    existingIOUReport?: OnyxEntry<OnyxTypes.Report>;
    optimisticReportPreviewActionID?: string;
    currentUser: CurrentUser;
    currentUserPersonalDetails: CurrentUserPersonalDetails;
    currentUserLocalCurrency: string | undefined;
    isTrackIntentUser: boolean | undefined;
    delegateAccountID: number | undefined;
    policyTagList: OnyxTypes.PolicyTagLists;
    formatPhoneNumber: LocaleContextProps['formatPhoneNumber'];
    getCurrencyDecimals: CurrencyListActionsContextType['getCurrencyDecimals'];
    participantsPolicyTags: OnyxTypes.ParticipantsPolicyTags;
    conciergeChat: OnyxEntry<OnyxTypes.Report>;
    rules: OnyxCollection<OnyxTypes.Rule>;
    isVendorMatchingBetaEnabled: boolean | undefined;
    personalDetailsByLogins: PersonalDetailsByLogin;
    accountIDToName?: Record<string, string>;

    /** Draft of the target workspace, used when the duplicate creates an expense report for a workspace that isn't saved yet. */
    policyDraft: OnyxEntry<OnyxTypes.Policy>;
};

/**
 * Plans a copy of one expense, or returns undefined when there is nothing to copy. A copy of an unreported expense is tracked, and any other copy goes to the target report.
 * The plan captures report state as it is now, so pass it to commitDuplicateExpense before planning the next copy.
 */
function planDuplicateExpense({
    translate,
    transaction,
    optimisticChatReportID,
    optimisticIOUReportID,
    isASAPSubmitBetaEnabled,
    introSelected,
    quickAction,
    policyRecentlyUsedCurrencies,
    isSelfTourViewed,
    customUnitPolicyID,
    targetPolicy,
    targetPolicyCategories,
    targetReport,
    existingTransactionDraft,
    optimisticTransactionDraft,
    personalDetails,
    recentWaypoints,
    shouldPlaySound = true,
    shouldDeferAutoSubmit = false,
    newTransactionFlagScope,
    existingIOUReport,
    optimisticReportPreviewActionID: externalReportPreviewActionID,
    currentUser,
    currentUserPersonalDetails,
    currentUserLocalCurrency,
    isTrackIntentUser,
    delegateAccountID,
    policyTagList,
    formatPhoneNumber,
    getCurrencyDecimals,
    participantsPolicyTags,
    conciergeChat,
    targetPolicyTags,
    rules,
    isVendorMatchingBetaEnabled,
    personalDetailsByLogins,
    accountIDToName,
    policyDraft,
}: DuplicateExpenseTransactionParams): DuplicateExpensePlan | undefined {
    if (!transaction) {
        return undefined;
    }
    const {accountID: currentUserAccountID, email: currentUserLogin = ''} = currentUser;
    const participants = getMoneyRequestParticipantsFromReport(targetReport, currentUserAccountID);

    const transactionDetails = getTransactionDetails(transaction);
    // A duplicate mirrors the source, so an unreported source stays unreported even when a workspace is available
    const isSourceUnreported = !transaction.reportID || transaction.reportID === CONST.REPORT.UNREPORTED_REPORT_ID;
    const shouldDuplicateSelfDMExpense = !targetPolicy || isSourceUnreported;
    const sourceReport = transaction.reportID ? getAllReports()?.[`${ONYXKEYS.COLLECTION.REPORT}${transaction.reportID}`] : undefined;
    const isCrossWorkspace = !!sourceReport?.policyID && sourceReport.policyID !== targetPolicy?.id;
    const {transactionParams, waypoints} = buildDuplicateTransactionParams(
        transaction,
        transactionDetails,
        shouldDuplicateSelfDMExpense,
        accountIDToName,
        !shouldDuplicateSelfDMExpense && !isCrossWorkspace,
    );
    const duplicateRequestType = getDuplicateRequestType(transaction, shouldDuplicateSelfDMExpense);

    const params: DuplicateRequestMoneyInformation = {
        isVendorMatchingBetaEnabled,
        report: targetReport,
        existingIOUReport,
        optimisticChatReportID,
        optimisticCreatedReportActionID: NumberUtils.rand64(),
        optimisticIOUReportID,
        optimisticReportPreviewActionID: externalReportPreviewActionID ?? NumberUtils.rand64(),
        participantParams: {
            payeeAccountID: currentUserAccountID,
            payeeEmail: currentUserLogin,
            participant: participants.at(0) ?? {},
        },
        gpsPoint: undefined,
        action: CONST.IOU.ACTION.CREATE,
        transactionParams,
        shouldPlaySound,
        shouldGenerateTransactionThreadReport: true,
        isASAPSubmitBetaEnabled,
        currentUserAccountIDParam: currentUserAccountID,
        currentUserEmailParam: currentUserLogin,
        currentUserPersonalDetails,
        transactionViolations: {},
        policyRecentlyUsedCurrencies,
        quickAction,
        existingTransactionDraft,
        rules,
        personalDetailsByLogins,
        existingTransaction: {
            iouRequestType: duplicateRequestType,
            amount: 0,
            currency: '',
            created: '',
            merchant: '',
            reportID: '1',
            transactionID: '1',
        },
        isSelfTourViewed,
        conciergeChat,
        personalDetails,
        shouldDeferAutoSubmit,
        newTransactionFlagScope,
        isTrackIntentUser,
        delegateAccountID,
        formatPhoneNumber,
        getCurrencyDecimals,
    };

    if (!targetPolicy || isSourceUnreported) {
        const trackExpenseParams: CreateTrackExpenseParams = {
            ...params,
            participantParams: {
                ...(params.participantParams ?? {}),
                participant: {accountID: currentUserAccountID, selected: true},
            },
            existingTransaction: {
                iouRequestType: duplicateRequestType,
                amount: 0,
                currency: '',
                created: '',
                merchant: '',
                reportID: '1',
                transactionID: '1',
                comment: {
                    ...transaction.comment,
                    hold: undefined,
                    originalTransactionID: undefined,
                    source: undefined,
                    waypoints,
                },
            },
            transactionParams: {
                ...(params.transactionParams ?? {}),
                validWaypoints: waypoints,
                ...(isGPSDistanceRequest(transaction) && {distanceRequestType: duplicateRequestType}),
            },
            report: undefined,
            isDraftPolicy: false,
            isDraftChatReport: false,
            currentUser: {accountID: currentUserAccountID, email: currentUserLogin},
            currentUserPersonalDetails,
            introSelected,
            conciergeChat,
            quickAction,
            recentWaypoints,
            isSelfTourViewed,
            currentUserLocalCurrency,
            delegateAccountID,
            reportActionsList: undefined,
            rules,
        };
        const trackExpensePlan = planTrackExpense(trackExpenseParams);
        return trackExpensePlan && {command: WRITE_COMMANDS.TRACK_EXPENSE, plan: trackExpensePlan};
    }

    params.policyParams = {
        policy: targetPolicy,
        policyTagList,
        policyCategories: targetPolicyCategories ?? {},
    };

    return planExpenseByType({
        translate,
        transactionType: getTransactionType(transaction),
        params,
        transaction,
        transactionDetails,
        waypoints,
        participants,
        policyRecentlyUsedCurrencies,
        quickAction,
        customUnitPolicyID,
        personalDetails,
        recentWaypoints,
        isTrackIntentUser,
        formatPhoneNumber,
        participantsPolicyTags,
        policyTags: targetPolicyTags ?? {},
        rules,
        accountIDToName,
        policyDraft,
        optimisticTransactionDraft,
    });
}

function duplicateExpenseTransaction(params: DuplicateExpenseTransactionParams) {
    const duplicate = planDuplicateExpense(params);
    if (!duplicate) {
        return;
    }
    commitDuplicateExpense(duplicate);
}

type DuplicateReportParams = {
    sourceReport: OnyxEntry<OnyxTypes.Report>;
    sourceReportTransactions: OnyxTypes.Transaction[];
    sourceReportName: string;
    targetPolicy: OnyxEntry<OnyxTypes.Policy>;
    targetPolicyCategories: OnyxEntry<OnyxTypes.PolicyCategories>;
    targetPolicyTags: OnyxEntry<OnyxTypes.PolicyTagLists>;
    parentChatReport: OnyxEntry<OnyxTypes.Report>;
    ownerPersonalDetails: CurrentUserPersonalDetails;
    isASAPSubmitBetaEnabled: boolean;
    personalDetails: OnyxEntry<OnyxTypes.PersonalDetailsList>;
    quickAction: OnyxEntry<OnyxTypes.QuickAction>;
    policyRecentlyUsedCurrencies: string[];
    isSelfTourViewed: boolean;
    transactionViolations: OnyxCollection<OnyxTypes.TransactionViolation[]>;
    translate: LocalizedTranslate;
    recentWaypoints: OnyxEntry<OnyxTypes.RecentWaypoint[]>;
    currentUserLogin: string;
    currentUserAccountID: number;
    shouldPlaySound?: boolean;
    isTrackIntentUser: boolean | undefined;
    delegateAccountID: number | undefined;
    formatPhoneNumber: LocaleContextProps['formatPhoneNumber'];
    getCurrencyDecimals: CurrencyListActionsContextType['getCurrencyDecimals'];
    participantsPolicyTags: OnyxTypes.ParticipantsPolicyTags;
    conciergeChat: OnyxEntry<OnyxTypes.Report>;
    rules: OnyxCollection<OnyxTypes.Rule>;
    isVendorMatchingBetaEnabled: boolean | undefined;
    personalDetailsByLogins: PersonalDetailsByLogin;
    accountIDToName?: Record<string, string>;
    /** The draft transaction at CONST.IOU.OPTIMISTIC_TRANSACTION_ID, passed to the distance request plan of each distance copy */
    optimisticTransactionDraft: OnyxEntry<OnyxTypes.Transaction>;

    /** Draft of the target workspace, used when a duplicate creates an expense report for a workspace that isn't saved yet. */
    policyDraft: OnyxEntry<OnyxTypes.Policy>;
};

/**
 * The optimistic report totals a duplicated report should carry. These are exactly the fields
 * `buildOptimisticEmptyReport` pins to `0`, all expressed in the copy's currency using the negative sign expense
 * report totals are stored with.
 */
type DuplicateReportTotals = {
    total: number;
    reimbursableTotal: number;
    nonReimbursableTotal: number;
    unheldReimbursableTotal: number;
};

/**
 * Returns each eligible transaction's amount expressed in the duplicated report's currency, or `undefined` when that
 * can't be derived on the client.
 *
 * The copy is created as an empty report in the target policy's output currency, so every expense whose own currency
 * differs from it is skipped by the currency-equality guard in `getMoneyRequestInformation` and never reaches the
 * report total. Each source transaction already stores `convertedAmount`, its amount in the *source report's*
 * currency, so as long as the copy lands in that same currency we can express every expense in the copy's currency
 * without an FX table. This is the rule `calculateGroupTotal` already applies when totalling a mixed-currency group.
 *
 * `undefined` means "don't guess". That covers four cases: the copy's currency differs from the source report's (a
 * cross-workspace duplicate into another output currency, where the stored conversion is for the wrong currency), an
 * expense needs a conversion it doesn't carry, an expense has an unsynced amount or currency edit, or a converted per
 * diem's copy has a different price or currency than its source. Only the server recomputes `convertedAmount`, so in the
 * last two cases the stored conversion describes the source's old amount rather than the copy's.
 * The caller then leaves the totals as the server will send them rather than writing a fabricated number.
 */
function buildDuplicateReportCurrencyAmounts(eligibleTransactions: OnyxTypes.Transaction[], sourceReport: OnyxEntry<OnyxTypes.Report>, targetPolicy: OnyxTypes.Policy): number[] | undefined {
    const reportCurrency = sourceReport?.currency;
    if (!reportCurrency || reportCurrency !== targetPolicy.outputCurrency) {
        return undefined;
    }

    const amounts: number[] = [];
    for (const transaction of eligibleTransactions) {
        // getCurrency/getAmount read the modified values first, so an expense whose currency was edited after it was
        // created is measured by what it is now, not by what it was created as.
        const sourceAmount = getAmount(transaction, true);
        const sourceCurrency = getCurrency(transaction);

        // A per diem copy is priced from the workspace's current per diem rate, which can differ from the source's
        // amount and currency when the workspace changed the rate after the source was created.
        let copyAmount = sourceAmount;
        let copyCurrency = sourceCurrency;
        if (isPerDiemRequest(transaction)) {
            const perDiem = buildDuplicatePerDiem(transaction.comment?.customUnit ?? {}, sourceCurrency, targetPolicy);
            copyAmount = computePerDiemExpenseAmount(perDiem.customUnit);
            copyCurrency = perDiem.currency;
        }
        if (copyCurrency === reportCurrency) {
            amounts.push(copyAmount);
            continue;
        }

        // An amount or currency edit that hasn't reached the server yet leaves `convertedAmount` describing the value
        // before the edit, so it can't stand in for the expense here. The same goes for a copy priced differently from
        // its source, since `convertedAmount` is the conversion of the source amount.
        const hasUnsyncedAmountEdit = !!transaction.pendingFields?.amount || !!transaction.pendingFields?.currency;
        if (transaction.convertedAmount === undefined || hasUnsyncedAmountEdit || copyAmount !== sourceAmount || copyCurrency !== sourceCurrency) {
            return undefined;
        }

        amounts.push(getConvertedAmount(transaction, true));
    }

    return amounts;
}

function duplicateReport({
    sourceReport,
    sourceReportTransactions,
    sourceReportName,
    targetPolicy,
    targetPolicyCategories,
    targetPolicyTags,
    parentChatReport,
    ownerPersonalDetails,
    isASAPSubmitBetaEnabled,
    personalDetails,
    quickAction,
    policyRecentlyUsedCurrencies,
    isSelfTourViewed,
    transactionViolations,
    translate,
    recentWaypoints,
    currentUserAccountID,
    currentUserLogin,
    shouldPlaySound = true,
    isTrackIntentUser,
    delegateAccountID,
    formatPhoneNumber,
    getCurrencyDecimals,
    participantsPolicyTags,
    conciergeChat,
    rules,
    isVendorMatchingBetaEnabled,
    personalDetailsByLogins,
    accountIDToName,
    policyDraft,
    optimisticTransactionDraft,
}: DuplicateReportParams) {
    if (!targetPolicy || !parentChatReport) {
        return;
    }

    const newReportName = translate('common.copyOfReportName', sourceReportName);
    const {reportPreviewReportActionID, ...newReport} = createNewReport({
        ownerPersonalDetails,
        hasViolations: false,
        isASAPSubmitBetaEnabled,
        policy: targetPolicy,
        isTrackIntentUser,
        getCurrencyDecimals,
        rules,
        reportName: newReportName,
        personalDetailsByLogins,
    });

    const isCrossWorkspace = !!sourceReport && sourceReport.policyID !== targetPolicy.id;

    const eligibleTransactions = sourceReportTransactions.filter((transaction) => {
        if (isFromCreditCardImport(transaction)) {
            return false;
        }
        if (transaction.accountant) {
            return false;
        }
        if (isPartialTransaction(transaction) || isScanning(transaction)) {
            return false;
        }
        const txnViolations = transactionViolations?.[`${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}${transaction.transactionID}`];
        if (hasCustomUnitOutOfPolicyViolation(txnViolations)) {
            return false;
        }
        if (isCrossWorkspace && (isPerDiemRequest(transaction) || isDistanceRequest(transaction))) {
            return false;
        }
        return true;
    });

    const participants = getMoneyRequestParticipantsFromReport(parentChatReport, currentUserAccountID);

    const policyParams = targetPolicy
        ? {
              policy: targetPolicy,
              policyTagList: targetPolicyTags,
              policyCategories: targetPolicyCategories ?? {},
          }
        : undefined;

    let currentIOUReport = newReport as OnyxEntry<OnyxTypes.Report>;

    // The copy starts out as an empty report with every total pinned to 0. Accumulate them ourselves in the copy's
    // currency so the running total survives expenses the money-request builder's currency-equality guard skips.
    const reportCurrencyAmounts = buildDuplicateReportCurrencyAmounts(eligibleTransactions, sourceReport, targetPolicy);
    const runningTotals: DuplicateReportTotals = {total: 0, reimbursableTotal: 0, nonReimbursableTotal: 0, unheldReimbursableTotal: 0};

    const newTransactionFlagScope: NewTransactionFlagScope = new Map();

    for (let i = 0; i < eligibleTransactions.length; i++) {
        const transaction = eligibleTransactions.at(i);
        if (!transaction) {
            continue;
        }
        const transactionDetails = getTransactionDetails(transaction);
        if (!transactionDetails) {
            continue;
        }

        // Accumulated here rather than up front so an expense skipped above is left out of the running total too.
        const reportCurrencyAmount = reportCurrencyAmounts?.at(i);
        if (reportCurrencyAmount !== undefined) {
            runningTotals.total -= reportCurrencyAmount;
            if (getReimbursable(transaction)) {
                runningTotals.reimbursableTotal -= reportCurrencyAmount;
                // A copy is never on hold, so its unheld reimbursable total always tracks its reimbursable total.
                runningTotals.unheldReimbursableTotal -= reportCurrencyAmount;
            } else {
                runningTotals.nonReimbursableTotal -= reportCurrencyAmount;
            }
        }

        const isLastExpense = i === eligibleTransactions.length - 1;
        const {transactionParams, waypoints} = buildDuplicateTransactionParams(transaction, transactionDetails, false, accountIDToName, !isCrossWorkspace);

        const params: DuplicateRequestMoneyInformation = {
            isVendorMatchingBetaEnabled,
            report: parentChatReport,
            existingIOUReport: currentIOUReport,
            optimisticReportPreviewActionID: reportPreviewReportActionID,
            participantParams: {
                payeeAccountID: currentUserAccountID,
                payeeEmail: currentUserLogin,
                participant: participants.at(0) ?? {},
            },
            policyParams,
            gpsPoint: undefined,
            action: CONST.IOU.ACTION.CREATE,
            transactionParams,
            ...(reportCurrencyAmount !== undefined
                ? {
                      newReportTotal: runningTotals.total,
                      newReimbursableTotal: runningTotals.reimbursableTotal,
                      newNonReimbursableTotal: runningTotals.nonReimbursableTotal,
                      newUnheldReimbursableTotal: runningTotals.unheldReimbursableTotal,
                  }
                : {}),
            shouldPlaySound: false,
            shouldGenerateTransactionThreadReport: true,
            isASAPSubmitBetaEnabled,
            currentUserAccountIDParam: currentUserAccountID,
            currentUserEmailParam: currentUserLogin,
            transactionViolations: transactionViolations ?? {},
            quickAction,
            policyRecentlyUsedCurrencies,
            existingTransactionDraft: undefined,
            rules,
            personalDetailsByLogins,
            existingTransaction: {
                iouRequestType: getDuplicateRequestType(transaction),
                amount: 0,
                currency: '',
                created: '',
                merchant: '',
                reportID: '1',
                transactionID: '1',
            },
            isSelfTourViewed,
            conciergeChat,
            personalDetails,
            shouldDeferAutoSubmit: !isLastExpense,
            newTransactionFlagScope,
            isTrackIntentUser,
            delegateAccountID,
            formatPhoneNumber,
            getCurrencyDecimals,
        };

        const duplicate = planExpenseByType({
            translate,
            transactionType: getTransactionType(transaction),
            params,
            transaction,
            transactionDetails,
            waypoints,
            participants,
            policyRecentlyUsedCurrencies,
            quickAction,
            customUnitPolicyID: targetPolicy?.id,
            personalDetails,
            recentWaypoints,
            isTrackIntentUser,
            formatPhoneNumber,
            participantsPolicyTags,
            policyTags: targetPolicyTags ?? {},
            rules,
            accountIDToName,
            policyDraft,
            optimisticTransactionDraft,
        });

        if (duplicate) {
            commitDuplicateExpense(duplicate);
            currentIOUReport = duplicate.plan.iouReport ?? currentIOUReport;
        }
    }

    if (shouldPlaySound) {
        playSound(SOUNDS.DONE);
    }
}

type BulkDuplicateExpensesParams = {
    translate: LocalizedTranslate;
    transactionIDs: string[];
    allTransactions: NonNullable<OnyxCollection<OnyxTypes.Transaction>>;
    sourcePolicyIDMap: Record<string, string | undefined>;
    targetPolicy: OnyxEntry<OnyxTypes.Policy>;
    targetPolicyCategories: OnyxEntry<OnyxTypes.PolicyCategories>;
    targetPolicyTags: OnyxEntry<OnyxTypes.PolicyTagLists>;
    targetReport: OnyxEntry<OnyxTypes.Report>;
    personalDetails: OnyxEntry<OnyxTypes.PersonalDetailsList>;
    isASAPSubmitBetaEnabled: boolean;
    introSelected: OnyxEntry<OnyxTypes.IntroSelected>;
    quickAction: OnyxEntry<OnyxTypes.QuickAction>;
    policyRecentlyUsedCurrencies: string[];
    isSelfTourViewed: boolean;
    transactionDrafts: Record<string, OnyxTypes.Transaction> | undefined;
    recentWaypoints: OnyxEntry<OnyxTypes.RecentWaypoint[]>;
    currentUser: CurrentUser;
    currentUserPersonalDetails: CurrentUserPersonalDetails;
    currentUserLocalCurrency: string | undefined;
    isTrackIntentUser: boolean | undefined;
    delegateAccountID: number | undefined;
    policyTagList: OnyxTypes.PolicyTagLists;
    formatPhoneNumber: LocaleContextProps['formatPhoneNumber'];
    getCurrencyDecimals: CurrencyListActionsContextType['getCurrencyDecimals'];
    participantsPolicyTags: OnyxTypes.ParticipantsPolicyTags;
    conciergeChat: OnyxEntry<OnyxTypes.Report>;
    rules: OnyxCollection<OnyxTypes.Rule>;
    isVendorMatchingBetaEnabled: boolean | undefined;
    personalDetailsByLogins: PersonalDetailsByLogin;

    /** Draft of the target workspace, used when a duplicate creates an expense report for a workspace that isn't saved yet. */
    policyDraft: OnyxEntry<OnyxTypes.Policy>;
};

function bulkDuplicateExpenses({
    translate,
    transactionIDs,
    allTransactions,
    sourcePolicyIDMap,
    targetPolicy,
    targetPolicyCategories,
    targetPolicyTags,
    targetReport,
    personalDetails,
    isASAPSubmitBetaEnabled,
    introSelected,
    quickAction,
    policyRecentlyUsedCurrencies,
    isSelfTourViewed,
    transactionDrafts,
    recentWaypoints,
    currentUser,
    currentUserPersonalDetails,
    currentUserLocalCurrency,
    isTrackIntentUser,
    delegateAccountID,
    policyTagList,
    formatPhoneNumber,
    getCurrencyDecimals,
    participantsPolicyTags,
    conciergeChat,
    rules,
    isVendorMatchingBetaEnabled,
    personalDetailsByLogins,
    policyDraft,
}: BulkDuplicateExpensesParams) {
    const transactionsToDuplicate = transactionIDs.map((id) => allTransactions[`${ONYXKEYS.COLLECTION.TRANSACTION}${id}`]).filter((t): t is OnyxTypes.Transaction => !!t);

    if (transactionsToDuplicate.length === 0) {
        return;
    }

    const accountIDToName = buildAccountIDToNameMap(personalDetails ?? undefined);
    const optimisticChatReportID = generateReportID();

    // These are mutable: when the current IOU report can't accept more
    // transactions (e.g. instant-submit + submit-and-close with non-reimbursable
    // expenses), we generate fresh IDs so each expense gets its own report.
    let currentOptimisticIOUReportID = generateReportID();
    let currentReportPreviewActionID = NumberUtils.rand64();

    // After the first iteration creates a new optimistic IOU report, subsequent
    // iterations must know its ID so getMoneyRequestInformation can find and
    // MERGE into it instead of SET-overwriting it. Copy the original chat report
    // when changing iouReportID so earlier requests retain their own report snapshots.
    // We also pass the optimistic IOU report object directly via existingIOUReport
    // to avoid a stale-state race: Onyx subscriber callbacks are deferred, so the
    // module-level allReports in IOU/index.ts is not yet updated when iteration 2 runs.
    let currentTargetReport = targetReport;
    let optimisticIOUReport: OnyxEntry<OnyxTypes.Report>;
    // The iouReportID patching only applies to a chat target. An expense report target is the report itself.
    const isTargetExpenseReport = isExpenseReport(targetReport);

    // When instant-submit + submit-and-close is active AND the duplicated
    // expenses are all non-reimbursable (or the policy disables reimbursement
    // entirely), canAddTransaction will reject the optimistic report after
    // the first expense auto-submits and closes it.  In that scenario every
    // iteration will create a new report, so we must never defer auto-submit
    // — otherwise the first expense's report stays in Draft because the
    // server was told to wait for more expenses that will never arrive.
    // An expense report target isn't split up front: the caller already checked it can
    // take the copies, so they land on it and auto-submit waits for the last one.
    const allNonReimbursable = transactionsToDuplicate.every((t) => !getReimbursable(t));
    const policyWillSplitReport =
        !isTargetExpenseReport &&
        isInstantSubmitEnabled(targetPolicy) &&
        isSubmitAndClose(targetPolicy) &&
        (allNonReimbursable || getReimbursementChoice(targetPolicy) === CONST.POLICY.REIMBURSEMENT_CHOICES.REIMBURSEMENT_NO);

    // A copy of an unreported expense is tracked, so only an expense that lands on the report can submit it.
    const lastReportBoundIndex = targetPolicy ? transactionsToDuplicate.findLastIndex((t) => !!t.reportID && t.reportID !== CONST.REPORT.UNREPORTED_REPORT_ID) : -1;
    let lastDuplicateTransactionID: string | undefined;
    const newTransactionFlagScope: NewTransactionFlagScope = new Map();

    for (let i = 0; i < transactionsToDuplicate.length; i++) {
        const item = transactionsToDuplicate.at(i);
        if (!item) {
            continue;
        }
        const existingTransactionID = getExistingTransactionID(item.linkedTrackedExpenseReportAction);
        const existingTransactionDraft = existingTransactionID ? transactionDrafts?.[existingTransactionID] : undefined;

        // If the policy pre-check determined every expense must live on its
        // own report, or the previous iteration's report can't accept more
        // transactions, reset so this iteration creates its own independent
        // report.  policyWillSplitReport is needed because canAddTransaction
        // reads transactions from Onyx, which hasn't been updated yet for
        // optimistic reports (callbacks are deferred).
        let reportWasSplit = false;
        if (optimisticIOUReport && (policyWillSplitReport || !canAddTransaction(optimisticIOUReport, rules))) {
            // An expense report target can stop accepting copies partway through, for example when a copy raises its
            // total past an approval rule's limit. Keeping its latest optimistic state lets the builder open a new report
            // in the same workspace chat. Without it, the builder rereads the report from Onyx, which doesn't count the
            // earlier copies yet, and adds this copy to it with a stale total.
            if (!isTargetExpenseReport) {
                optimisticIOUReport = undefined;
            }
            currentOptimisticIOUReportID = generateReportID();
            currentReportPreviewActionID = NumberUtils.rand64();
            reportWasSplit = true;
            if (targetReport && !isTargetExpenseReport) {
                currentTargetReport = {...targetReport, iouReportID: currentOptimisticIOUReportID};
            }
        }

        // Defer auto-submit only when a later expense still lands on the report AND the
        // report wasn't just split AND the policy won't force each expense
        // onto its own report.  Once a split happens every subsequent expense
        // will also split (the policy closes reports immediately), so none of
        // them should defer.
        const shouldDeferAutoSubmit = i < lastReportBoundIndex && !reportWasSplit && !policyWillSplitReport;

        const duplicate = planDuplicateExpense({
            translate,
            isVendorMatchingBetaEnabled,
            personalDetailsByLogins,
            transaction: item,
            optimisticChatReportID,
            optimisticIOUReportID: currentOptimisticIOUReportID,
            isASAPSubmitBetaEnabled,
            introSelected,
            quickAction,
            policyRecentlyUsedCurrencies,
            isSelfTourViewed,
            customUnitPolicyID: (isDistanceRequest(item) ? sourcePolicyIDMap[item.transactionID] : undefined) ?? targetPolicy?.id,
            targetPolicy: targetPolicy ?? undefined,
            targetPolicyCategories: targetPolicyCategories ?? {},
            targetReport: currentTargetReport,
            existingTransactionDraft,
            optimisticTransactionDraft: transactionDrafts?.[CONST.IOU.OPTIMISTIC_TRANSACTION_ID],
            personalDetails,
            recentWaypoints,
            targetPolicyTags,
            shouldPlaySound: false,
            shouldDeferAutoSubmit,
            newTransactionFlagScope,
            existingIOUReport: optimisticIOUReport,
            optimisticReportPreviewActionID: currentReportPreviewActionID,
            currentUser,
            currentUserPersonalDetails,
            currentUserLocalCurrency,
            isTrackIntentUser,
            delegateAccountID,
            policyTagList,
            formatPhoneNumber,
            getCurrencyDecimals,
            participantsPolicyTags,
            conciergeChat,
            rules,
            accountIDToName,
            policyDraft,
        });

        if (duplicate) {
            commitDuplicateExpense(duplicate);
            optimisticIOUReport = duplicate.plan.iouReport ?? optimisticIOUReport;
            lastDuplicateTransactionID = duplicate.plan.transactionID;
        }

        if (targetReport && !isTargetExpenseReport && !currentTargetReport?.iouReportID) {
            currentTargetReport = {...targetReport, iouReportID: currentOptimisticIOUReportID};
        }
    }

    playSound(SOUNDS.DONE);
    if (isSearchTopmostFullScreenRoute()) {
        signalExpenseAddedGrowl(lastDuplicateTransactionID, CONST.SEARCH.DATA_TYPES.EXPENSE);
    }
}

type BulkDuplicateReportsParams = {
    selectedReports: SelectedReports[];
    allReports: NonNullable<OnyxCollection<OnyxTypes.Report>>;
    allTransactions: OnyxCollection<OnyxTypes.Transaction>;
    searchData: SearchResultDataType | undefined;
    allPolicies: OnyxCollection<OnyxTypes.Policy>;

    /** Drafts of workspaces that aren't saved yet, used when a duplicate creates an expense report for one of them. */
    allPolicyDrafts: OnyxCollection<OnyxTypes.Policy>;
    allPolicyCategories: OnyxCollection<OnyxTypes.PolicyCategories>;
    allPolicyTags: OnyxCollection<OnyxTypes.PolicyTagLists>;
    defaultExpensePolicy: OnyxEntry<OnyxTypes.Policy>;
    activePolicyExpenseChat: OnyxEntry<OnyxTypes.Report>;
    ownerPersonalDetails: CurrentUserPersonalDetails;
    isASAPSubmitBetaEnabled: boolean;
    personalDetails: OnyxEntry<OnyxTypes.PersonalDetailsList>;
    quickAction: OnyxEntry<OnyxTypes.QuickAction>;
    policyRecentlyUsedCurrencies: string[];
    isSelfTourViewed: boolean;
    transactionViolations: OnyxCollection<OnyxTypes.TransactionViolation[]>;
    translate: LocalizedTranslate;
    recentWaypoints: OnyxEntry<OnyxTypes.RecentWaypoint[]>;
    currentUserLogin: string;
    currentUserAccountID: number;

    /** Reads the account of the session that is active right now, so the loop can stop once the user signs out or switches accounts */
    getActiveSessionAccountID: () => Promise<number | undefined>;
    isTrackIntentUser: boolean | undefined;
    delegateAccountID: number | undefined;
    formatPhoneNumber: LocaleContextProps['formatPhoneNumber'];
    getCurrencyDecimals: CurrencyListActionsContextType['getCurrencyDecimals'];
    conciergeChat: OnyxEntry<OnyxTypes.Report>;
    rules: OnyxCollection<OnyxTypes.Rule>;
    isVendorMatchingBetaEnabled: boolean | undefined;
    personalDetailsByLogins: PersonalDetailsByLogin;

    /** The draft transaction at CONST.IOU.OPTIMISTIC_TRANSACTION_ID, passed to the distance request plan of each distance copy */
    optimisticTransactionDraft: OnyxEntry<OnyxTypes.Transaction>;
};

async function bulkDuplicateReports({
    selectedReports: selectedReportsParam,
    allReports,
    allTransactions,
    searchData,
    allPolicies,
    allPolicyDrafts,
    allPolicyCategories,
    allPolicyTags,
    defaultExpensePolicy,
    activePolicyExpenseChat,
    ownerPersonalDetails,
    isASAPSubmitBetaEnabled,
    personalDetails,
    quickAction,
    policyRecentlyUsedCurrencies,
    isSelfTourViewed,
    transactionViolations,
    translate,
    recentWaypoints,
    currentUserLogin,
    currentUserAccountID,
    getActiveSessionAccountID,
    isTrackIntentUser,
    delegateAccountID,
    formatPhoneNumber,
    getCurrencyDecimals,
    conciergeChat,
    rules,
    isVendorMatchingBetaEnabled,
    personalDetailsByLogins,
    optimisticTransactionDraft,
}: BulkDuplicateReportsParams) {
    const transactionsByReportID = new Map<string, OnyxTypes.Transaction[]>();

    const allTransactionSources = Object.values(allTransactions ?? {}).filter((transaction): transaction is OnyxTypes.Transaction => !!transaction);
    if (searchData) {
        for (const key of Object.keys(searchData)) {
            if (isTransactionEntry(key)) {
                const txn = searchData[key];
                if (txn && typeof txn === 'object' && 'transactionID' in txn && !allTransactions?.[`${ONYXKEYS.COLLECTION.TRANSACTION}${txn.transactionID}`]) {
                    allTransactionSources.push(txn);
                }
            }
        }
    }

    for (const transaction of allTransactionSources) {
        if (!transaction || !transaction.reportID || transaction.pendingAction === CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE) {
            continue;
        }
        const list = transactionsByReportID.get(transaction.reportID) ?? [];
        list.push(transaction);
        transactionsByReportID.set(transaction.reportID, list);
    }

    const accountIDToName = buildAccountIDToNameMap(personalDetails ?? undefined);
    let hasDuplicatedReport = false;

    for (const selectedReport of selectedReportsParam) {
        const reportID = selectedReport.reportID;
        if (!reportID) {
            continue;
        }

        const snapshotReport = searchData?.[`${ONYXKEYS.COLLECTION.REPORT}${reportID}`];
        const onyxReport = allReports[`${ONYXKEYS.COLLECTION.REPORT}${reportID}`];
        const report: OnyxTypes.Report = snapshotReport ?? onyxReport ?? {...selectedReport, reportID};

        const reportTransactions = transactionsByReportID.get(reportID) ?? [];

        if (!snapshotReport && !onyxReport && reportTransactions.length === 0) {
            continue;
        }

        if (hasDuplicatedReport) {
            // Temporary until the backend exposes a single command that duplicates a whole selection. Until then,
            // let the previous report's optimistic writes apply before blocking the thread again.
            // eslint-disable-next-line no-await-in-loop
            await new Promise<void>((resolve) => {
                setTimeout(resolve, 0);
            });

            // Signing out clears Onyx, so the reports and policies captured above belong to an account that is no
            // longer active. Duplicating the rest of them would write the previous account's data under the new one.
            // eslint-disable-next-line no-await-in-loop
            if ((await getActiveSessionAccountID()) !== currentUserAccountID) {
                return;
            }
        }

        const reportPolicy = allPolicies?.[`${ONYXKEYS.COLLECTION.POLICY}${report.policyID}`];
        const isSourcePolicyValid = canCreateReportOnPolicy(reportPolicy, currentUserLogin);
        const chatReportID = report.chatReportID ?? report.parentReportID;
        const chatReport = chatReportID ? (searchData?.[`${ONYXKEYS.COLLECTION.REPORT}${chatReportID}`] ?? allReports[`${ONYXKEYS.COLLECTION.REPORT}${chatReportID}`]) : undefined;
        const useSourcePolicy = isSourcePolicyValid && !!chatReport;
        const targetPolicy = useSourcePolicy ? reportPolicy : defaultExpensePolicy;
        const parentChatReport = useSourcePolicy ? chatReport : activePolicyExpenseChat;
        const targetPolicyCategories = allPolicyCategories?.[`${ONYXKEYS.COLLECTION.POLICY_CATEGORIES}${targetPolicy?.id}`] ?? {};
        const targetPolicyTags = allPolicyTags?.[`${ONYXKEYS.COLLECTION.POLICY_TAGS}${targetPolicy?.id}`] ?? {};

        const participants = getMoneyRequestParticipantsFromReport(parentChatReport, currentUserAccountID);
        const participantsPolicyTags = getPolicyTagsSelector(participants)(allPolicyTags);

        duplicateReport({
            isVendorMatchingBetaEnabled,
            personalDetailsByLogins,
            sourceReport: report,
            sourceReportTransactions: reportTransactions,
            sourceReportName: report.reportName ?? '',
            targetPolicy: targetPolicy ?? undefined,
            targetPolicyCategories,
            targetPolicyTags,
            parentChatReport,
            ownerPersonalDetails,
            isASAPSubmitBetaEnabled,
            personalDetails,
            quickAction,
            policyRecentlyUsedCurrencies,
            isSelfTourViewed,
            transactionViolations,
            translate,
            recentWaypoints,
            shouldPlaySound: false,
            currentUserAccountID,
            currentUserLogin,
            isTrackIntentUser,
            delegateAccountID,
            formatPhoneNumber,
            getCurrencyDecimals,
            participantsPolicyTags,
            conciergeChat,
            rules,
            accountIDToName,
            policyDraft: allPolicyDrafts?.[`${ONYXKEYS.COLLECTION.POLICY_DRAFTS}${targetPolicy?.id}`],
            optimisticTransactionDraft,
        });

        hasDuplicatedReport = true;
    }

    playSound(SOUNDS.DONE);
}

export {
    getIOUActionForTransactions,
    mergeDuplicates,
    resolveDuplicates,
    duplicateExpenseTransaction,
    bulkDuplicateExpenses,
    duplicateReport,
    bulkDuplicateReports,
    planExpenseByType,
    commitDuplicateExpense,
};
export type {DuplicateReportParams, BulkDuplicateReportsParams};
