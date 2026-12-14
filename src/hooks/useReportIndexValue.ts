/** Keeps the last coherent selection while Onyx publishes a report's updated relationship buckets. */
import type {OnyxStateView} from 'react-native-onyx';

import {deepEqual} from 'fast-equals';

import useOnyxValue from './useOnyxValue';

const INDEX_UPDATE_PENDING = Symbol('indexUpdatePending');

function useReportIndexValue<TValue>(selector: (state: OnyxStateView, markIndexPending: () => void) => TValue, fallback: TValue): TValue {
    const value = useOnyxValue<TValue | typeof INDEX_UPDATE_PENDING>(
        (state) => {
            let indexPending = false;
            const result = selector(state, () => {
                indexPending = true;
            });
            return indexPending ? INDEX_UPDATE_PENDING : result;
        },
        (previous, next) => next === INDEX_UPDATE_PENDING || deepEqual(previous, next),
    );
    return value === INDEX_UPDATE_PENDING ? fallback : value;
}

export default useReportIndexValue;
