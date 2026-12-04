/** Shows the workspace export failure and lets its assigned admins retry. */
import Button from '@components/Button';
import FormHelpMessage from '@components/FormHelpMessage';
import RenderHTML from '@components/RenderHTML';
import ActionableItemButtons from '@components/ReportActionItem/ActionableItemButtons';

import useCurrentUserPersonalDetails from '@hooks/useCurrentUserPersonalDetails';
import useLocalize from '@hooks/useLocalize';
import useOnyx from '@hooks/useOnyx';
import useReportIsArchived from '@hooks/useReportIsArchived';

import {getExportLabelForConnection} from '@libs/AccountingUtils';
import getNonEmptyStringOnyxID from '@libs/getNonEmptyStringOnyxID';
import {getExportReadyIntegration} from '@libs/PolicyUtils';
import {getExportFailedMessage, getOriginalMessage} from '@libs/ReportActionsUtils';

import ReportActionItemBasicMessage from '@pages/inbox/report/ReportActionItemBasicMessage';

import {reExportFailedReports} from '@userActions/Report';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {ReportAction} from '@src/types/onyx';

import React from 'react';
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
    const {accountID} = useCurrentUserPersonalDetails();
    const isReportArchived = useReportIsArchived(reportID);
    const originalMessage = getOriginalMessage(action);
    const [exportDestination] = useOnyx(`${ONYXKEYS.COLLECTION.POLICY}${getNonEmptyStringOnyxID(originalMessage?.policyID ?? policyID)}`, {
        selector: (policy) => {
            const connectionName = getExportReadyIntegration(policy);
            return connectionName ? {connectionName, label: getExportLabelForConnection(connectionName, policy)} : undefined;
        },
    });
    const [retryState] = useOnyx(`${ONYXKEYS.COLLECTION.RAM_ONLY_REPORT_LOADING_STATE}${getNonEmptyStringOnyxID(reportID)}`, {
        selector: (loadingState) => loadingState?.exportRetryByActionID?.[action.reportActionID],
    });

    const message = getExportFailedMessage(translate, action, policyID);
    const failedReportIDs = originalMessage?.failedReportIDs ?? [];
    const canRetry = !!reportID && !isReportArchived && !!originalMessage?.failedReportCount && originalMessage.actionableForAccountIDs?.includes(accountID);

    const retryFailedExports = async () => {
        if (!canRetry || !exportDestination) {
            return;
        }
        const reportIDs = failedReportIDs.map(String);
        const actionKeys = reportIDs.map((failedReportID) => `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${failedReportID}` as const);
        const reportKeys = reportIDs.map((failedReportID) => `${ONYXKEYS.COLLECTION.REPORT}${failedReportID}` as const);
        const [cachedActions, cachedReports] = await Promise.all([
            // eslint-disable-next-line rulesdir/no-onyx-get-snapshot-key -- The alert can list reports outside Search results, and locally queued exports appear only in live report actions.
            Onyx.multiGet(actionKeys),
            // eslint-disable-next-line rulesdir/no-onyx-get-snapshot-key -- Search snapshots can omit reports in the alert or miss pending exports started after the snapshot was taken.
            Onyx.multiGet(reportKeys),
        ]);
        const reports = reportIDs.map((failedReportID, index) => ({
            reportID: failedReportID,
            reportActions: cachedActions.at(index),
            isExportPending: !!cachedReports.at(index)?.pendingFields?.export,
        }));
        reExportFailedReports(reports, exportDestination.connectionName, reportID, action.reportActionID, exportDestination.label);
    };

    return (
        <View>
            <ReportActionItemBasicMessage message="">
                <RenderHTML html={`<comment><muted-text>${message}</muted-text></comment>`} />
            </ReportActionItemBasicMessage>
            {!!canRetry && !!exportDestination && failedReportIDs.length > 0 && (
                <ActionableItemButtons>
                    <Button
                        isLoading={retryState?.isLoading}
                        shouldShowLoadingImmediatelyOnPress
                        onPress={retryFailedExports}
                        sentryLabel={CONST.SENTRY_LABEL.REPORT.RE_EXPORT_FAILED_REPORTS_BUTTON}
                    >
                        <Button.Text>{translate('report.actions.type.reExportFailedReports')}</Button.Text>
                    </Button>
                </ActionableItemButtons>
            )}
            {!!canRetry && !!retryState?.hasError && <FormHelpMessage message={translate('common.genericErrorMessage')} />}
        </View>
    );
}

export default ExportFailedContent;
