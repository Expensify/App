/**
 * Keeps the original set when every value is allowed, so selection caches can reuse it.
 * When values are removed, the result may follow either input's iteration order.
 */
import filterSet from './filterSet';

function intersectSets<T>(values: ReadonlySet<T>, allowedValues: ReadonlySet<T>): ReadonlySet<T> {
    // Older browsers don't have the native Set methods.
    if (typeof values.intersection !== 'function') {
        return filterSet(values, (value) => allowedValues.has(value));
    }

    const intersection = values.intersection(allowedValues);
    return intersection.size === values.size ? values : intersection;
}

export default intersectSets;
