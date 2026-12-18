import {useMemoizedLazyExpensifyIcons} from '@hooks/useLazyAsset';
import useStyleUtils from '@hooks/useStyleUtils';
import useTheme from '@hooks/useTheme';
import useThemeStyles from '@hooks/useThemeStyles';

import type {ForwardedFSClassProps} from '@libs/Fullstory/types';

import variables from '@styles/variables';

import CONST from '@src/CONST';
import type ChildrenProps from '@src/types/utils/ChildrenProps';
import type {ViewKeyDownEvent} from '@src/types/utils/ReactNativeCompat';
import type {WithRequiredSentryLabel} from '@src/types/utils/SentryLabel';

import type {ComponentRef, ForwardedRef, MouseEventHandler} from 'react';
import type {GestureResponderEvent, StyleProp, ViewStyle} from 'react-native';

import React from 'react';
import {View} from 'react-native';

import type {PressableRef} from './Pressable/GenericPressable/types';

import Icon from './Icon';
import PressableWithFeedback from './Pressable/PressableWithFeedback';

// `onPress` is required, so every selection button needs a label. `RadioButton` passes a default one.
type BaseSelectionButtonProps = Partial<ChildrenProps> &
    WithRequiredSentryLabel &
    ForwardedFSClassProps & {
        /** A function that is called when the button is pressed */
        onPress: (event?: GestureResponderEvent | KeyboardEvent) => void;

        /** Should the input be styled for errors  */
        hasError?: boolean;

        /** Should the input be disabled  */
        disabled?: boolean;

        /** Additional styles to add to the pressable wrapper */
        style?: StyleProp<ViewStyle>;

        /** Additional styles to add to the indicator container */
        containerStyle?: StyleProp<ViewStyle>;

        onMouseDown?: MouseEventHandler;

        /** The size of the indicator container. Defaults to the size for the button's role */
        containerSize?: number;

        /** Override for the border radius of the indicator container (auto-derived from role by default) */
        containerBorderRadius?: number;

        /** The size of the caret (checkmark). Defaults to the size for the button's role */
        caretSize?: number;

        accessibilityLabel: string;
        accessibilityHint?: string;

        /** Native ID of the element that names the button, in place of its label. Not supported on iOS */
        accessibilityLabelledBy?: string;

        /** Native ID of the element that describes the button, read after its label. Web only */
        accessibilityDescribedBy?: string;

        /** stop propagation of the mouse down event */
        shouldStopMouseDownPropagation?: boolean;

        /** Whether the button should be selected when pressing Enter key */
        shouldSelectOnPressEnter?: boolean;

        wrapperStyle?: StyleProp<ViewStyle>;

        /** Used to locate this view in end-to-end tests. */
        testID?: string;

        ref?: ForwardedRef<ComponentRef<typeof View>>;
        tabIndex?: 0 | -1;

        /** Whether the button is accessible to screen readers */
        accessible?: boolean;

        /** Show the hover style while the pointer is over a larger element that presses this button, like a list row */
        isHovered?: boolean;
    };

type CheckboxProps = BaseSelectionButtonProps & {
    /** Whether the button is in the indeterminate ("mixed") state */
    isIndeterminate?: boolean;

    /** Whether the button is checked/selected */
    isChecked?: boolean;
};

type RadioButtonProps = BaseSelectionButtonProps & {
    /** Not applicable for radio buttons */
    isIndeterminate?: never;

    /** Not applicable for radio buttons, which show a dot instead of a checkmark */
    caretSize?: never;

    /** Whether the button is checked/selected */
    isChecked: boolean;
};

type SelectionButtonProps =
    | ({
          /** Whether this renders as a checkbox (square) */
          role: typeof CONST.ROLE.CHECKBOX;
      } & CheckboxProps)
    | ({
          /** Whether this renders as a radio button (circular) */
          role: typeof CONST.ROLE.RADIO;
      } & RadioButtonProps);

type SelectionIndicator = {
    size: number;
    borderRadius: number;
};

const INDICATOR_BY_ROLE = {
    [CONST.ROLE.CHECKBOX]: {
        size: variables.checkboxSize,
        borderRadius: variables.componentBorderRadiusSmall,
    },
    [CONST.ROLE.RADIO]: {
        size: variables.radioButtonSize,
        borderRadius: variables.componentBorderRadiusCircle,
    },
} satisfies Record<SelectionButtonProps['role'], SelectionIndicator>;

/**
 * Selection button that renders as either a checkbox (square) or radio button (circular)
 * based on the role prop. Border radius is automatically derived from role.
 */
