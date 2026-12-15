/**
 * Decides, one detection at a time, whether the receipt is ready for auto-capture: all four corners on screen, filling
 * enough of the camera frame, and held in place long enough. Runs on the camera's frame thread, so every function is a
 * worklet.
 */
import type DocumentQuad from './types';
import type {QuadPoint} from './types';

// A receipt smaller than this is still being walked toward.
const MIN_FRAME_AREA_SHARE = 0.25;

// Corners closer than this to the screen edge, as a share of the shorter screen side, may be cut off.
const SCREEN_EDGE_MARGIN_SHARE = 0.02;

// How far any corner may drift from where the receipt settled, as a share of the screen diagonal, and still count as held still.
const STEADY_TOLERANCE_SHARE = 0.025;

// Once the hold has started, the receipt may shift up to this many times the steady tolerance without the pending state
// going away. Focusing on the receipt when the hold starts zooms the preview a little, which alone moves the corners past
// the steady tolerance, so without this the shutter ring blinks on and off with every refocus.
const PENDING_SHIFT_TOLERANCE_FACTOR = 2;

const STEADY_DURATION_MS = 750;

// A receipt has to stay put this long before the pending state shows and the camera focuses on it, so walking around with
// a receipt in view doesn't spin the shutter ring or keep moving the focus.
const SETTLE_DURATION_MS = 200;

const AUTO_CAPTURE_PHASE = {
    /** No receipt, or one that is cut off, too small, moving or only just stopped */
    IDLE: 'idle',

    /** The receipt is in place and the hold-still time is running */
    PENDING: 'pending',

    /** The receipt has held still long enough */
    READY: 'ready',
} as const;

type AutoCapturePhase = (typeof AUTO_CAPTURE_PHASE)[keyof typeof AUTO_CAPTURE_PHASE];

type AutoCaptureGate = {
    phase: AutoCapturePhase;

    /** Where the corners were when the receipt settled, in preview view points */
    anchor: DocumentQuad | null;

    /** When the receipt settled at the anchor */
    steadySince: number;
};

type AutoCaptureSample = {
    /** The detected corners in preview view points */
    viewCorners: DocumentQuad;

    /** The detected corners as shares of the camera frame */
    frameCorners: DocumentQuad;

    /** Size of the camera preview in view points */
    viewWidth: number;
    viewHeight: number;

    detectedAt: number;
};

const IDLE_AUTO_CAPTURE_GATE: AutoCaptureGate = {phase: AUTO_CAPTURE_PHASE.IDLE, anchor: null, steadySince: 0};

function getQuadArea(corners: DocumentQuad): number {
    'worklet';

    let twiceArea = 0;
    for (let index = 0; index < corners.length; index++) {
        const point = corners.at(index);
        const next = corners.at((index + 1) % corners.length);
        if (!point || !next) {
            return 0;
        }
        twiceArea += point.x * next.y - next.x * point.y;
    }
    return Math.abs(twiceArea) / 2;
}

function areCornersOnScreen(corners: DocumentQuad, width: number, height: number): boolean {
    'worklet';

    const margin = Math.min(width, height) * SCREEN_EDGE_MARGIN_SHARE;
    for (const corner of corners) {
        if (corner.x < margin || corner.y < margin || corner.x > width - margin || corner.y > height - margin) {
            return false;
        }
    }
    return true;
}

function getLargestCornerMove(from: DocumentQuad, to: DocumentQuad): number {
    'worklet';

    if (from.length !== to.length) {
        return Infinity;
    }
    let largestMove = 0;
    for (let index = 0; index < from.length; index++) {
        const start = from.at(index);
        const end = to.at(index);
        if (!start || !end) {
            return Infinity;
        }
        largestMove = Math.max(largestMove, Math.hypot(end.x - start.x, end.y - start.y));
    }
    return largestMove;
}

function getQuadCentre(corners: DocumentQuad): QuadPoint {
    'worklet';

    let x = 0;
    let y = 0;
    for (const corner of corners) {
        x += corner.x / corners.length;
        y += corner.y / corners.length;
    }
    return {x, y};
}

/** Moves the gate on by one detection. A null sample is a missed detection, which, like any failed condition, starts over. */
function getNextAutoCaptureGate(gate: AutoCaptureGate, sample: AutoCaptureSample | null): AutoCaptureGate {
    'worklet';

    if (
        !sample ||
        sample.viewCorners.length !== 4 ||
        sample.viewWidth <= 0 ||
        sample.viewHeight <= 0 ||
        !areCornersOnScreen(sample.viewCorners, sample.viewWidth, sample.viewHeight) ||
        getQuadArea(sample.frameCorners) < MIN_FRAME_AREA_SHARE
    ) {
        return IDLE_AUTO_CAPTURE_GATE;
    }
    const tolerance = Math.hypot(sample.viewWidth, sample.viewHeight) * STEADY_TOLERANCE_SHARE;
    const move = gate.anchor ? getLargestCornerMove(gate.anchor, sample.viewCorners) : Infinity;
    if (move > tolerance) {
        // A small shift while pending restarts the hold from the new position, but keeps the receipt pending.
        if (gate.phase !== AUTO_CAPTURE_PHASE.IDLE && move <= tolerance * PENDING_SHIFT_TOLERANCE_FACTOR) {
            return {phase: AUTO_CAPTURE_PHASE.PENDING, anchor: sample.viewCorners, steadySince: sample.detectedAt - SETTLE_DURATION_MS};
        }
        return {phase: AUTO_CAPTURE_PHASE.IDLE, anchor: sample.viewCorners, steadySince: sample.detectedAt};
    }
    const steadyMs = sample.detectedAt - gate.steadySince;
    let phase: AutoCapturePhase = AUTO_CAPTURE_PHASE.IDLE;
    if (steadyMs >= STEADY_DURATION_MS) {
        phase = AUTO_CAPTURE_PHASE.READY;
    } else if (steadyMs >= SETTLE_DURATION_MS) {
        phase = AUTO_CAPTURE_PHASE.PENDING;
    }
    return {phase, anchor: gate.anchor, steadySince: gate.steadySince};
}

export {AUTO_CAPTURE_PHASE, IDLE_AUTO_CAPTURE_GATE, STEADY_DURATION_MS, getNextAutoCaptureGate, getQuadArea, getQuadCentre};
export type {AutoCaptureGate, AutoCapturePhase, AutoCaptureSample};
