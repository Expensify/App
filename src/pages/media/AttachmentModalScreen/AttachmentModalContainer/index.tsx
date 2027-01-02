import DismissibleBackdrop from '@components/DismissibleBackdrop';
import ScreenWrapper from '@components/ScreenWrapper';

import useLocalize from '@hooks/useLocalize';
import useResponsiveLayout from '@hooks/useResponsiveLayout';
import useThemeStyles from '@hooks/useThemeStyles';

import Navigation from '@libs/Navigation/Navigation';

import AttachmentModalBaseContent from '@pages/media/AttachmentModalScreen/AttachmentModalBaseContent';
import AttachmentStateContextProvider from '@pages/media/AttachmentModalScreen/AttachmentModalBaseContent/AttachmentStateContextProvider';
import AttachmentModalContext from '@pages/media/AttachmentModalScreen/AttachmentModalContext';
import type {AttachmentModalScreenType} from '@pages/media/AttachmentModalScreen/types';

import {setCloseModalScreen} from '@userActions/Modal';

import CONST from '@src/CONST';

import React, {useContext, useEffect} from 'react';
import Animated from 'react-native-reanimated';

import type AttachmentModalContainerProps from './types';

import useAttachmentTransitionStyle from './useAttachmentTransitionStyle';

function AttachmentModalContainer<Screen extends AttachmentModalScreenType>({contentProps, navigation, onShow, onClose}: AttachmentModalContainerProps<Screen>) {
    const styles = useThemeStyles();
    const {translate} = useLocalize();
    const {shouldUseNarrowLayout} = useResponsiveLayout();
    const attachmentsContext = useContext(AttachmentModalContext);
    const transitionStyle = useAttachmentTransitionStyle();

    const resetAttachmentModalAndClose = () => {
        attachmentsContext.setCurrentAttachment(undefined);
        onClose?.();
    };

    const closeScreen = () => {
        // Escape or the close button can be pressed again while the screen is still closing. That must not close the screen below it as well.
        if (!navigation.isFocused()) {
            return;
        }
        Navigation.dismissModal();
        // The current attachment is kept until the screen unmounts, because the content stays on screen during the closing animation.
        onClose?.();
    };

    // The search, the other shortcuts that open a panel, and a click on a notification close what is open first
    useEffect(() => setCloseModalScreen(closeScreen), [closeScreen]);

    useEffect(() => {
        onShow?.();

        return () => {
            resetAttachmentModalAndClose?.();
        };
    }, [resetAttachmentModalAndClose, onShow]);

    return (
        <DismissibleBackdrop onDismiss={closeScreen}>
            <Animated.View
                role={CONST.ROLE.DIALOG}
                aria-modal
                aria-label={contentProps.headerTitle ?? translate('common.attachment')}
                style={[styles.getFullSizeModalCard(shouldUseNarrowLayout), transitionStyle]}
            >
                <ScreenWrapper
                    navigation={navigation}
                    testID="AttachmentModalContainer"
                    includePaddingTop={shouldUseNarrowLayout}
                    enableEdgeToEdgeBottomSafeAreaPadding
                    shouldShowOfflineIndicator={false}
                    disableOfflineIndicatorSafeAreaPadding
                    focusTrapSettings={{
                        focusTrapOptions: {
                            initialFocus: () => contentProps.submitRef?.current ?? false,
                            // The Send button is still outside the window when the screen starts to slide in, and scrolling to it would shift the page.
                            preventScroll: true,
                        },
                    }}
                >
                    <AttachmentStateContextProvider>
                        <AttachmentModalBaseContent
                            {...contentProps}
                            onClose={closeScreen}
                        />
                    </AttachmentStateContextProvider>
                </ScreenWrapper>
            </Animated.View>
        </DismissibleBackdrop>
    );
}

export default AttachmentModalContainer;
