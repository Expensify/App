import {isTextEntryElement, isTextFieldElement} from '@libs/FormElementUtils';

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
        expect(isTextFieldElement(createInput('text'))).toBe(true);
        expect(isTextFieldElement(document.createElement('textarea'))).toBe(true);
        expect(isTextFieldElement(createInput('checkbox'))).toBe(true);
        expect(isTextFieldElement(createInput('range'))).toBe(false);
        expect(isTextFieldElement(editable)).toBe(false);
        expect(isTextFieldElement(null)).toBe(false);

        // And the editable check also counts contenteditable
        expect(isTextEntryElement(editable)).toBe(true);
        expect(isTextEntryElement(createInput('checkbox'))).toBe(true);
    });
});
