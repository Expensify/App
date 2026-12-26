import type {Part} from '@libs/actions/Policy/CopyPolicySettings';
import {buildCopyPolicySettingsCategories, buildCopyPolicySettingsTagLists} from '@libs/buildCopyPolicySettingsSource';
import type {ControlOnlyCopyReason} from '@libs/CopyPolicySettingsControlRules';
import {getCollectTarget, getControlOnlyCopyReasons} from '@libs/CopyPolicySettingsControlRules';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {Policy} from '@src/types/onyx';

import useOnyxState from './useOnyxState';
import {usePersonalDetail} from './usePersonalDetails';

/** The Control-only settings the source workspace uses within the selected parts. Categories and tags come from the data the copy flow loads for the source. */
function useControlOnlyCopyReasons(sourcePolicy: Policy | undefined, parts: readonly Part[], targetPolicies: ReadonlyArray<Policy | undefined>): ControlOnlyCopyReason[] {
    const sourceCurrency = sourcePolicy?.outputCurrency || CONST.CURRENCY.USD;
    const isCurrencyCopied = parts.includes('currency');
    const [ruleBotEmail] = usePersonalDetail(sourcePolicy?.ruleBotAccountID, (personalDetail) => personalDetail?.login);
    const collectTargets = targetPolicies.flatMap((policy) => (policy && policy.type !== CONST.POLICY.TYPE.CORPORATE ? [getCollectTarget(policy, sourceCurrency, isCurrencyCopied)] : []));
    return useOnyxState((state) => {
        // Only a Control source is checked, so a Collect source skips reading and copying its categories and tags.
        if (sourcePolicy?.type !== CONST.POLICY.TYPE.CORPORATE) {
            return [];
        }
        return getControlOnlyCopyReasons(
            {
                policy: sourcePolicy,
                categories: buildCopyPolicySettingsCategories(state[`${ONYXKEYS.COLLECTION.POLICY_CATEGORIES}${sourcePolicy.id}`]),
                tagLists: buildCopyPolicySettingsTagLists(state[`${ONYXKEYS.COLLECTION.POLICY_TAGS}${sourcePolicy.id}`]),
                collectTargets,
                ruleBotEmail,
            },
            parts,
        );
    });
}

export default useControlOnlyCopyReasons;
