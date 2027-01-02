import type AddPlaidBankAccount from '@components/AddPlaidBankAccount';
import type AddressSearch from '@components/AddressSearch';
import type AmountFormInline from '@components/AmountFormAdapters/AmountFormInline';
import type AmountFormKeypad from '@components/AmountFormAdapters/AmountFormKeypad';
import type AmountTextInput from '@components/AmountTextInput';
import type CheckboxWithLabel from '@components/CheckboxWithLabel';
import type CountryPicker from '@components/CountryPicker';
import type CountrySelector from '@components/CountrySelector';
import type CurrencyPicker from '@components/CurrencyPicker';
import type CurrencySelector from '@components/CurrencySelector';
import type DatePicker from '@components/DatePicker';
import type CurrencyInlineListAdapter from '@components/DynamicForm/adapters/CurrencyInlineListAdapter';
import type FileUploadAdapter from '@components/DynamicForm/adapters/FileUploadAdapter';
import type InlineSelectionListAdapter from '@components/DynamicForm/adapters/InlineSelectionListAdapter';
import type LabelledFileUploadAdapter from '@components/DynamicForm/adapters/LabelledFileUploadAdapter';
import type ListFieldAdapter from '@components/DynamicForm/adapters/ListFieldAdapter';
import type TabsAdapter from '@components/DynamicForm/adapters/TabsAdapter';
import type ToggleLinkAdapter from '@components/DynamicForm/adapters/ToggleLinkAdapter';
import type YesNoAdapter from '@components/DynamicForm/adapters/YesNoAdapter';
import type EmojiPickerButtonDropdown from '@components/EmojiPicker/EmojiPickerButtonDropdown';
import type CurrencyDropdownAdapter from '@components/FormDropdownField/CurrencyDropdownAdapter';
import type DropdownChoiceAdapter from '@components/FormDropdownField/DropdownChoiceAdapter';
import type MultiChoiceDropdownAdapter from '@components/FormDropdownField/MultiChoiceDropdownAdapter';
import type MenuItemFieldInput from '@components/MenuItemFieldInput';
import type PercentageForm from '@components/PercentageForm';
import type Picker from '@components/Picker';
import type PushRowWithModal from '@components/PushRowWithModal';
import type RadioButtons from '@components/RadioButtons';
import type RoomNameInput from '@components/RoomNameInput';
import type SingleChoiceQuestion from '@components/SingleChoiceQuestion';
import type StatePicker from '@components/StatePicker';
import type StateSelector from '@components/StateSelector';
import type TextInput from '@components/TextInput';
import type TextPicker from '@components/TextPicker';
import type TimeModalPicker from '@components/TimeModalPicker';
import type UploadFile from '@components/UploadFile';
import type ValuePicker from '@components/ValuePicker';
import type ValueFieldDropdown from '@components/ValuePicker/ValueFieldDropdown';

import type {AccessibilityFocusTarget} from '@libs/Accessibility/moveAccessibilityFocus/types';
import type {ForwardedFSClassProps} from '@libs/Fullstory/types';

import type ConstantSelector from '@pages/Debug/ConstantSelector';
import type PerDiemTimeField from '@pages/iou/request/step/PerDiemTimeField';
import type BusinessTypePicker from '@pages/ReimbursementAccount/USD/BusinessInfo/subSteps/TypeBusiness/BusinessTypePicker';
import type DimensionTypeSelector from '@pages/workspace/accounting/intacct/import/DimensionTypeSelector';
import type NetSuiteCustomFieldMappingPicker from '@pages/workspace/accounting/netsuite/import/NetSuiteImportCustomFieldNew/NetSuiteCustomFieldMappingPicker';
import type NetSuiteCustomListPicker from '@pages/workspace/accounting/netsuite/import/NetSuiteImportCustomFieldNew/NetSuiteCustomListPicker';
import type InitialListValueSelector from '@pages/workspace/reports/InitialListValueSelector';
import type TypeSelector from '@pages/workspace/reports/TypeSelector';
import type TaxValuePicker from '@pages/workspace/taxes/TaxValuePicker';

import type {ButtonVariant} from '@styles/utils/types';

import type {Country} from '@src/CONST';
import type {OnyxFormKey, OnyxValues} from '@src/ONYXKEYS';
import type {Form} from '@src/types/form';
import type {BaseForm} from '@src/types/form/Form';
import type {DynamicFormListItem} from '@src/types/onyx';
import type {FileObject} from '@src/types/utils/Attachment';
import type WithSentryLabel from '@src/types/utils/SentryLabel';

