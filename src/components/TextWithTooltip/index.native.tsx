import Text from '@components/Text';

import useThemeStyles from '@hooks/useThemeStyles';

import {getProcessedText, splitTextWithEmojis} from '@libs/EmojiUtils';

import React from 'react';

import type TextWithTooltipProps from './types';

function TextWithTooltip({testID, nativeID, text, style, variant, numberOfLines = 1, forwardedFSClass, accessibilityRole, accessibilityLabel, children}: TextWithTooltipProps) {
    const styles = useThemeStyles();
    const processedTextArray = splitTextWithEmojis(text);

    return (
        <Text
            accessibilityRole={accessibilityRole}
            // Omit an absent label to preserve Text's Android TalkBack fallback.
            {...(accessibilityLabel === undefined ? {} : {accessibilityLabel})}
            testID={testID}
            nativeID={nativeID}
            style={style}
            variant={variant}
            numberOfLines={numberOfLines}
            fsClass={forwardedFSClass}
        >
            {children ?? (processedTextArray.length !== 0 ? getProcessedText(processedTextArray, [style, styles.emojisFontFamily]) : text)}
        </Text>
    );
}

export default TextWithTooltip;
