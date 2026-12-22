/** Translated sentence whose number rolls to its new values while the words around it stay still. */
import Text from '@components/Text';

import useThemeStyles from '@hooks/useThemeStyles';

import type {TextVariant} from '@styles/typography';

import React from 'react';
import {View} from 'react-native';

import {splitAroundValue, VALUE_PLACEHOLDER} from './insightsRollingDigits';
import InsightsRollingNumber from './InsightsRollingNumber';

type InsightsRollingSentenceProps = {
    /** Function to build the translated sentence around the formatted number, which shows the number alone when left out */
    getSentence?: (formattedNumber: string) => string;

    /** The formatted number */
    text: string;

    /** The number `text` shows, which says whether its digits roll up or down */
    value: number;

    variant: TextVariant;
    color?: string;

    /** How long after the number changes its first digit starts to move */
    delay?: number;

    /** What screen readers read instead of the sentence */
    accessibilityLabel?: string;
};

function InsightsRollingSentence({getSentence = (formattedNumber) => formattedNumber, text, value, variant, color, delay, accessibilityLabel}: InsightsRollingSentenceProps) {
    const styles = useThemeStyles();
    const parts = splitAroundValue(getSentence(VALUE_PLACEHOLDER));
    if (!parts) {
        return (
            <Text
                variant={variant}
                color={color}
            >
                {getSentence(text)}
            </Text>
        );
    }
    const [before, after] = parts;

    return (
        <>
            <Text style={[styles.screenReaderOnlyAnchor, styles.pAbsolute]}>{accessibilityLabel ?? `${before}${text}${after}`}</Text>
            <View
                style={[styles.flexRow, styles.flexWrap, styles.flexShrink1]}
                aria-hidden
                importantForAccessibility="no-hide-descendants"
                accessibilityElementsHidden
            >
                {!!before && (
                    <Text
                        variant={variant}
                        color={color}
                    >
                        {before}
                    </Text>
                )}
                <InsightsRollingNumber
                    text={text}
                    value={value}
                    variant={variant}
                    color={color}
                    delay={delay}
                />
                {!!after && (
                    <Text
                        variant={variant}
                        color={color}
                    >
                        {after}
                    </Text>
                )}
            </View>
        </>
    );
}

export default InsightsRollingSentence;
