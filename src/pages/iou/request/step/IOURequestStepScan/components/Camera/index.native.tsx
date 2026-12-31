import ActivityIndicator from '@components/ActivityIndicator';

import useAndroidBackButtonHandler from '@hooks/useAndroidBackButtonHandler';
import useAppState from '@hooks/useAppState';
import useLocalize from '@hooks/useLocalize';
import useNativeCamera from '@hooks/useNativeCamera';
import useOnyx from '@hooks/useOnyx';
import usePermissions from '@hooks/usePermissions';
import useReceiptPhotoOutput from '@hooks/useReceiptPhotoOutput';
import useShouldUseCameraLandscapeLayout from '@hooks/useShouldUseCameraLandscapeLayout';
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
import AutoCaptureGuidancePill from '@pages/iou/request/step/IOURequestStepScan/documentDetection/AutoCaptureGuidancePill';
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
import ShutterPendingRing from '@pages/iou/request/step/IOURequestStepScan/documentDetection/ShutterPendingRing';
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
import type {ValueOf} from 'type-fest';

import {useFocusEffect, useIsFocused, useNavigation} from '@react-navigation/native';
import {willAlertModalBecomeVisibleSelector} from '@selectors/Modal';
import React, {useEffect, useRef, useState} from 'react';
import {Alert, View} from 'react-native';
import {RESULTS} from 'react-native-permissions';
import {useAnimatedStyle, useSharedValue, withSequence, withTiming} from 'react-native-reanimated';

import type {CameraProps} from './types';

const BLINK_DURATION_MS = 80;
const RECEIPT_CAMERA_CONSTRAINTS = [{fps: 30}];

/**
 * Camera — native capture variant.
 * Renders a react-native-vision-camera viewfinder with shutter, flash toggle, gallery picker, and focus gesture.
 * Calls `onCapture(file, source)` for each photo taken or file picked from the gallery.
 */
