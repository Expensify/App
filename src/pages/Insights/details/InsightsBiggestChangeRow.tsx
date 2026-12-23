/** Row of Biggest changes: the item's icon, name and spend or violations in the period, with how much that changed from its own average. */
import UserAvatar from '@components/Avatar/UserAvatar';
import Icon from '@components/Icon';
import PressableWithFeedback from '@components/Pressable/PressableWithFeedback';
import type {ChartPeriod} from '@components/Search/comparisonBuckets';
import Text from '@components/Text';
import TextWithTooltip from '@components/TextWithTooltip';

import {useCurrencyListActions} from '@hooks/useCurrencyList';
import useLayoutSpacing from '@hooks/useLayoutSpacing';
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

type InsightsBiggestChangeRowProps = {
    dashboardID: InsightsDashboardID;
    change: InsightsDetailsBiggestChange;
    groupByOption: InsightsBiggestChangesGroupByOption;
    asOfDate: string | undefined;
    period: ChartPeriod;
    periodGroupBy: InsightsTimeGroupBy;
    violationStage: InsightsViolationStage | undefined;

    /** Reports the hover to the list, which hides the separators touching this row */
    onHoverIn: () => void;

    /** Clears the hover reported by onHoverIn */
    onHoverOut: () => void;
};

function InsightsBiggestChangeRow({dashboardID, change, groupByOption, asOfDate, period, periodGroupBy, violationStage, onHoverIn, onHoverOut}: InsightsBiggestChangeRowProps) {
    const styles = useThemeStyles();
    const {cardMenuItemBleed, cardMenuItemPadding} = useLayoutSpacing();
    const theme = useTheme();
    const StyleUtils = useStyleUtils();
    const {translate, numberFormat, preferredLocale, dateFnsLocale} = useLocalize();
    const {convertToDisplayString} = useCurrencyListActions();
    const icons = useMemoizedLazyExpensifyIcons(['ArrowUpLong', 'ArrowDownLong', 'Folder', 'Basket']);

    const {groupBy, graphKey} = groupByOption;

    // The item's name, and for a spender the avatar
    const accountID = 'accountID' in change ? change.accountID : undefined;
    const [member] = usePersonalDetail(accountID);
    const itemKey = getBiggestChangeItemKey(change);
    const title = resolveInsightsDetailsItem({groupBy, itemKey, member, dateFnsLocale, translate})?.title;

    const isCompliance = dashboardID === CONST.INSIGHTS.DASHBOARD.COMPLIANCE;
    // How far the item's spend or violations in the period moved from its own average
    const value = isCompliance ? change.count : (change.total ?? 0);
    const difference = value - change.average;
    const isIncrease = difference > 0;
    const amount = isCompliance ? translate('insightsPage.headline.violationCount', {count: value, formattedCount: numberFormat(value)}) : convertToDisplayString(value, change.currency);
    const differenceAmount = isCompliance ? numberFormat(Math.abs(difference), {maximumFractionDigits: 1}) : convertToDisplayString(Math.abs(difference), change.currency);
    const percentage = formatBiggestChangePercentage(value, change.average, preferredLocale);
    let differenceLabel = translate('insightsPage.compare.noChange');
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
            onHoverIn={onHoverIn}
            onHoverOut={onHoverOut}
            // The list pads the row like the section title, so the bleed lets the hover background stop short of the card edge while the content stays aligned with the title
            style={[styles.flexRow, styles.alignItemsCenter, styles.gap3, cardMenuItemBleed, cardMenuItemPadding, styles.br2, styles.pv3]}
            hoverStyle={styles.hoveredComponentBG}
        >
            {groupBy !== CONST.SEARCH.GROUP_BY.VIOLATION && (
                <View
                    style={[
                        StyleUtils.getWidthAndHeightStyle(variables.insightsBiggestChangeIconFrameWidth, variables.insightsBiggestChangeIconFrameHeight),
                        styles.alignItemsCenter,
                        styles.justifyContentCenter,
                    ]}
                >
                    {accountID === undefined ? (
                        <Icon
                            src={groupBy === CONST.SEARCH.GROUP_BY.MERCHANT ? icons.Basket : icons.Folder}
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
        </PressableWithFeedback>
    );
}

export default InsightsBiggestChangeRow;
