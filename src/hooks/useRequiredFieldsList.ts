import {openPolicyTagsPage} from '@libs/actions/Policy/Tag';
import {getTagListLabel, getTagLists, hasPerTagListRequired} from '@libs/PolicyUtils';

import ONYXKEYS from '@src/ONYXKEYS';

import {useEffect} from 'react';

import useLocalize from './useLocalize';
import useOnyx from './useOnyx';

/** Returns the fields a workspace requires on every expense, comma-separated, or an empty string when it requires none. */
function useRequiredFieldsList(policyID: string | undefined): string {
    const {translate} = useLocalize();
    const [policy] = useOnyx(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`, {
        selector: (policyValue) => ({
            requiresCategory: policyValue?.requiresCategory,
            requiresTag: policyValue?.requiresTag,
            hasMultipleTagLists: policyValue?.hasMultipleTagLists,
        }),
    });
    const [policyTags] = useOnyx(`${ONYXKEYS.COLLECTION.POLICY_TAGS}${policyID}`);

    useEffect(() => {
        if (!policyID) {
            return;
        }
        // The list names the required tag lists, and only the Tags pages fetch them, so it would otherwise read
        // stale until Tags is opened.
        openPolicyTagsPage(policyID);
    }, [policyID]);

    if (!policyID) {
        return '';
    }

    const tagLists = getTagLists(policyTags);

    // Name the tag lists the way the Require fields page rows do, instead of a generic "Tag".
    const requiredTagLabels = (() => {
        const genericTagLabel = translate('common.tag');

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
}

export default useRequiredFieldsList;
