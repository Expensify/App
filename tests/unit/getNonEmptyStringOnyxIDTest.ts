import getNonEmptyStringOnyxID from '@libs/getNonEmptyStringOnyxID';

describe('getNonEmptyStringOnyxID', () => {
    it('returns the id when it has content', () => {
        expect(getNonEmptyStringOnyxID('123')).toBe('123');
    });

    it('returns undefined for an empty string', () => {
        expect(getNonEmptyStringOnyxID('')).toBeUndefined();
    });

    it('returns undefined for a whitespace-only string', () => {
        expect(getNonEmptyStringOnyxID('  ')).toBeUndefined();
    });

    it('returns undefined when the id is undefined', () => {
        expect(getNonEmptyStringOnyxID(undefined)).toBeUndefined();
    });
});
