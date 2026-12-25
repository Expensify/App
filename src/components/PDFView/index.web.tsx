import {useAttachmentCarouselPagerActions, useAttachmentCarouselPagerState} from '@components/Attachments/AttachmentCarousel/Pager/AttachmentCarouselPagerContext';
import LoadingIndicator from '@components/LoadingIndicator';
import MultiGestureCanvas from '@components/MultiGestureCanvas';
import PDF_DOCUMENT_OPTIONS from '@components/PDFThumbnail/pdfDocumentOptions';
import PressableWithoutFeedback from '@components/Pressable/PressableWithoutFeedback';

import useCachedAuthImage from '@hooks/useCachedAuthImage';
import useIsFSLabelMasked from '@hooks/useIsFSLabelMasked';
import useLocalize from '@hooks/useLocalize';
import useOnyx from '@hooks/useOnyx';
import usePrevious from '@hooks/usePrevious';
import useResponsiveLayout from '@hooks/useResponsiveLayout';
import useStyleUtils from '@hooks/useStyleUtils';
import useThemeStyles from '@hooks/useThemeStyles';
import useWindowDimensions from '@hooks/useWindowDimensions';

import {isMobile} from '@libs/Browser';
import isHTMLElement from '@libs/isHTMLElement';
import getAPIAuthorizationHeader from '@libs/Network/getAPIAuthorizationHeader';

import variables from '@styles/variables';

import {retrieveMaxCanvasArea, retrieveMaxCanvasHeight, retrieveMaxCanvasWidth} from '@userActions/CanvasSize';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {Dimensions} from '@src/types/utils/Layout';

// eslint-disable-next-line no-restricted-imports
import type {ComponentRef, CSSProperties, ReactNode} from 'react';
import type {LayoutChangeEvent} from 'react-native';

import {authTokenSelector} from '@selectors/Session';
import React, {useEffect, useRef, useState} from 'react';
import {PDFPreviewer} from 'react-fast-pdf';
import {View} from 'react-native';
import {useAnimatedReaction, useSharedValue} from 'react-native-reanimated';
import {scheduleOnRN} from 'react-native-worklets';

import type {PDFViewProps} from './types';

import focusPDFScrollerWhenReady from './focusPDFScrollerWhenReady';
import PDFFirstPagePreview from './PDFFirstPagePreview';
import PDFPasswordForm from './PDFPasswordForm';
import runWhenPDFViewerIsReady from './runWhenPDFViewerIsReady';
import {useSharedReceiptPDFSource} from './sharedReceiptPDF';

const LOADING_THUMBNAIL_HEIGHT = 250;
const LOADING_THUMBNAIL_WIDTH = 250;
const PDF_MIN_SCALE = 1;
const PDF_SCROLL_DISABLED_SCALE = 2;
const PDF_ZOOM_RANGE = {max: 5};

type MobilePDFGestureCanvasProps = {
    children: (shouldDisablePDFScroll: boolean) => ReactNode;
    onScaleChanged?: (scale: number) => void;
};

