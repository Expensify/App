import {act, renderHook} from '@testing-library/react-native';

import type {BaseTextInputRef} from '@components/TextInput/BaseTextInput/types';

import type {FocusComposerWithDelay} from '@libs/focusComposerWithDelay/types';

import useActiveFieldRefocus from '@pages/iou/request/step/IOURequestStepConfirmation/useActiveFieldRefocus';

import CONST from '@src/CONST';

import createMock from '../../utils/createMock';

type FocusTarget = () => BaseTextInputRef | null;

const mockFocus = jest.fn();
const mockFocusComposerWithDelay = jest.fn<FocusComposerWithDelay, [FocusTarget, number, () => boolean]>(() => mockFocus);
const mockBlurListeners = new Set<() => void>();
let mockIsScreenFocused = true;

jest.mock('@libs/focusComposerWithDelay', () => ({
    __esModule: true,
    default: (target: FocusTarget, delay: number, canFocusAfterDelay: () => boolean) => mockFocusComposerWithDelay(target, delay, canFocusAfterDelay),
}));
jest.mock('@libs/shouldForceKeyboardIfAlreadyFocused', () => ({
    __esModule: true,
    default: () => true,
}));
jest.mock('@react-navigation/native', () => ({
    useNavigation: () => ({
        addListener: (event: string, listener: () => void) => {
            if (event === 'blur') {
                mockBlurListeners.add(listener);
            }
            return () => mockBlurListeners.delete(listener);
        },
        isFocused: () => mockIsScreenFocused,
    }),
}));

function createTextInput(isFocused: boolean): BaseTextInputRef {
    return createMock<BaseTextInputRef>({isFocused: () => isFocused, focus: jest.fn()});
}

/** Runs Cancel and returns what focusComposerWithDelay received, so a test can read the input it would focus once the prompt closed */
function cancelPrompt(refocusActiveField: () => void) {
    act(() => refocusActiveField());
    const [target, delay, canFocusAfterDelay] = mockFocusComposerWithDelay.mock.lastCall ?? [];
    return {target, delay, canFocusAfterDelay};
}

