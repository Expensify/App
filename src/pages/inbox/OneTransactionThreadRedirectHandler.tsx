import useIsOneTransactionThread from '@hooks/useIsOneTransactionThread';
import useNetwork from '@hooks/useNetwork';
import useOnyx from '@hooks/useOnyx';
import usePaginatedReportActions from '@hooks/usePaginatedReportActions';
import useReportTransactionsCollection from '@hooks/useReportTransactionsCollection';
import useSingleExpenseReportView from '@hooks/useSingleExpenseReportView';

import getNonEmptyStringOnyxID from '@libs/getNonEmptyStringOnyxID';
import {canUseSingleExpenseTableView, getAllNonDeletedTransactions} from '@libs/MoneyRequestReportUtils';
import getStateFromPath from '@libs/Navigation/helpers/getStateFromPath';
import isSearchTopmostFullScreenRoute from '@libs/Navigation/helpers/isSearchTopmostFullScreenRoute';
import Navigation from '@libs/Navigation/Navigation';
import type {PlatformStackRouteProp} from '@libs/Navigation/PlatformStackNavigation/types';
import {isMoneyRequestReport, isOneTransactionReport} from '@libs/ReportUtils';
import {getSearchParamFromPath} from '@libs/Url';

import type {ReportsSplitNavigatorParamList, RightModalNavigatorParamList} from '@navigation/types';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {Route} from '@src/ROUTES';
import ROUTES from '@src/ROUTES';
import SCREENS from '@src/SCREENS';

import type {OnyxEntry} from 'react-native-onyx';

import {findFocusedRoute} from '@react-navigation/core';
import {useIsFocused, useRoute} from '@react-navigation/native';
import {useEffect} from 'react';

type ReportScreenRoute =
    | PlatformStackRouteProp<ReportsSplitNavigatorParamList, typeof SCREENS.REPORT>
    | PlatformStackRouteProp<RightModalNavigatorParamList, typeof SCREENS.RIGHT_MODAL.SEARCH_REPORT>;

/** Hoisted out of the component because `useOnyx` selectors may not be defined inline. */
function selectIsSteppingThroughExpenses(transactionIDs: OnyxEntry<string[]>): boolean {
    return (transactionIDs?.length ?? 0) > 1;
}

type ExpenseReportRouteParams = {
    routeName: string;
    reportID: string;
    referrer: string | undefined;
    backTo: string | undefined;
};

/** The report a `backTo` points at. Resolved through the navigator because the same report is reachable as `r/`, `e/`, `search/view/` and `search/r/`. */
function getBackToReportID(backTo: Route): string | undefined {
    const focusedRoute = findFocusedRoute(getStateFromPath(backTo));
    const params = focusedRoute?.params;
    return params && 'reportID' in params && typeof params.reportID === 'string' ? params.reportID : undefined;
}

/** The route for the report that owns the expense, matching how the app opens an expense report from where we are. */
function getExpenseReportRoute({routeName, reportID, referrer, backTo}: ExpenseReportRouteParams): Route {
    if (routeName !== SCREENS.RIGHT_MODAL.SEARCH_REPORT) {
        return ROUTES.REPORT_WITH_ID.getRoute(reportID, undefined, referrer, backTo);
    }

    if (isSearchTopmostFullScreenRoute()) {
        return ROUTES.SEARCH_REPORT.getRoute({reportID, backTo});
    }

    // Swapping one RHP route for another keeps the redirect inside the navigator it started in.
    return ROUTES.EXPENSE_REPORT_RHP.getRoute({reportID, backTo});
}

/**
 * Renders nothing. A single-expense report renders its only expense inline (see `shouldDisplayReportTableView`), so
 * that expense's transaction thread duplicates the report. This replaces such a route with the report itself.
 */
function OneTransactionThreadRedirectHandler() {
    const route = useRoute<ReportScreenRoute>();
    const reportIDFromRoute = getNonEmptyStringOnyxID(route.params?.reportID);
    const isFocused = useIsFocused();

    const [report] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT}${reportIDFromRoute}`);
    const parentReportID = getNonEmptyStringOnyxID(report?.parentReportID);
    const {shouldUseSingleExpenseTableView, isLoading: isViewPreferenceLoading} = useSingleExpenseReportView();
    const [parentReport] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT}${parentReportID}`);
    const {reportActions: parentReportActions} = usePaginatedReportActions(shouldUseSingleExpenseTableView ? parentReportID : undefined);
    const parentTransactions = useReportTransactionsCollection(shouldUseSingleExpenseTableView ? parentReportID : undefined);
    const {isOffline} = useNetwork();
    const visibleParentTransactions = getAllNonDeletedTransactions(parentTransactions, parentReportActions, isOffline, true).filter(
        (transaction) => isOffline || transaction.pendingAction !== CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE,
    );
    const isParentUsingSingleExpenseTableView = shouldUseSingleExpenseTableView && canUseSingleExpenseTableView(parentReport, visibleParentTransactions, parentReportActions);
    // Do not redirect a table row back to its report while the parent expense is still hydrating.
    const shouldWaitForParentTransactions = shouldUseSingleExpenseTableView && isMoneyRequestReport(parentReport) && Object.keys(parentTransactions).length === 0;

    // A multi-expense report still paginating in can briefly look like a single-expense one to the action-derived
    // check below, so gate on the count the server keeps on the report itself first.
    const [isParentOneTransactionReport] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT}${parentReportID}`, {selector: isOneTransactionReport});

    // Passing `undefined` keeps the call inert, so plain comment threads don't subscribe to their chat's action list.
    const isOneTransactionThread = useIsOneTransactionThread(isParentOneTransactionReport ? report : undefined);

    // The prev/next arrows only exist in a thread's header, so redirecting out of a thread that is part of a sibling
    // set (Home "Recently added", "Review N flagged expenses", the duplicate review list) would dead-end mid-review.
    const [isSteppingThroughExpenses] = useOnyx(ONYXKEYS.RAM_ONLY_TRANSACTION_THREAD_NAVIGATION_TRANSACTION_IDS, {selector: selectIsSteppingThroughExpenses});

    // A message deep link points at an action inside the thread, so dropping the thread route would drop its anchor.
    const hasLinkedReportAction = !!route.params?.reportActionID;

    const referrer = route.name === SCREENS.REPORT ? route.params?.referrer : undefined;
    const backTo = route.params?.backTo;

    const shouldRedirectToParentReport =
        !!parentReportID &&
        !isViewPreferenceLoading &&
        !shouldWaitForParentTransactions &&
        !isParentUsingSingleExpenseTableView &&
        isOneTransactionThread &&
        !isSteppingThroughExpenses &&
        !hasLinkedReportAction;

    useEffect(() => {
        if (!isFocused || !shouldRedirectToParentReport || !parentReportID) {
            return;
        }

        // A thread opened from its own report carries that report as `backTo`, which would point the report at itself.
        // Inherit that route's own nested `backTo` instead.
        const isBackToParentReport = !!backTo && getBackToReportID(backTo) === parentReportID;
        const resolvedBackTo = isBackToParentReport ? (getSearchParamFromPath(backTo ?? '', 'backTo') ?? undefined) : backTo;

        // Replace rather than push, so going back doesn't land on the thread again.
        Navigation.navigate(getExpenseReportRoute({routeName: route.name, reportID: parentReportID, referrer, backTo: resolvedBackTo}), {forceReplace: true});
    }, [backTo, isFocused, parentReportID, referrer, route.name, shouldRedirectToParentReport]);

    return null;
}

export default OneTransactionThreadRedirectHandler;
