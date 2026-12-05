import MoneyRequestReceiptView from '@components/ReportActionItem/MoneyRequestReceiptView';
import ScrollView from '@components/ScrollView';
import type {RHPWidth} from '@components/WideRHPContextProvider';
import useRHPWidth from '@components/WideRHPContextProvider/useRHPWidth';

import useLinkedActionTransactionThread from '@hooks/useLinkedActionTransactionThread';
import useNetwork from '@hooks/useNetwork';
import useOnyx from '@hooks/useOnyx';
import usePaginatedReportActions from '@hooks/usePaginatedReportActions';
import useParentReportAction from '@hooks/useParentReportAction';
import useReportTransactionsCollection from '@hooks/useReportTransactionsCollection';
import useResponsiveLayout from '@hooks/useResponsiveLayout';
import useSingleExpenseReportView from '@hooks/useSingleExpenseReportView';
import useThemeStyles from '@hooks/useThemeStyles';

import getNonEmptyStringOnyxID from '@libs/getNonEmptyStringOnyxID';
import {getAllNonDeletedTransactions, shouldDisplayReportTableView} from '@libs/MoneyRequestReportUtils';
import {getFilteredReportActionsForReportView, getOneTransactionThreadReportID, isTransactionThread} from '@libs/ReportActionsUtils';
import {isInvoiceReport, isMoneyRequestReport, isOneTransactionReport} from '@libs/ReportUtils';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import SCREENS from '@src/SCREENS';

import {useRoute} from '@react-navigation/native';
import React from 'react';
// eslint-disable-next-line no-restricted-imports
import {Animated} from 'react-native';

/**
 * Conditionally renders the receipt view in wide RHP layout.
 * Outer guard short-circuits on non-SEARCH_REPORT routes and on small screens so the heavy
 * subscriptions inside the gate don't fire on every Inbox ReportScreen mount or on mobile,
 * where the wide RHP layout doesn't exist.
 */
function WideRHPReceiptPanel() {
    const route = useRoute();
    // eslint-disable-next-line rulesdir/prefer-shouldUseNarrowLayout-instead-of-isSmallScreenWidth
    const {isSmallScreenWidth} = useResponsiveLayout();
    if (route.name !== SCREENS.RIGHT_MODAL.SEARCH_REPORT || isSmallScreenWidth) {
        return null;
    }
    return <WideRHPReceiptPanelGate />;
}

function WideRHPReceiptPanelGate() {
    const styles = useThemeStyles();
    const route = useRoute();
    const routeParams = route.params as {reportID?: string; reportActionID?: string} | undefined;
    const reportIDFromRoute = getNonEmptyStringOnyxID(routeParams?.reportID);
    const {isOffline} = useNetwork();
    const {shouldUseSingleExpenseTableView} = useSingleExpenseReportView();

    const [report] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT}${reportIDFromRoute}`);
    const [chatReport] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT}${report?.chatReportID}`);
    const parentReportAction = useParentReportAction(report);

    const {reportActions: unfilteredReportActions, sortedAllReportActions} = usePaginatedReportActions(report?.reportID, routeParams?.reportActionID);
    const {linkedActionTransactionThreadReportID, isLinkedActionInMergedTransactionThread} = useLinkedActionTransactionThread(report, sortedAllReportActions, routeParams?.reportActionID);
    const reportActions = getFilteredReportActionsForReportView(unfilteredReportActions);

    const allReportTransactions = useReportTransactionsCollection(reportIDFromRoute);
    const reportTransactions = getAllNonDeletedTransactions(allReportTransactions, reportActions, isOffline, true);
    const visibleTransactions = reportTransactions?.filter((transaction) => isOffline || transaction.pendingAction !== CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE);
    const reportTransactionIDs = visibleTransactions?.map((transaction) => transaction.transactionID);
    // The paginated window misses the IOU action when it sits on an older page, so a linked action falls back to the thread
    // resolved from all cached actions, as the timeline does.
    const transactionThreadReportID =
        getOneTransactionThreadReportID(report, chatReport, reportActions ?? [], isOffline, reportTransactionIDs) ??
        (isLinkedActionInMergedTransactionThread ? linkedActionTransactionThreadReportID : undefined);
    const [transactionThreadReport] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT}${transactionThreadReportID}`);

    const isMoneyRequestOrInvoiceReport = isMoneyRequestReport(report) || isInvoiceReport(report);
    const isConfirmedTableReport =
        isMoneyRequestOrInvoiceReport && visibleTransactions.length > 0 && shouldDisplayReportTableView(report, visibleTransactions, shouldUseSingleExpenseTableView, reportActions);

    // A bill with no expense or several expenses keeps the narrow view because it doesn't show the expense table yet.
    // The loaded expenses can be incomplete, so this uses the count from the server.
    const isOneExpenseBill = report?.type === CONST.REPORT.TYPE.BILL && isOneTransactionReport(report);

    const shouldShowWideRHP =
        !isConfirmedTableReport &&
        (isTransactionThread(parentReportAction) ||
            parentReportAction?.childType === CONST.REPORT.TYPE.EXPENSE ||
            parentReportAction?.childType === CONST.REPORT.TYPE.IOU ||
            report?.type === CONST.REPORT.TYPE.EXPENSE ||
            isOneExpenseBill ||
            report?.type === CONST.REPORT.TYPE.IOU ||
            report?.type === CONST.REPORT.TYPE.INVOICE);

    let rhpWidth: RHPWidth = 'narrow';
    if (isConfirmedTableReport) {
        rhpWidth = 'super-wide';
    } else if (shouldShowWideRHP) {
        rhpWidth = 'wide';
    }
    useRHPWidth(rhpWidth);

    if (!shouldShowWideRHP) {
        return null;
    }

    return (
        <Animated.View style={styles.wideRHPMoneyRequestReceiptViewContainer}>
            <ScrollView contentContainerStyle={styles.wideRHPMoneyRequestReceiptViewScrollViewContainer}>
                <MoneyRequestReceiptView
                    report={transactionThreadReport ?? report}
                    fillSpace
                    isDisplayedInWideRHP
                />
            </ScrollView>
        </Animated.View>
    );
}

export default WideRHPReceiptPanel;
