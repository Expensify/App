import ColorSchemeWrapper from '@components/ColorSchemeWrapper';
import FocusTrapForModal from '@components/FocusTrap/FocusTrapForModal';
import SidePanelOverlay from '@components/SidePanel/SidePanelOverlay';
import SidePanelResizeHandle from '@components/SidePanel/SidePanelResizeHandle';
import {useWideRHPState} from '@components/WideRHPContextProvider';

import useKeyboardShortcut from '@hooks/useKeyboardShortcut';
import useOnyx from '@hooks/useOnyx';
import useResponsiveLayout from '@hooks/useResponsiveLayout';
import useSafeAreaPaddings from '@hooks/useSafeAreaPaddings';
import useSidePanelState from '@hooks/useSidePanelState';
import useThemeStyles from '@hooks/useThemeStyles';

import ComposerFocusManager from '@libs/ComposerFocusManager';

import {areAllModalsHidden} from '@userActions/Modal';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';

import type {ReactNode, RefObject} from 'react';

import {isRHPVisibleSelector} from '@selectors/Modal';
import React, {useEffect} from 'react';
// eslint-disable-next-line no-restricted-imports
import {Animated, View} from 'react-native';
// Workaround to show SidePanel on top of everything, a react-native Modal would block interactions with the rest of the app
import ModalPortal from 'react-native-web/dist/exports/Modal/ModalPortal.js';

type SidePanelModalProps = {
    children: ReactNode;
    sidePanelTranslateX: RefObject<Animated.Value>;
    shouldHideSidePanelBackdrop: boolean;
    isCoveredByAttachment: boolean;
    closeSidePanel: (options?: {afterTransition?: () => void}) => void;
};

function SidePanelModal({children, sidePanelTranslateX, closeSidePanel, shouldHideSidePanelBackdrop, isCoveredByAttachment}: SidePanelModalProps) {
    const styles = useThemeStyles();
    const {isExtraLargeScreenWidth, shouldUseNarrowLayout} = useResponsiveLayout();
    const {paddingTop, paddingBottom, paddingLeft, paddingRight} = useSafeAreaPaddings();
    const {sidePanelWidth} = useSidePanelState();

    const [isRHPVisible = false] = useOnyx(ONYXKEYS.RAM_ONLY_MODAL, {selector: isRHPVisibleSelector});
    const uniqueModalId = ComposerFocusManager.getId();

    const {wideRHPRouteKeys, isWideRHPFocused, superWideRHPRouteKeys, isSuperWideRHPFocused} = useWideRHPState();

    const shouldOverlayBeVisible = (!!wideRHPRouteKeys.length && isWideRHPFocused) || (!!superWideRHPRouteKeys.length && isSuperWideRHPFocused) || !isRHPVisible;

    const onCloseSidePanelOnSmallScreens = () => {
        if (isExtraLargeScreenWidth) {
            return;
        }

        closeSidePanel();
    };

    // The Escape that closes a modal on top must not also close the panel. Open modals are read on the key press, because Onyx can lag behind.
    useKeyboardShortcut(
        CONST.KEYBOARD_SHORTCUTS.ESCAPE,
        () => {
            if (!areAllModalsHidden()) {
                return;
            }
            closeSidePanel();
        },
        {isActive: !isExtraLargeScreenWidth && !isCoveredByAttachment, shouldBubble: false},
    );
    // Close Side Panel on debug key press i.e. opening the TestTools modal
    useKeyboardShortcut(CONST.KEYBOARD_SHORTCUTS.DEBUG, () => closeSidePanel(), {shouldBubble: true});

    // Close Side Panel on small screens when navigation keyboard shortcuts are used
    useKeyboardShortcut(CONST.KEYBOARD_SHORTCUTS.SEARCH, onCloseSidePanelOnSmallScreens, {shouldBubble: true});
    useKeyboardShortcut(CONST.KEYBOARD_SHORTCUTS.NEW_CHAT, onCloseSidePanelOnSmallScreens, {shouldBubble: true});
    useKeyboardShortcut(CONST.KEYBOARD_SHORTCUTS.SHORTCUTS, onCloseSidePanelOnSmallScreens, {shouldBubble: true});

    // Web back button: push history state and close Side Panel on popstate
    useEffect(() => {
        // Side Panel is not a normal modal on ExtraLargeScreenWidth.
        if (isExtraLargeScreenWidth) {
            return;
        }
        ComposerFocusManager.resetReadyToFocus(uniqueModalId);
        return () => {
            ComposerFocusManager.setReadyToFocus(uniqueModalId);
        };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [isExtraLargeScreenWidth]);

    return (
        <ModalPortal>
            <FocusTrapForModal active={!isExtraLargeScreenWidth}>
                {/* Hidden instead of unmounted, so the chat keeps its scroll position and draft while an attachment covers it. */}
                <View style={[styles.sidePanelContainer, isCoveredByAttachment && styles.visibilityHidden]}>
                    <View>
                        {!shouldHideSidePanelBackdrop && (
                            <SidePanelOverlay
                                onBackdropPress={closeSidePanel}
                                shouldBeVisible={shouldOverlayBeVisible}
                            />
                        )}
                    </View>
                    <ColorSchemeWrapper>
                        <Animated.View
                            style={[
                                styles.sidePanelContent,
                                styles.sidePanelContentWidth(shouldUseNarrowLayout, sidePanelWidth),
                                styles.sidePanelContentBorderWidth(isExtraLargeScreenWidth),
                                {transform: [{translateX: sidePanelTranslateX.current}], paddingTop, paddingBottom, paddingLeft, paddingRight},
                            ]}
                        >
                            {children}
                            <SidePanelResizeHandle />
                        </Animated.View>
                    </ColorSchemeWrapper>
                </View>
            </FocusTrapForModal>
        </ModalPortal>
    );
}

export default SidePanelModal;
