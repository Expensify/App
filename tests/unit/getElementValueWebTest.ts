import type * as GetElementValueModule from '@libs/getElementValue';

// Jest resolves the native file for the bare path, and this covers the web one
const getElementValue = jest.requireActual<typeof GetElementValueModule>('@libs/getElementValue/index.web').default;

describe('getElementValue on web', () => {
    it('reads the text of a field that is not an input element', () => {
        // Given an editor like the markdown one, a div that keeps its text in `value`, which Ctrl+Enter saves
        const editor = Object.assign(document.createElement('div'), {value: 'Prompt'});

        // When its value is read
        const value = getElementValue(editor);

        // Then the typed text is returned
        expect(value).toBe('Prompt');
    });

    it('returns undefined for an element without a value', () => {
        // Given an element that holds no text, so Ctrl+Enter has to leave the key to the browser
        const element = document.createElement('div');

        // When its value is read
        const value = getElementValue(element);

        // Then there is nothing to save
        expect(value).toBeUndefined();
    });
});
