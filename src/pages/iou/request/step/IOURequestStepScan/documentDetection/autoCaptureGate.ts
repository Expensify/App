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

// With no receipt found for this long, the receipt counts as having left the frame. The detector can lose a receipt that
// never moved for about a second, which must not let auto-capture take that receipt again.
const RECEIPT_OUT_OF_VIEW_MS = 2000;

// Frames further apart than this mean the camera stopped for a while, as it does behind the gallery picker or with the app
// in the background. Only this much of the gap counts toward the wait, since nothing was seen while the frames were stopped,
// but a slow device whose every frame takes longer still reaches the end of the wait.
const MAX_FRAME_GAP_MS = 500;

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
    /** No receipt in view */
    POINT_AT_RECEIPT: 'pointAtReceipt',

    /** A receipt with a corner off screen, usually because it is too close */
    MOVE_BACK: 'moveBack',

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

    /** When the readings stopped matching the shown hint, null while they still match it */
    divergedSince: number | null;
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

    /** Whether the outline skipped this shape as unlikely, as happens for a few detections when a corner leaves the screen */
    isShapeSkipped?: boolean;
};

type ReceiptPresence = {
    /**
     * When the detector last found a receipt, or when the stretch without one began, moved on by any time the camera was
     * paused. Null until the first detection after a reset
     */
    lastSeenAt: number | null;

    /** Whether no receipt has been found for RECEIPT_OUT_OF_VIEW_MS */
    isOutOfView: boolean;

    /** When the latest detection ran, null until the first detection after a reset */
    checkedAt: number | null;
};

const INITIAL_RECEIPT_PRESENCE: ReceiptPresence = {lastSeenAt: null, isOutOfView: false, checkedAt: null};

const IDLE_AUTO_CAPTURE_GATE: AutoCaptureGate = {phase: AUTO_CAPTURE_PHASE.IDLE, guidance: AUTO_CAPTURE_GUIDANCE.POINT_AT_RECEIPT, anchor: null, steadySince: 0};

const INITIAL_AUTO_CAPTURE_GUIDANCE_STATE: AutoCaptureGuidanceState = {
    shown: null,
    candidate: null,
    candidateSince: 0,
    divergedSince: null,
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

/** Whether any part of the quad's bounding box is inside the area, so the user can see at least some of the shape */
function doesQuadOverlapArea(corners: DocumentQuad, area: PreviewArea): boolean {
    'worklet';

    let left = Infinity;
    let top = Infinity;
    let right = -Infinity;
    let bottom = -Infinity;
    for (const corner of corners) {
        left = Math.min(left, corner.x);
        top = Math.min(top, corner.y);
        right = Math.max(right, corner.x);
        bottom = Math.max(bottom, corner.y);
    }
    return right > area.x && left < area.x + area.width && bottom > area.y && top < area.y + area.height;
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

    if (!sample || sample.viewCorners.length !== 4 || sample.visibleArea.width <= 0 || sample.visibleArea.height <= 0) {
        return IDLE_AUTO_CAPTURE_GATE;
    }
    if (!areCornersOnScreen(sample.viewCorners, sample.visibleArea)) {
        // A shape wholly in the part of the camera frame that the preview's container cuts off is one the user can't see,
        // so asking them to move back from it would make no sense.
        const isPartlyVisible = doesQuadOverlapArea(sample.viewCorners, sample.visibleArea);
        return isPartlyVisible ? {...IDLE_AUTO_CAPTURE_GATE, guidance: AUTO_CAPTURE_GUIDANCE.MOVE_BACK} : IDLE_AUTO_CAPTURE_GATE;
    }
    // A skipped shape is too unlikely to take a photo of, but it is still a receipt in view, so the gate keeps its last
    // reading instead of asking the user to find one. After a miss that reading is Point, so a receipt that comes into view
    // as an unlikely shape keeps the Point hint until a likely shape is found.
    if (sample.isShapeSkipped) {
        return {...IDLE_AUTO_CAPTURE_GATE, guidance: gate.guidance};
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

/**
 * Moves the shown hint on by one detection. A new hint replaces the shown one once it has held for GUIDANCE_SETTLE_MS, or,
 * when a hint is already shown, once no reading has matched the shown one for that long. Without the second rule, a receipt
 * near the size limit, read as too small and fine in turn, would leave an old hint such as pointing at a receipt on screen.
 */
function getNextAutoCaptureGuidanceState(state: AutoCaptureGuidanceState, guidance: AutoCaptureGuidance, detectedAt: number): AutoCaptureGuidanceState {
    'worklet';

    if (guidance === state.shown) {
        return state.candidate === guidance && state.divergedSince === null ? state : {shown: guidance, candidate: guidance, candidateSince: detectedAt, divergedSince: null};
    }
    const isNewCandidate = guidance !== state.candidate;
    const candidateSince = isNewCandidate ? detectedAt : state.candidateSince;
    const divergedSince = state.divergedSince ?? detectedAt;
    const hasCandidateHeld = detectedAt - candidateSince >= GUIDANCE_SETTLE_MS;
    const hasShownHintLapsed = state.shown !== null && detectedAt - divergedSince >= GUIDANCE_SETTLE_MS;
    if (hasCandidateHeld || hasShownHintLapsed) {
        return {shown: guidance, candidate: guidance, candidateSince, divergedSince: null};
    }
    // Nothing new to record, so the same object comes back and the frame thread writes nothing.
    if (!isNewCandidate && state.divergedSince !== null) {
        return state;
    }
    return {shown: state.shown, candidate: guidance, candidateSince, divergedSince};
}

/**
 * Moves the receipt's presence on by one detection. The caller counts any shape the user can see, even one the outline skipped
 * or one with a corner off screen, so only detections with no receipt in view for RECEIPT_OUT_OF_VIEW_MS count as the receipt
 * being gone.
 */
function getNextReceiptPresence(presence: ReceiptPresence, hasReceipt: boolean, detectedAt: number): ReceiptPresence {
    'worklet';

    if (hasReceipt || presence.lastSeenAt === null) {
        return {lastSeenAt: detectedAt, isOutOfView: false, checkedAt: detectedAt};
    }
    // Moving lastSeenAt on by the part of the gap that doesn't count leaves the paused time out of the wait.
    const pausedMs = presence.checkedAt === null ? 0 : Math.max(0, detectedAt - presence.checkedAt - MAX_FRAME_GAP_MS);
    const lastSeenAt = presence.lastSeenAt + pausedMs;
    return {lastSeenAt, isOutOfView: presence.isOutOfView || detectedAt - lastSeenAt >= RECEIPT_OUT_OF_VIEW_MS, checkedAt: detectedAt};
}

export {
    AUTO_CAPTURE_GUIDANCE,
    AUTO_CAPTURE_PHASE,
    IDLE_AUTO_CAPTURE_GATE,
    INITIAL_AUTO_CAPTURE_GUIDANCE_STATE,
    INITIAL_RECEIPT_PRESENCE,
    RECEIPT_OUT_OF_VIEW_MS,
    doesQuadOverlapArea,
    getNextAutoCaptureGate,
    getNextAutoCaptureGuidanceState,
    getNextReceiptPresence,
    getQuadArea,
    getQuadCentre,
    getVisiblePreviewArea,
};
export type {AutoCaptureGate, AutoCaptureGuidance, AutoCaptureGuidanceState, AutoCapturePhase, AutoCaptureSample, ReceiptPresence};
