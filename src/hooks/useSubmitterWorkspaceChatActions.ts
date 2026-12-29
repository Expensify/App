import {isThread} from '@libs/ReportTypeAndStatus';
import {isPolicyExpenseChat} from '@libs/ReportUtils';

import ONYXKEYS from '@src/ONYXKEYS';
import type {ReportActions} from '@src/types/onyx';

import type {OnyxCollection} from 'react-native-onyx';

import useOnyx from './useOnyx';

/** Report actions of the submitter's workspace chats, keyed like the REPORT_ACTIONS collection. Empty when `submitterAccountID` is undefined. */
function useSubmitterWorkspaceChatActions(submitterAccountID: number | undefined): OnyxCollection<ReportActions> {
    const [submitterWorkspaceChatIDs] = useOnyx(ONYXKEYS.COLLECTION.REPORT, {
        selector: (reports) => {
            if (submitterAccountID === undefined) {
                return undefined;
            }
            const reportIDs: string[] = [];
            for (const report of Object.values(reports ?? {})) {
                if (report?.reportID && report.ownerAccountID === submitterAccountID && isPolicyExpenseChat(report) && !isThread(report)) {
                    reportIDs.push(report.reportID);
                }
            }
            return reportIDs;
        },
    });
    const [submitterWorkspaceChatActions] = useOnyx(ONYXKEYS.COLLECTION.REPORT_ACTIONS, {
        selector: (allReportActions) => {
            const reportActions: OnyxCollection<ReportActions> = {};
            for (const reportID of submitterWorkspaceChatIDs ?? []) {
                const key = `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${reportID}` as const;
                const actions = allReportActions?.[key];
                if (actions) {
                    reportActions[key] = actions;
                }
            }
            return reportActions;
        },
    });

    return submitterWorkspaceChatActions;
}

export default useSubmitterWorkspaceChatActions;
