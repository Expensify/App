import type {PersonalDetailsByLogin} from '@components/PersonalDetailsByLoginProvider';

import type {CurrencyListActionsContextType} from '@hooks/useCurrencyList';

import * as API from '@libs/API';
import type {HoldMoneyRequestParams} from '@libs/API/parameters';
import {WRITE_COMMANDS} from '@libs/API/types';
import DateUtils from '@libs/DateUtils';
import {getMicroSecondOnyxErrorWithTranslationKey} from '@libs/ErrorUtils';
import Log from '@libs/Log';
import createDynamicRoute from '@libs/Navigation/helpers/dynamicRoutesUtils/createDynamicRoute';
import Navigation from '@libs/Navigation/Navigation';
import {buildOptimisticNextStep} from '@libs/NextStepUtils';
import * as NumberUtils from '@libs/NumberUtils';
import {getAllReportActions, getIOUActionForReportID, getIOUActionsByTransactionID, getOriginalMessage, isMoneyRequestAction} from '@libs/ReportActionsUtils';
import type {Ancestor} from '@libs/ReportUtils';
import {
    buildOptimisticCreatedReportAction,
    buildOptimisticCreatedReportForUnapprovedAction,
    buildOptimisticExpenseReport,
    buildOptimisticHoldReportAction,
    buildOptimisticHoldReportActionComment,
    buildOptimisticIOUReport,
    buildOptimisticReportPreview,
    buildOptimisticUnHoldReportAction,
    buildTransactionThread,
    generateReportID,
    getDisplayedReportID,
    getOptimisticDataForAncestors,
    getReimbursableTotal,
    getReportOrDraftReport,
    getUnheldReimbursableTotal,
    isExpenseReport,
    isPolicyExpenseChat as isPolicyExpenseChatReportUtil,
    isProcessingReport,
} from '@libs/ReportUtils';
import {getAmount, isOnHold, isScanFailedTransactionMovedOnPayment} from '@libs/TransactionUtils';

import {notifyNewAction} from '@userActions/Report/reportActionSubscribers';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import {DYNAMIC_ROUTES} from '@src/ROUTES';
import type * as OnyxTypes from '@src/types/onyx';
import type {Participant} from '@src/types/onyx/IOU';
import {isEmptyObject} from '@src/types/utils/EmptyObject';

import type {NullishDeep, OnyxCollection, OnyxEntry, OnyxUpdate} from 'react-native-onyx';

import Onyx from 'react-native-onyx';

/**
 * Put expense on HOLD
 * @returns The report with updated unheld totals, so bulk actions can pass them to the next call without waiting for Onyx.
 */
