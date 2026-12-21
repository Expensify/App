import {
    AUTO_CAPTURE_GUIDANCE,
    AUTO_CAPTURE_PHASE,
    doesQuadOverlapArea,
    getNextAutoCaptureGate,
    getNextAutoCaptureGuidanceState,
    getNextReceiptPresence,
    getQuadArea,
    getVisiblePreviewArea,
    IDLE_AUTO_CAPTURE_GATE,
    INITIAL_AUTO_CAPTURE_GUIDANCE_STATE,
    INITIAL_RECEIPT_PRESENCE,
    RECEIPT_OUT_OF_VIEW_MS,
} from '@pages/iou/request/step/IOURequestStepScan/documentDetection/autoCaptureGate';
import type {
    AutoCaptureGate,
    AutoCaptureGuidance,
    AutoCaptureGuidanceState,
    AutoCaptureSample,
    ReceiptPresence,
} from '@pages/iou/request/step/IOURequestStepScan/documentDetection/autoCaptureGate';
import type DocumentQuad from '@pages/iou/request/step/IOURequestStepScan/documentDetection/types';

const VIEW_WIDTH = 400;
const VIEW_HEIGHT = 800;
const FULL_PREVIEW = {x: 0, y: 0, width: VIEW_WIDTH, height: VIEW_HEIGHT};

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
    return {viewCorners: VIEW_CORNERS, frameCorners: FRAME_CORNERS, visibleArea: FULL_PREVIEW, detectedAt, ...overrides};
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

describe('getVisiblePreviewArea', () => {
    it('cuts a preview wider than its container evenly from both sides', () => {
        // Given a 600-wide preview that fills a 400-wide container on a tall phone
        // When the visible part is worked out
        const area = getVisiblePreviewArea(600, 800, 400, 800);

        // Then the middle 400 points show, because the viewport centres the preview across
        expect(area).toEqual({x: 100, y: 0, width: 400, height: 800});
    });

    it('cuts a preview taller than its container evenly from the top and bottom', () => {
        // Given a preview 1000 tall in an 800-tall container, as on a tablet where the box is wider than the camera's 3:4
        // When the visible part is worked out
        const area = getVisiblePreviewArea(400, 1000, 400, 800);

        // Then the middle 800 points show, because the viewport centres the preview up and down as well
        expect(area).toEqual({x: 0, y: 100, width: 400, height: 800});
    });

    it('counts the whole preview before its container is measured', () => {
        // Given a preview whose container has not been laid out yet
        // When the visible part is worked out
        const area = getVisiblePreviewArea(400, 800, 0, 0);

        // Then all of it counts, so the gate behaves as before the container was known
        expect(area).toEqual(FULL_PREVIEW);
    });
});

describe('doesQuadOverlapArea', () => {
    it('finds a receipt with only part of it on screen', () => {
        // Given a receipt shifted left so two of its corners are past the left edge of the preview
        const corners = shiftCorners(VIEW_CORNERS, -300, 0);

        // When it is checked against the visible part of the preview
        const isVisible = doesQuadOverlapArea(corners, FULL_PREVIEW);

        // Then it counts, since the user can still see part of it
        expect(isVisible).toBe(true);
    });

    it('does not find a receipt wholly in the strip a portrait preview cuts off', () => {
        // Given a 600-wide preview showing only its middle 400 points, and a receipt in the first 90 points
        const visibleArea = getVisiblePreviewArea(600, 800, 400, 800);
        const corners: DocumentQuad = [
            {x: 10, y: 200},
            {x: 90, y: 200},
            {x: 90, y: 400},
            {x: 10, y: 400},
        ];

        // When it is checked against the visible part
        const isVisible = doesQuadOverlapArea(corners, visibleArea);

        // Then it doesn't count, so a receipt the user has moved off screen lets auto-capture come back
        expect(isVisible).toBe(false);
    });
});

