/* eslint-disable @typescript-eslint/no-deprecated -- removing the old HAS_SENT_INVOICE_REPORT value is this file's entire purpose */
import Log from '@libs/Log';

import ONYXKEYS from '@src/ONYXKEYS';

import Onyx from 'react-native-onyx';

/**
 * HAS_SENT_INVOICE_REPORT used to be a derived value written to disk. Nothing reads it anymore,
 * so the stored copy is deleted instead of staying on the device for good.
 */
export default async function RemoveHasSentInvoiceReportDerivedValue(): Promise<void> {
    if ((await Onyx.get(ONYXKEYS.LEGACY_HAS_SENT_INVOICE_REPORT)) === undefined) {
        return;
    }
    await Onyx.multiSet({[ONYXKEYS.LEGACY_HAS_SENT_INVOICE_REPORT]: null});
    Log.info('[Migrate Onyx] Ran RemoveHasSentInvoiceReportDerivedValue migration');
}
