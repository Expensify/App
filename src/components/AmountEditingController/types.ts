type AmountEditingRef = {
    clearSelection: () => void;
    updateNumber: (newNumber: string) => void;
    getNumber: () => string;
};

/** Called with the canonical value. `isUserEdit` is false when the field itself dropped the decimals because the currency changed. */
type AmountInputChangeHandler = (value: string, key?: string, isUserEdit?: boolean) => void;

type AmountEditingKeyPressEvent = {
    nativeEvent: {
        key?: string;
        ctrlKey?: boolean;
    };
};

type AmountEditingSelection = {
    start: number;
    end: number;
};

export type {AmountInputChangeHandler, AmountEditingKeyPressEvent, AmountEditingRef, AmountEditingSelection};
