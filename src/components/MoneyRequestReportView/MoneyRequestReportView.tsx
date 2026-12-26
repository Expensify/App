import CollapsibleHeaderOnKeyboard from '@components/CollapsibleHeaderOnKeyboard';
import MoneyReportHeader from '@components/MoneyReportHeader';
import MoneyRequestHeader from '@components/MoneyRequestHeader';
import OfflineWithFeedback from '@components/OfflineWithFeedback';
import MoneyRequestReceiptView from '@components/ReportActionItem/MoneyRequestReceiptView';
import ReportActionsSkeletonCover, {ReportActionsAnimatedSkeletonCover} from '@components/ReportActionsSkeletonCover';
import ReportHeaderSkeletonView from '@components/ReportHeaderSkeletonView';

import useContentHeaderHeight from '@hooks/useContentHeaderHeight';
import {useIsAppLoadPending, useIsReportLoadPending} from '@hooks/useInFlightRequests';
import useInitial from '@hooks/useInitial';
import useMarkOpenReportEndOnSkeleton from '@hooks/useMarkOpenReportEndOnSkeleton';
import useNetwork from '@hooks/useNetwork';
import useOnyx from '@hooks/useOnyx';
import useOnyxState from '@hooks/useOnyxState';
import usePaginatedReportActions from '@hooks/usePaginatedReportActions';
import useReportNewTransactions from '@hooks/useReportNewTransactions';
import useReportTransactionsCollection from '@hooks/useReportTransactionsCollection';
import useResponsiveLayout from '@hooks/useResponsiveLayout';
import useRunAfterTransitions from '@hooks/useRunAfterTransitions';
import useSingleExpenseReportView from '@hooks/useSingleExpenseReportView';
import useThemeStyles from '@hooks/useThemeStyles';
import useTopInsetHeaderStyle from '@hooks/useTopInsetHeaderStyle';

import {clearReportErrors, removeFailedReport} from '@libs/actions/Report';
import getNonEmptyStringOnyxID from '@libs/getNonEmptyStringOnyxID';
import Log from '@libs/Log';
import {getAllNonDeletedTransactions, shouldDisplayReportTableView, shouldWaitForTransactions as shouldWaitForTransactionsUtil} from '@libs/MoneyRequestReportUtils';
import navigationRef from '@libs/Navigation/navigationRef';
import {canCreateExpensesOnPolicy, isArchivedOrPendingDeletePolicy, isPolicyAccessible} from '@libs/PolicyUtils';
import {getFilteredReportActionsForReportView, getOneTransactionThreadReportAction, getTransactionThreadReportIDFromAction} from '@libs/ReportActionsUtils';
import {getReportOfflinePendingActionAndErrors, isArchivedReport, isReportTransactionThread} from '@libs/ReportUtils';
import {buildCannedSearchQuery} from '@libs/SearchQueryUtils';
import {cancelSpan} from '@libs/telemetry/activeSpans';
import {getMerchant, getTransactionPendingAction, hasReceipt, isFromCreditCardImport, isManagedCardTransaction, isMerchantMissing, isSplitChildTransaction} from '@libs/TransactionUtils';

import Navigation from '@navigation/Navigation';

import {AgentZeroStatusProvider} from '@pages/inbox/AgentZeroStatusContext';
import CollapsibleReportHeader from '@pages/inbox/report/CollapsibleReportHeader';
import ReportActionsList from '@pages/inbox/report/ReportActionsList';
import ReportFooter from '@pages/inbox/report/ReportFooter';
import UserTypingEventListener from '@pages/inbox/report/UserTypingEventListener';

import CONST from '@src/CONST';
import NAVIGATORS from '@src/NAVIGATORS';
import ONYXKEYS from '@src/ONYXKEYS';
import type {Route} from '@src/ROUTES';
import ROUTES from '@src/ROUTES';
import type {ThemeStyles} from '@src/styles';
import type * as OnyxTypes from '@src/types/onyx';

import type {LayoutChangeEvent} from 'react-native';
import type {OnyxEntry} from 'react-native-onyx';

import {PortalHost} from '@gorhom/portal';
import {useEffect} from 'react';
// We use Animated for all functionality related to wide RHP to make it easier
// to interact with react-navigation components (e.g., CardContainer, interpolator), which also use Animated.
// eslint-disable-next-line no-restricted-imports
import {Animated, ScrollView, View} from 'react-native';

import MoneyRequestReportActionsList from './MoneyRequestReportActionsList';
import OneTransactionThreadCommentRedirectHandler from './OneTransactionThreadCommentRedirectHandler';

