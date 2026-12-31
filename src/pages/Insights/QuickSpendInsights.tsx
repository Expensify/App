/** Renders Spend's eligible tiles and keeps their comparisons tied to the dashboard's data. */
import Icon from '@components/Icon';
import Text from '@components/Text';
import TextLink from '@components/TextLink';
import Tooltip from '@components/Tooltip';

import {useCurrencyListActions} from '@hooks/useCurrencyList';
import {useMemoizedLazyExpensifyIcons} from '@hooks/useLazyAsset';
import useLocalize from '@hooks/useLocalize';
import useOnyx from '@hooks/useOnyx';
import useResponsiveLayout from '@hooks/useResponsiveLayout';
import useStyleUtils from '@hooks/useStyleUtils';
import useTheme from '@hooks/useTheme';
import useThemeStyles from '@hooks/useThemeStyles';

import {isBillableEnabledOnPolicy} from '@libs/MoneyRequestReportUtils';
import Navigation from '@libs/Navigation/Navigation';

import colors from '@styles/theme/colors';
import variables from '@styles/variables';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import ROUTES from '@src/ROUTES';
import type QuickSpendData from '@src/types/onyx/QuickSpendInsights';
import type ChildrenProps from '@src/types/utils/ChildrenProps';

import {format, parseISO} from 'date-fns';
import React from 'react';
import {StyleSheet, View} from 'react-native';
import Svg, {Line, Rect} from 'react-native-svg';

import type {QuickSpendTile} from './getQuickSpendInsightTiles';
import type {InsightsFilters} from './insightsFilters';

import InsightsChartNote from './charts/InsightsChartNote';
import {getPoliciesInScope} from './dashboardSpecs';
import {MIN_AVERAGE_PERIOD_COUNT} from './details/getInsightsAverageComparison';
import getQuickSpendInsightTiles, {getCardShare, getCardSpend, getSpendShare, getTravelSpend} from './getQuickSpendInsightTiles';
import {buildExcludedCardSpendQuery} from './insightsQueries';

const MIN_EXCLUDED_SHARE = 0.05;
const BAR_HEIGHT = 12;
const TREND_HEIGHT = 52;
const TREND_WIDTH = 120;
const SEGMENT_COLORS = [colors.green400, colors.ice400, colors.blue400, colors.pink400];
const compositionStyles = StyleSheet.create({
    bar: {height: BAR_HEIGHT},
    swatch: {width: 8, height: 8, borderRadius: 4},
});

type Segment = {id?: string; label: string; amount: number; color: string};

type QuickSpendInsightsProps = {
    data: QuickSpendData;
    filters: InsightsFilters;
};

type InsightTileProps = ChildrenProps & {
    title: string;
    headline: string;
    annotation: React.ReactNode;
};

function InsightTile({title, headline, annotation, children}: InsightTileProps) {
    const styles = useThemeStyles();
    return (
        <View style={[styles.flex1, styles.mnw0, styles.highlightBG, styles.borderRadiusComponentLarge, styles.p5, styles.gap1]}>
            <Text variant="labelStrong">{title}</Text>
            <View style={[styles.flexRow, styles.flexWrap, styles.alignItemsBaseline, styles.gap2]}>
                <Text variant="h2">{headline}</Text>
                {annotation}
            </View>
            {children}
        </View>
    );
}

function InsightTileChange({current, previous}: {current: number; previous: number}) {
    const styles = useThemeStyles();
    const StyleUtils = useStyleUtils();
    const {translate, numberFormat} = useLocalize();
    const icons = useMemoizedLazyExpensifyIcons(['ArrowUpLong', 'ArrowDownLong']);
    if (!previous) {
        return null;
    }
    const difference = current - previous;
    const change = Math.abs(difference / previous);
    if (Math.round(change * 100) === 0) {
        return null;
    }
    const isIncrease = difference > 0;
    const label = numberFormat(change, {style: 'percent', maximumFractionDigits: 0});
    return (
        <View
            accessible
            role="group"
            accessibilityLabel={translate(isIncrease ? 'insightsPage.compare.increase' : 'insightsPage.compare.decrease', label)}
            style={[styles.flexRow, styles.alignItemsCenter, styles.gap1]}
        >
            <Icon
                src={isIncrease ? icons.ArrowUpLong : icons.ArrowDownLong}
                fill={StyleUtils.getSpendChangeIconColor(isIncrease)}
                width={variables.iconSizeXXSmall}
                height={variables.iconSizeXXSmall}
            />
            <Text
                variant="label"
                color={StyleUtils.getSpendChangeTextColor(isIncrease)}
                aria-hidden
            >
                {label}
            </Text>
        </View>
    );
}

