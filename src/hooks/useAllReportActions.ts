import {useSearchResultsContext} from '@components/Search/SearchContext';

import ONYXKEYS from '@src/ONYXKEYS';
import type {ReportActions} from '@src/types/onyx';

import type {OnyxCollection, OnyxEntry} from 'react-native-onyx';

import useOnyx from './useOnyx';

/**
 * Returns all report actions, extended with the report actions of the current search results when there are any.
 * Spend results aren't merged into Onyx, so actions that only the snapshot has would otherwise look missing.
 * Actions are merged per report with live entries winning on conflict.
 */
function useAllReportActions(): OnyxCollection<ReportActions> {
    const {currentSearchResults} = useSearchResultsContext();
    const [liveReportActions] = useOnyx(ONYXKEYS.COLLECTION.REPORT_ACTIONS);

    const searchResultsData = currentSearchResults?.data;
    if (!searchResultsData) {
        return liveReportActions;
    }

    const reportActionKeys = Object.keys(searchResultsData).filter((key): key is `${typeof ONYXKEYS.COLLECTION.REPORT_ACTIONS}${string}` =>
        key.startsWith(ONYXKEYS.COLLECTION.REPORT_ACTIONS),
    );
    if (reportActionKeys.length === 0) {
        return liveReportActions;
    }

    const merged: Record<string, OnyxEntry<ReportActions>> = {...liveReportActions};
    for (const key of reportActionKeys) {
        const snapshotActions = searchResultsData[key];
        if (snapshotActions) {
            merged[key] = {...snapshotActions, ...liveReportActions?.[key]};
        }
    }

    return merged;
}

export default useAllReportActions;
