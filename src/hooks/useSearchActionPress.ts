import {useSearchSubmitPopoverGuard} from '@components/ReportSubmitToPopoverAnchor';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {SearchTransactionAction} from '@src/types/onyx/SearchResults';

import type {OnyxEntry} from 'react-native-onyx';

import Onyx from 'react-native-onyx';

type SearchActionInputs = {
    amountOwed: OnyxEntry<number>;
};

/**
 * Begins a Search row action press: resolves its press-time inputs, or undefined when the submit-to popover intercepted the press.
 * The intercept runs before the first await because its one-shot flag resets in a microtask.
 */
function useSearchActionPress() {
    const {interceptSearchSubmitPress} = useSearchSubmitPopoverGuard();

    return async (action: SearchTransactionAction | undefined): Promise<SearchActionInputs | undefined> => {
        if (interceptSearchSubmitPress(action)) {
            return undefined;
        }
        // Only Submit checks the amount owed, so the other actions skip the read
        return {amountOwed: action === CONST.SEARCH.ACTION_TYPES.SUBMIT ? await Onyx.get(ONYXKEYS.NVP_PRIVATE_AMOUNT_OWED) : undefined};
    };
}

export default useSearchActionPress;