describe('getNextAutoCaptureGate', () => {
    it('stays idle when a corner sits in a part of the preview cut off by its container', () => {
        // Given a 400-wide preview showing only its middle 200 points (100 to 300), and a receipt whose corners sit at x 80 and 320
        const croppedPreview = {x: 100, y: 0, width: 200, height: VIEW_HEIGHT};

        // When the receipt holds still long enough to fire
        const gate = runDetections([0, 100, 200, 300, 400, 500, 600, 700, 800, 900, 1000].map((at) => makeSample(at, {visibleArea: croppedPreview})));

        // Then it never leaves idle, because the user cannot see the receipt's sides
        expect(gate.phase).toBe(AUTO_CAPTURE_PHASE.IDLE);
    });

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

        // Then nothing is pending, since a cut-off receipt would be captured incomplete, and the user is asked to move back
        // rather than to find a receipt that is already outlined
        expect(gate.phase).toBe(AUTO_CAPTURE_PHASE.IDLE);
        expect(gate.guidance).toBe(AUTO_CAPTURE_GUIDANCE.MOVE_BACK);
    });

    it('asks the user to move back when a skipped shape has a corner off screen', () => {
        // Given a receipt brought so close that a corner leaves the screen, which makes the outline skip its odd new shape
        const cutOffSkipped = makeSample(0, {
            viewCorners: [
                {x: -40, y: 160},
                {x: 320, y: 160},
                {x: 320, y: 640},
                {x: 80, y: 640},
            ],
            isShapeSkipped: true,
        });

        // When the gate sees it
        const gate = getNextAutoCaptureGate(IDLE_AUTO_CAPTURE_GATE, cutOffSkipped);

        // Then nothing is pending, and the user is asked to move back instead of to find a receipt that is outlined
        expect(gate.phase).toBe(AUTO_CAPTURE_PHASE.IDLE);
        expect(gate.guidance).toBe(AUTO_CAPTURE_GUIDANCE.MOVE_BACK);
    });

    it('keeps the hint but restarts the hold on a skipped shape that is fully on screen', () => {
        // Given a receipt held still long enough to be pending
        const pending = runDetections([makeSample(0), makeSample(300)]);

        // When the outline skips the next shape as unlikely
        const gate = getNextAutoCaptureGate(pending, makeSample(400, {isShapeSkipped: true}));

        // Then the hint still asks to hold steady, since a receipt is in view, but the hold starts over, so an unlikely shape
        // is never photographed
        expect(pending.phase).toBe(AUTO_CAPTURE_PHASE.PENDING);
        expect(gate.phase).toBe(AUTO_CAPTURE_PHASE.IDLE);
        expect(gate.anchor).toBeNull();
        expect(gate.guidance).toBe(AUTO_CAPTURE_GUIDANCE.HOLD_STEADY);
    });

    it('asks for a receipt when a shape lies wholly outside the visible part of the preview', () => {
        // Given a preview cut to its middle by its container, and a shape found only in the part that is cut off
        const visibleArea = {x: 0, y: 100, width: VIEW_WIDTH, height: 600};
        const hiddenShape = makeSample(0, {
            viewCorners: [
                {x: 80, y: 10},
                {x: 320, y: 10},
                {x: 320, y: 90},
                {x: 80, y: 90},
            ],
            visibleArea,
        });

        // When the gate sees it
        const gate = getNextAutoCaptureGate(IDLE_AUTO_CAPTURE_GATE, hiddenShape);

        // Then the user is asked to point the camera at a receipt, not to move back from one they can't see
        expect(gate.guidance).toBe(AUTO_CAPTURE_GUIDANCE.POINT_AT_RECEIPT);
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

        // Then nothing is pending, so a receipt the user is still walking toward isn't captured, and the user is asked to
        // move closer
        expect(gate.phase).toBe(AUTO_CAPTURE_PHASE.IDLE);
        expect(gate.guidance).toBe(AUTO_CAPTURE_GUIDANCE.MOVE_CLOSER);
    });

    it('stays idle before the preview has a size', () => {
        // Given a detection that arrives before the preview's first layout
        const beforeLayout = makeSample(0, {visibleArea: {x: 0, y: 0, width: 0, height: 0}});

        // When the gate sees it
        const gate = getNextAutoCaptureGate(IDLE_AUTO_CAPTURE_GATE, beforeLayout);

        // Then nothing is pending, since the corners can't be checked against the screen edges yet
        expect(gate.phase).toBe(AUTO_CAPTURE_PHASE.IDLE);
    });
});

