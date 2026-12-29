import shouldOpenOnAdminRoom from '@libs/Navigation/helpers/shouldOpenOnAdminRoom';
import {findLastAccessedReport} from '@libs/ReportUtils';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';

import useConciergePageReportID from './useConciergePageReportID';
import useGuideAccountIDs from './useGuideAccountIDs';
import useIsAnonymousUser from './useIsAnonymousUser';
import useOnyx from './useOnyx';
import usePermissions from './usePermissions';

type UseFindLastAccessedReportOptions = {
    // Prefer the policy admins room when one exists. Defaults to the openOnAdminRoom URL param.
    openOnAdminRoom?: boolean;
    // When false, skip the lookup and return undefined without scanning reports.
    enabled?: boolean;
};

// Resolves the last accessed report for navigation fallbacks from a view-scoped subscription.
function useFindLastAccessedReport({openOnAdminRoom, enabled = true}: UseFindLastAccessedReportOptions = {}) {
    const {isBetaEnabled} = usePermissions();
    const ignoreDomainRooms = !isBetaEnabled(CONST.BETAS.DEFAULT_ROOMS);
    const shouldPreferAdminRoom = openOnAdminRoom ?? shouldOpenOnAdminRoom();
    const guideAccountIDs = useGuideAccountIDs();
    const isAnonymousUser = useIsAnonymousUser();
    const excludedConciergeReportID = useConciergePageReportID();
    const [reportNameValuePairs] = useOnyx(ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS);
    const [lastAccessedReportID] = useOnyx(ONYXKEYS.COLLECTION.REPORT, {
        selector: (reports) => {
            if (!enabled) {
                return undefined;
            }
            return findLastAccessedReport(ignoreDomainRooms, guideAccountIDs, isAnonymousUser, shouldPreferAdminRoom, undefined, reportNameValuePairs, reports, excludedConciergeReportID)
                ?.reportID;
        },
    });
    return {lastAccessedReportID};
}

export default useFindLastAccessedReport;
