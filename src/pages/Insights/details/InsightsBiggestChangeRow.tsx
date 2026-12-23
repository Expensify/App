/** Row of Biggest changes: the item's icon, name and spend, violations or time in the period, with how much that changed from its own average. */
import UserAvatar from '@components/Avatar/UserAvatar';
import Icon from '@components/Icon';
import PressableWithFeedback from '@components/Pressable/PressableWithFeedback';
import type {ChartPeriod} from '@components/Search/comparisonBuckets';
import type {SearchGroupBy} from '@components/Search/types';
import Text from '@components/Text';
import TextWithTooltip from '@components/TextWithTooltip';

import {useMemoizedLazyExpensifyIcons} from '@hooks/useLazyAsset';
import useLocalize from '@hooks/useLocalize';
import {usePersonalDetail} from '@hooks/usePersonalDetails';
import useStyleUtils from '@hooks/useStyleUtils';
import useTheme from '@hooks/useTheme';
import useThemeStyles from '@hooks/useThemeStyles';

import Navigation from '@libs/Navigation/Navigation';

import type {InsightsViolationStage} from '@pages/Insights/dashboardSpecs';
import type {InsightsTimeGroupBy} from '@pages/Insights/insightsGroupByUtils';

import variables from '@styles/variables';

import CONST from '@src/CONST';
import ROUTES from '@src/ROUTES';
import type {InsightsDashboardID, InsightsDetailsBiggestChange} from '@src/types/onyx';

import React from 'react';
import {View} from 'react-native';

import type {InsightsBiggestChangesGroupByOption} from './getInsightsBiggestChangesGroupByOptions';

import formatBiggestChangePercentage from './formatBiggestChangePercentage';
import {getBiggestChangeItemKey, resolveInsightsDetailsItem} from './insightsDetailsItem';
import useInsightsDetailsValueFormat from './useInsightsDetailsValueFormat';

type InsightsBiggestChangeRowProps = {
    dashboardID: InsightsDashboardID;
    change: InsightsDetailsBiggestChange;
    groupByOption: InsightsBiggestChangesGroupByOption;

    /** How the chart a row opens groups its items, which names the row */
    itemGroupBy: SearchGroupBy;

    /** The stage's color in the chart, for a stage row */
    stageColor: string | undefined;
    asOfDate: string | undefined;
    period: ChartPeriod;
    periodGroupBy: InsightsTimeGroupBy;
    violationStage: InsightsViolationStage | undefined;
};

function InsightsBiggestChangeRow({dashboardID, change, groupByOption, itemGroupBy, stageColor, asOfDate, period, periodGroupBy, violationStage}: InsightsBiggestChangeRowProps) {
    const styles = useThemeStyles();
    const theme = useTheme();
    const StyleUtils = useStyleUtils();
    const {translate, preferredLocale, dateFnsLocale} = useLocalize();
    const {getChangeValue, formatValue, formatDifference} = useInsightsDetailsValueFormat(dashboardID, change.currency);
    const icons = useMemoizedLazyExpensifyIcons(['ArrowUpLong', 'ArrowDownLong', 'Folder', 'Basket']);

    const {graphKey} = groupByOption;

    // The item's name, and for a person the avatar
    const accountID = 'accountID' in change ? change.accountID : undefined;
    const [member] = usePersonalDetail(accountID);
    const itemKey = getBiggestChangeItemKey(change);
    const title = resolveInsightsDetailsItem({groupBy: itemGroupBy, itemKey, member, dateFnsLocale, translate})?.title;

    // How far the item's spend, violations or time in the period moved from its own average
    // A time no report finished has no change to show
    const value = getChangeValue(change);
    const difference = value === null ? 0 : value - change.average;
    const isIncrease = difference > 0;
    const amount = formatValue(value ?? 0, change.count);
    const differenceAmount = formatDifference(Math.abs(difference));
    const percentage = value === null ? undefined : formatBiggestChangePercentage(value, change.average, preferredLocale);
    let differenceLabel = value === null ? undefined : translate('insightsPage.compare.noChange');
    if (difference !== 0) {
        differenceLabel = translate(isIncrease ? 'insightsPage.compare.increase' : 'insightsPage.compare.decrease', differenceAmount);
    }

    // Opens the item's own panel for the same period
    const openItem = () => {
        Navigation.navigate(
            ROUTES.INSIGHTS_DETAILS.getRoute({
                dashboardID,
                graphKey,
                itemKey,
                periodStart: period.start,
                periodEnd: period.end,
                periodGroupBy,
                asOfDate,
                violationStage,
            }),
        );
    };

    return (
        <PressableWithFeedback
            onPress={openItem}
            accessibilityRole={CONST.ROLE.BUTTON}
            accessibilityLabel={[title, amount, differenceLabel, percentage].filter(Boolean).join(', ')}
            sentryLabel={CONST.SENTRY_LABEL.INSIGHTS.DETAILS_BIGGEST_CHANGE}
            style={[styles.flexRow, styles.alignItemsCenter, styles.gap3, styles.ph4, styles.pv3]}
            hoverStyle={styles.hoveredComponentBG}
        >
            {!!stageColor && <View style={[styles.pieChartLegendDot, StyleUtils.getBackgroundColorStyle(stageColor)]} />}
            {itemGroupBy !== CONST.SEARCH.GROUP_BY.VIOLATION && itemGroupBy !== CONST.SEARCH.GROUP_BY.WORKFLOW_STAGE && (
                <View
                    style={[
                        StyleUtils.getWidthAndHeightStyle(variables.insightsBiggestChangeIconFrameWidth, variables.insightsBiggestChangeIconFrameHeight),
                        styles.alignItemsCenter,
                        styles.justifyContentCenter,
                    ]}
                >
                    {accountID === undefined ? (
                        <Icon
                            src={itemGroupBy === CONST.SEARCH.GROUP_BY.MERCHANT ? icons.Basket : icons.Folder}
                            fill={theme.icon}
                            width={variables.iconSizeNormal}
                            height={variables.iconSizeNormal}
                        />
                    ) : (
                        <UserAvatar
                            size={CONST.AVATAR_SIZE.SMALL}
                            source={member?.avatar}
                            accountID={accountID}
                        />
                    )}
                </View>
            )}
            <View style={[styles.flex1, styles.mnw0, styles.gap1]}>
                <TextWithTooltip
                    text={title ?? ''}
                    numberOfLines={1}
                    shouldShowTooltip
                />
                <Text
                    variant="label"
                    style={styles.textSupporting}
                >
                    {amount}
                </Text>
            </View>
            {value !== null && (
                <View style={[styles.alignItemsEnd, styles.gap1]}>
                    <View style={[styles.flexRow, styles.alignItemsCenter, styles.gap1]}>
                        {difference !== 0 && (
                            <Icon
                                src={isIncrease ? icons.ArrowUpLong : icons.ArrowDownLong}
                                fill={StyleUtils.getSpendChangeIconColor(isIncrease)}
                                width={variables.iconSizeExtraSmall}
                                height={variables.iconSizeExtraSmall}
                            />
                        )}
                        <Text style={difference === 0 ? styles.textSupporting : StyleUtils.getColorStyle(StyleUtils.getSpendChangeTextColor(isIncrease))}>{differenceAmount}</Text>
                    </View>
                    {!!percentage && (
                        <Text
                            variant="label"
                            style={styles.textSupporting}
                        >
                            {percentage}
                        </Text>
                    )}
                </View>
            )}
        </PressableWithFeedback>
    );
}

export default InsightsBiggestChangeRow;
