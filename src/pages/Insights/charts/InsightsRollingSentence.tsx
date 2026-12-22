/** Translated sentence whose number rolls to its new values while the words around it stay still. Its words wrap like plain text inside a wrapping row. */
import Text from '@components/Text';

import useThemeStyles from '@hooks/useThemeStyles';

import type {TextVariant} from '@styles/typography';

import React from 'react';

import {splitAroundValue, splitIntoWords, VALUE_PLACEHOLDER} from './insightsRollingDigits';
import InsightsRollingNumber from './InsightsRollingNumber';

type InsightsRollingSentenceProps = {
    /** Function to build the translated sentence around the formatted number, which shows the number alone when left out */
    getSentence?: (formattedNumber: string) => string;

    formattedValue: string;

    /** The number `formattedValue` shows, which says whether its digits roll up or down */
    value: number;

    variant: TextVariant;
    color?: string;

    /** How long after the number changes its first digit starts to move */
    delay?: number;

    /** What screen readers read instead of the sentence */
    accessibilityLabel?: string;
};

function InsightsRollingSentence({getSentence = (formattedNumber) => formattedNumber, formattedValue, value, variant, color, delay, accessibilityLabel}: InsightsRollingSentenceProps) {
    const styles = useThemeStyles();
    const parts = splitAroundValue(getSentence(VALUE_PLACEHOLDER));
    if (!parts) {
        return (
            <Text
                variant={variant}
                color={color}
            >
                {getSentence(formattedValue)}
            </Text>
        );
    }
    const [before, after] = parts;
    const renderWords = (words: string, keyPrefix: string) =>
        splitIntoWords(words).map((word) => (
            <Text
                key={`${keyPrefix}-${word.index}`}
                variant={variant}
                color={color}
                aria-hidden
                importantForAccessibility="no-hide-descendants"
                accessibilityElementsHidden
            >
                {word.text}
            </Text>
        ));

    return (
        <>
            {/* Screen readers read the whole sentence from this text, since the animated pieces are hidden from them */}
            <Text style={[styles.screenReaderOnlyAnchor, styles.pAbsolute]}>{accessibilityLabel ?? `${before}${formattedValue}${after}`}</Text>
            {renderWords(before, 'before')}
            <InsightsRollingNumber
                formattedValue={formattedValue}
                value={value}
                variant={variant}
                color={color}
                delay={delay}
            />
            {renderWords(after, 'after')}
        </>
    );
}

export default InsightsRollingSentence;
