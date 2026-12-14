import CONST from '@src/CONST';
import type {Policy, Report} from '@src/types/onyx';
import type {ReportAttributes} from '@src/types/onyx/DerivedValues';

import type {OnyxEntry} from 'react-native-onyx';

import type SidebarUtils from './SidebarUtils';

import {isPolicyAdmin, isPolicyExpenseChat, isSupportTicket} from './ReportUtils';

type ReportStatus = Pick<ReportAttributes, 'brickRoadStatus' | 'requiresAttention' | 'actionBadge' | 'actionTargetReportActionID' | 'needsParentChatErrorPropagation'>;

type ResolveReportStatusParams = {
    report: Report;
    chatReport: OnyxEntry<Report>;
    chatPolicy: OnyxEntry<Policy>;
    reasonAndReportAction: ReturnType<typeof SidebarUtils.getReasonAndReportActionThatHasRedBrickRoad>;
    requiresAttention: boolean;
    actionGreenBadge: ReportAttributes['actionBadge'];
    actionGreenTargetReportActionID: string | undefined;
};

function resolveReportStatus({
    report,
    chatReport,
    chatPolicy,
    reasonAndReportAction,
    requiresAttention,
    actionGreenBadge,
    actionGreenTargetReportActionID,
}: ResolveReportStatusParams): ReportStatus {
    const willShowGreenSubmit = requiresAttention && actionGreenBadge === CONST.REPORT.ACTION_BADGE.SUBMIT;
    const needsParentChatErrorPropagation = !!reasonAndReportAction && !isSupportTicket(report) && !willShowGreenSubmit;
    // An accessible workspace chat shows the child's Fix badge, so the child doesn't show a duplicate.
    const showErrorOnChild = needsParentChatErrorPropagation && !(chatReport && isPolicyExpenseChat(chatReport) && (chatReport.isOwnPolicyExpenseChat || isPolicyAdmin(chatPolicy)));
    if (showErrorOnChild) {
        return {
            brickRoadStatus: CONST.BRICK_ROAD_INDICATOR_STATUS.ERROR,
            actionBadge: CONST.REPORT.ACTION_BADGE.FIX,
            actionTargetReportActionID: reasonAndReportAction?.reportAction?.reportActionID,
            requiresAttention,
            needsParentChatErrorPropagation,
        };
    }

    return {
        brickRoadStatus: requiresAttention ? CONST.BRICK_ROAD_INDICATOR_STATUS.INFO : undefined,
        actionBadge: requiresAttention ? actionGreenBadge : undefined,
        actionTargetReportActionID: requiresAttention ? actionGreenTargetReportActionID : undefined,
        requiresAttention,
        needsParentChatErrorPropagation,
    };
}

export default resolveReportStatus;
export type {ReportStatus};
