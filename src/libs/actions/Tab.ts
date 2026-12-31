import ONYXKEYS from '@src/ONYXKEYS';
import type {SelectedTabRequest} from '@src/types/onyx';

import type {OnyxSetInput} from 'react-native-onyx';

import Onyx from 'react-native-onyx';

/**
 * Sets the selected tab for a given tab ID
 */
function setSelectedTab<TTabName extends string = SelectedTabRequest>(id: string, index: TTabName) {
    // eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion -- Navigators pass tab names such as approvals, which are outside the SelectedTabRequest union used for selected-tab values in Onyx.
    Onyx.set(`${ONYXKEYS.COLLECTION.SELECTED_TAB}${id}`, index as OnyxSetInput<`${typeof ONYXKEYS.COLLECTION.SELECTED_TAB}${string}`>);
}

export default {
    setSelectedTab,
};
