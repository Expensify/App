import {usePopoverState} from '@components/PopoverProvider';

import type {BoundsObserver} from '@react-ng/bounds-observer';

import React, {useMemo, useRef} from 'react';

import type {TooltipExtendedProps} from './types';

import BaseTooltip from './BaseTooltip';
import isTooltipAnchorMatch from './isTooltipAnchorMatch';

function PopoverAnchorTooltip({shouldRender = true, children, ...props}: TooltipExtendedProps) {
    const {isOpen, popoverAnchor} = usePopoverState();
    const tooltipRef = useRef<BoundsObserver>(null);

    const isPopoverRelatedToTooltipOpen = useMemo(() => {
        if (!isOpen) {
            return false;
        }

        return isTooltipAnchorMatch(tooltipRef.current, popoverAnchor);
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
