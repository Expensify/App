import {reportIsEmptySelector} from '@selectors/ReportAttributes';

import {useReportAttributesSelector} from './useReportAttributes';

/** Returns one report's `isEmpty` flag. The component re-renders only when it changes. */
function useIsReportEmpty(reportID: string | undefined) {
    return useReportAttributesSelector((attributes) => reportIsEmptySelector(attributes, reportID));
}

// eslint-disable-next-line import/prefer-default-export -- callers import this hook by name, the file is named after the report part it reads
export {useIsReportEmpty};
