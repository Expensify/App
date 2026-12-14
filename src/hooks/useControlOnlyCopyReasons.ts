import type {Part} from '@libs/actions/Policy/CopyPolicySettings';
import type {ControlOnlyCopyReason} from '@libs/CopyPolicySettingsControlRules';
import {getControlOnlyCopyReasons} from '@libs/CopyPolicySettingsControlRules';

import ONYXKEYS from '@src/ONYXKEYS';
import type {Policy} from '@src/types/onyx';

import useOnyxState from './useOnyxState';

/** The Control-only settings the source workspace uses within the selected parts. Categories and tags come from the data the copy flow loads for the source. */
function useControlOnlyCopyReasons(sourcePolicy: Policy | undefined, parts: readonly Part[]): ControlOnlyCopyReason[] {
    return useOnyxState((state) =>
        getControlOnlyCopyReasons(
            sourcePolicy
                ? {
                      policy: sourcePolicy,
                      categories: state[`${ONYXKEYS.COLLECTION.POLICY_CATEGORIES}${sourcePolicy.id}`],
                      tagLists: state[`${ONYXKEYS.COLLECTION.POLICY_TAGS}${sourcePolicy.id}`],
                  }
                : undefined,
            parts,
        ),
    );
}

export default useControlOnlyCopyReasons;
