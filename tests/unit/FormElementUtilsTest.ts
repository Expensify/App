import {isNonRangeInputOrEditable, isNonRangeInputOrTextarea} from '@libs/FormElementUtils';

function createInput(type: string) {
    const input = document.createElement('input');
    input.type = type;
    return input;
}

describe('FormElementUtils', () => {
    it('counts every input but a range input and a textarea, and contenteditable only in the editable check', () => {
        // Given a range input, a text input, a checkbox, a textarea and a contenteditable div
        const editable = document.createElement('div');
        editable.contentEditable = 'true';

        // When the shortcut and focus checks ask whether each of them takes typing
        // Then the text input, the textarea and the checkbox count, as every input did before sliders were told apart,
        // but not the slider, which takes no typing, nor contenteditable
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
