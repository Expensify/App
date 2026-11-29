/** Shows the workspace export failure and lets its assigned admins retry. */
import Button from '@components/Button';
import RenderHTML from '@components/RenderHTML';
import ActionableItemButtons from '@components/ReportActionItem/ActionableItemButtons';

import useCurrentUserPersonalDetails from '@hooks/useCurrentUserPersonalDetails';
import useLocalize from '@hooks/useLocalize';
import useOnyx from '@hooks/useOnyx';
import useReportIsArchived from '@hooks/useReportIsArchived';

import getNonEmptyStringOnyxID from '@libs/getNonEmptyStringOnyxID';
import {getExportReadyIntegration} from '@libs/PolicyUtils';
import {getExportFailedMessage, getOriginalMessage} from '@libs/ReportActionsUtils';

import ReportActionItemBasicMessage from '@pages/inbox/report/ReportActionItemBasicMessage';

import {reExportFailedReports} from '@userActions/Report';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import {isActionLoadingSelector} from '@src/selectors/ReportMetaData';
import type {ReportAction} from '@src/types/onyx';

import React from 'react';
import {View} from 'react-native';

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
    const [connectedIntegration] = useOnyx(`${ONYXKEYS.COLLECTION.POLICY}${getNonEmptyStringOnyxID(originalMessage?.policyID ?? policyID)}`, {selector: getExportReadyIntegration});
    const [isActionLoading] = useOnyx(`${ONYXKEYS.COLLECTION.RAM_ONLY_REPORT_LOADING_STATE}${getNonEmptyStringOnyxID(reportID)}`, {selector: isActionLoadingSelector});

    const message = getExportFailedMessage(translate, action, policyID);
    const failedReportIDs = originalMessage?.failedReportIDs ?? [];
    const canRetry = !!reportID && !isReportArchived && !!originalMessage?.failedReportCount && originalMessage.actionableForAccountIDs?.includes(accountID);

    return (
        <View>
            <ReportActionItemBasicMessage message="">
                <RenderHTML html={`<comment><muted-text>${message}</muted-text></comment>`} />
            </ReportActionItemBasicMessage>
            {!!canRetry && !!connectedIntegration && failedReportIDs.length > 0 && (
                <ActionableItemButtons>
                    <Button
                        isLoading={isActionLoading}
                        onPress={() => reExportFailedReports(failedReportIDs.map(String), connectedIntegration, reportID)}
                        sentryLabel={CONST.SENTRY_LABEL.REPORT.RE_EXPORT_FAILED_REPORTS_BUTTON}
                    >
                        <Button.Text>{translate('report.actions.type.reExportFailedReports')}</Button.Text>
                    </Button>
                </ActionableItemButtons>
            )}
        </View>
    );
}

export default ExportFailedContent;
