/**
 * Renders nothing. A one-expense report shown as a table lists only the report's own comments, not the comments of its
 * expense's transaction thread. A route can still pair the report with one of those comments: pressing the parent comment
 * in a reply thread in the right-hand panel reuses the report screen while the report shows the thread inline, and that
 * link can be reopened or shared after switching to the table. This replaces such a route with the thread's own route,
 * which shows the comment.
 */
import {useWideRHPActions} from '@components/WideRHPContextProvider';

import useOneTransactionThreadLinkedAction from '@hooks/useOneTransactionThreadLinkedAction';
import useSingleExpenseReportView from '@hooks/useSingleExpenseReportView';

import Navigation from '@libs/Navigation/Navigation';
import type {PlatformStackRouteProp} from '@libs/Navigation/PlatformStackNavigation/types';

import type {ReportsSplitNavigatorParamList, RightModalNavigatorParamList} from '@navigation/types';

import ROUTES from '@src/ROUTES';
import SCREENS from '@src/SCREENS';

import {useIsFocused, useRoute} from '@react-navigation/native';
import {useEffect} from 'react';

type MoneyRequestReportRoute =
    | PlatformStackRouteProp<ReportsSplitNavigatorParamList, typeof SCREENS.REPORT>
    | PlatformStackRouteProp<RightModalNavigatorParamList, typeof SCREENS.RIGHT_MODAL.SEARCH_REPORT>
    | PlatformStackRouteProp<RightModalNavigatorParamList, typeof SCREENS.RIGHT_MODAL.SEARCH_MONEY_REQUEST_REPORT>
    | PlatformStackRouteProp<RightModalNavigatorParamList, typeof SCREENS.RIGHT_MODAL.EXPENSE_REPORT>;

type OneTransactionThreadCommentRedirectHandlerProps = {
    /** The report shown as a table */
    reportID: string | undefined;

    /** The comment linked on the report's route */
    reportActionID: string | undefined;
};

function OneTransactionThreadCommentRedirectHandler({reportID, reportActionID}: OneTransactionThreadCommentRedirectHandlerProps) {
    const route = useRoute<MoneyRequestReportRoute>();
    const isFocused = useIsFocused();
    const {markReportRHPWidth} = useWideRHPActions();
    const {shouldUseSingleExpenseTableView, isLoading: isViewPreferenceLoading} = useSingleExpenseReportView();

    // The expense view shows the thread's comments inline, so only the table needs this. Only the right-hand panel reuses the
    // report screen for a thread comment (see navigateToLinkedReportAction), so a report in the central pane is left alone.
    // Nothing is read unless a comment is linked.
    const shouldLookForThreadComment = shouldUseSingleExpenseTableView && !isViewPreferenceLoading && !!reportActionID && route.name !== SCREENS.REPORT;
    const {transactionThreadReportID: threadReportIDToOpen} = useOneTransactionThreadLinkedAction(reportID, shouldLookForThreadComment ? reportActionID : undefined);
    const backTo = route.params?.backTo;
    // Spend > Expenses opens the report with its expense as the anchor of the previous/next arrows, and the thread of that
    // expense shows the same arrows when it gets the anchor too
    const anchorTransactionID = route.name === SCREENS.RIGHT_MODAL.SEARCH_REPORT ? route.params?.anchorTransactionID : undefined;

    useEffect(() => {
        // navigate replaces the focused route, and a screen below the focused one can get a linked comment just before the
        // screen on top is closed, so only the focused screen redirects
        if (!isFocused || !threadReportIDToOpen || !reportActionID) {
            return;
        }

        // A table row opens its expense's thread on this route in a wide panel too. Replace rather than push, so going back
        // doesn't land on the report link again.
        markReportRHPWidth(threadReportIDToOpen, 'wide');
        Navigation.navigate(ROUTES.SEARCH_REPORT.getRoute({reportID: threadReportIDToOpen, reportActionID, backTo, anchorTransactionID}), {forceReplace: true});
    }, [anchorTransactionID, backTo, isFocused, markReportRHPWidth, reportActionID, threadReportIDToOpen]);

    return null;
}

export default OneTransactionThreadCommentRedirectHandler;
