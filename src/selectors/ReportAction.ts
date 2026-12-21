import type {PendingTurn} from '@libs/AgentZeroOptimisticStore';
import {
    filterOutDeprecatedReportActions,
    getIOUActionForTransactionID,
    getLatestConciergeFeedbackActionIDFromReportActions,
    getLinkedTransactionID,
    getOriginalMessage,
    getSortedReportActions,
    isActionOfType,
    isForwardedAction,
    isMoneyRequestAction,
    isReportPreviewAction,
    isSubmittedAction,
} from '@libs/ReportActionsUtils';
import {hasReportBeenForwardedSinceLastSubmit} from '@libs/ReportUtils';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {ReportAction, ReportActions} from '@src/types/onyx';
import type {VisibleReportActionsDerivedValue} from '@src/types/onyx/DerivedValues';

import type {OnyxCollection, OnyxEntry} from 'react-native-onyx';

import lodashFindLast from 'lodash/findLast';

type NewestReportAction = Pick<ReportAction, 'reportActionID' | 'actorAccountID' | 'actionName'>;

/**
 * Scopes VISIBLE_REPORT_ACTIONS to one report, pre-wrapped in the `{[reportID]: slice}` shape
 * `isReportActionVisible` expects. Built here (not inline in the hook) so the consumer has no computed-key
 * literal, which the React Compiler won't memoize; `useOnyx` returns a stable ref while the slice is unchanged.
 */
const reportVisibleActionsSelector = (reportID: string | undefined) => (data: VisibleReportActionsDerivedValue | undefined) =>
    reportID && data?.[reportID] ? {[reportID]: data[reportID]} : undefined;

function getParentReportActionSelector(parentReportActions: OnyxEntry<ReportActions>, parentReportActionID?: string): OnyxEntry<ReportAction> {
    if (!parentReportActions || !parentReportActionID) {
        return;
    }
    return parentReportActions[parentReportActionID];
}

/**
 * In some cases, there can be multiple closed report actions in a chat report.
 * This method returns the last closed report action so we can always show the correct archived report reason.
 * Additionally, archived #admins and #announce do not have the closed report action so we will return null if none is found.
 *
 */
function getLastClosedReportAction(reportActions: OnyxEntry<ReportActions>): OnyxEntry<ReportAction> {
    // If closed report action is not present, return early
    if (
        !Object.values(reportActions ?? {}).some((action) => {
            return action?.actionName === CONST.REPORT.ACTIONS.TYPE.CLOSED;
        })
    ) {
        return undefined;
    }

    const filteredReportActions = filterOutDeprecatedReportActions(reportActions);
    const sortedReportActions = getSortedReportActions(filteredReportActions);
    return lodashFindLast(sortedReportActions, (action) => action.actionName === CONST.REPORT.ACTIONS.TYPE.CLOSED);
}

function getReportActionByIDSelector(reportActions: OnyxEntry<ReportActions>, reportActionID?: string): OnyxEntry<ReportAction> {
    if (!reportActions || !reportActionID) {
        return;
    }
    return reportActions[reportActionID];
}

function getBillProcessorAccountIDSelector(reportActions: OnyxEntry<ReportActions>): number | undefined {
    const createdAction = Object.values(reportActions ?? {}).find((action) => isActionOfType(action, CONST.REPORT.ACTIONS.TYPE.CREATED));
    return getOriginalMessage(createdAction)?.processor;
}

function getBillPayHistoryParticipantSelector(reportActions: OnyxEntry<ReportActions>, reportActionID: string) {
    const action = reportActions?.[reportActionID];
    const isCreatedAction = isActionOfType(action, CONST.REPORT.ACTIONS.TYPE.CREATED);

    // The creation action has no participant emails, so the creation row reads the sender from the submission action.
    const submission = isCreatedAction
        ? Object.values(reportActions ?? {}).find(
              (reportAction) =>
                  (isActionOfType(reportAction, CONST.REPORT.ACTIONS.TYPE.SUBMITTED) || isActionOfType(reportAction, CONST.REPORT.ACTIONS.TYPE.SUBMITTED_AND_CLOSED)) &&
                  !!reportAction.submitterEmail,
          )
        : action;
    const originalMessage =
        isActionOfType(submission, CONST.REPORT.ACTIONS.TYPE.SUBMITTED) || isActionOfType(submission, CONST.REPORT.ACTIONS.TYPE.SUBMITTED_AND_CLOSED)
            ? getOriginalMessage(submission)
            : undefined;

    return {
        isCreatedAction,
        senderLogin: submission?.submitterEmail,
        receiverLogin: originalMessage?.to,
        receiverAccountID: originalMessage?.submittedTo,
    };
}

