import type {LocaleContextProps} from '@components/LocaleContextProvider';
import type {PersonalDetailsByLogin} from '@components/PersonalDetailsByLoginProvider';

import type {CurrencyListActionsContextType} from '@hooks/useCurrencyList';

import * as API from '@libs/API';
import type {
    AddReportApproverParams,
    ApproveMoneyRequestParams,
    AssignReportToMeParams,
    ReopenReportParams,
    RetractReportParams,
    SubmitReportParams,
    UnapproveExpenseReportParams,
} from '@libs/API/parameters';
import {WRITE_COMMANDS} from '@libs/API/types';
import {getMicroSecondOnyxErrorWithTranslationKey} from '@libs/ErrorUtils';
import Navigation from '@libs/Navigation/Navigation';
import {getIsOffline} from '@libs/NetworkState';
import {buildOptimisticNextStep} from '@libs/NextStepUtils';
import {
    getAccountIDForSubmitManagerEmail,
    getSubmitReportManagerAccountID,
    hasDynamicExternalWorkflow,
    isSubmitAndClose,
    isSubmitPolicy,
    isSubmitterApproveBlockedOnSubmitWorkspace,
} from '@libs/PolicyUtils';
import {getAllReportActions, getReportActionHtml, getReportActionText, isCreatedAction} from '@libs/ReportActionsUtils';
import {
    buildOptimisticApprovedReportAction,
    buildOptimisticChangeApproverReportAction,
    buildOptimisticReopenedReportAction,
    buildOptimisticRetractedReportAction,
    buildOptimisticSubmittedReportAction,
    buildOptimisticUnapprovedReportAction,
    getNextApproverAccountID,
    getReimbursableTotal,
    getReportOrDraftReport,
    getReportMetadata,
    getUnheldReimbursableTotal,
    hasHeldExpenses as hasHeldExpensesReportUtils,
    hasOutstandingChildRequest,
    shouldShowMarkAsDone,
} from '@libs/ReportUtils';
import playSound, {SOUNDS} from '@libs/Sound';
import {shouldRestrictUserBillableActions} from '@libs/SubscriptionUtils';
import {isDuplicate, isOnHold} from '@libs/TransactionUtils';
import {isValidAccountRoute} from '@libs/ValidationUtils';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import ROUTES from '@src/ROUTES';
import type * as OnyxTypes from '@src/types/onyx';
import type {OnyxData} from '@src/types/onyx/Request';
import type ReportActionAttempt from '@src/types/ReportActionAttempt';
import {isEmptyObject} from '@src/types/utils/EmptyObject';

import type {OnyxCollection, OnyxEntry, OnyxUpdate} from 'react-native-onyx';
import type {ValueOf} from 'type-fest';

import Onyx from 'react-native-onyx';

import type AdditionalPayOnyxData from './types/AdditionalPayOnyxData';

import {getReportFromHoldRequestsOnyxData} from './Hold';
import mergeAdditionalPayOnyxData from './mergeAdditionalPayOnyxData';

type ApproveMoneyRequestFunctionParams = {
    expenseReport: OnyxEntry<OnyxTypes.Report>;
    expenseReportTransactions: OnyxTypes.Transaction[];
    expenseReportPolicy: OnyxEntry<OnyxTypes.Policy>;
    rules: OnyxCollection<OnyxTypes.Rule>;
    currentUserAccountIDParam: number;
    currentUserEmailParam: string;
    hasViolations: boolean;
    isTrackIntentUser: boolean | undefined;
    isASAPSubmitBetaEnabled: boolean;
    userBillingGracePeriodEnds: OnyxCollection<OnyxTypes.BillingGraceEndPeriod>;
    amountOwed: OnyxEntry<number>;
    full?: boolean;
    onApproved?: (attempt: ReportActionAttempt) => void;
    ownerBillingGracePeriodEnd: OnyxEntry<number>;
    delegateAccountID: number | undefined;
    ownerLogin: string | undefined;
    additionalOnyxData?: AdditionalPayOnyxData;
    shouldPlaySuccessSound?: boolean;
    getCurrencyDecimals: CurrencyListActionsContextType['getCurrencyDecimals'];
    allTransactionViolations: OnyxCollection<OnyxTypes.TransactionViolations>;
    personalDetailsByLogins: PersonalDetailsByLogin;
    isChatReportArchived: boolean;
};

type SubmitReportFunctionParams = {
    expenseReport: OnyxEntry<OnyxTypes.Report>;
    expenseReportTransactions: OnyxTypes.Transaction[];
    policy: OnyxEntry<OnyxTypes.Policy>;
    rules: OnyxCollection<OnyxTypes.Rule>;
    currentUserAccountIDParam: number;
    currentUserEmailParam: string;
    hasViolations: boolean;
    isTrackIntentUser: boolean | undefined;
    isASAPSubmitBetaEnabled: boolean;
    userBillingGracePeriodEnds: OnyxCollection<OnyxTypes.BillingGraceEndPeriod>;
    amountOwed: OnyxEntry<number>;
    onSubmitted?: (attempt: ReportActionAttempt) => void;
    ownerBillingGracePeriodEnd: OnyxEntry<number>;
    delegateAccountID: number | undefined;
    submitterLogin: string | undefined;
    personalDetailsByLogins: PersonalDetailsByLogin;
    managerEmail?: string;
    /** When provided (e.g. from the submit-to popover selection), used for optimistic managerID before falling back to email resolution. */
    managerAccountID?: number;

    /**
     * When true, also primes the report's PDF-filename NVP so the backend (Submit workspace, submitting to self)
     * writes the generated PDF filename back into Onyx and the App auto-downloads it. Used by "Submit via PDF".
     */
    shouldExportToPDF?: boolean;
    getCurrencyDecimals: CurrencyListActionsContextType['getCurrencyDecimals'];

    /** Set when the user confirmed "Submit anyway" on a report with violations. */
    shouldResolveAcknowledgedViolations?: boolean;
};

/** Persist request completion separately from pendingExpenseAction, which also clears on failure. */
function buildActionFeedback(reportID: string, reportActionID: string, requiresServerValidation: boolean) {
    const key = `${ONYXKEYS.COLLECTION.REPORT_METADATA}${reportID}` as const;
    const previousOutcomes = getReportMetadata(reportID)?.actionFeedback ?? {};
    const settledOutcomes = Object.fromEntries(
        Object.entries(previousOutcomes)
            .filter(([, outcome]) => outcome.isSettled)
            .map(([id]) => [id, null]),
    );
    const optimisticData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.REPORT_METADATA>> = [
        {onyxMethod: Onyx.METHOD.MERGE, key, value: {actionFeedback: {...settledOutcomes, [reportActionID]: {isSettled: false, isSuccessful: false}}}},
    ];
    const successData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.REPORT_METADATA>> = [
        {onyxMethod: Onyx.METHOD.MERGE, key, value: {actionFeedback: {[reportActionID]: {isSettled: true, isSuccessful: true}}}},
    ];
    // A request abandoned after its retries applies only failureData, so it must settle the outcome too.
    const failureData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.REPORT_METADATA>> = [
        {onyxMethod: Onyx.METHOD.MERGE, key, value: {actionFeedback: {[reportActionID]: {isSettled: true, isSuccessful: false}}}},
    ];
    // Some failures (e.g. ADMIN_REQUIRED) skip failureData. Only successData can authorize success.
    const finallyData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.REPORT_METADATA>> = [{onyxMethod: Onyx.METHOD.MERGE, key, value: {actionFeedback: {[reportActionID]: {isSettled: true}}}}];
    const attempt: ReportActionAttempt = {reportActionID, requiresServerValidation};
    return {optimisticData, successData, failureData, finallyData, attempt};
}

/**
 * Gets the original creation timestamp from a report's CREATED action or falls back to report.created
 */
