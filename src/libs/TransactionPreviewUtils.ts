import type {CurrencyListActionsContextType} from '@hooks/useCurrencyList';

import CONST from '@src/CONST';
import type {TranslationPaths} from '@src/languages/types';
import ONYXKEYS from '@src/ONYXKEYS';
import {DYNAMIC_ROUTES} from '@src/ROUTES';
import type * as OnyxTypes from '@src/types/onyx';
import {isEmptyObject} from '@src/types/utils/EmptyObject';

import type {Locale as DateFnsLocale} from 'date-fns';
import type {OnyxEntry} from 'react-native-onyx';

import truncate from 'lodash/truncate';

import type {ActionErrorsByTransaction, TransactionDetails} from './ReportUtils';

import {setReviewDuplicatesKey} from './actions/Transaction';
import {isCategoryMissing} from './CategoryUtils';
import DateUtils from './DateUtils';
import {isReceiptError} from './ErrorUtils';
import createDynamicRoute from './Navigation/helpers/dynamicRoutesUtils/createDynamicRoute';
import Parser from './Parser';
import {hasDynamicExternalWorkflow, isGroupPolicy as isGroupPolicyUtil} from './PolicyUtils';
import {
    getMostRecentActiveDEWSubmitFailedAction,
    getOriginalMessage,
    isDeletedAction,
    isDynamicExternalWorkflowSubmitFailedAction,
    isMessageDeleted,
    isMoneyRequestAction,
} from './ReportActionsUtils';
import {hasActionWithErrorsForTransaction, hasReceiptError, isExpenseOrBillReport, isReportApproved, isSettled} from './ReportUtils';
import StringUtils from './StringUtils';
import {
    getAmount,
    getExpenseTypeTranslationKey,
    getFormattedCreated,
    getTransactionType,
    hasMissingSmartscanFields,
    hasNoticeTypeViolation,
    hasPendingRTERViolation,
    hasViolation,
    hasWarningTypeViolation,
    isAmountMissing,
    isCreatedMissing,
    isDistanceRequest,
    isFailedScanAmountPlaceholder,
    isFetchingWaypointsFromServer,
    isMerchantMissing,
    isOnHold,
    isPending,
    isScanning,
    shouldShowViolation,
} from './TransactionUtils';
import {compareDuplicateTransactionFields} from './TransactionUtils/duplicates';
import {isInvalidMerchantValue} from './ValidationUtils';
import {filterReceiptViolations, isHardViolationOrRateDateWarning} from './Violations/ViolationsUtils';

const getReviewNavigationRoute = (
    backTo: string,
    threadReportID: string,
    transaction: OnyxEntry<OnyxTypes.Transaction>,
    duplicates: Array<OnyxEntry<OnyxTypes.Transaction>>,
    policy: OnyxEntry<OnyxTypes.Policy>,
    policyCategories: OnyxTypes.PolicyCategories | undefined,
    policyTags: OnyxTypes.PolicyTagLists,
    transactionReport: OnyxEntry<OnyxTypes.Report>,
) => {
    // Use set method to prevent merging fields from the previous expense
    // (e.g., category, tag, tax) that may be not enabled/available in the new expense's policy.
    const comparisonResult = compareDuplicateTransactionFields(policyTags, transaction, duplicates, transactionReport, transaction?.transactionID, policy, policyCategories);
    setReviewDuplicatesKey(
        {
            ...comparisonResult.keep,
            duplicates: duplicates.map((duplicate) => duplicate?.transactionID).filter(Boolean) as string[],
            transactionID: transaction?.transactionID,
            reportID: transaction?.reportID,
        },
        true,
    );

    if (comparisonResult.change.merchant) {
        return createDynamicRoute(DYNAMIC_ROUTES.TRANSACTION_DUPLICATE_REVIEW_MERCHANT.getRoute(threadReportID), backTo);
    }
    if (comparisonResult.change.category) {
        return createDynamicRoute(DYNAMIC_ROUTES.TRANSACTION_DUPLICATE_REVIEW_CATEGORY.getRoute(threadReportID), backTo);
    }
    if (comparisonResult.change.tag) {
        return createDynamicRoute(DYNAMIC_ROUTES.TRANSACTION_DUPLICATE_REVIEW_TAG.getRoute(threadReportID), backTo);
    }
    if (comparisonResult.change.description) {
        return createDynamicRoute(DYNAMIC_ROUTES.TRANSACTION_DUPLICATE_REVIEW_DESCRIPTION.getRoute(threadReportID), backTo);
    }
    if (comparisonResult.change.taxCode) {
        return createDynamicRoute(DYNAMIC_ROUTES.TRANSACTION_DUPLICATE_REVIEW_TAX_CODE.getRoute(threadReportID), backTo);
    }
    if (comparisonResult.change.billable) {
        return createDynamicRoute(DYNAMIC_ROUTES.TRANSACTION_DUPLICATE_REVIEW_BILLABLE.getRoute(threadReportID), backTo);
    }
    if (comparisonResult.change.reimbursable) {
        return createDynamicRoute(DYNAMIC_ROUTES.TRANSACTION_DUPLICATE_REVIEW_REIMBURSABLE.getRoute(threadReportID), backTo);
    }

    return createDynamicRoute(DYNAMIC_ROUTES.TRANSACTION_DUPLICATE_CONFIRMATION.getRoute(threadReportID), backTo);
};

