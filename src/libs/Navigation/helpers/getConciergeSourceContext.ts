/** Tells Concierge what the user was looking at when they pressed the help button, so it can answer about that report or workspace. */
import Navigation from '@libs/Navigation/Navigation';
import navigationRef from '@libs/Navigation/navigationRef';

import getFocusedWorkspacePolicyID from './getFocusedWorkspacePolicyID';

type ConciergeSourceContext = {
    /** The report on screen, if any */
    sourceReportID?: string;

    sourcePolicyID?: string;
};

function getConciergeSourceContext(conciergeReportID: string | undefined): ConciergeSourceContext {
    const sourcePolicyID = getFocusedWorkspacePolicyID(navigationRef.getRootState());
    if (sourcePolicyID) {
        return {sourcePolicyID};
    }
    const sourceReportID = Navigation.getFocusedReportId();
    return sourceReportID && sourceReportID !== conciergeReportID ? {sourceReportID} : {};
}

export default getConciergeSourceContext;
export type {ConciergeSourceContext};
