/** Regression coverage for focus-ring suppression across document and window focus changes. */
import type * as DomUtils from '@libs/DomUtils';
import suppressFocusRing, {isFocusRingSuppressed} from '@libs/suppressFocusRing';

jest.mock('@libs/DomUtils', () => jest.requireActual<typeof DomUtils>('../../src/libs/DomUtils/index.ts'));

describe('suppressFocusRing', () => {
    afterEach(() => {
        document.body.innerHTML = '';
        jest.restoreAllMocks();
    });

    it('preserves suppression during retained-focus blur, then clears on genuine focus departure', () => {
        // Given an automatically focused control whose ring should stay hidden when switching tabs
        const button = document.createElement('button');
        const nextButton = document.createElement('button');
        document.body.append(button, nextButton);
        button.focus();
        const removeEventListener = jest.spyOn(button, 'removeEventListener');
        suppressFocusRing(button);

        // When window focus is lost but the document still considers this control active
        button.dispatchEvent(new FocusEvent('blur'));

        // Then suppression survives, including its listener for a later real departure
        expect(document.activeElement).toBe(button);
        expect(isFocusRingSuppressed(button)).toBe(true);
        expect(removeEventListener).not.toHaveBeenCalled();

        // When focus actually moves to another control
        nextButton.focus();

        // Then the original control can show its ring again on the next keyboard visit
        expect(isFocusRingSuppressed(button)).toBe(false);
        expect(removeEventListener).toHaveBeenCalledWith('blur', expect.any(Function));
        button.focus();
        expect(isFocusRingSuppressed(button)).toBe(false);
    });

    it('allows repeated explicit cleanup while the control remains focused', () => {
        // Given a focused control with a retained-focus blur that did not end suppression
        const button = document.createElement('button');
        document.body.appendChild(button);
        button.focus();
        const cleanup = suppressFocusRing(button);
        button.dispatchEvent(new FocusEvent('blur'));

        // When the owner closes or unmounts without moving focus first
        cleanup();
        cleanup();

        // Then disposal clears suppression even though blur alone would have preserved it
        expect(document.activeElement).toBe(button);
        expect(isFocusRingSuppressed(button)).toBe(false);
    });
});
