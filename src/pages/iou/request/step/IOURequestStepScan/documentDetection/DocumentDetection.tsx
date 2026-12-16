import type {ReactNode} from 'react';

import type {DocumentEdge} from './types';
import type {UseAutoCaptureParams} from './useAutoCapture';

import useAutoCapture, {useAutoCaptureGate} from './useAutoCapture';
import useDocumentEdgeDetection from './useDocumentEdgeDetection';

type DocumentEdgeDetection = ReturnType<typeof useDocumentEdgeDetection> & {
    /** Whether auto-capture is about to take the photo */
    isAutoCapturePending: boolean;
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
    const detection = useDocumentEdgeDetection({cameraRef, isEnabled, canAutoCapture, onAutoCaptureGateChange: updateGate});
    const isAutoCapturePending = useAutoCapture({
        gate,
        cameraRef,
        canAutoCapture,
        canFocus,
        getMsSinceFocusTap,
        waitForFocusTap,
        onAutoCapture: () => onAutoCapture(detection.edge.get(), detection.isMoving.get()),
    });
    return children({...detection, isAutoCapturePending});
}

export default DocumentDetection;
export type {DocumentEdgeDetection};