type TranslationPathOrText = {
    translationPath?: TranslationPaths;
    text?: string;
};

/**
 * Normalize the last four digits to always return 4 characters.
 * If the number is shorter than 4 digits, it will be padded with X's.
 */
function formatLastFourPAN(lastFourPAN?: string): string {
    if (lastFourPAN === undefined || lastFourPAN.length === 0) {
        return '';
    }
    const digitsOnly = lastFourPAN.replaceAll(/\D/g, '');
    return digitsOnly ? digitsOnly.slice(-4).padStart(4, 'X') : '';
}

function getMultiLevelTagViolationsCount(violations: OnyxTypes.TransactionViolations): number {
    return violations?.reduce((acc, violation) => {
        if (violation.type === CONST.VIOLATION_TYPES.VIOLATION && violation.name === CONST.VIOLATIONS.SOME_TAG_LEVELS_REQUIRED) {
            const violationCount = violation?.data?.errorIndexes?.length ?? 0;
            return acc + violationCount;
        }
        return acc;
    }, 0);
}

function getViolationTranslatePath(
    violations: OnyxTypes.TransactionViolations,
    hasFieldErrors: boolean,
    violationMessage: string,
    isTransactionOnHold: boolean,
    shouldShowOnlyViolations: boolean,
): TranslationPathOrText {
    // Filter out receiptRequired when itemizedReceiptRequired exists (itemized supersedes regular receipt)
    const receiptFilteredViolations = filterReceiptViolations(violations);

    const filteredViolations = receiptFilteredViolations.filter((violation) => {
        if (shouldShowOnlyViolations) {
            return isHardViolationOrRateDateWarning(violation);
        }
        return true;
    });

    const violationsCount = filteredViolations.length ?? 0;
    const tagViolationsCount = getMultiLevelTagViolationsCount(filteredViolations) ?? 0;
    const hasViolationsAndHold = violationsCount > 0 && isTransactionOnHold;
    const isTooLong = violationsCount > 1 || tagViolationsCount > 1 || violationMessage.length > CONST.REPORT_VIOLATIONS.RBR_MESSAGE_MAX_CHARACTERS_FOR_PREVIEW;
    const hasViolationsAndFieldErrors = violationsCount > 0 && hasFieldErrors;

    return isTooLong || hasViolationsAndHold || hasViolationsAndFieldErrors || isTransactionOnHold ? {translationPath: 'violations.reviewRequired'} : {text: violationMessage};
}

/**
 * Extracts unique error messages from report actions. If no report or actions are found,
 * it returns an empty array. It identifies the latest error in each action and filters out duplicates to
 * ensure only unique error messages are returned.
 */
function getUniqueActionErrorsForTransaction(reportActions: OnyxTypes.ReportActions, transaction: OnyxTypes.Transaction | undefined) {
    const reportErrors = Object.values(reportActions).map((reportAction) => {
        const errors = reportAction.errors ?? {};
        const key = Object.keys(errors).sort().reverse().at(0) ?? '';
        const error = errors[key];
        if (isMoneyRequestAction(reportAction) && getOriginalMessage(reportAction)?.IOUTransactionID) {
            if (getOriginalMessage(reportAction)?.IOUTransactionID === transaction?.transactionID) {
                return typeof error === 'string' ? error : '';
            }
            return '';
        }
        return typeof error === 'string' ? error : '';
    });

    return [...new Set(reportErrors)].filter((err) => err.length);
}

