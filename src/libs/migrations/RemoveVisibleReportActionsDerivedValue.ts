/* eslint-disable @typescript-eslint/no-deprecated -- removing the old VISIBLE_REPORT_ACTIONS value is this file's entire purpose */
import Log from '@libs/Log';
import readOnceOnyxValue from '@libs/readOnceOnyxValue';

import ONYXKEYS from '@src/ONYXKEYS';

import Onyx from 'react-native-onyx';

export default async function RemoveVisibleReportActionsDerivedValue(): Promise<void> {
    if ((await readOnceOnyxValue(ONYXKEYS.LEGACY_VISIBLE_REPORT_ACTIONS)) === undefined) {
        return;
    }
    await Onyx.multiSet({[ONYXKEYS.LEGACY_VISIBLE_REPORT_ACTIONS]: null});
    Log.info('[Migrate Onyx] Ran RemoveVisibleReportActionsDerivedValue migration');
}
