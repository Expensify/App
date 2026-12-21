import ActivityIndicator from '@components/ActivityIndicator';
import AttachmentCarousel from '@components/Attachments/AttachmentCarousel';
import {AttachmentCarouselPagerActionsContext, AttachmentCarouselPagerStateContext} from '@components/Attachments/AttachmentCarousel/Pager/AttachmentCarouselPagerContext';
import type {AttachmentCarouselPagerActionsContextType, AttachmentCarouselPagerStateContextType} from '@components/Attachments/AttachmentCarousel/Pager/types';
import AttachmentView, {checkIsFileImage} from '@components/Attachments/AttachmentView';
import useAttachmentErrors from '@components/Attachments/AttachmentView/useAttachmentErrors';
import type {Attachment} from '@components/Attachments/types';
import BlockingView from '@components/BlockingViews/BlockingView';
import Button from '@components/Button';
import FSClassView from '@components/FSClassView';
import HeaderWithBackButton from '@components/HeaderWithBackButton';

import useBottomSafeSafeAreaPaddingStyle from '@hooks/useBottomSafeSafeAreaPaddingStyle';
import useIsAttachmentDownloading from '@hooks/useIsAttachmentDownloading';
import useKeyboardShortcut from '@hooks/useKeyboardShortcut';
import {useMemoizedLazyIllustrations} from '@hooks/useLazyAsset';
import useLocalize from '@hooks/useLocalize';
import useNetwork from '@hooks/useNetwork';
import useOnyx from '@hooks/useOnyx';
import useParentReportAction from '@hooks/useParentReportAction';
import useResponsiveLayout from '@hooks/useResponsiveLayout';
import useThemeStyles from '@hooks/useThemeStyles';

import FS from '@libs/Fullstory';
import getNonEmptyStringOnyxID from '@libs/getNonEmptyStringOnyxID';
import getPlatform from '@libs/getPlatform';
import {getOriginalMessage, isMoneyRequestAction} from '@libs/ReportActionsUtils';
import {hasEReceipt, hasReceiptSource} from '@libs/TransactionUtils';
import type {AvatarSource} from '@libs/UserAvatarUtils';

import variables from '@styles/variables';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {FileObject} from '@src/types/utils/Attachment';
import {isEmptyObject} from '@src/types/utils/EmptyObject';
import viewRef from '@src/types/utils/viewRef';

import React, {useContext, useEffect, useState} from 'react';
import {StyleSheet, View} from 'react-native';
import {GestureHandlerRootView} from 'react-native-gesture-handler';
import Animated, {FadeIn, LayoutAnimationConfig, useSharedValue} from 'react-native-reanimated';

import type {AttachmentModalBaseContentProps} from './types';

import {AttachmentStateContext} from './AttachmentStateContextProvider';

