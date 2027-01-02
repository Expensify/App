import ActivityIndicator from '@components/ActivityIndicator';
import Button from '@components/Button';
import HeaderTitle from '@components/HeaderTitle';
import Icon from '@components/Icon';
import {PressableWithFeedback} from '@components/Pressable';
import Text from '@components/Text';

import useBottomSafeSafeAreaPaddingStyle from '@hooks/useBottomSafeSafeAreaPaddingStyle';
import {useMemoizedLazyExpensifyIcons} from '@hooks/useLazyAsset';
import useLocalize from '@hooks/useLocalize';
import useResponsiveLayout from '@hooks/useResponsiveLayout';
import useTheme from '@hooks/useTheme';
import useThemeStyles from '@hooks/useThemeStyles';

import CONST from '@src/CONST';

import type {ValueOf} from 'type-fest';

import noop from 'lodash/noop';
import React, {useEffect, useRef, useState} from 'react';
import {View} from 'react-native';

import Modal from '.';

type FileDownloadStatus = ValueOf<typeof CONST.FILE_DOWNLOAD_STATUS>;

type FileDownloadModalProps = {
    /** Header text shown at the top of the modal */
    title: string;

    /** Whether the file is still generating, ready to download, or failed to generate */
    status: FileDownloadStatus;

    /** Message shown under the header (generating / ready / error copy) */
    message: string;

    /** More content shown under the message, for anything specific to the file being downloaded */
    children?: React.ReactNode;

    /** Downloads the generated file; called on auto-download and on the download button press */
    onDownload: () => void;

    /** Whether pressing the download button also closes the modal */
    shouldCloseOnDownload?: boolean;

    /** Whether the download button uses the success (green) style once the file is ready */
    shouldUseSuccessButton?: boolean;

    /** Whether the modal should prevent dismissal whilst the file is generating */
    shouldPreventDismissWhileGenerating?: boolean;

    isVisible: boolean;

    /** Whether this modal should count as covering the product marketing window */
    shouldTreatModalAsCovering?: boolean;

    /** Called when the modal is closed */
    onClose: () => void;

    /** Called after the modal has finished hiding */
    onModalHide?: () => void;
};

/**
 * Shared modal for server-generated file downloads (report PDFs, Expensify Card statements, etc.). It shows a
 * generating/ready/failed state, auto-downloads once generation finishes while the modal is open, and offers a manual
 * download button. Callers supply the status, copy, and download action for their specific file.
 */
