import type {InsightsFilters} from '@pages/Insights/insightsFilters';

import CONST from '@src/CONST';
import type {Policy} from '@src/types/onyx';
import type AnchorAlignment from '@src/types/utils/AnchorAlignment';

const INSIGHTS_CONTROL_ANCHOR_ALIGNMENT = {
    horizontal: CONST.MODAL.ANCHOR_ORIGIN_HORIZONTAL.RIGHT,
    vertical: CONST.MODAL.ANCHOR_ORIGIN_VERTICAL.TOP,
} as const;

type InsightsControlPopoverProps = {
    /** Which corner of the button the popover is anchored to. Left-aligned when absent, like the Reports filter chips; controls on the right edge of the page pass a right alignment */
    popoverAnchorAlignment?: AnchorAlignment;
};

type InsightsControlProps<T> = {
    value: T;
    onChange: (value: T) => void;
};

type InsightsFilterControlsProps = {
    /** Page-level filters every chart on the dashboard is narrowed by */
    filters: InsightsFilters;

    /** Filters the dashboard starts from, which Reset returns to */
    defaultFilters: InsightsFilters;

    onChange: (update: Partial<InsightsFilters>) => void;

    /** Limits the Workspace list to the workspaces the dashboard reports on, or lists every workspace when absent */
    isPolicyAvailable?: (policy: Policy) => boolean;
};

export type {InsightsControlPopoverProps, InsightsControlProps, InsightsFilterControlsProps};
export default INSIGHTS_CONTROL_ANCHOR_ALIGNMENT;
