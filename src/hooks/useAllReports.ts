import {useSearchResultsContext} from '@components/Search/SearchContext';

import ONYXKEYS from '@src/ONYXKEYS';
import type {Report} from '@src/types/onyx';

import type {OnyxCollection, OnyxEntry} from 'react-native-onyx';

import useOnyx from './useOnyx';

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

    const reportKeys = Object.keys(data).filter((key): key is `${typeof ONYXKEYS.COLLECTION.REPORT}${string}` => key.startsWith(ONYXKEYS.COLLECTION.REPORT));
    if (reportKeys.length === 0) {
        return allReportsCollection;
    }

    const searchReports: Record<string, OnyxEntry<Report>> = {};
    for (const key of reportKeys) {
        const value = data[key];
        if (value) {
            searchReports[key] = value;
        }
    }

    return {...searchReports, ...allReportsCollection};
}

export default useAllReports;
