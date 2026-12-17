/**
 * Mirrors a value stored in Onyx in local state for a controlled text input. Feeding the stored value straight to the
 * input lets a write that lands mid-typing overwrite what the user typed and move the caret, so the input shows the
 * mirror instead, which picks up outside changes to the stored value until the user types in it.
 */
import {useState} from 'react';

type UseMirroredInputValueResult = {
    /** What the input shows */
    inputValue: string;

    /** Sets what the input shows, as the user types */
    setInputValue: (value: string) => void;

    /** Whether the input is being edited */
    isFocused: boolean;

    /** Whether the input is being edited and holds something `finishEditing` would hand back */
    isEdited: boolean;

    /** Starts an edit. Outside changes to the stored value are held off while the input holds something other than the stored value */
    startEditing: () => void;

    /**
     * Ends the edit. Returns what the input holds when it differs from the stored value the edit started from, and
     * `undefined` when it does not, in which case the input goes back to showing the stored value.
     */
    finishEditing: () => string | undefined;

    /** Ends the edit and drops what the input holds, so it shows the stored value again */
    discardEditing: () => void;
};

/**
 * @param onStoredValueShown - Called when an outside change to the stored value replaces what the input shows, e.g. to
 * drop an error that was about the replaced text
 */
function useMirroredInputValue(storedValue: string, onStoredValueShown?: () => void): UseMirroredInputValueResult {
    const [isFocused, setIsFocused] = useState(false);
    const [inputValue, setInputValue] = useState(storedValue);
    const [prevStoredValue, setPrevStoredValue] = useState(storedValue);
    const [valueAtFocus, setValueAtFocus] = useState<string>();

    // Synced during render rather than in an effect, to avoid a render pass that shows the stale value. A focused input
    // still showing the stored value holds no edit, so it follows the stored value too rather than show an outdated one.
    // One holding a typed or refused value keeps it, since that is the user's pending edit.
    if (storedValue !== prevStoredValue) {
        setPrevStoredValue(storedValue);
        if (!isFocused || inputValue === valueAtFocus) {
            setInputValue(storedValue);
            setValueAtFocus(storedValue);
            onStoredValueShown?.();
        }
    }

    const startEditing = () => {
        setIsFocused(true);
        // The stored value rather than what the input holds: a value a caller refused stays in the input, and leaving the
        // input again without typing must hand it back so it is refused again, not dropped for the stored value.
        setValueAtFocus(storedValue);
    };

    const finishEditing = () => {
        setIsFocused(false);
        if (inputValue !== valueAtFocus) {
            return inputValue;
        }
        // The user may have typed the value back to what it was while an outside change was held off, and nothing else brings that change in.
        setInputValue(storedValue);
        return undefined;
    };

    const discardEditing = () => {
        setIsFocused(false);
        setInputValue(storedValue);
    };

    return {inputValue, setInputValue, isFocused, isEdited: isFocused && inputValue !== valueAtFocus, startEditing, finishEditing, discardEditing};
}

export default useMirroredInputValue;