function putOnHold({
    transactionID,
    transaction,
    comment,
    initialReportID,
    initialReport,
    transactionReport,
    transactionReportActions,
    isOffline,
    currentUserLogin,
    currentUserAccountID,
    transactionViolations,
    isTrackIntentUser,
    delegateAccountID,
    rules,
    ancestors = [],
}: {
    transactionID: string;
    transaction: OnyxEntry<OnyxTypes.Transaction>;
    comment: string;
    initialReportID: string | undefined;
    initialReport: OnyxEntry<OnyxTypes.Report>;
    transactionReport: OnyxEntry<OnyxTypes.Report>;
    transactionReportActions: OnyxEntry<OnyxTypes.ReportActions>;
    isOffline: boolean;
    currentUserLogin: string;
    currentUserAccountID: number;
    transactionViolations: OnyxEntry<OnyxTypes.TransactionViolations>;
    isTrackIntentUser: boolean | undefined;
    delegateAccountID: number | undefined;
    rules: OnyxCollection<OnyxTypes.Rule>;
    ancestors?: Ancestor[];
}) {
    const currentTime = DateUtils.getDBTime();
    const reportID = initialReportID ?? generateReportID();
    const createdReportAction = buildOptimisticHoldReportAction(delegateAccountID, currentTime);
    const createdReportActionComment = buildOptimisticHoldReportActionComment(comment, delegateAccountID, DateUtils.addMillisecondsFromDateTime(currentTime, 1));
    const newViolation = {name: CONST.VIOLATIONS.HOLD, type: CONST.VIOLATION_TYPES.VIOLATION, showInReview: true};
    const updatedViolations = [...(transactionViolations ?? []), newViolation];
    const iouAction = getIOUActionForReportID(transaction?.reportID, transactionID);
    let createdThread: OnyxTypes.Report | undefined;

    // If there is no existing transaction thread report, we should create one
    // This way we ensure every held request has a dedicated thread for comments
    if (!initialReportID) {
        // Only chats of a workspace being created are ever drafts, so an expense report has none to resolve
        const moneyRequestReport = getReportOrDraftReport({reportID: transaction?.reportID, reportDraft: {}});
        createdThread = buildTransactionThread(iouAction, moneyRequestReport, currentUserAccountID, undefined, reportID);
    }

    const optimisticCreatedAction = buildOptimisticCreatedReportAction({emailCreatingAction: currentUserLogin});

    const optimisticData: Array<
        OnyxUpdate<
            | typeof ONYXKEYS.COLLECTION.REPORT
            | typeof ONYXKEYS.COLLECTION.REPORT_ACTIONS
            | typeof ONYXKEYS.COLLECTION.REPORT_METADATA
            | typeof ONYXKEYS.COLLECTION.TRANSACTION
            | typeof ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS
        >
    > = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${reportID}`,
            value: {
                [createdReportAction.reportActionID]: createdReportAction as OnyxTypes.ReportAction,
                [createdReportActionComment.reportActionID]: createdReportActionComment as OnyxTypes.ReportAction,
            },
        },
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}`,
            value: {
                pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE,
                comment: {
                    hold: createdReportAction.reportActionID,
                },
            },
        },
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}${transactionID}`,
            value: updatedViolations,
        },
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT}${reportID}`,
            value: {
                lastVisibleActionCreated: createdReportActionComment.created,
            },
        },
    ];

    let updatedTransactionReport = transactionReport;
    if (transactionReport && transactionReport.currency === transaction?.currency) {
        const isExpenseReportLocal = isExpenseReport(transactionReport);
        const coefficient = isExpenseReportLocal ? -1 : 1;
        const transactionAmount = getAmount(transaction, isExpenseReportLocal) * coefficient;
        const updatedUnheldTotals = {
            unheldTotal: (transactionReport.unheldTotal ?? 0) - transactionAmount,
            unheldNonReimbursableTotal: !transaction?.reimbursable ? (transactionReport.unheldNonReimbursableTotal ?? 0) - transactionAmount : transactionReport.unheldNonReimbursableTotal,
            unheldReimbursableTotal: transaction?.reimbursable ? getUnheldReimbursableTotal(transactionReport) - transactionAmount : getUnheldReimbursableTotal(transactionReport),
        };
        updatedTransactionReport = {...transactionReport, ...updatedUnheldTotals};
        optimisticData.push({
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT}${transactionReport.reportID}`,
            value: updatedUnheldTotals,
        });
    }

    optimisticData.push(
        ...getOptimisticDataForAncestors(
            ancestors,
            createdReportActionComment.created,
            CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD,
            createdReportActionComment.delegateAccountID ?? currentUserAccountID,
        ),
    );

    const successData: Array<
        OnyxUpdate<typeof ONYXKEYS.COLLECTION.TRANSACTION | typeof ONYXKEYS.COLLECTION.REPORT_ACTIONS | typeof ONYXKEYS.COLLECTION.REPORT | typeof ONYXKEYS.COLLECTION.REPORT_METADATA>
    > = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}`,
            value: {
                pendingAction: null,
            },
        },
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${reportID}`,
            value: {
                [createdReportAction.reportActionID]: {pendingAction: null},
                [createdReportActionComment.reportActionID]: {pendingAction: null},
            },
        },
    ];

    const failureData: Array<
        OnyxUpdate<
            | typeof ONYXKEYS.COLLECTION.TRANSACTION
            | typeof ONYXKEYS.COLLECTION.REPORT_ACTIONS
            | typeof ONYXKEYS.COLLECTION.REPORT
            | typeof ONYXKEYS.COLLECTION.REPORT_METADATA
            | typeof ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS
        >
    > = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}`,
            value: {
                pendingAction: null,
                comment: {
                    hold: null,
                },
                errors: getMicroSecondOnyxErrorWithTranslationKey('iou.error.genericHoldExpenseFailureMessage'),
            },
        },
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${reportID}`,
            value: {
                [createdReportAction.reportActionID]: null,
                [createdReportActionComment.reportActionID]: null,
            },
        },
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT}${reportID}`,
            value: {
                lastVisibleActionCreated: (createdThread ?? initialReport)?.lastVisibleActionCreated,
            },
        },
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}${transactionID}`,
            value: transactionViolations ?? null,
        },
    ];

    // If the transaction thread report wasn't created before, we create it optimistically
    if (createdThread) {
        createdThread.pendingFields = {
            createChat: CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD,
        };
        optimisticData.push(
            {
                onyxMethod: Onyx.METHOD.SET,
                key: `${ONYXKEYS.COLLECTION.REPORT}${reportID}`,
                value: createdThread,
            },
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${reportID}`,
                value: {[optimisticCreatedAction.reportActionID]: optimisticCreatedAction},
            },
            {
                onyxMethod: Onyx.METHOD.SET,
                key: `${ONYXKEYS.COLLECTION.REPORT_METADATA}${reportID}`,
                value: {
                    isOptimisticReport: true,
                },
            },
        );

        if (iouAction?.reportActionID) {
            // We link the IOU action to the new transaction thread by setting childReportID optimistically
            optimisticData.push({
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${createdThread.parentReportID}`,
                value: {[iouAction?.reportActionID]: {childReportID: reportID, childType: CONST.REPORT.TYPE.CHAT}},
            });
            // We reset the childReportID if the request fails
            failureData.push({
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${createdThread.parentReportID}`,
                value: {[iouAction?.reportActionID]: {childReportID: null, childType: null}},
            });
        }

        successData.push(
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${reportID}`,
                value: {[optimisticCreatedAction.reportActionID]: {pendingAction: null}},
            },
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.REPORT_METADATA}${reportID}`,
                value: {
                    isOptimisticReport: false,
                },
            },
        );

        failureData.push(
            {
                onyxMethod: Onyx.METHOD.SET,
                key: `${ONYXKEYS.COLLECTION.REPORT}${reportID}`,
                value: null,
            },
            {
                onyxMethod: Onyx.METHOD.SET,
                key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${reportID}`,
                value: null,
            },
            {
                onyxMethod: Onyx.METHOD.SET,
                key: `${ONYXKEYS.COLLECTION.REPORT_METADATA}${reportID}`,
                value: null,
            },
        );
    }

    // Holding only changes the next step of an open report. For other statuses it would rebuild the step the report already has.
    if (transactionReport && (transactionReport.statusNum ?? CONST.REPORT.STATUS_NUM.OPEN) === CONST.REPORT.STATUS_NUM.OPEN) {
        const optimisticNextStep = buildOptimisticNextStep({
            report: transactionReport,
            predictedNextStatus: CONST.REPORT.STATUS_NUM.OPEN,
            shouldFixViolations: true,
            currentUserAccountIDParam: currentUserAccountID,
            currentUserEmailParam: currentUserLogin,
            isTrackIntentUser,
            rules,
            personalDetailsByLogins: undefined,
        });

        optimisticData.push({
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT}${transactionReport.reportID}`,
            value: {
                nextStep: optimisticNextStep,
                pendingFields: {
                    nextStep: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE,
                },
            },
        });

        successData.push({
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT}${transactionReport.reportID}`,
            value: {
                pendingFields: {
                    nextStep: null,
                },
            },
        });

        failureData.push({
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT}${transactionReport.reportID}`,
            value: {
                nextStep: transactionReport.nextStep ?? null,
                pendingFields: {
                    nextStep: null,
                },
            },
        });
    }

    const params: HoldMoneyRequestParams = {
        transactionID,
        comment,
        reportActionID: createdReportAction.reportActionID,
        commentReportActionID: createdReportActionComment.reportActionID,
    };

    if (!initialReportID) {
        params.transactionThreadReportID = reportID;
        params.createdReportActionIDForThread = optimisticCreatedAction.reportActionID;
    }

    API.write(WRITE_COMMANDS.HOLD_MONEY_REQUEST, params, {optimisticData, successData, failureData});

    const currentReportID = getDisplayedReportID(reportID, isOffline, transactionReportActions);
    Navigation.setNavigationActionToMicrotaskQueue(() => notifyNewAction(currentReportID, undefined, true));
    return updatedTransactionReport;
}

