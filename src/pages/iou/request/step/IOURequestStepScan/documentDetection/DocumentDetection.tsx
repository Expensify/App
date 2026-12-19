import type {ReactNode} from 'react';

import {useState} from 'react';

import type {AutoCaptureGuidance} from './autoCaptureGate';
import type {DocumentEdge} from './types';
import type {UseAutoCaptureParams} from './useAutoCapture';

import {AUTO_CAPTURE_GUIDANCE} from './autoCaptureGate';
import useAutoCapture, {useAutoCaptureGate} from './useAutoCapture';
import useDocumentEdgeDetection from './useDocumentEdgeDetection';

type DocumentEdgeDetection = ReturnType<typeof useDocumentEdgeDetection> & {
    /** Whether auto-capture is about to take the photo */
    isAutoCapturePending: boolean;

    /** What auto-capture is waiting for the user to do */
    autoCaptureGuidance: AutoCaptureGuidance | null;
};

type DocumentDetectionProps = Pick<UseAutoCaptureParams, 'cameraRef' | 'canAutoCapture' | 'canFocus' | 'getMsSinceFocusTap' | 'waitForFocusTap'> & {
    /** Whether frames are analyzed and the outline shown */
    isEnabled: boolean;

    /** Takes the photo, with the outline shown at that moment and whether it is hidden as moving, as the shutter does */
    onAutoCapture: (edge: DocumentEdge | null, isOutlineHidden: boolean) => void;

    /** Renders the camera with the detection's frame output and outline values */
    children: (detection: DocumentEdgeDetection) => ReactNode;
};

/** Runs receipt edge detection and auto-capture only where it is rendered, so cameras without it don't create the frame output's worklet runtime. */
function DocumentDetection({cameraRef, isEnabled, canAutoCapture, canFocus, getMsSinceFocusTap, waitForFocusTap, onAutoCapture, children}: DocumentDetectionProps) {
    const {gate, updateGate} = useAutoCaptureGate();
    const [autoCaptureGuidance, setAutoCaptureGuidance] = useState<AutoCaptureGuidance | null>(null);
    const detection = useDocumentEdgeDetection({
        cameraRef,
        isEnabled,
        canAutoCapture,
        onAutoCaptureGateChange: updateGate,
        onAutoCaptureGuidanceChange: setAutoCaptureGuidance,
    });
    const {isPending: isAutoCapturePending, isStretchUsed} = useAutoCapture({
        gate,
        cameraRef,
        canAutoCapture,
        canFocus,
        getMsSinceFocusTap,
        waitForFocusTap,
        onAutoCapture: () => onAutoCapture(detection.edge.get(), detection.isMoving.get()),
    });
    // A stretch that already fired can't fire again until the receipt moves, so asking the user to hold steady would keep them
    // waiting for a photo that never comes.
    const shownGuidance = isStretchUsed && autoCaptureGuidance === AUTO_CAPTURE_GUIDANCE.HOLD_STEADY ? null : autoCaptureGuidance;
    return children({...detection, isAutoCapturePending, autoCaptureGuidance: shownGuidance});
}

export default DocumentDetection;
export type {DocumentEdgeDetection};