type MoneyRequestReportViewProps = {
    report: OnyxEntry<OnyxTypes.Report>;

    /** Report ID from the route, known before the report itself loads */
    reportIDFromRoute: string | undefined;

    reportLoadingState: OnyxEntry<OnyxTypes.ReportLoadingState>;

    /** Whether Report footer (that includes Composer) should be displayed */
    shouldDisplayReportFooter: boolean;

    /** The `backTo` route that should be used when clicking back button */
    backToRoute: Route | undefined;

    onLayout?: (event: LayoutChangeEvent) => void;
};

function goBackFromSearchMoneyRequest(options?: {afterTransition?: () => void}) {
    const rootState = navigationRef.getRootState();
    const lastRoute = rootState.routes.at(-1);

    if (!lastRoute) {
        Log.hmmm('[goBackFromSearchMoneyRequest()] No last route found in root state.');
        return;
    }

    if (lastRoute?.name === NAVIGATORS.RIGHT_MODAL_NAVIGATOR) {
        Navigation.goBack(undefined, options);
        return;
    }

    if (lastRoute?.name !== NAVIGATORS.SEARCH_FULLSCREEN_NAVIGATOR) {
        Log.hmmm('[goBackFromSearchMoneyRequest()] goBackFromSearchMoneyRequest was called from a different navigator than SearchFullscreenNavigator.');
        return;
    }

    if (rootState.routes.length > 1) {
        Navigation.goBack(undefined, options);
        return;
    }

    Navigation.goBack(ROUTES.SEARCH_ROOT.getRoute({query: buildCannedSearchQuery(), searchKey: CONST.SEARCH.SEARCH_KEYS.EXPENSES}), options);
}

function InitialLoadingSkeleton({styles, onLayout}: {styles: ThemeStyles; onLayout?: (event: LayoutChangeEvent) => void}) {
    const {contentHeaderHeightStyle} = useContentHeaderHeight();
    const headerStyle = [styles.appContentHeader, contentHeaderHeightStyle, styles.borderBottom];
    const topInsetHeaderStyle = useTopInsetHeaderStyle(headerStyle);

    return (
        <View
            style={[styles.flex1]}
            onLayout={onLayout}
        >
            <View style={[headerStyle, topInsetHeaderStyle]}>
                <ReportHeaderSkeletonView onBackButtonPress={() => {}} />
            </View>
            <ReportActionsAnimatedSkeletonCover />
        </View>
    );
}

