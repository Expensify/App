import {AUTO_CAPTURE_PHASE, getNextAutoCaptureGate, getQuadArea, IDLE_AUTO_CAPTURE_GATE} from '@pages/iou/request/step/IOURequestStepScan/documentDetection/autoCaptureGate';
import type {AutoCaptureGate, AutoCaptureSample} from '@pages/iou/request/step/IOURequestStepScan/documentDetection/autoCaptureGate';
import type DocumentQuad from '@pages/iou/request/step/IOURequestStepScan/documentDetection/types';

const VIEW_WIDTH = 400;
const VIEW_HEIGHT = 800;

// A receipt well inside a 400x800 preview, filling 36% of the frame.
const FRAME_CORNERS: DocumentQuad = [
    {x: 0.2, y: 0.2},
    {x: 0.8, y: 0.2},
    {x: 0.8, y: 0.8},
    {x: 0.2, y: 0.8},
];
const VIEW_CORNERS: DocumentQuad = [
    {x: 80, y: 160},
    {x: 320, y: 160},
    {x: 320, y: 640},
    {x: 80, y: 640},
];

function shiftCorners(corners: DocumentQuad, deltaX: number, deltaY: number): DocumentQuad {
    return corners.map((corner) => ({x: corner.x + deltaX, y: corner.y + deltaY}));
}

function makeSample(detectedAt: number, overrides: Partial<AutoCaptureSample> = {}): AutoCaptureSample {
    return {viewCorners: VIEW_CORNERS, frameCorners: FRAME_CORNERS, viewWidth: VIEW_WIDTH, viewHeight: VIEW_HEIGHT, detectedAt, ...overrides};
}

function runDetections(samples: Array<AutoCaptureSample | null>): AutoCaptureGate {
    let gate = IDLE_AUTO_CAPTURE_GATE;
    for (const sample of samples) {
        gate = getNextAutoCaptureGate(gate, sample);
    }
    return gate;
}

describe('getQuadArea', () => {
    it('returns the area of a quad whichever way its corners run', () => {
        // Given a square and the same square with its corners in the opposite order
        const square: DocumentQuad = [
            {x: 0, y: 0},
            {x: 0.5, y: 0},
            {x: 0.5, y: 0.5},
            {x: 0, y: 0.5},
        ];

        // When the area of both is measured
        const clockwise = getQuadArea(square);
        const counterClockwise = getQuadArea([...square].reverse());

        // Then both are a quarter of the frame, since the detectors don't agree on a winding order
        expect(clockwise).toBeCloseTo(0.25);
        expect(counterClockwise).toBeCloseTo(0.25);
    });
});

