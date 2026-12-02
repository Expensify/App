/** Fetches live split dependencies before the shared report/action guard can classify them as missing. */
import FullPageOfflineBlockingView from '@components/BlockingViews/FullPageOfflineBlockingView';
import FullscreenLoadingIndicator from '@components/FullscreenLoadingIndicator';

import {useIsAppLoadPending, useIsReportLoadPending} from '@hooks/useInFlightRequests';
import useNetwork from '@hooks/useNetwork';
import useOnyx from '@hooks/useOnyx';
import useOpenReport from '@hooks/useOpenReport';

import getNonEmptyStringOnyxID from '@libs/getNonEmptyStringOnyxID';
import {rand64} from '@libs/NumberUtils';
import {getOriginalMessage, isMoneyRequestAction} from '@libs/ReportActionsUtils';

import NotFoundPage from '@pages/ErrorPage/NotFoundPage';

import ONYXKEYS from '@src/ONYXKEYS';
import type ChildrenProps from '@src/types/utils/ChildrenProps';

import React, {useEffect, useRef, useState} from 'react';

type SplitReportDataGuardProps = ChildrenProps & {
    reportID: string;
    reportActionID: string;
};

type MissingSplitReportDataProps = {
    reportID: string;
    reportActionID: string;
    hasReportActions: boolean;
};

function MissingSplitReportData({reportID, reportActionID, hasReportActions}: MissingSplitReportDataProps) {
    const [recoveryID] = useState(() => rand64());
    const hasRequested = useRef(false);
    const [recoveryResult] = useOnyx(`${ONYXKEYS.COLLECTION.RAM_ONLY_REPORT_LOADING_STATE}${reportID}`, {
        selector: (state) => state?.splitDetailsRecoveryResults?.[recoveryID],
    });
    const isAppLoadPending = useIsAppLoadPending();
    const isReportLoadPending = useIsReportLoadPending(reportID);
    const {isOffline} = useNetwork();
    const openReport = useOpenReport();

    useEffect(() => {
        if (isOffline || isAppLoadPending || isReportLoadPending || hasRequested.current) {
            return;
        }
        hasRequested.current = true;
        openReport({
            reportID,
            reportActionID,
            hasReportActions,
            shouldMarkAsRead: false,
            shouldKeepManualUnreadMarker: true,
            splitDetailsRecoveryID: recoveryID,
        });
    }, [isOffline, isAppLoadPending, isReportLoadPending, reportID, reportActionID, hasReportActions, openReport, recoveryID]);

    return (
        <FullPageOfflineBlockingView>
            {recoveryResult && !isAppLoadPending && !isReportLoadPending ? <NotFoundPage /> : <FullscreenLoadingIndicator shouldUseGoBackButton />}
        </FullPageOfflineBlockingView>
    );
}

function SplitReportDataGuard({reportID, reportActionID, children}: SplitReportDataGuardProps) {
    const [hasReport] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT}${reportID}`, {selector: (report) => !!report?.reportID});
    const [actionData] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${reportID}`, {
        selector: (actions) => {
            const action = actions?.[reportActionID];
            return {
                hasReportActions: !!actions,
                hasAction: !!action?.reportActionID,
                transactionID: action && isMoneyRequestAction(action) ? getOriginalMessage(action)?.IOUTransactionID : undefined,
            };
        },
    });
    const [hasTransaction] = useOnyx(`${ONYXKEYS.COLLECTION.TRANSACTION}${getNonEmptyStringOnyxID(actionData?.transactionID)}`, {
        selector: (transaction) => !!transaction?.transactionID,
    });

    if (hasReport && actionData?.hasAction && hasTransaction) {
        return children;
    }

    return (
        <MissingSplitReportData
            key={`${reportID}-${reportActionID}`}
            reportID={reportID}
            reportActionID={reportActionID}
            hasReportActions={actionData?.hasReportActions ?? false}
        />
    );
}

export default SplitReportDataGuard;
