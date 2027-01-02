import FullPageNotFoundView from '@components/BlockingViews/FullPageNotFoundView';

import useNetwork from '@hooks/useNetwork';
import useOnyx from '@hooks/useOnyx';
import useParentReportAction from '@hooks/useParentReportAction';
import usePermissions from '@hooks/usePermissions';
import useResponsiveLayout from '@hooks/useResponsiveLayout';
import useThemeStyles from '@hooks/useThemeStyles';

import {shouldHideBillReport} from '@libs/BillUtils';
import getNonEmptyStringOnyxID from '@libs/getNonEmptyStringOnyxID';
import Log from '@libs/Log';
import Navigation from '@libs/Navigation/Navigation';
import {isPolicyExpenseChatWithoutAccess, isReportTransactionThread, isValidReportIDFromPath} from '@libs/ReportUtils';
import {logReceiptNotFound} from '@libs/telemetry/ReceiptObservability';
import {getParentReportActionDeletionStatus} from '@libs/TransactionNavigationUtils';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import SCREENS from '@src/SCREENS';
import {isLoadingInitialReportActionsSelector} from '@src/selectors/ReportMetaData';
import {accountIDSelector} from '@src/selectors/Session';

import type {ReactNode} from 'react';

import {useRoute} from '@react-navigation/native';
import React, {useEffect, useState} from 'react';

type ReportNotFoundGuardProps = {
    children: ReactNode;
};

/**
 * The outer guard subscribes to lightweight keys and handles
 * all "obvious" not-found cases (invalid path, report missing after load).
 *
 */

function ReportNotFoundGuard({children}: ReportNotFoundGuardProps) {
    const route = useRoute();
    const styles = useThemeStyles();
    const {shouldUseNarrowLayout} = useResponsiveLayout();
    const routeParams = route.params as {reportID?: string; isPendingCreation?: string} | undefined;
    const reportIDFromRoute = getNonEmptyStringOnyxID(routeParams?.reportID);

    const {isOffline} = useNetwork();
    const {isBetaEnabled} = usePermissions();

    const [report] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT}${reportIDFromRoute}`);
    const [userLeavingStatus = false] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT_USER_IS_LEAVING_ROOM}${reportIDFromRoute}`);
    const [isLoadingInitialReportActions = true] = useOnyx(`${ONYXKEYS.COLLECTION.RAM_ONLY_REPORT_LOADING_STATE}${reportIDFromRoute}`, {
        selector: isLoadingInitialReportActionsSelector,
    });
    const [isLoadingReportData = true] = useOnyx(ONYXKEYS.IS_LOADING_REPORT_DATA);
    const [isLoadingApp] = useOnyx(ONYXKEYS.IS_LOADING_APP);
    const [currentUserAccountID] = useOnyx(ONYXKEYS.SESSION, {selector: accountIDSelector});
    const [deleteTransactionNavigateBackUrl] = useOnyx(ONYXKEYS.RAM_ONLY_PENDING_TRANSACTION_DELETE_URL);

    const reportID = report?.reportID;
    const isOptimisticDelete = report?.statusNum === CONST.REPORT.STATUS_NUM.CLOSED;
    const isInvalidReportPath = !!routeParams?.reportID && !isValidReportIDFromPath(routeParams.reportID);
    const isLoading = isLoadingApp !== false || isLoadingReportData || (!isOffline && !!isLoadingInitialReportActions);
    const reportExists = !!reportID || isOptimisticDelete || userLeavingStatus;
    // A pre-mounted destination for a report the submit has not created yet: offline drops the actions-loading
    // term above, so the guard would otherwise flash not-found until the optimistic report row lands. Only
    // SCREENS.REPORT sets and clears this flag, so ignore it on the RHP report screen where it could never expire.
    const isPendingCreation = route.name === SCREENS.REPORT && routeParams?.isPendingCreation === 'true';

    // `isLoadingInitialReportActions` lives in a memory-only key that is not reset between navigations.
    // Returning to a previously visited report (e.g. via direct URL) can leave a stale `false` here, so we
    // only infer not-found once we've actually observed a loading phase for the current reportID — i.e. a
    // fetch was in flight — instead of trusting the leaked flag. See issue #92920.
    // This uses the documented "adjust state during render" pattern to keep the gate render-synchronous.
    const [trackedReportID, setTrackedReportID] = useState(reportIDFromRoute);
    const [hasSeenLoadingForCurrentReportID, setHasSeenLoadingForCurrentReportID] = useState(false);
    if (trackedReportID !== reportIDFromRoute) {
        setTrackedReportID(reportIDFromRoute);
        setHasSeenLoadingForCurrentReportID(false);
    }
    if (isLoading && !hasSeenLoadingForCurrentReportID) {
        setHasSeenLoadingForCurrentReportID(true);
    }

    const isReportMissingAfterLoad = !isLoading && hasSeenLoadingForCurrentReportID && !reportExists && !isPendingCreation;
    // Opening this chat fails, but the report is in Onyx, so it does not count as missing. Wait for the load to finish so the participants are current.
    const isWorkspaceChatWithoutAccess = !isLoading && hasSeenLoadingForCurrentReportID && isPolicyExpenseChatWithoutAccess(report, currentUserAccountID);
    const isBillHidden = shouldHideBillReport(report?.type, isBetaEnabled(CONST.BETAS.NEW_DOT_BILL_PAY));
    const shouldShowNotFoundPage = isBillHidden || (!deleteTransactionNavigateBackUrl && (isInvalidReportPath || isReportMissingAfterLoad || isWorkspaceChatWithoutAccess));

    useEffect(() => {
        if (!shouldShowNotFoundPage) {
            return;
        }
        Log.info('[ReportScreen] Displaying NotFound Page', false, {
            isLoadingApp,
            isLoadingReportData,
            isOffline,
            isLoadingInitialReportActions,
            reportID,
            isOptimisticDelete,
            userLeavingStatus,
            reportIDFromPath: routeParams?.reportID,
            isPendingCreation,
            deleteTransactionNavigateBackUrl,
            isBillHidden,
        });
        logReceiptNotFound({
            screen: 'report',
            reportID: reportID ?? reportIDFromRoute,
            isOptimisticDelete,
            isPendingCreation,
            isLoadingApp,
            isOffline,
            hasDeleteTransactionNavigateBackUrl: !!deleteTransactionNavigateBackUrl,
            isInvalidReportPath,
            isBillHidden,
        });
    }, [
        shouldShowNotFoundPage,
        reportIDFromRoute,
        isInvalidReportPath,
        isPendingCreation,
        isLoadingApp,
        isLoadingReportData,
        isOffline,
        isLoadingInitialReportActions,
        reportID,
        isOptimisticDelete,
        userLeavingStatus,
        routeParams?.reportID,
        deleteTransactionNavigateBackUrl,
        isBillHidden,
    ]);

    if (shouldShowNotFoundPage) {
        return (
            <FullPageNotFoundView
                shouldShow
                subtitleKey="notFound.noAccess"
                subtitleStyle={[styles.textSupporting]}
                shouldShowBackButton={shouldUseNarrowLayout}
                onBackButtonPress={Navigation.goBack}
                shouldShowLink={false}
                shouldDisplaySearchRouter
            >
                {children}
            </FullPageNotFoundView>
        );
    }

    if (!deleteTransactionNavigateBackUrl && isReportTransactionThread(report)) {
        return <ReportNotFoundInnerGuard reportIDFromPath={routeParams?.reportID}>{children}</ReportNotFoundInnerGuard>;
    }

    return children;
}

