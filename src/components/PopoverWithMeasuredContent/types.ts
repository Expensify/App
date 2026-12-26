import type PopoverProps from '@components/Popover/types';

import type {AnchorDimensions, AnchorPosition} from '@styles/index';

import type AnchorAlignment from '@src/types/utils/AnchorAlignment';
import type {Dimensions} from '@src/types/utils/Layout';

type PopoverWithMeasuredContentProps = Omit<PopoverProps, 'anchorPosition'> & {
    /** The horizontal and vertical anchors points for the popover */
    anchorPosition: AnchorPosition;

    anchorAlignment?: AnchorAlignment;
    anchorDimensions?: AnchorDimensions;

    /** Size used to calculate the position. It does not resize the popover. When the width or height is 0, as by default, the content is measured instead. */
    popoverDimensions?: Dimensions;

    /** Whether we should change the vertical position if the popover's position is overflow */
    shouldSwitchPositionIfOverflow?: boolean;

    shouldMeasureAnchorPositionFromTop?: boolean;

    /** Whether to skip re-measurement when becoming visible (for components with static dimensions) */
    shouldSkipRemeasurement?: boolean;

    /** Gap (in px) to keep from the window edges when the popover is clamped inside the window */
    windowMargin?: number;
};

export default PopoverWithMeasuredContentProps;
