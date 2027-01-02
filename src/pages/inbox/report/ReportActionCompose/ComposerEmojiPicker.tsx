import EmojiPickerButton from '@components/EmojiPicker/EmojiPickerButton';

import useIsInSidePanel from '@hooks/useIsInSidePanel';
import useResponsiveLayout from '@hooks/useResponsiveLayout';
import useThemeStyles from '@hooks/useThemeStyles';

import Accessibility from '@libs/Accessibility';
import canFocusInputOnScreenFocus from '@libs/canFocusInputOnScreenFocus';
import ComposerFocusManager from '@libs/ComposerFocusManager';
import DomUtils from '@libs/DomUtils';
import navigationRef from '@libs/Navigation/navigationRef';

import {hideEmojiPicker, isActive as isActiveEmojiPickerAction} from '@userActions/EmojiPickerAction';
import {areAllModalsHidden} from '@userActions/Modal';

import CONST from '@src/CONST';
import SCREENS from '@src/SCREENS';

import {findFocusedRoute} from '@react-navigation/native';
import React, {useEffect} from 'react';

import {useComposerMeta, useComposerSendState, useComposerState} from './ComposerContext';

function getFocusedRoute() {
    return navigationRef.isReady() ? findFocusedRoute(navigationRef.getRootState()) : undefined;
}

function ComposerEmojiPicker() {
    const {reportID} = useComposerState();
    const styles = useThemeStyles();

    const {isInLandscapeMode, shouldUseNarrowLayout} = useResponsiveLayout();
    const isInSidePanel = useIsInSidePanel();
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

    const restoreComposerFocus = (isNavigating?: boolean) => {
        if (isNavigating) {
            return;
        }
        const previousElement = DomUtils.getActiveElement();
        const activeElementId = previousElement && 'id' in previousElement ? previousElement.id : undefined;
        if (activeElementId === CONST.COMPOSER.NATIVE_ID || activeElementId === CONST.EMOJI_PICKER_BUTTON_NATIVE_ID) {
            return;
        }

        const shouldDelayFocus =
            shouldUseNarrowLayout || isInSidePanel || !canFocusInputOnScreenFocus() || Accessibility.isScreenReaderEnabledSync() || getFocusedRoute()?.name !== SCREENS.REPORT;
        if (shouldDelayFocus) {
            composerRef.current?.focus(true);
            return;
        }

        // Wait for dismissal, but skip the soft keyboard delay so the next keystroke reaches the composer.
        ComposerFocusManager.isReadyToFocus().then(() => {
            const route = getFocusedRoute();
            const activeElement = DomUtils.getActiveElement();
            if (route?.name !== SCREENS.REPORT || !route.params || !('reportID' in route.params) || route.params.reportID !== reportID || !areAllModalsHidden()) {
                return;
            }
            if (activeElement && 'tagName' in activeElement && activeElement.tagName === 'BODY') {
                composerRef.current?.focus();
            }
        });
    };

    return (
        <EmojiPickerButton
            isDisabled={isBlockedFromConcierge}
            onModalHide={restoreComposerFocus}
            onEmojiSelected={(...args) => composerRef.current?.replaceSelectionWithText(...args)}
            emojiPickerID={reportID}
            shiftVertical={emojiShiftVertical}
        />
    );
}

export default ComposerEmojiPicker;
