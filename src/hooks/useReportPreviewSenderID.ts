/**
 * Finds the single account a report preview can be attributed to, so its avatar shows one person instead of both
 * participants. Returns undefined when the expenses on the report could have come from more than one account.
 */
import type {PersonalDetailsByLogin} from '@components/PersonalDetailsByLoginProvider';

import {convertAttendeesToArray} from '@libs/AttendeeUtils';
import getNonEmptyStringOnyxID from '@libs/getNonEmptyStringOnyxID';
import {getAllNonDeletedTransactions} from '@libs/MoneyRequestReportUtils';
import {getIOUActionsByTransactionID, getOriginalMessage, isDeletedParentAction, isMoneyRequestAction, isSentMoneyReportAction} from '@libs/ReportActionsUtils';
import {isDM, isIOUReport} from '@libs/ReportUtils';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {StableReport} from '@src/selectors/Report';
import {hasOnceLoadedReportActionsSelector, isLoadingInitialReportActionsSelector} from '@src/selectors/ReportMetaData';
import type {Policy, Report, ReportAction, ReportActions, Transaction} from '@src/types/onyx';

import type {OnyxEntry} from 'react-native-onyx';

import useCurrentUserPersonalDetails from './useCurrentUserPersonalDetails';
import useOnyx from './useOnyx';
import {usePersonalDetailsByLogins} from './usePersonalDetailByLogin';
import useReportTransactionsCollection from './useReportTransactionsCollection';

function getSplitAuthor(transaction: Transaction, splits?: Array<ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.IOU>>) {
    const {originalTransactionID, source} = transaction.comment ?? {};

    if (source !== CONST.IOU.TYPE.SPLIT || originalTransactionID === undefined) {
        return undefined;
    }

    const splitAction = splits?.find((split) => getOriginalMessage(split)?.IOUTransactionID === originalTransactionID);

    if (!splitAction) {
        return undefined;
    }

    return splitAction.actorAccountID;
}

const getIOUActionsSelector = (actions: OnyxEntry<ReportActions>): Array<ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.IOU>> => {
    return Object.values(actions ?? {}).filter(isMoneyRequestAction);
};

const getLastActorAccountIDSelector = (report: OnyxEntry<Report>): number | undefined => report?.lastActorAccountID;

const getSplitsSelector = (actions: OnyxEntry<ReportActions>): Array<ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.IOU>> => {
    return Object.values(actions ?? {})
        .filter(isMoneyRequestAction)
        .filter((act) => getOriginalMessage(act)?.type === CONST.IOU.REPORT_ACTION_TYPE.SPLIT);
};

function getTransactionDirectionSign(transaction: Transaction): number | undefined {
    const modifiedAmount = Number(transaction.modifiedAmount);

    if (Number.isFinite(modifiedAmount) && modifiedAmount !== 0) {
        return Math.sign(modifiedAmount);
    }

    if (transaction.amount !== 0) {
        return Math.sign(transaction.amount);
    }

    return undefined;
}

function hasPendingScanStateAndUnknownDirection(transaction: Transaction): boolean {
    if (transaction.receipt?.source === undefined) {
        return false;
    }

    if (transaction.receipt?.state !== CONST.IOU.RECEIPT_STATE.SCAN_READY && transaction.receipt?.state !== CONST.IOU.RECEIPT_STATE.SCANNING) {
        return false;
    }

    if (getTransactionDirectionSign(transaction) !== undefined) {
        return false;
    }

    return true;
}

function getPendingScanActorAccountID(
    transaction: Transaction,
    action: OnyxEntry<ReportAction>,
    iouReport: OnyxEntry<Report>,
    chatReportLastActorAccountID: number | undefined,
): number | undefined {
    if (!hasPendingScanStateAndUnknownDirection(transaction)) {
        return undefined;
    }

    const chatLastActorAccountID = Number(chatReportLastActorAccountID);
    const validPendingScanActorAccountIDs = new Set([action?.childOwnerAccountID, action?.childManagerAccountID, iouReport?.ownerAccountID, iouReport?.managerID].filter(Boolean));

    if (
        Number.isFinite(chatLastActorAccountID) &&
        chatLastActorAccountID > 0 &&
        chatLastActorAccountID !== CONST.ACCOUNT_ID.CONCIERGE &&
        validPendingScanActorAccountIDs.has(chatLastActorAccountID)
    ) {
        return chatLastActorAccountID;
    }

    const previewLastActorAccountID = Number(action?.childLastActorAccountID);

    if (!Number.isFinite(previewLastActorAccountID) || previewLastActorAccountID <= 0) {
        return undefined;
    }

    return previewLastActorAccountID;
}

