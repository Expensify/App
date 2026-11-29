import {clearPolicyCategoriesLoadingState} from '@libs/actions/Policy/Category';
import {clearPolicyTagsLoadingState} from '@libs/actions/Policy/Tag';
import {clearPolicyVendorsLoadingState} from '@libs/actions/Policy/Vendor';
import {clearPolicyConnectionsLoadingState} from '@libs/actions/PolicyConnections';

import ONYXKEYS from '@src/ONYXKEYS';

import Onyx from 'react-native-onyx';

import getOnyxValue from '../utils/getOnyxValue';
import waitForBatchedUpdates from '../utils/waitForBatchedUpdates';

/** A reconnect forgets a read the disconnect cut off, and its handler may run before a success that landed renders, so the clear must never erase that success */

const POLICY_ID = 'policy-data-loading-state-clear-policy';

const clears = [
    {name: 'clearPolicyCategoriesLoadingState', clear: clearPolicyCategoriesLoadingState, collectionKey: ONYXKEYS.COLLECTION.RAM_ONLY_POLICY_CATEGORIES_LOADING_STATE},
    {name: 'clearPolicyTagsLoadingState', clear: clearPolicyTagsLoadingState, collectionKey: ONYXKEYS.COLLECTION.RAM_ONLY_POLICY_TAGS_LOADING_STATE},
    {name: 'clearPolicyVendorsLoadingState', clear: clearPolicyVendorsLoadingState, collectionKey: ONYXKEYS.COLLECTION.RAM_ONLY_POLICY_VENDORS_LOADING_STATE},
    {name: 'clearPolicyConnectionsLoadingState', clear: clearPolicyConnectionsLoadingState, collectionKey: ONYXKEYS.COLLECTION.RAM_ONLY_POLICY_CONNECTIONS_LOADING_STATE},
] as const;

describe.each(clears)('$name', ({clear, collectionKey}) => {
    const loadingStateKey = `${collectionKey}${POLICY_ID}` as const;

    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
    });

    beforeEach(async () => {
        await Onyx.clear();
    });

    it('forgets a read in flight, so it reads as neither in flight nor failed', async () => {
        // Given a read that was on its way when the connection dropped
        await Onyx.set(loadingStateKey, {isLoading: true});

        // When the reconnect clears it
        clear(POLICY_ID);
        await waitForBatchedUpdates();

        // Then it reads as never sent, so the read is sent again and no error is shown for it
        expect((await getOnyxValue(loadingStateKey))?.isLoading).toBeUndefined();
    });

    it('keeps a success that landed before the clear', async () => {
        // Given a read whose success landed after the reconnect handler last rendered
        await Onyx.set(loadingStateKey, {isLoading: false, hasOnceLoaded: true});

        // When that handler clears the read
        clear(POLICY_ID);
        await waitForBatchedUpdates();

        // Then the success still counts, so callers don't read the data again or wait for it
        expect((await getOnyxValue(loadingStateKey))?.hasOnceLoaded).toBe(true);
    });
});
