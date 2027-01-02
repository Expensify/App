import type * as FormElementUtilsModule from '@libs/FormElementUtils';
import getHadTabNavigation, {resetForTests, setupHadTabNavigation, teardownHadTabNavigation} from '@libs/hadTabNavigation/index.web';

// Jest resolves bare imports to the native versions, which ignore DOM elements and events.
jest.mock('@libs/FormElementUtils', () => jest.requireActual<typeof FormElementUtilsModule>('@libs/FormElementUtils/index.web'));

function createInput(type: string) {
    const input = document.createElement('input');
    input.type = type;
    document.body.appendChild(input);
    return input;
}

function pressKey(target: EventTarget, key: string) {
    target.dispatchEvent(new KeyboardEvent('keydown', {key, bubbles: true}));
}

describe('hadTabNavigation', () => {
    beforeEach(() => {
        resetForTests();
        setupHadTabNavigation();
    });

    afterEach(() => {
        teardownHadTabNavigation();
        document.body.innerHTML = '';
    });

    it('keeps Tab navigation while the arrow keys move a focused range input', () => {
        // Given a resize handle's range input reached with Tab
        const slider = createInput('range');
        pressKey(document, 'Tab');

        // When the arrow keys resize with it
        pressKey(slider, 'ArrowLeft');
        pressKey(slider, 'ArrowRight');

        // Then the user is still navigating by keyboard, since only typing keys end it
        expect(getHadTabNavigation()).toBe(true);
    });

    it('ends Tab navigation when a typing key is pressed on a focused range input', () => {
        // Given a resize handle's range input reached with Tab
        const slider = createInput('range');
        pressKey(document, 'Tab');

        // When a letter is typed on it
        pressKey(slider, 'a');

        // Then Tab navigation ends, as on any element that takes no typing, since nothing is entered into a slider
        expect(getHadTabNavigation()).toBe(false);
    });

    it('keeps Tab navigation while typing in a text field', () => {
        // Given a text input reached with Tab
        const textInput = createInput('text');
        pressKey(document, 'Tab');

        // When a letter is typed into it
        pressKey(textInput, 'a');

        // Then the user is still navigating by keyboard, since typing in a field is data entry, not a switch to the mouse
        expect(getHadTabNavigation()).toBe(true);
    });
});
