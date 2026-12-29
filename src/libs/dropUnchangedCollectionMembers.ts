import type {OnyxCollection} from 'react-native-onyx';

import {deepEqual} from 'fast-equals';

/** Smaller deltas come from ordinary writes, where nearly every member really changed, so comparing their values would only add cost. */
const MIN_DELTA_SIZE_FOR_VALUE_CHECK = 50;

/**
 * Removes members whose value is deep-equal to their previous value from a reference-based collection delta.
 *
 * A full-dataset write, like a full ReconnectApp or OpenApp, sets every member of a collection to a new object, so a
 * reference-based delta reports all of them as changed and consumers like the report attributes cache recompute the
 * whole collection. Added and
 * removed members are always kept. Returns an empty collection when every member was deep-equal, so the caller can
 * tell a collection that fired without a real change from one that has no delta.
 */
function dropUnchangedCollectionMembers<TValue>(delta: OnyxCollection<TValue> | undefined, previous: OnyxCollection<TValue>): OnyxCollection<TValue> | undefined {
    if (!delta) {
        return delta;
    }

    const memberKeys = Object.keys(delta);
    if (memberKeys.length < MIN_DELTA_SIZE_FOR_VALUE_CHECK) {
        return delta;
    }

    const changedMembers: OnyxCollection<TValue> = {};
    for (const memberKey of memberKeys) {
        const value = delta[memberKey];
        const previousValue = previous?.[memberKey];
        if (value !== undefined && previousValue !== undefined && deepEqual(value, previousValue)) {
            continue;
        }
        changedMembers[memberKey] = value;
    }

    return changedMembers;
}

export default dropUnchangedCollectionMembers;
export {MIN_DELTA_SIZE_FOR_VALUE_CHECK};
