import Icon from '@components/Icon';
import PressableWithFeedback from '@components/Pressable/PressableWithFeedback';

import useIsDisplayRotatedFromCamera from '@hooks/useIsDisplayRotatedFromCamera';
import {useMemoizedLazyExpensifyIcons} from '@hooks/useLazyAsset';
import useLocalize from '@hooks/useLocalize';
import useStyleUtils from '@hooks/useStyleUtils';
import useTheme from '@hooks/useTheme';
import useThemeStyles from '@hooks/useThemeStyles';

import getFirstLine from '@libs/cameraCapture/getFirstLine';
import {getZoomProp} from '@libs/cameraCapture/getWideLensZoom';
import cameraPlatformConfig from '@libs/cameraCapture/platformConfig';
import {getErrorMessage} from '@libs/ErrorUtils';
import Log from '@libs/Log';

import {getTorchModeProp} from '@pages/iou/request/step/IOURequestStepScan/utils/shouldLightFlashWithTorch';

import variables from '@styles/variables';

import CONST from '@src/CONST';
import type {SentryLabel} from '@src/types/utils/SentryLabel';

import type {ReactNode, RefObject} from 'react';
import type {LayoutChangeEvent, ViewStyle} from 'react-native';
import type {TapGesture} from 'react-native-gesture-handler';
import type {PermissionStatus} from 'react-native-permissions';
import type {AnimatedStyle} from 'react-native-reanimated';
import type {CameraDevice, CameraOutput, CameraRef, CameraSessionConfig, Constraint} from 'react-native-vision-camera';

import React, {useRef, useState} from 'react';
import {StyleSheet, View} from 'react-native';
import {GestureDetector} from 'react-native-gesture-handler';
import {RESULTS} from 'react-native-permissions';
import Animated from 'react-native-reanimated';

import NavigationAwareCamera from './NavigationAwareCamera/Camera';

type CameraViewportProps = {
    /** Ref to the underlying Camera instance */
    camera: RefObject<CameraRef | null>;

    /** The active camera device descriptor */
    device: CameraDevice;

    /** Outputs the session streams to, such as the photo output captures are taken from */
    outputs: CameraOutput[];

    /** Session preferences in priority order. VisionCamera selects the closest supported configuration. */
    constraints?: Constraint[];

    /** Aspect ratio used to size the camera viewfinder */
    cameraAspectRatio: number | undefined;

    /** Whether the device is currently in landscape orientation */
    isInLandscapeMode: boolean;

    /** Whether a portrait viewfinder should overflow the container to fill the screen (cropping the preview) */
    shouldFillPortraitViewport?: boolean;

    /** Gesture handler for tap-to-focus */
    tapGesture: TapGesture;

    /** Animated style driving the focus indicator ring */
    cameraFocusIndicatorAnimatedStyle: AnimatedStyle<ViewStyle>;

    /** Animated style for the post-capture blink overlay */
    blinkStyle: AnimatedStyle<ViewStyle>;

    /** Whether the attachment picker modal is currently open */
    isAttachmentPickerActive: boolean;

    /** Whether a photo has been captured (forces camera inactive) */
    didCapturePhoto?: boolean;

    /** Whether a full-resolution capture is still running; keeps the camera session active even after didCapturePhoto so the capture is not cancelled */
    hasPendingPhotoCapture?: boolean;

    /** Callback fired each time the session finishes configuring, so the outputs' negotiated sizes can be read */
    onConfigured?: () => void;

    /** Callback fired each time the camera session starts, including after it was stopped */
    onStarted?: () => void;

    /** Callback fired with the session config VisionCamera picked, before `onConfigured` */
    onSessionConfigSelected?: (config: CameraSessionConfig) => void;

    /** Callback fired when the camera preview is laid out */
    onLayout?: (event: LayoutChangeEvent) => void;

    /** Callback fired when the box that clips the preview is laid out, since a preview filling the screen can be larger than it */
    onContainerLayout?: (event: LayoutChangeEvent) => void;

    /** Whether the flash button is rendered on top of the viewfinder */
    shouldShowFlashButton: boolean;

    /** Sentry label for the flash button */
    flashSentryLabel?: SentryLabel;

    /** Current camera permission status; used to disable the flash button until granted */
    cameraPermissionStatus: PermissionStatus | null;

    flash: boolean;

    /** Whether the camera device supports flash */
    hasFlash: boolean;

    setFlash: (updater: (prev: boolean) => boolean) => void;

    /** Whether the torch is requested. VisionCamera applies it asynchronously, so it may not be lit yet */
    isTorchOn?: boolean;

    /** Drawn over the live preview, and hidden while the preview is hidden */
    overlay?: ReactNode;

    /** Extra content rendered below the viewfinder, inside the camera view */
    children?: ReactNode;
};

