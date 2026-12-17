import type {Part} from '@libs/actions/Policy/CopyPolicySettings';
import type {ControlOnlyCopyReason} from '@libs/CopyPolicySettingsControlRules';
import {getControlOnlyCopyReasons} from '@libs/CopyPolicySettingsControlRules';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {Policy} from '@src/types/onyx';

import useOnyxState from './useOnyxState';

/** The Control-only settings the source workspace uses within the selected parts. Categories and tags come from the data the copy flow loads for the source. */
function useControlOnlyCopyReasons(sourcePolicy: Policy | undefined, parts: readonly Part[], targetPolicies: ReadonlyArray<Policy | undefined>): ControlOnlyCopyReason[] {
    const collectTargetCurrencies = targetPolicies.flatMap((policy) => (policy && policy.type !== CONST.POLICY.TYPE.CORPORATE ? [policy.outputCurrency || CONST.CURRENCY.USD] : []));
    const isCurrencyCopied = parts.includes('currency');
    return useOnyxState((state) =>
        getControlOnlyCopyReasons(
            sourcePolicy
                ? {
                      policy: sourcePolicy,
                      categories: state[`${ONYXKEYS.COLLECTION.POLICY_CATEGORIES}${sourcePolicy.id}`],
                      tagLists: state[`${ONYXKEYS.COLLECTION.POLICY_TAGS}${sourcePolicy.id}`],
                      collectTargetCurrencies,
                      isCurrencyCopied,
                  }
                : undefined,
            parts,
        ),
    );
}

export default useControlOnlyCopyReasons;
