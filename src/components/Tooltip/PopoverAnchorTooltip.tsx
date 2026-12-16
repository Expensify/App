import {usePopoverState} from '@components/PopoverProvider';

import type {BoundsObserver} from '@react-ng/bounds-observer';

import React, {useMemo, useRef} from 'react';

import type {TooltipExtendedProps} from './types';

import BaseTooltip from './BaseTooltip';

function PopoverAnchorTooltip({shouldRender = true, children, ...props}: TooltipExtendedProps) {
    const {isOpen, popoverAnchor} = usePopoverState();
    const tooltipRef = useRef<BoundsObserver>(null);

    const isPopoverRelatedToTooltipOpen = useMemo(() => {
        // eslint-disable-next-line @typescript-eslint/dot-notation
        const childNode: unknown = tooltipRef.current?.['_childNode'];
        // Native leaves the tooltip ref unset, so check the child before evaluating the DOM Node constructor.
        const tooltipNode = typeof childNode === 'object' && childNode !== null && childNode instanceof Node ? childNode : null;

        if (isOpen && popoverAnchor && tooltipNode && ((popoverAnchor instanceof Node && tooltipNode.contains(popoverAnchor)) || tooltipNode === popoverAnchor)) {
            return true;
        }

        return false;
    }, [isOpen, popoverAnchor]);

    if (!shouldRender || isPopoverRelatedToTooltipOpen) {
        return children;
    }

    return (
        <BaseTooltip
            {...props}
            ref={tooltipRef}
        >
            {children}
        </BaseTooltip>
    );
}

export default PopoverAnchorTooltip;