describe('useActiveFieldRefocus', () => {
    beforeEach(() => {
        mockFocus.mockClear();
        mockFocusComposerWithDelay.mockClear();
        mockBlurListeners.clear();
        mockIsScreenFocused = true;
    });

    it('focuses the input of the field the user was typing in', () => {
        // Given the user was typing in the merchant input when the discard prompt opened
        const merchantInput = createTextInput(false);
        const {result} = renderHook(() => useActiveFieldRefocus());
        act(() => result.current.setActiveField({current: merchantInput}));

        // When they cancel the prompt
        const {target, delay} = cancelPrompt(result.current.refocusActiveField);

        // Then the merchant input gets the cursor back once the prompt has closed, and the keyboard is asked for again because iOS can
        // keep a read-only input focused after its keyboard went away
        expect(target?.()).toBe(merchantInput);
        expect(delay).toBe(CONST.COMPOSER_FOCUS_DELAY);
        expect(mockFocus).toHaveBeenCalledWith(true, undefined, true);
    });

    it('focuses the field the user moved to last', () => {
        // Given the user typed an amount, then moved on to the description
        const amountInput = createTextInput(false);
        const descriptionInput = createTextInput(false);
        const {result} = renderHook(() => useActiveFieldRefocus());
        act(() => result.current.setActiveField({current: amountInput}));
        act(() => result.current.setActiveField({current: descriptionInput}));

        // When they cancel the prompt
        const {target} = cancelPrompt(result.current.refocusActiveField);

        // Then the description, not the amount, gets the cursor back
        expect(target?.()).toBe(descriptionInput);
    });

    it('focuses nothing after the user opened a field list', () => {
        // Given the user typed a merchant, then opened the category list
        const merchantInput = createTextInput(false);
        const {result} = renderHook(() => useActiveFieldRefocus());
        act(() => result.current.setActiveField({current: merchantInput}));
        act(() => result.current.setActiveField());

        // When they cancel the prompt
        const {target} = cancelPrompt(result.current.refocusActiveField);

        // Then no input takes the cursor, because the user had left the merchant field
        expect(target?.()).toBeNull();
    });

    it('focuses nothing after the user moved on to another control of the form', () => {
        // Given the user typed a merchant, then tabbed to the date or a category row, so focus reached the form without landing on the merchant input
        const merchantInput = createTextInput(false);
        const {result} = renderHook(() => useActiveFieldRefocus());
        act(() => result.current.setActiveField({current: merchantInput}));
        act(() => result.current.clearActiveFieldUnlessFocused());

        // When they cancel the prompt
        const {target} = cancelPrompt(result.current.refocusActiveField);

        // Then no input takes the cursor, so focus stays on the control the user had moved to
        expect(target?.()).toBeNull();
    });

    it('keeps the field when the focus that reached the form is its own input', () => {
        // Given the user focused the merchant input, whose focus event reaches the form after the input reported itself
        const merchantInput = createTextInput(true);
        const {result} = renderHook(() => useActiveFieldRefocus());
        act(() => result.current.setActiveField({current: merchantInput}));
        act(() => result.current.clearActiveFieldUnlessFocused());

        // When they cancel the prompt
        const {target} = cancelPrompt(result.current.refocusActiveField);

        // Then the merchant input still gets the cursor back
        expect(target?.()).toBe(merchantInput);
    });

    it('focuses nothing after the user left the form screen', () => {
        // Given the user typed a merchant, then went to another page or tab, which blurs the form screen
        const merchantInput = createTextInput(false);
        const {result} = renderHook(() => useActiveFieldRefocus());
        act(() => result.current.setActiveField({current: merchantInput}));
        act(() => {
            for (const listener of mockBlurListeners) {
                listener();
            }
        });

        // When they come back and cancel the prompt
        const {target} = cancelPrompt(result.current.refocusActiveField);

        // Then no input takes the cursor, because the field they were typing in belongs to a visit they already ended
        expect(target?.()).toBeNull();
    });

    it('focuses nothing when the field input has unmounted', () => {
        // Given the user was typing in an input that has since unmounted, so React set its ref to null
        const {result} = renderHook(() => useActiveFieldRefocus());
        act(() => result.current.setActiveField({current: null}));

        // When they cancel the prompt
        const {target} = cancelPrompt(result.current.refocusActiveField);

        // Then there is no input to focus
        expect(target?.()).toBeNull();
    });

    it('focuses nothing when the field reports a form element instead of a text input', () => {
        // Given the field's ref holds a form element, which the input ref type also allows but which can't take the cursor
        const formElement: BaseTextInputRef = createMock<HTMLFormElement>({});
        const {result} = renderHook(() => useActiveFieldRefocus());
        act(() => result.current.setActiveField({current: formElement}));

        // When they cancel the prompt
        const {target} = cancelPrompt(result.current.refocusActiveField);

        // Then nothing is handed over to be focused
        expect(target?.()).toBeNull();
    });

    it('skips the focus when the form screen lost focus before the delay ended', () => {
        // Given the user was typing in the merchant input and cancelled the prompt
        const {result} = renderHook(() => useActiveFieldRefocus());
        act(() => result.current.setActiveField({current: createTextInput(false)}));
        const {canFocusAfterDelay} = cancelPrompt(result.current.refocusActiveField);

        // When another page covers the form before the delay is up
        mockIsScreenFocused = false;

        // Then the focus is called off, so the keyboard doesn't open under that page
        expect(canFocusAfterDelay?.()).toBe(false);
    });

    it('stops listening for the screen blur on unmount', () => {
        // Given the hook subscribed to the form screen's blur
        const {unmount} = renderHook(() => useActiveFieldRefocus());
        expect(mockBlurListeners.size).toBe(1);

        // When the form unmounts
        unmount();

        // Then the subscription is removed, so it can't outlive the form
        expect(mockBlurListeners.size).toBe(0);
    });
});
