/** Works out the ranking table column after the count from the chart's secondary metric: its header and how each group's value is written. */
import {getAverageDuration} from '@components/Search/chartMetricValue';
import type {GroupedItem, SearchChartMetric} from '@components/Search/types';

import {useCurrencyListActions} from '@hooks/useCurrencyList';
import useLocalize from '@hooks/useLocalize';

import DateUtils from '@libs/DateUtils';

import CONST from '@src/CONST';

type RankingTableValueColumn = {
    title: string;
    formatValue: (item: GroupedItem) => string;
};

function useRankingTableValueColumn(secondaryMetric: SearchChartMetric): RankingTableValueColumn {
    const {translate, numberFormat} = useLocalize();
    const {convertToDisplayString} = useCurrencyListActions();

    if (secondaryMetric === CONST.SEARCH.CHART_METRIC.DURATION) {
        return {
            title: translate('insightsPage.handledBy.averageTimeColumn'),
            formatValue: (item) => {
                const averageDuration = getAverageDuration(item);
                // Floor the displayed value to a second so a real but tiny average never reads as zero, while the unit still comes from the true duration
                return averageDuration === undefined
                    ? CONST.INSIGHTS.NO_CHANGE_PLACEHOLDER
                    : DateUtils.formatDurationInHoursOrDays(Math.max(averageDuration, 1), averageDuration, translate, numberFormat);
            },
        };
    }

    return {
        title: translate('iou.amount'),
        formatValue: (item) => convertToDisplayString(item.total, item.currency),
    };
}

export default useRankingTableValueColumn;
