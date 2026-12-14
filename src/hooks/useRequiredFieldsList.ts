import {openPolicyTagsPage} from '@libs/actions/Policy/Tag';
import {getTagListLabel, getTagLists, hasPerTagListRequired} from '@libs/PolicyUtils';

import ONYXKEYS from '@src/ONYXKEYS';

import {useEffect} from 'react';

import useLocalize from './useLocalize';
import useOnyxState from './useOnyxState';

/** Returns the fields a workspace requires on every expense, comma-separated, or an empty string when it requires none. */
function useRequiredFieldsList(policyID: string | undefined): string {
    const {translate} = useLocalize();
    const requiredFieldsList = useOnyxState((state) => {
        if (!policyID) {
            return '';
        }
        const policy = state[`${ONYXKEYS.COLLECTION.POLICY}${policyID}`];
        const policyTags = state[`${ONYXKEYS.COLLECTION.POLICY_TAGS}${policyID}`];
        const tagLists = getTagLists(policyTags);
        const genericTagLabel = translate('common.tag');

        // Name the tag lists the way the Require fields page rows do, instead of a generic "Tag".
        const requiredTagLabels = (() => {
            if (hasPerTagListRequired(policy, policyTags)) {
                return tagLists.filter((tagList) => tagList.required).map((tagList) => getTagListLabel(tagList.name, genericTagLabel));
            }

            if (!policy?.requiresTag) {
                return [];
            }

            // One flag covers every level, so a list name only fits when there is exactly one list.
            return [tagLists.length === 1 ? getTagListLabel(tagLists.at(0)?.name, genericTagLabel) : genericTagLabel];
        })();

        return [policy?.requiresCategory && translate('common.category'), ...requiredTagLabels].filter(Boolean).join(', ');
    });

    useEffect(() => {
        if (!policyID) {
            return;
        }
        // The list names the required tag lists, and only the Tags pages fetch them, so it would otherwise read
        // stale until Tags is opened.
        openPolicyTagsPage(policyID);
    }, [policyID]);

    return requiredFieldsList;
}

export default useRequiredFieldsList;