import type {ComponentRef, ComponentType, FocusEvent, Key, ReactNode, Ref, RefObject} from 'react';
// eslint-disable-next-line no-restricted-imports -- type only
import type {GestureResponderEvent, InputModeOptions, KeyboardTypeOptions, ScrollView, StyleProp, SubmitBehavior, TextInputSubmitEditingEvent, ViewStyle} from 'react-native';
import type {AnimatedRef} from 'react-native-reanimated';
import type {ValueOf} from 'type-fest';

/**
 * This type specifies all the inputs that can be used with `InputWrapper` component. Make sure to update it
 * when adding new inputs or removing old ones.
 */
type ValidInputs =
    | typeof TextInput
    | typeof AmountTextInput
    | typeof SingleChoiceQuestion
    | typeof CheckboxWithLabel
    | typeof Picker
    | typeof AddressSearch
    | typeof CountrySelector
    | typeof CurrencySelector
    | typeof CurrencyPicker
    | typeof AmountFormInline
    | typeof AmountFormKeypad
    | typeof PercentageForm
    | typeof BusinessTypePicker
    | typeof DimensionTypeSelector
    | typeof StateSelector
    | typeof RoomNameInput
    | typeof ValuePicker
    | typeof ValueFieldDropdown
    | typeof DatePicker
    | typeof RadioButtons
    | typeof TaxValuePicker
    | typeof TextPicker
    | typeof AddPlaidBankAccount
    | typeof EmojiPickerButtonDropdown
    | typeof NetSuiteCustomListPicker
    | typeof NetSuiteCustomFieldMappingPicker
    | typeof MenuItemFieldInput
    | typeof InitialListValueSelector
    | typeof TypeSelector
    | typeof CountryPicker
    | typeof StatePicker
    | typeof ConstantSelector
    | typeof UploadFile
    | typeof PushRowWithModal
    | typeof TimeModalPicker
    | typeof PerDiemTimeField
    | typeof FileUploadAdapter
    | typeof InlineSelectionListAdapter
    | typeof DropdownChoiceAdapter
    | typeof CurrencyDropdownAdapter
    | typeof MultiChoiceDropdownAdapter
    | typeof CurrencyInlineListAdapter
    | typeof YesNoAdapter
    | typeof TabsAdapter
    | typeof ToggleLinkAdapter
    | typeof ListFieldAdapter
    | typeof LabelledFileUploadAdapter;

type ValueTypeKey = 'string' | 'boolean' | 'date' | 'country' | 'stringList' | 'disabledListValues' | 'files' | 'listItems';
type ValueTypeMap = {
    string: string;
    boolean: boolean;
    date: Date;
    country: Country | '';
    stringList: string[];
    disabledListValues: boolean[];
    files: FileObject[];
    listItems: DynamicFormListItem[];
};
type FormValue = ValueOf<ValueTypeMap>;

type InputComponentValueProps<TValue extends ValueTypeKey = ValueTypeKey> = {
    valueType?: TValue;
    value?: ValueTypeMap[TValue];
    defaultValue?: ValueTypeMap[TValue];
    onValueChange?: (value: ValueTypeMap[TValue], key: string) => void;
    shouldSaveDraft?: boolean;
    shouldUseDefaultValue?: boolean;

    /**
     * Set this when `defaultValue` is a stored setting. It can arrive after the form has opened, and then an input that the user hasn't edited shows it,
     * so that Save can't overwrite the setting with the first value. Inputs with a `value` or `shouldSaveDraft` ignore it.
     */
    shouldFollowStoredValue?: boolean;
};

type MeasureLayoutOnSuccessCallback = (left: number, top: number, width: number, height: number) => void;
type InputComponentBaseProps<TValue extends ValueTypeKey = ValueTypeKey> = InputComponentValueProps<TValue> & {
    InputComponent: ComponentType;
    inputID: string;
    errorText?: string;
    shouldSetTouchedOnBlurOnly?: boolean;
    isFocused?: boolean;
    measureLayout?: (ref: unknown, callback: MeasureLayoutOnSuccessCallback) => void;
    focus?: () => void;
    label?: string;
    minDate?: Date;
    maxDate?: Date;
    onTouched?: (event: GestureResponderEvent) => void;
    onBlur?: (event: FocusEvent) => void;
    onPressOut?: (event: GestureResponderEvent) => void;
    onPress?: (event: GestureResponderEvent) => void;
    onInputChange?: (value: FormValue, key: string, isUserEdit?: boolean) => void;
    onSubmitEditing?: (event: TextInputSubmitEditingEvent) => void;
    key?: Key;
    ref?: Ref<unknown>;
    multiline?: boolean;
    autoGrowHeight?: boolean;
    autoGrowSingleLine?: boolean;
    submitBehavior?: SubmitBehavior;
    shouldSubmitForm?: boolean;
    uncontrolled?: boolean;
    inputMode?: InputModeOptions;
    keyboardType?: KeyboardTypeOptions;
    getNativeRef?: () => AccessibilityFocusTarget;
};

