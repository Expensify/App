import {fireEvent, render, screen} from '@testing-library/react-native';

import ComposeProviders from '@components/ComposeProviders';
import {LocaleContextProvider} from '@components/LocaleContextProvider';
import OnyxListItemProvider from '@components/OnyxListItemProvider';
import type {ChartPeriod} from '@components/Search/comparisonBuckets';

import Navigation from '@libs/Navigation/Navigation';

import InsightsBreakdown from '@pages/Insights/details/InsightsBreakdown';
import {INSIGHTS_DETAILS_SECTION_STATE} from '@pages/Insights/details/insightsDetailsSectionState';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import ROUTES from '@src/ROUTES';
import type {InsightsBreakdownGroupBy, InsightsDetailsBreakdown} from '@src/types/onyx';

import React from 'react';
import Onyx from 'react-native-onyx';

import {mergePersonalDetailsList} from '../utils/PersonalDetailsTestUtils';
import waitForBatchedUpdatesWithAct from '../utils/waitForBatchedUpdatesWithAct';

jest.mock('@libs/Navigation/Navigation', () => ({navigate: jest.fn()}));

const AS_OF_DATE = '2026-12-21';
const PERIOD = {start: '2026-10-01', end: '2026-10-31'};
const SUBMITTERS = [1, 2, 3, 4, 5, 6];

function renderBreakdown(breakdown: InsightsDetailsBreakdown, groupBy: InsightsBreakdownGroupBy, period?: ChartPeriod) {
    return render(
        <ComposeProviders components={[OnyxListItemProvider, LocaleContextProvider]}>
            <InsightsBreakdown
                breakdown={breakdown}
                groupBy={groupBy}
                state={INSIGHTS_DETAILS_SECTION_STATE.READY}
                asOfDate={AS_OF_DATE}
                period={period}
                periodGroupBy={period ? CONST.SEARCH.GROUP_BY.MONTH : undefined}
                violationStage={CONST.INSIGHTS.VIOLATION_STAGE.SUBMITTED}
            />
        </ComposeProviders>,
    );
}

describe('InsightsBreakdown', () => {
    beforeAll(() => Onyx.init({keys: ONYXKEYS}));
    beforeEach(async () => {
        jest.clearAllMocks();
        await Onyx.clear();
        await mergePersonalDetailsList(Object.fromEntries(SUBMITTERS.map((accountID) => [accountID, {accountID, displayName: `Submitter ${accountID}`}])));
    });

    it('lists the top five submitters and opens the pressed one in Violations by submitter', async () => {
        // Given a violation type's Breakdown with six submitters, most violations first, in a panel narrowed to October
        const breakdown: InsightsDetailsBreakdown = {
            groupBy: CONST.SEARCH.GROUP_BY.FROM,
            items: SUBMITTERS.map((accountID) => ({accountID, count: 10 - accountID, shareOfTotal: 10})),
        };

        // When the section renders
        renderBreakdown(breakdown, CONST.SEARCH.GROUP_BY.FROM, PERIOD);
        await waitForBatchedUpdatesWithAct();

        // Then it shows Top submitters with only the first five, since the panel's lists stop at five rows
        expect(screen.getByText('Top submitters')).toBeOnTheScreen();
        for (const accountID of SUBMITTERS.slice(0, 5)) {
            expect(screen.getByText(`Submitter ${accountID}`)).toBeOnTheScreen();
        }
        expect(screen.queryByText('Submitter 6')).not.toBeOnTheScreen();

        // When the first submitter is pressed
        fireEvent.press(screen.getByText('Submitter 1'));

        // Then their Violations by submitter panel opens for the same period
        expect(Navigation.navigate).toHaveBeenCalledWith(
            ROUTES.INSIGHTS_DETAILS.getRoute({
                dashboardID: CONST.INSIGHTS.DASHBOARD.COMPLIANCE,
                graphKey: CONST.INSIGHTS.GRAPH.VIOLATIONS_BY_SUBMITTER,
                itemKey: '1',
                periodStart: PERIOD.start,
                periodEnd: PERIOD.end,
                periodGroupBy: CONST.SEARCH.GROUP_BY.MONTH,
                asOfDate: AS_OF_DATE,
                violationStage: CONST.INSIGHTS.VIOLATION_STAGE.SUBMITTED,
            }),
        );
    });

    it('opens a pressed violation type in Top violations', async () => {
        // Given a member's Breakdown with one violation type, in a panel covering the whole Date range
        const breakdown: InsightsDetailsBreakdown = {
            groupBy: CONST.SEARCH.GROUP_BY.VIOLATION,
            items: [{violation: CONST.VIOLATIONS.RECEIPT_REQUIRED, count: 2, shareOfTotal: 100}],
        };
        renderBreakdown(breakdown, CONST.SEARCH.GROUP_BY.VIOLATION);
        await waitForBatchedUpdatesWithAct();

        // When the violation type is pressed
        fireEvent.press(screen.getByText('Receipt required'));

        // Then the violation's Top violations panel opens for the whole Date range too
        expect(Navigation.navigate).toHaveBeenCalledWith(
            ROUTES.INSIGHTS_DETAILS.getRoute({
                dashboardID: CONST.INSIGHTS.DASHBOARD.COMPLIANCE,
                graphKey: CONST.INSIGHTS.GRAPH.TOP_VIOLATIONS,
                itemKey: CONST.VIOLATIONS.RECEIPT_REQUIRED,
                asOfDate: AS_OF_DATE,
                violationStage: CONST.INSIGHTS.VIOLATION_STAGE.SUBMITTED,
            }),
        );
    });

    it('hides the section when the Breakdown has no rows', async () => {
        // Given a Breakdown that loaded with no items
        const breakdown: InsightsDetailsBreakdown = {groupBy: CONST.SEARCH.GROUP_BY.FROM, items: []};

        // When the section renders
        renderBreakdown(breakdown, CONST.SEARCH.GROUP_BY.FROM);
        await waitForBatchedUpdatesWithAct();

        // Then nothing is shown, not even the header
        expect(screen.queryByText('Top submitters')).not.toBeOnTheScreen();
    });
});
