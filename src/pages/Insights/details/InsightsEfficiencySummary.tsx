/** Summary section of an Efficiency chart's Details panel: the period's time, its number of reports, and the item's average time. */
import type {SearchGroupBy} from '@components/Search/types';

import useLocalize from '@hooks/useLocalize';

import DateUtils from '@libs/DateUtils';

import CONST from '@src/CONST';
import type {InsightsDetailsSummary} from '@src/types/onyx';

import type {ValueOf} from 'type-fest';

import React from 'react';

import type {InsightsDetailsQuery} from './buildInsightsDetailsQuery';
import type {InsightsDetailsSectionState} from './insightsDetailsSectionState';

import InsightsSummary from './InsightsSummary';

const STAGE_TIME_LABEL_KEYS = {
    [CONST.SEARCH.WORKFLOW_STAGES.CREATED_SUBMITTED]: 'insightsPage.efficiencyDetails.timeToSubmit',
    [CONST.SEARCH.WORKFLOW_STAGES.SUBMITTED_APPROVED]: 'insightsPage.efficiencyDetails.timeToApprove',
    [CONST.SEARCH.WORKFLOW_STAGES.APPROVED_PAID]: 'insightsPage.efficiencyDetails.timeToPay',
} as const;

const COMPARISON_SUFFIX_KEYS = {
    above: 'insightsPage.efficiencyDetails.slowerThanAverage',
    below: 'insightsPage.efficiencyDetails.fasterThanAverage',
} as const;

type InsightsEfficiencySummaryProps = {
    query: InsightsDetailsQuery;

    /** The summary with the item's time in seconds as its total */
    summary: InsightsDetailsSummary | undefined;

    state: InsightsDetailsSectionState;

    /** The stage the time covers, or undefined for the whole processing time */
    workflowStage: ValueOf<typeof CONST.SEARCH.WORKFLOW_STAGES> | undefined;

    /** An approver's count is the approval steps they completed, not reports */
    itemGroupBy: SearchGroupBy | undefined;
};

function InsightsEfficiencySummary({query, summary, state, workflowStage, itemGroupBy}: InsightsEfficiencySummaryProps) {
    const {translate, numberFormat} = useLocalize();
    const label = translate(workflowStage ? STAGE_TIME_LABEL_KEYS[workflowStage] : 'insightsPage.efficiencyDetails.processingTime');

    const getContent = (loadedSummary: InsightsDetailsSummary) => {
        const countParams = {count: loadedSummary.count, formattedCount: numberFormat(loadedSummary.count)};
        const countLabel =
            itemGroupBy === CONST.SEARCH.GROUP_BY.APPROVER ? translate('insightsPage.efficiencyDetails.approvalCount', countParams) : translate('iou.reportCount', countParams);
        const time = loadedSummary.count > 0 ? DateUtils.formatHandlingTime(loadedSummary.total, translate, numberFormat) : CONST.INSIGHTS.NO_CHANGE_PLACEHOLDER;

        return (
            <>
                {!!workflowStage && <InsightsSummary.PeriodLabel query={query} />}
                <InsightsSummary.Total
                    label={label}
                    value={time}
                >
                    <InsightsSummary.Caption>{countLabel}</InsightsSummary.Caption>
                </InsightsSummary.Total>
                <InsightsSummary.Average
                    query={query}
                    summary={loadedSummary}
                    value={DateUtils.formatHandlingTime(loadedSummary.average ?? 0, translate, numberFormat)}
                    comparisonSuffixKeys={COMPARISON_SUFFIX_KEYS}
                />
            </>
        );
    };

    return (
        <InsightsSummary.Container>
            <InsightsSummary.Content
                query={query}
                state={state}
            >
                {!!summary && getContent(summary)}
            </InsightsSummary.Content>
        </InsightsSummary.Container>
    );
}

export default InsightsEfficiencySummary;
