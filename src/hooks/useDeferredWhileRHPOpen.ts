/** Lets the RHP respond first when data behind it changes: the screen underneath catches up in a deferred render. */
import NAVIGATORS from '@src/NAVIGATORS';

import {useDeferredValue} from 'react';

import useRootNavigationState from './useRootNavigationState';

/** Without an open RHP the value is never deferred, otherwise an edit made in the table itself would flash the old text. */
function useDeferredWhileRHPOpen<T>(value: T): T {
    const isRHPOpen = useRootNavigationState((state) => state?.routes.at(-1)?.name === NAVIGATORS.RIGHT_MODAL_NAVIGATOR);
    const deferredValue = useDeferredValue(isRHPOpen ? value : undefined);
    return isRHPOpen && deferredValue !== undefined ? deferredValue : value;
}

export default useDeferredWhileRHPOpen;
