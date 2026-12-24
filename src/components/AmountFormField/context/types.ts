import type {AmountEditingKeyPressEvent, AmountEditingSelection} from '@components/AmountEditingController/types';
import type FocusTrapForModalProps from '@components/FocusTrap/FocusTrapForModal/FocusTrapForModalProps';
import type {FormHelpMessageSize} from '@components/FormHelpMessage';

type AmountFormFieldStateContextValue = {
    /** Canonical signed value owned by the root. */
    value: string;

    /** Canonical value rendered with locale digits. */
    formattedNumber: string;

    /** Selection clamped to the displayed text. */
    selection: AmountEditingSelection;

    allowNegative: boolean;

    /** Error supplied by FormProvider and rendered by the text input. */
    errorText?: string;

    /** Size of the dot before `errorText` */
    errorSize?: FormHelpMessageSize;
};

type AmountFormFieldActionsContextValue = {
    /** Normalizes, validates, and commits displayed text. */
    setNumber: (text: string) => void;

    /** Toggles the sign of the value, shifting the caret with the sign it adds or removes. */
    toggleSign: () => void;

    /** Applies a native selection change, dropping stale events from manual updates. */
    handleSelectionChange: (selectionStart: number, selectionEnd: number) => void;

    /** Tracks forward-delete key presses for caret positioning. */
    handleKeyPress: (event: AmountEditingKeyPressEvent) => void;

    /** Opens the currency list, which the root renders outside the input so its presses never reach the input */
    openCurrencyPicker: (request: CurrencyPickerRequest) => void;
};

type CurrencyPickerRequest = {
    /** Currency the list marks as picked */
    currency: string;

    /** Called with the currency the user picked. The list closes on its own. */
    onCurrencyChange: (currency: string) => void;

    /** The button that opened the list, which gets the focus back when the list closes */
    launcherRef: NonNullable<FocusTrapForModalProps['launcherRef']>;
};

export type {AmountFormFieldActionsContextValue, AmountFormFieldStateContextValue, CurrencyPickerRequest};
