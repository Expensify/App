/* eslint-disable @typescript-eslint/no-deprecated -- removing the old ONE_ON_ONE_CHAT_REPORT_IDS value is this file's entire purpose */
import Log from '@libs/Log';
import readOnceOnyxValue from '@libs/readOnceOnyxValue';

import ONYXKEYS from '@src/ONYXKEYS';

import Onyx from 'react-native-onyx';

/**
 * ONE_ON_ONE_CHAT_REPORT_IDS used to be a derived value written to disk, mapping every 1:1 chat's participants to its reportID.
 * Nothing reads it anymore, so the stored copy is deleted instead of staying on the device until sign-out.
 */
export default async function RemoveOneOnOneChatReportIDsDerivedValue(): Promise<void> {
    if ((await readOnceOnyxValue(ONYXKEYS.LEGACY_ONE_ON_ONE_CHAT_REPORT_IDS)) === undefined) {
        return;
    }
    await Onyx.multiSet({[ONYXKEYS.LEGACY_ONE_ON_ONE_CHAT_REPORT_IDS]: null});
    Log.info('[Migrate Onyx] Ran RemoveOneOnOneChatReportIDsDerivedValue migration');
}
