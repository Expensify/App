import EmojiPickerButton from '@components/EmojiPicker/EmojiPickerButton';

import useResponsiveLayout from '@hooks/useResponsiveLayout';
import useThemeStyles from '@hooks/useThemeStyles';

import DomUtils from '@libs/DomUtils';
import getElementID from '@libs/getElementID';

import {hideEmojiPicker, isActive as isActiveEmojiPickerAction} from '@userActions/EmojiPickerAction';

import CONST from '@src/CONST';

import React, {useEffect} from 'react';

import {useComposerMeta, useComposerSendState, useComposerState} from './ComposerContext';

function ComposerEmojiPicker() {
    const {reportID} = useComposerState();
    const styles = useThemeStyles();

    const {isInLandscapeMode} = useResponsiveLayout();
    const {composerRef} = useComposerMeta();
    const {isBlockedFromConcierge} = useComposerSendState();

    const chatItemComposeSecondaryRowHeight = styles.chatItemComposeSecondaryRow.height + styles.chatItemComposeSecondaryRow.marginTop + styles.chatItemComposeSecondaryRow.marginBottom;
    const reportActionComposeHeight = styles.chatItemComposeBox.minHeight + chatItemComposeSecondaryRowHeight;
    const emojiOffsetWithComposeBox = (styles.chatItemComposeBox.minHeight - styles.chatItemEmojiButton.height) / 2;
    const emojiShiftVertical = reportActionComposeHeight - emojiOffsetWithComposeBox - CONST.MENU_POSITION_REPORT_ACTION_COMPOSE_BOTTOM;

    // Hide emoji picker on unmount, when switching reports, or when its button goes away on rotating a phone to landscape
    useEffect(
        () => () => {
            if (!isActiveEmojiPickerAction(reportID)) {
                return;
            }
            hideEmojiPicker();
        },
        [reportID, isInLandscapeMode],
    );

    // A phone in landscape leaves the picker room for about two rows of emoji, and the keyboard has its own emojis
    if (isInLandscapeMode) {
        return null;
    }

    return (
        <EmojiPickerButton
            isDisabled={isBlockedFromConcierge}
            onModalHide={(isNavigating) => {
                if (isNavigating) {
                    return;
                }
                const activeElementId = getElementID(DomUtils.getActiveElement());
                if (activeElementId === CONST.COMPOSER.NATIVE_ID || activeElementId === CONST.EMOJI_PICKER_BUTTON_NATIVE_ID) {
                    return;
                }
                composerRef.current?.focus(true);
            }}
            onEmojiSelected={(...args) => composerRef.current?.replaceSelectionWithText(...args)}
            emojiPickerID={reportID}
            shiftVertical={emojiShiftVertical}
        />
    );
}

export default ComposerEmojiPicker;
