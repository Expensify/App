import type {PolicyTagLists} from '@src/types/onyx';

import type {OnyxEntry} from 'react-native-onyx';

/**
 * Keeps only what tag visibility reads, so edits to any other tag field don't re-render the screens that count a
 * member's tags. The parent tag filters stay, since they tell whether the workspace has dependent tags.
 */
function policyTagsVisibilitySelector(policyTagLists: OnyxEntry<PolicyTagLists>): PolicyTagLists | undefined {
    return (
        policyTagLists &&
        Object.fromEntries(
            Object.entries(policyTagLists).map(([tagListKey, tagList]) => [
                tagListKey,
                {
                    name: tagList.name,
                    orderWeight: tagList.orderWeight,
                    required: tagList.required,
                    tags: Object.fromEntries(
                        Object.entries(tagList.tags ?? {}).map(([tagName, tag]) => [
                            tagName,
                            {name: tag.name, enabled: tag.enabled, visibleTo: tag.visibleTo, parentTagsFilter: tag.parentTagsFilter, rules: tag.rules},
                        ]),
                    ),
                },
            ]),
        )
    );
}

export default policyTagsVisibilitySelector;
