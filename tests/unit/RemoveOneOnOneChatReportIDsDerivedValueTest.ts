/* eslint-disable @typescript-eslint/no-deprecated -- exercising the migration means writing the old ONE_ON_ONE_CHAT_REPORT_IDS value */
import RemoveOneOnOneChatReportIDsDerivedValue from '@libs/migrations/RemoveOneOnOneChatReportIDsDerivedValue';

import ONYXKEYS from '@src/ONYXKEYS';

import Onyx from 'react-native-onyx';

import getOnyxValue from '../utils/getOnyxValue';
import waitForBatchedUpdates from '../utils/waitForBatchedUpdates';

describe('RemoveOneOnOneChatReportIDsDerivedValue', () => {
    beforeAll(() => Onyx.init({keys: ONYXKEYS}));
    beforeEach(() => Onyx.clear().then(waitForBatchedUpdates));

    it('should delete the stored 1:1 chat reportIDs', async () => {
        // Given a device that still holds the value the derived key used to write
        await Onyx.set(ONYXKEYS.LEGACY_ONE_ON_ONE_CHAT_REPORT_IDS, {reportIDs: {}, accountID: 1});

        // When the migration runs at startup
        await RemoveOneOnOneChatReportIDsDerivedValue();
        await waitForBatchedUpdates();

        // Then nothing of it is left on the device
        expect(await getOnyxValue(ONYXKEYS.LEGACY_ONE_ON_ONE_CHAT_REPORT_IDS)).toBeUndefined();
    });

    it('should write nothing when there is nothing to delete', async () => {
        // Given a device that never stored the old value
        const multiSetSpy = jest.spyOn(Onyx, 'multiSet');

        // When the migration runs
        await RemoveOneOnOneChatReportIDsDerivedValue();

        // Then it does not write, so startup does no needless storage work
        expect(multiSetSpy).not.toHaveBeenCalled();
        multiSetSpy.mockRestore();
    });
});
