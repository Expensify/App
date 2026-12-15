/**
 * Renders nothing. When a report's route links a comment of one of its expense threads but the report is shown as a
 * table, opens the thread's route instead, which shows the comment. Mount it above the switch between the table and the
 * single expense, so it keeps its state when the view changes.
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
    isReportShownAsTable: boolean;
    hasOneExpense: boolean;
};

function OneTransactionThreadCommentRedirectHandler({isReportShownAsTable, hasOneExpense}: OneTransactionThreadCommentRedirectHandlerProps) {
    const route = useRoute<MoneyRequestReportRoute>();
    const navigation = useNavigation();
    const isFocused = useIsFocused();
    const {markReportRHPWidth} = useWideRHPActions();
    const {isLoading: isViewPreferenceLoading} = useSingleExpenseReportView();

    const reportID = route.params?.reportID;
    // Not all of these routes declare reportActionID, but navigateToLinkedReportAction can set it on any of them
    const reportActionID = route.params && 'reportActionID' in route.params ? route.params.reportActionID : undefined;

    // Only the RHP reuses the report screen for a thread comment (see navigateToLinkedReportAction)
    const shouldLookForThreadComment = !isViewPreferenceLoading && !!reportActionID && route.name !== SCREENS.REPORT;
    const transactionThreadReportID = useLinkedCommentTransactionThreadReportID(reportID, shouldLookForThreadComment ? reportActionID : undefined);

    // The linked comment this screen showed inline, to tell expenses added or removed here from a link opened after they changed
    const [inlineReportActionID, setInlineReportActionID] = useState<string>();
    if (!!transactionThreadReportID && !isReportShownAsTable && inlineReportActionID !== reportActionID) {
        setInlineReportActionID(reportActionID);
    }

    // If the expenses changed on this screen, stay on the report and only drop the link
    const isThreadCommentLinkedToTable = !!transactionThreadReportID && isReportShownAsTable;
    const shouldDropLink = isThreadCommentLinkedToTable && !hasOneExpense && inlineReportActionID === reportActionID;
    const threadReportIDToOpen = isThreadCommentLinkedToTable && !shouldDropLink ? transactionThreadReportID : undefined;
    const backTo = route.params?.backTo;
    // Keeps the previous/next arrows of Spend > Expenses on the thread
    const anchorTransactionID = route.name === SCREENS.RIGHT_MODAL.SEARCH_REPORT ? route.params?.anchorTransactionID : undefined;
    const navigatorKey = navigation.getState()?.key;

    useEffect(() => {
        // navigate replaces the focused route, so only the focused screen redirects
        if (!isFocused || !threadReportIDToOpen || !reportActionID) {
            return;
        }

        // Opens in the same wide panel as a table row, and replaces the report so Back doesn't return to the link
        markReportRHPWidth(threadReportIDToOpen, 'wide');
        Navigation.navigate(ROUTES.SEARCH_REPORT.getRoute({reportID: threadReportIDToOpen, reportActionID, backTo, anchorTransactionID}), {forceReplace: true});
    }, [anchorTransactionID, backTo, isFocused, markReportRHPWidth, reportActionID, threadReportIDToOpen]);

    useEffect(() => {
        if (!shouldDropLink) {
            return;
        }

        // A thread comment can't anchor the report's pages, which would come back empty
        Navigation.setParams({reportActionID: undefined}, route.key, navigatorKey);
    }, [navigatorKey, route.key, shouldDropLink]);

    return null;
}

export default OneTransactionThreadCommentRedirectHandler;