function MoneyRequestReportView({report, reportIDFromRoute, reportLoadingState, shouldDisplayReportFooter, backToRoute, onLayout}: MoneyRequestReportViewProps) {
    const styles = useThemeStyles();
    const {isOffline} = useNetwork();
    const {shouldUseSingleExpenseTableView} = useSingleExpenseReportView();

    // eslint-disable-next-line rulesdir/prefer-shouldUseNarrowLayout-instead-of-isSmallScreenWidth
    const {isSmallScreenWidth} = useResponsiveLayout();

    const reportID = report?.reportID;
    const isAppLoadPending = useIsAppLoadPending();
    const {reportPendingAction, reportErrors: allReportErrors} = getReportOfflinePendingActionAndErrors(report);
    const [chatReport] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT}${getNonEmptyStringOnyxID(report?.chatReportID)}`);

    const {reportActions: unfilteredReportActions} = usePaginatedReportActions(reportID);

    const reportActions = getFilteredReportActionsForReportView(unfilteredReportActions);

    const reportTransactions = useReportTransactionsCollection(reportID);
    const transactions = getAllNonDeletedTransactions(reportTransactions, reportActions, isOffline, true);

    // When there are no pending delete transactions, which is most of the time, return the same transactions to keep the same reference and avoid extra work.
    const hasPendingDelete = transactions.some((transaction) => transaction.pendingAction === CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE);
    const visibleTransactions =
        isOffline || !hasPendingDelete ? transactions : transactions.filter((transaction) => transaction.pendingAction !== CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE);
    // Fall back to the report errors (e.g. a failed submit) so they can be shown and dismissed in the report
    const reportErrors = visibleTransactions.length === 1 && visibleTransactions.at(0)?.errors ? undefined : (allReportErrors ?? report?.errors);
    const reportTransactionIDs = visibleTransactions.map((transaction) => transaction.transactionID);
    const expenseAction = getOneTransactionThreadReportAction(report, chatReport, reportActions ?? [], isOffline, reportTransactionIDs);
    const transactionThreadReportID = getTransactionThreadReportIDFromAction(expenseAction);

    const isReportLoadPending = useIsReportLoadPending(reportID);
    const dismissReportCreationError = () => {
        if (!allReportErrors) {
            clearReportErrors(reportID);
            return;
        }
        goBackFromSearchMoneyRequest({afterTransition: () => removeFailedReport(reportID)});
    };

    // Special case handling a report that is a transaction thread
    // If true we will use the standard `ReportActionsList` to display report data and a special header, anything else is handled via `MoneyRequestReportActionsList`
    const isTransactionThreadView = isReportTransactionThread(report);

    // Prevent the empty state flash by ensuring transaction data is fully loaded before deciding which view to render
    // We need to wait for both the selector to finish AND ensure we're not in a loading state where transactions could still populate
    const shouldWaitForTransactions = shouldWaitForTransactionsUtil(report, transactions, reportLoadingState, isReportLoadPending, isOffline);

    const shouldShowOpenReportLoadingSkeleton = !!(isReportLoadPending && reportActions.length === 0 && !isOffline) || shouldWaitForTransactions;

    const isEmptyTransactionReport = visibleTransactions?.length === 0 && transactionThreadReportID === undefined;
    const shouldDisplayMoneyRequestActionsList =
        !!isEmptyTransactionReport || shouldDisplayReportTableView(report, visibleTransactions ?? [], shouldUseSingleExpenseTableView, reportActions);

    const [transactionThreadReport] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT}${transactionThreadReportID}`);
    const shouldShowWideRHPReceipt = !shouldDisplayMoneyRequestActionsList && visibleTransactions.length === 1 && !isSmallScreenWidth && !!transactionThreadReport;

    const reportHeaderView = isTransactionThreadView ? (
        <MoneyRequestHeader
            reportID={report?.reportID}
            onBackButtonPress={() => {
                if (!backToRoute) {
                    goBackFromSearchMoneyRequest();
                    return;
                }
                Navigation.goBack(backToRoute);
            }}
        />
    ) : (
        <MoneyReportHeader
            reportID={report?.reportID}
            shouldDisplayBackButton
            onBackButtonPress={() => {
                if (!backToRoute) {
                    goBackFromSearchMoneyRequest();
                    return;
                }
                Navigation.goBack(backToRoute);
            }}
        />
    );

    // We need to cancel telemetry span when user leaves the screen before full report data is loaded
    useEffect(() => {
        return () => {
            cancelSpan(`${CONST.TELEMETRY.SPAN_OPEN_REPORT}_${reportID}`);
        };
    }, [reportID]);

    const shouldShowEmptyActionsSkeleton = reportActions.length === 0;
    const shouldShowAppLoadSkeleton = !!report && isAppLoadPending;
    const expense = visibleTransactions.at(0);
    // Only show the submitter's own draft early while this visit creates its thread.
    const initialThreadID = useInitial(transactionThreadReportID);
    const canShowNewDraftThread = useOnyxState(
        (state) => {
            if (
                !isReportLoadPending ||
                initialThreadID !== CONST.FAKE_REPORT_ID ||
                !transactionThreadReportID ||
                transactionThreadReportID === CONST.FAKE_REPORT_ID ||
                !report?.policyID ||
                !report.ownerAccountID
            ) {
                return false;
            }
            const threadLoad = state[`${ONYXKEYS.COLLECTION.RAM_ONLY_REPORT_LOADING_STATE}${transactionThreadReportID}`];
            if (!threadLoad?.isLoadingInitialReportActions || threadLoad.hasOnceLoadedReportActions) {
                return false;
            }
            const policy = state[`${ONYXKEYS.COLLECTION.POLICY}${report.policyID}`];
            const session = state[ONYXKEYS.SESSION];
            return (
                session?.accountID === report.ownerAccountID &&
                !isArchivedOrPendingDeletePolicy(policy) &&
                isPolicyAccessible(policy, session.email ?? '') &&
                canCreateExpensesOnPolicy(policy, session.email) &&
                !isArchivedReport(state[`${ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS}${transactionThreadReportID}`])
            );
        },
        {shouldUseLiveData: true},
    );
    const isEligibleDraft =
        canShowNewDraftThread &&
        !!report &&
        report.reportID === reportIDFromRoute &&
        !reportPendingAction &&
        !reportErrors &&
        visibleTransactions.length === 1 &&
        !!expense &&
        expense.reportID === report.reportID &&
        !!expense.currency &&
        !!expense.amount &&
        !getTransactionPendingAction(expense) &&
        !expense.errors &&
        !expense.comment?.customUnit &&
        !isManagedCardTransaction(expense) &&
        !expense.receipt &&
        !hasReceipt(expense) &&
        !isSplitChildTransaction(expense) &&
        !isFromCreditCardImport(expense) &&
        !!getMerchant(expense).trim() &&
        !isMerchantMissing(expense) &&
        !!transactionThreadReport &&
        transactionThreadReport.reportID === transactionThreadReportID &&
        transactionThreadReport.parentReportID === reportID &&
        !transactionThreadReport.errorFields?.notFound &&
        !transactionThreadReport.errorFields?.createChatThread &&
        !!expenseAction?.reportActionID &&
        expenseAction.reportActionID === transactionThreadReport.parentReportActionID;
    // Keep mounting the editor off the initial navigation click. Recheck eligibility after the transition.
    const hasFinishedTransition = useRunAfterTransitions(isEligibleDraft);
    const canShowCachedExpense = isEligibleDraft && hasFinishedTransition;
    const newTransactions = useReportNewTransactions({
        report,
        reportTransactions: transactions,
        allReportTransactions: reportTransactions,
        hasOnceLoadedReportActions: reportLoadingState?.hasOnceLoadedReportActions,
        isTableShown: shouldDisplayMoneyRequestActionsList && !shouldShowOpenReportLoadingSkeleton && !shouldShowEmptyActionsSkeleton && !!report && !shouldShowAppLoadSkeleton,
    });
    // These skeletons render before the report lands in Onyx, so the mark uses the route id.
    useMarkOpenReportEndOnSkeleton(reportIDFromRoute, shouldShowOpenReportLoadingSkeleton || shouldShowEmptyActionsSkeleton || shouldShowAppLoadSkeleton);

    if (shouldShowOpenReportLoadingSkeleton) {
        return <InitialLoadingSkeleton styles={styles} />;
    }

    if (shouldShowEmptyActionsSkeleton) {
        return <ReportActionsSkeletonCover />;
    }

    if (!report) {
        return;
    }

    if (shouldShowAppLoadSkeleton) {
        return (
            <View style={styles.flex1}>
                <InitialLoadingSkeleton styles={styles} />
                {shouldDisplayReportFooter ? <ReportFooter /> : null}
            </View>
        );
    }

    return (
        <View style={styles.flex1}>
            <OneTransactionThreadCommentRedirectHandler
                isReportShownAsTable={shouldDisplayMoneyRequestActionsList}
                hasOneExpense={visibleTransactions.length === 1}
                hasPendingAddedExpense={visibleTransactions.some((transaction) => transaction.pendingAction === CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD)}
            />
            {/* Outermost, so its wrapper is a sibling of the list's and the sliding header can stack above the list. */}
            <CollapsibleReportHeader>
                <OfflineWithFeedback
                    pendingAction={reportPendingAction ?? report?.pendingFields?.reimbursed}
                    errors={reportErrors}
                    needsOffscreenAlphaCompositing
                    shouldShowErrorMessages={false}
                >
                    <CollapsibleHeaderOnKeyboard>{reportHeaderView}</CollapsibleHeaderOnKeyboard>
                </OfflineWithFeedback>
            </CollapsibleReportHeader>
            <OfflineWithFeedback
                pendingAction={reportPendingAction}
                errors={reportErrors}
                onClose={dismissReportCreationError}
                needsOffscreenAlphaCompositing
                style={styles.flex1}
                contentContainerStyle={styles.flex1}
                errorRowStyles={[styles.ph5, styles.mv2]}
            >
                <View style={[styles.flex1, styles.flexRow]}>
                    {shouldShowWideRHPReceipt && (
                        <Animated.View style={styles.wideRHPMoneyRequestReceiptViewContainer}>
                            <ScrollView contentContainerStyle={styles.wideRHPMoneyRequestReceiptViewScrollViewContainer}>
                                <MoneyRequestReceiptView
                                    report={transactionThreadReport}
                                    fillSpace
                                    isDisplayedInWideRHP
                                    hasParentPendingAction={!!reportPendingAction}
                                />
                            </ScrollView>
                        </Animated.View>
                    )}
                    {/* Concierge can be mentioned here, so both feed branches need the AgentZero
                        status context that drives the thinking indicator. */}
                    <AgentZeroStatusProvider reportID={report.reportID}>
                        <View style={[styles.overflowHidden, styles.justifyContentEnd, styles.flex1]}>
                            {shouldDisplayMoneyRequestActionsList ? (
                                <MoneyRequestReportActionsList
                                    onLayout={onLayout}
                                    newTransactions={newTransactions}
                                />
                            ) : (
                                <>
                                    <ReportActionsList
                                        canShowCachedExpense={canShowCachedExpense}
                                        reportID={report.reportID}
                                        onLayout={onLayout}
                                    />
                                    <UserTypingEventListener report={report} />
                                </>
                            )}
                            {shouldDisplayReportFooter ? (
                                <>
                                    <ReportFooter />
                                    <PortalHost name="suggestions" />
                                </>
                            ) : null}
                        </View>
                    </AgentZeroStatusProvider>
                </View>
            </OfflineWithFeedback>
        </View>
    );
}

export default MoneyRequestReportView;
