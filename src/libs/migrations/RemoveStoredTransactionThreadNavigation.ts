/* eslint-disable @typescript-eslint/no-deprecated -- removing the old expense navigation values is this file's entire purpose */
import Log from '@libs/Log';

import ONYXKEYS from '@src/ONYXKEYS';

import Onyx from 'react-native-onyx';

/**
 * The list behind the Previous and Next arrows on an expense used to be written to disk, with a copy of the expenses in it.
 * It is kept in memory only now, and Onyx never deletes stored values of RAM-only keys, so the old copy would outlive a sign-out.
 */
export default async function RemoveStoredTransactionThreadNavigation(): Promise<void> {
    const storedValues = await Onyx.multiGet([
        ONYXKEYS.LEGACY_TRANSACTION_THREAD_NAVIGATION_TRANSACTION_IDS,
        ONYXKEYS.LEGACY_TRANSACTION_THREAD_NAVIGATION_SNAPSHOT_HASH,
        ONYXKEYS.LEGACY_TRANSACTION_THREAD_NAVIGATION_THREAD_REPORT_IDS,
    ]);
    if (storedValues.every((value) => value === undefined)) {
        return;
    }
    await Onyx.multiSet({
        [ONYXKEYS.LEGACY_TRANSACTION_THREAD_NAVIGATION_TRANSACTION_IDS]: null,
        [ONYXKEYS.LEGACY_TRANSACTION_THREAD_NAVIGATION_SNAPSHOT_HASH]: null,
        [ONYXKEYS.LEGACY_TRANSACTION_THREAD_NAVIGATION_THREAD_REPORT_IDS]: null,
    });
    Log.info('[Migrate Onyx] Ran RemoveStoredTransactionThreadNavigation migration');
}
