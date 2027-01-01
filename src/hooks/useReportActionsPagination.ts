import {getReportPreviewReportAction} from '@libs/actions/IOU/MoneyRequestBuilder';
import getNonEmptyStringOnyxID from '@libs/getNonEmptyStringOnyxID';
import isUnreadStateIncomplete, {isLocallyCreatedReport} from '@libs/isUnreadStateIncomplete';
import {getOriginalMessage} from '@libs/ReportActionMessageUtils';
import {getCombinedReportActions, getFilteredReportActionsForReportView, isCreatedAction, isSentMoneyReportAction, isTransactionThread} from '@libs/ReportActionsUtils';
import {isConciergeChatReport, isInvoiceReport, isMoneyRequestReport, isReportTransactionThread as isReportTransactionThreadUtil} from '@libs/ReportUtils';

import getReportActionsToDisplay, {buildPlaceholderCreatedAction, buildPlaceholderExpenseAction} from '@pages/inbox/report/getReportActionsToDisplay';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {Report, ReportAction} from '@src/types/onyx';
import {isEmptyObject} from '@src/types/utils/EmptyObject';

import type {OnyxEntry} from 'react-native-onyx';

import {useState} from 'react';

import {useCurrencyListActions} from './useCurrencyList';
import useCurrentUserPersonalDetails from './useCurrentUserPersonalDetails';
import useDelegateAccountID from './useDelegateAccountID';
import useIsFinancialReportOrExpenseThread from './useIsFinancialReportOrExpenseThread';
import useNetwork from './useNetwork';
import useOnyx from './useOnyx';
import usePaginatedReportActions from './usePaginatedReportActions';
import useTransactionThread from './useTransactionThread';

type UseReportActionsPaginationResult = {
    reportActions: ReportAction[];
    allReportActions: ReportAction[];
    allReportActionIDs: string[];
    persistedReportActionIDs: string[];
    hasOlderActions: boolean;
    hasNewerActions: boolean;
    sortedAllReportActions: ReportAction[] | undefined;
    oldestUnreadReportAction: ReportAction | undefined;
    isMissingUnreadState: boolean;
    isLocallyCreatedReport: boolean;
    transactionThreadReportID: string | undefined;
    transactionThreadReport: OnyxEntry<Report>;
    parentReportActionForTransactionThread: ReportAction | undefined;
    treatAsNoPaginationAnchor: boolean;
    setTreatAsNoPaginationAnchor: (value: boolean) => void;
    reportPreviewAction: OnyxEntry<ReportAction> | null;
};

function useReportActionsPagination(reportID: string | undefined, reportActionIDFromRoute: string | undefined): UseReportActionsPaginationResult {
    const [report] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT}${reportID}`);
    const {isOffline} = useNetwork();
    const shouldLinkToOldestUnreadReportAction = !useIsFinancialReportOrExpenseThread(reportID);

    const [treatAsNoPaginationAnchor, setTreatAsNoPaginationAnchorState] = useState(false);
    const [isUnreadAnchorReleased, setIsUnreadAnchorReleased] = useState(false);

    const setTreatAsNoPaginationAnchor = (value: boolean) => {
        if (value) {
            // Dropping the anchor is followed by a prune to the newest pages, so the unread anchor is not restored afterward.
            setIsUnreadAnchorReleased(true);
        }
        setTreatAsNoPaginationAnchorState(value);
    };

    const [conciergeReportID] = useOnyx(ONYXKEYS.CONCIERGE_REPORT_ID);

    const {
        reportActions: unfilteredReportActions,
        hasOlderActions,
        hasNewerActions,
        sortedAllReportActions,
        oldestUnreadReportAction,
    } = usePaginatedReportActions(reportID, reportActionIDFromRoute, {
        shouldLinkToOldestUnreadReportAction: shouldLinkToOldestUnreadReportAction && !isUnreadAnchorReleased,
        treatAsNoPaginationAnchor,
        // Scope the first-defined lastReadTime snapshot to Concierge so the cold-open unread anchor resolves
        // (https://github.com/Expensify/App/issues/93196) without changing regular inbox chat pagination.
        shouldSnapshotInitialLastReadTime: isConciergeChatReport(report, conciergeReportID),
    });
    const {allReportActions, reportPreviewAction, hasPendingExpense, hasMissingExpenses} = useReportExpenseActions(report, unfilteredReportActions);
    const thread = useTransactionThread({reportID, report, allReportActions, isOffline});
    const oldestActionForPlaceholder = allReportActions.at(-1);
    const {placeholderCreatedAction, placeholderExpenseAction} = usePlaceholderReportActions({
        reportID,
        ownerAccountID: report?.ownerAccountID,
        oldestActionCreated: oldestActionForPlaceholder?.created,
        shouldAddCreatedAction:
            !isCreatedAction(oldestActionForPlaceholder) &&
            (isMoneyRequestReport(report) || isInvoiceReport(report) || isReportTransactionThreadUtil(report) || isConciergeChatReport(report, conciergeReportID)),
        shouldAddExpenseAction: hasMissingExpenses && isEmptyObject(thread.transactionThreadReport),
    });

    const pendingCreatedAction = usePendingCreatedAction(placeholderCreatedAction ?? allReportActions.at(-1), hasPendingExpense || !!placeholderExpenseAction?.pendingAction);
    const reportActionsToDisplay = getReportActionsToDisplay({
        reportViewActions: allReportActions,
        placeholderCreatedAction,
        placeholderExpenseAction,
        pendingCreatedAction,
    });

    const reportActions = reportActionsToDisplay
        ? getCombinedReportActions(reportActionsToDisplay, thread.transactionThreadReportID ?? null, thread.transactionThreadReportActions ?? [])
        : [];

    const allReportActionIDs = allReportActions.map((action) => action.reportActionID);
    // A one-expense report shows the comments of its transaction thread. Onyx stores those comments under the
    // reportID of the thread, therefore allReportActionIDs does not contain them.
    const persistedReportActionIDs = [...allReportActionIDs, ...(thread.transactionThreadReportActions ?? []).map((action) => action.reportActionID)];

    // A sent-money report has a thread too, but does not show its comments
    const isShowingThreadComments =
        !!thread.transactionThreadReportID && thread.transactionThreadReportID !== CONST.FAKE_REPORT_ID && !unfilteredReportActions.some((action) => isSentMoneyReportAction(action));
    const isMissingUnreadState =
        isUnreadStateIncomplete(report, unfilteredReportActions) ||
        (isShowingThreadComments && isUnreadStateIncomplete(thread.transactionThreadReport, thread.transactionThreadReportActions ?? [], report));

    return {
        reportActions,
        allReportActions,
        allReportActionIDs,
        persistedReportActionIDs,
        hasOlderActions,
        hasNewerActions,
        sortedAllReportActions,
        oldestUnreadReportAction,
        isMissingUnreadState,
        isLocallyCreatedReport: isLocallyCreatedReport(unfilteredReportActions),
        transactionThreadReportID: thread.transactionThreadReportID,
        transactionThreadReport: thread.transactionThreadReport,
        parentReportActionForTransactionThread: thread.parentReportActionForTransactionThread,
        treatAsNoPaginationAnchor,
        setTreatAsNoPaginationAnchor,
        reportPreviewAction,
    };
}

function useReportExpenseActions(report: OnyxEntry<Report>, unfilteredReportActions: ReportAction[]) {
    const [chatReportActions] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${getNonEmptyStringOnyxID(report?.chatReportID)}`);
    const reportPreviewAction = getReportPreviewReportAction(report?.chatReportID, report?.reportID, chatReportActions);
    const isMoneyRequest = isMoneyRequestReport(report);
    const allReportActions = getFilteredReportActionsForReportView(unfilteredReportActions);
    const moneyRequestActions = isMoneyRequest ? allReportActions.filter(isTransactionThread) : undefined;
    const hasPendingExpense = moneyRequestActions?.some((action) => !!action.pendingAction) ?? false;
    // Keep the total visible while offline cached actions contain fewer expenses than the report preview.
    const hasMissingExpenses = !!moneyRequestActions && allReportActions.length > 0 && !!report?.total && moneyRequestActions.length < (reportPreviewAction?.childMoneyRequestCount ?? 0);
    return {allReportActions, reportPreviewAction, hasPendingExpense, hasMissingExpenses};
}

