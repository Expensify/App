import {act, renderHook} from '@testing-library/react-native';

import useAmountEditingController from '@components/AmountEditingController/hooks/useAmountEditingController';

import type * as NativeNavigation from '@react-navigation/native';

jest.mock('@hooks/useLocalize', () => () => ({
    fromLocaleDigit: (digit: string) => digit,
    toLocaleDigit: (digit: string) => digit,
}));

jest.mock('@react-navigation/native', () => ({
    ...jest.requireActual<typeof NativeNavigation>('@react-navigation/native'),
    useIsFocused: jest.fn(() => true),
}));

const renderController = (value = '123', options: Partial<Parameters<typeof useAmountEditingController>[0]> = {}) => {
    const onInputChange = jest.fn();
    const hook = renderHook(() => useAmountEditingController({value, onInputChange, ...options}));
    return {...hook, onInputChange};
};

describe('useAmountEditingController', () => {
    describe('insertAtSelection', () => {
        it('inserts text at a collapsed caret', () => {
            // Given a controller whose caret sits between "1" and "23"
            const {result, onInputChange} = renderController('123');
            act(() => {
                result.current.handleSelectionChange(1, 1);
            });

            // When text is inserted
            act(() => {
                result.current.insertAtSelection('9');
            });

            // Then the text lands at the caret rather than at the end
            expect(onInputChange).toHaveBeenLastCalledWith('1923');
        });

        it('replaces a selected range', () => {
            // Given a controller with "23" highlighted
            const {result, onInputChange} = renderController('123');
            act(() => {
                result.current.handleSelectionChange(1, 3);
            });

            // When text is inserted
            act(() => {
                result.current.insertAtSelection('9');
            });

            // Then the highlighted range is replaced, as typing over a selection does
            expect(onInputChange).toHaveBeenLastCalledWith('19');
        });

        it('inserts text at the start when the caret is at the start', () => {
            // Given a controller whose caret sits before the first digit
            const {result, onInputChange} = renderController('123');
            act(() => {
                result.current.handleSelectionChange(0, 0);
            });

            // When text is inserted
            act(() => {
                result.current.insertAtSelection('9');
            });

            // Then the text is prepended
            expect(onInputChange).toHaveBeenLastCalledWith('9123');
        });
    });

    describe('deleteBackward', () => {
        it('deletes the character before a collapsed caret', () => {
            // Given a controller whose caret sits between "12" and "3"
            const {result, onInputChange} = renderController('123');
            act(() => {
                result.current.handleSelectionChange(2, 2);
            });

            // When backspace is applied
            act(() => {
                result.current.deleteBackward();
            });

            // Then only the character before the caret is removed
            expect(onInputChange).toHaveBeenLastCalledWith('13');
        });

        it('deletes a selected range', () => {
            // Given a controller with "23" highlighted
            const {result, onInputChange} = renderController('123');
            act(() => {
                result.current.handleSelectionChange(1, 3);
            });

            // When backspace is applied
            act(() => {
                result.current.deleteBackward();
            });

            // Then the whole range is removed and no extra character before it
            expect(onInputChange).toHaveBeenLastCalledWith('1');
        });

        it('does nothing when the caret is at the start', () => {
            // Given a controller whose caret sits before the first digit
            const {result, onInputChange} = renderController('123');
            act(() => {
                result.current.handleSelectionChange(0, 0);
            });

            // When backspace is applied
            act(() => {
                result.current.deleteBackward();
            });

            // Then there is nothing before the caret to delete, so the value is unchanged
            expect(onInputChange).not.toHaveBeenCalled();
            expect(result.current.formattedNumber).toBe('123');
        });
    });

    describe('clearing the value from the parent', () => {
        const renderWithValue = (initialValue: string) =>
            renderHook(({value}: {value: string}) => useAmountEditingController({value, allowNegative: true, decimals: 2}), {initialProps: {value: initialValue}});

        it('keeps a lone sign when the parent passes it back as empty', () => {
            // Given a negative amount whose digits the user deleted, in a form that stores the amount as a number
            const {result, rerender} = renderWithValue('-5.00');
            act(() => {
                result.current.setNumber('-');
            });

            // When the form passes back an empty value, because a sign alone is no number
            rerender({value: ''});

            // Then the sign stays with the caret after it, so the user can type the new digits
            expect(result.current.value).toBe('-');
            expect(result.current.selection).toEqual({start: 1, end: 1});
        });

        it('clears a lone sign when the parent held it and then clears the value', () => {
            // Given a form that stores the amount as text, so it holds the sign the user left
            const {result, rerender} = renderWithValue('-5.00');
            act(() => {
                result.current.setNumber('-');
            });
            rerender({value: '-'});

            // When the form clears the amount
            rerender({value: ''});

            // Then the sign goes too, because the form dropped it on purpose
            expect(result.current.value).toBe('');
            expect(result.current.selection).toEqual({start: 0, end: 0});
        });
    });

    describe('disallowing negative values', () => {
        it('drops a lone sign and reports it, so the editor takes digits again', () => {
            // Given an editor that holds only the sign of a negative amount
            const onInputChange = jest.fn();
            const {result, rerender} = renderHook(({allowNegative}: {allowNegative: boolean}) => useAmountEditingController({value: '', onInputChange, allowNegative, decimals: 2}), {
                initialProps: {allowNegative: true},
            });
            act(() => {
                result.current.setNumber('-');
            });

            // When negative values stop being allowed
            rerender({allowNegative: false});

            // Then the sign is gone and the parent knows, because a digit typed after it would be rejected
            expect(result.current.value).toBe('');
            expect(result.current.selection).toEqual({start: 0, end: 0});
            expect(onInputChange).toHaveBeenLastCalledWith('');
        });
    });

    describe('updateNumber', () => {
        it('updates number and moves caret to end without notifying onInputChange', () => {
            // Given a controller initialized with value "10"
            const {result, onInputChange} = renderController('10');

            // When updateNumber is called imperatively with a new value
            act(() => {
                result.current.updateNumber('25');
            });

            // Then the value is updated synchronously and caret is moved to the end without notifying onInputChange
            expect(result.current.getNumber()).toBe('25');
            expect(result.current.value).toBe('25');
            expect(result.current.formattedNumber).toBe('25');
            expect(result.current.selection).toEqual({start: 2, end: 2});
            expect(onInputChange).not.toHaveBeenCalled();
        });

        it('bypasses validation limits (decimals, maxLength and allowNegative)', () => {
            // Given a controller configured with 2 decimals and no negative input
            const {result} = renderController('10.00', {decimals: 2, maxLength: 5, allowNegative: false});

            // When updateNumber is called imperatively with a negative value having more decimals and digits than allowed
            act(() => {
                result.current.updateNumber('-123456.789');
            });

            // Then the canonical value is applied directly without being constrained by validation rules
            expect(result.current.getNumber()).toBe('-123456.789');
            expect(result.current.value).toBe('-123456.789');
            expect(result.current.selection).toEqual({start: 11, end: 11});
        });
    });
});
