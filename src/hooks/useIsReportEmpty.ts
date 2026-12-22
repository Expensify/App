import {getReportEmptiness} from '@libs/ReportAttributes/ReportEmptinessCache';

import useOnyxState from './useOnyxState';

/** Returns one report's `isEmpty` flag. The component re-renders only when it changes. */
function useIsReportEmpty(reportID: string | undefined) {
    return useOnyxState((state) => (reportID ? getReportEmptiness(state)[reportID] : undefined), {shouldUseLiveData: true});
}

export default useIsReportEmpty;
