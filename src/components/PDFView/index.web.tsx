import {useAttachmentCarouselPagerActions, useAttachmentCarouselPagerState} from '@components/Attachments/AttachmentCarousel/Pager/AttachmentCarouselPagerContext';
import AttachmentZoomControls from '@components/AttachmentZoomControls';
import {clampZoom, MIN_ZOOM} from '@components/AttachmentZoomControls/constants';
import LoadingIndicator from '@components/LoadingIndicator';
import MultiGestureCanvas from '@components/MultiGestureCanvas';
import type {ZoomRequest} from '@components/MultiGestureCanvas/types';
import PDF_DOCUMENT_OPTIONS from '@components/PDFThumbnail/pdfDocumentOptions';
import PressableWithoutFeedback from '@components/Pressable/PressableWithoutFeedback';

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
import PDFPasswordForm from './PDFPasswordForm';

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
    const [fitCanvasSize, setFitCanvasSize] = useState<Dimensions>();
    const [zoom, setZoom] = useState(MIN_ZOOM);
    const [zoomRequest, setZoomRequest] = useState<ZoomRequest>();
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
        setFitCanvasSize((previous) => previous ?? {width, height});
    };

    const scaleChange = (scale: number) => {
        setZoom(scale);
        scaleRef.current = scale;
        updatePDFGestureState();
    };

    const changeZoom = (value: number) => {
        const scale = clampZoom(value);
        scaleChange(scale);
        setZoomRequest((request) => ({scale, revision: (request?.revision ?? 0) + 1}));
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
            style={[styles.flex1, styles.w100, styles.h100, styles.pRelative]}
            onLayout={updateCanvasSize}
        >
            {!!canvasSize && !!fitCanvasSize && (
                <MultiGestureCanvas
                    canvasSize={canvasSize}
                    contentSize={fitCanvasSize}
                    fitCanvasSize={fitCanvasSize}
                    zoomRequest={zoomRequest}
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
                    <View style={StyleUtils.getWidthAndHeightStyle(fitCanvasSize.width, fitCanvasSize.height)}>{children(shouldDisablePDFScroll)}</View>
                </MultiGestureCanvas>
            )}
            {!!canvasSize && (
                <AttachmentZoomControls
                    zoom={zoom}
                    onZoomChange={changeZoom}
                    onReset={() => {
                        setFitCanvasSize(canvasSize);
                        changeZoom(MIN_ZOOM);
                    }}
                />
            )}
        </View>
    );
}

function PDFViewContent({
    onToggleKeyboard,
    fileName,
    onPress,
    isFocused,
    onScaleChanged,
    sourceURL,
    style,
    isUsedInAttachmentModal,
    isUsedAsChatAttachment,
    onLoadError,
    rotation,
}: PDFViewProps) {
    const [isKeyboardOpen, setIsKeyboardOpen] = useState(false);
    const [zoom, setZoom] = useState(MIN_ZOOM);
    const [fitRevision, setFitRevision] = useState(0);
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
    const shouldShowZoomControls = !!isUsedInAttachmentModal && !isUsedAsChatAttachment && isFocused !== false && !shouldUsePDFGestureZoom;
    const containerRef = useRef<ComponentRef<typeof View>>(null);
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

    const renderPDFView = () => {
        const outerContainerStyle = [styles.w100, styles.h100, styles.justifyContentCenter, styles.alignItemsCenter];

        const renderPDFPreviewer = (shouldDisablePDFScroll = false) => {
            const contentContainerStyle = {
                // eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion -- react-fast-pdf takes a DOM CSSProperties object; the React Native style passed here has no typed conversion to it
                ...(style as CSSProperties),
                // While zoomed we hand vertical scrolling back to the browser (`pan-y`) instead of blocking all
                // native scroll (`none`), so a multi-page PDF can still be scrolled to its other pages. The gesture
                // canvas keeps owning horizontal panning and pinch zoom, and the browser's touch-action arbitration
                // prevents the two from fighting over the same drag.
                ...(shouldDisablePDFScroll ? {touchAction: 'pan-y'} : {}),
            };

            return (
                <PDFPreviewer
                    contentContainerStyle={contentContainerStyle}
                    file={sourceURL}
                    options={documentOptions}
                    pageMaxWidth={variables.pdfPageMaxWidth}
                    zoom={shouldShowZoomControls ? zoom : undefined}
                    fitRevision={fitRevision}
                    isSmallScreen={shouldUseNarrowLayout}
                    maxCanvasWidth={maxCanvasWidth}
                    maxCanvasHeight={maxCanvasHeight}
                    maxCanvasArea={maxCanvasArea}
                    LoadingComponent={
                        <LoadingIndicator
                            style={
                                isUsedAsChatAttachment && [
                                    styles.chatItemPDFAttachmentLoading,
                                    StyleUtils.getWidthAndHeightStyle(LOADING_THUMBNAIL_WIDTH, LOADING_THUMBNAIL_HEIGHT),
                                    styles.pRelative,
                                ]
                            }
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
            );
        };

        const pdfPreviewer = renderPDFPreviewer();

        const mobilePDFGestureCanvas = (
            <MobilePDFGestureCanvas onScaleChanged={onScaleChanged}>{(shouldDisablePDFScroll) => renderPDFPreviewer(shouldDisablePDFScroll)}</MobilePDFGestureCanvas>
        );

        return (
            <View
                ref={containerRef}
                style={[outerContainerStyle, styles.pRelative]}
                tabIndex={0}
            >
                {shouldUsePDFGestureZoom ? mobilePDFGestureCanvas : pdfPreviewer}
                {shouldShowZoomControls && (
                    <AttachmentZoomControls
                        zoom={zoom}
                        onZoomChange={(value) => setZoom(clampZoom(value))}
                        onReset={() => {
                            setZoom(MIN_ZOOM);
                            setFitRevision((value) => value + 1);
                        }}
                    />
                )}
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

function PDFView(props: PDFViewProps) {
    return (
        <PDFViewContent
            key={props.sourceURL}
            {...props}
        />
    );
}

export default PDFView;
