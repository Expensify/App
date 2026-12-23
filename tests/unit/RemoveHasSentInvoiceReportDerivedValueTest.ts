/* eslint-disable @typescript-eslint/no-deprecated -- exercising the migration means writing the old HAS_SENT_INVOICE_REPORT value */
import RemoveHasSentInvoiceReportDerivedValue from '@libs/migrations/RemoveHasSentInvoiceReportDerivedValue';

import ONYXKEYS from '@src/ONYXKEYS';

import Onyx from 'react-native-onyx';

import getOnyxValue from '../utils/getOnyxValue';
import waitForBatchedUpdates from '../utils/waitForBatchedUpdates';

describe('RemoveHasSentInvoiceReportDerivedValue', () => {
    beforeAll(() => Onyx.init({keys: ONYXKEYS}));
    beforeEach(() => Onyx.clear().then(waitForBatchedUpdates));

    it('should delete the stored sent invoice report flag', async () => {
        // Given a device that still holds the value the derived key used to write
        await Onyx.set(ONYXKEYS.LEGACY_HAS_SENT_INVOICE_REPORT, true);

        // When the migration runs at startup
        await RemoveHasSentInvoiceReportDerivedValue();
        await waitForBatchedUpdates();

        // Then nothing of it is left on the device
        expect(await getOnyxValue(ONYXKEYS.LEGACY_HAS_SENT_INVOICE_REPORT)).toBeUndefined();
    });

    it('should write nothing when there is nothing to delete', async () => {
        // Given a device that never stored the old value
        const multiSetSpy = jest.spyOn(Onyx, 'multiSet');

        // When the migration runs
        await RemoveHasSentInvoiceReportDerivedValue();

        // Then it does not write, so startup does no needless storage work
        expect(multiSetSpy).not.toHaveBeenCalled();
        multiSetSpy.mockRestore();
    });
});
