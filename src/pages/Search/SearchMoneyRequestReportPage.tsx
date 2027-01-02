import FullPageNotFoundView from '@components/BlockingViews/FullPageNotFoundView';
import DragAndDropProvider from '@components/DragAndDrop/Provider';
import MoneyRequestReportView from '@components/MoneyRequestReportView/MoneyRequestReportView';
import {usePersonalDetails} from '@components/OnyxListItemProvider';
import ScreenWrapper from '@components/ScreenWrapper';
import {useSearchResultsContext} from '@components/Search/SearchContext';
import useRHPWidth from '@components/WideRHPContextProvider/useRHPWidth';
import WideRHPOverlayWrapper from '@components/WideRHPOverlayWrapper';

import useClearDeleteTransactionNavigateBackUrlOnUnmount from '@hooks/useClearDeleteTransactionNavigateBackUrlOnUnmount';
import useCurrentUserPersonalDetails from '@hooks/useCurrentUserPersonalDetails';
import useDismissOnMoneyRequestReportRemoval from '@hooks/useDismissOnMoneyRequestReportRemoval';
import useDocumentTitle from '@hooks/useDocumentTitle';
import useHomeTodoReportTransition from '@hooks/useHomeTodoReportTransition';
import useIsReportReadyToDisplay from '@hooks/useIsReportReadyToDisplay';
import useNetwork from '@hooks/useNetwork';
import useOnyx from '@hooks/useOnyx';
import useOptimisticTransactionThreadOffline from '@hooks/useOptimisticTransactionThreadOffline';
import useParentReportAction from '@hooks/useParentReportAction';
import usePermissions from '@hooks/usePermissions';
import usePrevious from '@hooks/usePrevious';
import useReportIsArchived from '@hooks/useReportIsArchived';
import {useReportName} from '@hooks/useReportNames';
import useResponsiveLayout from '@hooks/useResponsiveLayout';
import useSingleExpenseReportView from '@hooks/useSingleExpenseReportView';
import useSubmitToDestinationVisible from '@hooks/useSubmitToDestinationVisible';
import useThemeStyles from '@hooks/useThemeStyles';
import useTransactionsAndViolationsForReport from '@hooks/useTransactionsAndViolationsForReport';
import useTransactionThreadReportID from '@hooks/useTransactionThreadReportID';

import {shouldHideBillReport} from '@libs/BillUtils';
import getNonEmptyStringOnyxID from '@libs/getNonEmptyStringOnyxID';
import Log from '@libs/Log';
import {getAllNonDeletedTransactions, shouldDisplayReportTableView} from '@libs/MoneyRequestReportUtils';
import type {PlatformStackScreenProps} from '@libs/Navigation/PlatformStackNavigation/types';
import TransitionTracker from '@libs/Navigation/TransitionTracker';
import type {CancelHandle} from '@libs/Navigation/TransitionTracker';
import type {RightModalNavigatorParamList} from '@libs/Navigation/types';
import {getIOUActionForTransactionID, getReportAction} from '@libs/ReportActionsUtils';
import {getReportName} from '@libs/ReportNameUtils';
import {isMoneyRequestReportPendingDeletion, isReportNotFound, isValidReportIDFromPath} from '@libs/ReportUtils';
import {isTransactionEntry} from '@libs/SearchUIUtils';
import {logReceiptNotFound} from '@libs/telemetry/ReceiptObservability';
import {cancelSendMessageSpansForReport} from '@libs/telemetry/sendMessageSpans';
import {doesDeleteNavigateBackUrlIncludeDuplicatesReview, getParentReportActionDeletionStatus, hasLoadedReportActions, isThreadReportDeleted} from '@libs/TransactionNavigationUtils';

import Navigation from '@navigation/Navigation';

import {ActionListContextProvider} from '@pages/inbox/ActionListContext';
import ReactionListWrapper from '@pages/inbox/ReactionListWrapper';
import {ReportActionEditMessageContextProvider} from '@pages/inbox/report/ReportActionEditMessageContext';
import useClearReportActionDraftsOnReportChange from '@pages/inbox/report/useClearReportActionDraftsOnReportChange';

