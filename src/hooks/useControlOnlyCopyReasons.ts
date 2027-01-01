import type {Part} from '@libs/actions/Policy/CopyPolicySettings';
import {buildCopyPolicySettingsCategories, buildCopyPolicySettingsTagLists} from '@libs/buildCopyPolicySettingsSource';
import type {ControlOnlyCopyReason} from '@libs/CopyPolicySettingsControlRules';
import {areCategoriesEnabled, areTagsEnabled, getCollectTarget, getControlOnlyCopyReasons, hasTagManagingConnection} from '@libs/CopyPolicySettingsControlRules';
import {isCollectPolicy} from '@libs/PolicyUtils';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {Policy} from '@src/types/onyx';

import useOnyxState from './useOnyxState';

/** The Control-only settings the source uses within the selected parts, for the Collect targets among the given target workspaces. Categories and tags come from the data the copy flow loads for the source. */
function useControlOnlyCopyReasons(sourcePolicy: Policy | undefined, parts: readonly Part[], targetPolicyIDs: readonly string[] | undefined): ControlOnlyCopyReason[] {
    const sourceCurrency = sourcePolicy?.outputCurrency || CONST.CURRENCY.USD;
    const isCurrencyCopied = parts.includes('currency');
    return useOnyxState((state) => {
        // Only selected parts of a Control source are checked, so there is nothing to read otherwise.
        if (sourcePolicy?.type !== CONST.POLICY.TYPE.CORPORATE || parts.length === 0) {
            return [];
        }
        const collectTargets = (targetPolicyIDs ?? []).flatMap((policyID) => {
            const targetPolicy = state[`${ONYXKEYS.COLLECTION.POLICY}${policyID}`];
            return isCollectPolicy(targetPolicy) && targetPolicy ? [getCollectTarget(targetPolicy, sourceCurrency, isCurrencyCopied)] : [];
        });
        // Without a Collect target nothing needs an upgrade, so the source's categories and tags are not read.
        if (collectTargets.length === 0) {
            return [];
        }
        return getControlOnlyCopyReasons(
            {
                policy: sourcePolicy,
                categories:
                    parts.includes(CONST.POLICY.POLICY_FEATURE.CATEGORIES) && areCategoriesEnabled(sourcePolicy)
                        ? buildCopyPolicySettingsCategories(state[`${ONYXKEYS.COLLECTION.POLICY_CATEGORIES}${sourcePolicy.id}`])
                        : undefined,
                // No tag rule applies while an integration manages the tags, so they are not read then.
                tagLists:
                    parts.includes(CONST.POLICY.POLICY_FEATURE.TAGS) && areTagsEnabled(sourcePolicy) && !hasTagManagingConnection(sourcePolicy)
                        ? buildCopyPolicySettingsTagLists(state[`${ONYXKEYS.COLLECTION.POLICY_TAGS}${sourcePolicy.id}`])
                        : undefined,
                collectTargets,
            },
            parts,
        );
    });
}

export default useControlOnlyCopyReasons;