function SelectionButton({
    role,
    isChecked = false,
    isIndeterminate = false,
    hasError = false,
    disabled = false,
    style,
    containerStyle,
    children = null,
    onMouseDown,
    containerSize,
    containerBorderRadius,
    caretSize,
    onPress,
    accessibilityLabel,
    accessibilityHint,
    accessibilityLabelledBy,
    accessibilityDescribedBy,
    forwardedFSClass,
    shouldStopMouseDownPropagation,
    shouldSelectOnPressEnter,
    wrapperStyle,
    testID,
    ref,
    sentryLabel,
    tabIndex,
    accessible,
    isHovered = false,
}: SelectionButtonProps) {
    const theme = useTheme();
    const styles = useThemeStyles();
    const StyleUtils = useStyleUtils();
    const icons = useMemoizedLazyExpensifyIcons(['Checkmark', 'Minus']);

    const indicator: SelectionIndicator = INDICATOR_BY_ROLE[role];
    const borderRadius = containerBorderRadius ?? indicator.borderRadius;
    const indicatorSize = containerSize ?? indicator.size;
    const indicatorCaretSize = caretSize ?? variables.checkboxCaretSize;
    const isSelected = isChecked || isIndeterminate;

    const handleSpaceOrEnterKey = (event: ViewKeyDownEvent) => {
        if (event.nativeEvent.code !== 'Space' && event.nativeEvent.code !== 'Enter') {
            return;
        }

        if (event.nativeEvent.code === 'Enter' && !shouldSelectOnPressEnter) {
            return;
        }

        event.preventDefault();

        // On web the native event is the DOM keyboard event. React Native's own key events are not DOM events, so those press without one.
        const keyboardEvent = typeof KeyboardEvent !== 'undefined' && event.nativeEvent instanceof KeyboardEvent ? event.nativeEvent : undefined;
        onPress(keyboardEvent);
    };

    const firePressHandlerOnClick = (event?: GestureResponderEvent | KeyboardEvent) => {
        // Enter on the focused button is already handled on key down, so the key up press must not toggle it a second time.
        if (event?.type === 'keyup') {
            return;
        }

        onPress(event);
    };

    return (
        <PressableWithFeedback
            testID={testID}
            disabled={disabled}
            onPress={firePressHandlerOnClick}
            onMouseDown={(e) => {
                if (shouldStopMouseDownPropagation) {
                    e.stopPropagation();
                }
                onMouseDown?.(e);
                // Stop Shift+mousedown from extending the text selection and swallowing the click, then emulate the suppressed defaults — collapse any text
                // selection and move focus to the control — unless the consumer already prevented default to keep focus where it is. Covers radios too.
                if (e.shiftKey && !disabled) {
                    if (!e.defaultPrevented) {
                        const selection = window.getSelection();
                        if (selection && !selection.isCollapsed) {
                            selection.removeAllRanges();
                        }
                        if (e.currentTarget instanceof HTMLElement) {
                            e.currentTarget.focus({preventScroll: true});
                        }
                    }
                    e.preventDefault();
                }
            }}
            ref={ref as PressableRef}
            style={[StyleUtils.getSelectionButtonPressableStyle(borderRadius + 2), style]}
            onKeyDown={handleSpaceOrEnterKey}
            tabIndex={tabIndex}
            role={role}
            // Paint above the opaque indicator without applying the foreground ring's overflow clipping to custom children.
            dataSet={role === CONST.ROLE.CHECKBOX && children == null ? {[CONST.INNER_BOX_SHADOW_ELEMENT]: true} : undefined}
            accessibilityState={{
                checked: isIndeterminate ? 'mixed' : isChecked,
            }}
            aria-checked={isIndeterminate ? 'mixed' : isChecked}
            accessibilityLabel={accessibilityLabel}
            accessibilityHint={accessibilityHint}
            accessibilityLabelledBy={accessibilityLabelledBy}
            aria-describedby={accessibilityDescribedBy}
            forwardedFSClass={forwardedFSClass}
            accessible={accessible}
            pressDimmingValue={1}
            wrapperStyle={wrapperStyle}
            sentryLabel={sentryLabel}
            shouldUseAutoHitSlop
        >
            {({hovered}) =>
                children ?? (
                    <View
                        style={[
                            StyleUtils.getSelectionButtonContainerStyle(indicatorSize, borderRadius),
                            (hovered || isHovered) && !disabled && StyleUtils.getBorderColorStyle(theme.success),
                            containerStyle,
                            isSelected && styles.checkedContainer,
                            hasError && styles.borderColorDanger,
                            disabled && styles.cursorDisabled,
                            // A selected indicator is dimmed instead of filled, so its green fill still shows it is selected
                            disabled && !isSelected && styles.selectionButtonDisabled,
                            disabled && isSelected && styles.buttonOpacityDisabled,
                            isSelected && styles.borderColorFocus,
                        ]}
                    >
                        {/* RN-web ignores hitSlop, so this child is what gives the pointer a minimum target on web */}
                        <View style={styles.selectionButtonMinimumHitArea} />
                        {isSelected && role === CONST.ROLE.RADIO && <View style={styles.radioButtonDot} />}
                        {isSelected && role === CONST.ROLE.CHECKBOX && (
                            <Icon
                                src={isChecked ? icons.Checkmark : icons.Minus}
                                fill={theme.buttonSuccessText}
                                height={indicatorCaretSize}
                                width={indicatorCaretSize}
                            />
                        )}
                    </View>
                )
            }
        </PressableWithFeedback>
    );
}

export default SelectionButton;

export type {CheckboxProps, RadioButtonProps};
