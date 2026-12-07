import {isTextEntryElement, isTextFieldElement} from '@libs/RangeInputUtils';

function createInput(type: string) {
    const input = document.createElement('input');
    input.type = type;
    return input;
}

describe('RangeInputUtils', () => {
    it('counts inputs other than sliders and a textarea as text fields, but not contenteditable', () => {
        // Given a range input, a text input, a textarea and a contenteditable div
        const editable = document.createElement('div');
        editable.contentEditable = 'true';

        // When they are checked
        // Then only the text input and the textarea count, since a slider takes no typing
        expect(isTextFieldElement(createInput('text'))).toBe(true);
        expect(isTextFieldElement(document.createElement('textarea'))).toBe(true);
        expect(isTextFieldElement(createInput('range'))).toBe(false);
        expect(isTextFieldElement(editable)).toBe(false);
        expect(isTextFieldElement(null)).toBe(false);
    });

    it('treats a range input as a non-text element and other inputs, a textarea and contenteditable as text entry', () => {
        // Given a range input, a text input, a textarea, a contenteditable div and a plain div
        const editable = document.createElement('div');
        editable.contentEditable = 'true';

        // When they are checked
        // Then the range input and the plain div take no typing, while the rest do, as every input did before sliders were told apart
        expect(isTextEntryElement(createInput('range'))).toBe(false);
        expect(isTextEntryElement(document.createElement('div'))).toBe(false);
        expect(isTextEntryElement(createInput('text'))).toBe(true);
        expect(isTextEntryElement(createInput('checkbox'))).toBe(true);
        expect(isTextEntryElement(document.createElement('textarea'))).toBe(true);
        expect(isTextEntryElement(editable)).toBe(true);
    });
});
