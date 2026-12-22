import ComposerSurface from '@components/ComposerSurface';

import useOnyx from '@hooks/useOnyx';
import useThemeStyles from '@hooks/useThemeStyles';

import ONYXKEYS from '@src/ONYXKEYS';

import type {PropsWithChildren} from 'react';

import React from 'react';

import {useComposerMeta, useComposerSendState, useComposerState} from './ComposerContext';

function ComposerBox({children}: PropsWithChildren) {
    const {reportID} = useComposerState();
    const styles = useThemeStyles();
    const {isFocused} = useComposerState();
    const {isExceedingMaxLength, isBlockedFromConcierge} = useComposerSendState();
    const {containerRef} = useComposerMeta();
    const [isComposerFullSize = false] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT_IS_COMPOSER_FULL_SIZE}${reportID}`);

    return (
        <ComposerSurface
            ref={containerRef}
            isFocused={!isBlockedFromConcierge && isFocused}
            isExceedingMaxLength={isExceedingMaxLength}
            style={isComposerFullSize && styles.chatItemFullComposeBox}
        >
            {children}
        </ComposerSurface>
    );
}

export default ComposerBox;
