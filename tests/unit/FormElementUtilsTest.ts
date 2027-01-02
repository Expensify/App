import {isTextEntryElement, isTextFieldElement} from '@libs/FormElementUtils/index.web';

function createInput(type: string) {
    const input = document.createElement('input');
    input.type = type;
    return input;
}

function createEditable() {
    const editable = document.createElement('div');
    editable.contentEditable = 'true';
    return editable;
}

describe('FormElementUtils', () => {
    it('counts a textarea and any input but a range input as a text field', () => {
        // Given a text input, a textarea, a checkbox, a range input, a contenteditable div and no element
        // When each of them is checked for a text field
        // Then the text input, the textarea and the checkbox count
        expect(isTextFieldElement(createInput('text'))).toBe(true);
        expect(isTextFieldElement(document.createElement('textarea'))).toBe(true);
        expect(isTextFieldElement(createInput('checkbox'))).toBe(true);

        // And the range input, the contenteditable div and no element don't
        expect(isTextFieldElement(createInput('range'))).toBe(false);
        expect(isTextFieldElement(createEditable())).toBe(false);
        expect(isTextFieldElement(null)).toBe(false);
    });

    it('counts a text field or a contenteditable element as text entry, but not a range input', () => {
        // Given a contenteditable div, a text input, a range input, a plain div and no element
        // When each of them is checked for text entry
        // Then the contenteditable div and the text input count
        expect(isTextEntryElement(createEditable())).toBe(true);
        expect(isTextEntryElement(createInput('text'))).toBe(true);

        // And the range input doesn't, so shortcuts that stand aside for typing still run on a focused resize handle
        expect(isTextEntryElement(createInput('range'))).toBe(false);
        expect(isTextEntryElement(document.createElement('div'))).toBe(false);
        expect(isTextEntryElement(null)).toBe(false);
    });
});
