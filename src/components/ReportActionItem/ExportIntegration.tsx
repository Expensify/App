import useLocalize from '@hooks/useLocalize';
import useOnyx from '@hooks/useOnyx';

import getNonEmptyStringOnyxID from '@libs/getNonEmptyStringOnyxID';
import {getExportIntegrationMessageHTML, getOriginalMessage, hasReasoning} from '@libs/ReportActionsUtils';

import ReportActionItemMessageWithExplain from '@pages/inbox/report/ReportActionItemMessageWithExplain';

import type CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {Report, ReportAction} from '@src/types/onyx';

import type {OnyxEntry} from 'react-native-onyx';

import React from 'react';

type ExportIntegrationProps = {
    action: OnyxEntry<ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.EXPORTED_TO_INTEGRATION>>;

    /** Original report from which the given reportAction is first created */
    originalReport: OnyxEntry<Report>;
};

function ExportIntegration({action, originalReport}: ExportIntegrationProps) {
    const {translate} = useLocalize();
    const [childReport] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT}${getNonEmptyStringOnyxID(action?.childReportID)}`);

    // Omit the period inside the expense link when AskToExplain, which supplies it, follows.
    const message = getExportIntegrationMessageHTML(translate, action, getOriginalMessage(action)?.label, hasReasoning(action), originalReport);

    return (
        <ReportActionItemMessageWithExplain
            message={message}
            action={action}
            childReport={childReport}
            originalReport={originalReport}
        />
    );
}

export default ExportIntegration;