import {clearDeleteTransactionNavigateBackUrl, createTransactionThreadReport, openReport, updateLastVisitTime} from '@userActions/Report';
import {setReportDataFromSearchResults} from '@userActions/Search';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import SCREENS from '@src/SCREENS';

import {PortalHost} from '@gorhom/portal';
import {useIsFocused} from '@react-navigation/native';
import {guidedSetupAndTourStatusSelector} from '@selectors/Onboarding';
import {fullPolicySnapshotLastModifiedSelector} from '@selectors/Policy';
import React, {useEffect, useEffectEvent, useRef} from 'react';

type SearchMoneyRequestPageProps =
    | PlatformStackScreenProps<RightModalNavigatorParamList, typeof SCREENS.RIGHT_MODAL.SEARCH_MONEY_REQUEST_REPORT>
    | PlatformStackScreenProps<RightModalNavigatorParamList, typeof SCREENS.RIGHT_MODAL.EXPENSE_REPORT>;

const defaultReportLoadingState = {
    isLoadingInitialReportActions: true,
    isLoadingOlderReportActions: false,
    hasLoadingOlderReportActionsError: false,
    isLoadingNewerReportActions: false,
    hasLoadingNewerReportActionsError: false,
    hasOnceLoadedReportActions: false,
};

function SearchMoneyRequestReportPage({route}: SearchMoneyRequestPageProps) {
    const {shouldUseNarrowLayout} = useResponsiveLayout();
    const styles = useThemeStyles();
    const {isOffline} = useNetwork();
    const {isBetaEnabled} = usePermissions();
    const reportIDFromRoute = getNonEmptyStringOnyxID(route.params?.reportID);
    useHomeTodoReportTransition(route.key, reportIDFromRoute);
    const {currentSearchResults: snapshot} = useSearchResultsContext();

    const [report] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT}${reportIDFromRoute}`);
    // Search results for reports with several expenses aren't copied into Onyx, so the first open reads the policy from the search snapshot
    const reportPolicyID = report?.policyID ?? snapshot?.data?.[`${ONYXKEYS.COLLECTION.REPORT}${reportIDFromRoute}`]?.policyID;
    const [fullPolicySnapshotLastModified] = useOnyx(`${ONYXKEYS.COLLECTION.RAM_ONLY_FULL_POLICY_SNAPSHOT}${getNonEmptyStringOnyxID(reportPolicyID)}`, {
        selector: fullPolicySnapshotLastModifiedSelector,
    });
    const [hasReportActions] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${reportIDFromRoute}`, {selector: Boolean});
    const [deleteTransactionNavigateBackUrl] = useOnyx(ONYXKEYS.RAM_ONLY_PENDING_TRANSACTION_DELETE_URL);

    const parentReportAction = useParentReportAction(report);

    const handleSubmitToDestinationVisibleLayout = useSubmitToDestinationVisible(
        [CONST.TELEMETRY.SUBMIT_FOLLOW_UP_ACTION.DISMISS_MODAL_AND_OPEN_REPORT, CONST.TELEMETRY.SUBMIT_FOLLOW_UP_ACTION.DISMISS_MODAL_ONLY],
        reportIDFromRoute,
        [CONST.TELEMETRY.SUBMIT_TO_DESTINATION_VISIBLE_TRIGGER.LAYOUT, CONST.TELEMETRY.SUBMIT_TO_DESTINATION_VISIBLE_TRIGGER.FOCUS],
    );

    const [parentReportLoadingState] = useOnyx(`${ONYXKEYS.COLLECTION.RAM_ONLY_REPORT_LOADING_STATE}${report?.parentReportID}`);
    const {email: currentUserEmail, accountID: currentUserAccountID} = useCurrentUserPersonalDetails();
    const personalDetails = usePersonalDetails();
    const isFocused = useIsFocused();

    useDismissOnMoneyRequestReportRemoval(reportIDFromRoute);

    useEffect(() => {
        // Update last visit time when the expense super wide RHP report is focused
        if (!reportIDFromRoute || !isFocused || route.name !== SCREENS.RIGHT_MODAL.EXPENSE_REPORT) {
            return;
        }

        updateLastVisitTime(reportIDFromRoute);
    }, [reportIDFromRoute, isFocused, route.name]);

    useEffect(() => {
        if (isFocused || !deleteTransactionNavigateBackUrl) {
            return;
        }
        if (doesDeleteNavigateBackUrlIncludeDuplicatesReview(deleteTransactionNavigateBackUrl)) {
            return;
        }
        // Clear the URL only after we navigate away to avoid a brief Not Found flash.
        const handle = TransitionTracker.runAfterTransitions({
            callback: () => {
                requestAnimationFrame(clearDeleteTransactionNavigateBackUrl);
            },
            waitForUpcomingTransition: true,
        });
        return () => handle.cancel();
    }, [isFocused, deleteTransactionNavigateBackUrl]);

    useClearDeleteTransactionNavigateBackUrlOnUnmount(true);

    const [reportLoadingState = defaultReportLoadingState] = useOnyx(`${ONYXKEYS.COLLECTION.RAM_ONLY_REPORT_LOADING_STATE}${reportIDFromRoute}`);
    const [isLoadingApp] = useOnyx(ONYXKEYS.IS_LOADING_APP);
    const isReportArchived = useReportIsArchived(report?.reportID);

    const {isEditingDisabled, isCurrentReportLoadedFromOnyx} = useIsReportReadyToDisplay(report, reportIDFromRoute, isReportArchived);

    const [introSelected] = useOnyx(ONYXKEYS.NVP_INTRO_SELECTED);
    const [conciergeReportID] = useOnyx(ONYXKEYS.CONCIERGE_REPORT_ID);
    const [conciergeChat] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT}${conciergeReportID}`);
    const [guidedSetupAndTourStatus] = useOnyx(ONYXKEYS.NVP_ONBOARDING, {selector: guidedSetupAndTourStatusSelector});
    const {transactions: allReportTransactions, violations: allReportViolations} = useTransactionsAndViolationsForReport(reportIDFromRoute);
    const {transactionThreadReportID, effectiveTransactionThreadReportID, reportActions} = useTransactionThreadReportID(reportIDFromRoute);
    const reportTransactions = getAllNonDeletedTransactions(allReportTransactions, reportActions, isOffline, true);
    const visibleTransactions = reportTransactions?.filter((transaction) => isOffline || transaction.pendingAction !== CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE);
    const oneTransactionID = reportTransactions.at(0)?.transactionID;

    const reportID = report?.reportID;

    const derivedReportName = useReportName(reportID);
    useDocumentTitle(getReportName(report, derivedReportName));

    const doesReportIDLookValid = isValidReportIDFromPath(reportID);
    const hasLoadedReportActionsForAccessError = hasLoadedReportActions(reportLoadingState, isOffline);
    const isReportPendingDeletion = isMoneyRequestReportPendingDeletion(report);
    const isThreadReportDeletedForReview = isThreadReportDeleted(report, reportLoadingState, isOffline);
    const {isParentActionDeleted, isParentActionMissingAfterLoad, wasParentActionDeleted} = getParentReportActionDeletionStatus({
        parentReportID: report?.parentReportID,
        parentReportActionID: report?.parentReportActionID,
        parentReportAction,
        parentReportLoadingState,
        isOffline,
    });

    // Prevents creating duplicate transaction threads for legacy transactions
    const hasCreatedLegacyThreadRef = useRef(false);

    // Get transaction from search snapshot if not available in main collections
    let derivedValue;
    if (!snapshot?.data || Object.keys(allReportTransactions).length > 0) {
        derivedValue = {
            snapshotTransaction: undefined,
            snapshotViolations: undefined,
        };
    } else {
        const snapshotData = snapshot.data;
        const transactionKey = Object.keys(snapshotData)
            .filter(isTransactionEntry)
            .find((key) => snapshotData[key]?.reportID === reportIDFromRoute);
        if (!transactionKey) {
            derivedValue = {
                snapshotTransaction: undefined,
                snapshotViolations: undefined,
            };
        } else {
            const transaction = snapshotData[transactionKey];
            const violations = snapshotData[`${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}${transaction.transactionID}`];
            derivedValue = {
                snapshotTransaction: transaction,
                snapshotViolations: violations,
            };
        }
    }
    const {snapshotTransaction, snapshotViolations} = derivedValue;

    const {shouldUseSingleExpenseTableView} = useSingleExpenseReportView();
    const shouldShowSuperWideRHP = visibleTransactions.length > 0 && shouldDisplayReportTableView(report, visibleTransactions, shouldUseSingleExpenseTableView, reportActions);

    useRHPWidth(shouldShowSuperWideRHP ? 'super-wide' : 'wide');

    // Tracks initial mount to ensure openReport is called once for multi-transaction reports
    const isInitialMountRef = useRef(true);
    const prevReportIDFromRoute = usePrevious(reportIDFromRoute);

    const [isRequestOngoing] = useOnyx(ONYXKEYS.PERSISTED_ONGOING_REQUESTS, {selector: Boolean});
    // An effect event reads the latest data, so a report that arrived or was removed in the meantime is left alone
    const fillReportFromSearchResults = useEffectEvent(() => {
        const data = snapshot?.data;
        if (!reportIDFromRoute || !data || report || reportLoadingState.hasOnceLoadedReportActions || Object.keys(allReportTransactions).length > 0) {
            return;
        }
        const transactionKeys = Object.keys(data)
            .filter(isTransactionEntry)
            .filter((key) => data[key]?.reportID === reportIDFromRoute);
        setReportDataFromSearchResults(reportIDFromRoute, data, transactionKeys);
    });

    useEffect(() => {
        if (isOffline) {
            fillReportFromSearchResults();
            return;
        }
        if (!isRequestOngoing) {
            return;
        }
        // Drawing the expenses would hold back both OpenReport and the slide of the panel, so let them go first
        let innerFrameID: number | undefined;
        let transitionHandle: CancelHandle | undefined;
        const outerFrameID = requestAnimationFrame(() => {
            innerFrameID = requestAnimationFrame(() => {
                transitionHandle = TransitionTracker.runAfterTransitions({callback: () => fillReportFromSearchResults()});
            });
        });
        return () => {
            cancelAnimationFrame(outerFrameID);
            if (innerFrameID !== undefined) {
                cancelAnimationFrame(innerFrameID);
            }
            transitionHandle?.cancel();
        };
    }, [reportIDFromRoute, isOffline, isRequestOngoing]);

    useEffect(() => {
        // Reset flag when reportID changes (screen stays mounted but navigates to different report)
        if (prevReportIDFromRoute !== reportIDFromRoute) {
            isInitialMountRef.current = true;
        }

        // Guard prevents calling openReport for multi-transaction reports
        if (visibleTransactions.length > 2 && !isInitialMountRef.current) {
            return;
        }

        if (transactionThreadReportID === CONST.FAKE_REPORT_ID && oneTransactionID) {
            const iouAction = getIOUActionForTransactionID(reportActions, oneTransactionID);
            createTransactionThreadReport({
                introSelected,
                conciergeChat,
                currentUserLogin: currentUserEmail ?? '',
                currentUserAccountID,
                iouReport: report,
                iouReportAction: iouAction,
                personalDetails,
                isSelfTourViewed: guidedSetupAndTourStatus?.isSelfTourViewed,
                hasCompletedGuidedSetupFlow: guidedSetupAndTourStatus?.hasCompletedGuidedSetupFlow,
                fullPolicySnapshotLastModified,
            });
            return;
        }

        openReport({
            reportID: reportIDFromRoute,
            introSelected,
            conciergeChat,
            personalDetails,
            hasReportActions,
            currentUserAccountID,
            isSelfTourViewed: guidedSetupAndTourStatus?.isSelfTourViewed,
            hasCompletedGuidedSetupFlow: guidedSetupAndTourStatus?.hasCompletedGuidedSetupFlow,
            fullPolicySnapshot: reportPolicyID && fullPolicySnapshotLastModified ? {policyID: reportPolicyID, lastModified: fullPolicySnapshotLastModified} : undefined,
        });
        isInitialMountRef.current = false;

        // oneTransactionID dependency handles the case when deleting a transaction:
        // oneTransactionID updates after transactionThreadReportID,
        // so we need it in dependencies to re-run the effect with the correct remaining transaction.
        // For more details see https://github.com/Expensify/App/pull/80107
        // We don't want this hook to re-run on the every report change
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [reportIDFromRoute, transactionThreadReportID, oneTransactionID]);

    useOptimisticTransactionThreadOffline(report, reportActions, transactionThreadReportID);

    useEffect(() => {
        hasCreatedLegacyThreadRef.current = false;

        return () => {
            // Cancel this report's pending send-message spans to prevent orphaned spans when navigating away
            cancelSendMessageSpansForReport(reportIDFromRoute);
        };
    }, [reportIDFromRoute]);

    // Create transaction thread for legacy transactions that don't have one yet.
    // Wait for all data to load to avoid duplicates or stale data when navigating between reports.
    useEffect(() => {
        if (
            hasCreatedLegacyThreadRef.current ||
            transactionThreadReportID ||
            report?.reportID !== reportIDFromRoute ||
            (Object.keys(allReportTransactions).length !== 1 && !snapshotTransaction) ||
            !reportLoadingState?.hasOnceLoadedReportActions ||
            reportActions.length === 0
        ) {
            return;
        }

        // Because when switching between reports, reportActions may contain data from the previous report.
        // So we need to check that reportActions belongs to the current report.
        const isFirstActionBelongsToCurrentReport = !!getReportAction(reportIDFromRoute, reportActions.at(0)?.reportActionID);
        if (reportActions.length === 1 && !isFirstActionBelongsToCurrentReport) {
            return;
        }

        // Use main collection transaction or fallback to snapshot
        const transaction = Object.values(allReportTransactions).at(0) ?? snapshotTransaction;
        if (!transaction || (transaction && transaction.reportID !== reportIDFromRoute)) {
            return;
        }

        // Check that reportActions belong to the current report to avoid using stale data from the previous report
        const hasMatchingReportActions = reportActions.some((action) => !!getReportAction(reportIDFromRoute, action.reportActionID));

        if (!hasMatchingReportActions && reportActions.length > 1) {
            return;
        }

        const iouAction = getIOUActionForTransactionID(reportActions, transaction.transactionID);
        if (iouAction || transaction?.pendingAction === CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD || !!transaction.linkedTrackedExpenseReportAction?.childReportID) {
            return;
        }

        hasCreatedLegacyThreadRef.current = true;

        const violations = allReportViolations[transaction.transactionID] ?? snapshotViolations;
        createTransactionThreadReport({
            introSelected,
            conciergeChat,
            isSelfTourViewed: guidedSetupAndTourStatus?.isSelfTourViewed,
            hasCompletedGuidedSetupFlow: guidedSetupAndTourStatus?.hasCompletedGuidedSetupFlow,
            currentUserLogin: currentUserEmail ?? '',
            currentUserAccountID,
            iouReport: report,
            transaction,
            transactionViolations: violations,
            personalDetails,
            fullPolicySnapshotLastModified,
        });
    }, [
        allReportTransactions,
        allReportViolations,
        fullPolicySnapshotLastModified,
        introSelected,
        guidedSetupAndTourStatus?.isSelfTourViewed,
        guidedSetupAndTourStatus?.hasCompletedGuidedSetupFlow,
        currentUserEmail,
        currentUserAccountID,
        personalDetails,
        report,
        reportActions,
        reportIDFromRoute,
        reportLoadingState?.hasOnceLoadedReportActions,
        reportLoadingState?.isLoadingInitialReportActions,
        snapshot,
        snapshotTransaction,
        snapshotViolations,
        transactionThreadReportID,
        visibleTransactions,
        conciergeChat,
    ]);

    const shouldUseSnapshotTransaction = reportTransactions.length === 0 && !!snapshotTransaction;
    let activeTransactionsCount;
    if (shouldUseSnapshotTransaction) {
        activeTransactionsCount = snapshotTransaction?.pendingAction === CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE ? 0 : 1;
    } else {
        activeTransactionsCount = reportTransactions.filter((transaction) => transaction.pendingAction !== CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE).length;
    }
    const hasAnyTransactions = reportTransactions.length > 0 || shouldUseSnapshotTransaction;
    const wereAllTransactionsDeleted = hasAnyTransactions && activeTransactionsCount === 0;

    const isBillHidden = shouldHideBillReport(report?.type, isBetaEnabled(CONST.BETAS.NEW_DOT_BILL_PAY));
    const shouldShowAccessErrorPage: boolean =
        isBillHidden ||
        (!(isLoadingApp !== false) &&
            !deleteTransactionNavigateBackUrl &&
            ((!!reportID && !doesReportIDLookValid) ||
                // A report shown from the search results keeps its data when OpenReport refuses it, so the error of this visit's OpenReport is the only sign
                (isReportNotFound(report) && reportLoadingState.isLoadingInitialReportActions === false) ||
                isReportPendingDeletion ||
                wereAllTransactionsDeleted ||
                wasParentActionDeleted ||
                isThreadReportDeletedForReview ||
                (!reportID && hasLoadedReportActionsForAccessError && !hasAnyTransactions)));

    useEffect(() => {
        if (!shouldShowAccessErrorPage) {
            return;
        }

        Log.info('[SearchMoneyRequestReportPage] Displaying NotFound Page', false, {
            reportID,
            hasLoadedReportActionsForAccessError,
            doesReportIDLookValid,
            isReportPendingDeletion,
            wereAllTransactionsDeleted,
            hasAnyTransactions,
            deleteTransactionNavigateBackUrl,
            wasParentActionDeleted,
            isThreadReportDeletedForReview,
            shouldUseSnapshotTransaction,
            isBillHidden,
        });
        logReceiptNotFound({
            screen: 'searchReport',
            reportID: reportID ?? reportIDFromRoute,
            isLoadingApp,
            isOffline,
            hasDeleteTransactionNavigateBackUrl: !!deleteTransactionNavigateBackUrl,
            isInvalidReportPath: (!!reportIDFromRoute && !isValidReportIDFromPath(reportIDFromRoute)) || (!!reportID && !doesReportIDLookValid),
            isBillHidden,
            isParentActionDeleted,
            isParentActionMissingAfterLoad,
        });
    }, [
        shouldShowAccessErrorPage,
        reportIDFromRoute,
        isParentActionDeleted,
        isParentActionMissingAfterLoad,
        isLoadingApp,
        isOffline,
        reportID,
        hasLoadedReportActionsForAccessError,
        doesReportIDLookValid,
        isReportPendingDeletion,
        wereAllTransactionsDeleted,
        hasAnyTransactions,
        deleteTransactionNavigateBackUrl,
        wasParentActionDeleted,
        isThreadReportDeletedForReview,
        shouldUseSnapshotTransaction,
        isBillHidden,
    ]);

    useClearReportActionDraftsOnReportChange(reportIDFromRoute);

    return (
        <ReportActionEditMessageContextProvider
            reportID={reportIDFromRoute}
            effectiveTransactionThreadReportID={effectiveTransactionThreadReportID}
        >
            <WideRHPOverlayWrapper>
                <ActionListContextProvider>
                    <ReactionListWrapper>
                        <ScreenWrapper
                            testID="SearchMoneyRequestReportPage"
                            shouldEnableMaxHeight
                            offlineIndicatorStyle={styles.mtAuto}
                        >
                            <FullPageNotFoundView
                                shouldShow={shouldShowAccessErrorPage}
                                subtitleKey="notFound.noAccess"
                                subtitleStyle={[styles.textSupporting]}
                                shouldDisplaySearchRouter
                                shouldShowBackButton={shouldUseNarrowLayout}
                                onBackButtonPress={Navigation.goBack}
                            >
                                <DragAndDropProvider isDisabled={isEditingDisabled}>
                                    <MoneyRequestReportView
                                        report={report}
                                        reportIDFromRoute={reportIDFromRoute}
                                        reportLoadingState={reportLoadingState}
                                        shouldDisplayReportFooter={isCurrentReportLoadedFromOnyx}
                                        key={report?.reportID}
                                        onLayout={handleSubmitToDestinationVisibleLayout}
                                        backToRoute={route.params.backTo}
                                    />
                                    <PortalHost name="suggestions" />
                                </DragAndDropProvider>
                            </FullPageNotFoundView>
                        </ScreenWrapper>
                    </ReactionListWrapper>
                </ActionListContextProvider>
            </WideRHPOverlayWrapper>
        </ReportActionEditMessageContextProvider>
    );
}

export default SearchMoneyRequestReportPage;