function getAccountIDFromTransactionDirection(transaction: Transaction, action: OnyxEntry<ReportAction>, iouReport: OnyxEntry<Report>): number | undefined {
    const directionSign = getTransactionDirectionSign(transaction);

    if (directionSign === undefined) {
        return undefined;
    }

    const accountID = Number(directionSign > 0 ? (action?.childOwnerAccountID ?? iouReport?.ownerAccountID) : (action?.childManagerAccountID ?? iouReport?.managerID));

    if (!Number.isFinite(accountID) || accountID <= 0) {
        return undefined;
    }

    return accountID;
}

function isExplicitlyDeletedIOUAction(iouAction: ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.IOU>): boolean {
    const originalMessage = getOriginalMessage(iouAction);

    if (originalMessage?.deleted || isDeletedParentAction(iouAction) || iouAction.pendingAction === CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE) {
        return true;
    }

    const message = iouAction.message;

    if (Array.isArray(message)) {
        return message.some((fragment) => !!fragment?.deleted);
    }

    return !!message?.deleted;
}

type GetReportPreviewSenderIDParams = {
    iouReport: OnyxEntry<Report>;
    action: OnyxEntry<ReportAction>;
    chatReport: OnyxEntry<StableReport>;
    chatReportLastActorAccountID?: number;
    iouActions: Array<ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.IOU>> | undefined;
    transactions: Transaction[] | undefined;
    attendeesPersonalDetails: PersonalDetailsByLogin;
    splits: Array<ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.IOU>> | undefined;
    policy: OnyxEntry<Policy>;
    currentUserAccountID: number;
    hasFinishedInitialReportActionsLoad?: boolean;
};

