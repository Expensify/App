import ONYXKEYS from '@src/ONYXKEYS';

import type {OnyxStateView} from 'react-native-onyx';

/** Copies a lazy report map (names or statuses) into a plain object for every report in the state, so a test can keep or spread it */
export default function materializeReportMap<TValue>(reportMap: Record<string, TValue>, state: OnyxStateView): Record<string, TValue> {
    const values: Record<string, TValue> = {};
    for (const reportKey of Object.keys(state[ONYXKEYS.COLLECTION.REPORT] ?? {})) {
        const reportID = reportKey.slice(ONYXKEYS.COLLECTION.REPORT.length);
        const value = reportMap[reportID];
        if (value !== undefined) {
            values[reportID] = value;
        }
    }
    return values;
}
