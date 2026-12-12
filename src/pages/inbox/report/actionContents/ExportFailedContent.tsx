/** Shows the workspace export failure and gives assigned admins a way to retry. */
import Button from '@components/Button';
import FormHelpMessage from '@components/FormHelpMessage';
import RenderHTML from '@components/RenderHTML';
import ActionableItemButtons from '@components/ReportActionItem/ActionableItemButtons';

import useAccessibilityAnnouncement from '@hooks/useAccessibilityAnnouncement';
import useCurrentUserPersonalDetails from '@hooks/useCurrentUserPersonalDetails';
import useLocalize from '@hooks/useLocalize';
import useNetwork from '@hooks/useNetwork';
import useOnyx from '@hooks/useOnyx';
import useReportIsArchived from '@hooks/useReportIsArchived';

import {getExportLabelForConnection} from '@libs/AccountingUtils';
import getNonEmptyStringOnyxID from '@libs/getNonEmptyStringOnyxID';
import Navigation from '@libs/Navigation/Navigation';
import {canOpenWorkspaceConnections, getExportReadyIntegration} from '@libs/PolicyUtils';
import {getExportFailedMessage, getOriginalMessage} from '@libs/ReportActionsUtils';

import ReportActionItemBasicMessage from '@pages/inbox/report/ReportActionItemBasicMessage';

import {reExportFailedReports} from '@userActions/Report';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import ROUTES from '@src/ROUTES';
import type {ReportAction} from '@src/types/onyx';

import React, {useState} from 'react';
import {View} from 'react-native';
import Onyx from 'react-native-onyx';

type ExportFailedContentProps = {
    action: ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.EXPORT_FAILED>;
    policyID: string | undefined;

    /** The #admins room this action lives in, which the re-export loading state is keyed on */
    reportID: string | undefined;
};

function ExportFailedContent({action, policyID, reportID}: ExportFailedContentProps) {
    const {translate} = useLocalize();
    const {isOffline} = useNetwork();
    const {accountID, login} = useCurrentUserPersonalDetails();
    const [didSkipRetry, setDidSkipRetry] = useState(false);
    const isReportArchived = useReportIsArchived(reportID);
    const originalMessage = getOriginalMessage(action);
    const [exportSettings] = useOnyx(`${ONYXKEYS.COLLECTION.POLICY}${getNonEmptyStringOnyxID(originalMessage?.policyID || policyID)}`, {
        selector: (policy) => {
            const connectionName = getExportReadyIntegration(policy);
            return {
                accessibleConnectionsPolicyID: canOpenWorkspaceConnections(policy, login) ? policy?.id : undefined,
                exportDestination: connectionName ? {connectionName, label: getExportLabelForConnection(connectionName, policy)} : undefined,
            };
        },
    });
    const {accessibleConnectionsPolicyID, exportDestination} = exportSettings ?? {};
    const [retryState] = useOnyx(`${ONYXKEYS.COLLECTION.RAM_ONLY_REPORT_LOADING_STATE}${getNonEmptyStringOnyxID(reportID)}`, {
        selector: (loadingState) => loadingState?.exportRetryByActionID?.[action.reportActionID],
    });

    const message = getExportFailedMessage(translate, action, accessibleConnectionsPolicyID);
    const failedReportIDs = originalMessage?.failedReportIDs ?? [];
    const [oldestFailedReportID] = failedReportIDs;
    const canActOnFailure = !!reportID && !isReportArchived && !!originalMessage?.failedReportCount && originalMessage.actionableForAccountIDs?.includes(accountID);
    const isManualRetryOnly = originalMessage?.isManualRetryOnly ?? false;
    const canRetry = canActOnFailure && !isManualRetryOnly;
    const skippedRetryMessage = canRetry && didSkipRetry ? translate('report.actions.type.reportsAlreadyExporting') : undefined;
    useAccessibilityAnnouncement(skippedRetryMessage, !!skippedRetryMessage, {shouldAnnounceOnWeb: true, shouldAnnounceOnNative: true, politeness: 'polite'});
    const isRetryQueuedOffline = isOffline && !!retryState?.isLoading;

    const retryFailedExports = async () => {
        if (!canRetry || !exportDestination) {
            return;
        }
        const reportIDs = failedReportIDs.map(String);
        const actionKeys = reportIDs.map((failedReportID) => `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${failedReportID}` as const);
        const reportKeys = reportIDs.map((failedReportID) => `${ONYXKEYS.COLLECTION.REPORT}${failedReportID}` as const);
        const [cachedActions, cachedReports] = await Promise.all([
            // eslint-disable-next-line rulesdir/no-onyx-get-snapshot-key -- Retry reads actions for the alert's report IDs on press, without a Search snapshot subscription.
            Onyx.multiGet(actionKeys),
            // eslint-disable-next-line rulesdir/no-onyx-get-snapshot-key -- Retry reads pending flags for the alert's report IDs on press, without a Search snapshot subscription.
            Onyx.multiGet(reportKeys),
        ]);
        const reports = reportIDs.map((failedReportID, index) => ({
            reportID: failedReportID,
            reportActions: cachedActions.at(index),
            isExportPending: !!cachedReports.at(index)?.pendingFields?.export,
        }));
        const didQueueRetry = reExportFailedReports(reports, exportDestination.connectionName, reportID, action.reportActionID, exportDestination.label);
        setDidSkipRetry(!didQueueRetry);
    };

    return (
        <View>
            <ReportActionItemBasicMessage message="">
                <RenderHTML html={`<comment><muted-text>${message}</muted-text></comment>`} />
            </ReportActionItemBasicMessage>
            {!!canActOnFailure && isManualRetryOnly && !!oldestFailedReportID && (
                <ActionableItemButtons>
                    <Button
                        onPress={() => Navigation.navigate(ROUTES.REPORT_WITH_ID.getRoute(String(oldestFailedReportID)))}
                        sentryLabel={CONST.SENTRY_LABEL.REPORT.VIEW_FAILED_EXPORT_REPORT_BUTTON}
                    >
                        <Button.Text>{translate('iou.viewDetails')}</Button.Text>
                    </Button>
                </ActionableItemButtons>
            )}
            {!!canRetry && !!exportDestination && failedReportIDs.length > 0 && (
                <ActionableItemButtons>
                    <Button
                        isLoading={!isOffline && retryState?.isLoading}
                        isDisabled={isRetryQueuedOffline}
                        shouldShowLoadingImmediatelyOnPress
                        onPress={retryFailedExports}
                        sentryLabel={CONST.SENTRY_LABEL.REPORT.RE_EXPORT_FAILED_REPORTS_BUTTON}
                    >
                        <Button.Text>{translate(isRetryQueuedOffline ? 'report.actions.type.reExportQueued' : 'report.actions.type.reExportFailedReports')}</Button.Text>
                    </Button>
                </ActionableItemButtons>
            )}
            {!!skippedRetryMessage && (
                <FormHelpMessage
                    isError={false}
                    message={skippedRetryMessage}
                />
            )}
            {!!canRetry && !didSkipRetry && !!retryState?.hasError && <FormHelpMessage message={translate('common.genericErrorMessage')} />}
        </View>
    );
}

export default ExportFailedContent;
