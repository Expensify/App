import type {ForwardedFSClassProps} from '@libs/Fullstory/types';

import type {FileObject} from '@src/types/utils/Attachment';

import type {ComponentRef, Ref} from 'react';
import type {StyleProp, TextInput, TextInputProps, TextInputSelectionChangeEvent, TextStyle} from 'react-native';

type TextSelection = {
    start: number;
    end?: number;
    positionX?: number;
    positionY?: number;
};
type CustomSelectionChangeEvent = {
    nativeEvent: {
        selection: TextInputSelectionChangeEvent['nativeEvent']['selection'] & Pick<TextSelection, 'positionX' | 'positionY'>;
    };
};

type WebComposerRef = Pick<ComponentRef<typeof TextInput>, 'clear' | 'blur' | 'focus' | 'isFocused'> & {
    readonly scrollTop: number;
    setSelection?: never;
    setNativeProps?: never;
    preventFocusOnFirstResponderOnce?: never;
};

type ComposerRef = ComponentRef<typeof TextInput> | WebComposerRef;

type ComposerProps = Omit<TextInputProps, 'onClear' | 'onClick' | 'onSelectionChange'> &
    ForwardedFSClassProps & {
        /** Called when the composer is clicked. React Native and react-native-web pass different events, so the handler takes none. */
        onClick?: () => void;

        /** Indicate whether input is multiline */
        multiline?: boolean;

        /** Maximum number of lines in the text input */
        maxLines?: number;

        /** The default value of the comment box */
        defaultValue?: string;

        /** The value of the comment box */
        value?: string;

        /**
         * Callback when the input was cleared using the .clear ref method.
         * The text parameter is empty if live-markdown has not initialized its value.
         */
        onClear?: (text: string) => void;

        /** Callback method handle when the input is changed  */
        onChangeText?: (numberOfLines: string) => void;

        /** Callback method to handle pasting a file */
        onPasteFile?: (files: FileObject | FileObject[]) => void;

        /** General styles to apply to the text input */

        style?: StyleProp<TextStyle>;

        /** Whether or not this TextInput is disabled. */
        isDisabled?: boolean;

        /** Set focus to this component the first time it renders.
  Override this in case you need to set focus on one field out of many, or when you want to disable autoFocus */
        autoFocus?: boolean;

        /** Update selection position on change */
        onSelectionChange?: (event: CustomSelectionChangeEvent) => void;

        selection?: TextSelection;
        shouldCalculateCaretPosition?: boolean;

        /** Function to check whether composer is covered up or not */
        checkComposerVisibility?: () => boolean;

        isComposerFullSize?: boolean;

        /** Should make the input only scroll inside the element avoid scroll out to parent */
        shouldContainScroll?: boolean;

        /** Indicates whether the composer is in a group policy report. Used for disabling report mentioning style in markdown input */
        isGroupPolicyReport?: boolean;

        /** Ref exposing imperative methods on the underlying text input */
        ref?: Ref<ComposerRef>;
    };

export type {TextSelection, ComposerProps, CustomSelectionChangeEvent, ComposerRef, WebComposerRef};
