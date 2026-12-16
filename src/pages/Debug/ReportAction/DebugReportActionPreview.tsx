import ScrollView from '@components/ScrollView';

import useOnyx from '@hooks/useOnyx';
import useReportsParentHierarchy from '@hooks/useReportsParentHierarchy';

import getNonEmptyStringOnyxID from '@libs/getNonEmptyStringOnyxID';

import ReportActionItem from '@pages/inbox/report/ReportActionItem';

import ONYXKEYS from '@src/ONYXKEYS';
import type {ReportAction} from '@src/types/onyx';

import type {OnyxEntry} from 'react-native-onyx';

import React from 'react';

type DebugReportActionPreviewProps = {
    /** The report action to be previewed. */
    reportAction: OnyxEntry<ReportAction>;

    /** The report id to be previewed. */
    reportID: string;
};

function DebugReportActionPreview({reportAction, reportID}: DebugReportActionPreviewProps) {
    const [report] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT}${reportID}`);
    const [transactionThreadReport] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT}${reportAction?.childReportID}`);
    const [chatReport] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT}${getNonEmptyStringOnyxID(report?.chatReportID)}`);
    const reportsParentHierarchy = useReportsParentHierarchy(reportID);

    return (
        <ScrollView>
            {!!reportAction && (
                <ReportActionItem
                    action={reportAction}
                    transactionThreadReport={transactionThreadReport}
                    chatReport={chatReport}
                    report={report}
                    parentReportAction={undefined}
                    displayAsGroup={false}
                    shouldDisplayNewMarker={false}
                    isFirstVisibleReportAction={false}
                    shouldDisplayContextMenu={false}
                    reportsParentHierarchy={reportsParentHierarchy}
                />
            )}
        </ScrollView>
    );
}

export default DebugReportActionPreview;