function putTransactionsOnHold({
    transactionsID,
    allReports,
    comment,
    reportID,
    reportActions,
    isOffline,
    currentUserLogin,
    currentUserAccountID,
    allTransactionViolations,
    transactions,
    isTrackIntentUser,
    delegateAccountID,
    rules,
    ancestors = [],
}: {
    transactionsID: string[];
    allReports: OnyxCollection<OnyxTypes.Report>;
    comment: string;
    reportID: string;
    reportActions: OnyxEntry<OnyxTypes.ReportActions>;
    isOffline: boolean;
    currentUserLogin: string;
    currentUserAccountID: number;
    allTransactionViolations: OnyxCollection<OnyxTypes.TransactionViolations>;
    transactions: OnyxTypes.Transaction[];
    isTrackIntentUser: boolean | undefined;
    delegateAccountID: number | undefined;
    rules: OnyxCollection<OnyxTypes.Rule>;
    ancestors?: Ancestor[];
}) {
    const transactionsByID = new Map(transactions.map((t) => [t.transactionID, t]));
    const iouActionsByTransactionID = reportID ? getIOUActionsByTransactionID(getAllReportActions(reportID)) : undefined;
    // allReports was read before the loop, so each hold starts from the totals the previous hold on the same report
    // returned. Otherwise every hold subtracts from the original totals and the last one overwrites the others.
    const updatedReports = new Map<string, OnyxTypes.Report>();

    for (const transactionID of transactionsID) {
        const {childReportID} = iouActionsByTransactionID?.get(transactionID) ?? {};
        const transactionViolations = allTransactionViolations?.[`${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}${transactionID}`];
        const transaction = transactionsByID.get(transactionID);
        const transactionReportKey = `${ONYXKEYS.COLLECTION.REPORT}${transaction?.reportID}`;

        const updatedReport = putOnHold({
            transactionID,
            transaction,
            comment,
            initialReportID: childReportID,
            initialReport: allReports?.[`${ONYXKEYS.COLLECTION.REPORT}${childReportID}`],
            transactionReport: updatedReports.get(transactionReportKey) ?? allReports?.[transactionReportKey],
            transactionReportActions: reportActions,
            isOffline,
            currentUserLogin,
            currentUserAccountID,
            transactionViolations,
            isTrackIntentUser,
            delegateAccountID,
            rules,
            ancestors,
        });
        if (updatedReport) {
            updatedReports.set(transactionReportKey, updatedReport);
        }
    }
}

/**
 * Remove expense from HOLD
 * @returns The report with updated unheld totals, so bulk actions can pass them to the next call without waiting for Onyx.
 */
