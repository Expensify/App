/** Lists the workspaces of a policy collection once per Onyx snapshot, so per-item loops don't copy the collection each time. */
import type {Policy} from '@src/types/onyx';

import type {OnyxCollection} from 'react-native-onyx';

import {filterCollection} from 'react-native-onyx';

function isAnyPolicy(): boolean {
    return true;
}

/** Every caller of the same snapshot gets the same array, so it is read-only. */
function getPolicyList(policies: OnyxCollection<Policy>): readonly Policy[] {
    return filterCollection(policies, isAnyPolicy);
}

// eslint-disable-next-line import/prefer-default-export -- PolicyUtils/index.ts re-exports its modules with `export *`, which skips default exports.
export {getPolicyList};
