import type {InsightsFilters} from '@pages/Insights/insightsFilters';

import CONST from '@src/CONST';
import type {Policy} from '@src/types/onyx';

const INSIGHTS_CONTROL_ANCHOR_ALIGNMENT = {
    horizontal: CONST.MODAL.ANCHOR_ORIGIN_HORIZONTAL.RIGHT,
    vertical: CONST.MODAL.ANCHOR_ORIGIN_VERTICAL.TOP,
} as const;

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

export type {InsightsControlProps, InsightsFilterControlsProps};
export default INSIGHTS_CONTROL_ANCHOR_ALIGNMENT;
