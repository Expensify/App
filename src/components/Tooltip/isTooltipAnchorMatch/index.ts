import type {BoundsObserver} from '@react-ng/bounds-observer';

/** Native BaseTooltip ignores the ref, so `_childNode` is unset and a popover anchor never matches a tooltip node. */
const isTooltipAnchorMatch: (tooltip: BoundsObserver | null, popoverAnchor: unknown) => boolean = () => false;

export default isTooltipAnchorMatch;