function getReportPreviewSenderID({
    iouReport,
    action,
    chatReport,
    chatReportLastActorAccountID,
    iouActions,
    transactions,
    attendeesPersonalDetails,
    splits,
    policy,
    currentUserAccountID,
    hasFinishedInitialReportActionsLoad,
}: GetReportPreviewSenderIDParams): number | undefined {
    const isOptimisticReportPreview = action?.isOptimisticAction && action?.actionName === CONST.REPORT.ACTIONS.TYPE.REPORT_PREVIEW && isIOUReport(iouReport);

    if (isOptimisticReportPreview) {
        return currentUserAccountID;
    }
    const loadedTransactionCount = transactions?.length ?? 0;
    const childMoneyRequestCount = action?.childMoneyRequestCount ?? 0;
    const activeMoneyRequestCount = iouReport?.transactionCount ?? childMoneyRequestCount;
    const activeIOUActions = iouActions?.filter((iouAction) => !isExplicitlyDeletedIOUAction(iouAction)) ?? [];
    const uniqueIOUActionActorMap = new Map<string, number>();

    for (const iouAction of activeIOUActions) {
        const iouTransactionID = getOriginalMessage(iouAction)?.IOUTransactionID;

        if (!iouTransactionID || iouAction.actorAccountID === undefined) {
            continue;
        }

        uniqueIOUActionActorMap.set(iouTransactionID, iouAction.actorAccountID);
    }

    const hasCompleteActionCoverage = activeMoneyRequestCount > 0 && uniqueIOUActionActorMap.size >= activeMoneyRequestCount;
    const areAllActiveChildRequestsCreatedByOneActor = uniqueIOUActionActorMap.size > 0 && new Set(uniqueIOUActionActorMap.values()).size < 2;
    const canInferFromIOUActionsDuringPartialHydration = loadedTransactionCount > 0 && hasCompleteActionCoverage && activeIOUActions.length > 0 && areAllActiveChildRequestsCreatedByOneActor;

    // After refresh, the preview action can hydrate before all active child transactions.
    // Avoid collapsing to one avatar unless the available IOU actions already prove the remaining
    // active requests all belong to the same sender.
    if (!hasFinishedInitialReportActionsLoad && activeMoneyRequestCount > loadedTransactionCount && !canInferFromIOUActionsDuringPartialHydration) {
        return undefined;
    }

    // Index the actions once, so finding the action of each expense doesn't scan every action again for each expense
    const iouActionsByTransactionID = getIOUActionsByTransactionID(activeIOUActions);
    const transactionActorAccountIDs = transactions?.map((transaction) => {
        return iouActionsByTransactionID.get(transaction.transactionID)?.actorAccountID ?? getPendingScanActorAccountID(transaction, action, iouReport, chatReportLastActorAccountID);
    });
    const transactionSigns = transactions?.map((transaction) => getTransactionDirectionSign(transaction)) ?? [];

    const hasActorAccountIDForEachTransaction =
        activeIOUActions.length > 0 && !!transactionActorAccountIDs && transactionActorAccountIDs.length > 0 && transactionActorAccountIDs.every((accountID) => accountID !== undefined);

    // 1. Use actorAccountID when it is available for every transaction. Otherwise, fall back to known transaction direction only.
    if (hasActorAccountIDForEachTransaction) {
        const areAllTransactionsCreatedByOneActor = new Set(transactionActorAccountIDs).size < 2;

        if (!areAllTransactionsCreatedByOneActor) {
            return undefined;
        }
    } else {
        const transactionsWithUnknownDirection = (transactions ?? []).filter((transaction, index) => transactionSigns.at(index) === undefined);
        const hasUnknownDirection = transactionSigns.some((sign) => sign === undefined);
        const unknownDirectionComesOnlyFromPendingScans = transactionsWithUnknownDirection.length > 0 && transactionsWithUnknownDirection.every(hasPendingScanStateAndUnknownDirection);
        const hasOnlyUnknownDirections = transactionSigns.length > 0 && transactionSigns.every((sign) => sign === undefined);
        const hasOnlyUnknownNonPendingScanDirections =
            hasOnlyUnknownDirections && transactionsWithUnknownDirection.every((transaction) => !hasPendingScanStateAndUnknownDirection(transaction));

        if (unknownDirectionComesOnlyFromPendingScans) {
            const inferredActorAccountIDs = (transactions ?? [])
                .map((transaction, index) => {
                    return transactionActorAccountIDs?.at(index) ?? getAccountIDFromTransactionDirection(transaction, action, iouReport);
                })
                .filter((accountID): accountID is number => accountID !== undefined);

            if (new Set(inferredActorAccountIDs).size > 1) {
                return undefined;
            }
        }

        if (hasUnknownDirection && !unknownDirectionComesOnlyFromPendingScans && !hasOnlyUnknownNonPendingScanDirections) {
            return undefined;
        }

        const knownTransactionSigns = transactionSigns.filter((sign): sign is number => sign !== undefined);

        if (knownTransactionSigns.length === 0 && !hasOnlyUnknownNonPendingScanDirections) {
            return undefined;
        }

        // 1. If all amounts have the same sign - either all amounts are positive or all amounts are negative.
        // We have to do it this way because there can be a case when actions are not available.
        // See: https://github.com/Expensify/App/pull/64802#issuecomment-3008944401
        const areAmountsSignsTheSame = hasOnlyUnknownNonPendingScanDirections || new Set(knownTransactionSigns).size < 2;

        if (!areAmountsSignsTheSame) {
            return undefined;
        }
    }

    // 2. If there is only one attendee - we check that by counting unique emails converted to account IDs in the attendees list.
    // This is a fallback added because: https://github.com/Expensify/App/pull/64802#issuecomment-3007906310

    const attendeesIDs = transactions
        // If the transaction is a split, then attendees are not present as a property so we need to use a helper function.
        ?.flatMap<number | undefined>((tr) =>
            convertAttendeesToArray(tr.comment?.attendees).map((att) =>
                tr.comment?.source === CONST.IOU.TYPE.SPLIT ? getSplitAuthor(tr, splits) : attendeesPersonalDetails[att.email ?? '']?.accountID,
            ),
        )
        .filter((accountID) => !!accountID);

    const isThereOnlyOneAttendee = new Set(attendeesIDs).size <= 1;

    if (!isThereOnlyOneAttendee) {
        return undefined;
    }

    // If the action is a 'Send Money' flow, it will only have one transaction, but the person who sent the money is the child manager account, not the child owner account.
    const isSendMoneyFlowBasedOnActions = activeIOUActions.length > 0 && activeIOUActions.every(isSentMoneyReportAction);
    // This is used only if there are no IOU actions in the Onyx
    // eslint-disable-next-line rulesdir/no-negated-variables
    const isSendMoneyFlowBasedOnTransactions =
        !!action && action.childMoneyRequestCount === 0 && transactions?.length === 1 && (chatReport ? isDM(chatReport) : policy?.type === CONST.POLICY.TYPE.PERSONAL);

    const isSendMoneyFlow = activeIOUActions.length > 0 ? isSendMoneyFlowBasedOnActions : isSendMoneyFlowBasedOnTransactions;

    const singleAvatarAccountID = isSendMoneyFlow ? action?.childManagerAccountID : action?.childOwnerAccountID;

    return singleAvatarAccountID;
}