function MobilePDFGestureCanvas({children, onScaleChanged}: MobilePDFGestureCanvasProps) {
    const styles = useThemeStyles();
    const StyleUtils = useStyleUtils();
    const [canvasSize, setCanvasSize] = useState<Dimensions>();
    const isPagerScrollingFallback = useSharedValue(false);
    const isScrollEnabledFallback = useSharedValue(true);
    const isTransformGestureActive = useSharedValue(false);
    const state = useAttachmentCarouselPagerState();
    const actions = useAttachmentCarouselPagerActions();
    const [shouldDisablePDFScroll, setShouldDisablePDFScroll] = useState(false);
    const shouldDisablePDFScrollRef = useRef(false);
    const scaleRef = useRef(PDF_MIN_SCALE);
    const isTransformingRef = useRef(false);
    const lastScaleChangeSignalRef = useRef(PDF_MIN_SCALE);

    const updateShouldDisablePDFScroll = (shouldBlockScroll: boolean) => {
        if (shouldDisablePDFScrollRef.current === shouldBlockScroll) {
            return;
        }

        shouldDisablePDFScrollRef.current = shouldBlockScroll;
        setShouldDisablePDFScroll(shouldBlockScroll);
    };

    const notifyScaleChanged = (scale: number) => {
        if (lastScaleChangeSignalRef.current === scale) {
            return;
        }

        lastScaleChangeSignalRef.current = scale;
        onScaleChanged?.(scale);
        actions?.onScaleChanged?.(scale);
    };

    const updatePDFGestureState = () => {
        const shouldBlockScroll = isTransformingRef.current || scaleRef.current > PDF_MIN_SCALE;

        updateShouldDisablePDFScroll(shouldBlockScroll);
        notifyScaleChanged(shouldBlockScroll ? PDF_SCROLL_DISABLED_SCALE : PDF_MIN_SCALE);
    };

    const updateCanvasSize = ({
        nativeEvent: {
            layout: {width, height},
        },
    }: LayoutChangeEvent) => {
        if (!width || !height) {
            return;
        }

        setCanvasSize((prevCanvasSize) => {
            if (prevCanvasSize?.width === width && prevCanvasSize.height === height) {
                return prevCanvasSize;
            }

            return {width, height};
        });
    };

    const scaleChange = (scale: number) => {
        scaleRef.current = scale;
        updatePDFGestureState();
    };

    const transformGestureStateChange = (isTransforming: boolean) => {
        isTransformingRef.current = isTransforming;
        updatePDFGestureState();
    };

    useAnimatedReaction(
        () => isTransformGestureActive.get(),
        (isTransforming) => {
            scheduleOnRN(transformGestureStateChange, isTransforming);
        },
    );

    return (
        <View
            style={[styles.flex1, styles.w100, styles.h100]}
            onLayout={updateCanvasSize}
        >
            {!!canvasSize && (
                <MultiGestureCanvas
                    canvasSize={canvasSize}
                    contentSize={canvasSize}
                    zoomRange={PDF_ZOOM_RANGE}
                    pagerGesture={state?.pagerGesture}
                    isUsedInCarousel={!!state?.pagerRef}
                    shouldDisableTransformationGestures={state?.isPagerScrolling ?? isPagerScrollingFallback}
                    isTransformGestureActive={isTransformGestureActive}
                    isPagerScrollEnabled={state?.isScrollEnabled ?? isScrollEnabledFallback}
                    onTap={actions?.onTap}
                    onScaleChanged={scaleChange}
                    shouldDisableSwipeDownToClose
                    shouldPreventTouchEndDefault={false}
                    externalGestureHandler={state?.externalGestureHandler}
                >
                    <View style={StyleUtils.getWidthAndHeightStyle(canvasSize.width, canvasSize.height)}>{children(shouldDisablePDFScroll)}</View>
                </MultiGestureCanvas>
            )}
        </View>
    );
}