type PlaceholderReportActionsParams = {
    reportID: string | undefined;
    ownerAccountID: number | undefined;
    oldestActionCreated: string | undefined;
    shouldAddCreatedAction: boolean;
    shouldAddExpenseAction: boolean;
};

/** Isolates placeholder inputs so unrelated Onyx writes cannot invalidate their compiler cache. */
function usePlaceholderReportActions({reportID, ownerAccountID, oldestActionCreated, shouldAddCreatedAction, shouldAddExpenseAction}: PlaceholderReportActionsParams) {
    const delegateAccountID = useDelegateAccountID();
    const {accountID, avatar, displayName, email} = useCurrentUserPersonalDetails();
    const createdAction = shouldAddCreatedAction ? buildPlaceholderCreatedAction(reportID, ownerAccountID, oldestActionCreated) : undefined;
    const expenseAction = usePlaceholderExpenseAction(reportID, createdAction?.created ?? oldestActionCreated, shouldAddExpenseAction);
    // The account can load after the placeholder. Update authorship without replacing its action ID.
    const author = {
        actorAccountID: accountID || undefined,
        avatar,
        person: [{style: 'strong', text: displayName ?? email, type: CONST.REPORT.MESSAGE.TYPE.TEXT}],
    } satisfies Pick<ReportAction, 'actorAccountID' | 'avatar' | 'person'>;
    const placeholderCreatedAction = createdAction && {...createdAction, ...author};
    const placeholderExpenseAction = expenseAction && {
        ...expenseAction,
        ...author,
        delegateAccountID,
        originalMessage: {...getOriginalMessage(expenseAction), participantAccountIDs: accountID ? [accountID] : []},
    };
    return {placeholderCreatedAction, placeholderExpenseAction};
}

/**
 * Shows the CREATED action as pending while one of the expenses is. It copies the action, because it may be the one Onyx stores.
 * As a separate compiled hook, the copy stays the same object while the CREATED action does, even when newer actions arrive.
 */
function usePendingCreatedAction(createdAction: ReportAction | undefined, isExpensePending: boolean) {
    'use memo';

    return createdAction && isExpensePending ? {...createdAction, pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE} : undefined;
}

function usePlaceholderExpenseAction(reportID: string | undefined, created: string | undefined, shouldAddExpenseAction: boolean) {
    const {getCurrencyDecimals} = useCurrencyListActions();
    return shouldAddExpenseAction ? buildPlaceholderExpenseAction(reportID, created, getCurrencyDecimals) : undefined;
}

export default useReportActionsPagination;
