import type {AnimatedTextInputRef} from '@components/RNTextInput';

import type {UseDateSegmentInputResult} from '@hooks/useDateSegmentInput';

import type {ForwardedFSClassProps} from '@libs/Fullstory/types';

import type IconAsset from '@src/types/utils/IconAsset';
import type WithSentryLabel from '@src/types/utils/SentryLabel';
import type {SentryLabel} from '@src/types/utils/SentryLabel';

import type {MarkdownRange, MarkdownStyle} from '@expensify/react-native-live-markdown';
import type {NavigationProp, NavigationState} from '@react-navigation/native';
import type {ForwardedRef} from 'react';
import type {GestureResponderEvent, StyleProp, TextInputProps, TextStyle, ViewStyle} from 'react-native';
import type {MaskedTextInputOwnProps} from 'react-native-advanced-input-mask/lib/typescript/src/types';

type InputType = 'markdown' | 'mask' | 'default' | 'dateSegments';

/** Everything the segmented date input needs, which reaches it through `BaseTextInput` rather than directly */
type DateSegmentsConfig = {
    /** The localized mask, such as YYYY-MM-DD, which decides the segment order, their widths and the separators */
    mask: string;

    getSegmentProps: UseDateSegmentInputResult['getSegmentProps'];
    setSegmentRef: UseDateSegmentInputResult['setSegmentRef'];
    focusFirstUnfilledSegment: UseDateSegmentInputResult['focusFirstUnfilledSegment'];
    selectLastSegment: UseDateSegmentInputResult['selectLastSegment'];
    selectAllSegments: UseDateSegmentInputResult['selectAllSegments'];
    isSegmentElement: UseDateSegmentInputResult['isSegmentElement'];
    isAllSelected: UseDateSegmentInputResult['isAllSelected'];
    /** Called as focus leaves the field, which the owner answers rather than the segments themselves */
    onFieldBlur: () => void;

    /** Whether digits are on screen. A date part way through being entered has no value yet, but is still clearable */
    hasTypedDigits: UseDateSegmentInputResult['hasTypedDigits'];
};

