import useThemeStyles from '@hooks/useThemeStyles';

import getGroupItemAccessibilityLabel from '@libs/Accessibility/getGroupItemAccessibilityLabel';
import type {ForwardedFSClassProps} from '@libs/Fullstory/types';

import CONST from '@src/CONST';

import type {ReactNode} from 'react';
import type {StyleProp, ViewStyle} from 'react-native';

import React from 'react';
import {View} from 'react-native';

import FormHelpMessage from './FormHelpMessage';
import * as Pressables from './Pressable';
import RadioButton from './RadioButton';
import Text from './Text';

type RadioButtonWithLabelProps = ForwardedFSClassProps & {
    isChecked: boolean;

    /** Called when the radioButton or label is pressed */
    onPress: () => void;

    /** Container styles */
    style?: StyleProp<ViewStyle>;

    /** Text that appears next to check box */
    label?: string;

    labelElement?: ReactNode;

    /** Specifies the accessibility label for the radio button. Falls back to label if not provided. */
    accessibilityLabel?: string;

    /** The question of the group the button belongs to, read after the label on native */
    groupAccessibilityLabel?: string;

    /** Should the input be styled for errors */
    hasError?: boolean;

    errorText?: string;
    wrapperStyle?: StyleProp<ViewStyle>;

    /**
     * Whether the button should have a background layer in the color of theme.appBG.
     * This is needed for buttons that allow content to display under them.
     */
    shouldBlendOpacity?: boolean;
};

const PressableWithFeedback = Pressables.PressableWithFeedback;

function RadioButtonWithLabel({
    labelElement,
    style,
    label = '',
    accessibilityLabel,
    groupAccessibilityLabel,
    hasError = false,
    errorText = '',
    isChecked,
    onPress,
    wrapperStyle,
    shouldBlendOpacity,
    forwardedFSClass,
}: RadioButtonWithLabelProps) {
    const styles = useThemeStyles();
    const defaultStyles = [styles.flexRow, styles.alignItemsCenter];
    // A masked option's text mustn't end up in an accessibility label, which FullStory records as is. So the option row itself
    // is the radio, named from its own (masked) text, and the circle steps out of the accessibility tree. iOS has no
    // accessibilityLabelledBy, so pointing the circle at the text wouldn't name it there.
    const isMasked = forwardedFSClass === CONST.FULLSTORY.CLASS.MASK;

    if (!label && !labelElement) {
        throw new Error('Must provide at least label or labelComponent prop');
    }
    return (
        <>
            <View style={[defaultStyles, style]}>
                <RadioButton
                    isChecked={isChecked}
                    onPress={onPress}
                    accessibilityLabel={isMasked ? '' : getGroupItemAccessibilityLabel(accessibilityLabel ?? label, groupAccessibilityLabel)}
                    accessible={isMasked ? false : undefined}
                    tabIndex={isMasked ? -1 : undefined}
                    forwardedFSClass={forwardedFSClass}
                    hasError={hasError}
                />
                <PressableWithFeedback
                    sentryLabel={CONST.SENTRY_LABEL.RADIO_BUTTON_WITH_LABEL.LABEL}
                    tabIndex={isMasked ? 0 : -1}
                    accessible={isMasked}
                    role={isMasked ? CONST.ROLE.RADIO : undefined}
                    accessibilityState={isMasked ? {checked: isChecked} : undefined}
                    aria-checked={isMasked ? isChecked : undefined}
                    accessibilityLabel=""
                    accessibilityHint={isMasked ? groupAccessibilityLabel : undefined}
                    onPress={onPress}
                    style={[styles.flexRow, styles.flexWrap, styles.flexShrink1, styles.alignItemsCenter]}
                    wrapperStyle={[styles.flex1, styles.ml2, styles.pr2, wrapperStyle]}
                    // disable hover style when disabled
                    hoverDimmingValue={0.8}
                    pressDimmingValue={0.5}
                    shouldBlendOpacity={shouldBlendOpacity}
                >
                    {!!label && (
                        <Text
                            style={[styles.mlHalf]}
                            fsClass={forwardedFSClass}
                        >
                            {label}
                        </Text>
                    )}
                    {!!labelElement && labelElement}
                </PressableWithFeedback>
            </View>
            <FormHelpMessage message={errorText} />
        </>
    );
}

export default RadioButtonWithLabel;

export type {RadioButtonWithLabelProps};