type ReportNotFoundInnerGuardProps = {
    reportIDFromPath: string | undefined;
    children: ReactNode;
};

/**
 * Inner guard for transaction threads only. Subscribes to the expensive
 * parentReportMetadata and parentReportAction to detect deleted parent actions.
 */

function ReportNotFoundInnerGuard({reportIDFromPath, children}: ReportNotFoundInnerGuardProps) {
    const styles = useThemeStyles();
    const {shouldUseNarrowLayout} = useResponsiveLayout();
    const {isOffline} = useNetwork();

    const reportIDFromRoute = getNonEmptyStringOnyxID(reportIDFromPath);

    const [report] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT}${reportIDFromRoute}`);
    const [parentReportLoadingState] = useOnyx(`${ONYXKEYS.COLLECTION.RAM_ONLY_REPORT_LOADING_STATE}${report?.parentReportID}`);
    const parentReportAction = useParentReportAction(report);

    const {isParentActionMissingAfterLoad, isParentActionDeleted} = getParentReportActionDeletionStatus({
        parentReportID: report?.parentReportID,
        parentReportActionID: report?.parentReportActionID,
        parentReportAction,
        parentReportLoadingState,
        isOffline,
    });

    const shouldShowNotFoundPage = isParentActionDeleted || isParentActionMissingAfterLoad;

    useEffect(() => {
        if (!shouldShowNotFoundPage) {
            return;
        }
        Log.info('[ReportScreen] Displaying NotFound Page (deleted transaction thread)', false, {
            reportIDFromPath,
            isParentActionDeleted,
            isParentActionMissingAfterLoad,
        });
        logReceiptNotFound({screen: 'transactionThread', reportID: reportIDFromPath, isOffline, isParentActionDeleted, isParentActionMissingAfterLoad});
    }, [shouldShowNotFoundPage, reportIDFromPath, isParentActionDeleted, isParentActionMissingAfterLoad, isOffline]);

    return (
        <FullPageNotFoundView
            shouldShow={shouldShowNotFoundPage}
            subtitleKey="notFound.noAccess"
            subtitleStyle={[styles.textSupporting]}
            shouldShowBackButton={shouldUseNarrowLayout}
            onBackButtonPress={Navigation.goBack}
            shouldShowLink={false}
            shouldDisplaySearchRouter
        >
            {children}
        </FullPageNotFoundView>
    );
}

ReportNotFoundGuard.displayName = 'ReportNotFoundGuard';

export default ReportNotFoundGuard;
