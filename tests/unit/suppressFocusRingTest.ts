/** Regression coverage for focus-ring suppression across document and window focus changes. */
import suppressFocusRing, {isFocusRingSuppressed} from '@libs/suppressFocusRing/index.web';

describe('suppressFocusRing', () => {
    afterEach(() => {
        document.body.innerHTML = '';
        jest.restoreAllMocks();
    });

    it('ignores targets that cannot own a DOM focus ring', () => {
        // Given a non-element target passed through the platform-neutral contract
        const target = document.createTextNode('Not a focus target');

        // When suppression is requested for that target
        expect(() => suppressFocusRing(target)).not.toThrow();

        // Then no focus-ring suppression is reported
        expect(isFocusRingSuppressed(target)).toBe(false);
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
        expect(removeEventListener).toHaveBeenCalledWith('keydown', expect.any(Function));
        button.focus();
        expect(isFocusRingSuppressed(button)).toBe(false);
    });

    it.each([false, true])('clears suppression on prevented Tab without moving focus when Shift=%s', (shiftKey) => {
        // Given a focused control with repeated suppression and no other tabbable controls
        const button = document.createElement('button');
        document.body.appendChild(button);
        button.focus();
        const onBlur = jest.fn();
        button.addEventListener('blur', onBlur);
        const removeEventListener = jest.spyOn(button, 'removeEventListener');
        suppressFocusRing(button);
        suppressFocusRing(button);
        button.dispatchEvent(new FocusEvent('blur'));
        onBlur.mockClear();

        // When non-Tab keys are pressed, suppression remains until keyboard navigation starts
        button.dispatchEvent(new KeyboardEvent('keydown', {key: 'ArrowDown', bubbles: true}));
        expect(isFocusRingSuppressed(button)).toBe(true);
        expect(removeEventListener).not.toHaveBeenCalled();
        const tabEvent = new KeyboardEvent('keydown', {key: 'Tab', shiftKey, bubbles: true, cancelable: true});
        tabEvent.preventDefault();
        button.dispatchEvent(tabEvent);

        // Then Tab restores the ring and removes both listener pairs without requiring blur or another getter call
        expect(document.activeElement).toBe(button);
        expect(onBlur).not.toHaveBeenCalled();
        expect(isFocusRingSuppressed(button)).toBe(false);
        expect(removeEventListener).toHaveBeenCalledWith('blur', expect.any(Function));
        expect(removeEventListener).toHaveBeenCalledWith('keydown', expect.any(Function));
        expect(removeEventListener).toHaveBeenCalledTimes(4);
    });
});
