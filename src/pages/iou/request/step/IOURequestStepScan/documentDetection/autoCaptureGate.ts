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

// A hint has to hold this long before it replaces the one on screen. A receipt near the size limit, or one missed for a
// detection or two, would otherwise switch the hint several times a second.
const GUIDANCE_SETTLE_MS = 400;

const AUTO_CAPTURE_PHASE = {
    /** No receipt, or one that is cut off, too small, moving or only just stopped */
    IDLE: 'idle',

    /** The receipt is in place and the hold-still time is running */
    PENDING: 'pending',

    /** The receipt has held still long enough */
    READY: 'ready',
} as const;

type AutoCapturePhase = (typeof AUTO_CAPTURE_PHASE)[keyof typeof AUTO_CAPTURE_PHASE];

/** What the user has to do next for auto-capture to take the photo, shown as a hint over the viewfinder */
const AUTO_CAPTURE_GUIDANCE = {
    /** No receipt, or one with a corner off screen */
    POINT_AT_RECEIPT: 'pointAtReceipt',

    /** The receipt is too small in the frame */
    MOVE_CLOSER: 'moveCloser',

    /** The receipt is in place, and the camera only needs it to stop moving */
    HOLD_STEADY: 'holdSteady',
} as const;

type AutoCaptureGuidance = (typeof AUTO_CAPTURE_GUIDANCE)[keyof typeof AUTO_CAPTURE_GUIDANCE];

type AutoCaptureGuidanceState = {
    /** The hint on screen, null until the first one has held, so the camera doesn't open on a hint the receipt already meets */
    shown: AutoCaptureGuidance | null;

    /** The hint the latest detections ask for, which replaces the shown one once it has held for GUIDANCE_SETTLE_MS. Null before the first detection, so even the first hint has to hold */
    candidate: AutoCaptureGuidance | null;

    candidateSince: number;
};

type AutoCaptureGate = {
    phase: AutoCapturePhase;

    /** What the latest detection asks the user to do */
    guidance: AutoCaptureGuidance;

    /** Where the corners were when the receipt settled, in preview view points */
    anchor: DocumentQuad | null;

    /** When the receipt settled at the anchor */
    steadySince: number;
};

type PreviewArea = {
    x: number;
    y: number;
    width: number;
    height: number;
};

type AutoCaptureSample = {
    /** The detected corners in preview view points */
    viewCorners: DocumentQuad;

    /** The detected corners as shares of the camera frame */
    frameCorners: DocumentQuad;

    /** The part of the preview the user can see, in preview view points */
    visibleArea: PreviewArea;

    detectedAt: number;
};

const IDLE_AUTO_CAPTURE_GATE: AutoCaptureGate = {phase: AUTO_CAPTURE_PHASE.IDLE, guidance: AUTO_CAPTURE_GUIDANCE.POINT_AT_RECEIPT, anchor: null, steadySince: 0};

const INITIAL_AUTO_CAPTURE_GUIDANCE_STATE: AutoCaptureGuidanceState = {
    shown: null,
    candidate: null,
    candidateSince: 0,
};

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

/**
 * The part of the preview its container shows. A portrait preview can be larger than its container so it fills the screen:
 * CameraViewport centres it both ways, so the extra width is cut evenly from both sides and the extra height evenly from the
 * top and bottom. Before the container is measured, the whole preview counts as visible.
 */
function getVisiblePreviewArea(previewWidth: number, previewHeight: number, containerWidth: number, containerHeight: number): PreviewArea {
    'worklet';

    const width = containerWidth > 0 ? Math.min(previewWidth, containerWidth) : previewWidth;
    const height = containerHeight > 0 ? Math.min(previewHeight, containerHeight) : previewHeight;
    return {x: (previewWidth - width) / 2, y: (previewHeight - height) / 2, width, height};
}

function areCornersOnScreen(corners: DocumentQuad, area: PreviewArea): boolean {
    'worklet';

    const margin = Math.min(area.width, area.height) * SCREEN_EDGE_MARGIN_SHARE;
    const left = area.x + margin;
    const top = area.y + margin;
    const right = area.x + area.width - margin;
    const bottom = area.y + area.height - margin;
    for (const corner of corners) {
        if (corner.x < left || corner.y < top || corner.x > right || corner.y > bottom) {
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

    if (!sample || sample.viewCorners.length !== 4 || sample.visibleArea.width <= 0 || sample.visibleArea.height <= 0 || !areCornersOnScreen(sample.viewCorners, sample.visibleArea)) {
        return IDLE_AUTO_CAPTURE_GATE;
    }
    if (getQuadArea(sample.frameCorners) < MIN_FRAME_AREA_SHARE) {
        return {...IDLE_AUTO_CAPTURE_GATE, guidance: AUTO_CAPTURE_GUIDANCE.MOVE_CLOSER};
    }
    const guidance = AUTO_CAPTURE_GUIDANCE.HOLD_STEADY;
    const tolerance = Math.hypot(sample.visibleArea.width, sample.visibleArea.height) * STEADY_TOLERANCE_SHARE;
    const move = gate.anchor ? getLargestCornerMove(gate.anchor, sample.viewCorners) : Infinity;
    if (move > tolerance) {
        // A small shift while pending restarts the hold from the new position, but keeps the receipt pending.
        if (gate.phase !== AUTO_CAPTURE_PHASE.IDLE && move <= tolerance * PENDING_SHIFT_TOLERANCE_FACTOR) {
            return {phase: AUTO_CAPTURE_PHASE.PENDING, guidance, anchor: sample.viewCorners, steadySince: sample.detectedAt - SETTLE_DURATION_MS};
        }
        return {phase: AUTO_CAPTURE_PHASE.IDLE, guidance, anchor: sample.viewCorners, steadySince: sample.detectedAt};
    }
    const steadyMs = sample.detectedAt - gate.steadySince;
    let phase: AutoCapturePhase = AUTO_CAPTURE_PHASE.IDLE;
    if (steadyMs >= STEADY_DURATION_MS) {
        phase = AUTO_CAPTURE_PHASE.READY;
    } else if (steadyMs >= SETTLE_DURATION_MS) {
        phase = AUTO_CAPTURE_PHASE.PENDING;
    }
    return {phase, guidance, anchor: gate.anchor, steadySince: gate.steadySince};
}

/** Moves the shown hint on by one detection, switching it only once the new one has held for GUIDANCE_SETTLE_MS. */
function getNextAutoCaptureGuidanceState(state: AutoCaptureGuidanceState, guidance: AutoCaptureGuidance, detectedAt: number): AutoCaptureGuidanceState {
    'worklet';

    if (guidance === state.shown) {
        return state.candidate === guidance ? state : {shown: guidance, candidate: guidance, candidateSince: detectedAt};
    }
    if (guidance !== state.candidate) {
        return {shown: state.shown, candidate: guidance, candidateSince: detectedAt};
    }
    if (detectedAt - state.candidateSince >= GUIDANCE_SETTLE_MS) {
        return {shown: guidance, candidate: guidance, candidateSince: state.candidateSince};
    }
    return state;
}

export {
    AUTO_CAPTURE_GUIDANCE,
    AUTO_CAPTURE_PHASE,
    IDLE_AUTO_CAPTURE_GATE,
    INITIAL_AUTO_CAPTURE_GUIDANCE_STATE,
    getNextAutoCaptureGate,
    getNextAutoCaptureGuidanceState,
    getQuadArea,
    getQuadCentre,
    getVisiblePreviewArea,
};
export type {AutoCaptureGate, AutoCaptureGuidance, AutoCaptureGuidanceState, AutoCapturePhase, AutoCaptureSample};
