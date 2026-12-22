// Magnification is relative to the fitted receipt, not its original pixel dimensions.
const MIN_ZOOM = 1;
const MAX_ZOOM = 5;
const ZOOM_STEP = 0.25;
const CLICK_ZOOM = 2;

function clampZoom(scale: number) {
    return Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, scale));
}

export {MIN_ZOOM, MAX_ZOOM, ZOOM_STEP, CLICK_ZOOM, clampZoom};
