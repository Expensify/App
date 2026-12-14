import {selectIsEmptyReport, selectReportDetails} from '@libs/selectReportAttributeValues';

import useOnyxValue from './useOnyxValue';

function useReportDetails(reportID: string | undefined) {
    return useOnyxValue((state) => selectReportDetails(state, reportID));
}

/** Returns one report's `isEmpty` flag. The component re-renders only when it changes. */
function useDerivedIsEmptyReport(reportID: string | undefined): boolean | undefined {
    return useOnyxValue((state) => selectIsEmptyReport(state, reportID));
}

export default useReportDetails;
export {useDerivedIsEmptyReport};
