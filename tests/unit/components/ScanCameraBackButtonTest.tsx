import {act, render} from '@testing-library/react-native';

import Camera from '@pages/iou/request/step/IOURequestStepScan/components/Camera/index.native';

import type {View as ReactNativeView} from 'react-native';

import React from 'react';

let mockIsFocused = true;
// One object for every render, as the real navigation object is.
const mockNavigation = {isFocused: () => mockIsFocused, addListener: () => () => {}};
let mockCapturePhoto: (() => void) | undefined;
let mockResolveCapture: (photo: unknown) => void = () => {};
let mockPressBackButton: (() => boolean) | undefined;
let mockCanAutoCapture: boolean | undefined;

jest.mock('@hooks/useNativeCamera', () => ({
    __esModule: true,
    default: () => ({
        camera: {current: {}},
        device: {id: 'back', hasFlash: true},
        cameraPermissionStatus: 'granted',
        flash: true,
        setFlash: jest.fn(),
        hasFlash: true,
        didCapturePhoto: false,
        setDidCapturePhoto: jest.fn(),
        isAttachmentPickerActive: false,
        setIsAttachmentPickerActive: jest.fn(),
        isPlatformMuted: false,
        askForPermissions: jest.fn(),
        tapGesture: {},
        cameraFocusIndicatorAnimatedStyle: {},
    }),
}));

jest.mock('@hooks/useAndroidBackButtonHandler', () => ({
    __esModule: true,
    default: (callback: () => boolean) => {
        mockPressBackButton = callback;
    },
}));

jest.mock('@react-navigation/native', () => ({
    ...jest.requireActual<Record<string, unknown>>('@react-navigation/native'),
    useNavigation: () => mockNavigation,
    useIsFocused: () => mockIsFocused,
    // Runs after every render, as a focus effect does when its callback is not memoized, so state the camera keeps across
    // renders is checked against the worst case.
    useFocusEffect: (effect: () => void | (() => void)) => {
        // eslint-disable-next-line react-hooks/exhaustive-deps -- deliberately runs after every render
        jest.requireActual<typeof React>('react').useEffect(effect);
    },
}));

jest.mock('@pages/iou/request/step/IOURequestStepScan/captureReceipt', () => ({
    __esModule: true,
    default: () =>
        new Promise((resolve) => {
            mockResolveCapture = resolve;
        }),
    shouldTakePhoto: () => true,
}));

jest.mock('@pages/iou/request/step/IOURequestStepScan/components/ScannerControlsBar', () => ({
    __esModule: true,
    default: ({capturePhoto}: {capturePhoto: () => void}) => {
        mockCapturePhoto = capturePhoto;
        return null;
    },
}));

// Receipt enhancement on, as the processing toast and its Go back only exist with it.
jest.mock('@pages/iou/request/step/IOURequestStepScan/documentDetection/isDocumentDetectionSupported', () => ({__esModule: true, default: () => true}));
jest.mock('@hooks/usePermissions', () => ({__esModule: true, default: () => ({isBetaEnabled: () => true})}));
jest.mock('@hooks/useOnyx', () => ({
    __esModule: true,
    default: (key: string) => [key === 'isReceiptEnhancementEnabled' ? true : undefined, {status: 'loaded'}],
}));
// Renders the camera without a frame processor, which needs the native camera.
jest.mock('@pages/iou/request/step/IOURequestStepScan/documentDetection/DocumentDetection', () => ({
    __esModule: true,
    default: ({children, canAutoCapture}: {children: (detection: null) => React.ReactNode; canAutoCapture: boolean}) => {
        mockCanAutoCapture = canAutoCapture;
        return children(null);
    },
}));
jest.mock('@pages/iou/request/step/IOURequestStepScan/documentDetection/DocumentOutline', () => () => null);
jest.mock('@pages/iou/request/step/IOURequestStepScan/documentDetection/ShutterPendingRing', () => () => null);

jest.mock('@pages/iou/request/step/IOURequestStepScan/components/CameraViewport', () => () => null);
jest.mock('@pages/iou/request/step/IOURequestStepScan/components/CameraPermissionPrompt', () => () => null);
jest.mock('@pages/iou/request/step/IOURequestStepScan/components/ReceiptPreviews', () => () => null);

type MockPreviewProps = {source: string; onFinish: () => void};
let mockPreviewProps: MockPreviewProps | undefined;
jest.mock('@pages/iou/request/step/IOURequestStepScan/documentDetection/CapturedReceiptPreview', () => ({
    __esModule: true,
    default: (props: MockPreviewProps) => {
        mockPreviewProps = props;
        const {View} = jest.requireActual<{View: typeof ReactNativeView}>('react-native');
        return <View testID="captured-receipt-preview" />;
    },
}));

jest.mock('@pages/iou/request/step/IOURequestStepScan/components/MultiScanContext', () => ({
    useMultiScanState: () => ({isMultiScanEnabled: false, canUseMultiScan: false}),
    useMultiScanActions: () => ({toggleMultiScan: jest.fn()}),
}));

jest.mock('@pages/iou/request/step/IOURequestStepScan/hooks/usePhotoUpgrade', () => ({
    __esModule: true,
    default: () => ({hasPendingPhotoCapture: false, startPhotoCapture: jest.fn(), upgradeReceiptWithPhoto: jest.fn(), discardPendingPhoto: jest.fn()}),
}));

