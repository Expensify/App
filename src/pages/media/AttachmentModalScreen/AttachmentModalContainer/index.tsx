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

import CONST from '@src/CONST';

import {useRoute} from '@react-navigation/native';
import React, {useContext, useEffect} from 'react';
import {View} from 'react-native';

import type AttachmentModalContainerProps from './types';

function AttachmentModalContainer<Screen extends AttachmentModalScreenType>({contentProps, navigation, onShow, onClose}: AttachmentModalContainerProps<Screen>) {
    const styles = useThemeStyles();
    const {translate} = useLocalize();
    const {shouldUseNarrowLayout} = useResponsiveLayout();
    const {key: routeKey} = useRoute();
    const attachmentsContext = useContext(AttachmentModalContext);

    const resetAttachmentModalAndClose = () => {
        attachmentsContext.setCurrentAttachment(undefined);
        onClose?.();
    };

    const closeScreen = () => {
        // Sending a file from Home opens the Concierge chat before the preview closes. The preview is then below the chat,
        // so it has to be removed by its key, or Back from the chat would show the sent file again.
        if (navigation.isFocused()) {
            Navigation.dismissModal();
        } else {
            Navigation.removeScreenByKey(routeKey);
        }
        // The current attachment is kept until the screen unmounts, because the content stays on screen during the closing animation.
        onClose?.();
    };

    const closeScreenFromBackdrop = () => {
        // Escape can be pressed again while the screen is still closing. That must not close the screen below it as well.
        if (!navigation.isFocused()) {
            return;
        }
        closeScreen();
    };

    useEffect(() => {
        onShow?.();

        return () => {
            resetAttachmentModalAndClose?.();
        };
    }, [resetAttachmentModalAndClose, onShow]);

    return (
        <DismissibleBackdrop onDismiss={closeScreenFromBackdrop}>
            <View
                role={CONST.ROLE.DIALOG}
                aria-modal
                aria-label={contentProps.headerTitle ?? translate('common.attachment')}
                style={styles.getFullSizeModalCard(shouldUseNarrowLayout)}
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
            </View>
        </DismissibleBackdrop>
    );
}

export default AttachmentModalContainer;