function getReimbursedExpectedDateSelector(reportActions: OnyxEntry<ReportActions>, paymentCreated: string): string | undefined {
    let latestReimbursedAction: ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.REIMBURSED> | undefined;
    for (const reportAction of Object.values(reportActions ?? {})) {
        if (!isActionOfType(reportAction, CONST.REPORT.ACTIONS.TYPE.REIMBURSED) || reportAction.created > paymentCreated) {
            continue;
        }
        if (!latestReimbursedAction || reportAction.created > latestReimbursedAction.created) {
            latestReimbursedAction = reportAction;
        }
    }
    return getOriginalMessage(latestReimbursedAction)?.expectedDate;
}

/**
 * Selector that extracts the newest report action's identifying fields.
 *
 * Sorts by `created` timestamp (ISO strings compare chronologically), with reportActionID as a
 * tiebreaker. reportActionID alone is unreliable because optimistic actions use random IDs, so
 * a purely numeric comparison can rank them ahead of real server actions.
 */
function getNewestReportActionSelector(reportActions: OnyxEntry<ReportActions>, actionName?: ReportAction['actionName']): NewestReportAction | undefined {
    const actions = Object.values(reportActions ?? {}).filter((action) => !!action && (!actionName || action.actionName === actionName));
    if (actions.length === 0) {
        return undefined;
    }
    const newest = actions.reduce((a, b) => {
        const createdA = a.created ?? '';
        const createdB = b.created ?? '';
        if (createdA !== createdB) {
            return createdA > createdB ? a : b;
        }
        return a.reportActionID > b.reportActionID ? a : b;
    });

    return {
        reportActionID: newest.reportActionID,
        actorAccountID: newest.actorAccountID,
        actionName: newest.actionName,
    };
}

function getNewestCommentActionSelector(reportActions: OnyxEntry<ReportActions>): NewestReportAction | undefined {
    return getNewestReportActionSelector(reportActions, CONST.REPORT.ACTIONS.TYPE.ADD_COMMENT);
}

/**
 * Finds the IOU action associated with a RECEIPT_SCAN_FAILED report action.
 * Prefer parentReportActionID (specific IOU action when `report` is a transaction thread).
 * Fall back to childReportID match, then to the only IOU action for one-transaction reports.
 */
function findIOUActionForReceiptScanFailed(
    reportActions: OnyxEntry<ReportActions>,
    isIOUReport: boolean,
    parentReportActionID: string | undefined,
    actionReportID: string | undefined,
): OnyxEntry<ReportAction> {
    if (!isIOUReport && parentReportActionID) {
        const candidate = reportActions?.[parentReportActionID];
        if (isActionOfType(candidate, CONST.REPORT.ACTIONS.TYPE.IOU)) {
            return candidate;
        }
    }
    const IOUActions = Object.values(reportActions ?? {}).filter((action): action is ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.IOU> =>
        isActionOfType(action, CONST.REPORT.ACTIONS.TYPE.IOU),
    );
    if (actionReportID) {
        const match = IOUActions.find((action) => action.childReportID === actionReportID);
        if (match) {
            return match;
        }
    }
    return IOUActions.length === 1 ? IOUActions.at(0) : undefined;
}

/** Resolves the IOU action for a RECEIPT_SCAN_FAILED message and returns only the primitive fields the UI needs. */
function getReceiptScanFailedIOUActionDataSelector(
    reportActions: OnyxEntry<ReportActions>,
    isIOUReport: boolean,
    parentReportActionID: string | undefined,
    actionReportID: string | undefined,
): {transactionID: string | undefined; actorAccountID: number | undefined} {
    const IOUAction = findIOUActionForReceiptScanFailed(reportActions, isIOUReport, parentReportActionID, actionReportID);

    return {
        transactionID: getLinkedTransactionID(IOUAction),
        actorAccountID: IOUAction?.actorAccountID,
    };
}

