import shouldOpenOnAdminRoom from '@libs/Navigation/helpers/shouldOpenOnAdminRoom';
import {findLastAccessedReport} from '@libs/ReportUtils';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {ReportNameValuePairs} from '@src/types/onyx';

import type {OnyxCollection} from 'react-native-onyx';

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

// Returns nothing for any input, so the pairs output never changes and pairs writes don't re-render the caller
const skipReportNameValuePairsSelector = (): OnyxCollection<ReportNameValuePairs> => undefined;

// Resolves the last accessed report for navigation fallbacks from a view-scoped subscription.
function useFindLastAccessedReport({openOnAdminRoom, enabled = true}: UseFindLastAccessedReportOptions = {}) {
    const {isBetaEnabled} = usePermissions();
    const ignoreDomainRooms = !isBetaEnabled(CONST.BETAS.DEFAULT_ROOMS);
    const shouldPreferAdminRoom = openOnAdminRoom ?? shouldOpenOnAdminRoom();
    const guideAccountIDs = useGuideAccountIDs();
    const isAnonymousUser = useIsAnonymousUser();
    const excludedConciergeReportID = useConciergePageReportID();
    // A disabled lookup never reads the pairs, so it skips them instead of re-rendering on every report's pairs write
    const [reportNameValuePairs] = useOnyx(ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS, {selector: enabled ? undefined : skipReportNameValuePairsSelector});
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
