/**
 * The content of a stacked card. On native the card's own accessibility and touch props already take the card behind out of
 * reach, so the content renders without a wrapper view.
 */
import type StackedCardContentProps from './types';

function StackedCardContent({children}: StackedCardContentProps) {
    return children;
}

export default StackedCardContent;