/** Returns the transaction thread reportID (childReportID of the transaction's IOU action) from the expense report's actions. */
const transactionThreadReportIDSelector = (transactionID: string | undefined) => (reportActions: OnyxEntry<ReportActions>) =>
    transactionID ? getIOUActionForTransactionID(Object.values(reportActions ?? {}), transactionID)?.childReportID : undefined;

/** Keeps only a report's money request actions, so a new comment doesn't re-render components that look up an expense's action. */
function moneyRequestActionsSelector(reportActions: OnyxEntry<ReportActions>): ReportActions {
    const moneyRequestActions: ReportActions = {};
    for (const [reportActionID, reportAction] of Object.entries(reportActions ?? {})) {
        if (isMoneyRequestAction(reportAction)) {
            moneyRequestActions[reportActionID] = reportAction;
        }
    }
    return moneyRequestActions;
}

/**
 * Returns the messages whose reply from the agent is saved under the ID the client reserved for it.
 * A reply that is still being sent does not count, because it can still fail.
 */
const answeredTurnQuestionIDsSelector = (turns: PendingTurn[] | undefined, agentAccountID: number | undefined) => (reportActions: OnyxEntry<ReportActions>) => {
    if (agentAccountID === undefined || !turns?.length) {
        return [];
    }
    return turns
        .filter((turn) => {
            const reply = reportActions?.[turn.responseReportActionID];
            return reply?.actorAccountID === agentAccountID && !reply.pendingAction;
        })
        .map((turn) => turn.questionReportActionID);
};

/**
 * Creates a selector returning the report actions `clearAllRelatedReportActionErrors` walks: the actions of every
 * report in `reportIDs` (the report whose error is dismissed, its ancestors and the original report holding the
 * dismissed action), plus the threads below `childRootReportID` that hang off actions with errors.
 * The walk returns early from an action without errors, so following only errored actions downward is exact.
 * Only those keys are looked up and each report's actions are returned by reference, so a write to an unrelated
 * report action costs a few lookups, and a report whose actions are unchanged compares by reference.
 */
function relatedReportActionsSelector(reportIDs: Array<string | undefined>, childRootReportID: string | undefined) {
    return function selectRelatedReportActions(reportActions: OnyxCollection<ReportActions>): OnyxCollection<ReportActions> {
        const result: OnyxCollection<ReportActions> = {};
        const visitedReportIDs = new Set<string>();
        const collect = (reportID: string | undefined, shouldFollowErroredThreads: boolean) => {
            // The visited set also terminates the walk when thread links form a cycle
            if (!reportID || visitedReportIDs.has(reportID)) {
                return;
            }
            visitedReportIDs.add(reportID);
            const actions = reportActions?.[`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${reportID}`];
            if (!actions) {
                return;
            }
            result[`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${reportID}`] = actions;
            if (!shouldFollowErroredThreads) {
                return;
            }
            for (const action of Object.values(actions)) {
                if (action.childReportID && Object.keys(action.errors ?? {}).length > 0) {
                    collect(action.childReportID, true);
                }
            }
        };
        // The child root is usually also one of `reportIDs`, so descend from it before the plain lookups mark it visited
        collect(childRootReportID, true);
        for (const reportID of reportIDs) {
            collect(reportID, false);
        }
        return result;
    };
}

/** Returns the ID of the author's newest comment in the report that can show the feedback prompt. */
const getLatestFeedbackActionIDByAuthorSelector = (authorAccountID: number | undefined) => (reportActions: OnyxEntry<ReportActions>) =>
    authorAccountID ? getLatestConciergeFeedbackActionIDFromReportActions(reportActions, authorAccountID) : undefined;

// IDs of reports forwarded since their last submit, so re-renders only happen on a yes/no flip per report.
function forwardedSinceLastSubmitReportIDsSelector(allReportActions: OnyxCollection<ReportActions>): Record<string, true> | undefined {
    if (!allReportActions) {
        return undefined;
    }

    const result: Record<string, true> = {};
    for (const key of Object.keys(allReportActions)) {
        const reportID = key.slice(ONYXKEYS.COLLECTION.REPORT_ACTIONS.length);
        if (hasReportBeenForwardedSinceLastSubmit({reportID}, allReportActions[key] ?? {})) {
            result[reportID] = true;
        }
    }
    return result;
}

