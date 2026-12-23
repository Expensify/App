/* eslint-disable @typescript-eslint/no-deprecated -- exercising the migration means writing the old VISIBLE_REPORT_ACTIONS value */
import RemoveVisibleReportActionsDerivedValue from '@libs/migrations/RemoveVisibleReportActionsDerivedValue';

import ONYXKEYS from '@src/ONYXKEYS';

import Onyx from 'react-native-onyx';

import getOnyxValue from '../utils/getOnyxValue';
import waitForBatchedUpdates from '../utils/waitForBatchedUpdates';

describe('RemoveVisibleReportActionsDerivedValue', () => {
    const reportID = '1';
    const reportActionID = '10';

    beforeAll(() => Onyx.init({keys: ONYXKEYS}));
    beforeEach(() => Onyx.clear().then(waitForBatchedUpdates));

    it('should delete the stored visible report actions', async () => {
        // Given a device that still holds the value the derived key used to write
        await Onyx.set(ONYXKEYS.LEGACY_VISIBLE_REPORT_ACTIONS, {[reportID]: {[reportActionID]: true}});

        // When the migration runs at startup
        await RemoveVisibleReportActionsDerivedValue();
        await waitForBatchedUpdates();

        // Then nothing of it is left on the device
        expect(await getOnyxValue(ONYXKEYS.LEGACY_VISIBLE_REPORT_ACTIONS)).toBeUndefined();
    });

    it('should write nothing when there is nothing to delete', async () => {
        // Given a device that never stored the old value
        const multiSetSpy = jest.spyOn(Onyx, 'multiSet');

        // When the migration runs
        await RemoveVisibleReportActionsDerivedValue();

        // Then it does not write, so startup does no needless storage work
        expect(multiSetSpy).not.toHaveBeenCalled();
        multiSetSpy.mockRestore();
    });
});
