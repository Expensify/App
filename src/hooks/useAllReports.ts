import {useSearchResultsContext} from '@components/Search/SearchContext';

import ONYXKEYS from '@src/ONYXKEYS';
import type {Report} from '@src/types/onyx';

import type {OnyxCollection, OnyxEntry} from 'react-native-onyx';

import useOnyx from './useOnyx';

function isReport(value: unknown): value is Report {
    return typeof value === 'object' && value !== null && 'reportID' in value && typeof value.reportID === 'string';
}

/**
 * Returns all reports, extended with the reports of the current search results when there are any.
 * Spend results aren't merged into Onyx, so a report that only the snapshot has would otherwise look missing. Live reports win.
 */
function useAllReports(): OnyxCollection<Report> {
    const {currentSearchResults} = useSearchResultsContext();
    const [allReportsCollection] = useOnyx(ONYXKEYS.COLLECTION.REPORT);

    const data = currentSearchResults?.data;
    if (!data) {
        return allReportsCollection;
    }

    const searchReports: Record<string, OnyxEntry<Report>> = {};
    for (const [key, value] of Object.entries(data)) {
        // Keys such as `reportActions` and `reportNameValuePairs` share the `report` prefix, so only real report entries are kept
        if (isReport(value) && key === `${ONYXKEYS.COLLECTION.REPORT}${value.reportID}`) {
            searchReports[key] = value;
        }
    }

    return {...searchReports, ...allReportsCollection};
}

export default useAllReports;
