/** Shows the workspace export failure and gives assigned admins a way to retry. */
import Button from '@components/Button';
import FormHelpMessage from '@components/FormHelpMessage';
import RenderHTML from '@components/RenderHTML';
import ActionableItemButtons from '@components/ReportActionItem/ActionableItemButtons';
import ValueSelectorModal from '@components/ValuePicker/ValueSelectorModal';

import useAccessibilityAnnouncement from '@hooks/useAccessibilityAnnouncement';
import useCurrentUserPersonalDetails from '@hooks/useCurrentUserPersonalDetails';
import useLocalize from '@hooks/useLocalize';
import useNetwork from '@hooks/useNetwork';
import useOnyx from '@hooks/useOnyx';
import useOnyxState from '@hooks/useOnyxState';
import useReportIsArchived from '@hooks/useReportIsArchived';

import {getExportLabelForConnection} from '@libs/AccountingUtils';
import getNonEmptyStringOnyxID from '@libs/getNonEmptyStringOnyxID';
import Navigation from '@libs/Navigation/Navigation';
import {canOpenWorkspaceConnections, getExportReadyIntegration} from '@libs/PolicyUtils';
import {getExportFailedMessage, getOriginalMessage} from '@libs/ReportActionsUtils';
import {getReportName} from '@libs/ReportNameUtils';

import ReportActionItemBasicMessage from '@pages/inbox/report/ReportActionItemBasicMessage';

import {close} from '@userActions/Modal';
import {openReport, reExportFailedReports} from '@userActions/Report';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import ROUTES from '@src/ROUTES';
import type {ReportAction} from '@src/types/onyx';

import {Str} from 'expensify-common';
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
    const [isFailedReportsPickerOpen, setIsFailedReportsPickerOpen] = useState(false);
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
    const canActOnFailure = !!reportID && !isReportArchived && !!originalMessage?.failedReportCount && originalMessage.actionableForAccountIDs?.includes(accountID);
    const isManualRetryOnly = originalMessage?.isManualRetryOnly ?? false;
    const canRetry = canActOnFailure && !isManualRetryOnly;
    const canViewFailedReports = !!canActOnFailure && isManualRetryOnly && failedReportIDs.length > 0;
    const isFailedReportsPickerVisible = canViewFailedReports && isFailedReportsPickerOpen;
    const reportIDLabel = translate('common.reportID');
    const failedReportOptions = useOnyxState((state) => {
        if (!isFailedReportsPickerVisible) {
            return [];
        }

        return failedReportIDs.map((failedReportID) => {
            const value = String(failedReportID);
            const reportName = Str.htmlDecode(getReportName(state[`${ONYXKEYS.COLLECTION.REPORT}${value}`] ?? undefined));
            const reportIDText = `${reportIDLabel} ${value}`;
            return {
                value,
                label: reportName ? `${reportName} (${reportIDText})` : reportIDText,
                shouldHideSelectionButton: true,
            };
        });
    });
    const skippedRetryMessage = canRetry && didSkipRetry ? translate('report.actions.type.reportsAlreadyExporting') : undefined;
    useAccessibilityAnnouncement(skippedRetryMessage, !!skippedRetryMessage, {shouldAnnounceOnWeb: true, shouldAnnounceOnNative: true, politeness: 'polite'});
    const isRetryQueuedOffline = isOffline && !!retryState?.isLoading;

    const showFailedReports = async () => {
        setIsFailedReportsPickerOpen(true);
        if (isOffline) {
            return;
        }

        const reportKeys = failedReportIDs.map((failedReportID) => `${ONYXKEYS.COLLECTION.REPORT}${failedReportID}` as const);
        // eslint-disable-next-line rulesdir/no-onyx-get-snapshot-key -- The admins-room picker does not use Search snapshots; this press checks which report names need loading.
        const cachedReports = await Onyx.multiGet(reportKeys);
        for (const [index, failedReportID] of failedReportIDs.entries()) {
            if (cachedReports.at(index)?.reportName) {
                continue;
            }

            openReport({
                reportID: String(failedReportID),
                currentUserAccountID: accountID,
                currentUserLogin: login,
                // Loading picker names must not start guided onboarding or change unread markers.
                introSelected: undefined,
                conciergeChat: undefined,
                hasReportActions: undefined,
                shouldMarkAsRead: false,
                shouldKeepManualUnreadMarker: true,
            });
        }
    };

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
            {canViewFailedReports && (
                <ActionableItemButtons>
                    <Button
                        onPress={showFailedReports}
                        sentryLabel={CONST.SENTRY_LABEL.REPORT.VIEW_FAILED_EXPORT_REPORTS_BUTTON}
                    >
                        <Button.Text>{translate('bulkAction.viewFailedReports')}</Button.Text>
                    </Button>
                </ActionableItemButtons>
            )}
            {(canViewFailedReports || isFailedReportsPickerOpen) && (
                <ValueSelectorModal
                    label={translate('common.reports')}
                    items={failedReportOptions}
                    isVisible={isFailedReportsPickerVisible}
                    onClose={() => setIsFailedReportsPickerOpen(false)}
                    onItemSelected={({value}) => {
                        if (!value) {
                            return;
                        }
                        close(() => Navigation.navigate(ROUTES.REPORT_WITH_ID.getRoute(value)));
                    }}
                />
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