function getReportOriginalCreationTimestamp(expenseReport?: OnyxEntry<OnyxTypes.Report>): string | undefined {
    if (!expenseReport?.reportID) {
        return undefined;
    }

    const expenseReportActions = getAllReportActions(expenseReport.reportID);
    const createdAction = Object.values(expenseReportActions ?? {}).find((action) => isCreatedAction(action));

    return createdAction?.created ?? expenseReport.created;
}

function approveMoneyRequest(params: ApproveMoneyRequestFunctionParams) {
    const {
        expenseReport,
        expenseReportTransactions,
        rules,
        currentUserAccountIDParam,
        currentUserEmailParam,
        hasViolations,
        isASAPSubmitBetaEnabled,
        userBillingGracePeriodEnds,
        amountOwed,
        full,
        onApproved,
        ownerBillingGracePeriodEnd,
        delegateAccountID,
        ownerLogin,
        expenseReportPolicy,
        additionalOnyxData,
        shouldPlaySuccessSound = true,
        isTrackIntentUser,
        getCurrencyDecimals,
        allTransactionViolations,
        personalDetailsByLogins,
        isChatReportArchived,
    } = params;
    if (!expenseReport) {
        return;
    }

    // If this is a Submit workspace, approving requires upgrading first.
    if (isSubmitPolicy(expenseReportPolicy) && expenseReportPolicy?.id) {
        const upgradeFeatureAlias = CONST.UPGRADE_FEATURE_INTRO_MAPPING.approvalSubmitReport.alias;
        const backTo = Navigation.getActiveRoute() || ROUTES.REPORT_WITH_ID.getRoute(expenseReport.reportID);

        Navigation.navigate(ROUTES.WORKSPACE_UPGRADE.getRoute(expenseReportPolicy.id, upgradeFeatureAlias, backTo, expenseReport.reportID));
        return;
    }

    if (expenseReport.policyID && shouldRestrictUserBillableActions(expenseReportPolicy, ownerBillingGracePeriodEnd, userBillingGracePeriodEnds, amountOwed, currentUserAccountIDParam)) {
        Navigation.navigate(ROUTES.RESTRICTED_ACTION.getRoute(expenseReport.policyID));
        return;
    }

    const unheldTotal = getUnheldReimbursableTotal(expenseReport) + (expenseReport.unheldNonReimbursableTotal ?? 0);
    let total = getReimbursableTotal(expenseReport) + (expenseReport.nonReimbursableTotal ?? 0);
    const hasHeldExpenses = hasHeldExpensesReportUtils(expenseReportTransactions);
    if (hasHeldExpenses && !full && !!unheldTotal) {
        total = unheldTotal;
    }
    const optimisticApprovedReportAction = buildOptimisticApprovedReportAction(
        total,
        expenseReport.currency ?? '',
        expenseReport.reportID,
        currentUserAccountIDParam,
        delegateAccountID,
        getCurrencyDecimals,
    );

    const isDEWPolicy = hasDynamicExternalWorkflow(expenseReportPolicy);
    const shouldAddOptimisticApproveAction = !isDEWPolicy || getIsOffline();

    const nextApproverAccountID = getNextApproverAccountID(expenseReport, rules, personalDetailsByLogins);
    const predictedNextStatus = !nextApproverAccountID ? CONST.REPORT.STATUS_NUM.APPROVED : CONST.REPORT.STATUS_NUM.SUBMITTED;
    const predictedNextState = !nextApproverAccountID ? CONST.REPORT.STATE_NUM.APPROVED : CONST.REPORT.STATE_NUM.SUBMITTED;
    const managerID = !nextApproverAccountID ? expenseReport.managerID : nextApproverAccountID;

    const optimisticNextStep = isDEWPolicy
        ? null
        : buildOptimisticNextStep({
              report: expenseReport,
              policy: expenseReportPolicy,
              rules,
              currentUserAccountIDParam,
              currentUserEmailParam,
              hasViolations,
              isASAPSubmitBetaEnabled,
              predictedNextStatus,
              isTrackIntentUser,
              personalDetailsByLogins,
          });
    const chatReport = getReportOrDraftReport({reportID: expenseReport.chatReportID});

    const optimisticData: Array<
        OnyxUpdate<
            | typeof ONYXKEYS.COLLECTION.REPORT
            | typeof ONYXKEYS.COLLECTION.REPORT_ACTIONS
            | typeof ONYXKEYS.COLLECTION.TRANSACTION
            | typeof ONYXKEYS.COLLECTION.REPORT_METADATA
            | typeof ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS
        >
    > = [];

    if (shouldAddOptimisticApproveAction) {
        optimisticData.push({
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${expenseReport.reportID}`,
            value: {
                [optimisticApprovedReportAction.reportActionID]: {
                    ...(optimisticApprovedReportAction as OnyxTypes.ReportAction),
                    pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD,
                },
            },
        });
    }

    const updatedExpenseReport = {
        ...expenseReport,
        ...(shouldAddOptimisticApproveAction
            ? {
                  lastMessageText: getReportActionText(optimisticApprovedReportAction),
                  lastMessageHtml: getReportActionHtml(optimisticApprovedReportAction),
              }
            : {}),
        // For DEW policies, don't optimistically update stateNum, statusNum, managerID, or nextStep
        // because DEW determines the actual workflow on the backend
        ...(isDEWPolicy
            ? {}
            : {
                  stateNum: predictedNextState,
                  statusNum: predictedNextStatus,
                  managerID,
                  nextStep: optimisticNextStep ?? undefined,
                  // The current user just approved this report, so it no longer awaits their action.
                  // Clear the expense report's own outstanding-child flag so the LHN green dot disappears
                  // optimistically instead of lingering until OpenReport re-fetches the server's false value.
                  hasOutstandingChildRequest: false,
                  pendingFields: {
                      partial: full ? null : CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE,
                      nextStep: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE,
                  },
              }),
    };
    optimisticData.push({
        onyxMethod: Onyx.METHOD.MERGE,
        key: `${ONYXKEYS.COLLECTION.REPORT}${expenseReport.reportID}`,
        value: updatedExpenseReport,
    });

    // An approver without parent access never receives the server reset of hasOutstandingChildRequest, so skip the optimistic update. undefined means access is unknown, so the update still runs.
    if (chatReport && expenseReport.hasParentAccess !== false) {
        optimisticData.push({
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT}${expenseReport.chatReportID}`,
            value: {
                hasOutstandingChildRequest: hasOutstandingChildRequest(
                    chatReport,
                    updatedExpenseReport,
                    currentUserEmailParam,
                    currentUserAccountIDParam,
                    allTransactionViolations,
                    undefined,
                    isChatReportArchived,
                ),
            },
        });
    }

    if (isDEWPolicy) {
        optimisticData.push({
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT_METADATA}${expenseReport.reportID}`,
            value: {
                pendingExpenseAction: CONST.EXPENSE_PENDING_ACTION.APPROVE,
            },
        });
    }

    const successData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.REPORT | typeof ONYXKEYS.COLLECTION.REPORT_ACTIONS | typeof ONYXKEYS.COLLECTION.REPORT_METADATA>> = [];

    if (!isDEWPolicy) {
        successData.push({
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT}${expenseReport.reportID}`,
            value: {
                pendingFields: {
                    partial: null,
                    nextStep: null,
                },
            },
        });
    }

    if (shouldAddOptimisticApproveAction) {
        successData.push({
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${expenseReport.reportID}`,
            value: {
                [optimisticApprovedReportAction.reportActionID]: {
                    pendingAction: null,
                },
            },
        });
    }

    if (isDEWPolicy) {
        successData.push({
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT_METADATA}${expenseReport.reportID}`,
            value: {
                pendingExpenseAction: null,
            },
        });
    }

    const failureData: Array<
        OnyxUpdate<
            | typeof ONYXKEYS.COLLECTION.REPORT
            | typeof ONYXKEYS.COLLECTION.REPORT_ACTIONS
            | typeof ONYXKEYS.COLLECTION.REPORT_METADATA
            | typeof ONYXKEYS.COLLECTION.TRANSACTION
            | typeof ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS
        >
    > = [];

    if (expenseReport.hasParentAccess !== false) {
        failureData.push({
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT}${expenseReport.chatReportID}`,
            value: {
                hasOutstandingChildRequest: chatReport?.hasOutstandingChildRequest,
            },
        });
    }

    if (!isDEWPolicy) {
        failureData.push({
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT}${expenseReport.reportID}`,
            value: {
                statusNum: expenseReport.statusNum,
                stateNum: expenseReport.stateNum,
                nextStep: expenseReport.nextStep ?? null,
                hasOutstandingChildRequest: expenseReport.hasOutstandingChildRequest,
                pendingFields: {
                    partial: null,
                    nextStep: null,
                },
            },
        });
    }

    if (shouldAddOptimisticApproveAction) {
        if (isDEWPolicy) {
            failureData.push({
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${expenseReport.reportID}`,
                value: {
                    [optimisticApprovedReportAction.reportActionID]: null,
                },
            });
        } else {
            failureData.push({
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${expenseReport.reportID}`,
                value: {
                    [optimisticApprovedReportAction.reportActionID]: {
                        errors: getMicroSecondOnyxErrorWithTranslationKey('iou.error.other'),
                    },
                },
            });
        }
    }

    if (isDEWPolicy) {
        failureData.push({
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT_METADATA}${expenseReport.reportID}`,
            value: {
                pendingExpenseAction: null,
            },
        });
    }

    // Clear hold reason of all transactions if we approve all requests
    if (full && hasHeldExpenses) {
        const heldTransactions = expenseReportTransactions.filter((transaction) => isOnHold(transaction));
        for (const heldTransaction of heldTransactions) {
            optimisticData.push({
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.TRANSACTION}${heldTransaction.transactionID}`,
                value: {
                    comment: {
                        hold: '',
                    },
                },
            });
            failureData.push({
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.TRANSACTION}${heldTransaction.transactionID}`,
                value: {
                    comment: {
                        hold: heldTransaction.comment?.hold,
                    },
                },
            });
        }
    }

    let optimisticHoldReportID;
    let optimisticHoldActionID;
    let optimisticHoldReportExpenseActionIDs;
    let optimisticReportActionCopyIDs;
    let optimisticCreatedReportForUnapprovedTransactionsActionID;
    if (!full && !!expenseReport) {
        const originalCreated = getReportOriginalCreationTimestamp(expenseReport);
        const holdReportOnyxData = getReportFromHoldRequestsOnyxData({
            chatReport,
            iouReport: expenseReport,
            recipient: {accountID: expenseReport.ownerAccountID},
            policy: expenseReportPolicy,
            createdTimestamp: originalCreated,
            isApprovalFlow: true,
            isASAPSubmitBetaEnabled,
            delegateAccountID,
            getCurrencyDecimals,
            rules,
            personalDetailsByLogins,
            iouReportTransactions: expenseReportTransactions,
        });

        // A vacation delegate can approve before the policy chat is ever loaded, so chatReport is missing.
        // Hold skips parent-chat updates in that case; fall back to the id on the expense report so the filter still matches when the chat is loaded.
        const parentChatReportID = chatReport?.reportID ?? expenseReport.chatReportID;
        const parentChatKeys = new Set<string>(
            parentChatReportID ? [`${ONYXKEYS.COLLECTION.REPORT}${parentChatReportID}`, `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${parentChatReportID}`] : [],
        );
        const shouldSkipParentChatUpdates = expenseReport.hasParentAccess === false;
        const filterParentChatUpdates = <TUpdate extends {key: string}>(updates: TUpdate[]) =>
            shouldSkipParentChatUpdates ? updates.filter((update) => !parentChatKeys.has(update.key)) : updates;

        optimisticData.push(...filterParentChatUpdates(holdReportOnyxData.optimisticData));
        successData.push(...filterParentChatUpdates(holdReportOnyxData.successData));
        failureData.push(...filterParentChatUpdates(holdReportOnyxData.failureData));
        optimisticHoldReportID = holdReportOnyxData.optimisticHoldReportID;
        optimisticHoldActionID = holdReportOnyxData.optimisticHoldActionID;
        optimisticCreatedReportForUnapprovedTransactionsActionID = holdReportOnyxData.optimisticCreatedReportForUnapprovedTransactionsActionID;
        optimisticHoldReportExpenseActionIDs = JSON.stringify(holdReportOnyxData.optimisticHoldReportExpenseActionIDs);
        optimisticReportActionCopyIDs = JSON.stringify(holdReportOnyxData.optimisticReportActionCopyIDs);
    }

    // Remove duplicates violations if we approve the report
    const duplicatedTransactions = expenseReportTransactions.filter((transaction) =>
        isDuplicate(
            transaction,
            currentUserEmailParam,
            currentUserAccountIDParam,
            expenseReport,
            ownerLogin,
            expenseReportPolicy,
            allTransactionViolations?.[`${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}${transaction.transactionID}`],
        ),
    );
    if (duplicatedTransactions.length) {
        const filteredTransactions = !full ? duplicatedTransactions.filter((transaction) => !isOnHold(transaction)) : duplicatedTransactions;
        for (const transaction of filteredTransactions) {
            const transactionViolations = allTransactionViolations?.[`${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}${transaction.transactionID}`] ?? [];
            const newTransactionViolations = transactionViolations.filter((violation) => violation.name !== CONST.VIOLATIONS.DUPLICATED_TRANSACTION);
            optimisticData.push({
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}${transaction.transactionID}`,
                value: newTransactionViolations,
            });

            failureData.push({
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}${transaction.transactionID}`,
                value: transactionViolations,
            });
        }
    }

    const parameters: ApproveMoneyRequestParams = {
        reportID: expenseReport.reportID,
        approvedReportActionID: optimisticApprovedReportAction.reportActionID,
        full,
        optimisticHoldReportID,
        optimisticHoldActionID,
        optimisticHoldReportExpenseActionIDs,
        optimisticReportActionCopyIDs,
        optimisticCreatedReportForUnapprovedTransactionsActionID,
    };

    const feedbackData = buildActionFeedback(expenseReport.reportID, optimisticApprovedReportAction.reportActionID, isDEWPolicy);
    optimisticData.push(...feedbackData.optimisticData);
    successData.push(...feedbackData.successData);
    failureData.push(...feedbackData.failureData);
    onApproved?.(feedbackData.attempt);
    if (shouldPlaySuccessSound) {
        playSound(SOUNDS.SUCCESS);
    }
    API.write(
        WRITE_COMMANDS.APPROVE_MONEY_REQUEST,
        parameters,
        mergeAdditionalPayOnyxData({optimisticData, successData, failureData, finallyData: feedbackData.finallyData}, additionalOnyxData),
    );
}

function determineIouReportID(chatReport: OnyxEntry<OnyxTypes.Report>, expenseReport: OnyxEntry<OnyxTypes.Report>): string | undefined {
    const iouReportActions = getAllReportActions(chatReport?.iouReportID);
    const expenseReportActions = getAllReportActions(expenseReport?.reportID);
    const iouCreatedAction = Object.values(iouReportActions).find((action) => isCreatedAction(action));
    const expenseCreatedAction = Object.values(expenseReportActions).find((action) => isCreatedAction(action));

    // The report created later will become the iouReportID of the chat report
    return (iouCreatedAction?.created ?? '') > (expenseCreatedAction?.created ?? '') ? chatReport?.iouReportID : expenseReport?.reportID;
}

function reopenReport(
    expenseReport: OnyxEntry<OnyxTypes.Report>,
    policy: OnyxEntry<OnyxTypes.Policy>,
    currentUserAccountIDParam: number,
    currentUserEmailParam: string,
    hasViolations: boolean,
    isASAPSubmitBetaEnabled: boolean,
    chatReport: OnyxEntry<OnyxTypes.Report>,
    isTrackIntentUser: boolean | undefined,
    rules: OnyxCollection<OnyxTypes.Rule>,
) {
    if (!expenseReport) {
        return;
    }

    const optimisticReopenedReportAction = buildOptimisticReopenedReportAction();
    const predictedNextState = CONST.REPORT.STATE_NUM.OPEN;
    const predictedNextStatus = CONST.REPORT.STATUS_NUM.OPEN;

    // An open report has no next approver, so personalDetailsByLogins isn't needed.
    const optimisticNextStep = buildOptimisticNextStep({
        report: expenseReport,
        predictedNextStatus: CONST.REPORT.STATUS_NUM.OPEN,
        policy,
        rules,
        currentUserAccountIDParam,
        currentUserEmailParam,
        hasViolations,
        isASAPSubmitBetaEnabled,
        isReopen: true,
        isTrackIntentUser,
        personalDetailsByLogins: undefined,
    });
    const optimisticReportActionsData: OnyxUpdate<typeof ONYXKEYS.COLLECTION.REPORT_ACTIONS> = {
        onyxMethod: Onyx.METHOD.MERGE,
        key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${expenseReport.reportID}`,
        value: {
            [optimisticReopenedReportAction.reportActionID]: {
                ...(optimisticReopenedReportAction as OnyxTypes.ReportAction),
                pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD,
            },
        },
    };
    const optimisticIOUReportData: OnyxUpdate<typeof ONYXKEYS.COLLECTION.REPORT> = {
        onyxMethod: Onyx.METHOD.MERGE,
        key: `${ONYXKEYS.COLLECTION.REPORT}${expenseReport.reportID}`,
        value: {
            ...expenseReport,
            lastMessageText: getReportActionText(optimisticReopenedReportAction),
            lastMessageHtml: getReportActionHtml(optimisticReopenedReportAction),
            stateNum: predictedNextState,
            statusNum: predictedNextStatus,
            hasReportBeenReopened: true,
            nextStep: optimisticNextStep,
            pendingFields: {
                partial: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE,
                nextStep: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE,
            },
        },
    };

    const optimisticData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.REPORT | typeof ONYXKEYS.COLLECTION.REPORT_ACTIONS>> = [optimisticIOUReportData, optimisticReportActionsData];

    const successData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.REPORT_ACTIONS | typeof ONYXKEYS.COLLECTION.REPORT>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${expenseReport.reportID}`,
            value: {
                [optimisticReopenedReportAction.reportActionID]: {
                    pendingAction: null,
                },
            },
        },
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT}${expenseReport.reportID}`,
            value: {
                pendingFields: {
                    partial: null,
                    nextStep: null,
                },
            },
        },
    ];

    const failureData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.REPORT_ACTIONS | typeof ONYXKEYS.COLLECTION.REPORT>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${expenseReport.reportID}`,
            value: {
                [optimisticReopenedReportAction.reportActionID]: {
                    errors: getMicroSecondOnyxErrorWithTranslationKey('iou.error.other'),
                },
            },
        },
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT}${expenseReport.reportID}`,
            value: {
                stateNum: expenseReport.stateNum,
                statusNum: expenseReport.statusNum,
                hasReportBeenReopened: false,
                nextStep: expenseReport.nextStep ?? null,
                pendingFields: {
                    partial: null,
                    nextStep: null,
                },
            },
        },
    ];

    if (expenseReport.parentReportID && expenseReport.parentReportActionID) {
        optimisticData.push({
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${expenseReport.parentReportID}`,
            value: {
                [expenseReport.parentReportActionID]: {
                    childStateNum: predictedNextState,
                    childStatusNum: predictedNextStatus,
                },
            },
        });

        failureData.push({
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${expenseReport.parentReportID}`,
            value: {
                [expenseReport.parentReportActionID]: {
                    childStateNum: expenseReport.stateNum,
                    childStatusNum: expenseReport.statusNum,
                },
            },
        });
    }

    if (chatReport) {
        optimisticData.push({
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT}${chatReport.reportID}`,
            value: {
                // The report created later will become the iouReportID of the chat report
                iouReportID: determineIouReportID(chatReport, expenseReport),
            },
        });
        failureData.push({
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT}${chatReport.reportID}`,
            value: {
                iouReportID: chatReport.iouReportID,
            },
        });
    }

    const parameters: ReopenReportParams = {
        reportID: expenseReport.reportID,
        reportActionID: optimisticReopenedReportAction.reportActionID,
    };

    API.write(WRITE_COMMANDS.REOPEN_REPORT, parameters, {
        optimisticData,
        successData,
        failureData,
    });
}

