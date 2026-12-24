/**
 * Builds the rows of the Exclude panel: the items of a ranking chart that GetInsights returns for the dashboard's filters (capped server side, e.g. at 10),
 * and the excluded items it returns apart from them, ranked and valued the way the chart ranks them. Saved exclusions with no data for the filters are listed too, so they can still be removed. Excluded items open at the top.
 */
import formatChartCount from '@components/Charts/utils/formatChartCount';
import CHART_GROUP_BY_CONFIG, {getTagFilterValue} from '@components/Search/chartGroupByConfig';
import {getAverageDuration, hasChartedValue} from '@components/Search/chartMetricValue';
import useGroupedItems from '@components/Search/hooks/useGroupedItems';
import type {GroupedItem} from '@components/Search/types';
import type {ListItem} from '@components/SelectionList/types';

import {useCurrencyListActions} from '@hooks/useCurrencyList';
import useLocalize from '@hooks/useLocalize';
import useOnyx from '@hooks/useOnyx';
import {usePersonalDetailsByIDs} from '@hooks/usePersonalDetails';

import {getDecodedCategoryName, isCategoryMissing} from '@libs/CategoryUtils';
import DateUtils from '@libs/DateUtils';
import {getViolationDisplayName} from '@libs/SearchQueryUtils';
import moveInitialSelectionToTop from '@libs/SelectionListOrderUtils';

import type {InsightsChartSpec, InsightsRankedItems} from '@pages/Insights/dashboardSpecs';
import INSIGHTS_DASHBOARD_SPECS from '@pages/Insights/dashboardSpecs';
import {getExclusionItemKey} from '@pages/Insights/insightsExclusions';
import {buildChartSnapshotQueryJSON} from '@pages/Insights/insightsQueries';
import {countRankedRows, shouldListSlowestFirst} from '@pages/Insights/insightsSortOrders';
import useInsightsExclusions from '@pages/Insights/useInsightsExclusions';
import useInsightsFilters from '@pages/Insights/useInsightsFilters';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {InsightsDashboardID} from '@src/types/onyx';

type InsightsExcludeListItem = ListItem & {
    /** Key the item is excluded by */
    value: string;
};

/** A ranking chart that offers Exclude */
type InsightsExcludeChart = InsightsChartSpec & {rankedItems: InsightsRankedItems};

type UseInsightsExcludeItemsParams = {
    dashboardID: InsightsDashboardID;
    chart: InsightsExcludeChart;

    /** Keys of the items checked in the panel */
    selectedItemKeys: string[];

    /** Keys excluded when the panel opened, which stay at the top while the user checks and unchecks rows */
    initialSelectedItemKeys: string[];
};

/** Charts that rank people, whose rows show an avatar and whose keys are account IDs */
const PEOPLE_RANKED_ITEMS = new Set<InsightsRankedItems>([
    CONST.INSIGHTS.RANKED_ITEMS.SPENDERS,
    CONST.INSIGHTS.RANKED_ITEMS.SUBMITTERS,
    CONST.INSIGHTS.RANKED_ITEMS.APPROVERS,
    CONST.INSIGHTS.RANKED_ITEMS.PAYERS,
]);

