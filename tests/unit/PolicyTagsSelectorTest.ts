import type {PolicyTagLists} from '@src/types/onyx';

import policyTagsVisibilitySelector from '@selectors/PolicyTags';

const ALICE_ACCOUNT_ID = 111;

describe('policyTagsVisibilitySelector', () => {
    it('keeps only the fields tag visibility reads', () => {
        // Given a tag list whose tags also carry a previous name, pending state and a parent filter
        const policyTagLists: PolicyTagLists = {
            Department: {
                name: 'Department',
                orderWeight: 0,
                required: true,
                pendingAction: 'update',
                tags: {
                    Sales: {
                        name: 'Sales',
                        enabled: true,
                        visibleTo: {[ALICE_ACCOUNT_ID]: true},
                        previousTagName: 'Sales team',
                        rules: {parentTagsFilter: '^West$'},
                        pendingFields: {visibleTo: 'update'},
                    },
                },
            },
        };

        // When it's selected for tag visibility
        const selected = policyTagsVisibilitySelector(policyTagLists);

        // Then each list keeps what identifies it and each tag keeps what visibility and the dependent tags check read,
        // so edits to any other field don't re-render the screens that count a member's tags
        expect(selected).toEqual({
            Department: {
                name: 'Department',
                orderWeight: 0,
                required: true,
                tags: {Sales: {name: 'Sales', enabled: true, visibleTo: {[ALICE_ACCOUNT_ID]: true}, parentTagsFilter: undefined, rules: {parentTagsFilter: '^West$'}}},
            },
        });
    });

    it('returns undefined before the tags load', () => {
        // Given no tags in Onyx yet
        // When they're selected
        // Then the result stays undefined, so callers can tell nothing has loaded
        expect(policyTagsVisibilitySelector(undefined)).toBeUndefined();
    });
});