type RetractReportFunctionParams = {
    expenseReport: OnyxEntry<OnyxTypes.Report>;
    chatReport: OnyxEntry<OnyxTypes.Report>;
    policy: OnyxEntry<OnyxTypes.Policy>;
    currentUserAccountID: number;
    currentUserEmail: string;
    hasViolations: boolean;
    isASAPSubmitBetaEnabled: boolean;
    delegateAccountID: number | undefined;
    isTrackIntentUser: boolean | undefined;
    rules: OnyxCollection<OnyxTypes.Rule>;
    /** Whether the submit-to picker opens for the report once the server has confirmed the retraction */
    shouldOpenSubmitToPicker?: boolean;
};

function retractReport({
    expenseReport,
    chatReport,
    policy,
    currentUserAccountID,
    currentUserEmail,
    hasViolations,
    isASAPSubmitBetaEnabled,
    delegateAccountID,
    isTrackIntentUser,
    rules,
    shouldOpenSubmitToPicker = false,
}: RetractReportFunctionParams) {
    if (!expenseReport) {
        return;
    }

    const optimisticRetractReportAction = buildOptimisticRetractedReportAction(delegateAccountID);
    const predictedNextState = CONST.REPORT.STATE_NUM.OPEN;
    const predictedNextStatus = CONST.REPORT.STATUS_NUM.OPEN;

    // An open report has no next approver, so personalDetailsByLogins isn't needed.
    const optimisticNextStep = buildOptimisticNextStep({
        report: expenseReport,
        predictedNextStatus: CONST.REPORT.STATUS_NUM.OPEN,
        policy,
        rules,
        currentUserAccountIDParam: currentUserAccountID,
        currentUserEmailParam: currentUserEmail,
        hasViolations,
        isASAPSubmitBetaEnabled,
        // Retracted reports require manual submission, just like reopened reports.
        isReopen: true,
        isTrackIntentUser,
        personalDetailsByLogins: undefined,
    });
    const optimisticReportActionsData: OnyxUpdate<typeof ONYXKEYS.COLLECTION.REPORT_ACTIONS> = {
        onyxMethod: Onyx.METHOD.MERGE,
        key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${expenseReport.reportID}`,
        value: {
            [optimisticRetractReportAction.reportActionID]: {
                ...(optimisticRetractReportAction as OnyxTypes.ReportAction),
                pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD,
            },
        },
    };
    const optimisticIOUReportData: OnyxUpdate<typeof ONYXKEYS.COLLECTION.REPORT> = {
        onyxMethod: Onyx.METHOD.MERGE,
        key: `${ONYXKEYS.COLLECTION.REPORT}${expenseReport.reportID}`,
        value: {
            ...expenseReport,
            lastMessageText: getReportActionText(optimisticRetractReportAction),
            lastMessageHtml: getReportActionHtml(optimisticRetractReportAction),
            stateNum: predictedNextState,
            statusNum: predictedNextStatus,
            hasReportBeenRetracted: true,
            nextStep: optimisticNextStep,
            pendingFields: {
                partial: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE,
                nextStep: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE,
            },
        },
    };

    const optimisticData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.REPORT | typeof ONYXKEYS.COLLECTION.REPORT_ACTIONS>> = [optimisticIOUReportData, optimisticReportActionsData];

    if (chatReport) {
        optimisticData.push({
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT}${chatReport.reportID}`,
            value: {
                // The report created later will become the iouReportID of the chat report
                iouReportID: determineIouReportID(chatReport, expenseReport),
            },
        });
    }

    const successData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.REPORT_ACTIONS | typeof ONYXKEYS.COLLECTION.REPORT | typeof ONYXKEYS.RAM_ONLY_SUBMIT_TO_EMPLOYER_REPORT_ID>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${expenseReport.reportID}`,
            value: {
                [optimisticRetractReportAction.reportActionID]: {
                    pendingAction: null,
                },
            },
        },
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT}${expenseReport.reportID}`,
            value: {
                pendingFields: {
                    partial: null,
                    nextStep: null,
                },
            },
        },
    ];

    const failureData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.REPORT_ACTIONS | typeof ONYXKEYS.COLLECTION.REPORT>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${expenseReport.reportID}`,
            value: {
                [optimisticRetractReportAction.reportActionID]: {
                    errors: getMicroSecondOnyxErrorWithTranslationKey('iou.error.other'),
                },
            },
        },
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT}${expenseReport.reportID}`,
            value: {
                stateNum: expenseReport.stateNum,
                statusNum: expenseReport.statusNum,
                hasReportBeenRetracted: false,
                nextStep: expenseReport.nextStep ?? null,
                pendingFields: {
                    partial: null,
                    nextStep: null,
                },
            },
        },
    ];

    if (expenseReport.parentReportID && expenseReport.parentReportActionID) {
        optimisticData.push({
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${expenseReport.parentReportID}`,
            value: {
                [expenseReport.parentReportActionID]: {
                    childStateNum: predictedNextState,
                    childStatusNum: predictedNextStatus,
                },
            },
        });

        failureData.push({
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${expenseReport.parentReportID}`,
            value: {
                [expenseReport.parentReportActionID]: {
                    childStateNum: expenseReport.stateNum,
                    childStatusNum: expenseReport.statusNum,
                },
            },
        });
    }

    if (shouldOpenSubmitToPicker) {
        successData.push({
            onyxMethod: Onyx.METHOD.SET,
            key: ONYXKEYS.RAM_ONLY_SUBMIT_TO_EMPLOYER_REPORT_ID,
            value: expenseReport.reportID,
        });
    }

    const parameters: RetractReportParams = {
        reportID: expenseReport.reportID,
        reportActionID: optimisticRetractReportAction.reportActionID,
    };

    API.write(WRITE_COMMANDS.RETRACT_REPORT, parameters, {
        optimisticData,
        successData,
        failureData,
    });
}

