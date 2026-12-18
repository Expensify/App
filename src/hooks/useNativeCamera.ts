import {useFullScreenLoaderActions, useFullScreenLoaderState} from '@components/FullScreenLoaderContext';
import type {LocalizedTranslate} from '@components/LocaleContextProvider';

import getFirstLine from '@libs/cameraCapture/getFirstLine';
import selectWideCameraDevice from '@libs/cameraCapture/selectWideCameraDevice';
import {getErrorMessage} from '@libs/ErrorUtils';
import {showCameraPermissionsAlert} from '@libs/fileDownload/FileUtils';
import Log from '@libs/Log';

import CameraPermission from '@pages/iou/request/step/IOURequestStepScan/CameraPermission';

import type React from 'react';
import type {CameraRef, Point} from 'react-native-vision-camera';

import {useFocusEffect} from '@react-navigation/core';
import {useCallback, useRef, useState} from 'react';
import {AppState} from 'react-native';
import {useTapGesture} from 'react-native-gesture-handler';
import {RESULTS} from 'react-native-permissions';
import {useAnimatedStyle, useSharedValue, withDelay, withSequence, withSpring, withTiming} from 'react-native-reanimated';
import {useCameraDevice, useCameraDevices} from 'react-native-vision-camera';
import {scheduleOnRN} from 'react-native-worklets';

import useIsPlatformMuted from './useIsPlatformMuted';
import useLocalize from './useLocalize';

type UseNativeCameraOptions = {
    /** Additional logic to run when the screen gains focus */
    onFocusStart?: () => void;

    /** Additional cleanup to run when focus effect cleans up */
    onFocusCleanup?: () => void;
};

/**
 * Requests camera permission and reports the resulting status back to the caller. Shared by every native camera
 * surface so they all handle the BLOCKED case the same way.
 */
function requestCameraPermission(translate: LocalizedTranslate, setStatus: (status: string) => void) {
    // There's no way we can check for the BLOCKED status without requesting the permission first
    // https://github.com/zoontek/react-native-permissions/blob/a836e114ce3a180b2b23916292c79841a267d828/README.md?plain=1#L670
    CameraPermission.requestCameraPermission?.()
        .then((status: string) => {
            setStatus(status);

            if (status === RESULTS.BLOCKED) {
                showCameraPermissionsAlert(translate);
            }
        })
        .catch(() => {
            setStatus(RESULTS.UNAVAILABLE);
        });
}

function useNativeCamera({onFocusStart, onFocusCleanup}: UseNativeCameraOptions) {
    const {translate} = useLocalize();
    const {isLoaderVisible} = useFullScreenLoaderState();
    const {setIsLoaderVisible} = useFullScreenLoaderActions();

    const cameraDevices = useCameraDevices();
    const defaultDevice = useCameraDevice('back');
    const device = selectWideCameraDevice(cameraDevices, 'back', defaultDevice);

    const isPlatformMuted = useIsPlatformMuted();

    const [cameraPermissionStatus, setCameraPermissionStatus] = useState<string | null>(null);
    const hasFlash = !!device?.hasFlash;
    const [flash, setFlash] = useState(false);
    const [didCapturePhoto, setDidCapturePhoto] = useState(false);
    const [isAttachmentPickerActive, setIsAttachmentPickerActive] = useState(false);
    const camera = useRef<CameraRef>(null);

    const askForPermissions = () => requestCameraPermission(translate, setCameraPermissionStatus);

    const {tapGesture, cameraFocusIndicatorAnimatedStyle, getMsSinceFocusTap, waitForFocusTap} = useTapToFocusGesture(camera, device?.supportsFocusMetering ?? false);

    // Refresh camera permission on screen focus and app state changes
    useFocusEffect(
        useCallback(() => {
            setDidCapturePhoto(false);
            onFocusStart?.();
            const refreshCameraPermissionStatus = () => {
                CameraPermission?.getCameraPermissionStatus?.()
                    .then(setCameraPermissionStatus)
                    .catch(() => setCameraPermissionStatus(RESULTS.UNAVAILABLE));
            };

            refreshCameraPermissionStatus();

            // Refresh permission status when app gains focus
            const subscription = AppState.addEventListener('change', (appState) => {
                if (appState !== 'active') {
                    return;
                }

                refreshCameraPermissionStatus();
            });

            return () => {
                subscription.remove();
                onFocusCleanup?.();

                if (isLoaderVisible) {
                    setIsLoaderVisible(false);
                }
            };
        }, [isLoaderVisible, setIsLoaderVisible, onFocusStart, onFocusCleanup]),
    );

    return {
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
    };
}

