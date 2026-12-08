import useIsFSMasked from '@hooks/useIsFSMasked';
import useThemeStyles from '@hooks/useThemeStyles';

import getGroupItemAccessibilityLabel from '@libs/Accessibility/getGroupItemAccessibilityLabel';
import shouldUseOptionRowAsMaskedRadio from '@libs/Accessibility/shouldUseOptionRowAsMaskedRadio';
import type {ForwardedFSClassProps} from '@libs/Fullstory/types';

import CONST from '@src/CONST';

import type {ReactNode} from 'react';
import type {StyleProp, ViewStyle} from 'react-native';

import React, {useId} from 'react';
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
    // A masked option's text mustn't end up in an accessibility label, which FullStory records as is. The circle is named from
    // the option text through aria-labelledby instead, or, where that isn't supported, the option row itself becomes the radio,
    // named from its own (masked) text, and the circle steps out of the accessibility tree.
    const isMasked = useIsFSMasked(forwardedFSClass);
    const shouldUseOptionRowAsRadio = isMasked && shouldUseOptionRowAsMaskedRadio();
    const optionTextID = useId();

    if (!label && !labelElement) {
        throw new Error('Must provide at least label or labelComponent prop');
    }
    return (
        <>
            <View style={[defaultStyles, style]}>
                <View aria-hidden={shouldUseOptionRowAsRadio}>
                    <RadioButton
                        isChecked={isChecked}
                        onPress={onPress}
                        accessibilityLabel={isMasked ? '' : getGroupItemAccessibilityLabel(accessibilityLabel ?? label, groupAccessibilityLabel)}
                        accessibilityLabelledBy={isMasked && !shouldUseOptionRowAsRadio ? optionTextID : undefined}
                        accessible={shouldUseOptionRowAsRadio ? false : undefined}
                        tabIndex={shouldUseOptionRowAsRadio ? -1 : undefined}
                        forwardedFSClass={forwardedFSClass}
                        hasError={hasError}
                    />
                </View>
                <PressableWithFeedback
                    sentryLabel={CONST.SENTRY_LABEL.RADIO_BUTTON_WITH_LABEL.LABEL}
                    nativeID={optionTextID}
                    tabIndex={shouldUseOptionRowAsRadio ? 0 : -1}
                    accessible={shouldUseOptionRowAsRadio}
                    role={shouldUseOptionRowAsRadio ? CONST.ROLE.RADIO : undefined}
                    accessibilityState={shouldUseOptionRowAsRadio ? {checked: isChecked} : undefined}
                    aria-checked={shouldUseOptionRowAsRadio ? isChecked : undefined}
                    accessibilityLabel=""
                    accessibilityHint={shouldUseOptionRowAsRadio ? groupAccessibilityLabel : undefined}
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