function unholdRequest({
    transactionID,
    reportID,
    transactionReport: iouReport,
    transactionReportActions,
    report,
    transaction,
    policy,
    isOffline,
    currentUserLogin,
    currentUserAccountID,
    transactionViolations,
    isTrackIntentUser,
    delegateAccountID,
    rules,
}: {
    transactionID: string;
    /** The transaction thread report ID the unhold action belongs to. Always set, so optimistic updates never target an undefined key. */
    reportID: string;
    transactionReport: OnyxEntry<OnyxTypes.Report>;
    /** All actions of `transactionReport`. Its expenses are counted from them, so a missing or repeated one announces the unhold on the wrong report. */
    transactionReportActions: OnyxEntry<OnyxTypes.ReportActions>;
    /** Only used to roll back lastVisibleActionCreated on API failure. */
    report: OnyxEntry<OnyxTypes.Report>;
    transaction: OnyxEntry<OnyxTypes.Transaction>;
    policy: OnyxEntry<OnyxTypes.Policy>;
    isOffline: boolean;
    currentUserLogin: string;
    currentUserAccountID: number;
    transactionViolations: OnyxEntry<OnyxTypes.TransactionViolations>;
    isTrackIntentUser: boolean | undefined;
    delegateAccountID: number | undefined;
    rules: OnyxCollection<OnyxTypes.Rule>;
}) {
    const createdReportAction = buildOptimisticUnHoldReportAction(delegateAccountID);
    const updatedTransactionViolations = transactionViolations?.filter((violation) => violation.name !== CONST.VIOLATIONS.HOLD) ?? [];

    const optimisticData: Array<
        OnyxUpdate<typeof ONYXKEYS.COLLECTION.REPORT_ACTIONS | typeof ONYXKEYS.COLLECTION.TRANSACTION | typeof ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS | typeof ONYXKEYS.COLLECTION.REPORT>
    > = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${reportID}`,
            value: {
                [createdReportAction.reportActionID]: createdReportAction as OnyxTypes.ReportAction,
            },
        },
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}`,
            value: {
                pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE,
                comment: {
                    hold: null,
                },
            },
        },
        {
            onyxMethod: Onyx.METHOD.SET,
            key: `${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}${transactionID}`,
            value: updatedTransactionViolations,
        },
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT}${reportID}`,
            value: {
                lastVisibleActionCreated: createdReportAction.created,
            },
        },
    ];

    let updatedTransactionReport = iouReport;
    if (iouReport && iouReport.currency === transaction?.currency) {
        const isExpenseReportLocal = isExpenseReport(iouReport);
        const coefficient = isExpenseReportLocal ? -1 : 1;
        const transactionAmount = getAmount(transaction, isExpenseReportLocal) * coefficient;
        const updatedUnheldTotals = {
            unheldTotal: (iouReport.unheldTotal ?? 0) + transactionAmount,
            unheldNonReimbursableTotal: !transaction?.reimbursable ? (iouReport.unheldNonReimbursableTotal ?? 0) + transactionAmount : iouReport.unheldNonReimbursableTotal,
            unheldReimbursableTotal: transaction?.reimbursable ? getUnheldReimbursableTotal(iouReport) + transactionAmount : getUnheldReimbursableTotal(iouReport),
        };
        updatedTransactionReport = {...iouReport, ...updatedUnheldTotals};
        optimisticData.push({
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT}${iouReport.reportID}`,
            value: updatedUnheldTotals,
        });
    }

    const successData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.TRANSACTION | typeof ONYXKEYS.COLLECTION.REPORT | typeof ONYXKEYS.COLLECTION.REPORT_ACTIONS>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}`,
            value: {
                pendingAction: null,
                comment: {
                    hold: null,
                },
            },
        },
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${reportID}`,
            value: {
                [createdReportAction.reportActionID]: {pendingAction: null},
            },
        },
    ];

    const failureData: Array<
        OnyxUpdate<typeof ONYXKEYS.COLLECTION.REPORT_ACTIONS | typeof ONYXKEYS.COLLECTION.TRANSACTION | typeof ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS | typeof ONYXKEYS.COLLECTION.REPORT>
    > = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${reportID}`,
            value: {
                [createdReportAction.reportActionID]: null,
            },
        },
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}`,
            value: {
                pendingAction: null,
                errors: getMicroSecondOnyxErrorWithTranslationKey('iou.error.genericUnholdExpenseFailureMessage'),
                comment: {
                    hold: transaction?.comment?.hold,
                },
            },
        },
        {
            onyxMethod: Onyx.METHOD.SET,
            key: `${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}${transactionID}`,
            value: transactionViolations ?? null,
        },
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT}${reportID}`,
            value: {
                lastVisibleActionCreated: report?.lastVisibleActionCreated,
            },
        },
    ];

    // Unholding only changes the next step of an open report. For other statuses it would rebuild the step the report already has.
    if (iouReport && (iouReport.statusNum ?? CONST.REPORT.STATUS_NUM.OPEN) === CONST.REPORT.STATUS_NUM.OPEN) {
        const optimisticNextStep = buildOptimisticNextStep({
            report: iouReport,
            policy,
            predictedNextStatus: CONST.REPORT.STATUS_NUM.OPEN,
            shouldFixViolations: updatedTransactionViolations.length > 0,
            currentUserAccountIDParam: currentUserAccountID,
            currentUserEmailParam: currentUserLogin,
            isTrackIntentUser,
            rules,
            personalDetailsByLogins: undefined,
        });

        optimisticData.push({
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT}${iouReport.reportID}`,
            value: {
                nextStep: optimisticNextStep,
                pendingFields: {
                    nextStep: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE,
                },
            },
        });

        successData.push({
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT}${iouReport.reportID}`,
            value: {
                pendingFields: {
                    nextStep: null,
                },
            },
        });

        failureData.push({
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT}${iouReport.reportID}`,
            value: {
                nextStep: iouReport.nextStep ?? null,
                pendingFields: {
                    nextStep: null,
                },
            },
        });
    }

    API.write(
        WRITE_COMMANDS.UNHOLD_MONEY_REQUEST,
        {
            transactionID,
            reportActionID: createdReportAction.reportActionID,
        },
        {optimisticData, successData, failureData},
    );

    const currentReportID = getDisplayedReportID(reportID, isOffline, transactionReportActions);
    notifyNewAction(currentReportID, undefined, true);
    return updatedTransactionReport;
}

type OptimisticHoldReportExpenseActionID = {
    optimisticReportActionID: string;
    oldReportActionID: string;
};