function CameraViewport({
    camera,
    device,
    outputs,
    constraints,
    cameraAspectRatio,
    isInLandscapeMode,
    shouldFillPortraitViewport = true,
    tapGesture,
    cameraFocusIndicatorAnimatedStyle,
    blinkStyle,
    isAttachmentPickerActive,
    didCapturePhoto = false,
    hasPendingPhotoCapture = false,
    onConfigured,
    onStarted,
    onSessionConfigSelected,
    onLayout,
    onContainerLayout,
    shouldShowFlashButton,
    flashSentryLabel = CONST.SENTRY_LABEL.REQUEST_STEP.SCAN.FLASH,
    cameraPermissionStatus,
    flash,
    hasFlash,
    setFlash,
    overlay,
    isTorchOn = false,
    children,
}: CameraViewportProps) {
    const theme = useTheme();
    const styles = useThemeStyles();
    const StyleUtils = useStyleUtils();
    const {translate} = useLocalize();
    const lazyIcons = useMemoizedLazyExpensifyIcons(['Bolt']);
    const [isPreviewLive, setIsPreviewLive] = useState(false);
    // iOS keeps showing the previous session's last frame until the restarted session delivers a new one. Restarting on the
    // ultra-wide (zoom 1) also lets close receipts focus at once, instead of waiting on the wide lens to hand over to macro.
    const shouldHidePreview = cameraPlatformConfig.shouldHidePreviewUntilLive && !isPreviewLive;
    const previewStartCount = useRef(0);
    const shouldFitViewfinder = useIsDisplayRotatedFromCamera();

    // VisionCamera applies the `zoom` prop in an effect after the render that reveals the preview, so revealing first
    // would show a frame or two of the ultra-wide lens. Switch to the wide lens through the controller, then reveal.
    const revealPreviewOnWideLens = () => {
        const startCount = previewStartCount.current;
        const reveal = () => {
            if (startCount !== previewStartCount.current) {
                return;
            }
            setIsPreviewLive(true);
        };
        const wideLensZoom = getZoomProp(device);
        const controller = camera.current?.controller;
        if (!cameraPlatformConfig.shouldHidePreviewUntilLive || wideLensZoom === undefined || !controller) {
            reveal();
            return;
        }
        controller.setZoom(wideLensZoom).then(reveal, (error: unknown) => {
            Log.info('[Camera] could not switch to the wide lens before revealing the preview', false, {error: getErrorMessage(error)});
            reveal();
        });
    };

    const hidePreview = () => {
        previewStartCount.current += 1;
        setIsPreviewLive(false);
    };

    return (
        <View
            style={[styles.cameraView, styles.alignItemsCenter, shouldFitViewfinder && styles.justifyContentCenter]}
            onLayout={onContainerLayout}
        >
            <GestureDetector gesture={tapGesture}>
                <View style={StyleUtils.getCameraViewfinderStyle(cameraAspectRatio, isInLandscapeMode, shouldFillPortraitViewport, shouldFitViewfinder)}>
                    <NavigationAwareCamera
                        ref={camera}
                        device={device}
                        outputs={outputs}
                        constraints={constraints}
                        style={[styles.flex1, shouldHidePreview && styles.opacity0]}
                        zoom={shouldHidePreview ? 1 : getZoomProp(device)}
                        torchMode={getTorchModeProp(device.hasTorch, isTorchOn)}
                        cameraTabIndex={1}
                        forceInactive={isAttachmentPickerActive || (didCapturePhoto && !hasPendingPhotoCapture)}
                        shouldStayActiveWhenBlurred={hasPendingPhotoCapture}
                        onConfigured={onConfigured}
                        onStarted={onStarted}
                        onPreviewStarted={revealPreviewOnWideLens}
                        onPreviewStopped={hidePreview}
                        onSessionConfigSelected={onSessionConfigSelected}
                        // VisionCamera's default handler is console.error, which pops LogBox over the camera.
                        onError={(error) => Log.warn('[Camera] VisionCamera error', {summary: getFirstLine(error.message), message: error.message})}
                        onLayout={onLayout}
                        // With 'device', a phone held flat keeps its last landscape reading and the photo is saved
                        // rotated. Following the UI also matches v4, whose snapshots took the preview's orientation.
                        orientationSource="interface"
                        implementationMode="compatible"
                    />
                    {!shouldHidePreview && overlay}
                    <Animated.View style={[styles.cameraFocusIndicator, cameraFocusIndicatorAnimatedStyle]} />
                    <Animated.View
                        pointerEvents="none"
                        style={[StyleSheet.absoluteFill, StyleUtils.getBackgroundColorStyle(theme.appBG), blinkStyle, styles.zIndex10]}
                    />
                </View>
            </GestureDetector>
            {shouldShowFlashButton ? (
                <View style={[styles.flashButtonContainer, styles.primaryMediumIcon, flash && styles.bgGreenSuccess, !hasFlash && styles.opacity0]}>
                    <PressableWithFeedback
                        role={CONST.ROLE.SWITCH}
                        aria-checked={flash}
                        accessibilityLabel={translate('receipt.flash')}
                        sentryLabel={flashSentryLabel}
                        disabled={cameraPermissionStatus !== RESULTS.GRANTED || !hasFlash}
                        onPress={() => setFlash((prevFlash) => !prevFlash)}
                    >
                        <Icon
                            height={variables.iconSizeSmall}
                            width={variables.iconSizeSmall}
                            src={lazyIcons.Bolt}
                            fill={flash ? theme.white : theme.icon}
                        />
                    </PressableWithFeedback>
                </View>
            ) : null}
            {children}
        </View>
    );
}

export default CameraViewport;
