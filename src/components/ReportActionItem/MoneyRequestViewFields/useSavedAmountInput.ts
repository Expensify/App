/**
 * The state of an amount input on the expense view that edits a saved amount in place: it shows the saved amount,
 * keeps what the user types while they type, and saves it when the input is left. Shared by the amount and tax amount
 * inputs so both treat an untouched, cleared or invalid input the same way.
 */
import isTextInputRef from '@components/TextInput/BaseTextInput/isTextInputRef';
import type {BaseTextInputRef} from '@components/TextInput/BaseTextInput/types';

import useInlineEditDiscardPrompt from '@hooks/useInlineEditDiscardPrompt';
import useMirroredInputValue from '@hooks/useMirroredInputValue';

import {convertToFrontendAmountAsString} from '@libs/CurrencyUtils';
import {getBackendAmountFromInput} from '@libs/MoneyRequestUtils';

import type {RefObject} from 'react';

import {useRef, useState} from 'react';

type UseSavedAmountInputParams = {
    /** Saved amount, signed and in the smallest currency unit */
    amount: number;

    /**
     * Whether the amount is a placeholder the user has yet to enter, e.g. while its receipt is scanned or after the scan
     * failed. The input then starts empty and saves any amount typed, even one equal to the placeholder.
     */
    isAmountPlaceholder?: boolean;

    /** Currency of the amount. An edit in progress is dropped when it changes, since what was typed was an amount in the old one */
    currency: string;

    /** Decimals of the amount's currency */
    decimals: number;

    /** Error for an amount the user typed, or an empty string when it can be saved */
    getAmountError: (newAmount: number) => string;

    /** Saves a valid typed amount that differs from the saved one */
    onSave: (newAmount: number) => void | Promise<void>;
};

type UseSavedAmountInputResult = {
    /** What the input holds */
    inputValue: string;

    /** Error for what the user typed, or an empty string */
    inputError: string;

    /** Key for the input, which keeps what is typed in its own state and so is remounted to show an amount the user didn't type */
    inputKey: string;

    /** For the input's focus */
    startEditing: () => void;

    /** For the input's change: takes what the user typed, saving it right away when the input is not focused, as with the flip button */
    applyTypedAmount: (typedAmount: string) => void;

    /** For the input's blur: validates and saves what the user typed */
    saveTypedAmount: () => void;

    /** For the input's ref, which `blurInput` acts on */
    inputRef: RefObject<BaseTextInputRef | null>;

    /** For the input's submit: the input submits rather than blurs on Enter, so this blurs it to save the typed amount */
    blurInput: () => void;
};

function useSavedAmountInput({amount, isAmountPlaceholder = false, currency, decimals, getAmountError, onSave}: UseSavedAmountInputParams): UseSavedAmountInputResult {
    const savedValue = isAmountPlaceholder ? '' : `${amount < 0 ? '-' : ''}${convertToFrontendAmountAsString(Math.abs(amount), decimals)}`;
    const {inputValue, setInputValue, isFocused, isEdited, startEditing, finishEditing, discardEditing} = useMirroredInputValue(savedValue);
    const [inputError, setInputError] = useState('');
    const [shownSavedValue, setShownSavedValue] = useState(savedValue);
    const [shownCurrency, setShownCurrency] = useState(currency);
    const [resetCount, setResetCount] = useState(0);
    // A focused input the user has not typed in follows the saved amount too. The input keeps its own text while focused,
    // so it is remounted and the edit ended: left as it was, a change of currency would cut that text to the new
    // currency's decimals and count the cut as something the user typed. A change of currency ends the edit even when
    // the user has typed, since what they typed was an amount in the old currency.
    const hasCurrencyChanged = shownCurrency !== currency;
    const isUntouched = inputValue === savedValue;
    if (hasCurrencyChanged || (shownSavedValue !== savedValue && (!isFocused || isUntouched))) {
        if (isFocused) {
            finishEditing();
        }
        if (hasCurrencyChanged) {
            setShownCurrency(currency);
            setInputValue(savedValue);
            setResetCount((count) => count + 1);
        }
        setShownSavedValue(savedValue);
        setInputError('');
    }

    const showSavedAmount = () => {
        setInputValue(savedValue);
        setResetCount((count) => count + 1);
    };

    // A placeholder is not an amount the user entered, so an amount typed over it is saved even when it is the same.
    const isSavedAmount = (newAmount: number) => !isAmountPlaceholder && newAmount === amount;

    const inputRef = useRef<BaseTextInputRef>(null);
    const inputAmount = getBackendAmountFromInput(inputValue);
    const {shouldKeepEditOnBlur} = useInlineEditDiscardPrompt({
        // A cleared input or the saved amount is not saved when the input is left, so leaving the expense loses nothing.
        hasUnsavedEdit: isEdited && inputAmount !== null && !isSavedAmount(inputAmount),
        discardEdit: () => {
            discardEditing();
            setInputError('');
            showSavedAmount();
        },
        focusInput: () => {
            if (!isTextInputRef(inputRef.current)) {
                return;
            }
            inputRef.current.focus();
        },
    });

    const saveAmount = (typedAmount: string) => {
        const newAmount = getBackendAmountFromInput(typedAmount);
        // A saved expense always has the amount, so a cleared input goes back to the saved one.
        if (newAmount === null) {
            setInputError('');
            showSavedAmount();
            return;
        }
        const amountError = getAmountError(newAmount);
        if (amountError) {
            setInputError(amountError);
            return;
        }
        setInputError('');
        if (isSavedAmount(newAmount)) {
            showSavedAmount();
            return;
        }
        onSave(newAmount);
    };

    const saveTypedAmount = () => {
        if (shouldKeepEditOnBlur()) {
            return;
        }
        const typedAmount = finishEditing();
        // Leaving the input untouched is not an edit, so it neither validates nor saves.
        if (typedAmount === undefined) {
            return;
        }
        saveAmount(typedAmount);
    };

    const applyTypedAmount = (typedAmount: string) => {
        if (isFocused) {
            setInputValue(typedAmount);
            setInputError('');
            return;
        }
        // An input that isn't focused only changes on the user's behalf through the flip button, which has no blur to
        // save it. The input also reformats an amount it can't hold as it mounts, e.g. one with too many digits loses its
        // cents, and that is not an edit, so anything but a change of sign is left out of the expense.
        const typedBackendAmount = getBackendAmountFromInput(typedAmount);
        const isSignFlip = !isAmountPlaceholder && typedBackendAmount !== null && typedBackendAmount === -amount;
        if (!isSignFlip) {
            return;
        }
        setInputValue(typedAmount);
        setInputError('');
        saveAmount(typedAmount);
    };

    const blurInput = () => {
        if (!isTextInputRef(inputRef.current)) {
            return;
        }
        inputRef.current.blur();
    };

    return {inputValue, inputError, inputKey: `${shownSavedValue}-${resetCount}`, startEditing, applyTypedAmount, saveTypedAmount, inputRef, blurInput};
}

export default useSavedAmountInput;