// How CameraX (Android) and VisionCamera (iOS) reject a focus request that a newer tap replaced.
const FOCUS_CANCELLED_MESSAGES = ['Cancelled by another startFocusAndMetering()', 'The metering operation has been canceled!'];

function isFocusCancelledError(message: string) {
    return FOCUS_CANCELLED_MESSAGES.some((cancelled) => message.includes(cancelled));
}

/**
 * Module-level so React Compiler never sees the `cameraRef.current` read. Doing it inside a hook body
 * trips the "no ref access during render" rule, making OXC bail on the file and diverge from Babel.
 */
function focusCameraAtPoint(cameraRef: React.RefObject<CameraRef | null>, point: Point): Promise<void> {
    if (!cameraRef.current) {
        return Promise.resolve();
    }

    // Android throws "MeteringModes cannot be empty!" for the default options.
    return cameraRef.current.focusTo(point, {modes: ['AF', 'AE']}).catch((error: unknown) => {
        const message = getErrorMessage(error);
        if (isFocusCancelledError(message)) {
            return;
        }
        Log.warn('Error focusing camera', {message: getFirstLine(message)});
    });
}

function useTapToFocusGesture(cameraRef: React.RefObject<CameraRef | null>, supportsFocus: boolean) {
    const focusIndicatorOpacity = useSharedValue(0);
    const focusIndicatorScale = useSharedValue(2);
    const focusIndicatorPosition = useSharedValue({x: 0, y: 0});

    const cameraFocusIndicatorAnimatedStyle = useAnimatedStyle(() => ({
        opacity: focusIndicatorOpacity.get(),
        transform: [{translateX: focusIndicatorPosition.get().x}, {translateY: focusIndicatorPosition.get().y}, {scale: focusIndicatorScale.get()}],
    }));

    // Auto-capture reads both, so it doesn't move the focus off a point the user just chose, and doesn't take the photo
    // while the lens is still moving to it.
    const lastFocusTapAt = useRef(0);
    const focusTapSettled = useRef<Promise<void>>(Promise.resolve());

    // React Compiler memoizes this closure, so no manual useCallback.
    const focusCamera = (point: Point) => {
        lastFocusTapAt.current = Date.now();
        focusTapSettled.current = focusCameraAtPoint(cameraRef, point);
    };

    const getMsSinceFocusTap = () => Date.now() - lastFocusTapAt.current;

    // A tap while waiting replaces the focus being waited for, so this waits again for the newer one.
    const waitForFocusTap = async (): Promise<void> => {
        const settled = focusTapSettled.current;
        await settled;
        if (settled !== focusTapSettled.current) {
            await waitForFocusTap();
        }
    };

    const tapGesture = useTapGesture({
        enabled: supportsFocus,
        onActivate: (ev) => {
            const point = {x: ev.x, y: ev.y};

            focusIndicatorOpacity.set(withSequence(withTiming(0.8, {duration: 250}), withDelay(1000, withTiming(0, {duration: 250}))));
            focusIndicatorScale.set(2);
            focusIndicatorScale.set(withSpring(1, {damping: 10, stiffness: 200}));
            focusIndicatorPosition.set(point);

            scheduleOnRN(focusCamera, point);
        },
    });

    return {tapGesture, cameraFocusIndicatorAnimatedStyle, getMsSinceFocusTap, waitForFocusTap};
}

export default useNativeCamera;
export {useTapToFocusGesture, requestCameraPermission, isFocusCancelledError};
