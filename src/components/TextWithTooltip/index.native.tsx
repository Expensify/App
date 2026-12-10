import Text from '@components/Text';

import useThemeStyles from '@hooks/useThemeStyles';

import {getProcessedText, splitTextWithEmojis} from '@libs/EmojiUtils';

import React from 'react';

import type TextWithTooltipProps from './types';

function TextWithTooltip({testID, text, style, variant, numberOfLines = 1, forwardedFSClass, children}: TextWithTooltipProps) {
    const styles = useThemeStyles();
    const processedTextArray = splitTextWithEmojis(text);

    return (
        <Text
            testID={testID}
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