function AttachmentModalBaseContent({
    source: sourceProp = '',
    fallbackSource,
    file: filesProp,
    fileToDisplayIndex = 0,
    originalFileName = '',
    attachmentID,
    isAuthTokenRequired = false,
    maybeIcon = false,
    type,
    accountID,
    attachmentLink = '',
    report,
    reportID,
    isWorkspaceAvatar = false,
    headerTitle,
    threeDotsMenuItems: threeDotsMenuItemsProp,
    isLoading = false,
    shouldShowNotFoundPage = false,
    shouldShowCarousel = true,
    shouldDisableSendButton = false,
    shouldDisplayHelpButton = false,
    shouldMinimizeMenuButton = true,
    shouldShowRotateButton = false,
    onRotateButtonPress,
    isRotating = false,
    submitRef,
    onDownloadAttachment,
    downloadingSources,
    shouldAllowDownloadOutsideReportContext = false,
    onClose,
    onConfirm,
    onWillConfirm,
    confirmLeavesScreen = false,
    AttachmentContent,
    onCarouselAttachmentChange = () => {},
    transaction: transactionProp,
    shouldCloseOnSwipeDown = false,
    footerActionButtons,
    customAttachmentContent,
    attachmentViewContainerStyles,
    attachmentOverlay,
    pdfRotation,
}: AttachmentModalBaseContentProps) {
    const styles = useThemeStyles();
    const {shouldUseNarrowLayout} = useResponsiveLayout();
    const {translate} = useLocalize();
    const {isOffline} = useNetwork();
    const illustrations = useMemoizedLazyIllustrations(['ToddBehindCloud']);

    // This logic is used to ensure that the source is updated when the source changes and
    // that the initially provided source is always used as a fallback.
    const [source, setSource] = useState<AvatarSource>(() => sourceProp);
    const isLocalSource = typeof source === 'string' && /^file:|^blob:/.test(source);
    const sourceForAttachmentView = source || sourceProp;
    // A chat attachment can also be downloaded from the chat or the video player menu, and the header shows those downloads too
    const isDownloadingElsewhere = useIsAttachmentDownloading(typeof source === 'string' ? source : undefined);
    useEffect(() => {
        setSource(() => sourceProp);
    }, [sourceProp]);

    const [isAuthTokenRequiredState, setIsAuthTokenRequiredState] = useState(isAuthTokenRequired);
    useEffect(() => {
        setIsAuthTokenRequiredState(isAuthTokenRequired);
    }, [isAuthTokenRequired]);

    const [isConfirmButtonDisabled, setIsConfirmButtonDisabled] = useState(false);
    const parentReportAction = useParentReportAction(report);
    const transactionID = isMoneyRequestAction(parentReportAction) ? getOriginalMessage(parentReportAction)?.IOUTransactionID : undefined;
    const [transactionFromOnyx] = useOnyx(`${ONYXKEYS.COLLECTION.TRANSACTION}${getNonEmptyStringOnyxID(transactionID)}`);
    const transaction = transactionProp ?? transactionFromOnyx;
    const [currentAttachmentLink, setCurrentAttachmentLink] = useState(attachmentLink);
    const [currentPreviewSource, setCurrentPreviewSource] = useState<Attachment['previewSource']>();
    const bottomSafeAreaPaddingStyle = useBottomSafeSafeAreaPaddingStyle({
        addBottomSafeAreaPadding: true,
        addOfflineIndicatorBottomSafeAreaPadding: true,
    });

    const fallbackFile = originalFileName ? {name: originalFileName} : undefined;
    const [files, setFile] = useState<FileObject | FileObject[] | undefined>(() => filesProp ?? fallbackFile);
    const fileToDisplay = Array.isArray(files) ? files.at(fileToDisplayIndex) : files;

    useEffect(() => {
        setFile(filesProp ?? fallbackFile);
    }, [filesProp, fallbackFile, setFile]);

    /**
     * Keeps the attachment source in sync with the attachment displayed currently in the carousel.
     */
    const onNavigate = (attachment: Attachment) => {
        setSource(attachment.source);
        setFile(attachment.file);
        setCurrentPreviewSource(attachment.previewSource);
        setIsAuthTokenRequiredState(attachment.isAuthTokenRequired ?? false);
        onCarouselAttachmentChange(attachment);
        setCurrentAttachmentLink(attachment?.attachmentLink ?? '');
    };

    const threeDotsMenuItems = typeof threeDotsMenuItemsProp === 'function' ? threeDotsMenuItemsProp({file: fileToDisplay, source, isLocalSource}) : (threeDotsMenuItemsProp ?? []);

    const [isDownloadButtonReadyToBeShown, setIsDownloadButtonReadyToBeShown] = useState(true);
    const setDownloadButtonVisibility = (isButtonVisible: boolean) => {
        if (isDownloadButtonReadyToBeShown === isButtonVisible) {
            return;
        }
        setIsDownloadButtonReadyToBeShown(isButtonVisible);
    };

    /**
     * Execute the onConfirm callback and close the modal.
     */
    const submitAndClose = () => {
        // If the modal has already been closed or the confirm button is disabled
        // do not submit.
        if (isConfirmButtonDisabled) {
            return;
        }

        onWillConfirm?.();
        const confirm = () => onConfirm?.(Object.assign(files ?? {}, {source}));

        // Sequence close and confirm so the screen underneath never flashes between them. On native the modal must close
        // first, otherwise the back navigation latches onto the confirm navigation and loops.
        if (confirmLeavesScreen) {
            const platform = getPlatform();
            const isNativePlatform = platform === CONST.PLATFORM.IOS || platform === CONST.PLATFORM.ANDROID;
            if (isNativePlatform) {
                onClose?.({shouldCallDirectly: true});
                confirm();
            } else {
                confirm();
                onClose?.();
            }
            return;
        }

        onClose?.();

        // Defer onConfirm to the next frame so the target screen has time to unfreeze and re-mount its refs (e.g. composerRef.clearWorklet)
        requestAnimationFrame(confirm);
    };

    // Close the modal when the escape key is pressed
    useKeyboardShortcut(CONST.KEYBOARD_SHORTCUTS.ESCAPE, () => onClose?.(), {shouldBubble: true});

    const {setAttachmentError, isErrorInAttachment, clearAttachmentErrors} = useAttachmentErrors();
    useEffect(() => {
        return () => {
            clearAttachmentErrors();
        };
    }, [clearAttachmentErrors]);

    const {isAttachmentLoaded} = useContext(AttachmentStateContext);
    const isEReceipt = transaction && !hasReceiptSource(transaction) && hasEReceipt(transaction);
    const isFileImage = typeof source !== 'function' && checkIsFileImage(source, fileToDisplay?.name, fileToDisplay?.type);
    const isSourceLoaded = isAttachmentLoaded?.(source) || (!!currentPreviewSource && isAttachmentLoaded?.(currentPreviewSource));
    let shouldShowDownloadButton;
    const isValidContext = !isEmptyObject(report) || type === CONST.ATTACHMENT_TYPE.SEARCH || shouldAllowDownloadOutsideReportContext;
    if (!isValidContext || isErrorInAttachment(source) || isEReceipt) {
        shouldShowDownloadButton = false;
    } else {
        shouldShowDownloadButton = !!onDownloadAttachment && isDownloadButtonReadyToBeShown && !shouldShowNotFoundPage && !isOffline && !isLocalSource && (!isFileImage || isSourceLoaded);
    }

    // We need to pass a shared value of type boolean to the context, so `falseSV` acts as a default value.
    const falseSV = useSharedValue(false);
    const stateValue: AttachmentCarouselPagerStateContextType = {
        pagerItems: [{source: sourceForAttachmentView, index: 0, isActive: true}],
        activePage: 0,
        pagerRef: undefined,
        isPagerScrolling: falseSV,
        isScrollEnabled: falseSV,
    };

    const actionsValue: AttachmentCarouselPagerActionsContextType = {
        onTap: () => {},
        onScaleChanged: () => {},
        onAttachmentError: setAttachmentError,
        ...(shouldCloseOnSwipeDown ? {onSwipeDown: onClose} : {}),
    };

    const shouldDisplayContent = !shouldShowNotFoundPage && !isLoading;
    let Content;
    if (AttachmentContent) {
        Content = (
            <AttachmentContent
                fileToDisplay={fileToDisplay}
                files={files}
            />
        );
    } else {
        Content =
            !isEmptyObject(report) && shouldShowCarousel && type !== CONST.ATTACHMENT_TYPE.SEARCH ? (
                <AttachmentCarousel
                    accountID={accountID}
                    type={type}
                    attachmentID={attachmentID}
                    report={report}
                    onNavigate={onNavigate}
                    source={sourceProp}
                    setDownloadButtonVisibility={setDownloadButtonVisibility}
                    attachmentLink={currentAttachmentLink}
                    onAttachmentError={setAttachmentError}
                />
            ) : (
                !!sourceForAttachmentView && (
                    <AttachmentCarouselPagerStateContext.Provider value={stateValue}>
                        <AttachmentCarouselPagerActionsContext.Provider value={actionsValue}>
                            <AttachmentView
                                containerStyles={[styles.mh5]}
                                source={sourceForAttachmentView}
                                isAuthTokenRequired={isAuthTokenRequiredState}
                                file={fileToDisplay}
                                onToggleKeyboard={setIsConfirmButtonDisabled}
                                isWorkspaceAvatar={isWorkspaceAvatar}
                                maybeIcon={maybeIcon}
                                fallbackSource={fallbackSource}
                                isUsedInAttachmentModal
                                transactionID={transaction?.transactionID}
                                transaction={transaction}
                                isUploaded={!isEmptyObject(report)}
                                reportID={reportID ?? (!isEmptyObject(report) ? report.reportID : undefined)}
                                rotation={pdfRotation}
                            />
                        </AttachmentCarouselPagerActionsContext.Provider>
                    </AttachmentCarouselPagerStateContext.Provider>
                )
            );
    }

    return (
        <GestureHandlerRootView style={styles.flex1}>
            <HeaderWithBackButton
                shouldMinimizeMenuButton={shouldMinimizeMenuButton}
                title={headerTitle ?? translate('common.attachment')}
                shouldShowBorderBottom
                shouldShowDownloadButton={shouldShowDownloadButton}
                isDownloading={!!downloadingSources?.includes(source) || isDownloadingElsewhere}
                shouldShowRotateButton={shouldShowRotateButton}
                onRotateButtonPress={onRotateButtonPress}
                isRotating={isRotating}
                shouldDisplayHelpButton={shouldDisplayHelpButton}
                onDownloadButtonPress={() => onDownloadAttachment?.({file: fileToDisplay, source})}
                shouldShowCloseButton={!shouldUseNarrowLayout}
                shouldShowBackButton={shouldUseNarrowLayout}
                onBackButtonPress={onClose}
                onCloseButtonPress={onClose}
                shouldShowThreeDotsButton={threeDotsMenuItems.length > 0}
                threeDotsMenuItems={threeDotsMenuItems}
                threeDotsAnchorAlignment={{
                    horizontal: CONST.MODAL.ANCHOR_ORIGIN_HORIZONTAL.LEFT,
                    vertical: CONST.MODAL.ANCHOR_ORIGIN_VERTICAL.TOP,
                }}
                shouldSetModalVisibility={false}
                shouldOverlayDots
                subTitleLink={currentAttachmentLink ?? ''}
            />
            {/* The modal renders outside the chat's masked views, so attachments opened from a masked chat take its class here */}
            <FSClassView
                style={[styles.imageModalImageCenterContainer, attachmentViewContainerStyles]}
                forwardedFSClass={isEmptyObject(report) ? undefined : FS.getChatFSClass(report)}
            >
                {isLoading && (
                    <View style={[StyleSheet.absoluteFill, styles.fullScreenLoading]}>
                        <ActivityIndicator
                            size={CONST.ACTIVITY_INDICATOR_SIZE.LARGE}
                            testID="attachment-loading-spinner"
                        />
                    </View>
                )}
                {shouldShowNotFoundPage && !isLoading && (
                    <BlockingView
                        icon={illustrations.ToddBehindCloud}
                        iconWidth={variables.modalTopIconWidth}
                        iconHeight={variables.modalTopIconHeight}
                        title={translate('notFound.notHere')}
                        subtitle={translate('notFound.pageNotFound')}
                        linkTranslationKey="notFound.goBackHome"
                        onLinkPress={onClose}
                    />
                )}
                {shouldDisplayContent && (customAttachmentContent ?? Content)}
                {shouldDisplayContent && attachmentOverlay}
            </FSClassView>
            {!!footerActionButtons && (
                <LayoutAnimationConfig skipEntering>
                    <Animated.View
                        style={bottomSafeAreaPaddingStyle}
                        entering={FadeIn}
                    >
                        {footerActionButtons}
                    </Animated.View>
                </LayoutAnimationConfig>
            )}
            {/* If we have an onConfirm method show a confirmation button */}
            {!!onConfirm && !isConfirmButtonDisabled && (
                <LayoutAnimationConfig skipEntering>
                    {!!onConfirm && !isConfirmButtonDisabled && (
                        <Animated.View
                            style={bottomSafeAreaPaddingStyle}
                            entering={FadeIn}
                        >
                            <Button
                                ref={submitRef ? viewRef(submitRef) : undefined}
                                variant={CONST.BUTTON_VARIANT.SUCCESS}
                                size={CONST.BUTTON_SIZE.LARGE}
                                style={[styles.buttonConfirm, shouldUseNarrowLayout ? {} : styles.attachmentButtonBigScreen]}
                                onPress={submitAndClose}
                                isDisabled={isConfirmButtonDisabled || shouldDisableSendButton}
                                sentryLabel={CONST.SENTRY_LABEL.ATTACHMENT_MODAL.SEND_BUTTON}
                            >
                                <Button.KeyboardShortcut />
                                <Button.Text style={[styles.buttonConfirmText]}>{translate('common.send')}</Button.Text>
                            </Button>
                        </Animated.View>
                    )}
                </LayoutAnimationConfig>
            )}
        </GestureHandlerRootView>
    );
}

export default AttachmentModalBaseContent;
