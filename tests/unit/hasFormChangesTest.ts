import hasFormChanges from '@libs/hasFormChanges';

describe('hasFormChanges', () => {
    it.each([undefined, null, {}, {name: 'Jane'}, {name: ' Jane '}, {metadata: true}])('ignores absent, unchanged, reverted and metadata-only drafts: %p', (values) => {
        // Given a saved editable field with unrelated metadata excluded
        const baseline = {name: 'Jane'};
        // When its partial draft is compared
        const dirty = hasFormChanges(values, baseline);
        // Then an unchanged field does not warn
        expect(dirty).toBe(false);
    });

    it.each([{name: 'Janet'}, {name: ''}])('detects changed and explicitly cleared input: %p', (values) => {
        // Given a saved non-empty field
        const baseline = {name: 'Jane'};
        // When it is changed or deleted
        const dirty = hasFormChanges(values, baseline);
        // Then deletion differs from an absent partial-draft field
        expect(dirty).toBe(true);
    });

    it('compares values that are not text as they are', () => {
        // Given a saved checkbox
        const baseline = {isDefault: false};
        // When it is left alone or toggled
        const values = [{isDefault: false}, {isDefault: true}];
        // Then only the toggle counts as a change
        expect(values.map((value) => hasFormChanges(value, baseline))).toEqual([false, true]);
    });
});
