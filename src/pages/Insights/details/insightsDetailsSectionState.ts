/** Decides whether a Details panel section shows its data, a skeleton, the offline state, or an error. */
import type {InsightsDetailsSection} from '@pages/Insights/dashboardSpecs';

import CONST from '@src/CONST';
import type {InsightsBiggestChangesGroupBy, InsightsDetails} from '@src/types/onyx';
import {isEmptyObject} from '@src/types/utils/EmptyObject';

import type {OnyxEntry} from 'react-native-onyx';
import type {ValueOf} from 'type-fest';

const INSIGHTS_DETAILS_SECTION_STATE = {
    READY: 'ready',
    LOADING: 'loading',
    STALE: 'stale',
    ERROR: 'error',
    OFFLINE: 'offline',
} as const;

type InsightsDetailsSectionState = ValueOf<typeof INSIGHTS_DETAILS_SECTION_STATE>;

type GetInsightsDetailsSectionStateParams = {
    isOffline: boolean;
    isLoaded: boolean;
    hasErrors: boolean;

    /** JSON code stored with the errors, to tell apart requests that got no response from backend errors */
    responseJsonCode: number | undefined;
};

/** Returns which state a section should show. When offline, data that's already loaded stays on screen */
function getInsightsDetailsSectionState({isOffline, isLoaded, hasErrors, responseJsonCode}: GetInsightsDetailsSectionStateParams): InsightsDetailsSectionState {
    if (isOffline && (!isLoaded || hasErrors)) {
        return INSIGHTS_DETAILS_SECTION_STATE.OFFLINE;
    }
    if (hasErrors) {
        return responseJsonCode === CONST.JSON_CODE.NO_RESPONSE ? INSIGHTS_DETAILS_SECTION_STATE.STALE : INSIGHTS_DETAILS_SECTION_STATE.ERROR;
    }
    return isLoaded ? INSIGHTS_DETAILS_SECTION_STATE.READY : INSIGHTS_DETAILS_SECTION_STATE.LOADING;
}

/** States of the Details panel's sections */
type InsightsDetailsSectionStates = Record<InsightsDetailsSection, InsightsDetailsSectionState> & {
    /** Whether the request failed, which every section shares */
    hasErrors: boolean;

    isEverySectionOffline: boolean;
};

type GetInsightsDetailsSectionStatesParams = {
    details: OnyxEntry<InsightsDetails>;
    isOffline: boolean;
    biggestChangesGroupBy: InsightsBiggestChangesGroupBy;
    topExpensesState: InsightsDetailsSectionState;
    shownSections: InsightsDetailsSection[];
};

/** Returns the state of each Details panel section. The ones GetInsightsDetails fills share the request's errors, and Biggest changes also shows its own request's errors and is loaded only once it has rows for the grouping it shows. */
function getInsightsDetailsSectionStates({details, isOffline, biggestChangesGroupBy, topExpensesState, shownSections}: GetInsightsDetailsSectionStatesParams): InsightsDetailsSectionStates {
    const hasErrors = !isEmptyObject(details?.detailsErrors);
    const hasBiggestChangesErrors = !isEmptyObject(details?.biggestChangesErrors?.[biggestChangesGroupBy]);
    const getState = (isLoaded: boolean) => getInsightsDetailsSectionState({isOffline, isLoaded, hasErrors, responseJsonCode: details?.detailsResponseJsonCode});
    const stateBySection: Record<InsightsDetailsSection, InsightsDetailsSectionState> = {
        [CONST.INSIGHTS.DETAILS_SECTION.SUMMARY]: getState(details?.summary !== undefined),
        [CONST.INSIGHTS.DETAILS_SECTION.RECENT_HISTORY]: getState(details?.recentHistory !== undefined),
        [CONST.INSIGHTS.DETAILS_SECTION.BIGGEST_CHANGES]: getInsightsDetailsSectionState({
            isOffline,
            isLoaded: details?.biggestChanges?.[biggestChangesGroupBy] !== undefined,
            hasErrors: hasErrors || hasBiggestChangesErrors,
            responseJsonCode: hasBiggestChangesErrors ? details?.biggestChangesResponseJsonCode?.[biggestChangesGroupBy] : details?.detailsResponseJsonCode,
        }),
        [CONST.INSIGHTS.DETAILS_SECTION.TOP_EXPENSES]: topExpensesState,
    };
    return {
        ...stateBySection,
        hasErrors,
        isEverySectionOffline: shownSections.length > 0 && shownSections.every((section) => stateBySection[section] === INSIGHTS_DETAILS_SECTION_STATE.OFFLINE),
    };
}

export {getInsightsDetailsSectionState, getInsightsDetailsSectionStates, INSIGHTS_DETAILS_SECTION_STATE};
export type {InsightsDetailsSectionState};