// hasReportBeenForwardedSinceLastSubmit only reads these two action types, so keeping just them stops every new comment from re-rendering the subscriber.
function submittedAndForwardedActionsSelector(reportActions: OnyxEntry<ReportActions>): ReportAction[] {
    return Object.values(reportActions ?? {}).filter((action) => isSubmittedAction(action) || isForwardedAction(action));
}

/**
 * Keeps only the report preview actions, the only ones getReportPreviewReportAction reads, so a new message in the chat doesn't re-render
 * the subscriber. Actions that haven't loaded stay undefined, so getReportPreviewReportAction still falls back to its Onyx connection for them.
 */
function reportPreviewActionsSelector(reportActions: OnyxEntry<ReportActions>): OnyxEntry<ReportActions> {
    if (!reportActions) {
        return undefined;
    }
    const reportPreviewActions: ReportActions = {};
    for (const [reportActionID, reportAction] of Object.entries(reportActions)) {
        if (isReportPreviewAction(reportAction)) {
            reportPreviewActions[reportActionID] = reportAction;
        }
    }
    return reportPreviewActions;
}

type ThreadReplyCounterFields = 'childVisibleActionCount' | 'childCommenterCount' | 'childLastVisibleActionCreated' | 'childOldestFourAccountIDs';

type ReportActionWithoutThreadReplyCounters = Omit<ReportAction, ThreadReplyCounterFields>;

/** Strips the reply counters, which change on every reply in the thread, so components that only show the parent message don't re-render for each reply. */
function getParentReportActionWithoutThreadRepliesSelector(parentReportActions: OnyxEntry<ReportActions>, parentReportActionID?: string): ReportActionWithoutThreadReplyCounters | undefined {
    const parentReportAction = getParentReportActionSelector(parentReportActions, parentReportActionID);
    if (!parentReportAction) {
        return undefined;
    }
    const {childVisibleActionCount, childCommenterCount, childLastVisibleActionCreated, childOldestFourAccountIDs, ...parentReportActionWithoutThreadReplies} = parentReportAction;
    return parentReportActionWithoutThreadReplies;
}

// The accounts a thread's parent action can credit, which getIcons shows for chat threads and expense requests
const parentActionAccountIDsSelector = (parentReportActionID: string | undefined) => (parentReportActions: OnyxEntry<ReportActions>) => {
    const parentAction = parentReportActionID ? parentReportActions?.[parentReportActionID] : undefined;
    return parentAction ? [parentAction.actorAccountID, parentAction.adminAccountID, parentAction.childOwnerAccountID, parentAction.childManagerAccountID] : undefined;
};

/** Keeps only the given reports' actions, so a page reading a few reports isn't woken by every other report's actions. */
const reportActionsByReportIDsSelector =
    (reportIDs: string[]) =>
    (allReportActions: OnyxCollection<ReportActions>): OnyxCollection<ReportActions> => {
        const result: OnyxCollection<ReportActions> = {};
        for (const reportID of reportIDs) {
            const key = `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${reportID}` as const;
            result[key] = allReportActions?.[key];
        }
        return result;
    };

export {
    answeredTurnQuestionIDsSelector,
    parentActionAccountIDsSelector,
    reportActionsByReportIDsSelector,
    getBillPayHistoryParticipantSelector,
    getBillProcessorAccountIDSelector,
    getLatestFeedbackActionIDByAuthorSelector,
    getParentReportActionSelector,
    getLastClosedReportAction,
    getNewestCommentActionSelector,
    getNewestReportActionSelector,
    getReimbursedExpectedDateSelector,
    getReportActionByIDSelector,
    getReceiptScanFailedIOUActionDataSelector,
    moneyRequestActionsSelector,
    reportVisibleActionsSelector,
    relatedReportActionsSelector,
    forwardedSinceLastSubmitReportIDsSelector,
    reportPreviewActionsSelector,
    submittedAndForwardedActionsSelector,
    transactionThreadReportIDSelector,
    getParentReportActionWithoutThreadRepliesSelector,
};
export type {NewestReportAction, ReportActionWithoutThreadReplyCounters};
