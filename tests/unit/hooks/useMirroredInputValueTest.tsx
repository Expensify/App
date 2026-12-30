import {act, renderHook} from '@testing-library/react-native';

import useMirroredInputValue from '@hooks/useMirroredInputValue';

describe('useMirroredInputValue', () => {
    it('follows the stored value while the input is not being edited', () => {
        // Given an input showing a stored value that nobody is editing
        const {result, rerender} = renderHook(({storedValue}: {storedValue: string}) => useMirroredInputValue(storedValue), {initialProps: {storedValue: 'Coffee'}});
        expect(result.current.inputValue).toBe('Coffee');

        // When the stored value changes from somewhere else, such as SmartScan or another device
        rerender({storedValue: 'Coffee Shop'});

        // Then the input shows the new value
        expect(result.current.inputValue).toBe('Coffee Shop');
    });

    it('keeps what the user typed when the stored value changes mid-edit', () => {
        // Given an input the user is typing in
        const {result, rerender} = renderHook(({storedValue}: {storedValue: string}) => useMirroredInputValue(storedValue), {initialProps: {storedValue: 'Coffee'}});
        act(() => result.current.startEditing());
        act(() => result.current.setInputValue('Coffee and cake'));

        // When a write lands on the stored value before the user is done
        rerender({storedValue: 'Coffee Shop'});

        // Then the typed text stays, since replacing it would throw away the edit and move the caret
        expect(result.current.isFocused).toBe(true);
        expect(result.current.inputValue).toBe('Coffee and cake');
    });

    it('reports what was typed when the edit ends, and nothing when the input was left as it was', () => {
        // Given an input the user focuses twice, typing only the second time
        const {result} = renderHook(({storedValue}: {storedValue: string}) => useMirroredInputValue(storedValue), {initialProps: {storedValue: 'Coffee'}});
        let untouchedResult: string | undefined = 'not called';
        act(() => result.current.startEditing());
        act(() => {
            untouchedResult = result.current.finishEditing();
        });
        let typedResult: string | undefined;
        act(() => result.current.startEditing());
        act(() => result.current.setInputValue('Tea'));
        act(() => {
            typedResult = result.current.finishEditing();
        });

        // Then only the second edit hands back a value, so a caller never saves a field the user merely tabbed through
        expect(untouchedResult).toBeUndefined();
        expect(typedResult).toBe('Tea');
    });

    it('reports a value left in the input again when the input is focused and left without typing', () => {
        // Given an input whose typed value a caller refused, so it stays in the input while the stored value is unchanged
        const {result} = renderHook(({storedValue}: {storedValue: string}) => useMirroredInputValue(storedValue), {initialProps: {storedValue: 'Coffee'}});
        act(() => result.current.startEditing());
        act(() => result.current.setInputValue(''));
        act(() => {
            result.current.finishEditing();
        });

        // When the input is focused and left again without typing
        let secondResult: string | undefined = 'not called';
        act(() => result.current.startEditing());
        act(() => {
            secondResult = result.current.finishEditing();
        });

        // Then the refused value is reported again and stays in the input, so the caller keeps refusing it instead of the
        // stored value quietly coming back
        expect(secondResult).toBe('');
        expect(result.current.inputValue).toBe('');
    });

    it('keeps a refused value when the stored value changes while its input is focused again', () => {
        // Given a refused value left in the input
        const {result, rerender} = renderHook(({storedValue}: {storedValue: string}) => useMirroredInputValue(storedValue), {initialProps: {storedValue: 'Coffee'}});
        act(() => result.current.startEditing());
        act(() => result.current.setInputValue(''));
        act(() => {
            result.current.finishEditing();
        });

        // When the input is focused and the stored value changes before the user types
        act(() => result.current.startEditing());
        rerender({storedValue: 'Tea House'});

        // Then the refused value stays in the input, since it is the user's pending edit, and leaving reports it again
        expect(result.current.inputValue).toBe('');
        let editResult: string | undefined = 'not called';
        act(() => {
            editResult = result.current.finishEditing();
        });
        expect(editResult).toBe('');
    });

    it('follows a stored value that changes while the untouched input is focused', () => {
        // Given an input that is focused but not typed in
        const {result, rerender} = renderHook(({storedValue}: {storedValue: string}) => useMirroredInputValue(storedValue), {initialProps: {storedValue: 'Coffee'}});
        act(() => result.current.startEditing());

        // When the stored value changes meanwhile, and the input is then left
        rerender({storedValue: 'Coffee Shop'});
        const showsWhileFocused = result.current.inputValue;
        let editResult: string | undefined;
        act(() => {
            editResult = result.current.finishEditing();
        });

        // Then the input shows the new value at once, since there is no edit to protect, and leaving it reports no edit
        // so the old value is never written back over the new one
        expect(showsWhileFocused).toBe('Coffee Shop');
        expect(editResult).toBeUndefined();
        expect(result.current.inputValue).toBe('Coffee Shop');
    });

    it('follows the stored value again once the input is left', () => {
        // Given an input that was edited and then left
        const {result, rerender} = renderHook(({storedValue}: {storedValue: string}) => useMirroredInputValue(storedValue), {initialProps: {storedValue: 'Coffee'}});
        act(() => result.current.startEditing());
        act(() => result.current.setInputValue('Tea'));
        act(() => {
            result.current.finishEditing();
        });

        // When the stored value changes afterwards
        rerender({storedValue: 'Tea House'});

        // Then the input picks it up
        expect(result.current.isFocused).toBe(false);
        expect(result.current.inputValue).toBe('Tea House');
    });

    it('counts an input as edited only while it holds something the edit would hand back', () => {
        // Given an input the user focuses
        const {result} = renderHook(({storedValue}: {storedValue: string}) => useMirroredInputValue(storedValue), {initialProps: {storedValue: 'Coffee'}});
        act(() => result.current.startEditing());

        // Then focusing alone is not an edit, so leaving the expense right away asks nothing
        expect(result.current.isEdited).toBe(false);

        // When the user types
        act(() => result.current.setInputValue('Tea'));

        // Then the input holds an edit
        expect(result.current.isEdited).toBe(true);

        // When the user types the stored value back
        act(() => result.current.setInputValue('Coffee'));

        // Then there is no edit left, the same as finishEditing would report
        expect(result.current.isEdited).toBe(false);

        // When the user types again and leaves the input
        act(() => result.current.setInputValue('Tea'));
        act(() => {
            result.current.finishEditing();
        });

        // Then the edit is over, since leaving the input already handed it back to be saved
        expect(result.current.isEdited).toBe(false);
    });

    it('drops what was typed and shows the stored value again when the edit is discarded', () => {
        // Given an input the user is typing in
        const {result} = renderHook(({storedValue}: {storedValue: string}) => useMirroredInputValue(storedValue), {initialProps: {storedValue: 'Coffee'}});
        act(() => result.current.startEditing());
        act(() => result.current.setInputValue('Tea House'));

        // When the edit is discarded
        act(() => result.current.discardEditing());

        // Then the edit is over and the input shows the stored value, so a caller does not have to put it back itself
        expect(result.current.isFocused).toBe(false);
        expect(result.current.isEdited).toBe(false);
        expect(result.current.inputValue).toBe('Coffee');
    });
});
