import {isNonRangeInputOrEditable, isNonRangeInputOrTextarea} from '@libs/FormElementUtils';

function createInput(type: string) {
    const input = document.createElement('input');
    input.type = type;
    return input;
}

describe('FormElementUtils', () => {
    it('counts a textarea and every input but a range input, and contenteditable only in the editable check', () => {
        // Given a range input, a text input, a checkbox, a textarea and a contenteditable div
        const editable = document.createElement('div');
        editable.contentEditable = 'true';

        // When each of them is checked
        // Then every element but the range input counts, and contenteditable doesn't
        expect(isNonRangeInputOrTextarea(createInput('text'))).toBe(true);
        expect(isNonRangeInputOrTextarea(document.createElement('textarea'))).toBe(true);
        expect(isNonRangeInputOrTextarea(createInput('checkbox'))).toBe(true);
        expect(isNonRangeInputOrTextarea(createInput('range'))).toBe(false);
        expect(isNonRangeInputOrTextarea(editable)).toBe(false);
        expect(isNonRangeInputOrTextarea(null)).toBe(false);

        // And the editable check also counts contenteditable
        expect(isNonRangeInputOrEditable(editable)).toBe(true);
        expect(isNonRangeInputOrEditable(createInput('checkbox'))).toBe(true);
    });
});