function Composition({segments, currency, children}: ChildrenProps & {segments: Segment[]; currency: string}) {
    const styles = useThemeStyles();
    const StyleUtils = useStyleUtils();
    const {convertToDisplayString} = useCurrencyListActions();
    const visibleSegments = segments.filter(({amount}) => amount !== 0);
    return (
        <View style={[styles.mtAuto, styles.pt4, styles.gap2]}>
            {visibleSegments.length > 0 && visibleSegments.every(({amount}) => amount > 0) && (
                <View
                    style={[styles.flexRow, styles.gap1, compositionStyles.bar]}
                    accessible
                    role="img"
                    accessibilityLabel={visibleSegments.map(({label, amount}) => `${label}: ${convertToDisplayString(amount, currency)}`).join(', ')}
                >
                    {visibleSegments.map(({id, label, amount, color}) => (
                        <View
                            key={id ?? label}
                            style={[styles.br2, StyleUtils.getBackgroundColorStyle(color), {flex: amount}]}
                        />
                    ))}
                </View>
            )}
            {children}
        </View>
    );
}

function CompositionKey({segments, currency}: {segments: Segment[]; currency: string}) {
    const styles = useThemeStyles();
    const StyleUtils = useStyleUtils();
    const {convertToDisplayString} = useCurrencyListActions();
    const shouldShowAmounts = segments.some(({amount}) => amount < 0) || segments.every(({amount}) => amount === 0);
    return (
        <View style={[styles.flexRow, styles.flexWrap, styles.gap2]}>
            {segments.map(({id, label, amount, color}) => (
                <View
                    key={id ?? label}
                    style={[styles.flexRow, styles.alignItemsCenter, styles.gap1, styles.flexShrink1, styles.mnw0]}
                >
                    <View style={[compositionStyles.swatch, StyleUtils.getBackgroundColorStyle(color)]} />
                    <View style={[styles.flexShrink1, styles.mnw0]}>
                        <Tooltip text={label}>
                            <Text
                                variant="label"
                                style={styles.textSupporting}
                                numberOfLines={1}
                            >
                                {label}
                            </Text>
                        </Tooltip>
                    </View>
                    {shouldShowAmounts && (
                        <Text
                            variant="label"
                            style={[styles.textSupporting, styles.flexShrink0]}
                        >
                            {convertToDisplayString(amount, currency)}
                        </Text>
                    )}
                </View>
            ))}
        </View>
    );
}

function DistanceTrend({data, average}: {data: QuickSpendData; average: number | undefined}) {
    const styles = useThemeStyles();
    const theme = useTheme();
    const {dateFnsLocale} = useLocalize();
    const {convertToDisplayString} = useCurrencyListActions();
    const buckets = Array.from({length: data.bucketCount}, (_, bucket) => ({bucket, amount: data.distanceBuckets[bucket] ?? 0}));
    const amounts = buckets.map(({amount}) => amount);
    const minValue = Math.min(0, average ?? 0, ...amounts);
    const maxValue = Math.max(0, average ?? 0, ...amounts);
    const valueRange = maxValue - minValue || 1;
    const getY = (value: number) => ((maxValue - value) / valueRange) * TREND_HEIGHT;
    const zeroY = getY(0);
    const barSlot = TREND_WIDTH / data.bucketCount;
    const barWidth = barSlot * 0.62;
    const datePattern = data.daysPerBucket === null ? 'MMM' : 'PP';
    const start = format(parseISO(data.start), datePattern, {locale: dateFnsLocale});
    const end = format(parseISO(data.end), datePattern, {locale: dateFnsLocale});
    return (
        <View style={[styles.mtAuto, styles.pt4, styles.gap2]}>
            <Svg
                width="100%"
                height={TREND_HEIGHT}
                viewBox={`0 0 ${TREND_WIDTH} ${TREND_HEIGHT}`}
                preserveAspectRatio="none"
                accessible
                role="img"
                accessibilityLabel={amounts.map((amount) => convertToDisplayString(amount, data.currency)).join(', ')}
            >
                {buckets.map(({bucket, amount}) => {
                    const y = getY(amount);
                    return (
                        <Rect
                            key={bucket}
                            transform={[{translateX: bucket * barSlot + (barSlot - barWidth) / 2}, {translateY: Math.min(y, zeroY)}]}
                            width={barWidth}
                            height={Math.abs(y - zeroY)}
                            fill={colors.ice600}
                            rx={2}
                        />
                    );
                })}
                {average !== undefined && (
                    <Line
                        x1={0}
                        x2={TREND_WIDTH}
                        y1={getY(average)}
                        y2={getY(average)}
                        stroke={theme.textSupporting}
                        strokeDasharray="3 2"
                    />
                )}
            </Svg>
            <Text
                variant="label"
                style={styles.textSupporting}
            >
                {data.start === data.end ? start : `${start} – ${end}`}
            </Text>
        </View>
    );
}