type UnapproveExpenseReportFunctionParams = {
    expenseReport: OnyxEntry<OnyxTypes.Report>;
    policy: OnyxEntry<OnyxTypes.Policy>;
    currentUserAccountIDParam: number;
    currentUserEmailParam: string;
    hasViolations: boolean;
    isASAPSubmitBetaEnabled: boolean;
    delegateAccountID: number | undefined;
    isTrackIntentUser: boolean | undefined;
    getCurrencyDecimals: CurrencyListActionsContextType['getCurrencyDecimals'];
    rules: OnyxCollection<OnyxTypes.Rule>;
    /** Extra Onyx updates sent with the request, such as Search's row loading state */
    additionalOnyxData?: AdditionalPayOnyxData;
};

function unapproveExpenseReport({
    expenseReport,
    policy,
    currentUserAccountIDParam,
    currentUserEmailParam,
    hasViolations,
    isASAPSubmitBetaEnabled,
    delegateAccountID,
    isTrackIntentUser,
    getCurrencyDecimals,
    rules,
    additionalOnyxData,
}: UnapproveExpenseReportFunctionParams) {
    if (isEmptyObject(expenseReport)) {
        return;
    }

    const optimisticUnapprovedReportAction = buildOptimisticUnapprovedReportAction(
        expenseReport.total ?? 0,
        expenseReport.currency ?? '',
        expenseReport.reportID,
        delegateAccountID,
        getCurrencyDecimals,
    );

    // Unapproving looks up the next approver by accountID, so personalDetailsByLogins isn't needed.
    const optimisticNextStep = buildOptimisticNextStep({
        report: expenseReport,
        predictedNextStatus: CONST.REPORT.STATUS_NUM.SUBMITTED,
        policy,
        rules,
        currentUserAccountIDParam,
        currentUserEmailParam,
        hasViolations,
        isASAPSubmitBetaEnabled,
        shouldFixViolations: false,
        isUnapprove: true,
        isTrackIntentUser,
        personalDetailsByLogins: undefined,
    });

    const optimisticReportActionData: OnyxUpdate<typeof ONYXKEYS.COLLECTION.REPORT_ACTIONS> = {
        onyxMethod: Onyx.METHOD.MERGE,
        key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${expenseReport.reportID}`,
        value: {
            [optimisticUnapprovedReportAction.reportActionID]: {
                ...(optimisticUnapprovedReportAction as OnyxTypes.ReportAction),
                pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD,
            },
        },
    };
    const optimisticIOUReportData: OnyxUpdate<typeof ONYXKEYS.COLLECTION.REPORT> = {
        onyxMethod: Onyx.METHOD.MERGE,
        key: `${ONYXKEYS.COLLECTION.REPORT}${expenseReport.reportID}`,
        value: {
            ...expenseReport,
            lastMessageText: getReportActionText(optimisticUnapprovedReportAction),
            lastMessageHtml: getReportActionHtml(optimisticUnapprovedReportAction),
            stateNum: CONST.REPORT.STATE_NUM.SUBMITTED,
            statusNum: CONST.REPORT.STATUS_NUM.SUBMITTED,
            nextStep: optimisticNextStep,
            pendingFields: {
                partial: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE,
                nextStep: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE,
            },
            isCancelledIOU: false,
        },
    };

    const optimisticData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.REPORT_ACTIONS | typeof ONYXKEYS.COLLECTION.REPORT>> = [optimisticIOUReportData, optimisticReportActionData];

    const successData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.REPORT_ACTIONS | typeof ONYXKEYS.COLLECTION.REPORT>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${expenseReport.reportID}`,
            value: {
                [optimisticUnapprovedReportAction.reportActionID]: {
                    pendingAction: null,
                },
            },
        },
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT}${expenseReport.reportID}`,
            value: {
                pendingFields: {
                    partial: null,
                    nextStep: null,
                },
            },
        },
    ];

    const failureData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.REPORT_ACTIONS | typeof ONYXKEYS.COLLECTION.REPORT>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${expenseReport.reportID}`,
            value: {
                [optimisticUnapprovedReportAction.reportActionID]: {
                    errors: getMicroSecondOnyxErrorWithTranslationKey('iou.error.other'),
                },
            },
        },
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT}${expenseReport.reportID}`,
            value: {
                nextStep: expenseReport.nextStep ?? null,
                pendingFields: {
                    partial: null,
                    nextStep: null,
                },
                isCancelledIOU: true,
            },
        },
    ];

    if (expenseReport.parentReportID && expenseReport.parentReportActionID) {
        optimisticData.push({
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${expenseReport.parentReportID}`,
            value: {
                [expenseReport.parentReportActionID]: {
                    childStateNum: CONST.REPORT.STATE_NUM.SUBMITTED,
                    childStatusNum: CONST.REPORT.STATUS_NUM.SUBMITTED,
                },
            },
        });

        failureData.push({
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${expenseReport.parentReportID}`,
            value: {
                [expenseReport.parentReportActionID]: {
                    childStateNum: expenseReport.stateNum,
                    childStatusNum: expenseReport.statusNum,
                },
            },
        });
    }

    const parameters: UnapproveExpenseReportParams = {
        reportID: expenseReport.reportID,
        reportActionID: optimisticUnapprovedReportAction.reportActionID,
    };

    API.write(WRITE_COMMANDS.UNAPPROVE_EXPENSE_REPORT, parameters, mergeAdditionalPayOnyxData({optimisticData, successData, failureData}, additionalOnyxData));
}

function submitReport({
    expenseReport,
    expenseReportTransactions,
    policy,
    rules,
    currentUserAccountIDParam,
    currentUserEmailParam,
    hasViolations,
    isASAPSubmitBetaEnabled,
    userBillingGracePeriodEnds,
    amountOwed,
    onSubmitted,
    ownerBillingGracePeriodEnd,
    delegateAccountID,
    submitterLogin,
    personalDetailsByLogins,
    managerEmail,
    managerAccountID: managerAccountIDFromPopover,
    shouldExportToPDF,
    shouldResolveAcknowledgedViolations,
    isTrackIntentUser,
    getCurrencyDecimals,
}: SubmitReportFunctionParams) {
    if (!expenseReport) {
        return;
    }
    if (expenseReport.policyID && shouldRestrictUserBillableActions(policy, ownerBillingGracePeriodEnd, userBillingGracePeriodEnds, amountOwed, currentUserAccountIDParam)) {
        Navigation.navigate(ROUTES.RESTRICTED_ACTION.getRoute(expenseReport.policyID));
        return;
    }

    const isSubmitAndClosePolicy = isSubmitAndClose(policy);
    const adminAccountID = policy?.role === CONST.POLICY.ROLE.ADMIN ? currentUserAccountIDParam : undefined;
    const parentReport = getReportOrDraftReport({reportID: expenseReport.parentReportID});
    const trimmedManagerEmail = managerEmail?.trim();
    const managerAccountIDFromEmail = trimmedManagerEmail ? getAccountIDForSubmitManagerEmail(trimmedManagerEmail, policy?.employeeList, personalDetailsByLogins) : undefined;
    const resolvedManagerAccountIDFromEmail = managerAccountIDFromPopover ?? managerAccountIDFromEmail;
    const submitReportManagerAccountID = getSubmitReportManagerAccountID(policy, expenseReport, submitterLogin, rules, personalDetailsByLogins);

    // When an explicit manager email can't be resolved to an accountID, send the email alone rather than a mismatched
    // accountID from the approval chain, which would point the server at someone other than the chosen approver.
    const apiManagerAccountID = trimmedManagerEmail ? resolvedManagerAccountIDFromEmail : submitReportManagerAccountID;
    const managerID = apiManagerAccountID ?? expenseReport.managerID;
    const optimisticNextStepApproverID = !isSubmitAndClosePolicy && managerID !== undefined && isValidAccountRoute(managerID) ? managerID : undefined;
    const isCurrentUserManager = currentUserAccountIDParam === managerID;

    // unheldTotal already uses the same sign convention as total, so it can be used directly here without conversion.
    const heldTransactions = expenseReportTransactions.filter((transaction) => isOnHold(transaction));
    const hasHeldExpenses = heldTransactions.length > 0;

    if (hasHeldExpenses && heldTransactions.length === expenseReportTransactions.length) {
        return;
    }

    const isDEWPolicy = hasDynamicExternalWorkflow(policy);

    const shouldSplitHeldExpenses = hasHeldExpenses && !isDEWPolicy && !!parentReport?.reportID;
    const submittedTotal = shouldSplitHeldExpenses ? (expenseReport.unheldTotal ?? expenseReport.total ?? 0) : (expenseReport.total ?? 0);

    const optimisticSubmittedReportAction = buildOptimisticSubmittedReportAction(
        submittedTotal,
        expenseReport.currency ?? '',
        expenseReport.reportID,
        adminAccountID,
        policy?.approvalMode,
        delegateAccountID,
        getCurrencyDecimals,
    );
    // For DEW policies, only add optimistic submit action when offline
    const shouldAddOptimisticSubmitAction = !isDEWPolicy || getIsOffline();

    // Submitting looks up the next approver by accountID (isUnapprove), so personalDetailsByLogins isn't needed.
    const optimisticNextStep = isDEWPolicy
        ? null
        : buildOptimisticNextStep({
              report: expenseReport,
              predictedNextStatus: isSubmitAndClosePolicy ? CONST.REPORT.STATUS_NUM.CLOSED : CONST.REPORT.STATUS_NUM.SUBMITTED,
              policy,
              rules,
              currentUserAccountIDParam,
              currentUserEmailParam,
              hasViolations,
              isASAPSubmitBetaEnabled,
              isUnapprove: true,
              bypassNextApproverID: optimisticNextStepApproverID,
              isTrackIntentUser,
              personalDetailsByLogins: undefined,
          });
    const optimisticData: Array<
        OnyxUpdate<
            | typeof ONYXKEYS.COLLECTION.REPORT_ACTIONS
            | typeof ONYXKEYS.COLLECTION.REPORT
            | typeof ONYXKEYS.COLLECTION.REPORT_METADATA
            | typeof ONYXKEYS.COLLECTION.TRANSACTION
            | typeof ONYXKEYS.COLLECTION.NVP_EXPENSIFY_REPORT_PDF_FILENAME
        >
    > = [];

    if (shouldAddOptimisticSubmitAction) {
        optimisticData.push({
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${expenseReport.reportID}`,
            value: {
                [optimisticSubmittedReportAction.reportActionID]: {
                    ...(optimisticSubmittedReportAction as OnyxTypes.ReportAction),
                    pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD,
                },
            },
        });
    }

    if (!isSubmitAndClosePolicy) {
        optimisticData.push({
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT}${expenseReport.reportID}`,
            value: {
                ...expenseReport,
                // Clear errors from a previous failed submit
                errors: null,
                ...(shouldAddOptimisticSubmitAction
                    ? {
                          lastMessageText: getReportActionText(optimisticSubmittedReportAction),
                          lastMessageHtml: getReportActionHtml(optimisticSubmittedReportAction),
                      }
                    : {}),
                // For DEW policies, don't optimistically update managerID, stateNum, statusNum, or nextStep
                // because DEW determines the actual workflow on the backend
                ...(isDEWPolicy
                    ? {}
                    : {
                          managerID,
                          stateNum: CONST.REPORT.STATE_NUM.SUBMITTED,
                          statusNum: CONST.REPORT.STATUS_NUM.SUBMITTED,
                          approvedAccountIDs: [],
                          nextStep: optimisticNextStep,
                          pendingFields: {
                              nextStep: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE,
                          },
                      }),
            },
        });
    } else {
        optimisticData.push({
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT}${expenseReport.reportID}`,
            value: {
                ...expenseReport,
                // Clear errors from a previous failed submit
                errors: null,
                // For DEW policies, don't optimistically update stateNum, statusNum, or nextStep
                ...(isDEWPolicy
                    ? {}
                    : {
                          stateNum: CONST.REPORT.STATE_NUM.APPROVED,
                          statusNum: CONST.REPORT.STATUS_NUM.CLOSED,
                          nextStep: optimisticNextStep,
                          pendingFields: {
                              nextStep: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE,
                          },
                      }),
            },
        });
    }

    // A sibling the current user still has to add to or submit must keep the dot. Clearing it here drops the Add chip
    // after the submitter submits one report and leaves an empty one behind.
    const siblingStillNeedsCurrentUser =
        !!parentReport && hasOutstandingChildRequest(parentReport, expenseReport.reportID, currentUserEmailParam, currentUserAccountIDParam, undefined, undefined, false);
    // A manager who submits still has to approve, except on a Submit workspace where they can't approve their own expense.
    const submittedReportNeedsCurrentUser = isCurrentUserManager && !isSubmitterApproveBlockedOnSubmitWorkspace(policy, expenseReport.ownerAccountID, currentUserAccountIDParam);
    if (parentReport?.reportID) {
        optimisticData.push({
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT}${parentReport.reportID}`,
            value: {
                ...parentReport,
                hasOutstandingChildRequest: siblingStillNeedsCurrentUser || submittedReportNeedsCurrentUser,
                iouReportID: null,
            },
        });
    }

    if (isDEWPolicy) {
        optimisticData.push({
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT_METADATA}${expenseReport.reportID}`,
            value: {
                pendingExpenseAction: CONST.EXPENSE_PENDING_ACTION.SUBMIT,
            },
        });
    }

    const successData: Array<
        OnyxUpdate<typeof ONYXKEYS.COLLECTION.REPORT | typeof ONYXKEYS.COLLECTION.REPORT_ACTIONS | typeof ONYXKEYS.COLLECTION.REPORT_METADATA | typeof ONYXKEYS.COLLECTION.TRANSACTION>
    > = [];
    if (!isDEWPolicy) {
        successData.push({
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT}${expenseReport.reportID}`,
            value: {
                pendingFields: {
                    nextStep: null,
                },
            },
        });
    }
    if (shouldAddOptimisticSubmitAction) {
        successData.push({
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${expenseReport.reportID}`,
            value: {
                [optimisticSubmittedReportAction.reportActionID]: {
                    pendingAction: null,
                },
            },
        });
    }

    if (isDEWPolicy) {
        successData.push({
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT_METADATA}${expenseReport.reportID}`,
            value: {
                pendingExpenseAction: null,
            },
        });
    }

    const failureData: Array<
        OnyxUpdate<
            | typeof ONYXKEYS.COLLECTION.REPORT
            | typeof ONYXKEYS.COLLECTION.REPORT_ACTIONS
            | typeof ONYXKEYS.COLLECTION.REPORT_METADATA
            | typeof ONYXKEYS.COLLECTION.TRANSACTION
            | typeof ONYXKEYS.COLLECTION.NVP_EXPENSIFY_REPORT_PDF_FILENAME
        >
    > = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT}${expenseReport.reportID}`,
            value: {
                statusNum: expenseReport.statusNum,
                stateNum: expenseReport.stateNum,
                managerID: expenseReport.managerID,
                ...(isDEWPolicy
                    ? {}
                    : {
                          approvedAccountIDs: expenseReport.approvedAccountIDs ?? null,
                          nextStep: expenseReport.nextStep ?? null,
                          pendingFields: {
                              nextStep: null,
                          },
                      }),
            },
        },
    ];
    if (shouldAddOptimisticSubmitAction) {
        if (isDEWPolicy) {
            // delete the optimistic SUBMITTED action as The backend creates a DEW_SUBMIT_FAILED action instead.
            failureData.push({
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${expenseReport.reportID}`,
                value: {
                    [optimisticSubmittedReportAction.reportActionID]: null,
                },
            });
        } else {
            failureData.push({
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${expenseReport.reportID}`,
                value: {
                    [optimisticSubmittedReportAction.reportActionID]: {
                        errors: getMicroSecondOnyxErrorWithTranslationKey('iou.error.other'),
                    },
                },
            });
        }
    }

    if (isDEWPolicy) {
        failureData.push({
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT_METADATA}${expenseReport.reportID}`,
            value: {
                pendingExpenseAction: CONST.EXPENSE_PENDING_ACTION.SUBMIT_FAILED,
            },
        });
    }

    if (parentReport?.reportID) {
        failureData.push({
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT}${parentReport.reportID}`,
            value: {
                hasOutstandingChildRequest: parentReport.hasOutstandingChildRequest,
                iouReportID: expenseReport.reportID,
            },
        });
    }

    let optimisticHoldReportID: string | undefined;
    let optimisticHoldActionID: string | undefined;
    let optimisticHoldReportExpenseActionIDs: string | undefined;

    // An all-held report is already blocked from being submitted, so this only has to handle the case where at
    // least one unheld expense remains.
    if (shouldSplitHeldExpenses) {
        const holdReportOnyxData = getReportFromHoldRequestsOnyxData({
            chatReport: parentReport,
            iouReport: expenseReport,
            recipient: {accountID: expenseReport.ownerAccountID},
            policy,
            createdTimestamp: getReportOriginalCreationTimestamp(expenseReport),
            isApprovalFlow: false,
            isASAPSubmitBetaEnabled,
            delegateAccountID,
            getCurrencyDecimals,
            rules,
            personalDetailsByLogins,
            iouReportTransactions: expenseReportTransactions,
        });

        optimisticData.push(...holdReportOnyxData.optimisticData);
        successData.push(...holdReportOnyxData.successData);
        failureData.push(...holdReportOnyxData.failureData);

        optimisticHoldReportID = holdReportOnyxData.optimisticHoldReportID;
        optimisticHoldActionID = holdReportOnyxData.optimisticHoldActionID;
        optimisticHoldReportExpenseActionIDs = JSON.stringify(holdReportOnyxData.optimisticHoldReportExpenseActionIDs);
    }

    // Submit via PDF: on a Submit workspace where the submitter submits to themselves, the backend generates the
    // report PDF and writes its filename into nvp_expensify_report_PDFFilename_{reportID}. Prime that NVP the same way
    // exportReportToPDF does so the report PDF download modal shows progress and auto-downloads once the filename arrives.
    if (shouldExportToPDF) {
        optimisticData.push({
            onyxMethod: Onyx.METHOD.SET,
            key: `${ONYXKEYS.COLLECTION.NVP_EXPENSIFY_REPORT_PDF_FILENAME}${expenseReport.reportID}`,
            value: null,
        });
        failureData.push({
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.NVP_EXPENSIFY_REPORT_PDF_FILENAME}${expenseReport.reportID}`,
            value: CONST.REPORT_DETAILS_MENU_ITEM.ERROR,
        });
    }

    // Submit via PDF also submits the report to its submitter, but there it is on purpose, so there is nothing to explain.
    const shouldExplainSelfSubmit = !shouldExportToPDF && isSubmitPolicy(policy) && apiManagerAccountID !== undefined && apiManagerAccountID === expenseReport.ownerAccountID;
    const parameters: SubmitReportParams = {
        reportID: expenseReport.reportID,
        reportActionID: optimisticSubmittedReportAction.reportActionID,
        ...(apiManagerAccountID !== undefined
            ? {
                  managerAccountID: apiManagerAccountID,
              }
            : {}),
        ...(trimmedManagerEmail
            ? {
                  managerEmail: trimmedManagerEmail,
              }
            : {}),
        ...(optimisticHoldReportID
            ? {
                  optimisticHoldReportID,
                  optimisticHoldActionID,
                  optimisticHoldReportExpenseActionIDs,
              }
            : {}),
        ...(shouldResolveAcknowledgedViolations ? {shouldResolveAcknowledgedViolations} : {}),
        ...(shouldExplainSelfSubmit ? {shouldExplainSelfSubmit} : {}),
    };

    const feedbackData = buildActionFeedback(expenseReport.reportID, optimisticSubmittedReportAction.reportActionID, isDEWPolicy);
    optimisticData.push(...feedbackData.optimisticData);
    successData.push(...feedbackData.successData);
    failureData.push(...feedbackData.failureData);
    onSubmitted?.({
        ...feedbackData.attempt,
        shouldShowMarkAsDoneCopy: shouldShowMarkAsDone({policy, report: expenseReport, isTrackIntentUser, rules}),
    });
    API.write(WRITE_COMMANDS.SUBMIT_REPORT, parameters, {
        optimisticData,
        successData,
        failureData,
        finallyData: feedbackData.finallyData,
    });
}

/**
 * Optimistically persists the user's last-used report submission method (Submit / Submit via PDF) for a workspace, so
 * the Submit button can default to it next time. New users default to "Submit". The backend writes the authoritative
 * value (the policy-scoped preferredReportSubmissionMethod NVP) when SUBMIT_REPORT runs, and it syncs back via Onyx.
 */
function setPreferredReportSubmissionMethod(policyID: string | undefined, method: ValueOf<typeof CONST.REPORT.SUBMISSION_METHOD>) {
    if (!policyID) {
        return;
    }
    Onyx.set(`${ONYXKEYS.COLLECTION.NVP_PREFERRED_REPORT_SUBMISSION_METHOD}${policyID}`, method);
}

function assignReportToMe(
    report: OnyxTypes.Report,
    accountID: number,
    email: string,
    policy: OnyxEntry<OnyxTypes.Policy>,
    hasViolations: boolean,
    isASAPSubmitBetaEnabled: boolean,
    isTrackIntentUser: boolean | undefined,
    formatPhoneNumber: LocaleContextProps['formatPhoneNumber'],
    rules: OnyxCollection<OnyxTypes.Rule>,
) {
    // Taking the report over bypasses the remaining approvers, so the current user becomes the final approver.
    const takeControlReportAction = buildOptimisticChangeApproverReportAction(accountID, accountID, formatPhoneNumber, false, undefined, true);

    // The current user is passed as bypassNextApproverID, so personalDetailsByLogins isn't needed.
    const optimisticNextStep = buildOptimisticNextStep({
        report: {...report, managerID: accountID},
        predictedNextStatus: report.statusNum ?? CONST.REPORT.STATUS_NUM.SUBMITTED,
        shouldFixViolations: false,
        isUnapprove: true,
        policy,
        rules,
        currentUserAccountIDParam: accountID,
        currentUserEmailParam: email,
        hasViolations,
        isASAPSubmitBetaEnabled,
        bypassNextApproverID: accountID,
        isTrackIntentUser,
        personalDetailsByLogins: undefined,
    });

    const onyxData: OnyxData<typeof ONYXKEYS.COLLECTION.REPORT | typeof ONYXKEYS.COLLECTION.REPORT_ACTIONS> = {
        optimisticData: [
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.REPORT}${report.reportID}`,
                value: {
                    managerID: accountID,
                    nextStep: optimisticNextStep,
                    pendingFields: {
                        nextStep: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE,
                    },
                },
            },
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${report.reportID}`,
                value: {
                    [takeControlReportAction.reportActionID]: takeControlReportAction,
                },
            },
        ],
        successData: [
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.REPORT}${report.reportID}`,
                value: {
                    pendingFields: {
                        nextStep: null,
                    },
                },
            },
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${report.reportID}`,
                value: {
                    [takeControlReportAction.reportActionID]: {
                        pendingAction: null,
                        isOptimisticAction: null,
                        errors: null,
                    },
                },
            },
        ],
        failureData: [
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.REPORT}${report.reportID}`,
                value: {
                    managerID: report.managerID,
                    nextStep: report.nextStep ?? null,
                    pendingFields: {
                        nextStep: null,
                    },
                },
            },
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${report.reportID}`,
                value: {
                    [takeControlReportAction.reportActionID]: {
                        errors: getMicroSecondOnyxErrorWithTranslationKey('iou.error.other'),
                    },
                },
            },
        ],
    };

    const params: AssignReportToMeParams = {
        reportID: report.reportID,
        reportActionID: takeControlReportAction.reportActionID,
    };

    API.write(WRITE_COMMANDS.ASSIGN_REPORT_TO_ME, params, onyxData);
}

type AddReportApproverOptions = {
    /** Expense report whose approver is being changed. */
    report: OnyxTypes.Report;

    /** Email of the approver being added. */
    newApproverEmail: string;

    /** Account ID of the approver being added. */
    newApproverAccountID: number;

    /** Account ID of the user changing the approver. */
    accountID: number;

    /** Email of the user changing the approver. */
    email: string;

    /** Policy associated with the expense report. */
    policy: OnyxEntry<OnyxTypes.Policy>;

    /** Approval-workflow rules for the policy. */
    rules: OnyxCollection<OnyxTypes.Rule>;

    /** Whether the report currently has violations. */
    hasViolations: boolean;

    /** Whether ASAP Submit beta behavior is enabled. */
    isASAPSubmitBetaEnabled: boolean;

    /** Whether the current user is in the track intent onboarding state. */
    isTrackIntentUser: boolean | undefined;

    /** Locale-aware formatter used for optimistic approver display names. */
    formatPhoneNumber: LocaleContextProps['formatPhoneNumber'];

    /** Whether the new approver replaces the report's current approver instead of being added to the workflow. */
    isReassignment?: boolean;
};

function addReportApprover({
    report,
    newApproverEmail,
    newApproverAccountID,
    accountID,
    email,
    policy,
    rules,
    hasViolations,
    isASAPSubmitBetaEnabled,
    isTrackIntentUser,
    formatPhoneNumber,
    isReassignment = false,
}: AddReportApproverOptions) {
    const takeControlReportAction = buildOptimisticChangeApproverReportAction(newApproverAccountID, accountID, formatPhoneNumber, isReassignment, report.managerID);

    // The new approver is passed as bypassNextApproverID, so personalDetailsByLogins isn't needed.
    const optimisticNextStep = buildOptimisticNextStep({
        report: {...report, managerID: newApproverAccountID},
        predictedNextStatus: report.statusNum ?? CONST.REPORT.STATUS_NUM.SUBMITTED,
        shouldFixViolations: false,
        isUnapprove: true,
        policy,
        rules,
        currentUserAccountIDParam: accountID,
        currentUserEmailParam: email,
        hasViolations,
        isASAPSubmitBetaEnabled,
        bypassNextApproverID: newApproverAccountID,
        isTrackIntentUser,
        personalDetailsByLogins: undefined,
    });
    const onyxData: OnyxData<typeof ONYXKEYS.COLLECTION.REPORT | typeof ONYXKEYS.COLLECTION.REPORT_ACTIONS> = {
        optimisticData: [
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.REPORT}${report.reportID}`,
                value: {
                    managerID: newApproverAccountID,
                    nextStep: optimisticNextStep,
                    pendingFields: {
                        nextStep: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE,
                    },
                },
            },
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${report.reportID}`,
                value: {
                    [takeControlReportAction.reportActionID]: takeControlReportAction,
                },
            },
        ],
        successData: [
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.REPORT}${report.reportID}`,
                value: {
                    pendingFields: {
                        nextStep: null,
                    },
                },
            },
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${report.reportID}`,
                value: {
                    [takeControlReportAction.reportActionID]: {
                        pendingAction: null,
                        isOptimisticAction: null,
                        errors: null,
                    },
                },
            },
        ],
        failureData: [
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.REPORT}${report.reportID}`,
                value: {
                    managerID: report.managerID,
                    nextStep: report.nextStep ?? null,
                    pendingFields: {
                        nextStep: null,
                    },
                },
            },
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${report.reportID}`,
                value: {
                    [takeControlReportAction.reportActionID]: {
                        errors: getMicroSecondOnyxErrorWithTranslationKey('iou.error.other'),
                    },
                },
            },
        ],
    };

    const params: AddReportApproverParams = {
        reportID: report.reportID,
        reportActionID: takeControlReportAction.reportActionID,
        newApproverEmail,
        isReassignment,
    };

    API.write(WRITE_COMMANDS.ADD_REPORT_APPROVER, params, onyxData);
}

function clearPendingExpenseAction(reportID: string | undefined) {
    if (!reportID) {
        return;
    }
    Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_METADATA}${reportID}`, {
        pendingExpenseAction: null,
    });
}

export {
    addReportApprover,
    approveMoneyRequest,
    assignReportToMe,
    clearPendingExpenseAction,
    getReportOriginalCreationTimestamp,
    reopenReport,
    retractReport,
    setPreferredReportSubmissionMethod,
    submitReport,
    unapproveExpenseReport,
};
