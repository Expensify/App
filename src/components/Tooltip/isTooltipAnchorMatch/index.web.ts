import type {BoundsObserver} from '@react-ng/bounds-observer';

function isTooltipAnchorMatch(tooltip: BoundsObserver | null, popoverAnchor: unknown): boolean {
    // eslint-disable-next-line @typescript-eslint/dot-notation
    const childNode: unknown = tooltip?.['_childNode'];
    const tooltipNode = childNode instanceof Node ? childNode : null;

    if (!popoverAnchor || !tooltipNode) {
        return false;
    }

    return (popoverAnchor instanceof Node && tooltipNode.contains(popoverAnchor)) || tooltipNode === popoverAnchor;
}

export default isTooltipAnchorMatch;
