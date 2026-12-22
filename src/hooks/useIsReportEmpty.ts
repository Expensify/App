import {reportIsEmptySelector} from '@selectors/ReportAttributes';

import {useReportAttributesSelector} from './useReportAttributes';

/** Returns one report's `isEmpty` flag. The component re-renders only when it changes. */
function useIsReportEmpty(reportID: string | undefined) {
    return useReportAttributesSelector((attributes) => reportIsEmptySelector(attributes, reportID));
}

export default useIsReportEmpty;
