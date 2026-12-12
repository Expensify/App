/**
 * Renders nothing. Pressing the parent comment in a reply thread in the right-hand panel can reuse the screen of a
 * one-expense report while the report shows its expense's transaction thread inline, so the route pairs the report with a
 * comment of that thread. A report that lists its expenses in a table shows only its own comments, so such a route is
 * replaced with the thread's own route, which shows the comment. That happens when the link is reopened or shared after
 * switching to the table, or after more expenses joined the report.
 */
import {useWideRHPActions} from '@components/WideRHPContextProvider';

import useLinkedCommentTransactionThreadReportID from '@hooks/useLinkedCommentTransactionThreadReportID';
import useSingleExpenseReportView from '@hooks/useSingleExpenseReportView';

import Navigation from '@libs/Navigation/Navigation';
import type {PlatformStackRouteProp} from '@libs/Navigation/PlatformStackNavigation/types';

import type {ReportsSplitNavigatorParamList, RightModalNavigatorParamList} from '@navigation/types';

import ROUTES from '@src/ROUTES';
import SCREENS from '@src/SCREENS';

import {useIsFocused, useNavigation, useRoute} from '@react-navigation/native';
import {useEffect, useState} from 'react';

type MoneyRequestReportRoute =
    | PlatformStackRouteProp<ReportsSplitNavigatorParamList, typeof SCREENS.REPORT>
    | PlatformStackRouteProp<RightModalNavigatorParamList, typeof SCREENS.RIGHT_MODAL.SEARCH_REPORT>
    | PlatformStackRouteProp<RightModalNavigatorParamList, typeof SCREENS.RIGHT_MODAL.SEARCH_MONEY_REQUEST_REPORT>
    | PlatformStackRouteProp<RightModalNavigatorParamList, typeof SCREENS.RIGHT_MODAL.EXPENSE_REPORT>;

type OneTransactionThreadCommentRedirectHandlerProps = {
    /** Whether the report lists its expenses in a table, rather than showing its one expense with the comments of its thread */
    isReportShownAsTable: boolean;

    /** Whether the report holds one expense, so a table is shown only because the single-expense table view is chosen */
    hasOneExpense: boolean;
};

function OneTransactionThreadCommentRedirectHandler({isReportShownAsTable, hasOneExpense}: OneTransactionThreadCommentRedirectHandlerProps) {
    const route = useRoute<MoneyRequestReportRoute>();
    const navigation = useNavigation();
    const isFocused = useIsFocused();
    const {markReportRHPWidth} = useWideRHPActions();
    const {isLoading: isViewPreferenceLoading} = useSingleExpenseReportView();

    const reportID = route.params?.reportID;
    // navigateToLinkedReportAction sets the comment on any of these routes, also on the ones whose params don't declare it
    const reportActionID = route.params && 'reportActionID' in route.params ? route.params.reportActionID : undefined;

    // Only the right-hand panel reuses the report screen for a thread comment (see navigateToLinkedReportAction), so a report
    // in the central pane is left alone. Nothing is read unless a comment is linked.
    const shouldLookForThreadComment = !isViewPreferenceLoading && !!reportActionID && route.name !== SCREENS.REPORT;
    const transactionThreadReportID = useLinkedCommentTransactionThreadReportID(reportID, shouldLookForThreadComment ? reportActionID : undefined);

    // Kept to tell why a table is shown after this screen showed the comment inline: with one expense the table view was
    // chosen, and with several expenses, or none, expenses were added to or removed from the report on this screen
    const [inlineReportActionID, setInlineReportActionID] = useState<string>();
    if (!!transactionThreadReportID && !isReportShownAsTable && inlineReportActionID !== reportActionID) {
        setInlineReportActionID(reportActionID);
    }

    // When the expenses changed on this screen, the user stays on the report they changed and only the link is dropped.
    // Otherwise the table shows the comment on the thread's own route.
    const isThreadCommentLinkedToTable = !!transactionThreadReportID && isReportShownAsTable;
    const shouldDropLink = isThreadCommentLinkedToTable && !hasOneExpense && inlineReportActionID === reportActionID;
    const threadReportIDToOpen = isThreadCommentLinkedToTable && !shouldDropLink ? transactionThreadReportID : undefined;
    const backTo = route.params?.backTo;
    // Spend > Expenses opens the report with its expense as the anchor of the previous/next arrows, and the thread of that
    // expense shows the same arrows when it gets the anchor too
    const anchorTransactionID = route.name === SCREENS.RIGHT_MODAL.SEARCH_REPORT ? route.params?.anchorTransactionID : undefined;
    const navigatorKey = navigation.getState()?.key;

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

    useEffect(() => {
        if (!shouldDropLink) {
            return;
        }

        // A linked comment anchors the report's pages, which can't hold a comment of the thread, so they would come back empty
        Navigation.setParams({reportActionID: undefined}, route.key, navigatorKey);
    }, [navigatorKey, route.key, shouldDropLink]);

    return null;
}

export default OneTransactionThreadCommentRedirectHandler;