function Camera({onCapture, onPicked, shouldAcceptMultipleFiles = false, onLayout, onAttachmentPickerStatusChange, onMultiScanSubmit, canUpgradeReceiptQuality = true}: CameraProps) {
    const theme = useTheme();
    const styles = useThemeStyles();
    const {translate} = useLocalize();
    const shouldUseLandscapeLayout = useShouldUseCameraLandscapeLayout();
    const {isMultiScanEnabled, canUseMultiScan} = useMultiScanState();
    const {toggleMultiScan} = useMultiScanActions();
    const pageCapture = useReceiptPageCapture();
    // Adding pages to a receipt keeps the shutter armed between photos like rapid fire, and hides the same controls.
    const isContinuousCapture = isMultiScanEnabled || !!pageCapture;
    const navigation = useNavigation();
    const {isBetaEnabled} = usePermissions();
    const isScanScreenFocused = useIsFocused();
    const {isForeground: isAppInForeground} = useAppState();
    // A prompt over the camera, like the location permission one that opens with the scan screen, hides the receipt from the user.
    // Uses willAlertModalBecomeVisible instead of isVisible, because a modal that closes over the right-hand pane leaves isVisible set,
    // and auto-capture would then never resume.
    const [isModalOverCamera = false] = useOnyx(ONYXKEYS.RAM_ONLY_MODAL, {selector: willAlertModalBecomeVisibleSelector});

    // Ref for double-tap protection (doesn't trigger re-render)
    const isCapturingPhoto = useRef(false);

    // Whether the receipt left the frame while a photo was being taken. The out-of-view call comes once per absence, so a
    // capture that fails and keeps the user on this screen re-arms auto-capture from this instead of waiting for another one.
    const didReceiptLeaveDuringCapture = useRef(false);

    // Numbers each capture, and holds the one still wanted, so a capture the user went back from is deleted when it finishes.
    const captureCount = useRef(0);
    const wantedCaptureID = useRef(0);

    const onFocusStart = () => {
        isCapturingPhoto.current = false;
        didReceiptLeaveDuringCapture.current = false;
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
        getMsSinceFocusTap,
        waitForFocusTap,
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

    // A capture the user went back from still holds the camera until it ends, so auto-capture waits for it instead of firing
    // into the blocked shutter.
    const [isDiscardingCapture, setIsDiscardingCapture] = useState(false);
    // The strip's arrow saves the pages taken so far, so it waits for a page photo that is still being saved
    const [isSavingPage, setIsSavingPage] = useState(false);

    // After a capture, auto-capture waits for the receipt to leave the frame. Without this, going back from the confirmation
    // page with the receipt still in view would take it again.
    const [hasCapturedReceipt, setHasCapturedReceipt] = useState(false);
    if (hasCapturedReceipt && !shouldDetectDocument) {
        setHasCapturedReceipt(false);
    }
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
    const {photoOutput, cameraAspectRatio, updatePhotoResolution} = useReceiptPhotoOutput(cameraPlatformConfig.scanQualityPrioritization, shouldUseLandscapeLayout, canUseReceiptEnhancement);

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

    const capturePhoto = (outlineEdge?: DocumentEdge | null, isOutlineHidden = false, trigger: ValueOf<typeof CONST.TELEMETRY.CAPTURE_TRIGGER> = CONST.TELEMETRY.CAPTURE_TRIGGER.MANUAL) => {
        // Checked before any span starts: starting one cancels the span of the same name that the capture in flight owns.
        if (isCapturingPhoto.current) {
            return;
        }
        hideReceiptEnhancementToast();
        const outline = getOutlineImageShares(outlineEdge, previewSize.get(), isOutlineHidden);
        const torchFallbackReason = isTorchLit
            ? getTorchFallbackReason({torchMode: camera.current?.controller?.torchMode, msSinceTorchRequested: Date.now() - torchRequestedAt.current})
            : undefined;
        const isTorchOn = isTorchLit && !torchFallbackReason;
        const isPhotoCapture = shouldTakePhoto({flash, hasFlash, isInLandscapeMode: shouldUseLandscapeLayout, isTorchOn});
        const captureAttributes = {
            [CONST.TELEMETRY.ATTRIBUTE_CAPTURE_METHOD]: isPhotoCapture ? CONST.TELEMETRY.CAPTURE_METHOD.PHOTO : CONST.TELEMETRY.CAPTURE_METHOD.SNAPSHOT,
            [CONST.TELEMETRY.ATTRIBUTE_FLASH_USED]: flash && hasFlash,
            [CONST.TELEMETRY.ATTRIBUTE_CAPTURE_TRIGGER]: trigger,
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

        if (pageCapture?.isFull) {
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
        didReceiptLeaveDuringCapture.current = false;
        captureCount.current += 1;
        const captureID = captureCount.current;
        wantedCaptureID.current = captureID;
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
            isInLandscapeMode: shouldUseLandscapeLayout,
            isTorchOn,
            path: getReceiptsUploadFolderPath(),
            onWillCapturePhoto: showBlink,
            transformImage: shouldDetectDocument ? (image) => enhanceCapture(image, outline) : undefined,
        })
            .then((photo: CapturedPhoto) => {
                // Going back cancelled this capture's span, and a newer capture may own one with the same name by now.
                if (wantedCaptureID.current !== captureID) {
                    // The full-resolution still waits on this, so leaving it unsettled would keep its image in memory.
                    resolveSnapshotCropped(false);
                    return ReceiptStorage.adopt(photo.path);
                }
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
                if (wantedCaptureID.current !== captureID) {
                    isCapturingPhoto.current = false;
                    setIsDiscardingCapture(false);
                    ReceiptStorage.discard(ReceiptStorage.toLocalUri(durableName)).catch((error: unknown) => {
                        Log.warn('[Camera] could not delete a receipt the user went back from', {error: getErrorMessage(error)});
                    });
                    return;
                }
                setIsProcessingReceipt(false);
                if (isContinuousCapture) {
                    isCapturingPhoto.current = false;
                    setIsSavingPage(false);
                } else {
                    setDidCapturePhoto(true);
                    setHasCapturedReceipt(true);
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
                if (wantedCaptureID.current !== captureID) {
                    setIsDiscardingCapture(false);
                    return;
                }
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
                if (isScreenFocused && didReceiptLeaveDuringCapture.current) {
                    didReceiptLeaveDuringCapture.current = false;
                    setHasCapturedReceipt(false);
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

    // Go back only shows while the photo is still being taken, so the capture is still running on the camera: the shutter
    // stays blocked until it ends and its file is deleted.
    const goBackToCamera = () => {
        discardPendingPhoto();
        wantedCaptureID.current = 0;
        setIsDiscardingCapture(true);
        for (const spanName of [CONST.TELEMETRY.SPAN_SHUTTER_TO_CONFIRMATION, CONST.TELEMETRY.SPAN_RECEIPT_CAPTURE, CONST.TELEMETRY.SPAN_RECEIPT_PREPARE]) {
            getSpan(spanName)?.setAttribute(CONST.TELEMETRY.ATTRIBUTE_CANCEL_REASON, CONST.TELEMETRY.CAPTURE_CANCEL_REASON.GO_BACK);
        }
        maybeCancelShutterSpan();
        setIsProcessingReceipt(false);
        setIsSavingPage(false);
        setIsReceiptCaptureShown(false);
        setDidCapturePhoto(false);
    };

    // The back button does what the toast's Go back does, so it never leaves the scan screen with a capture still running.
    useAndroidBackButtonHandler(() => {
        if (!isProcessingReceipt) {
            return false;
        }
        goBackToCamera();
        return true;
    });

    // Auto-capture only looks at a live preview with nothing else going on, so it never fires over a capture in progress,
    // the captured-receipt card, the gallery picker or a prompt. Taking a receipt's extra pages is continuous like Multi-scan, where a
    // photo the user did not ask for would add a page they then have to delete.
    const isCameraIdle =
        shouldDetectDocument &&
        !isContinuousCapture &&
        isScanScreenFocused &&
        isAppInForeground &&
        !isModalOverCamera &&
        cameraPermissionStatus === RESULTS.GRANTED &&
        !isAttachmentPickerActive &&
        !isProcessingReceipt &&
        !isDiscardingCapture &&
        !didCapturePhoto &&
        !capturedReceipt;
    const canAutoCapture = isCameraIdle && !hasCapturedReceipt;
    const isWaitingForNewReceipt = isCameraIdle && hasCapturedReceipt;

    // Once no receipt is in view, the next one in view is one the user put there, so auto-capture can take it, even if it is
    // the same receipt taken again. While the photo is still being taken, the out-of-view call is remembered instead, and a
    // failed capture applies it. The ref, unlike the state set when the photo is taken, is current even before the screen
    // renders again.
    const rearmAutoCapture = () => {
        if (!isScanScreenFocused) {
            return;
        }
        if (isCapturingPhoto.current) {
            didReceiptLeaveDuringCapture.current = true;
            return;
        }
        setHasCapturedReceipt(false);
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
                <View style={[styles.flex1, shouldUseLandscapeLayout && styles.flexRow]}>
                    <View style={[styles.flex1]}>
                        {cameraPermissionStatus !== RESULTS.GRANTED && <CameraPermissionPrompt onPress={() => capturePhoto()} />}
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
                                    constraints={RECEIPT_CAMERA_CONSTRAINTS}
                                    cameraAspectRatio={cameraAspectRatio}
                                    isInLandscapeMode={shouldUseLandscapeLayout}
                                    tapGesture={tapGesture}
                                    cameraFocusIndicatorAnimatedStyle={cameraFocusIndicatorAnimatedStyle}
                                    blinkStyle={blinkStyle}
                                    isAttachmentPickerActive={isAttachmentPickerActive}
                                    didCapturePhoto={didCapturePhoto}
                                    hasPendingPhotoCapture={hasPendingPhotoCapture}
                                    onConfigured={finishCameraSetup}
                                    onStarted={syncTorchAfterStart}
                                    onSessionConfigSelected={handleSessionConfigSelected}
                                    onLayout={(event: LayoutChangeEvent) => {
                                        updatePreviewSize(event);
                                        detection?.setPreviewSize(event.nativeEvent.layout.width, event.nativeEvent.layout.height);
                                    }}
                                    onContainerLayout={(event: LayoutChangeEvent) => {
                                        detection?.setPreviewContainerSize(event.nativeEvent.layout.width, event.nativeEvent.layout.height);
                                    }}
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
                                                    isPending={detection.isAutoCapturePending}
                                                />
                                                {/* With a receipt already in view, auto-capture fires before the toast's time is up, and the
                                                toast would cover the hold-still hint the whole time. It stays mounted while hidden, so a hold
                                                that breaks off doesn't restart its timer. */}
                                                {isReceiptEnhancementToastVisible && (
                                                    <ReceiptEnhancementToast
                                                        isHidden={detection.isAutoCapturePending}
                                                        onHide={hideReceiptEnhancementToast}
                                                    />
                                                )}
                                                {(!isReceiptEnhancementToastVisible || detection.isAutoCapturePending) && isCameraIdle && (
                                                    <AutoCaptureGuidancePill
                                                        guidance={detection.autoCaptureGuidance}
                                                        isPending={detection.isAutoCapturePending}
                                                        isWaitingForNewReceipt={isWaitingForNewReceipt}
                                                    />
                                                )}
                                            </>
                                        ) : null
                                    }
                                    isTorchOn={isTorchLit}
                                />
                            </CaptureZoomView>
                        )}
                        {isProcessingReceipt && <ReceiptProcessingToast onGoBack={goBackToCamera} />}
                    </View>

                    {/* A row in landscape, so the bar still stretches to the full height as it did without the wrapper */}
                    <View
                        style={shouldUseLandscapeLayout && styles.flexRow}
                        pointerEvents={isProcessingReceipt || capturedReceipt ? 'none' : 'auto'}
                    >
                        <ScannerControlsBar
                            isInLandscapeMode={shouldUseLandscapeLayout}
                            isMultiScanEnabled={isContinuousCapture}
                            canUseMultiScan={canUseMultiScan}
                            shouldAcceptMultipleFiles={shouldAcceptMultipleFiles}
                            cameraPermissionStatus={cameraPermissionStatus}
                            flash={flash}
                            hasFlash={hasFlash}
                            // Page capture keeps flash on the viewport, so the shutter is the only control under it.
                            setFlash={pageCapture ? undefined : setFlash}
                            isShutterDisabled={!!pageCapture?.isFull || isProcessingReceipt || !!capturedReceipt}
                            setIsAttachmentPickerActive={setIsAttachmentPickerActiveAndHideToast}
                            onAttachmentPickerStatusChange={onAttachmentPickerStatusChange}
                            onPicked={onPicked}
                            capturePhoto={() => capturePhoto(detection?.edge.get(), detection?.isMoving.get())}
                            toggleMultiScan={toggleMultiScanAndHideToast}
                            isReceiptEnhancementEnabled={isReceiptEnhancementEnabled}
                            // A receipt's later pages keep the mode its first page was taken in.
                            toggleReceiptEnhancement={canUseReceiptEnhancement && !pageCapture ? toggleReceiptEnhancement : undefined}
                        >
                            {!!detection?.isAutoCapturePending && <ShutterPendingRing />}
                        </ScannerControlsBar>
                    </View>

                    {(canUseMultiScan || !!pageCapture) && !!onMultiScanSubmit && shouldUseLandscapeLayout && (
                        <ReceiptPreviews
                            isMultiScanEnabled={isContinuousCapture}
                            submit={onMultiScanSubmit}
                            isCapturingPhoto={didCapturePhoto || isSavingPage}
                            isInLandscapeMode
                        />
                    )}
                </View>

                {(canUseMultiScan || !!pageCapture) && !!onMultiScanSubmit && !shouldUseLandscapeLayout && (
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
            canAutoCapture={canAutoCapture}
            canFocus={!!device?.supportsFocusMetering}
            getMsSinceFocusTap={getMsSinceFocusTap}
            waitForFocusTap={waitForFocusTap}
            onAutoCapture={(edge, isOutlineHidden) => capturePhoto(edge, isOutlineHidden, CONST.TELEMETRY.CAPTURE_TRIGGER.AUTO)}
            onReceiptOutOfView={rearmAutoCapture}
        >
            {renderCamera}
        </DocumentDetection>
    ) : (
        renderCamera(null)
    );
}

Camera.displayName = 'Camera';

export default Camera;