type FormOnyxValues<TFormID extends OnyxFormKey = OnyxFormKey> = Omit<OnyxValues[TFormID], keyof BaseForm>;
type FormOnyxKeys<TFormID extends OnyxFormKey = OnyxFormKey> = keyof FormOnyxValues<TFormID>;

type FormProps<TFormID extends OnyxFormKey = OnyxFormKey> = ForwardedFSClassProps &
    WithSentryLabel & {
        /** A unique Onyx key identifying the form */
        formID: TFormID;

        submitButtonText: string;
        submitButtonStyles?: StyleProp<ViewStyle>;

        /** Controls the submit button's visibility */
        isSubmitButtonVisible?: boolean;

        onSubmit: (values: FormOnyxValues<TFormID>) => void | Promise<void>;

        /** Should the button be enabled when offline */
        enabledWhenOffline?: boolean;

        /** The visual variant of the submit button, which controls its color scheme */
        buttonVariant?: ButtonVariant;

        /** Whether the submit button has the neutral color in place of `buttonVariant`, so that a button in `footerContent` can be the suggested action */
        isSubmitButtonNeutral?: boolean;

        /** Should fix the errors alert be displayed when there is an error in the form */
        shouldHideFixErrorsAlert?: boolean;

        /** Hides the server error banner even when `formState.errors` is set */
        shouldHideServerError?: boolean;

        /** Whether ScrollWithContext should be used instead of regular ScrollView. Set to true when there's a nested Picker component in Form. */
        scrollContextEnabled?: boolean;

        shouldUseScrollView?: boolean;

        /** Bounds web form content to its viewport so an expanding editor cannot enlarge its own height limit. Native keeps intrinsic scrolling for keyboard-reduced layouts. */
        shouldConstrainWebContentHeight?: boolean;

        /** When set, FormWrapper attaches its scroll view to this ref instead of its own, so the caller can scroll it, e.g. with useKeyboardDrivenScroll */
        scrollViewRef?: AnimatedRef<ComponentRef<typeof ScrollView>>;

        /** Container styles */
        style?: StyleProp<ViewStyle>;

        /** Custom content to display in the footer after submit button */
        footerContent?: ReactNode;

        /** Disable press on enter for submit button */
        disablePressOnEnter?: boolean;

        /** The priority to assign the enter key event listener to buttons. 0 is the highest priority. */
        enterKeyEventListenerPriority?: number;

        /** Render extra button above submit button */
        shouldRenderFooterAboveSubmit?: boolean;

        /**
         * Determines whether the form should automatically scroll to the end upon rendering or when the value changes.
         * If `true`, the form will smoothly scroll to the bottom after interactions have completed.
         */
        shouldScrollToEnd?: boolean;

        /** Whether the scroll view moves a focused input into view on Android. Set it to false when the form scrolls to the input itself. */
        shouldScrollChildToFocus?: boolean;
    };

type FormRef<TFormID extends OnyxFormKey = OnyxFormKey> = {
    resetForm: (optionalValue: FormOnyxValues<TFormID>) => void;
    resetErrors: () => void;
    resetFormFieldError: (fieldID: keyof Form) => void;
    submit: () => void;
    scrollToEnd: () => void;
};

type FormWrapperRef = {
    scrollToEnd: () => void;
};

type IsTabbingToInput = (target: EventTarget) => boolean;

type InputRefs = Record<string, RefObject<InputComponentBaseProps>>;

type FormInputErrors<TFormID extends OnyxFormKey = OnyxFormKey> = Partial<Record<FormOnyxKeys<TFormID>, string | undefined>>;

export type {
    FormProps,
    ValidInputs,
    InputComponentValueProps,
    FormValue,
    ValueTypeKey,
    FormOnyxValues,
    FormOnyxKeys,
    FormInputErrors,
    InputRefs,
    IsTabbingToInput,
    InputComponentBaseProps,
    FormRef,
    FormWrapperRef,
};
