import getNextCardUploadName from '@libs/getNextCardUploadName';

describe('getNextCardUploadName', () => {
    it.each([
        {names: [], expected: 'Company Card Upload 1'},
        {names: ['Company Card Upload 1', 'Company Card Upload 2'], expected: 'Company Card Upload 3'},
        {names: ['Company Card Upload 1', 'Company Card Upload 3'], expected: 'Company Card Upload 2'},
        {names: [undefined, ' company card upload 1 ', 'Custom feed', 'Personal Card Upload 2'], expected: 'Company Card Upload 2'},
    ])('selects $expected for $names', ({names, expected}) => {
        // Given existing names that may contain gaps, custom edits or differently cased prefixes
        const prefix = 'Company Card Upload';

        // When selecting a name for the next upload
        const result = getNextCardUploadName(prefix, names);

        // Then only names in this sequence reserve a number
        expect(result).toBe(expected);
    });
});