function getHoldReportActionsAndTransactions(
    reportID: string | undefined,
    iouReport: OnyxEntry<OnyxTypes.Report>,
    iouReportTransactions: OnyxTypes.Transaction[],
    shouldMoveHeldTransactions = true,
    shouldMoveScanFailedTransactions = false,
) {
    const iouReportTransactionsByID = new Map(iouReportTransactions.map((transaction) => [transaction.transactionID, transaction]));
    const iouReportActions = getAllReportActions(reportID);
    const holdReportActions: Array<OnyxTypes.ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.IOU>> = [];
    const holdTransactions: OnyxTypes.Transaction[] = [];

    for (const action of Object.values(iouReportActions)) {
        if (!isMoneyRequestAction(action)) {
            continue;
        }

        const transactionID = getOriginalMessage(action)?.IOUTransactionID;
        const transaction = transactionID ? iouReportTransactionsByID.get(transactionID) : undefined;

        if (!transaction) {
            continue;
        }

        const isHeld = shouldMoveHeldTransactions && !!transaction.comment?.hold;
        const isScanFailed = shouldMoveScanFailedTransactions && isScanFailedTransactionMovedOnPayment(transaction, iouReport);

        if (isHeld || isScanFailed) {
            holdReportActions.push(action);
            holdTransactions.push(transaction);
        }
    }

    return {holdReportActions, holdTransactions};
}

type OptimisticReportActionCopyIDs = Record<string, string>;

/**
 * Gets duplicate workflow actions for a partial expense report.
 * Used when splitting held expenses into a new partial report to maintain action history.
 *
 * @param sourceReportID - The ID of the original report to copy actions from
 * @param targetReportID - The ID of the new partial expense report to copy actions to
 * @returns A tuple of [optimisticData, successData, failureData, duplicatedReportActionIDs]
 */