/**
 * Whether a distance expense's route has actually resolved locally - even to a genuine 0-distance trip - rather than
 * still being computed by the server. This is the real signal for whether the amount/merchant are safe to show,
 * regardless of whether the resulting amount happens to be $0.
 */
function hasResolvedDistance(transaction: OnyxEntry<OnyxTypes.Transaction>): boolean {
    return typeof transaction?.comment?.customUnit?.quantity === 'number' || typeof transaction?.routes?.route0?.distance === 'number';
}

function getTransactionPreviewTextAndTranslationPaths({
    iouReport,
    policy,
    transaction,
    action,
    violations,
    transactionDetails,
    isBillSplit,
    shouldShowRBR,
    violationMessage,
    reportActions,
    originalTransaction,
    convertToDisplayString,
    dateFnsLocale,
}: {
    iouReport: OnyxEntry<OnyxTypes.Report>;
    policy: OnyxEntry<OnyxTypes.Policy>;
    transaction: OnyxEntry<OnyxTypes.Transaction>;
    action: OnyxEntry<OnyxTypes.ReportAction>;
    violations: OnyxTypes.TransactionViolations;
    transactionDetails: Partial<TransactionDetails>;
    isBillSplit: boolean;
    shouldShowRBR: boolean;
    violationMessage?: string;
    reportActions?: OnyxTypes.ReportActions;
    originalTransaction?: OnyxEntry<OnyxTypes.Transaction>;
    convertToDisplayString: CurrencyListActionsContextType['convertToDisplayString'];
    dateFnsLocale: DateFnsLocale | undefined;
}) {
    const isFetchingWaypoints = isFetchingWaypointsFromServer(transaction);
    const isTransactionOnHold = isOnHold(transaction);
    const isMoneyRequestSettled = isSettled(iouReport?.reportID);
    const isSettlementOrApprovalPartial = !!iouReport?.pendingFields?.partial;

    // We don't use isOnHold because it's true for duplicated transaction too and we only want to show hold message if the transaction is truly on hold
    const shouldShowHoldMessage = !(isMoneyRequestSettled && !isSettlementOrApprovalPartial) && !!transaction?.comment?.hold;
    const isTransactionScanning = isScanning(transaction);
    const hasFieldErrors = hasMissingSmartscanFields(transaction, iouReport);
    const isGroupPolicy = isGroupPolicyUtil(policy);

    const hasActionWithErrors = hasActionWithErrorsForTransaction(iouReport?.reportID, transaction, reportActions);

    const {amount: requestAmount, currency: requestCurrency} = transactionDetails;

    let RBRMessage: TranslationPathOrText | undefined;

    if (!shouldShowRBR || !transaction) {
        RBRMessage = {text: ''};
    }

    // The caller appends the hold, so resolve the rest as if the expense weren't held - otherwise it collapses into "Review required".
    const violationsForRBR = shouldShowHoldMessage ? violations.filter((violation) => violation.name !== CONST.VIOLATIONS.HOLD) : violations;
    const isOnHoldForRBR = isTransactionOnHold && !shouldShowHoldMessage;

    const path = getViolationTranslatePath(violationsForRBR, hasFieldErrors, violationMessage ?? '', isOnHoldForRBR, !isGroupPolicy);
    if (path.translationPath === 'violations.reviewRequired' || (RBRMessage === undefined && violationMessage)) {
        RBRMessage = path;
    }

    if ((RBRMessage === undefined || RBRMessage.text === '') && isDistanceRequest(transaction) && violationMessage) {
        const hasModifiedAmountViolation = violations?.some(
            (violation) => violation.name === CONST.VIOLATIONS.MODIFIED_AMOUNT && (violation.type === CONST.VIOLATION_TYPES.VIOLATION || violation.type === CONST.VIOLATION_TYPES.NOTICE),
        );

        if (hasModifiedAmountViolation) {
            RBRMessage = {text: violationMessage};
        }
    }

    if (hasReceiptError(transaction) && RBRMessage === undefined) {
        const transactionErrors = transaction?.errorFields?.route ?? transaction?.errorFields?.waypoints ?? transaction?.errors;
        const receiptError = Object.values(transactionErrors ?? {}).find(isReceiptError);
        const serverReason = receiptError?.message?.trim();
        RBRMessage = serverReason ? {text: StringUtils.lineBreaksToSpaces(Parser.htmlToText(serverReason))} : {translationPath: 'iou.error.receiptFailureMessageShort'};
    }

    if (hasFieldErrors && RBRMessage === undefined) {
        const isFromExpenseReport = isExpenseOrBillReport(iouReport);
        const amountMissing = isAmountMissing(transaction, isFromExpenseReport);
        const merchantMissing = isFromExpenseReport && isMerchantMissing(transaction);
        if (amountMissing && merchantMissing) {
            RBRMessage = {translationPath: 'violations.reviewRequired'};
        } else if (merchantMissing) {
            RBRMessage = {translationPath: 'iou.missingMerchant'};
        } else if (amountMissing) {
            RBRMessage = {translationPath: 'iou.missingAmount'};
        }
    }

    if (RBRMessage === undefined && hasActionWithErrors && !!reportActions) {
        const actionsWithErrors = getUniqueActionErrorsForTransaction(reportActions, transaction);
        RBRMessage = actionsWithErrors.length > 1 ? {translationPath: 'violations.reviewRequired'} : {text: actionsWithErrors.at(0)};
    }

    if (RBRMessage === undefined && hasDynamicExternalWorkflow(policy)) {
        const dewSubmitFailedAction = getMostRecentActiveDEWSubmitFailedAction(reportActions);
        if (dewSubmitFailedAction && isDynamicExternalWorkflowSubmitFailedAction(dewSubmitFailedAction)) {
            const originalMessage = getOriginalMessage(dewSubmitFailedAction);
            const dewErrorMessage = originalMessage?.message;
            RBRMessage = dewErrorMessage ? {text: dewErrorMessage} : {translationPath: 'iou.error.other'};
        }
    }

    let previewTypeText: TranslationPathOrText = {translationPath: getExpenseTypeTranslationKey(getTransactionType(transaction))};

    if (isTransactionScanning) {
        previewTypeText = {translationPath: 'common.receipt'};
    } else if (isBillSplit) {
        previewTypeText = {translationPath: 'iou.split'};
    }

    if (RBRMessage?.text === CONST.ERROR.BANK_ACCOUNT_SAME_DEPOSIT_AND_WITHDRAWAL_ERROR) {
        RBRMessage = {translationPath: 'bankAccount.error.sameDepositAndWithdrawalAccount'};
    }

    RBRMessage ??= {text: ''};

    let previewDateText: TranslationPathOrText | undefined;
    if (!isCreatedMissing(transaction)) {
        const created = getFormattedCreated(transaction);
        const date = DateUtils.formatToMonthDayWithOptionalYearInUTC(created, dateFnsLocale);
        previewDateText = {text: date};
    }

    // Paid, Approved, Review required and the hold message are omitted here: the status badge and the RBR row already show them.
    const previewStatusText: TranslationPathOrText[] = [];

    if (isPending(transaction)) {
        previewStatusText.push({translationPath: 'iou.pending'});
    }

    if (hasPendingRTERViolation(violations)) {
        previewStatusText.push({translationPath: 'iou.pendingMatch'});
    }

    const amount = isBillSplit ? getAmount(originalTransaction ?? transaction) : requestAmount;
    let displayAmountText: TranslationPathOrText = isTransactionScanning ? {translationPath: 'iou.receiptStatusTitle'} : {text: convertToDisplayString(amount, requestCurrency)};
    if (isFetchingWaypoints && !hasResolvedDistance(transaction)) {
        displayAmountText = {translationPath: 'iou.fieldPending'};
    } else if (isFailedScanAmountPlaceholder(transaction, isMoneyRequestSettled)) {
        displayAmountText = {text: ''};
    }

    const iouOriginalMessage: OnyxEntry<OnyxTypes.OriginalMessageIOU> = isMoneyRequestAction(action) ? (getOriginalMessage(action) ?? undefined) : undefined;
    const displayDeleteAmountText: TranslationPathOrText = {text: convertToDisplayString(iouOriginalMessage?.amount, iouOriginalMessage?.currency)};

    return {
        RBRMessage,
        /** Whether the hold has to be appended to the RBR message, after any other reason the expense is flagged for */
        shouldShowHoldMessage,
        displayAmountText,
        displayDeleteAmountText,
        previewDateText,
        previewStatusText,
        previewTypeText,
    };
}

