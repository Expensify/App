import {isTextEntryElement, isTextFieldElement} from '@libs/RangeInputUtils';

function createInput(type: string) {
    const input = document.createElement('input');
    input.type = type;
    return input;
}

describe('RangeInputUtils', () => {
    it('counts inputs other than sliders and a textarea as text fields, and contenteditable only as text entry', () => {
        // Given a range input, a text input, a checkbox, a textarea and a contenteditable div
        const editable = document.createElement('div');
        editable.contentEditable = 'true';

        // When the shortcut and focus checks ask whether each of them takes typing
        // Then the text input, the textarea and the checkbox count, as every input did before sliders were told apart,
        // but not the slider, which takes no typing, nor contenteditable
        expect(isTextFieldElement(createInput('text'))).toBe(true);
        expect(isTextFieldElement(document.createElement('textarea'))).toBe(true);
        expect(isTextFieldElement(createInput('checkbox'))).toBe(true);
        expect(isTextFieldElement(createInput('range'))).toBe(false);
        expect(isTextFieldElement(editable)).toBe(false);
        expect(isTextFieldElement(null)).toBe(false);

        // And contenteditable and inputs other than sliders take text entry
        expect(isTextEntryElement(editable)).toBe(true);
        expect(isTextEntryElement(createInput('checkbox'))).toBe(true);
    });
});
