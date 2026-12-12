/* eslint-disable @typescript-eslint/no-deprecated -- removing the old REPORT_TRANSACTIONS_AND_VIOLATIONS value is this file's entire purpose */
import Log from '@libs/Log';
import readOnceOnyxValue from '@libs/readOnceOnyxValue';

import ONYXKEYS from '@src/ONYXKEYS';

import Onyx from 'react-native-onyx';

/**
 * REPORT_TRANSACTIONS_AND_VIOLATIONS used to be a derived value written to disk on every recompute, a copy of every
 * transaction on the device. Nothing reads it anymore, so the stored copy is deleted instead of staying on the device for good.
 */
export default async function RemoveReportTransactionsAndViolationsDerivedValue(): Promise<void> {
    if ((await readOnceOnyxValue(ONYXKEYS.LEGACY_REPORT_TRANSACTIONS_AND_VIOLATIONS)) === undefined) {
        return;
    }
    await Onyx.multiSet({[ONYXKEYS.LEGACY_REPORT_TRANSACTIONS_AND_VIOLATIONS]: null});
    Log.info('[Migrate Onyx] Ran RemoveReportTransactionsAndViolationsDerivedValue migration');
}