/**
 * The over-auto-approval-limit notice ships without `showInReview`, so the notice-type check that gates the preview RBR
 * skips it, even though it is worth an RBR for whoever has to approve the report. `shouldShowViolation` is the single
 * rule for who that is, and it is applied here rather than trusting the array because some callers pass raw Onyx
 * violations instead of the visible ones.
 */
function hasVisibleOverAutoApprovalLimitViolation(
    transaction: OnyxEntry<OnyxTypes.Transaction> | undefined,
    violations: OnyxTypes.TransactionViolations,
    currentUserEmail: string,
    currentUserAccountID: number,
    report: OnyxEntry<OnyxTypes.Report>,
    policy: OnyxEntry<OnyxTypes.Policy>,
): boolean {
    if (!violations?.some((violation) => violation.name === CONST.VIOLATIONS.OVER_AUTO_APPROVAL_LIMIT)) {
        return false;
    }

    return shouldShowViolation(report, policy, CONST.VIOLATIONS.OVER_AUTO_APPROVAL_LIMIT, currentUserEmail, currentUserAccountID, true, transaction);
}

function createTransactionPreviewConditionals({
    iouReport,
    iouReportOwnerLogin,
    policy,
    transaction,
    action,
    violations,
    transactionDetails,
    isBillSplit,
    isReportAPolicyExpenseChat,
    areThereDuplicates,
    currentUserEmail,
    currentUserAccountID,
    reportActions,
}: {
    iouReport: OnyxEntry<OnyxTypes.Report>;
    iouReportOwnerLogin: string | undefined;
    policy: OnyxEntry<OnyxTypes.Policy>;
    transaction: OnyxEntry<OnyxTypes.Transaction> | undefined;
    action: OnyxEntry<OnyxTypes.ReportAction>;
    violations: OnyxTypes.TransactionViolations;
    transactionDetails: Partial<TransactionDetails>;
    isBillSplit: boolean;
    isReportAPolicyExpenseChat: boolean;
    areThereDuplicates: boolean;
    currentUserEmail: string;
    currentUserAccountID: number;
    reportActions?: OnyxTypes.ReportActions;
}) {
    const {amount: requestAmount, comment: requestComment, merchant, category} = transactionDetails;

    const requestMerchant = truncate(merchant, {length: CONST.REQUEST_PREVIEW.MAX_LENGTH});
    const description = truncate(StringUtils.lineBreaksToSpaces(requestComment), {length: CONST.REQUEST_PREVIEW.MAX_LENGTH});

    const isMoneyRequestSettled = isSettled(iouReport?.reportID);
    const isApproved = isReportApproved({report: iouReport});
    const isSettlementOrApprovalPartial = !!iouReport?.pendingFields?.partial;

    // Notice violations only show on group workspaces, so check the workspace before reading the violations
    const hasViolationsOfTypeNotice =
        !!iouReport &&
        isGroupPolicyUtil(policy) &&
        hasNoticeTypeViolation(transaction, violations, currentUserEmail ?? '', currentUserAccountID, iouReport ?? undefined, iouReportOwnerLogin, policy, true);
    const hasFieldErrors = hasMissingSmartscanFields(transaction, iouReport);

    const isFetchingWaypoints = isFetchingWaypointsFromServer(transaction);

    const isTransactionOnHold = isOnHold(transaction);
    const isFullySettled = isMoneyRequestSettled && !isSettlementOrApprovalPartial;
    const isFullyApproved = isApproved && !isSettlementOrApprovalPartial;

    const shouldShowSkeleton = isEmptyObject(transaction) && !isMessageDeleted(action) && !isDeletedAction(action) && action?.pendingAction !== CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE;

    const categoryForDisplay = isCategoryMissing(category) ? '' : category;

    const shouldShowCategory = !!categoryForDisplay && isReportAPolicyExpenseChat;

    const hasAnyViolations =
        !!hasViolationsOfTypeNotice ||
        hasWarningTypeViolation(transaction, violations, currentUserEmail ?? '', currentUserAccountID, iouReport ?? undefined, iouReportOwnerLogin, policy) ||
        hasViolation(transaction, violations, currentUserEmail ?? '', currentUserAccountID, iouReport ?? undefined, iouReportOwnerLogin, policy, true) ||
        hasVisibleOverAutoApprovalLimitViolation(transaction, violations, currentUserEmail ?? '', currentUserAccountID, iouReport ?? undefined, policy) ||
        (isDistanceRequest(transaction) &&
            violations?.some(
                (violation) => violation.name === CONST.VIOLATIONS.MODIFIED_AMOUNT && (violation.type === CONST.VIOLATION_TYPES.VIOLATION || violation.type === CONST.VIOLATION_TYPES.NOTICE),
            ));
    const hasErrorOrOnHold = hasFieldErrors || (!isFullySettled && !isFullyApproved && isTransactionOnHold);
    const hasReportViolationsOrActionErrors = hasActionWithErrorsForTransaction(iouReport?.reportID, transaction, reportActions);
    const isDEWSubmitFailed = hasDynamicExternalWorkflow(policy) && !!getMostRecentActiveDEWSubmitFailedAction(reportActions);
    const shouldShowRBR = hasAnyViolations || hasErrorOrOnHold || hasReportViolationsOrActionErrors || hasReceiptError(transaction) || isDEWSubmitFailed;

    // When there are no settled transactions in duplicates, show the "Keep this one" button
    const shouldShowKeepButton = areThereDuplicates;
    const participantAccountIDs = isMoneyRequestAction(action) && isBillSplit ? (getOriginalMessage(action)?.participantAccountIDs ?? []) : [];
    const shouldShowSplitShare = isBillSplit && !!requestAmount && requestAmount > 0 && participantAccountIDs.includes(currentUserAccountID);
    /*
 Show the merchant for IOUs and expenses only if:
 - the merchant is not empty, is custom, or is not related to scanning smartscan;
 - the expense is not a distance expense with a route that hasn't resolved yet - in this case,
   the merchant says: "Route pending...", which is already shown in the amount field;
*/
    const shouldShowMerchant = !isInvalidMerchantValue(requestMerchant) && !(isFetchingWaypoints && !hasResolvedDistance(transaction));
    const shouldShowDescription = !!description && !shouldShowMerchant && !isScanning(transaction);

    return {
        shouldShowSkeleton,
        shouldShowRBR,
        shouldShowCategory,
        shouldShowKeepButton,
        shouldShowSplitShare,
        shouldShowMerchant,
        shouldShowDescription,
    };
}

