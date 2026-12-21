import FloatingButtonGlass, {isFloatingButtonGlassAvailable} from '@components/FloatingButtonGlass';

import useOnyx from '@hooks/useOnyx';
import useTheme from '@hooks/useTheme';
import useThemeStyles from '@hooks/useThemeStyles';

import ONYXKEYS from '@src/ONYXKEYS';

import type {PropsWithChildren} from 'react';

import React from 'react';
import {View} from 'react-native';

import {useComposerMeta, useComposerSendState, useComposerState} from './ComposerContext';

function ComposerBox({children}: PropsWithChildren) {
    const {reportID} = useComposerState();
    const styles = useThemeStyles();
    const theme = useTheme();
    const {isFocused} = useComposerState();
    const {isExceedingMaxLength, isBlockedFromConcierge} = useComposerSendState();
    const {containerRef} = useComposerMeta();
    const [isComposerFullSize = false] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT_IS_COMPOSER_FULL_SIZE}${reportID}`);
    const shouldUseFocusedColor = !isBlockedFromConcierge && isFocused;

    const containerStyles = [
        shouldUseFocusedColor ? styles.chatItemComposeBoxFocusedColor : styles.chatItemComposeBoxColor,
        styles.flexRow,
        styles.chatItemComposeBox,
        isFloatingButtonGlassAvailable ? styles.chatItemComposeBoxGlass : undefined,
        isComposerFullSize && styles.chatItemFullComposeBox,
        isExceedingMaxLength && styles.borderColorDanger,
    ];

    return (
        <View
            ref={containerRef}
            style={containerStyles}
        >
            <FloatingButtonGlass
                tintColor={theme.componentBG}
                style={styles.chatItemComposeBoxGlass}
                isInteractive={false}
            />
            {children}
        </View>
    );
}

export default ComposerBox;
