import ONYXKEYS from '@src/ONYXKEYS';
import type {SelectedTabRequest} from '@src/types/onyx';

import type {OnyxSetInput} from 'react-native-onyx';

import Onyx from 'react-native-onyx';

/**
 * Sets the selected tab for a given tab ID
 */
function setSelectedTab<TTabName extends string = SelectedTabRequest>(id: string, index: TTabName) {
    // eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion -- setSelectedTab accepts generic tab names (TTabName extends string) across navigators, while ONYXKEYS.COLLECTION.SELECTED_TAB is typed as SelectedTabRequest.
    Onyx.set(`${ONYXKEYS.COLLECTION.SELECTED_TAB}${id}`, index as OnyxSetInput<`${typeof ONYXKEYS.COLLECTION.SELECTED_TAB}${string}`>);
}

export default {
    setSelectedTab,
};