describe('auto-capture guidance', () => {
    it('asks the user to hold steady once a big enough receipt is in view, while it is still moving', () => {
        // Given a receipt that fills enough of the frame and moves between two detections
        // When the gate sees both
        const gate = runDetections([makeSample(0), makeSample(100, {viewCorners: shiftCorners(VIEW_CORNERS, 60, 0)})]);

        // Then nothing is pending yet, and the hint only asks the user to stop moving, since size and framing are fine
        expect(gate.phase).toBe(AUTO_CAPTURE_PHASE.IDLE);
        expect(gate.guidance).toBe(AUTO_CAPTURE_GUIDANCE.HOLD_STEADY);
    });

    it('asks the user to point the camera at a receipt after a missed detection', () => {
        // Given an idle gate, since a missed frame has no receipt to judge
        // When the gate sees no receipt
        const gate = getNextAutoCaptureGate(IDLE_AUTO_CAPTURE_GATE, null);

        // Then the hint asks the user to find a receipt
        expect(gate.guidance).toBe(AUTO_CAPTURE_GUIDANCE.POINT_AT_RECEIPT);
    });
});

describe('getNextAutoCaptureGuidanceState', () => {
    it('switches the shown hint only once the new one has held for 400 ms', () => {
        // Given a shown hint to point at a receipt, then a receipt that asks to move closer from 1000 ms on
        const pointing = {shown: AUTO_CAPTURE_GUIDANCE.POINT_AT_RECEIPT, candidate: AUTO_CAPTURE_GUIDANCE.POINT_AT_RECEIPT, candidateSince: 0, divergedSince: null};
        const started = getNextAutoCaptureGuidanceState(pointing, AUTO_CAPTURE_GUIDANCE.MOVE_CLOSER, 1000);

        // When the same hint is seen 300 ms and then 400 ms later
        const early = getNextAutoCaptureGuidanceState(started, AUTO_CAPTURE_GUIDANCE.MOVE_CLOSER, 1300);
        const settled = getNextAutoCaptureGuidanceState(early, AUTO_CAPTURE_GUIDANCE.MOVE_CLOSER, 1400);

        // Then the old hint stays up at first, so a passing reading doesn't flash on screen, and the new one shows after the wait
        expect(early.shown).toBe(AUTO_CAPTURE_GUIDANCE.POINT_AT_RECEIPT);
        expect(settled.shown).toBe(AUTO_CAPTURE_GUIDANCE.MOVE_CLOSER);
    });

    it('keeps the shown hint when the readings flip back and forth', () => {
        // Given a receipt near the size limit, read as too small and fine in turn every 100 ms
        let state = getNextAutoCaptureGuidanceState(INITIAL_AUTO_CAPTURE_GUIDANCE_STATE, AUTO_CAPTURE_GUIDANCE.HOLD_STEADY, 0);
        state = getNextAutoCaptureGuidanceState(state, AUTO_CAPTURE_GUIDANCE.HOLD_STEADY, 400);
        const readings = [AUTO_CAPTURE_GUIDANCE.MOVE_CLOSER, AUTO_CAPTURE_GUIDANCE.HOLD_STEADY];

        // When a second of those readings comes in
        for (let index = 1; index <= 10; index++) {
            state = getNextAutoCaptureGuidanceState(state, readings.at(index % 2) ?? AUTO_CAPTURE_GUIDANCE.HOLD_STEADY, 400 + index * 100);
        }

        // Then the hint stays the same, since neither reading held long enough to replace it
        expect(state.shown).toBe(AUTO_CAPTURE_GUIDANCE.HOLD_STEADY);
    });

    it('replaces a hint that no reading matches any more, even when the new readings flip back and forth', () => {
        // Given a shown hint to point at a receipt, then a receipt near the size limit, read as too small and fine in turn
        // every 100 ms
        const pointing = {shown: AUTO_CAPTURE_GUIDANCE.POINT_AT_RECEIPT, candidate: AUTO_CAPTURE_GUIDANCE.POINT_AT_RECEIPT, candidateSince: 0, divergedSince: null};
        const readings = [AUTO_CAPTURE_GUIDANCE.MOVE_CLOSER, AUTO_CAPTURE_GUIDANCE.HOLD_STEADY];
        let state: AutoCaptureGuidanceState = pointing;
        const shownOverTime: Array<AutoCaptureGuidance | null> = [];

        // When half a second of those readings comes in
        for (let index = 0; index <= 5; index++) {
            state = getNextAutoCaptureGuidanceState(state, readings.at(index % 2) ?? AUTO_CAPTURE_GUIDANCE.MOVE_CLOSER, 1000 + index * 100);
            shownOverTime.push(state.shown);
        }

        // Then the old hint stays for 400 ms, and is then replaced by the latest reading instead of staying up while the receipt
        // is outlined
        expect(shownOverTime.slice(0, 4)).toEqual(Array(4).fill(AUTO_CAPTURE_GUIDANCE.POINT_AT_RECEIPT));
        expect(shownOverTime.at(4)).toBe(AUTO_CAPTURE_GUIDANCE.MOVE_CLOSER);
    });

    it('shows no first hint while the readings flip back and forth', () => {
        // Given a camera that has just opened on a receipt near the size limit, read as too small and fine in turn
        let state = INITIAL_AUTO_CAPTURE_GUIDANCE_STATE;
        const readings = [AUTO_CAPTURE_GUIDANCE.MOVE_CLOSER, AUTO_CAPTURE_GUIDANCE.HOLD_STEADY];

        // When a second of those readings comes in
        for (let index = 0; index <= 10; index++) {
            state = getNextAutoCaptureGuidanceState(state, readings.at(index % 2) ?? AUTO_CAPTURE_GUIDANCE.MOVE_CLOSER, index * 100);
        }

        // Then no hint shows, since the rule that replaces a lapsed hint only applies once a hint is on screen
        expect(state.shown).toBeNull();
    });

    it('shows no hint until the first one has held', () => {
        // Given a camera that has just opened on a receipt
        const first = getNextAutoCaptureGuidanceState(INITIAL_AUTO_CAPTURE_GUIDANCE_STATE, AUTO_CAPTURE_GUIDANCE.HOLD_STEADY, 1000);

        // When the receipt is seen again 200 ms later
        const next = getNextAutoCaptureGuidanceState(first, AUTO_CAPTURE_GUIDANCE.HOLD_STEADY, 1200);

        // Then no hint shows yet, so the camera doesn't open asking for a receipt that is already in view
        expect(next.shown).toBeNull();
    });

    it('waits before asking for a receipt on the first frames without one', () => {
        // Given a camera that has just opened, before its preview has a layout, so the first frames have no receipt
        const first = getNextAutoCaptureGuidanceState(INITIAL_AUTO_CAPTURE_GUIDANCE_STATE, AUTO_CAPTURE_GUIDANCE.POINT_AT_RECEIPT, 1000);

        // When the receipt is still missing 200 ms later
        const next = getNextAutoCaptureGuidanceState(first, AUTO_CAPTURE_GUIDANCE.POINT_AT_RECEIPT, 1200);

        // Then no hint shows yet, so a receipt that is found a moment later is never asked for
        expect(first.shown).toBeNull();
        expect(next.shown).toBeNull();
    });

    it('returns the same state when nothing changes', () => {
        // Given a settled hint
        const settled = {shown: AUTO_CAPTURE_GUIDANCE.HOLD_STEADY, candidate: AUTO_CAPTURE_GUIDANCE.HOLD_STEADY, candidateSince: 0, divergedSince: null};

        // When the same hint is seen again
        const next = getNextAutoCaptureGuidanceState(settled, AUTO_CAPTURE_GUIDANCE.HOLD_STEADY, 500);

        // Then the state object is kept, so the frame thread writes nothing and the screen doesn't render
        expect(next).toBe(settled);
    });
});

