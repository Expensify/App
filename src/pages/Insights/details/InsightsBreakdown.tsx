/** Breakdown section of a Compliance ranking chart's Details panel, listing who or what is behind the item's violations. */
import ChartOfflineState from '@components/Search/ChartOfflineState';

import useLocalize from '@hooks/useLocalize';
import useThemeStyles from '@hooks/useThemeStyles';

import type {InsightsViolationStage} from '@pages/Insights/dashboardSpecs';

import CONST from '@src/CONST';
import type {InsightsBreakdownGroupBy, InsightsDetailsBreakdown} from '@src/types/onyx';

import React from 'react';
import {View} from 'react-native';

import type {InsightsDetailsSectionState} from './insightsDetailsSectionState';

import InsightsBreakdownRow from './InsightsBreakdownRow';
import {getBreakdownItemKey} from './insightsDetailsItem';
import InsightsDetailsRowsSkeleton from './InsightsDetailsRowsSkeleton';
import InsightsDetailsSectionHeader from './InsightsDetailsSectionHeader';
import {INSIGHTS_DETAILS_SECTION_STATE} from './insightsDetailsSectionState';

type InsightsBreakdownProps = {
    breakdown: InsightsDetailsBreakdown | undefined;
    groupBy: InsightsBreakdownGroupBy;
    state: InsightsDetailsSectionState;
    asOfDate: string | undefined;
    violationStage: InsightsViolationStage | undefined;
};

function InsightsBreakdown({breakdown, groupBy, state, asOfDate, violationStage}: InsightsBreakdownProps) {
    const styles = useThemeStyles();
    const {translate} = useLocalize();
    const rows = breakdown?.items.slice(0, CONST.INSIGHTS.BREAKDOWN_LIMIT) ?? [];

    if (state === INSIGHTS_DETAILS_SECTION_STATE.READY && rows.length === 0) {
        return null;
    }

    return (
        <View style={[styles.highlightBG, styles.borderRadiusComponentLarge, styles.overflowHidden]}>
            <InsightsDetailsSectionHeader title={translate(groupBy === CONST.SEARCH.GROUP_BY.FROM ? 'insightsPage.topSubmitters' : 'insightsPage.topViolations')} />
            <View style={styles.borderTop}>
                {state === INSIGHTS_DETAILS_SECTION_STATE.OFFLINE && <ChartOfflineState />}
                {state === INSIGHTS_DETAILS_SECTION_STATE.LOADING && (
                    <InsightsDetailsRowsSkeleton
                        rowCount={CONST.INSIGHTS.BREAKDOWN_LIMIT}
                        hasChange={false}
                    />
                )}
                {state === INSIGHTS_DETAILS_SECTION_STATE.READY &&
                    rows.map((item, index) => (
                        <View
                            key={getBreakdownItemKey(item)}
                            style={index < rows.length - 1 && styles.borderBottom}
                        >
                            <InsightsBreakdownRow
                                item={item}
                                groupBy={groupBy}
                                asOfDate={asOfDate}
                                violationStage={violationStage}
                            />
                        </View>
                    ))}
            </View>
        </View>
    );
}

export default InsightsBreakdown;
