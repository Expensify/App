import {getWorkspaceChats} from '@libs/ReportUtils';

import ONYXKEYS from '@src/ONYXKEYS';
import type {ReportActions} from '@src/types/onyx';

import type {OnyxCollection} from 'react-native-onyx';

import useOnyx from './useOnyx';

/** Report actions of the workspace chats the given members own on the policy, keyed like the REPORT_ACTIONS collection. */
function useWorkspaceChatsReportActions(policyID: string | undefined, accountIDs: number[]): OnyxCollection<ReportActions> {
    const [workspaceChatIDs] = useOnyx(ONYXKEYS.COLLECTION.REPORT, {
        selector: (reports) => {
            const reportIDs: string[] = [];
            for (const report of getWorkspaceChats(policyID, accountIDs, reports)) {
                if (report?.reportID) {
                    reportIDs.push(report.reportID);
                }
            }
            return reportIDs;
        },
    });
    const [workspaceChatsReportActions] = useOnyx(ONYXKEYS.COLLECTION.REPORT_ACTIONS, {
        selector: (allReportActions) => {
            const reportActions: OnyxCollection<ReportActions> = {};
            for (const reportID of workspaceChatIDs ?? []) {
                const key = `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${reportID}` as const;
                const actions = allReportActions?.[key];
                if (actions) {
                    reportActions[key] = actions;
                }
            }
            return reportActions;
        },
    });

    return workspaceChatsReportActions;
}

export default useWorkspaceChatsReportActions;
