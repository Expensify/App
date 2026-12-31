import {useReportAttributesSelector} from './useReportAttributes';

/** Returns the action badge and RBR/GBR status of one report, re-rendering only when one of them changes. */
function useReportStatus(reportID: string | undefined) {
    return useReportAttributesSelector((attributes) => {
        const reportAttributes = reportID ? attributes.reports[reportID] : undefined;
        if (!reportAttributes) {
            return undefined;
        }
        return {
            actionBadge: reportAttributes.actionBadge,
            actionTargetReportActionID: reportAttributes.actionTargetReportActionID,
            brickRoadStatus: reportAttributes.brickRoadStatus,
        };
    });
}

export default useReportStatus;
