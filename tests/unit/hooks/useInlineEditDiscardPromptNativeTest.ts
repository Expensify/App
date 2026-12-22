import {act, renderHook} from '@testing-library/react-native';

import useInlineEditDiscardPrompt from '@components/ReportActionItem/MoneyRequestViewFields/useInlineEditDiscardPrompt';

import type UseDiscardChangesConfirmationOptions from '@hooks/useDiscardChangesConfirmation/types';

import CONST from '@src/CONST';

// The prompt itself is covered by the useDiscardChangesConfirmation tests; here only what the hook does with its answer matters.
let mockDiscardPrompt: UseDiscardChangesConfirmationOptions | undefined;
jest.mock('@hooks/useDiscardChangesConfirmation', () => ({
    __esModule: true,
    default: (options: UseDiscardChangesConfirmationOptions) => {
        mockDiscardPrompt = options;
        return {suppressDiscardPrompt: jest.fn()};
    },
}));

describe('useInlineEditDiscardPrompt on native', () => {
    beforeEach(() => {
        jest.useFakeTimers();
    });

    afterEach(() => {
        jest.useRealTimers();
    });

    it('focuses the input again only once the cancelled prompt has finished hiding', () => {
        // Given an inline input with an unsaved edit whose discard prompt is open
        const focusInput = jest.fn();
        renderHook(() => useInlineEditDiscardPrompt({hasUnsavedEdit: true, discardEdit: jest.fn(), focusInput}));

        // When the user cancels the prompt
        act(() => mockDiscardPrompt?.onCancel?.());

        // Then the input is not focused right away, since the prompt is still hiding and iOS drops a focus that lands
        // during it, which would leave the typed text in a field that has no focus and never saves
        expect(focusInput).not.toHaveBeenCalled();

        // When the hide animation has had time to end
        act(() => jest.advanceTimersByTime(CONST.ANIMATED_TRANSITION));

        // Then the input is focused, so the user carries on with the edit
        expect(focusInput).toHaveBeenCalledTimes(1);
    });

    it('does not focus an input that went away while the cancelled prompt was hiding', () => {
        // Given an inline input whose discard prompt the user cancels
        const focusInput = jest.fn();
        const {unmount} = renderHook(() => useInlineEditDiscardPrompt({hasUnsavedEdit: true, discardEdit: jest.fn(), focusInput}));
        act(() => mockDiscardPrompt?.onCancel?.());

        // When the input unmounts before the prompt has finished hiding
        unmount();
        act(() => jest.advanceTimersByTime(CONST.ANIMATED_TRANSITION));

        // Then nothing is focused, since there is no input left to focus
        expect(focusInput).not.toHaveBeenCalled();
    });
});