/** Feeds detections 100 ms apart from startAt up to and including endAt, as a running camera does */
function runPresence(presence: ReceiptPresence, hasReceipt: boolean, startAt: number, endAt: number): ReceiptPresence {
    let next = presence;
    for (let detectedAt = startAt; detectedAt <= endAt; detectedAt += 100) {
        next = getNextReceiptPresence(next, hasReceipt, detectedAt);
    }
    return next;
}

describe('getNextReceiptPresence', () => {
    it('counts the receipt as gone once no receipt has been found for the whole wait', () => {
        // Given a receipt last found at 1000 ms
        const seen = getNextReceiptPresence(INITIAL_RECEIPT_PRESENCE, true, 1000);

        // When detections without a receipt come in up to just before the end of the wait, then one at the end
        const early = runPresence(seen, false, 1100, 1000 + RECEIPT_OUT_OF_VIEW_MS - 100);
        const gone = getNextReceiptPresence(early, false, 1000 + RECEIPT_OUT_OF_VIEW_MS);

        // Then the receipt counts as gone only at the end, so the camera can let auto-capture take the next one
        expect(early.isOutOfView).toBe(false);
        expect(gone.isOutOfView).toBe(true);
    });

    it('keeps the receipt in view when the detector misses it now and then', () => {
        // Given a receipt that never moves, which the detector misses in four detections out of five
        let presence = getNextReceiptPresence(INITIAL_RECEIPT_PRESENCE, true, 0);

        // When three seconds of those detections come in
        for (let index = 1; index <= 30; index++) {
            presence = getNextReceiptPresence(presence, index % 5 === 0, index * 100);
        }

        // Then the receipt never counts as gone, so auto-capture can't take the same receipt again
        expect(presence.isOutOfView).toBe(false);
    });

    it('starts the wait from the first detection after a reset', () => {
        // Given presence reset on screen focus, with the camera already pointing away from any receipt
        const first = getNextReceiptPresence(INITIAL_RECEIPT_PRESENCE, false, 5000);

        // When detections without a receipt continue for the whole wait from there
        const gone = runPresence(first, false, 5100, 5000 + RECEIPT_OUT_OF_VIEW_MS);

        // Then the receipt counts as gone only after a full wait on this screen, not at once from a stale timestamp
        expect(first.isOutOfView).toBe(false);
        expect(gone.isOutOfView).toBe(true);
    });

    it('stays gone once no receipt has been found for the whole wait', () => {
        // Given a receipt that already counts as gone
        const gone = runPresence(INITIAL_RECEIPT_PRESENCE, false, 0, RECEIPT_OUT_OF_VIEW_MS);

        // When more detections without a receipt come in
        const next = getNextReceiptPresence(gone, false, RECEIPT_OUT_OF_VIEW_MS + 100);

        // Then it still counts as gone, so the frame thread, which calls back only when it turns gone, calls back once
        expect(gone.isOutOfView).toBe(true);
        expect(next.isOutOfView).toBe(true);
    });

    it('still counts the receipt as gone on a device whose every frame takes longer than a pause', () => {
        // Given a receipt last found at 0 ms on a slow device that analyses a frame only every 600 ms
        let presence = getNextReceiptPresence(INITIAL_RECEIPT_PRESENCE, true, 0);

        // When five seconds of those frames come in without a receipt
        for (let detectedAt = 600; detectedAt <= 5000; detectedAt += 600) {
            presence = getNextReceiptPresence(presence, false, detectedAt);
        }

        // Then the receipt counts as gone, since each slow frame still counts for part of its gap, so auto-capture comes back
        expect(presence.isOutOfView).toBe(true);
    });

    it('leaves most of a pause in the frames out of the wait', () => {
        // Given a receipt last found at 1000 ms, then no frames for three seconds while the gallery picker was open
        const seen = getNextReceiptPresence(INITIAL_RECEIPT_PRESENCE, true, 1000);

        // When the first two frames after the camera restarts find no receipt, as a dark first frame often doesn't
        const afterGap = getNextReceiptPresence(seen, false, 4000);
        const laterMiss = getNextReceiptPresence(afterGap, false, 4100);

        // Then the receipt doesn't count as gone, since only a short part of the pause counts toward the wait
        expect(afterGap.isOutOfView).toBe(false);
        expect(laterMiss.isOutOfView).toBe(false);
    });
});
