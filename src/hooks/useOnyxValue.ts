import type {UseOnyxStateSelector} from 'react-native-onyx';

import useOnyxState from './useOnyxState';

/** Reads a value computed from live Onyx state, including within a Search snapshot. */
function useOnyxValue<TValue>(selector: UseOnyxStateSelector<TValue>, selectorEquality?: (previous: TValue, next: TValue) => boolean): TValue {
    return useOnyxState(selector, {shouldUseLiveData: true, selectorEquality});
}

export default useOnyxValue;
