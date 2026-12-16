import type {BoundsObserver} from '@react-ng/bounds-observer';

/** Native BaseTooltip ignores the ref, so `_childNode` is unset and a popover anchor never matches a tooltip node. */
// eslint-disable-next-line @typescript-eslint/no-unused-vars
function isTooltipAnchorMatch(_tooltip: BoundsObserver | null, _popoverAnchor: unknown): boolean {
    return false;
}

export default isTooltipAnchorMatch;