function FileDownloadModal({
    title,
    status,
    message,
    children,
    onDownload,
    shouldCloseOnDownload = false,
    shouldUseSuccessButton = false,
    shouldPreventDismissWhileGenerating = false,
    isVisible,
    shouldTreatModalAsCovering = false,
    onClose,
    onModalHide,
}: FileDownloadModalProps) {
    const shouldAutoDownload = useRef(false);
    const [canCloseOnBackdropPress, setCanCloseOnBackdropPress] = useState(false);

    const {translate} = useLocalize();
    // We need to use isSmallScreenWidth here because the Modal breaks in RHP with shouldUseNarrowLayout.
    // eslint-disable-next-line rulesdir/prefer-shouldUseNarrowLayout-instead-of-isSmallScreenWidth
    const {isSmallScreenWidth} = useResponsiveLayout();
    const styles = useThemeStyles();
    const theme = useTheme();
    const expensifyIcons = useMemoizedLazyExpensifyIcons(['Close']);

    const isReady = status === CONST.FILE_DOWNLOAD_STATUS.READY;
    const hasFailed = status === CONST.FILE_DOWNLOAD_STATUS.FAILED;
    const isDismissible = !shouldPreventDismissWhileGenerating || status !== CONST.FILE_DOWNLOAD_STATUS.GENERATING;

    useEffect(() => {
        shouldAutoDownload.current = isVisible;
    }, [isVisible]);

    // The second press of a double press on the button that opened the modal lands on the background. Closing the modal
    // then would cancel the file, and for Submit via PDF it would also retract the report.
    useEffect(() => {
        const timer = setTimeout(() => setCanCloseOnBackdropPress(true), CONST.DOUBLE_PRESS_GUARD_MS);
        return () => clearTimeout(timer);
    }, []);

    useEffect(() => {
        if (!isVisible || !shouldAutoDownload.current || !isReady) {
            return;
        }
        onDownload();
        shouldAutoDownload.current = false;
    }, [isReady, isVisible, onDownload]);

    const bottomSafeAreaPaddingStyle = useBottomSafeSafeAreaPaddingStyle({
        addBottomSafeAreaPadding: isSmallScreenWidth,
        addOfflineIndicatorBottomSafeAreaPadding: false,
        style: [styles.flexRow, styles.m5],
    });

    return (
        <Modal
            onClose={isDismissible ? onClose : noop}
            onBackdropPress={isDismissible && canCloseOnBackdropPress ? onClose : noop}
            // A background press that doesn't close the modal must not release the keyboard focus from it either
            shouldDeactivateFocusTrapOnOutsideInteraction={canCloseOnBackdropPress}
            onModalHide={onModalHide}
            isVisible={isVisible}
            shouldTreatModalAsCovering={shouldTreatModalAsCovering}
            type={isSmallScreenWidth ? CONST.MODAL.MODAL_TYPE.BOTTOM_DOCKED : CONST.MODAL.MODAL_TYPE.CONFIRM}
            innerContainerStyle={styles.pv0}
            enableEdgeToEdgeBottomSafeAreaPadding
        >
            <View style={bottomSafeAreaPaddingStyle}>
                <View style={[styles.flex1]}>
                    <View style={[styles.flexRow, styles.mb4]}>
                        <View style={[styles.flex1]}>
                            <View style={[styles.flexRow]}>
                                <HeaderTitle>
                                    <HeaderTitle.Text>{title}</HeaderTitle.Text>
                                </HeaderTitle>
                            </View>
                            <Text style={[styles.mt5, styles.textAlignLeft]}>{message}</Text>
                            {!!children && <View style={[styles.mt2, styles.gap2]}>{children}</View>}
                        </View>

                        {status === CONST.FILE_DOWNLOAD_STATUS.GENERATING && (
                            <View style={[styles.dFlex, styles.justifyContentEnd]}>
                                <ActivityIndicator
                                    size={CONST.ACTIVITY_INDICATOR_SIZE.SMALL}
                                    color={theme.textSupporting}
                                    style={styles.ml3}
                                />
                            </View>
                        )}
                    </View>
                    {isDismissible && (
                        <Button
                            sentryLabel={isReady ? CONST.SENTRY_LABEL.FILE_DOWNLOAD_MODAL.DOWNLOAD : CONST.SENTRY_LABEL.FILE_DOWNLOAD_MODAL.CLOSE}
                            style={[styles.mt3, styles.noSelect]}
                            variant={shouldUseSuccessButton && isReady ? CONST.BUTTON_VARIANT.SUCCESS : undefined}
                            onPress={() => {
                                if (!isReady) {
                                    onClose();
                                    return;
                                }

                                onDownload();
                                if (shouldCloseOnDownload) {
                                    onClose();
                                }
                            }}
                        >
                            <Button.Text>{isReady ? translate('common.download') : translate(hasFailed ? 'common.close' : 'common.cancel')}</Button.Text>
                        </Button>
                    )}
                </View>
                {isDismissible && (
                    <PressableWithFeedback
                        onPress={onClose}
                        role={CONST.ROLE.BUTTON}
                        accessibilityLabel={translate('common.close')}
                        wrapperStyle={[styles.pAbsolute, styles.r0]}
                        sentryLabel={CONST.SENTRY_LABEL.MORE_MENU.CLOSE_PDF_MODAL}
                    >
                        <Icon
                            src={expensifyIcons.Close}
                            fill={theme.icon}
                        />
                    </PressableWithFeedback>
                )}
            </View>
        </Modal>
    );
}

FileDownloadModal.displayName = 'FileDownloadModal';

export default FileDownloadModal;
export type {FileDownloadModalProps};
