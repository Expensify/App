/* eslint-disable @typescript-eslint/no-deprecated -- removing the old SPEND_DATA_SIGNATURE value is this file's entire purpose */
import Log from '@libs/Log';
import readOnceOnyxValue from '@libs/readOnceOnyxValue';

import ONYXKEYS from '@src/ONYXKEYS';

import Onyx from 'react-native-onyx';

/**
 * SPEND_DATA_SIGNATURE used to be a derived value written to disk. Nothing reads it anymore,
 * so the stored copy is deleted instead of staying on the device for good.
 */
export default async function RemoveSpendDataSignatureDerivedValue(): Promise<void> {
    if ((await readOnceOnyxValue(ONYXKEYS.LEGACY_SPEND_DATA_SIGNATURE)) === undefined) {
        return;
    }
    await Onyx.multiSet({[ONYXKEYS.LEGACY_SPEND_DATA_SIGNATURE]: null});
    Log.info('[Migrate Onyx] Ran RemoveSpendDataSignatureDerivedValue migration');
}