jest.mock('@pages/iou/request/step/IOURequestStepScan/utils/startReceiptPrepareSpan', () => ({__esModule: true, default: jest.fn()}));

let mockAdopt: () => Promise<string> = () => Promise.resolve('receipt.jpg');
const mockDiscard = jest.fn<Promise<void>, [string]>(() => Promise.resolve());
jest.mock('@libs/ReceiptStorage', () => ({
    __esModule: true,
    default: {
        adopt: () => mockAdopt(),
        discard: (uriOrPath: string) => mockDiscard(uriOrPath),
        toLocalUri: (durableName: string) => `file:///receipts/${durableName}`,
    },
}));

jest.mock('@pages/iou/request/step/IOURequestStepScan/hooks/useCameraInitTelemetry', () => ({
    __esModule: true,
    default: () => ({handleCameraConfigured: jest.fn(), handleSessionConfigSelected: jest.fn()}),
}));

jest.mock('@hooks/useReceiptPhotoOutput', () => ({__esModule: true, default: () => ({photoOutput: {}, cameraAspectRatio: undefined, updatePhotoResolution: jest.fn()})}));

jest.mock('@hooks/useLocalize', () => ({
    __esModule: true,
    default: () => ({translate: (key: string) => key}),
}));

jest.mock('@hooks/useIsInLandscapeMode', () => ({__esModule: true, default: () => false}));
jest.mock('@hooks/useWindowDimensions', () => ({__esModule: true, default: () => ({windowWidth: 390, windowHeight: 844})}));
jest.mock('@libs/getReceiptsUploadFolderPath', () => ({__esModule: true, default: () => '/receipts'}));
jest.mock('@libs/HapticFeedback', () => ({__esModule: true, default: {press: jest.fn()}}));
jest.mock('@libs/telemetry/activeSpans', () => ({
    cancelSpan: jest.fn(),
    endSpanWithAttributes: jest.fn(),
    getSpan: jest.fn(),
    startSpan: jest.fn(),
}));

const mockLogInfo = jest.fn<void, unknown[]>();
const mockLogWarn = jest.fn<void, unknown[]>();
jest.mock('@libs/Log', () => ({
    __esModule: true,
    default: {
        info: (...args: unknown[]) => mockLogInfo(...args),
        warn: (...args: unknown[]) => mockLogWarn(...args),
        hmmm: jest.fn(),
        alert: jest.fn(),
    },
}));

const mockOnCapture = jest.fn();

function renderFocusedCamera() {
    return render(
        <Camera
            onCapture={mockOnCapture}
            onPicked={jest.fn()}
        />,
    );
}

function pressShutter() {
    act(() => {
        mockCapturePhoto?.();
    });
}

function pressBackButton() {
    let isHandled: boolean | undefined;
    act(() => {
        isHandled = mockPressBackButton?.();
    });
    return isHandled;
}

describe('Scan camera Android back button', () => {
    beforeEach(() => {
        jest.clearAllMocks();
        mockIsFocused = true;
        mockCapturePhoto = undefined;
        mockPressBackButton = undefined;
        mockPreviewProps = undefined;
        mockAdopt = () => Promise.resolve('receipt.jpg');
    });

    it('goes back to the camera instead of leaving the scan screen while a receipt is processing', async () => {
        // Given a receipt still being taken, with its processing toast on screen
        renderFocusedCamera();
        pressShutter();

        // When the user presses the Android back button
        const isHandled = pressBackButton();

        // Then the press stays on the scan screen, and the capture the user went back from never reaches the confirmation page
        expect(isHandled).toBe(true);
        await act(async () => {
            mockResolveCapture({path: '/tmp/photo.jpg', width: 700, height: 1260, isTransformed: true});
        });
        expect(mockOnCapture).not.toHaveBeenCalled();
        expect(mockPreviewProps).toBeUndefined();
    });

    it('leaves the scan screen as usual when nothing is processing', () => {
        // Given the scan screen with no capture in progress
        renderFocusedCamera();

        // When the user presses the Android back button
        const isHandled = pressBackButton();

        // Then the press is left to navigation, so back closes the screen as before
        expect(isHandled).toBe(false);
    });
});

describe('Scan camera auto-capture after a capture', () => {
    beforeEach(() => {
        jest.clearAllMocks();
        mockIsFocused = true;
        mockCapturePhoto = undefined;
        mockCanAutoCapture = undefined;
        mockAdopt = () => Promise.resolve('receipt.jpg');
    });

    it('stays off when the user comes back from the confirmation page', async () => {
        // Given the scan screen in receipt enhancement mode, where auto-capture may fire
        const {rerender} = renderFocusedCamera();
        expect(mockCanAutoCapture).toBe(true);

        // When a receipt is captured and handed to the confirmation page
        pressShutter();
        await act(async () => {
            mockResolveCapture({path: '/tmp/photo.jpg', width: 700, height: 1260, isTransformed: false});
        });
        expect(mockOnCapture).toHaveBeenCalledTimes(1);

        // When the user goes back to the scan screen with the receipt still in view
        mockIsFocused = false;
        rerender(
            <Camera
                onCapture={mockOnCapture}
                onPicked={jest.fn()}
            />,
        );
        mockIsFocused = true;
        rerender(
            <Camera
                onCapture={mockOnCapture}
                onPicked={jest.fn()}
            />,
        );

        // Then auto-capture stays off, so the receipt the user just took is not taken again; the shutter button still works
        expect(mockCanAutoCapture).toBe(false);
    });
});
