import {selectReportStatus} from '@libs/selectReportAttributeValues';

import {useReportRelationships} from './useReportRelationshipIndexes';

/** Returns the action badge and RBR/GBR status of one report, re-rendering only when one of them changes. */
function useReportStatus(reportID: string | undefined) {
    return useReportRelationships((getIndex, state) => {
        const status = selectReportStatus(state, reportID, getIndex);
        if (!status) {
            return undefined;
        }
        return {
            actionBadge: status.actionBadge,
            actionTargetReportActionID: status.actionTargetReportActionID,
            brickRoadStatus: status.brickRoadStatus,
        };
    });
}

export default useReportStatus;
