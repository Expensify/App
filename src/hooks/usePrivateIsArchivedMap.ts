import createCollectionSelector from '@libs/createCollectionSelector';

import ONYXKEYS from '@src/ONYXKEYS';
import type {ReportNameValuePairs} from '@src/types/onyx';

import type {OnyxEntry} from 'react-native-onyx';

import useOnyx from './useOnyx';

// Readonly because consumers receive a shared cached reference (see below) — a write would corrupt it for every other consumer.
type PrivateIsArchivedMap = Readonly<Record<string, boolean>>;

// Shared by every consumer and rebuilt only when a report's archived flag changes, so the map keeps its reference
// across renders, remounts and the many NVP writes that do not touch the flag.
const buildPrivateIsArchivedMap = createCollectionSelector({
    selectMember: (reportNVP: OnyxEntry<ReportNameValuePairs>) => !!reportNVP?.private_isArchived,
    combine: (isArchivedByKey): PrivateIsArchivedMap => {
        const map = Object.fromEntries(isArchivedByKey);
        // Freezing in dev makes a write through a type cast throw instead of silently corrupting the shared result.
        return __DEV__ ? Object.freeze(map) : map;
    },
});

/**
 * Hook that returns a map of report IDs to their private_isArchived values.
 * The returned map is a shared cached reference — read-only by type, and frozen in dev.
 */
function usePrivateIsArchivedMap(): PrivateIsArchivedMap {
    const [allReportNVP] = useOnyx(ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS);
    return buildPrivateIsArchivedMap(allReportNVP);
}

export default usePrivateIsArchivedMap;
export type {PrivateIsArchivedMap};
