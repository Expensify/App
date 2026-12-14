import {renderHook} from '@testing-library/react-native';

import type UseInlineEditDiscardPrompt from '@components/ReportActionItem/MoneyRequestViewFields/useInlineEditDiscardPrompt/types';

import useDiscardChangesConfirmation from '@hooks/useDiscardChangesConfirmation';

jest.mock('@hooks/useDiscardChangesConfirmation', () => ({
    __esModule: true,
    default: jest.fn(() => ({suppressDiscardPrompt: jest.fn()})),
}));

// Jest resolves the native file by default, so the web one is loaded by its full name.
const useInlineEditDiscardPrompt = jest.requireActual<{default: UseInlineEditDiscardPrompt}>(
    '@components/ReportActionItem/MoneyRequestViewFields/useInlineEditDiscardPrompt/index.ts',
).default;

describe('useInlineEditDiscardPrompt on web', () => {
    it('asks nothing and lets every blur save, even with an unsaved edit', () => {
        // Given an inline input on web that holds an edit it has not saved
        const {result} = renderHook(() => useInlineEditDiscardPrompt({hasUnsavedEdit: true, discardEdit: jest.fn(), focusInput: jest.fn()}));

        // When the input is about to lose focus, e.g. to the back button
        // Then no discard prompt is registered and the blur saves the edit, since on web the press that leaves the
        // expense takes focus first, and asking would only add a step before the user can leave
        expect(useDiscardChangesConfirmation).not.toHaveBeenCalled();
        expect(result.current.shouldKeepEditOnBlur()).toBe(false);
    });
});