function QuickSpendInsights({data, filters}: QuickSpendInsightsProps) {
    const styles = useThemeStyles();
    const theme = useTheme();
    const {shouldUseNarrowLayout} = useResponsiveLayout();
    const {translate, numberFormat} = useLocalize();
    const {convertToDisplayString} = useCurrencyListActions();
    const [policyInfo] = useOnyx(ONYXKEYS.COLLECTION.POLICY, {
        selector: (policies) => {
            const inScope = filters.policyIDs.length > 0 ? filters.policyIDs.map((id) => policies?.[`${ONYXKEYS.COLLECTION.POLICY}${id}`]) : getPoliciesInScope(policies, filters.policyIDs);
            return {
                isBillableEnabled: inScope.some(isBillableEnabledOnPolicy),
                hasExpensifyCard: inScope.some((policy) => !!policy?.areExpensifyCardsEnabled),
                workspaceNames: data.workspaces.map(({key}) => policies?.[`${ONYXKEYS.COLLECTION.POLICY}${key}`]?.name),
            };
        },
    });
    const tiles = getQuickSpendInsightTiles(data, !!policyInfo?.isBillableEnabled);
    if (tiles.length === 0) {
        return null;
    }

    const {currency, totals, historyMonths = 0, historyDays = 0, daysPerBucket} = data;
    const {current, previous, history} = totals;
    const formatAmount = (amount: number) => convertToDisplayString(Math.round(amount), currency);
    const formatShare = (share: number) => numberFormat(share, {style: 'percent', maximumFractionDigits: 0});
    const getShareText = (amount: number) => {
        const share = getSpendShare(amount, current.total);
        return share === undefined ? '' : translate('insightsPage.quickSpend.ofAllSpend', formatShare(share));
    };
    const canShowAverage = filters.compare === CONST.SEARCH.COMPARE.AVERAGE && historyMonths >= MIN_AVERAGE_PERIOD_COUNT;
    const distanceAverageDivisor = daysPerBucket === null ? historyMonths : historyDays / daysPerBucket;
    const distanceAverage = canShowAverage && history && distanceAverageDivisor > 0 ? history.distance / distanceAverageDivisor : undefined;

    const renderAmountChange = (amount: number, previousAmount: number, historyAmount: number | undefined) => {
        if (filters.compare === CONST.SEARCH.COMPARE.PREVIOUS_PERIOD) {
            return (
                <InsightTileChange
                    current={amount}
                    previous={previousAmount}
                />
            );
        }
        if (!canShowAverage || historyAmount === undefined) {
            return null;
        }
        return (
            <Text
                variant="label"
                style={styles.textSupporting}
            >
                {translate('insightsPage.quickSpend.averageMonth', formatAmount(historyAmount / historyMonths))}
            </Text>
        );
    };
    const renderComposition = (segments: Segment[]) => (
        <Composition
            segments={segments}
            currency={currency}
        >
            <CompositionKey
                segments={segments}
                currency={currency}
            />
        </Composition>
    );
    const renderSupportingText = (text: string) => (
        <Text
            variant="label"
            style={styles.textSupporting}
        >
            {text}
        </Text>
    );
    const getRankedSegments = (groups: Segment[], startingAmount: number, remainderLabel: string): Segment[] => {
        const remainder = startingAmount - groups.reduce((total, {amount}) => total + amount, 0);
        return remainder === 0 ? groups : [...groups, {label: remainderLabel, amount: remainder, color: theme.border}];
    };

    const renderTile = (tile: QuickSpendTile) => {
        const title = translate(`insightsPage.quickSpend.${tile}`);
        switch (tile) {
            case 'card': {
                const cardShare = getCardShare(current) ?? 0;
                const previousShare = getCardShare(previous);
                const change = filters.compare === CONST.SEARCH.COMPARE.PREVIOUS_PERIOD && previousShare !== undefined ? (cardShare - previousShare) * 100 : 0;
                const displayedChange = Math.sign(change) * Math.round(Math.abs(change));
                const average = canShowAverage ? (data.averageCardShare ?? null) : null;
                let annotation: string | undefined;
                if (displayedChange !== 0) {
                    annotation = translate('insightsPage.quickSpend.percentagePoints', numberFormat(displayedChange, {signDisplay: 'exceptZero'}));
                } else if (average !== null) {
                    annotation = translate('insightsPage.quickSpend.averageMonth', formatShare(average));
                }
                const segments = [
                    {label: translate('workspace.moreFeatures.expensifyCard.title'), amount: current.expensifyCard, color: colors.green400},
                    {
                        label:
                            current.expensifyCard !== 0 || policyInfo?.hasExpensifyCard
                                ? translate('insightsPage.quickSpend.otherCompanyCards')
                                : translate('workspace.moreFeatures.companyCards.title'),
                        amount: current.otherCard,
                        color: colors.ice400,
                    },
                    {label: translate('search.filters.reimbursable'), amount: current.reimbursable, color: colors.tangerine400},
                ].filter(({amount}) => amount !== 0);
                const shouldDiscloseExcluded = current.excluded >= MIN_EXCLUDED_SHARE * (getCardSpend(current) + current.reimbursable);
                const openExcludedSpend = () => {
                    Navigation.navigate(ROUTES.SEARCH_ROOT.getRoute({query: buildExcludedCardSpendQuery(filters, data.start, data.end, currency)}));
                };
                return (
                    <InsightTile
                        key={tile}
                        title={title}
                        headline={formatShare(cardShare)}
                        annotation={annotation && renderSupportingText(annotation)}
                    >
                        {renderSupportingText(translate('insightsPage.quickSpend.cardShare'))}
                        <Composition
                            segments={segments}
                            currency={currency}
                        >
                            {shouldDiscloseExcluded ? (
                                <InsightsChartNote>
                                    {translate('insightsPage.quickSpend.excluded', formatAmount(current.excluded))}{' '}
                                    <TextLink
                                        variant="label"
                                        onPress={openExcludedSpend}
                                        sentryLabel={CONST.SENTRY_LABEL.INSIGHTS.EXCLUDED_CARD_SPEND_VIEW}
                                    >
                                        {translate('common.view')}
                                    </TextLink>
                                </InsightsChartNote>
                            ) : (
                                <CompositionKey
                                    segments={segments}
                                    currency={currency}
                                />
                            )}
                        </Composition>
                    </InsightTile>
                );
            }
            case 'distance': {
                const displayedMiles = Math.round(current.miles);
                const miles = translate('insightsPage.quickSpend.miles', {count: displayedMiles, formattedCount: numberFormat(displayedMiles)});
                const kilometers = translate('insightsPage.quickSpend.kilometers', numberFormat(current.kilometers, {maximumFractionDigits: 0}));
                let distance = current.kilometers ? kilometers : miles;
                if (current.miles && current.kilometers) {
                    const [first, second] = current.miles >= current.kilometers ? [miles, kilometers] : [kilometers, miles];
                    distance = translate('insightsPage.quickSpend.distanceAnd', first, second);
                }
                let annotation = renderAmountChange(current.distance, previous.distance, history?.distance);
                if (distanceAverage !== undefined) {
                    const amount = formatAmount(distanceAverage);
                    const averageLabel =
                        daysPerBucket === null
                            ? translate('insightsPage.quickSpend.averageMonth', amount)
                            : translate('insightsPage.quickSpend.averageDays', {count: daysPerBucket, amount, formattedCount: numberFormat(daysPerBucket, {maximumFractionDigits: 1})});
                    annotation = renderSupportingText(averageLabel);
                }
                return (
                    <InsightTile
                        key={tile}
                        title={title}
                        headline={formatAmount(current.distance)}
                        annotation={annotation}
                    >
                        {renderSupportingText(
                            translate('insightsPage.quickSpend.members', {count: current.distanceMembers, formattedCount: numberFormat(current.distanceMembers), distance}),
                        )}
                        <DistanceTrend
                            data={data}
                            average={distanceAverage}
                        />
                    </InsightTile>
                );
            }
            case 'billable':
                return (
                    <InsightTile
                        key={tile}
                        title={title}
                        headline={formatAmount(current.billable)}
                        annotation={renderAmountChange(current.billable, previous.billable, history?.billable)}
                    >
                        {renderSupportingText(getShareText(current.billable))}
                        {renderComposition([
                            {label: translate('search.filters.billable'), amount: current.billable, color: colors.ice400},
                            {label: translate('insightsPage.quickSpend.notBillable'), amount: current.total - current.billable, color: theme.border},
                        ])}
                    </InsightTile>
                );
            case 'travel': {
                const travel = getTravelSpend(current);
                const segments = [
                    {label: translate('search.filters.travelType.flight'), amount: current.flight, color: colors.ice400},
                    {label: translate('search.filters.travelType.hotel'), amount: current.hotel, color: colors.green400},
                    {label: translate('search.filters.travelType.car'), amount: current.car, color: colors.blue400},
                    {label: translate('search.filters.travelType.train'), amount: current.train, color: colors.pink400},
                ].filter(({amount}) => amount !== 0);
                return (
                    <InsightTile
                        key={tile}
                        title={title}
                        headline={formatAmount(travel)}
                        annotation={renderAmountChange(travel, getTravelSpend(previous), history && getTravelSpend(history))}
                    >
                        {renderSupportingText(getShareText(travel))}
                        {renderComposition(segments)}
                    </InsightTile>
                );
            }
            case 'currency': {
                const share = getSpendShare(current.foreign, current.total);
                const currencyCount = {count: data.currencyCount, formattedCount: numberFormat(data.currencyCount)};
                const segments = getRankedSegments(
                    data.currencies.map(({key, total}, index) => ({label: key, amount: total, color: SEGMENT_COLORS[index + 1] ?? theme.border})),
                    current.foreign,
                    translate('common.other'),
                );
                return (
                    <InsightTile
                        key={tile}
                        title={title}
                        headline={formatAmount(current.foreign)}
                        annotation={renderAmountChange(current.foreign, previous.foreign, history?.foreign)}
                    >
                        {renderSupportingText(
                            share === undefined
                                ? translate('insightsPage.quickSpend.currencyCount', currencyCount)
                                : translate('insightsPage.quickSpend.currencies', {...currencyCount, share: formatShare(share)}),
                        )}
                        {renderComposition([{label: currency, amount: current.total - current.foreign, color: colors.green400}, ...segments])}
                    </InsightTile>
                );
            }
            case 'workspace': {
                const groups = data.workspaces.map(({key, total}, index) => ({
                    id: key,
                    label: policyInfo?.workspaceNames[index] ?? translate('workspace.common.workspace'),
                    amount: total,
                    color: SEGMENT_COLORS[index] ?? theme.border,
                }));
                const workspace = groups.at(0);
                if (!workspace) {
                    return null;
                }
                const share = getShareText(current.topWorkspace);
                return (
                    <InsightTile
                        key={tile}
                        title={title}
                        headline={formatAmount(current.topWorkspace)}
                        annotation={renderAmountChange(current.topWorkspace, previous.topWorkspace, history?.topWorkspace)}
                    >
                        <View style={[styles.flexRow, styles.alignItemsCenter]}>
                            <View style={[styles.flexShrink1, styles.mnw0]}>
                                <Tooltip text={workspace.label}>
                                    <Text
                                        variant="label"
                                        numberOfLines={1}
                                        style={styles.textSupporting}
                                    >
                                        {workspace.label}
                                    </Text>
                                </Tooltip>
                            </View>
                            {!!share && (
                                <Text
                                    variant="label"
                                    style={[styles.flexShrink0, styles.textSupporting]}
                                >{`, ${share}`}</Text>
                            )}
                        </View>
                        {renderComposition(getRankedSegments(groups, current.total, translate('insightsPage.quickSpend.everythingElse')))}
                    </InsightTile>
                );
            }
            case 'uncategorized': {
                const share = getShareText(current.uncategorized);
                const expenses = translate('iou.expenseCount', {count: current.uncategorizedCount, formattedCount: numberFormat(current.uncategorizedCount)});
                return (
                    <InsightTile
                        key={tile}
                        title={title}
                        headline={formatAmount(current.uncategorized)}
                        annotation={renderAmountChange(current.uncategorized, previous.uncategorized, history?.uncategorized)}
                    >
                        {renderSupportingText(share ? translate('insightsPage.quickSpend.uncategorizedShare', share, expenses) : expenses)}
                        {renderComposition([
                            {label: title, amount: current.uncategorized, color: colors.pink400},
                            {label: translate('insightsPage.quickSpend.categorized'), amount: current.total - current.uncategorized, color: theme.border},
                        ])}
                    </InsightTile>
                );
            }
            default:
                return null;
        }
    };

    return <View style={[shouldUseNarrowLayout ? styles.flexColumn : styles.flexRow, styles.gap5]}>{tiles.map(renderTile)}</View>;
}

export default QuickSpendInsights;
