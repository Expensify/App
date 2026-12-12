/** Decides whether the four page filters sit away from their defaults, and which update puts them back. */
import type {InsightsFilters} from './insightsFilters';

type ResettableInsightsFilters = Pick<InsightsFilters, 'date' | 'policyIDs' | 'groupCurrency' | 'compare'>;

function isSameDate(first: InsightsFilters['date'], second: InsightsFilters['date']) {
    if ('preset' in first || 'preset' in second) {
        return 'preset' in first && 'preset' in second && first.preset === second.preset;
    }
    if ('on' in first || 'on' in second) {
        return 'on' in first && 'on' in second && first.on === second.on;
    }
    return first.from === second.from && first.to === second.to;
}

function isSamePolicyIDs(first: string[], second: string[]) {
    return first.length === second.length && first.every((policyID) => second.includes(policyID));
}

/** Only Date, Workspace, Group currency and Compare count. Group and tag level stay on the chart, so changing them never shows Reset. */
function doInsightsFiltersDifferFromDefault(filters: ResettableInsightsFilters, defaultFilters: ResettableInsightsFilters) {
    return (
        !isSameDate(filters.date, defaultFilters.date) ||
        !isSamePolicyIDs(filters.policyIDs, defaultFilters.policyIDs) ||
        filters.groupCurrency !== defaultFilters.groupCurrency ||
        filters.compare !== defaultFilters.compare
    );
}

/** Compare is written even when the default has none, because leaving the key out would keep a Compare the user set. */
function getInsightsFiltersResetUpdate(defaultFilters: ResettableInsightsFilters): ResettableInsightsFilters {
    return {
        date: defaultFilters.date,
        policyIDs: defaultFilters.policyIDs,
        groupCurrency: defaultFilters.groupCurrency,
        compare: defaultFilters.compare,
    };
}

export {doInsightsFiltersDifferFromDefault, getInsightsFiltersResetUpdate};
