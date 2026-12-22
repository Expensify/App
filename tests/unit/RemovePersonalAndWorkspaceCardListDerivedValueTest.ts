/* eslint-disable @typescript-eslint/no-deprecated -- exercising the migration means writing the old personal and workspace card list */
import RemovePersonalAndWorkspaceCardListDerivedValue from '@libs/migrations/RemovePersonalAndWorkspaceCardListDerivedValue';

import ONYXKEYS from '@src/ONYXKEYS';

import Onyx from 'react-native-onyx';

import {createRandomExpensifyCard} from '../utils/collections/card';
import getOnyxValue from '../utils/getOnyxValue';
import waitForBatchedUpdates from '../utils/waitForBatchedUpdates';

describe('RemovePersonalAndWorkspaceCardListDerivedValue', () => {
    beforeAll(() => Onyx.init({keys: ONYXKEYS}));
    beforeEach(() => Onyx.clear().then(waitForBatchedUpdates));

    it('should delete the stored card list', async () => {
        // Given a device that still holds the merged card list the derived key used to write
        const card = createRandomExpensifyCard(1);
        await Onyx.set(ONYXKEYS.LEGACY_PERSONAL_AND_WORKSPACE_CARD_LIST, {[card.cardID]: card});

        // When the migration runs at startup
        await RemovePersonalAndWorkspaceCardListDerivedValue();
        await waitForBatchedUpdates();

        // Then none of the card data is left on the device
        expect(await getOnyxValue(ONYXKEYS.LEGACY_PERSONAL_AND_WORKSPACE_CARD_LIST)).toBeUndefined();
    });

    it('should write nothing when there is nothing to delete', async () => {
        // Given a device that never stored the old card list
        const multiSetSpy = jest.spyOn(Onyx, 'multiSet');

        // When the migration runs
        await RemovePersonalAndWorkspaceCardListDerivedValue();

        // Then it does not write, so startup does no needless storage work
        expect(multiSetSpy).not.toHaveBeenCalled();
        multiSetSpy.mockRestore();
    });
});
