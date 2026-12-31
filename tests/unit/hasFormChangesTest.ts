import hasFormChanges from '@libs/hasFormChanges';

import CONST from '@src/CONST';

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

    it('compares equivalent US states and postal codes without normalizing foreign free-text states', () => {
        // Given initialized address values using a full US state name
        const baseline = {country: CONST.COUNTRY.US, state: 'California', zipPostCode: 'ABC'};
        // When equivalent normalized values are compared
        const dirty = hasFormChanges({state: 'CA', zipPostCode: 'abc'}, baseline);
        // Then formatting alone is clean, but distinct foreign state text remains dirty
        expect(dirty).toBe(false);
        expect(hasFormChanges({state: 'CA'}, {country: CONST.COUNTRY.GB, state: 'California'})).toBe(true);
    });

    it('compares equivalent US states and postal codes in the bank account form, which has its own field names', () => {
        // Given a saved address with a full US state name
        const baseline = {country: CONST.COUNTRY.US, addressState: 'California', addressZipCode: 'ABC'};
        // When the address step submits the same address with the state's code
        const dirty = hasFormChanges({addressState: 'CA', addressZipCode: 'abc'}, baseline);
        // Then it isn't an edit, but another state is
        expect(dirty).toBe(false);
        expect(hasFormChanges({addressState: 'TX'}, baseline)).toBe(true);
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