/**
 * Lightweight check for whether a transaction has any RBR (Red Brick Road) indicator.
 * Evaluates transaction-level signals (violations, hold, missing fields, receipt errors,
 * report action errors, and DEW submit failures) with proper context for dismissed
 * violations and report settlement/approval status.
 *
 * This logic mirrors the `shouldShowRBR` computation in `createTransactionPreviewConditionals`.
 */
function transactionHasRBR(
    transaction: OnyxEntry<OnyxTypes.Transaction>,
    violations: OnyxTypes.TransactionViolations,
    currentUserEmail: string,
    currentUserAccountID: number,
    iouReport: OnyxEntry<OnyxTypes.Report>,
    iouReportOwnerLogin: string | undefined,
    policy: OnyxEntry<OnyxTypes.Policy>,
    reportActions?: OnyxTypes.ReportActions,
    // Optional precomputed action-error state. When provided, the per-transaction action-error check is an O(1)
    // lookup instead of re-scanning every report action — build it once with getActionErrorsByTransaction.
    actionErrors?: ActionErrorsByTransaction,
): boolean {
    if (!transaction) {
        return false;
    }

    // Check for non-dismissed violation-type or warning-type violations
    if (
        hasViolation(transaction, violations, currentUserEmail, currentUserAccountID, iouReport, iouReportOwnerLogin, policy, true) ||
        hasWarningTypeViolation(transaction, violations, currentUserEmail, currentUserAccountID, iouReport, iouReportOwnerLogin, policy)
    ) {
        return true;
    }

    // Notice violations only show on group workspaces, so check the workspace before reading the violations
    if (isGroupPolicyUtil(policy) && hasNoticeTypeViolation(transaction, violations, currentUserEmail, currentUserAccountID, iouReport, iouReportOwnerLogin, policy, true)) {
        return true;
    }

    // Check for the over-auto-approval-limit notice, which reaches the approver without showInReview
    if (hasVisibleOverAutoApprovalLimitViolation(transaction, violations, currentUserEmail, currentUserAccountID, iouReport, policy)) {
        return true;
    }

    // Check for distance-request modified-amount violations (type VIOLATION or NOTICE)
    if (
        isDistanceRequest(transaction) &&
        violations?.some(
            (violation) => violation.name === CONST.VIOLATIONS.MODIFIED_AMOUNT && (violation.type === CONST.VIOLATION_TYPES.VIOLATION || violation.type === CONST.VIOLATION_TYPES.NOTICE),
        )
    ) {
        return true;
    }

    // Check if transaction is on hold — only counts as RBR when the report
    // is not fully settled and not fully approved (matching createTransactionPreviewConditionals)
    const isSettlementOrApprovalPartial = !!iouReport?.pendingFields?.partial;
    const isFullySettled = isSettled(iouReport?.reportID) && !isSettlementOrApprovalPartial;
    const isFullyApproved = isReportApproved({report: iouReport}) && !isSettlementOrApprovalPartial;
    if (!isFullySettled && !isFullyApproved && isOnHold(transaction)) {
        return true;
    }

    // Check if transaction has missing required fields (uses hasMissingSmartscanFields
    // which guards against distance requests and receipts being scanned)
    if (hasMissingSmartscanFields(transaction, iouReport)) {
        return true;
    }

    // Check if transaction has receipt error
    if (hasReceiptError(transaction)) {
        return true;
    }

    // Check for report action errors associated with this transaction
    if (hasActionWithErrorsForTransaction(iouReport?.reportID, transaction, reportActions, actionErrors)) {
        return true;
    }

    // Check for DEW submit failures
    if (hasDynamicExternalWorkflow(policy) && !!getMostRecentActiveDEWSubmitFailedAction(reportActions)) {
        return true;
    }

    return false;
}

