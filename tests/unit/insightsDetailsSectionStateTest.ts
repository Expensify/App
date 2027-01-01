import type {InsightsDetailsSectionState} from '@pages/Insights/details/insightsDetailsSectionState';
import {getInsightsDetailsSectionStates, INSIGHTS_DETAILS_SECTION_STATE} from '@pages/Insights/details/insightsDetailsSectionState';

import CONST from '@src/CONST';
import type {InsightsBiggestChangesGroupBy, InsightsDetails} from '@src/types/onyx';

const SUMMARY = {total: 100, count: 1, shareOfTotal: 10, average: 50, averagePeriodCount: 4};
const SPEND_SECTIONS = [CONST.INSIGHTS.DETAILS_SECTION.SUMMARY, CONST.INSIGHTS.DETAILS_SECTION.BIGGEST_CHANGES, CONST.INSIGHTS.DETAILS_SECTION.TOP_EXPENSES];

function getStates(
    details: InsightsDetails | undefined,
    isOffline: boolean,
    biggestChangesGroupBy: InsightsBiggestChangesGroupBy,
    topExpensesState: InsightsDetailsSectionState = INSIGHTS_DETAILS_SECTION_STATE.READY,
) {
    return getInsightsDetailsSectionStates({details, isOffline, biggestChangesGroupBy, topExpensesState, shownSections: SPEND_SECTIONS});
}