type UseReportPreviewTransactionsParams = {
    shouldFetchData: boolean;
    childReportID: string | undefined;
    iouActions: Array<ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.IOU>> | undefined;
    activeMoneyRequestCount: number;
};

// React Compiler does not cache values computed between hook calls, so the filtering lives after this hook's only hook call.
function useReportPreviewTransactions({shouldFetchData, childReportID, iouActions, activeMoneyRequestCount}: UseReportPreviewTransactionsParams): Transaction[] | undefined {
    const reportTransactions = useReportTransactionsCollection(shouldFetchData ? childReportID : undefined);
    if (!shouldFetchData) {
        return undefined;
    }

    const allReportTransactions = Object.values(reportTransactions ?? {}).filter((transaction): transaction is Transaction => !!transaction);
    const nonDeletedTransactionsIncludingOrphans = getAllNonDeletedTransactions(reportTransactions, iouActions ?? [], false, true);
    const filteredTransactions =
        nonDeletedTransactionsIncludingOrphans.length < allReportTransactions.length
            ? getAllNonDeletedTransactions(reportTransactions, iouActions ?? [])
            : nonDeletedTransactionsIncludingOrphans;
    if (filteredTransactions.length < allReportTransactions.length && filteredTransactions.length < activeMoneyRequestCount) {
        return nonDeletedTransactionsIncludingOrphans;
    }
    return filteredTransactions;
}

function useReportPreviewSenderID({iouReport, action, chatReport}: {action: OnyxEntry<ReportAction>; chatReport: OnyxEntry<Report>; iouReport: OnyxEntry<Report>}): number | undefined {
    const isOptimisticReportPreview = action?.isOptimisticAction && action?.actionName === CONST.REPORT.ACTIONS.TYPE.REPORT_PREVIEW && isIOUReport(iouReport);

    // Only subscribe to Onyx data if not an optimistic action
    const shouldFetchData = !isOptimisticReportPreview;

    const [iouActions] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${getNonEmptyStringOnyxID(shouldFetchData ? iouReport?.reportID : undefined)}`, {
        selector: getIOUActionsSelector,
    });
    const [hasOnceLoadedReportActions] = useOnyx(`${ONYXKEYS.COLLECTION.RAM_ONLY_REPORT_LOADING_STATE}${getNonEmptyStringOnyxID(shouldFetchData ? action?.childReportID : undefined)}`, {
        selector: hasOnceLoadedReportActionsSelector,
    });
    const [isLoadingInitialReportActions] = useOnyx(`${ONYXKEYS.COLLECTION.RAM_ONLY_REPORT_LOADING_STATE}${getNonEmptyStringOnyxID(shouldFetchData ? action?.childReportID : undefined)}`, {
        selector: isLoadingInitialReportActionsSelector,
    });
    const hasFinishedInitialReportActionsLoad = hasOnceLoadedReportActions === true || isLoadingInitialReportActions === false;

    const transactions = useReportPreviewTransactions({
        shouldFetchData,
        childReportID: action?.childReportID,
        iouActions,
        activeMoneyRequestCount: iouReport?.transactionCount ?? action?.childMoneyRequestCount ?? 0,
    });

    // Only pending scans read the chat's last actor, so other previews skip a subscription that changes on every message.
    const hasPendingScan = !!transactions?.some(hasPendingScanStateAndUnknownDirection);
    const [chatReportLastActorAccountID] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT}${getNonEmptyStringOnyxID(hasPendingScan ? chatReport?.reportID : undefined)}`, {
        selector: getLastActorAccountIDSelector,
    });

    const [splits] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${getNonEmptyStringOnyxID(shouldFetchData ? chatReport?.reportID : undefined)}`, {
        selector: getSplitsSelector,
    });

    const [policy] = useOnyx(`${ONYXKEYS.COLLECTION.POLICY}${getNonEmptyStringOnyxID(shouldFetchData ? iouReport?.policyID : undefined)}`);
    const {accountID: currentUserAccountID} = useCurrentUserPersonalDetails();
    const attendeeLogins = transactions?.flatMap((transaction) => convertAttendeesToArray(transaction.comment?.attendees).map((att) => att.email)) ?? [];
    const attendeesPersonalDetails = usePersonalDetailsByLogins(attendeeLogins);

    return getReportPreviewSenderID({
        iouReport,
        action,
        chatReport,
        chatReportLastActorAccountID,
        iouActions,
        transactions,
        attendeesPersonalDetails,
        splits,
        policy,
        currentUserAccountID,
        hasFinishedInitialReportActionsLoad,
    });
}

export default useReportPreviewSenderID;
export {getReportPreviewSenderID};
