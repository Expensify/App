import Button from '@components/Button';

import useLocalize from '@hooks/useLocalize';
import useOnyx from '@hooks/useOnyx';
import usePaginatedReportActions from '@hooks/usePaginatedReportActions';

import {getAccountingIntegrationDisplayName} from '@libs/AccountingUtils';
import getNonEmptyStringOnyxID from '@libs/getNonEmptyStringOnyxID';
import {getValidConnectedIntegration} from '@libs/PolicyUtils';
import {getFilteredReportActionsForReportView} from '@libs/ReportActionsUtils';
import {isExported as isExportedUtils} from '@libs/ReportUtils';

import {exportToIntegration} from '@userActions/Report';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';

import React from 'react';

type ExportPrimaryActionProps = {
    reportID: string | undefined;
    onExportModalOpen: () => void;
    /** Disables the Export button, e.g. while expenses are selected */
    isDisabled?: boolean;
};

function ExportPrimaryAction({reportID, onExportModalOpen, isDisabled}: ExportPrimaryActionProps) {
    const {translate} = useLocalize();
    const [moneyRequestReport] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT}${reportID}`);
    const [policy] = useOnyx(`${ONYXKEYS.COLLECTION.POLICY}${getNonEmptyStringOnyxID(moneyRequestReport?.policyID)}`);
    const connectedIntegration = getValidConnectedIntegration(policy);
    const connectionNameFriendly = connectedIntegration ? getAccountingIntegrationDisplayName(policy, connectedIntegration, translate) : undefined;

    const {reportActions: unfilteredReportActions} = usePaginatedReportActions(moneyRequestReport?.reportID);
    const reportActions = getFilteredReportActionsForReportView(unfilteredReportActions);
    const isExported = isExportedUtils(reportActions, moneyRequestReport);

    return (
        <Button
            sentryLabel={CONST.SENTRY_LABEL.REPORT.MONEY_REPORT_HEADER_PRIMARY_ACTION.EXPORT}
            variant={CONST.BUTTON_VARIANT.SUCCESS}
            isDisabled={isDisabled}
            // A report that was exported before only opens the dialog about exporting again, so there is no slow work to show a spinner for
            shouldShowLoadingImmediatelyOnPress={!isExported}
            onPress={() => {
                if (!connectedIntegration || !moneyRequestReport) {
                    return;
                }
                if (isExported) {
                    onExportModalOpen();
                    return;
                }
                exportToIntegration(moneyRequestReport.reportID, connectedIntegration, policy);
            }}
        >
            <Button.Text>
                {translate('workspace.common.exportIntegrationSelected', {
                    // connectedIntegration is guaranteed non-null when EXPORT_TO_ACCOUNTING is the primary action
                    // eslint-disable-next-line @typescript-eslint/no-non-null-assertion
                    connectionName: connectedIntegration!,
                    connectionNameFriendly,
                })}
            </Button.Text>
        </Button>
    );
}

export default ExportPrimaryAction;
