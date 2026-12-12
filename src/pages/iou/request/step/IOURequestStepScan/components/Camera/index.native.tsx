import ActivityIndicator from '@components/ActivityIndicator';

import useAppState from '@hooks/useAppState';
import useIsInLandscapeMode from '@hooks/useIsInLandscapeMode';
import useLocalize from '@hooks/useLocalize';
import useNativeCamera from '@hooks/useNativeCamera';
import useOnyx from '@hooks/useOnyx';
import usePermissions from '@hooks/usePermissions';
import useReceiptPhotoOutput from '@hooks/useReceiptPhotoOutput';
import useTheme from '@hooks/useTheme';
import useThemeStyles from '@hooks/useThemeStyles';

import {setIsReceiptEnhancementEnabled} from '@libs/actions/ReceiptEnhancement';
import cameraPlatformConfig from '@libs/cameraCapture/platformConfig';
import type CapturedPhoto from '@libs/cameraCapture/types';
import {getErrorMessage} from '@libs/ErrorUtils';
import getReceiptsUploadFolderPath from '@libs/getReceiptsUploadFolderPath';
import HapticFeedback from '@libs/HapticFeedback';
import Log from '@libs/Log';
import ReceiptStorage from '@libs/ReceiptStorage';
import {cancelSpan, endSpanWithAttributes, getSpan, startSpan} from '@libs/telemetry/activeSpans';
import {getMsSinceJsStartup, getMsSinceNativeAppStart} from '@libs/telemetry/nativeAppStartTime';

import captureReceipt, {shouldTakePhoto} from '@pages/iou/request/step/IOURequestStepScan/captureReceipt';
import CameraPermissionPrompt from '@pages/iou/request/step/IOURequestStepScan/components/CameraPermissionPrompt';
import CameraViewport from '@pages/iou/request/step/IOURequestStepScan/components/CameraViewport';
import {useMultiScanActions, useMultiScanState} from '@pages/iou/request/step/IOURequestStepScan/components/MultiScanContext';
import {useReceiptCaptureActions} from '@pages/iou/request/step/IOURequestStepScan/components/ReceiptCaptureContext';
import {useReceiptPageCapture} from '@pages/iou/request/step/IOURequestStepScan/components/ReceiptPageCaptureContext';
import ReceiptPreviews from '@pages/iou/request/step/IOURequestStepScan/components/ReceiptPreviews';
import ScannerControlsBar from '@pages/iou/request/step/IOURequestStepScan/components/ScannerControlsBar';
import CapturedReceiptPreview from '@pages/iou/request/step/IOURequestStepScan/documentDetection/CapturedReceiptPreview';
import CaptureZoomView from '@pages/iou/request/step/IOURequestStepScan/documentDetection/CaptureZoomView';
import DocumentDetection from '@pages/iou/request/step/IOURequestStepScan/documentDetection/DocumentDetection';
import type {DocumentEdgeDetection} from '@pages/iou/request/step/IOURequestStepScan/documentDetection/DocumentDetection';
import DocumentOutline from '@pages/iou/request/step/IOURequestStepScan/documentDetection/DocumentOutline';
import enhanceCapture, {enhanceUpgradePhoto} from '@pages/iou/request/step/IOURequestStepScan/documentDetection/enhanceCapture';
import getOutlineImageShares from '@pages/iou/request/step/IOURequestStepScan/documentDetection/getOutlineImageShares';
import isDocumentDetectionSupported from '@pages/iou/request/step/IOURequestStepScan/documentDetection/isDocumentDetectionSupported';
import ReceiptEnhancementToast from '@pages/iou/request/step/IOURequestStepScan/documentDetection/ReceiptEnhancementToast';
import ReceiptProcessingToast from '@pages/iou/request/step/IOURequestStepScan/documentDetection/ReceiptProcessingToast';
import type {DocumentEdge} from '@pages/iou/request/step/IOURequestStepScan/documentDetection/types';
import useCameraInitTelemetry from '@pages/iou/request/step/IOURequestStepScan/hooks/useCameraInitTelemetry';
import useCapturedReceiptPreview from '@pages/iou/request/step/IOURequestStepScan/hooks/useCapturedReceiptPreview';
import usePhotoUpgrade from '@pages/iou/request/step/IOURequestStepScan/hooks/usePhotoUpgrade';
import isCameraClosedError from '@pages/iou/request/step/IOURequestStepScan/isCameraClosedError';
import shouldLightFlashWithTorch, {getTorchFallbackReason, shouldKeepTorchLit} from '@pages/iou/request/step/IOURequestStepScan/utils/shouldLightFlashWithTorch';
import startReceiptPrepareSpan from '@pages/iou/request/step/IOURequestStepScan/utils/startReceiptPrepareSpan';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {FileObject} from '@src/types/utils/Attachment';