function useInsightsExcludeItems({dashboardID, chart, selectedItemKeys, initialSelectedItemKeys}: UseInsightsExcludeItemsParams): InsightsExcludeListItem[] {
    const {translate, numberFormat} = useLocalize();
    const {convertToDisplayString} = useCurrencyListActions();
    const {filters} = useInsightsFilters(dashboardID);
    const savedExcludedItemKeys = useInsightsExclusions(chart.graphKey);
    const queryJSON = chart.groupBy ? buildChartSnapshotQueryJSON(dashboardID, chart, filters, undefined, savedExcludedItemKeys) : undefined;
    const [snapshot] = useOnyx(`${ONYXKEYS.COLLECTION.SNAPSHOT}${queryJSON?.hash}`);
    // Counted from the data alone, since passing the query to a function would stop React Compiler caching it
    const rankedRowCount = snapshot?.data ? countRankedRows(snapshot.data) : undefined;
    // Every item the snapshot holds, so an item can be excluded before it moves up, listed in the order the chart shows
    const listQueryJSON = queryJSON && {
        ...queryJSON,
        limit: undefined,
        sortOrder: shouldListSlowestFirst(chart, rankedRowCount) ? CONST.SEARCH.SORT_ORDER.DESC : queryJSON.sortOrder,
    };
    const rankedItems = useGroupedItems(snapshot && {...snapshot, data: {...snapshot.data, ...snapshot.excludedGroups}}, listQueryJSON);
    const isPeople = PEOPLE_RANKED_ITEMS.has(chart.rankedItems);
    const itemsWithData = (rankedItems ?? []).filter((item) => item.count > 0 && hasChartedValue(item, chart.metric));
    const keysWithData = new Set(itemsWithData.map(getExclusionItemKey));
    // Excluded items and those past the chart's limit are left out, so the unit matches the one the chart picks
    const savedExcludedKeys = new Set<string | undefined>(savedExcludedItemKeys);
    const chartedItems = itemsWithData.filter((item) => !savedExcludedKeys.has(getExclusionItemKey(item))).slice(0, chart.limit);
    // With every item excluded the chart plots nothing, so the unit comes from the whole list
    const unitItems = chartedItems.length > 0 ? chartedItems : itemsWithData;
    const maxDuration = Math.max(0, ...unitItems.map((item) => getAverageDuration(item) ?? 0));
    // An exclusion with no data stays listed after the user unchecks it, so it can be checked again before saving
    const excludedKeysWithoutData = [...new Set([...initialSelectedItemKeys, ...selectedItemKeys])].filter((key) => !keysWithData.has(key));
    const [personalDetails] = usePersonalDetailsByIDs(isPeople ? excludedKeysWithoutData.map(Number) : undefined);
    const countDimension = INSIGHTS_DASHBOARD_SPECS[dashboardID].countDimension ?? CONST.SEARCH.CHART_COUNT_DIMENSION.EXPENSE;
    const groupBy = chart.groupBy;

    const formatValue = (item: GroupedItem): string => {
        if (chart.metric === CONST.SEARCH.CHART_METRIC.COUNT) {
            return formatChartCount(item.count, countDimension, translate, numberFormat);
        }
        if (chart.metric === CONST.SEARCH.CHART_METRIC.DURATION) {
            return DateUtils.formatDurationInHoursOrDays(getAverageDuration(item) ?? 0, maxDuration, translate, numberFormat);
        }
        return convertToDisplayString(item.total ?? 0, item.currency);
    };

    const rowsWithData: InsightsExcludeListItem[] = itemsWithData.flatMap((item) => {
        const key = getExclusionItemKey(item);
        if (key === undefined || !groupBy) {
            return [];
        }
        const text = CHART_GROUP_BY_CONFIG[groupBy].getLabel(item);
        const avatar = 'avatar' in item && 'accountID' in item ? {source: item.avatar, accountID: item.accountID} : undefined;
        return [
            {
                keyForList: key,
                value: key,
                text,
                alternateText: formatValue(item),
                isSelected: selectedItemKeys.includes(key),
                icons: avatar ? [{source: avatar.source ?? '', type: CONST.ICON_TYPE_AVATAR, name: text, id: avatar.accountID}] : undefined,
            },
        ];
    });

    const rowsWithoutData: InsightsExcludeListItem[] = excludedKeysWithoutData.map((key) => {
        const member = isPeople ? personalDetails?.[Number(key)] : undefined;
        let text = key;
        if (isPeople) {
            text = member?.displayName ?? member?.login ?? key;
        } else if (chart.rankedItems === CONST.INSIGHTS.RANKED_ITEMS.CATEGORIES) {
            text = isCategoryMissing(key) ? CONST.SEARCH.CATEGORY_DEFAULT_VALUE : getDecodedCategoryName(key);
        } else if (chart.rankedItems === CONST.INSIGHTS.RANKED_ITEMS.MERCHANTS && !key) {
            text = translate('search.noMerchant');
        } else if (chart.rankedItems === CONST.INSIGHTS.RANKED_ITEMS.TAGS && getTagFilterValue(key) === CONST.SEARCH.TAG_EMPTY_VALUE) {
            text = translate('search.noTag');
        } else if (chart.rankedItems === CONST.INSIGHTS.RANKED_ITEMS.VIOLATION_TYPES) {
            text = getViolationDisplayName(key, translate);
        }
        return {
            keyForList: key,
            value: key,
            text,
            isSelected: selectedItemKeys.includes(key),
            icons: isPeople ? [{source: member?.avatar ?? '', type: CONST.ICON_TYPE_AVATAR, name: text, id: Number(key)}] : undefined,
        };
    });

    // Every list pins the excluded items, however short, so they're easy to find and remove
    return moveInitialSelectionToTop([...rowsWithData, ...rowsWithoutData], initialSelectedItemKeys, 0);
}

export default useInsightsExcludeItems;
export type {InsightsExcludeChart, InsightsExcludeListItem};
