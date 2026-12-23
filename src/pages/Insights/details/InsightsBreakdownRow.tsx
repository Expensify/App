/** Row of Breakdown: a submitter or violation type behind the panel's item, with its violations and their share of the item's. */
import UserAvatar from '@components/Avatar/UserAvatar';
import type {ChartPeriod} from '@components/Search/comparisonBuckets';
import Text from '@components/Text';

import useLocalize from '@hooks/useLocalize';
import {usePersonalDetail} from '@hooks/usePersonalDetails';

import Navigation from '@libs/Navigation/Navigation';
import {formatPercentOfTotal} from '@libs/PercentageUtils';

import type {InsightsViolationStage} from '@pages/Insights/dashboardSpecs';
import type {InsightsTimeGroupBy} from '@pages/Insights/insightsGroupByUtils';

import CONST from '@src/CONST';
import ROUTES from '@src/ROUTES';
import type {InsightsBreakdownGroupBy, InsightsDetailsBreakdown} from '@src/types/onyx';

import React from 'react';

import {getBreakdownItemKey, resolveInsightsDetailsItem} from './insightsDetailsItem';
import InsightsDetailsRankedRow from './InsightsDetailsRankedRow';

// The panel each row opens
const GRAPH_KEYS = {
    [CONST.SEARCH.GROUP_BY.FROM]: CONST.INSIGHTS.GRAPH.VIOLATIONS_BY_SUBMITTER,
    [CONST.SEARCH.GROUP_BY.VIOLATION]: CONST.INSIGHTS.GRAPH.TOP_VIOLATIONS,
} as const satisfies Record<InsightsBreakdownGroupBy, string>;

type InsightsBreakdownRowProps = {
    item: InsightsDetailsBreakdown['items'][number];
    groupBy: InsightsBreakdownGroupBy;
    asOfDate: string | undefined;
    period: ChartPeriod | undefined;
    periodGroupBy: InsightsTimeGroupBy | undefined;
    violationStage: InsightsViolationStage | undefined;
};

function InsightsBreakdownRow({item, groupBy, asOfDate, period, periodGroupBy, violationStage}: InsightsBreakdownRowProps) {
    const {translate, numberFormat, preferredLocale, dateFnsLocale} = useLocalize();

    const accountID = 'accountID' in item ? item.accountID : undefined;
    const [member] = usePersonalDetail(accountID);
    const itemKey = getBreakdownItemKey(item);
    const title = resolveInsightsDetailsItem({groupBy, itemKey, member, dateFnsLocale, translate})?.title;
    const count = translate('insightsPage.headline.violationCount', {count: item.count, formattedCount: numberFormat(item.count)});
    const share = formatPercentOfTotal(item.shareOfTotal, item.count, preferredLocale);

    const openItem = () => {
        Navigation.navigate(
            ROUTES.INSIGHTS_DETAILS.getRoute({
                dashboardID: CONST.INSIGHTS.DASHBOARD.COMPLIANCE,
                graphKey: GRAPH_KEYS[groupBy],
                itemKey,
                periodStart: period?.start,
                periodEnd: period?.end,
                periodGroupBy,
                asOfDate,
                violationStage,
            }),
        );
    };

    return (
        <InsightsDetailsRankedRow.Container
            accessibilityLabel={[title, count, share].filter(Boolean).join(', ')}
            onPress={openItem}
            sentryLabel={CONST.SENTRY_LABEL.INSIGHTS.DETAILS_BREAKDOWN_ITEM}
        >
            {accountID !== undefined && (
                <InsightsDetailsRankedRow.Icon>
                    <UserAvatar
                        size={CONST.AVATAR_SIZE.SMALL}
                        source={member?.avatar}
                        accountID={accountID}
                    />
                </InsightsDetailsRankedRow.Icon>
            )}
            <InsightsDetailsRankedRow.Name
                title={title ?? ''}
                subtitle={count}
            />
            <Text>{share}</Text>
        </InsightsDetailsRankedRow.Container>
    );
}

export default InsightsBreakdownRow;