import type {LayoutChangeEvent} from 'react-native';

import {useFocusEffect, useIsFocused, useNavigation} from '@react-navigation/native';
import React, {useEffect, useRef, useState} from 'react';
import {Alert, View} from 'react-native';
import {RESULTS} from 'react-native-permissions';
import {useAnimatedStyle, useSharedValue, withSequence, withTiming} from 'react-native-reanimated';

import type {CameraProps} from './types';

const BLINK_DURATION_MS = 80;

/**
 * Camera — native capture variant.
 * Renders a react-native-vision-camera viewfinder with shutter, flash toggle, gallery picker, and focus gesture.
 * Calls `onCapture(file, source)` for each photo taken or file picked from the gallery.
 */
function Camera({onCapture, onPicked, shouldAcceptMultipleFiles = false, onLayout, onAttachmentPickerStatusChange, onMultiScanSubmit, canUpgradeReceiptQuality = true}: CameraProps) {
    const theme = useTheme();
    const styles = useThemeStyles();
    const {translate} = useLocalize();
    const isInLandscapeMode = useIsInLandscapeMode();
    const {isMultiScanEnabled, canUseMultiScan} = useMultiScanState();
    const {toggleMultiScan} = useMultiScanActions();
    const pageCapture = useReceiptPageCapture();
    // Adding pages to a receipt keeps the shutter armed between photos like rapid fire, and hides the same controls.
    const isContinuousCapture = isMultiScanEnabled || !!pageCapture;
    const navigation = useNavigation();
    const {isBetaEnabled} = usePermissions();
    const isScanScreenFocused = useIsFocused();
    const {isForeground: isAppInForeground} = useAppState();

    // Ref for double-tap protection (doesn't trigger re-render)
    const isCapturingPhoto = useRef(false);

    const onFocusStart = () => {
        isCapturingPhoto.current = false;
    };

    const onFocusCleanup = () => {
        cancelSpan(CONST.TELEMETRY.SPAN_RECEIPT_CAPTURE);
        cancelSpan(CONST.TELEMETRY.SPAN_RECEIPT_PREPARE);
        cancelSpan(CONST.TELEMETRY.SPAN_SHUTTER_TO_CONFIRMATION);
    };

    const {
        camera,
        device,
        cameraPermissionStatus,
        flash,
        setFlash,
        hasFlash,
        didCapturePhoto,
        setDidCapturePhoto,
        isAttachmentPickerActive,
        setIsAttachmentPickerActive,
        isPlatformMuted,
        askForPermissions,
        tapGesture,
        cameraFocusIndicatorAnimatedStyle,
    } = useNativeCamera({onFocusStart, onFocusCleanup});
    const {hasPendingPhotoCapture, startPhotoCapture, upgradeReceiptWithPhoto, discardPendingPhoto} = usePhotoUpgrade();

    const canUseReceiptEnhancement = isDocumentDetectionSupported() && isBetaEnabled(CONST.BETAS.RECEIPT_ENHANCEMENT);
    const [isReceiptEnhancementEnabled = false] = useOnyx(ONYXKEYS.IS_RECEIPT_ENHANCEMENT_ENABLED);
    const [isReceiptEnhancementToastVisible, setIsReceiptEnhancementToastVisible] = useState(false);
    const isEnhancementModeOn = pageCapture ? pageCapture.cameraMode === CONST.RECEIPT.CAMERA_MODE.ENHANCEMENT : isReceiptEnhancementEnabled && !isMultiScanEnabled;
    const shouldDetectDocument = canUseReceiptEnhancement && isEnhancementModeOn;

    const toggleReceiptEnhancement = () => {
        setIsReceiptEnhancementEnabled(!isReceiptEnhancementEnabled);
        setIsReceiptEnhancementToastVisible(!isReceiptEnhancementEnabled && cameraPermissionStatus === RESULTS.GRANTED);
    };

    const hideReceiptEnhancementToast = () => setIsReceiptEnhancementToastVisible(false);

    useFocusEffect(() => hideReceiptEnhancementToast);

    const [isProcessingReceipt, setIsProcessingReceipt] = useState(false);
    // The strip's arrow saves the pages taken so far, so it waits for a page photo that is still being saved
    const [isSavingPage, setIsSavingPage] = useState(false);
    const {setIsReceiptCaptureShown} = useReceiptCaptureActions();
    const {capturedReceipt, showCapturedReceipt, finishCapturedReceiptPreview} = useCapturedReceiptPreview();

    // A focus listener rather than a focus effect, which would also run on a re-render and clear the processing state the
    // shutter just set.
    useEffect(() => navigation.addListener('focus', () => setIsProcessingReceipt(false)), [navigation]);

    const toggleMultiScanAndHideToast = () => {
        hideReceiptEnhancementToast();
        toggleMultiScan();
    };

    const setIsAttachmentPickerActiveAndHideToast = (isActive: boolean) => {
        if (isActive) {
            hideReceiptEnhancementToast();
        }
        setIsAttachmentPickerActive(isActive);
    };

    const isTorchRequested = shouldLightFlashWithTorch({
        flash,
        hasFlash,
        hasTorch: !!device?.hasTorch,
        isMultiScanEnabled,
        canUpgradeReceiptQuality,
    });
    const isTorchLit = shouldKeepTorchLit({isTorchRequested, isAppInForeground, isScreenFocused: isScanScreenFocused, hasPendingPhotoCapture});
    const torchRequestedAt = useRef(0);
    useEffect(() => {
        if (!isTorchLit) {
            return;
        }
        torchRequestedAt.current = Date.now();
    }, [isTorchLit]);

    // CameraX turns the torch off whenever the session stops, and VisionCamera only applies `torchMode` when the prop
    // changes, so a restarted session would stay dark with flash still on. A new session also never applies its initial
    // 'off', so a torch another camera screen left lit is turned off here.
    const syncTorchAfterStart = () => {
        const controller = camera.current?.controller;
        if (!isTorchLit) {
            if (!device?.hasTorch || controller?.torchMode !== 'on') {
                return;
            }
            controller.setTorchMode('off').catch((error: unknown) => {
                Log.info('[Camera] could not turn off a torch left on when the camera started', false, {error: getErrorMessage(error)});
            });
            return;
        }
        torchRequestedAt.current = Date.now();
        controller
            ?.setTorchMode('on')
            .then(() => {
                torchRequestedAt.current = Date.now();
            })
            .catch((error: unknown) => {
                Log.info('[Camera] could not turn the torch back on after the camera restarted', false, {error: getErrorMessage(error)});
            });
    };

    // VisionCamera restarts the session, blanking the preview, whenever an output or the photo size changes.
    const {photoOutput, cameraAspectRatio, updatePhotoResolution} = useReceiptPhotoOutput(cameraPlatformConfig.scanQualityPrioritization, isInLandscapeMode, canUseReceiptEnhancement);

    const previewSize = useSharedValue({width: 0, height: 0});
    const updatePreviewSize = (event: LayoutChangeEvent) => {
        previewSize.set({width: event.nativeEvent.layout.width, height: event.nativeEvent.layout.height});
    };

    // Blink animation for shutter feedback
    const blinkOpacity = useSharedValue(0);
    const blinkStyle = useAnimatedStyle(() => ({
        opacity: blinkOpacity.get(),
    }));

    const showBlink = () => {
        blinkOpacity.set(withSequence(withTiming(1, {duration: BLINK_DURATION_MS}), withTiming(0, {duration: BLINK_DURATION_MS})));
    };

    const {handleCameraConfigured, handleSessionConfigSelected} = useCameraInitTelemetry({cameraPermissionStatus, device});

    // VisionCamera replaces the prepared settings on every reconfigure.
    const finishCameraSetup = () => {
        updatePhotoResolution();
        handleCameraConfigured();
        const {preparedPhotoSettings} = cameraPlatformConfig;
        if (!preparedPhotoSettings) {
            return;
        }
        photoOutput.prepareSettings(preparedPhotoSettings).catch((error: unknown) => {
            Log.info('[Camera] could not prepare the photo settings', false, {error: getErrorMessage(error)});
        });
    };

    const maybeCancelShutterSpan = () => {
        if (isContinuousCapture) {
            return;
        }

        cancelSpan(CONST.TELEMETRY.SPAN_RECEIPT_CAPTURE);
        cancelSpan(CONST.TELEMETRY.SPAN_RECEIPT_PREPARE);
        cancelSpan(CONST.TELEMETRY.SPAN_SHUTTER_TO_CONFIRMATION);
    };

    const capturePhoto = (outlineEdge?: DocumentEdge | null, isOutlineHidden = false) => {
        hideReceiptEnhancementToast();
        const outline = getOutlineImageShares(outlineEdge, previewSize.get(), isOutlineHidden);
        const torchFallbackReason = isTorchLit
            ? getTorchFallbackReason({torchMode: camera.current?.controller?.torchMode, msSinceTorchRequested: Date.now() - torchRequestedAt.current})
            : undefined;
        const isTorchOn = isTorchLit && !torchFallbackReason;
        const isPhotoCapture = shouldTakePhoto({flash, hasFlash, isInLandscapeMode, isTorchOn});
        const captureAttributes = {
            [CONST.TELEMETRY.ATTRIBUTE_CAPTURE_METHOD]: isPhotoCapture ? CONST.TELEMETRY.CAPTURE_METHOD.PHOTO : CONST.TELEMETRY.CAPTURE_METHOD.SNAPSHOT,
            [CONST.TELEMETRY.ATTRIBUTE_FLASH_USED]: flash && hasFlash,
        };

        if (!isContinuousCapture) {
            const msSinceNativeAppStart = getMsSinceNativeAppStart();
            const msSinceJsStartup = getMsSinceJsStartup();
            startSpan(CONST.TELEMETRY.SPAN_SHUTTER_TO_CONFIRMATION, {
                name: CONST.TELEMETRY.SPAN_SHUTTER_TO_CONFIRMATION,
                op: CONST.TELEMETRY.SPAN_SHUTTER_TO_CONFIRMATION,
                attributes: {
                    [CONST.TELEMETRY.ATTRIBUTE_PLATFORM]: CONST.TELEMETRY.SPAN_PLATFORM.NATIVE,
                    ...captureAttributes,
                    ...(msSinceNativeAppStart !== undefined && {[CONST.TELEMETRY.ATTRIBUTE_DURATION_SINCE_NATIVE_APP_STARTUP_MS]: msSinceNativeAppStart}),
                    ...(msSinceJsStartup !== undefined && {[CONST.TELEMETRY.ATTRIBUTE_DURATION_SINCE_JS_STARTUP_MS]: msSinceJsStartup}),
                },
            });
        }

        if (!camera.current && (cameraPermissionStatus === RESULTS.DENIED || cameraPermissionStatus === RESULTS.BLOCKED)) {
            maybeCancelShutterSpan();
            askForPermissions();
            return;
        }

        const showCameraAlert = () => {
            Alert.alert(translate('receipt.cameraErrorTitle'), translate('receipt.cameraErrorMessage'));
        };

        if (!camera.current) {
            maybeCancelShutterSpan();
            showCameraAlert();
            return;
        }

        if (isCapturingPhoto.current || pageCapture?.isFull) {
            maybeCancelShutterSpan();
            return;
        }

        if (torchFallbackReason) {
            Log.info('[Camera] the torch is not lighting the receipt yet, so the flash photo is taken', false, {reason: torchFallbackReason});
        }

        startSpan(CONST.TELEMETRY.SPAN_RECEIPT_CAPTURE, {
            name: CONST.TELEMETRY.SPAN_RECEIPT_CAPTURE,
            op: CONST.TELEMETRY.SPAN_RECEIPT_CAPTURE,
            parentSpan: getSpan(CONST.TELEMETRY.SPAN_SHUTTER_TO_CONFIRMATION),
            attributes: {
                [CONST.TELEMETRY.ATTRIBUTE_PLATFORM]: CONST.TELEMETRY.SPAN_PLATFORM.NATIVE,
                ...captureAttributes,
            },
        });

        isCapturingPhoto.current = true;
        setIsSavingPage(!!pageCapture);
        HapticFeedback.press();
        setIsProcessingReceipt(shouldDetectDocument);
        setIsReceiptCaptureShown(shouldDetectDocument);
        // A full photo is taken well after the tap when the flash has to meter first, so its blink waits for the real capture.
        if (!isPhotoCapture) {
            showBlink();
        }

        const shouldUpgradeToPhoto = canUpgradeReceiptQuality && !isContinuousCapture && !isPhotoCapture;
        const cameraMode = shouldDetectDocument ? CONST.RECEIPT.CAMERA_MODE.ENHANCEMENT : CONST.RECEIPT.CAMERA_MODE.MANUAL;
        let isCaptureCropped = false;
        // The full-resolution crop uses a lower bar once the snapshot was cropped, so it waits for the snapshot's result. A
        // failed capture resolves false, so it never waits forever.
        let resolveSnapshotCropped: (isCropped: boolean) => void = () => {};
        const snapshotCropped = new Promise<boolean>((resolve) => {
            resolveSnapshotCropped = resolve;
        });
        let capturedAspectRatio = 1;

        // The snapshot goes first so its request reaches the native queue ahead of the still.
        captureReceipt(camera.current, photoOutput, {
            flash,
            hasFlash,
            isPlatformMuted,
            isInLandscapeMode,
            isTorchOn,
            path: getReceiptsUploadFolderPath(),
            onWillCapturePhoto: showBlink,
            transformImage: shouldDetectDocument ? (image) => enhanceCapture(image, outline) : undefined,
        })
            .then((photo: CapturedPhoto) => {
                endSpanWithAttributes(CONST.TELEMETRY.SPAN_RECEIPT_CAPTURE, {
                    [CONST.TELEMETRY.ATTRIBUTE_PHOTO_WIDTH]: photo.width,
                    [CONST.TELEMETRY.ATTRIBUTE_PHOTO_HEIGHT]: photo.height,
                    [CONST.TELEMETRY.ATTRIBUTE_CAPTURE_DURATION_MS]: photo.captureDurationMs,
                    [CONST.TELEMETRY.ATTRIBUTE_SAVE_DURATION_MS]: photo.saveDurationMs,
                });
                // A cropped receipt starts its prepare span after the captured-receipt card, so the span never times the card.
                if (!isContinuousCapture && !photo.isTransformed) {
                    startReceiptPrepareSpan(CONST.TELEMETRY.SPAN_PLATFORM.NATIVE);
                }
                isCaptureCropped = !!photo.isTransformed;
                resolveSnapshotCropped(isCaptureCropped);
                capturedAspectRatio = photo.width / photo.height;
                return ReceiptStorage.adopt(photo.path);
            })
            .then((durableName) => {
                setIsProcessingReceipt(false);
                if (isContinuousCapture) {
                    isCapturingPhoto.current = false;
                    setIsSavingPage(false);
                } else {
                    setDidCapturePhoto(true);
                }

                const source = ReceiptStorage.toLocalUri(durableName);
                const cameraFile: FileObject = {
                    uri: source,
                    name: durableName,
                    type: 'image/jpeg',
                };

                if (isCaptureCropped && !isContinuousCapture) {
                    showCapturedReceipt(
                        {source, aspectRatio: capturedAspectRatio},
                        {
                            finish: () => {
                                startReceiptPrepareSpan(CONST.TELEMETRY.SPAN_PLATFORM.NATIVE);
                                if (shouldUpgradeToPhoto) {
                                    upgradeReceiptWithPhoto(durableName, isCaptureCropped);
                                }
                                onCapture(cameraFile, source, cameraMode);
                            },
                            abandon: () => {
                                discardPendingPhoto();
                                ReceiptStorage.discard(source).catch((error: unknown) => {
                                    Log.warn('[Camera] could not delete the receipt left behind the captured-receipt card', {error: getErrorMessage(error)});
                                });
                            },
                        },
                    );
                    return;
                }

                if (shouldUpgradeToPhoto) {
                    upgradeReceiptWithPhoto(durableName, isCaptureCropped);
                }

                onCapture(cameraFile, source, cameraMode);
            })
            .catch((error: unknown) => {
                resolveSnapshotCropped(false);
                isCapturingPhoto.current = false;
                setIsProcessingReceipt(false);
                setIsSavingPage(false);
                setIsReceiptCaptureShown(false);
                maybeCancelShutterSpan();
                const errorMessage = getErrorMessage(error);
                const isScreenFocused = navigation.isFocused();
                // Leaving the screen closes the camera, which cancels a capture still in flight (e.g. a flash shot).
                if (!isScreenFocused && isCameraClosedError(error)) {
                    Log.info('Photo capture cancelled by leaving the screen', false, {error: errorMessage});
                } else {
                    Log.warn('Error taking photo', {message: errorMessage, stack: error instanceof Error ? error.stack : undefined});
                }
                if (isScreenFocused) {
                    showCameraAlert();
                }
                discardPendingPhoto();
            });

        if (shouldUpgradeToPhoto) {
            startPhotoCapture(
                photoOutput,
                shouldDetectDocument ? (image, path) => snapshotCropped.then((isSnapshotCropped) => enhanceUpgradePhoto(image, isSnapshotCropped, path, outline)) : undefined,
            );
        }
    };

    // Wait for camera permission status to render
    if (cameraPermissionStatus == null) {
        return null;
    }

    const renderCamera = (detection: DocumentEdgeDetection | null) => {
        const outputs = detection ? [photoOutput, detection.frameOutput] : [photoOutput];
        return (
            <View
                style={styles.flex1}
                onLayout={onLayout}
            >
                <View style={[styles.flex1, isInLandscapeMode && styles.flexRow]}>
                    <View style={[styles.flex1]}>
                        {cameraPermissionStatus !== RESULTS.GRANTED && (
                            <CameraPermissionPrompt
                                isInLandscapeMode={isInLandscapeMode}
                                onPress={() => capturePhoto()}
                            />
                        )}
                        {cameraPermissionStatus === RESULTS.GRANTED && device == null && (
                            <View style={[styles.cameraView]}>
                                <ActivityIndicator
                                    size={CONST.ACTIVITY_INDICATOR_SIZE.LARGE}
                                    style={[styles.flex1]}
                                    color={theme.textSupporting}
                                />
                            </View>
                        )}
                        {cameraPermissionStatus === RESULTS.GRANTED && device != null && (
                            <CaptureZoomView
                                isZoomed={shouldDetectDocument && (isProcessingReceipt || didCapturePhoto)}
                                edge={detection?.edge}
                                previewSize={previewSize}
                            >
                                <CameraViewport
                                    camera={camera}
                                    device={device}
                                    outputs={outputs}
                                    cameraAspectRatio={cameraAspectRatio}
                                    isInLandscapeMode={isInLandscapeMode}
                                    tapGesture={tapGesture}
                                    cameraFocusIndicatorAnimatedStyle={cameraFocusIndicatorAnimatedStyle}
                                    blinkStyle={blinkStyle}
                                    isAttachmentPickerActive={isAttachmentPickerActive}
                                    didCapturePhoto={didCapturePhoto}
                                    hasPendingPhotoCapture={hasPendingPhotoCapture}
                                    onConfigured={finishCameraSetup}
                                    onStarted={syncTorchAfterStart}
                                    onSessionConfigSelected={handleSessionConfigSelected}
                                    onLayout={updatePreviewSize}
                                    // With receipt enhancement, the controls bar shows flash next to the shutter, so the viewport doesn't show it too.
                                    shouldShowFlashButton={!!pageCapture || (canUseMultiScan && !canUseReceiptEnhancement)}
                                    cameraPermissionStatus={cameraPermissionStatus}
                                    flash={flash}
                                    hasFlash={hasFlash}
                                    setFlash={setFlash}
                                    overlay={
                                        detection && shouldDetectDocument && !didCapturePhoto ? (
                                            <>
                                                <DocumentOutline
                                                    edge={detection.edge}
                                                    isHidden={detection.isMoving}
                                                />
                                                {isReceiptEnhancementToastVisible && <ReceiptEnhancementToast onHide={hideReceiptEnhancementToast} />}
                                            </>
                                        ) : null
                                    }
                                    isTorchOn={isTorchLit}
                                />
                            </CaptureZoomView>
                        )}
                        {isProcessingReceipt && <ReceiptProcessingToast />}
                    </View>

                    {/* A row in landscape, so the bar still stretches to the full height as it did without the wrapper */}
                    <View
                        style={[isInLandscapeMode && styles.flexRow, (isProcessingReceipt || !!capturedReceipt) && styles.opacity0]}
                        pointerEvents={isProcessingReceipt || capturedReceipt ? 'none' : 'auto'}
                    >
                        <ScannerControlsBar
                            isInLandscapeMode={isInLandscapeMode}
                            isMultiScanEnabled={isContinuousCapture}
                            canUseMultiScan={canUseMultiScan}
                            shouldAcceptMultipleFiles={shouldAcceptMultipleFiles}
                            cameraPermissionStatus={cameraPermissionStatus}
                            flash={flash}
                            hasFlash={hasFlash}
                            // Page capture keeps flash on the viewport, so the shutter is the only control under it.
                            setFlash={pageCapture ? undefined : setFlash}
                            isShutterDisabled={!!pageCapture?.isFull}
                            setIsAttachmentPickerActive={setIsAttachmentPickerActiveAndHideToast}
                            onAttachmentPickerStatusChange={onAttachmentPickerStatusChange}
                            onPicked={onPicked}
                            capturePhoto={() => capturePhoto(detection?.edge.get(), detection?.isMoving.get())}
                            toggleMultiScan={toggleMultiScanAndHideToast}
                            isReceiptEnhancementEnabled={isReceiptEnhancementEnabled}
                            // A receipt's later pages keep the mode its first page was taken in.
                            toggleReceiptEnhancement={canUseReceiptEnhancement && !pageCapture ? toggleReceiptEnhancement : undefined}
                        />
                    </View>

                    {(canUseMultiScan || !!pageCapture) && !!onMultiScanSubmit && isInLandscapeMode && (
                        <ReceiptPreviews
                            isMultiScanEnabled={isContinuousCapture}
                            submit={onMultiScanSubmit}
                            isCapturingPhoto={didCapturePhoto || isSavingPage}
                            isInLandscapeMode
                        />
                    )}
                </View>

                {(canUseMultiScan || !!pageCapture) && !!onMultiScanSubmit && !isInLandscapeMode && (
                    <ReceiptPreviews
                        isMultiScanEnabled={isContinuousCapture}
                        submit={onMultiScanSubmit}
                        isCapturingPhoto={didCapturePhoto || isSavingPage}
                    />
                )}

                {!!capturedReceipt && (
                    <CapturedReceiptPreview
                        source={capturedReceipt.source}
                        aspectRatio={capturedReceipt.aspectRatio}
                        onFinish={finishCapturedReceiptPreview}
                    />
                )}
            </View>
        );
    };

    return canUseReceiptEnhancement ? (
        <DocumentDetection
            cameraRef={camera}
            isEnabled={shouldDetectDocument}
        >
            {renderCamera}
        </DocumentDetection>
    ) : (
        renderCamera(null)
    );
}

Camera.displayName = 'Camera';

export default Camera;