function getDuplicateActionsForPartialReport(
    sourceReportID: string | undefined,
    targetReportID: string | undefined,
): [
    Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.REPORT_ACTIONS>>,
    Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.REPORT_ACTIONS>>,
    Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.REPORT_ACTIONS>>,
    OptimisticReportActionCopyIDs,
] {
    const optimisticData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.REPORT_ACTIONS>> = [];
    const successData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.REPORT_ACTIONS>> = [];
    const failureData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.REPORT_ACTIONS>> = [];
    const optimisticReportActionCopyIDs: OptimisticReportActionCopyIDs = {};

    if (!sourceReportID || !targetReportID) {
        return [optimisticData, successData, failureData, optimisticReportActionCopyIDs];
    }

    const sourceReportActions = getAllReportActions(sourceReportID);

    const workflowActionTypes = CONST.REPORT.WORKFLOW_ACTIONS;

    const copiedActions: Record<string, OnyxTypes.ReportAction> = {};
    const copiedActionsSuccess: OnyxCollection<NullishDeep<OnyxTypes.ReportAction>> = {};
    const copiedActionsFailure: Record<string, null> = {};

    for (const action of Object.values(sourceReportActions)) {
        if (action && (workflowActionTypes as readonly string[]).includes(action.actionName)) {
            const newActionID = NumberUtils.rand64();
            copiedActions[newActionID] = {
                ...action,
                reportActionID: newActionID,
                reportID: targetReportID,
                pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD,
            };
            copiedActionsSuccess[newActionID] = {
                pendingAction: null,
            };
            copiedActionsFailure[newActionID] = null;
            optimisticReportActionCopyIDs[action.reportActionID] = newActionID;
        }
    }

    if (Object.keys(copiedActions).length > 0) {
        optimisticData.push({
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${targetReportID}`,
            value: copiedActions,
        });

        successData.push({
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${targetReportID}`,
            value: copiedActionsSuccess,
        });

        failureData.push({
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${targetReportID}`,
            value: copiedActionsFailure,
        });
    }

    return [optimisticData, successData, failureData, optimisticReportActionCopyIDs];
}

function getReportFromHoldRequestsOnyxData({
    chatReport,
    iouReport,
    recipient,
    policy,
    createdTimestamp,
    isASAPSubmitBetaEnabled,
    isApprovalFlow = false,
    delegateAccountID,
    getCurrencyDecimals,
    shouldMoveHeldTransactions = true,
    shouldMoveScanFailedTransactions = false,
    rules,
    personalDetailsByLogins,
    iouReportTransactions,
}: {
    chatReport: OnyxEntry<OnyxTypes.Report>;
    iouReport: OnyxEntry<OnyxTypes.Report>;

    /** All transactions on the IOU report. The held and scan-failed ones are picked from these. */
    iouReportTransactions: OnyxTypes.Transaction[];
    recipient: Participant;
    policy: OnyxEntry<OnyxTypes.Policy>;
    createdTimestamp?: string;
    isASAPSubmitBetaEnabled: boolean;
    isApprovalFlow?: boolean;
    delegateAccountID: number | undefined;
    getCurrencyDecimals: CurrencyListActionsContextType['getCurrencyDecimals'];
    shouldMoveHeldTransactions?: boolean;
    shouldMoveScanFailedTransactions?: boolean;
    rules: OnyxCollection<OnyxTypes.Rule>;
    personalDetailsByLogins: PersonalDetailsByLogin | undefined;
}): {
    optimisticHoldReportID: string;
    optimisticHoldActionID: string;
    optimisticCreatedReportForUnapprovedTransactionsActionID: string | undefined;
    optimisticHoldReportExpenseActionIDs: OptimisticHoldReportExpenseActionID[];
    optimisticReportActionCopyIDs: OptimisticReportActionCopyIDs;
    optimisticData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.REPORT | typeof ONYXKEYS.COLLECTION.REPORT_ACTIONS | typeof ONYXKEYS.COLLECTION.TRANSACTION>>;
    successData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.REPORT_ACTIONS>>;
    failureData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.REPORT | typeof ONYXKEYS.COLLECTION.REPORT_ACTIONS | typeof ONYXKEYS.COLLECTION.TRANSACTION>>;
} {
    const {holdReportActions, holdTransactions} = getHoldReportActionsAndTransactions(
        iouReport?.reportID,
        iouReport,
        iouReportTransactions,
        shouldMoveHeldTransactions,
        shouldMoveScanFailedTransactions,
    );
    const firstHoldTransaction = holdTransactions.at(0);
    const newParentReportActionID = NumberUtils.rand64();

    const coefficient = isExpenseReport(iouReport) ? -1 : 1;
    // In the approve-held-expenses flow chatReport can be missing, so fall back to the iouReport:
    // an expense report still needs an optimistic expense report built from iouReport's chatReportID,
    // and the chat-report Onyx updates below are skipped entirely when chatReport is undefined.
    const isPolicyExpenseChat = isPolicyExpenseChatReportUtil(chatReport) || isExpenseReport(iouReport);
    const chatReportID = chatReport?.reportID ?? iouReport?.chatReportID;
    const holdReimbursable = getReimbursableTotal(iouReport) - getUnheldReimbursableTotal(iouReport);
    const holdNonReimbursable = (iouReport?.nonReimbursableTotal ?? 0) - (iouReport?.unheldNonReimbursableTotal ?? 0);

    // Scan-failed expenses only move out when they have no amount, so they carry nothing over to the new report and
    // leave the totals of the report they came from untouched.
    const holdAmount = shouldMoveScanFailedTransactions ? 0 : (holdReimbursable + holdNonReimbursable) * coefficient;
    const holdNonReimbursableAmount = shouldMoveScanFailedTransactions ? 0 : holdNonReimbursable * coefficient;

    // Pass held transactions for formula computation (e.g., {report:startdate})
    const reportTransactions: Record<string, OnyxTypes.Transaction> = {};
    for (const holdTransaction of holdTransactions) {
        if (holdTransaction?.transactionID) {
            reportTransactions[holdTransaction.transactionID] = holdTransaction;
        }
    }

    const optimisticExpenseReport = isPolicyExpenseChat
        ? buildOptimisticExpenseReport({
              chatReportID,
              policyID: chatReport?.policyID ?? iouReport?.policyID,
              payeeAccountID: recipient.accountID ?? 1,
              total: holdAmount,
              currency: iouReport?.currency ?? '',
              nonReimbursableTotal: holdNonReimbursableAmount,
              parentReportActionID: newParentReportActionID,
              isASAPSubmitBetaEnabled,
              reportTransactions,
              createdTimestamp,
              getCurrencyDecimals,
              rules,
              personalDetailsByLogins: personalDetailsByLogins ?? {},
          })
        : buildOptimisticIOUReport(
              iouReport?.ownerAccountID ?? CONST.DEFAULT_NUMBER_ID,
              iouReport?.managerID ?? CONST.DEFAULT_NUMBER_ID,
              holdAmount,
              chatReportID,
              iouReport?.currency ?? '',
              getCurrencyDecimals,
              false,
              newParentReportActionID,
              undefined,
              createdTimestamp,
          );

    const optimisticExpenseReportPreview = chatReport
        ? buildOptimisticReportPreview(
              chatReport,
              optimisticExpenseReport,
              getCurrencyDecimals,
              delegateAccountID,
              '',
              firstHoldTransaction,
              optimisticExpenseReport.reportID,
              newParentReportActionID,
          )
        : undefined;

    const optimisticChatReportData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.REPORT>> = [];
    const optimisticChatReportActionData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.REPORT_ACTIONS>> = [];
    const successChatReportActionData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.REPORT_ACTIONS>> = [];
    const failureChatReportData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.REPORT>> = [];
    const failureChatReportActionData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.REPORT_ACTIONS>> = [];
    if (chatReport && optimisticExpenseReportPreview) {
        optimisticChatReportData.push({
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT}${chatReport.reportID}`,
            value: {
                iouReportID: optimisticExpenseReport.reportID,
                lastVisibleActionCreated: optimisticExpenseReportPreview.created,
            },
        });
        optimisticChatReportActionData.push({
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${chatReport.reportID}`,
            value: {
                [optimisticExpenseReportPreview.reportActionID]: optimisticExpenseReportPreview,
            },
        });
        successChatReportActionData.push({
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${chatReport.reportID}`,
            value: {
                [optimisticExpenseReportPreview.reportActionID]: {
                    pendingAction: null,
                },
            },
        });
        failureChatReportData.push({
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT}${chatReport.reportID}`,
            value: {
                iouReportID: chatReport.iouReportID,
                lastVisibleActionCreated: chatReport.lastVisibleActionCreated,
            },
        });
        failureChatReportActionData.push({
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${chatReport.reportID}`,
            value: {
                [optimisticExpenseReportPreview.reportActionID]: null,
            },
        });
    }

    let optimisticCreatedReportForUnapprovedAction: OnyxTypes.ReportAction | null = null;
    if (isApprovalFlow) {
        optimisticCreatedReportForUnapprovedAction = buildOptimisticCreatedReportForUnapprovedAction(optimisticExpenseReport.reportID, iouReport?.reportID);
    }

    const updateHeldReports: Record<string, Pick<OnyxTypes.Report, 'parentReportActionID' | 'parentReportID' | 'chatReportID'>> = {};
    const revertHeldReports: Record<string, Pick<OnyxTypes.Report, 'parentReportActionID' | 'parentReportID' | 'chatReportID'>> = {};
    const addHoldReportActions: OnyxTypes.ReportActions = {};
    const addHoldReportActionsSuccess: OnyxCollection<NullishDeep<OnyxTypes.ReportAction>> = {};
    const deleteHoldReportActions: Record<string, Pick<OnyxTypes.ReportAction, 'message'>> = {};
    const optimisticHoldReportExpenseActionIDs: OptimisticHoldReportExpenseActionID[] = [];

    for (const holdReportAction of holdReportActions) {
        const originalMessage = getOriginalMessage(holdReportAction);

        deleteHoldReportActions[holdReportAction.reportActionID] = {
            message: [
                {
                    deleted: DateUtils.getDBTime(),
                    type: CONST.REPORT.MESSAGE.TYPE.TEXT,
                    text: '',
                },
            ],
        };

        const reportActionID = NumberUtils.rand64();
        addHoldReportActions[reportActionID] = {
            ...holdReportAction,
            reportActionID,
            reportID: optimisticExpenseReport.reportID,
            originalMessage,
            pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD,
        };
        addHoldReportActionsSuccess[reportActionID] = {
            pendingAction: null,
        };

        optimisticHoldReportExpenseActionIDs.push({optimisticReportActionID: reportActionID, oldReportActionID: holdReportAction.reportActionID});

        const heldReport = getReportOrDraftReport({reportID: holdReportAction.childReportID, reportDraft: {}});
        if (heldReport) {
            updateHeldReports[`${ONYXKEYS.COLLECTION.REPORT}${heldReport.reportID}`] = {
                parentReportActionID: reportActionID,
                parentReportID: optimisticExpenseReport.reportID,
                chatReportID: optimisticExpenseReport.reportID,
            };
            revertHeldReports[`${ONYXKEYS.COLLECTION.REPORT}${heldReport.reportID}`] = {
                parentReportActionID: heldReport.parentReportActionID,
                parentReportID: heldReport.parentReportID,
                chatReportID: heldReport.chatReportID,
            };
        }
    }

    const updateHeldTransactions: Record<string, Pick<OnyxTypes.Transaction, 'reportID'>> = {};
    for (const transaction of holdTransactions) {
        updateHeldTransactions[`${ONYXKEYS.COLLECTION.TRANSACTION}${transaction.transactionID}`] = {
            reportID: optimisticExpenseReport.reportID,
        };
    }

    const isApprovalEnabled = policy ? policy.approvalMode && policy.approvalMode !== CONST.POLICY.APPROVAL_MODE.OPTIONAL : false;

    // Held transactions just moved out, leaving total/nonReimbursableTotal stale on this report —
    // offline consumers (e.g. the Pay button) would read the wrong amount until server reconciles.
    // unheldTotal stays as-is: every remaining transaction is unheld, so it already equals the new total.
    const shouldUpdateOriginalReportTotals = !shouldMoveScanFailedTransactions && holdTransactions.length > 0 && iouReport?.unheldTotal !== undefined;

    const optimisticData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.REPORT | typeof ONYXKEYS.COLLECTION.REPORT_ACTIONS | typeof ONYXKEYS.COLLECTION.TRANSACTION>> = [
        ...optimisticChatReportData,
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT}${optimisticExpenseReport.reportID}`,
            value: {
                ...optimisticExpenseReport,
                unheldTotal: 0,
                unheldNonReimbursableTotal: 0,
                unheldReimbursableTotal: 0,
                ...(isProcessingReport(iouReport) && isApprovalEnabled
                    ? {
                          stateNum: CONST.REPORT.STATE_NUM.SUBMITTED,
                          statusNum: CONST.REPORT.STATUS_NUM.SUBMITTED,
                      }
                    : {}),
            },
        },
        ...optimisticChatReportActionData,
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${iouReport?.reportID}`,
            value: deleteHoldReportActions,
        },
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${optimisticExpenseReport.reportID}`,
            value: addHoldReportActions,
        },
        {
            onyxMethod: Onyx.METHOD.MERGE_COLLECTION,
            key: `${ONYXKEYS.COLLECTION.REPORT}`,
            value: updateHeldReports,
        },
        {
            onyxMethod: Onyx.METHOD.MERGE_COLLECTION,
            key: `${ONYXKEYS.COLLECTION.TRANSACTION}`,
            value: updateHeldTransactions,
        },
    ];

    if (shouldUpdateOriginalReportTotals) {
        optimisticData.push({
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT}${iouReport?.reportID}`,
            value: {
                total: iouReport?.unheldTotal ?? 0,
                nonReimbursableTotal: iouReport?.unheldNonReimbursableTotal ?? 0,
                reimbursableTotal: getUnheldReimbursableTotal(iouReport),
            },
        });
    }

    const bringReportActionsBack: Record<string, OnyxTypes.ReportAction> = {};
    for (const reportAction of holdReportActions) {
        bringReportActionsBack[reportAction.reportActionID] = reportAction;
    }

    const bringHeldTransactionsBack: Record<string, OnyxTypes.Transaction> = {};
    for (const transaction of holdTransactions) {
        bringHeldTransactionsBack[`${ONYXKEYS.COLLECTION.TRANSACTION}${transaction.transactionID}`] = transaction;
    }

    const successData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.REPORT_ACTIONS>> = [
        ...successChatReportActionData,
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${optimisticExpenseReport.reportID}`,
            value: addHoldReportActionsSuccess,
        },
    ];

    const failureData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.REPORT | typeof ONYXKEYS.COLLECTION.REPORT_ACTIONS | typeof ONYXKEYS.COLLECTION.TRANSACTION>> = [
        ...failureChatReportData,
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT}${optimisticExpenseReport.reportID}`,
            value: null,
        },
        ...failureChatReportActionData,
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${iouReport?.reportID}`,
            value: bringReportActionsBack,
        },
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${optimisticExpenseReport.reportID}`,
            value: null,
        },
        {
            onyxMethod: Onyx.METHOD.MERGE_COLLECTION,
            key: `${ONYXKEYS.COLLECTION.TRANSACTION}`,
            value: bringHeldTransactionsBack,
        },
        {
            onyxMethod: Onyx.METHOD.MERGE_COLLECTION,
            key: `${ONYXKEYS.COLLECTION.REPORT}`,
            value: revertHeldReports,
        },
    ];

    if (shouldUpdateOriginalReportTotals) {
        failureData.push({
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT}${iouReport?.reportID}`,
            value: {
                total: iouReport?.total,
                nonReimbursableTotal: iouReport?.nonReimbursableTotal,
                reimbursableTotal: iouReport?.reimbursableTotal,
            },
        });
    }

    // Copy submission/approval actions to the new report
    const [copiedActionsOptimistic, copiedActionsSuccess, copiedActionsFailure, optimisticReportActionCopyIDs] = getDuplicateActionsForPartialReport(
        iouReport?.reportID,
        optimisticExpenseReport.reportID,
    );
    // Only copy the report action for approval flow
    if (isApprovalFlow && !isEmptyObject(optimisticReportActionCopyIDs)) {
        optimisticData.push(...copiedActionsOptimistic);
        successData.push(...copiedActionsSuccess);
        failureData.push(...copiedActionsFailure);
    }
    // add optimistic system message explaining the created report for unapproved transactions
    if (isApprovalFlow && optimisticCreatedReportForUnapprovedAction) {
        optimisticData.push({
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${optimisticExpenseReport.reportID}`,
            value: {
                [optimisticCreatedReportForUnapprovedAction.reportActionID]: optimisticCreatedReportForUnapprovedAction,
            },
        });

        successData.push({
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${optimisticExpenseReport.reportID}`,
            value: {
                [optimisticCreatedReportForUnapprovedAction.reportActionID]: {
                    pendingAction: null,
                    isOptimisticAction: null,
                },
            },
        });

        failureData.push({
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${optimisticExpenseReport.reportID}`,
            value: {
                [optimisticCreatedReportForUnapprovedAction.reportActionID]: null,
            },
        });
    }

    return {
        optimisticData,
        optimisticHoldActionID: optimisticExpenseReportPreview?.reportActionID ?? newParentReportActionID,
        optimisticCreatedReportForUnapprovedTransactionsActionID: optimisticCreatedReportForUnapprovedAction?.reportActionID,
        failureData,
        successData,
        optimisticHoldReportID: optimisticExpenseReport.reportID,
        optimisticHoldReportExpenseActionIDs,
        optimisticReportActionCopyIDs,
    };
}