type CustomBaseTextInputProps = ForwardedFSClassProps &
    WithSentryLabel & {
        label?: string;

        /** Name attribute for the input */
        name?: string;

        value?: string;

        /** Default value - used for non controlled inputs */
        defaultValue?: string;

        placeholder?: string;
        errorText?: string;

        /** Icon to display in right side of text input */
        icon?: IconAsset | null;

        /** Makes the right-hand icon a button of its own, so a press on it is told apart from a press on the field */
        onIconPress?: () => void;

        /** What the right-hand icon button does, for screen readers. Required when `onIconPress` is given. */
        iconAccessibilityLabel?: string;

        /** Sentry label of the right-hand icon button. Defaults to `CONST.SENTRY_LABEL.TEXT_INPUT.ICON_BUTTON` */
        iconSentryLabel?: SentryLabel;

        /** Icon to display in left side of text input */
        iconLeft?: IconAsset | null;

        /** Whether to include padding to the icon container */
        includeIconPadding?: boolean;

        textInputContainerStyles?: StyleProp<ViewStyle>;

        /** Whether to apply padding to the input, some inputs doesn't require any padding, e.g. Amount input in money request flow */
        shouldApplyPaddingToContainer?: boolean;

        /** Customizes the touchable wrapper of the TextInput component */
        touchableInputWrapperStyle?: StyleProp<ViewStyle>;

        containerStyles?: StyleProp<ViewStyle>;
        inputStyle?: StyleProp<TextStyle>;

        /** If present, this prop forces the label to remain in a position where it will not collide with input text */
        forceActiveLabel?: boolean;

        autoFocus?: boolean;

        /** Disable the virtual keyboard  */
        disableKeyboard?: boolean;

        /**
         *   input container length based on the entered text.
         */
        autoGrow?: boolean;

        /** If autoGrow is enabled, this reserves extra space for incoming characters to prevent flickering on native platforms. */
        autoGrowExtraSpace?: number;

        /**
         * Specifies the side ('left' or 'right') where the autoGrow margin should be applied.
         * This determines which side of the input container will expand when autoGrow is enabled.
         */
        autoGrowMarginSide?: 'left' | 'right';

        /**
         * Auto grow input container height based on the entered text
         */
        autoGrowHeight?: boolean;

        /**
         * Maximum height for autoGrowHeight input
         */
        maxAutoGrowHeight?: number;

        /**
         * Lets a single-line value (title, name) grow like a multiline box, while the return key submits
         * instead of inserting a line break. Implies `autoGrowHeight`.
         */
        autoGrowSingleLine?: boolean;

        /** Hide the focus styles on TextInput */
        hideFocusedState?: boolean;

        /** Hint text to display below the TextInput */
        hint?: string;

        shouldRenderHintAsHTML?: boolean;
        prefixCharacter?: string;
        suffixCharacter?: string;

        /** Whether autoCorrect functionality should enable  */
        autoCorrect?: boolean;

        /** Form props */
        /** The ID used to uniquely identify the input in a Form */
        inputID?: string;

        /** Saves a draft of the input value when used in a form */
        shouldSaveDraft?: boolean;

        /** Callback to update the value on Form when input is used in the Form component. */
        onInputChange?: (value: string) => void;

        /** Indicate whether input is multiline */
        multiline?: boolean;

        /** Force the floating label to render on a single line and ellipsize even when the input is multiline */
        shouldLabelStayOnSingleLine?: boolean;

        /** Show the full label in a tooltip on hover when it is cut off. Web only, since there is no hover on native. */
        shouldShowLabelTooltipWhenTruncated?: boolean;

        /** Set the default value to the input if there is a valid saved value */
        shouldUseDefaultValue?: boolean;

        /** Indicate whether or not the input should prevent swipe actions in tabs */
        shouldInterceptSwipe?: boolean;

        /** Should there be an error displayed */
        hasError?: boolean;

        onPress?: (event: GestureResponderEvent | KeyboardEvent) => void;
        isLoading?: boolean;
        autoCompleteType?: string;

        /** Web only. Defaults to ignoring password managers for email inputs unless email or username autofill is requested. Explicit true/false overrides this default. */
        shouldIgnorePasswordManager?: boolean;

        /** List of markdowns that won't be styled as a markdown */
        excludedMarkdownStyles?: Array<keyof MarkdownStyle>;

        /** A set of styles for markdown elements (such as link, h1, emoji etc.) */
        markdownStyle?: MarkdownStyle;

        /** Custom parser function for RNMarkdownTextInput */
        parser?: (input: string) => MarkdownRange[];

        shouldShowClearButton?: boolean;

        /** Whether to apply styles when input is disabled */
        shouldUseDisabledStyles?: boolean;

        prefixStyle?: StyleProp<TextStyle>;
        prefixContainerStyle?: StyleProp<ViewStyle>;
        suffixStyle?: StyleProp<TextStyle>;
        suffixContainerStyle?: StyleProp<ViewStyle>;
        loadingSpinnerStyle?: StyleProp<ViewStyle>;
        iconContainerStyle?: StyleProp<ViewStyle>;
        clearButtonStyle?: StyleProp<ViewStyle>;
        clearButtonIconSize?: number;
        contentWidth?: number;

        /** The type (internal implementation) of input. Can be one of: `default`, `mask`, `markdown`, `dateSegments` */
        type?: InputType;

        /** Required by the `dateSegments` type, and ignored by every other one */
        dateSegmentsConfig?: DateSegmentsConfig;

        mask?: MaskedTextInputOwnProps['mask'];
        customNotations?: MaskedTextInputOwnProps['customNotations'];

        /** A set of permitted characters for the input */
        allowedKeys?: MaskedTextInputOwnProps['allowedKeys'];

        /** A regular expression to validate the input before proceeding to masking stage */
        validationRegex?: MaskedTextInputOwnProps['validationRegex'];

        /** Whether the input should be enforced to be uncontrolled. Default is `false` */
        uncontrolled?: boolean;

        /** Whether the clear button should always be displayed */
        shouldHideClearButton?: boolean;

        /** Callback when the input is cleared using the clear button */
        onClearInput?: () => void;

        /** Sentry label of the clear button. Defaults to `CONST.SENTRY_LABEL.TEXT_INPUT.CLEAR_BUTTON` */
        clearButtonSentryLabel?: SentryLabel;

        /** Whether the input should be enforced to take full height of container. Default is `false` */
        shouldUseFullInputHeight?: boolean;

        /** Whether the input prefix should use the default `Text` line height fallback. Disable this if you intentionally want the prefix to have `lineHeight: undefined` */
        shouldUseDefaultLineHeightForPrefix?: boolean;

        /** Component to render on the right hand side of the input - only shown if clear button is not rendered */
        rightHandSideComponent?: React.ReactNode;

        ref?: ForwardedRef<BaseTextInputRef>;

        /** When the `disableKeyboard` prop is passed with the value `true`, we need to pass the `navigation` prop from `useNavigation` to ensure that the `disableKeyboard` functionality works correctly when the application is in the background */
        navigation?: Omit<NavigationProp<ReactNavigation.RootParamList>, 'getState'> & {
            getState(): NavigationState | undefined;
        };

        /** Whether the input should be allowed to be focused in landscape mode */
        shouldAllowFocusInLandscapeMode?: boolean;
    };

type BaseTextInputRef = HTMLFormElement | AnimatedTextInputRef;

type BaseTextInputProps = CustomBaseTextInputProps & TextInputProps;

export type {BaseTextInputProps, BaseTextInputRef, InputType};
