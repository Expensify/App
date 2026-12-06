import {isRangeInput, isRangeInputKey, isTextEntryElement, isTextFieldElement} from '@libs/RangeInputUtils';

function createInput(type: string) {
    const input = document.createElement('input');
    input.type = type;
    return input;
}

describe('RangeInputUtils', () => {
    it('tells a range input apart from other inputs and elements', () => {
        // Given a range input, a text input and a div
        // When they are checked
        // Then only the range input counts as one, so only sliders get their own handling of the keys
        expect(isRangeInput(createInput('range'))).toBe(true);
        expect(isRangeInput(createInput('text'))).toBe(false);
        expect(isRangeInput(document.createElement('div'))).toBe(false);
        expect(isRangeInput(null)).toBe(false);
    });

    it('counts only the plain keys a range input moves its value with', () => {
        // Given the keys a slider moves its value with, and keys it leaves alone
        // When they are checked
        // Then only the plain value keys count, so modified keys and Enter, Space or Escape keep reaching shortcuts
        expect(isRangeInputKey({key: 'ArrowLeft', altKey: false, ctrlKey: false, metaKey: false, shiftKey: false})).toBe(true);
        expect(isRangeInputKey({key: 'PageDown', altKey: false, ctrlKey: false, metaKey: false, shiftKey: false})).toBe(true);
        expect(isRangeInputKey({key: 'ArrowLeft', altKey: false, ctrlKey: false, metaKey: false, shiftKey: true})).toBe(false);
        expect(isRangeInputKey({key: 'Enter', altKey: false, ctrlKey: false, metaKey: false, shiftKey: false})).toBe(false);
        expect(isRangeInputKey({key: 'Escape', altKey: false, ctrlKey: false, metaKey: false, shiftKey: false})).toBe(false);
    });

    it('counts inputs other than sliders and a textarea as text fields, but not contenteditable', () => {
        // Given a range input, a text input, a textarea and a contenteditable div
        const editable = document.createElement('div');
        editable.contentEditable = 'true';

        // When they are checked
        // Then only the text input and the textarea count, since those are the fields that open the virtual keyboard and
        // that focus traps and the composer leave alone, while a slider is handled like any other non-text element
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