/**
 * Takes the expense off hold when it is already on hold, otherwise opens the hold reason flow.
 */
function changeMoneyRequestHoldStatus({
    reportAction,
    iouTransaction,
    iouTransactionReport,
    iouTransactionReportActions,
    reportActionChildReport,
    policy,
    isOffline,
    currentUserLogin,
    currentUserAccountID,
    transactionViolations,
    isTrackIntentUser,
    delegateAccountID,
    rules,
}: {
    reportAction: OnyxEntry<OnyxTypes.ReportAction>;
    iouTransaction: OnyxEntry<OnyxTypes.Transaction>;
    iouTransactionReport: OnyxEntry<OnyxTypes.Report>;
    iouTransactionReportActions: OnyxEntry<OnyxTypes.ReportActions>;
    reportActionChildReport: OnyxEntry<OnyxTypes.Report>;
    policy: OnyxEntry<OnyxTypes.Policy>;
    isOffline: boolean;
    currentUserLogin: string;
    currentUserAccountID: number;
    transactionViolations: OnyxEntry<OnyxTypes.TransactionViolations>;
    isTrackIntentUser: boolean | undefined;
    delegateAccountID: number | undefined;
    rules: OnyxCollection<OnyxTypes.Rule>;
}) {
    if (!isMoneyRequestAction(reportAction)) {
        return;
    }
    const moneyRequestReportID = reportAction?.reportID;

    const moneyRequestReport = getReportOrDraftReport({reportID: String(moneyRequestReportID), reportDraft: {}});
    if (!moneyRequestReportID || !moneyRequestReport) {
        return;
    }

    const transactionID = getOriginalMessage(reportAction)?.IOUTransactionID;

    if (!transactionID || !iouTransaction) {
        Log.warn('Missing transactionID or iouTransaction during the change of the money request hold status');
        return;
    }

    if (isOnHold(iouTransaction)) {
        if (reportAction.childReportID) {
            unholdRequest({
                transactionID,
                transaction: iouTransaction,
                reportID: reportAction.childReportID,
                transactionReport: iouTransactionReport,
                transactionReportActions: iouTransactionReportActions,
                report: reportActionChildReport,
                policy,
                isOffline,
                currentUserLogin,
                currentUserAccountID,
                transactionViolations,
                isTrackIntentUser,
                delegateAccountID,
                rules,
            });
        } else {
            Log.warn('Missing reportAction.childReportID during money request unhold');
        }
    } else {
        Navigation.navigate(createDynamicRoute(DYNAMIC_ROUTES.MONEY_REQUEST_HOLD_REASON.getRoute(transactionID, reportAction.childReportID)));
    }
}

export {changeMoneyRequestHoldStatus, getReportFromHoldRequestsOnyxData, putOnHold, putTransactionsOnHold, unholdRequest};