describe('getInsightsDetailsSectionStates', () => {
    it('shows each section as ready only once its own data arrives', () => {
        // Given a panel cached with a Summary only, and Biggest changes fetched by category
        const details: InsightsDetails = {summary: SUMMARY, biggestChanges: {[CONST.SEARCH.GROUP_BY.CATEGORY]: []}};

        // When the states are resolved for categories, then for merchants
        const byCategory = getStates(details, false, CONST.SEARCH.GROUP_BY.CATEGORY);
        const byMerchant = getStates(details, false, CONST.SEARCH.GROUP_BY.MERCHANT);

        // Then the Summary is ready, Recent history still loads since a cached Summary doesn't mean it was fetched,
        // and Biggest changes is ready only for the grouping that came back, even when its list is empty
        expect(byCategory).toEqual({
            summary: INSIGHTS_DETAILS_SECTION_STATE.READY,
            recentHistory: INSIGHTS_DETAILS_SECTION_STATE.LOADING,
            biggestChanges: INSIGHTS_DETAILS_SECTION_STATE.READY,
            topExpenses: INSIGHTS_DETAILS_SECTION_STATE.READY,
            breakdown: INSIGHTS_DETAILS_SECTION_STATE.LOADING,
            isEverySectionOffline: false,
        });
        expect(byMerchant.biggestChanges).toBe(INSIGHTS_DETAILS_SECTION_STATE.LOADING);
    });

    it('keeps loaded sections when offline and shows the offline state for the rest', () => {
        // Given a panel cached with a Summary only
        const details: InsightsDetails = {summary: SUMMARY};

        // When the device is offline
        const states = getStates(details, true, CONST.SEARCH.GROUP_BY.CATEGORY);

        // Then the Summary is ready, while the sections without data are offline
        expect(states).toEqual({
            summary: INSIGHTS_DETAILS_SECTION_STATE.READY,
            recentHistory: INSIGHTS_DETAILS_SECTION_STATE.OFFLINE,
            biggestChanges: INSIGHTS_DETAILS_SECTION_STATE.OFFLINE,
            topExpenses: INSIGHTS_DETAILS_SECTION_STATE.READY,
            breakdown: INSIGHTS_DETAILS_SECTION_STATE.OFFLINE,
            isEverySectionOffline: false,
        });
    });

    it('shows an error only in Biggest changes when its own request failed', () => {
        // Given a loaded panel whose request for another grouping got no response
        const details: InsightsDetails = {
            summary: SUMMARY,
            biggestChanges: {[CONST.SEARCH.GROUP_BY.CATEGORY]: []},
            biggestChangesErrors: {[CONST.SEARCH.GROUP_BY.MERCHANT]: {error: 'No response'}},
            biggestChangesResponseJsonCode: {[CONST.SEARCH.GROUP_BY.MERCHANT]: CONST.JSON_CODE.NO_RESPONSE},
        };

        // When the states are resolved
        const states = getStates(details, false, CONST.SEARCH.GROUP_BY.MERCHANT);

        // Then only Biggest changes offers a refresh, and the rest of the panel stays on screen
        expect(states).toEqual({
            summary: INSIGHTS_DETAILS_SECTION_STATE.READY,
            recentHistory: INSIGHTS_DETAILS_SECTION_STATE.LOADING,
            biggestChanges: INSIGHTS_DETAILS_SECTION_STATE.STALE,
            topExpenses: INSIGHTS_DETAILS_SECTION_STATE.READY,
            breakdown: INSIGHTS_DETAILS_SECTION_STATE.LOADING,
            isEverySectionOffline: false,
        });
    });

    it("keeps the whole panel's error and response code apart from a Biggest changes request's", () => {
        // Given the panel's request failed on the backend, then a request for another grouping got no response
        const details: InsightsDetails = {
            biggestChanges: {[CONST.SEARCH.GROUP_BY.MERCHANT]: []},
            detailsErrors: {error: 'Backend error'},
            detailsResponseJsonCode: 666,
            biggestChangesErrors: {[CONST.SEARCH.GROUP_BY.MERCHANT]: {error: 'No response'}},
            biggestChangesResponseJsonCode: {[CONST.SEARCH.GROUP_BY.MERCHANT]: CONST.JSON_CODE.NO_RESPONSE},
        };

        // When the states are resolved for the grouping that came back
        const states = getStates(details, false, CONST.SEARCH.GROUP_BY.MERCHANT);

        // Then the panel still shows its error with a retry instead of loading forever, and each section reports its own request's failure
        expect(states.summary).toBe(INSIGHTS_DETAILS_SECTION_STATE.ERROR);
        expect(states.biggestChanges).toBe(INSIGHTS_DETAILS_SECTION_STATE.STALE);
    });

    it("keeps a grouping's loaded rows when a request for another grouping fails", () => {
        // Given Categories loaded, then the user switched to Merchants and back before the Merchants request failed
        const details: InsightsDetails = {
            summary: SUMMARY,
            biggestChanges: {[CONST.SEARCH.GROUP_BY.CATEGORY]: []},
            biggestChangesErrors: {[CONST.SEARCH.GROUP_BY.MERCHANT]: {error: 'No response'}},
            biggestChangesResponseJsonCode: {[CONST.SEARCH.GROUP_BY.MERCHANT]: CONST.JSON_CODE.NO_RESPONSE},
        };

        // When the states are resolved for Categories
        const states = getStates(details, false, CONST.SEARCH.GROUP_BY.CATEGORY);

        // Then the Categories rows stay on screen, since the failure belongs to Merchants
        expect(states.biggestChanges).toBe(INSIGHTS_DETAILS_SECTION_STATE.READY);
    });

    it('shows one offline message for the panel when no shown section has data offline', () => {
        // Given nothing is cached for the panel, and its Top expenses can't load either
        // When the device is offline
        const states = getStates(undefined, true, CONST.SEARCH.GROUP_BY.CATEGORY, INSIGHTS_DETAILS_SECTION_STATE.OFFLINE);

        // Then the panel replaces its sections with a single offline message
        expect(states.isEverySectionOffline).toBe(true);
    });

    it('keeps the sections when only Top expenses is cached offline', () => {
        // Given only the Top expenses snapshot is cached
        // When the device is offline
        const states = getStates(undefined, true, CONST.SEARCH.GROUP_BY.CATEGORY, INSIGHTS_DETAILS_SECTION_STATE.READY);

        // Then the cached expenses stay on screen instead of being hidden by the panel's offline message
        expect(states.isEverySectionOffline).toBe(false);
    });

    it('only counts the sections the panel shows', () => {
        // Given Summary and Biggest changes are cached but Recent history isn't
        const details: InsightsDetails = {summary: SUMMARY, biggestChanges: {[CONST.SEARCH.GROUP_BY.CATEGORY]: []}};

        // When the device is offline and the panel shows only Recent history
        const onlyRecentHistory = getInsightsDetailsSectionStates({
            details,
            isOffline: true,
            biggestChangesGroupBy: CONST.SEARCH.GROUP_BY.CATEGORY,
            topExpensesState: INSIGHTS_DETAILS_SECTION_STATE.READY,
            shownSections: [CONST.INSIGHTS.DETAILS_SECTION.RECENT_HISTORY],
        });

        // Then the panel is offline, since the cached sections aren't on screen
        expect(onlyRecentHistory.isEverySectionOffline).toBe(true);
    });
});