describe('getNextAutoCaptureGate', () => {
    it('becomes ready once the receipt has held still for 750 ms', () => {
        // Given a receipt that stays in place, detected every 80 ms
        const samples = [0, 80, 160, 240, 320, 400, 480, 560, 640, 720, 800].map((detectedAt) => makeSample(detectedAt));

        // When the gate sees the detections up to 720 ms and then the one at 800 ms
        const beforeHoldTime = runDetections(samples.slice(0, -1));
        const afterHoldTime = runDetections(samples);

        // Then it is still pending before 750 ms, so the user has time to move the phone, and ready after
        expect(beforeHoldTime.phase).toBe(AUTO_CAPTURE_PHASE.PENDING);
        expect(afterHoldTime.phase).toBe(AUTO_CAPTURE_PHASE.READY);
    });

    it('keeps the hold time running through jitter within the tolerance', () => {
        // Given a receipt whose corners shake by a few points between detections
        const samples = [makeSample(0), makeSample(400, {viewCorners: shiftCorners(VIEW_CORNERS, 6, -6)}), makeSample(800, {viewCorners: shiftCorners(VIEW_CORNERS, -6, 6)})];

        // When the gate sees them
        const gate = runDetections(samples);

        // Then the detector's noise doesn't restart the hold time
        expect(gate.phase).toBe(AUTO_CAPTURE_PHASE.READY);
    });

    it('restarts the hold time when the receipt moves past the tolerance', () => {
        // Given a receipt that slides 60 points halfway through the hold time, more than a refocus ever shifts it
        const samples = [
            makeSample(0),
            makeSample(400),
            makeSample(500, {viewCorners: shiftCorners(VIEW_CORNERS, 60, 0)}),
            makeSample(800, {viewCorners: shiftCorners(VIEW_CORNERS, 60, 0)}),
        ];

        // When the gate sees them
        const gate = runDetections(samples);

        // Then the hold time starts again where the receipt settled, so a moving receipt is never captured
        expect(gate.phase).toBe(AUTO_CAPTURE_PHASE.PENDING);
        expect(gate.steadySince).toBe(500);
    });

    it('stays pending through a small shift and restarts the hold time from there', () => {
        // Given a pending receipt that shifts 30 points, as the preview does when the camera refocuses on it
        const pending = runDetections([makeSample(0), makeSample(400)]);
        const shifted = shiftCorners(VIEW_CORNERS, 30, 0);

        // When the gate sees the shift, and then the receipt holds still at its new position
        const afterShift = getNextAutoCaptureGate(pending, makeSample(500, {viewCorners: shifted}));
        const beforeReady = getNextAutoCaptureGate(afterShift, makeSample(900, {viewCorners: shifted}));
        const ready = getNextAutoCaptureGate(beforeReady, makeSample(1100, {viewCorners: shifted}));

        // Then the shutter ring never goes away, and the receipt still has to hold still 750 ms in total at the new position
        expect(pending.phase).toBe(AUTO_CAPTURE_PHASE.PENDING);
        expect(afterShift.phase).toBe(AUTO_CAPTURE_PHASE.PENDING);
        expect(afterShift.anchor).toEqual(shifted);
        expect(beforeReady.phase).toBe(AUTO_CAPTURE_PHASE.PENDING);
        expect(ready.phase).toBe(AUTO_CAPTURE_PHASE.READY);
    });

    it('does not keep an idle receipt pending through a small shift', () => {
        // Given a receipt that has only just appeared, and shifts 30 points
        const samples = [makeSample(0), makeSample(80, {viewCorners: shiftCorners(VIEW_CORNERS, 30, 0)})];

        // When the gate sees them
        const gate = runDetections(samples);

        // Then the receipt is still settling, so walking around with a receipt in view never shows the ring
        expect(gate.phase).toBe(AUTO_CAPTURE_PHASE.IDLE);
        expect(gate.steadySince).toBe(80);
    });

    it('stays idle while the receipt keeps moving', () => {
        // Given a receipt that slides past the tolerance at every detection, as when walking around with it in view
        const samples = [0, 80, 160, 240, 320, 400].map((detectedAt, index) => makeSample(detectedAt, {viewCorners: shiftCorners(VIEW_CORNERS, index * 30, 0)}));

        // When the gate sees them
        const gate = runDetections(samples);

        // Then nothing is pending, so the shutter ring doesn't spin and the camera doesn't refocus while the phone moves
        expect(gate.phase).toBe(AUTO_CAPTURE_PHASE.IDLE);
    });

    it('turns pending only once the receipt has stopped for a moment', () => {
        // Given a receipt that stops, detected every 80 ms
        const samples = [0, 80, 160, 240].map((detectedAt) => makeSample(detectedAt));

        // When the gate sees the detections up to 160 ms and then the one at 240 ms
        const justStopped = runDetections(samples.slice(0, -1));
        const settled = runDetections(samples);

        // Then it waits out the first 200 ms before showing the pending state
        expect(justStopped.phase).toBe(AUTO_CAPTURE_PHASE.IDLE);
        expect(settled.phase).toBe(AUTO_CAPTURE_PHASE.PENDING);
    });

    it('starts over after a missed detection', () => {
        // Given a still receipt that the detector loses for one frame
        const samples = [makeSample(0), makeSample(400), null, makeSample(500), makeSample(800)];

        // When the gate sees them
        const gate = runDetections(samples);

        // Then the hold time restarts after the miss, as the issue asks for any dropped condition
        expect(gate.phase).toBe(AUTO_CAPTURE_PHASE.PENDING);
        expect(gate.steadySince).toBe(500);
    });

    it('stays idle when a corner is at the edge of the screen', () => {
        // Given a receipt whose top corners touch the top of the preview, so it may run off screen
        const cutOff = makeSample(0, {
            viewCorners: [
                {x: 80, y: 2},
                {x: 320, y: 2},
                {x: 320, y: 640},
                {x: 80, y: 640},
            ],
        });

        // When the gate sees it
        const gate = getNextAutoCaptureGate(IDLE_AUTO_CAPTURE_GATE, cutOff);

        // Then nothing is pending, since a cut-off receipt would be captured incomplete
        expect(gate.phase).toBe(AUTO_CAPTURE_PHASE.IDLE);
    });

    it('stays idle while the receipt fills less than a quarter of the frame', () => {
        // Given a receipt filling 16% of the frame
        const smallReceipt = makeSample(0, {
            frameCorners: [
                {x: 0.3, y: 0.3},
                {x: 0.7, y: 0.3},
                {x: 0.7, y: 0.7},
                {x: 0.3, y: 0.7},
            ],
        });

        // When the gate sees it
        const gate = getNextAutoCaptureGate(IDLE_AUTO_CAPTURE_GATE, smallReceipt);

        // Then nothing is pending, so a receipt the user is still walking toward isn't captured
        expect(gate.phase).toBe(AUTO_CAPTURE_PHASE.IDLE);
    });

    it('stays idle before the preview has a size', () => {
        // Given a detection that arrives before the preview's first layout
        const beforeLayout = makeSample(0, {viewWidth: 0, viewHeight: 0});

        // When the gate sees it
        const gate = getNextAutoCaptureGate(IDLE_AUTO_CAPTURE_GATE, beforeLayout);

        // Then nothing is pending, since the corners can't be checked against the screen edges yet
        expect(gate.phase).toBe(AUTO_CAPTURE_PHASE.IDLE);
    });
});
