import ONYXKEYS from '@src/ONYXKEYS';

import type {OnyxUpdate} from 'react-native-onyx';

import Onyx from 'react-native-onyx';

// Keep the cached counts for offline use, but wait for fresh counts before picking an online default.
const invalidateSearchCardFeeds: OnyxUpdate<typeof ONYXKEYS.RAM_ONLY_HAS_FRESH_SEARCH_PAGE_DATA> = {
    onyxMethod: Onyx.METHOD.SET,
    key: ONYXKEYS.RAM_ONLY_HAS_FRESH_SEARCH_PAGE_DATA,
    value: null,
};

export default invalidateSearchCardFeeds;