function PDFView({
    onToggleKeyboard,
    fileName,
    onPress,
    isFocused,
    onScaleChanged,
    sourceURL,
    previewSourceURL,
    isUsedInAttachmentModal,
    isUsedAsChatAttachment,
    onLoadError,
    rotation,
}: PDFViewProps) {
    const file = useSharedReceiptPDFSource(sourceURL, !!isUsedInAttachmentModal && !isUsedAsChatAttachment);
    const [isKeyboardOpen, setIsKeyboardOpen] = useState(false);
    const styles = useThemeStyles();
    const StyleUtils = useStyleUtils();
    const {windowHeight} = useWindowDimensions();
    const {shouldUseNarrowLayout} = useResponsiveLayout();
    const prevWindowHeight = usePrevious(windowHeight);
    const {translate} = useLocalize();
    // On the web, file names from a masked chat stay out of the label, which FullStory would record
    const isFileNameMasked = useIsFSLabelMasked();

    const [maxCanvasArea] = useOnyx(ONYXKEYS.MAX_CANVAS_AREA);
    const [maxCanvasHeight] = useOnyx(ONYXKEYS.MAX_CANVAS_HEIGHT);
    const [maxCanvasWidth] = useOnyx(ONYXKEYS.MAX_CANVAS_WIDTH);
    const [authToken] = useOnyx(ONYXKEYS.SESSION, {selector: authTokenSelector});
    const shouldUsePDFGestureZoom = isMobile() && !!isUsedInAttachmentModal && !isUsedAsChatAttachment;
    const containerRef = useRef<ComponentRef<typeof View>>(null);
    // The chat has already stored a picture of page 1, so it can be read while the PDF loads. A narrow layout keeps the
    // spinner only: whole pages fit in it, and PDFPreviewer then centers a single page but starts a longer PDF at the
    // top, so without the page count the picture could stand in the wrong place.
    const canShowFirstPagePreview = !shouldUseNarrowLayout && !shouldUsePDFGestureZoom;
    const {cachedUri: cachedPreviewUri} = useCachedAuthImage(previewSourceURL, canShowFirstPagePreview);
    const [isViewerReady, setIsViewerReady] = useState(false);
    const firstPagePreviewUri = canShowFirstPagePreview && !isViewerReady ? cachedPreviewUri : undefined;
    const httpHeaders = getAPIAuthorizationHeader(sourceURL, authToken);
    const documentOptions = httpHeaders ? {...PDF_DOCUMENT_OPTIONS, httpHeaders} : PDF_DOCUMENT_OPTIONS;

    /**
     * On small screens notify parent that the keyboard has opened or closed.
     *
     * @param isKBOpen True if keyboard is open
     */
    const toggleKeyboardOnSmallScreens = (isKBOpen: boolean) => {
        if (!shouldUseNarrowLayout) {
            return;
        }
        setIsKeyboardOpen(isKBOpen);
        onToggleKeyboard?.(isKBOpen);
    };

    /**
     * Verify that the canvas limits have been calculated already, if not calculate them and put them in Onyx
     */
    const retrieveCanvasLimits = () => {
        if (!maxCanvasArea) {
            retrieveMaxCanvasArea();
        }

        if (!maxCanvasHeight) {
            retrieveMaxCanvasHeight();
        }

        if (!maxCanvasWidth) {
            retrieveMaxCanvasWidth();
        }
    };

    useEffect(() => {
        retrieveCanvasLimits();
        // This rule needs to be applied so that this effect is executed only when the component is mounted
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    useEffect(() => {
        // Use window height changes to toggle the keyboard. To maintain keyboard state
        // on all platforms we also use focus/blur events. So we need to make sure here
        // that we avoid redundant keyboard toggling.
        // Minus 100px is needed to make sure that when the internet connection is
        // disabled in android chrome and a small 'No internet connection' text box appears,
        // we do not take it as a sign to open the keyboard
        if (!isKeyboardOpen && windowHeight < prevWindowHeight - 100) {
            toggleKeyboardOnSmallScreens(true);
        } else if (isKeyboardOpen && windowHeight > prevWindowHeight) {
            toggleKeyboardOnSmallScreens(false);
        }
    }, [isKeyboardOpen, prevWindowHeight, toggleKeyboardOnSmallScreens, windowHeight]);

    // The attachment modal has no initial focus target, so focus falls back to the body and arrow keys scroll the
    // chat behind the modal. Focus the PDF scroller once it renders so arrow keys scroll the PDF instead.
    useEffect(() => {
        if (!isUsedInAttachmentModal || isUsedAsChatAttachment || isFocused === false || shouldUsePDFGestureZoom) {
            return;
        }

        const container = containerRef.current;
        if (!isHTMLElement(container)) {
            return;
        }

        // Using || intentionally so an empty fileName falls back to the default label
        return focusPDFScrollerWhenReady(container, fileName || translate('attachmentView.unknownFilename'));
    }, [fileName, isFocused, isUsedAsChatAttachment, isUsedInAttachmentModal, shouldUsePDFGestureZoom, translate]);

    useEffect(() => {
        const container = containerRef.current;
        if (!firstPagePreviewUri || !isHTMLElement(container)) {
            return;
        }

        return runWhenPDFViewerIsReady(container, () => setIsViewerReady(true));
    }, [firstPagePreviewUri]);

    const renderPDFView = () => {
        const outerContainerStyle = [styles.w100, styles.h100, styles.justifyContentCenter, styles.alignItemsCenter];

        const renderPDFPreviewer = (shouldDisablePDFScroll = false) => {
            // The receipt preview's bytes are being copied, which takes a few milliseconds.
            if (!file) {
                return <LoadingIndicator />;
            }

            const contentContainerStyle: CSSProperties = {
                ...(isUsedInAttachmentModal ? styles.imageModalPDF : styles.flex1),
                // While zoomed we hand vertical scrolling back to the browser (`pan-y`) instead of blocking all
                // native scroll (`none`), so a multi-page PDF can still be scrolled to its other pages. The gesture
                // canvas keeps owning horizontal panning and pinch zoom, and the browser's touch-action arbitration
                // prevents the two from fighting over the same drag.
                ...(shouldDisablePDFScroll ? {touchAction: 'pan-y'} : {}),
            };

            return (
                <>
                    <PDFPreviewer
                        contentContainerStyle={contentContainerStyle}
                        file={file}
                        options={documentOptions}
                        pageMaxWidth={variables.pdfPageMaxWidth}
                        isSmallScreen={shouldUseNarrowLayout}
                        maxCanvasWidth={maxCanvasWidth}
                        maxCanvasHeight={maxCanvasHeight}
                        maxCanvasArea={maxCanvasArea}
                        LoadingComponent={
                            <LoadingIndicator
                                style={[
                                    isUsedAsChatAttachment && [
                                        styles.chatItemPDFAttachmentLoading,
                                        StyleUtils.getWidthAndHeightStyle(LOADING_THUMBNAIL_WIDTH, LOADING_THUMBNAIL_HEIGHT),
                                        styles.pRelative,
                                    ],
                                    // The spinner's background would cover the preview
                                    !!firstPagePreviewUri && [styles.opacity1, styles.bgTransparent],
                                ]}
                            />
                        }
                        shouldShowErrorComponent={false}
                        onLoadError={onLoadError}
                        rotation={rotation}
                        renderPasswordForm={({isPasswordInvalid, onSubmit, onPasswordChange}) => (
                            <PDFPasswordForm
                                isFocused={!!isFocused}
                                isPasswordInvalid={isPasswordInvalid}
                                onSubmit={onSubmit}
                                onPasswordUpdated={onPasswordChange}
                            />
                        )}
                    />
                    {!!firstPagePreviewUri && <PDFFirstPagePreview uri={firstPagePreviewUri} />}
                </>
            );
        };

        const pdfPreviewer = renderPDFPreviewer();

        const mobilePDFGestureCanvas = (
            <MobilePDFGestureCanvas onScaleChanged={onScaleChanged}>{(shouldDisablePDFScroll) => renderPDFPreviewer(shouldDisablePDFScroll)}</MobilePDFGestureCanvas>
        );

        return (
            <View
                ref={containerRef}
                style={outerContainerStyle}
                tabIndex={0}
            >
                {shouldUsePDFGestureZoom ? mobilePDFGestureCanvas : pdfPreviewer}
            </View>
        );
    };

    if (shouldUsePDFGestureZoom) {
        return renderPDFView();
    }

    return onPress ? (
        <PressableWithoutFeedback
            onPress={() => onPress()}
            style={[styles.flex1, styles.flexRow, styles.alignSelfStretch]}
            accessibilityRole={CONST.ROLE.BUTTON}
            accessibilityLabel={isFileNameMasked ? translate('common.attachment') : fileName || translate('attachmentView.unknownFilename')}
            sentryLabel={CONST.SENTRY_LABEL.PDF_VIEW.DOCUMENT}
        >
            {renderPDFView()}
        </PressableWithoutFeedback>
    ) : (
        renderPDFView()
    );
}

export default PDFView;