/**
 * Compare two transactions by their RBR (Red Brick Road) status.
 * Transactions with RBR indicators are sorted before those without.
 * Returns 0 when both transactions have the same RBR status.
 */
function compareByRBR(
    a: OnyxTypes.Transaction,
    b: OnyxTypes.Transaction,
    violations: Record<string, OnyxTypes.TransactionViolations | undefined> | undefined,
    currentUserEmail: string,
    currentUserAccountID: number,
    iouReport: OnyxEntry<OnyxTypes.Report>,
    iouReportOwnerLogin: string | undefined,
    policy: OnyxEntry<OnyxTypes.Policy>,
    reportActions?: OnyxTypes.ReportActions,
): number {
    const aViolations = violations?.[`${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}${a.transactionID}`] ?? [];
    const bViolations = violations?.[`${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}${b.transactionID}`] ?? [];
    const aHasRBR = transactionHasRBR(a, aViolations, currentUserEmail, currentUserAccountID, iouReport, iouReportOwnerLogin, policy, reportActions);
    const bHasRBR = transactionHasRBR(b, bViolations, currentUserEmail, currentUserAccountID, iouReport, iouReportOwnerLogin, policy, reportActions);
    if (aHasRBR === bHasRBR) {
        return 0;
    }
    return aHasRBR ? -1 : 1;
}

function getTransactionPreviewParticipantIDs(report: OnyxEntry<OnyxTypes.Report>, reportPreviewAction: OnyxEntry<OnyxTypes.ReportAction>) {
    return {
        managerID: report?.managerID ?? reportPreviewAction?.childManagerAccountID ?? CONST.DEFAULT_NUMBER_ID,
        ownerAccountID: report?.ownerAccountID ?? reportPreviewAction?.childOwnerAccountID ?? CONST.DEFAULT_NUMBER_ID,
    };
}

export {
    getReviewNavigationRoute,
    getTransactionPreviewParticipantIDs,
    getTransactionPreviewTextAndTranslationPaths,
    createTransactionPreviewConditionals,
    getViolationTranslatePath,
    getUniqueActionErrorsForTransaction,
    formatLastFourPAN,
    transactionHasRBR,
    compareByRBR,
};
export type {TranslationPathOrText};
