import PrevNextButtons from '@components/PrevNextButtons';
import {useSearchQueryContext, useSearchResultsActions, useSearchResultsContext} from '@components/Search/SearchContext';

import useFilterPendingDeleteReports from '@hooks/useFilterPendingDeleteReports';
import useLocalize from '@hooks/useLocalize';
import useNetwork from '@hooks/useNetwork';
import useOnyx from '@hooks/useOnyx';
import useSearchSections from '@hooks/useSearchSections';
import useThemeStyles from '@hooks/useThemeStyles';

import openReportInPlace from '@libs/Navigation/helpers/openReportInPlace';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type LastSearchParams from '@src/types/onyx/ReportNavigation';

import type {OnyxEntry} from 'react-native-onyx';

import {useIsFocused} from '@react-navigation/native';
import React, {useEffect, useState} from 'react';
import {View} from 'react-native';

import MoneyRequestReportNavigationCounter from './MoneyRequestReportNavigationCounter';

type MoneyRequestReportNavigationProps = {
    reportID?: string;
    shouldDisplayNarrowVersion: boolean;
};

type MoneyRequestReportNavigationFallbackProps = {
    answeredOffset: number;
    onReportsChange: (reportIDs: Array<string | undefined>, answeredOffset: number) => void;
};

type FallbackReports = {
    reportIDs: Array<string | undefined>;
    answeredOffset: number;
};

type LastSeenReport = {
    reportID: string | undefined;
    index: number;
    isLastResult: boolean;
    previousReportID: string | undefined;
    nextReportID: string | undefined;
    total: number;
};

type QueuedNext = {
    reportID: string;
    isRetryingFailedPage: boolean;
};

const selectExpenseReportSearchHash = (lastSearchQuery: OnyxEntry<LastSearchParams>): number | undefined =>
    lastSearchQuery?.queryJSON?.type === CONST.SEARCH.DATA_TYPES.EXPENSE_REPORT ? lastSearchQuery.queryJSON.hash : undefined;

/**
 * Search sections can yield entries that aren't openable reports. An unreported (self-DM) expense is grouped under
 * the "0" placeholder rather than a real report, so paging onto it lands the user on an empty report. It also
 * inflates the "x of y" counter with a report the Reports list never showed them.
 */
const isNavigableReportID = (reportID: string | undefined): reportID is string => !!reportID && reportID !== CONST.REPORT.UNREPORTED_REPORT_ID;

const isSameReportList = (a: Array<string | undefined>, b: Array<string | undefined>): boolean => a.length === b.length && a.every((reportID, index) => reportID === b.at(index));

const getNextIndexAfterLeftReport = (reports: string[], {index, previousReportID, nextReportID}: LastSeenReport): number => {
    const cachedNextIndex = nextReportID ? reports.indexOf(nextReportID) : -1;
    if (cachedNextIndex !== -1) {
        return cachedNextIndex;
    }
    const cachedPreviousIndex = previousReportID ? reports.indexOf(previousReportID) : -1;
    return cachedPreviousIndex !== -1 ? cachedPreviousIndex + 1 : index;
};

// Rendered only while no Search list publishes its report IDs, so the subscriptions useSearchSections needs stay unmounted the rest of the time.
function MoneyRequestReportNavigationFallback({answeredOffset, onReportsChange}: MoneyRequestReportNavigationFallbackProps) {
    const {allReports} = useSearchSections();

    useEffect(() => {
        onReportsChange(allReports, answeredOffset);
    }, [allReports, answeredOffset, onReportsChange]);

    return null;
}

function MoneyRequestReportNavigation({reportID, shouldDisplayNarrowVersion}: MoneyRequestReportNavigationProps) {
    const styles = useThemeStyles();
    const {translate} = useLocalize();
    const {isOffline} = useNetwork();
    const isFocused = useIsFocused();
    const [expenseReportSearchHash] = useOnyx(ONYXKEYS.REPORT_NAVIGATION_LAST_SEARCH_QUERY, {selector: selectExpenseReportSearchHash});
    const isExpenseReportSearch = expenseReportSearchHash !== undefined;
    const {currentSearchHash} = useSearchQueryContext();
    const {sortedReportIDs, sortedReportIDsAnsweredOffset, nextPageState, currentSearchResults, shouldUseLiveData} = useSearchResultsContext();
    const {loadNextPage} = useSearchResultsActions();

    const [fallbackReports, setFallbackReports] = useState<FallbackReports>({reportIDs: [], answeredOffset: 0});
    const shouldUseFallbackReports = sortedReportIDs.length === 0 && expenseReportSearchHash === currentSearchHash;
    const isReportInResults = !!reportID && !!currentSearchResults?.data?.[`${ONYXKEYS.COLLECTION.REPORT}${reportID}`];
    const saveFallbackReports = (reportIDs: Array<string | undefined>, answeredOffset: number) =>
        setFallbackReports((previousReports) => {
            const isSameList = isSameReportList(previousReports.reportIDs, reportIDs);
            if (isSameList && previousReports.answeredOffset === answeredOffset) {
                return previousReports;
            }
            return {reportIDs: isSameList ? previousReports.reportIDs : reportIDs, answeredOffset};
        });
    const allReportIDs = shouldUseFallbackReports ? fallbackReports.reportIDs : sortedReportIDs;
    const listAnsweredOffset = shouldUseFallbackReports ? fallbackReports.answeredOffset : sortedReportIDsAnsweredOffset;
    const reports = useFilterPendingDeleteReports(allReportIDs).filter(isNavigableReportID);

    // The paging state changes as soon as a page lands, one render before the list built from that page is published.
    const rowCount = allReportIDs.length;
    const hasListCaughtUp = rowCount > nextPageState.loadedOffset || (listAnsweredOffset === nextPageState.answeredOffset && nextPageState.answeredOffset === nextPageState.loadedOffset);

    const liveIndex = reportID ? reports.indexOf(reportID) : -1;
    const [lastSeenReport, setLastSeenReport] = useState<LastSeenReport>({reportID, index: -1, isLastResult: false, previousReportID: undefined, nextReportID: undefined, total: 0});
    // A first page refetch reports more pages one render before its shorter list is published, so a report seen as the last
    // result stays the last one until another report follows it.
    const wasSeenAsLastResult = lastSeenReport.reportID === reportID && lastSeenReport.index === liveIndex && lastSeenReport.isLastResult;
    const isLastLiveResult = liveIndex === reports.length - 1 && (wasSeenAsLastResult || (!nextPageState.canLoadNextPage && hasListCaughtUp));
    const livePreviousReportID = liveIndex > 0 ? reports.at(liveIndex - 1) : undefined;
    const liveNextReportID = liveIndex !== -1 ? reports.at(liveIndex + 1) : undefined;
    if (
        liveIndex !== -1 &&
        (lastSeenReport.reportID !== reportID ||
            lastSeenReport.index !== liveIndex ||
            lastSeenReport.isLastResult !== isLastLiveResult ||
            lastSeenReport.previousReportID !== livePreviousReportID ||
            lastSeenReport.nextReportID !== liveNextReportID ||
            lastSeenReport.total !== reports.length)
    ) {
        setLastSeenReport({
            reportID,
            index: liveIndex,
            isLastResult: isLastLiveResult,
            previousReportID: livePreviousReportID,
            nextReportID: liveNextReportID,
            total: reports.length,
        });
    }

    const hasLeftResults = liveIndex === -1 && lastSeenReport.reportID === reportID && lastSeenReport.index !== -1;
    const currentIndex = hasLeftResults ? lastSeenReport.index : liveIndex;
    const total = hasLeftResults ? Math.max(reports.length + 1, lastSeenReport.total) : reports.length;
    const nextReportID = hasLeftResults ? reports.at(getNextIndexAfterLeftReport(reports, lastSeenReport)) : liveNextReportID;
    const previousReportID = hasLeftResults ? lastSeenReport.previousReportID : livePreviousReportID;

    // A refresh after Pay, Submit or Approve can bring back fewer pages than were loaded. The report that was the last result
    // has nothing after it, so those pages are not asked for again.
    const wasLastResult = hasLeftResults && lastSeenReport.isLastResult;
    // The page after a failed or missing one would leave a gap in the list, so it is not asked for.
    const isNextPageAfterLoadedRows = shouldUseLiveData || nextPageState.loadedOffset <= rowCount - CONST.SEARCH.RESULTS_PAGE_SIZE;
    const canRequestNextPage = nextPageState.canLoadNextPage && !nextPageState.isLoadingNextPage && !isOffline && !wasLastResult && isNextPageAfterLoadedRows;

    const [queuedNext, setQueuedNext] = useState<QueuedNext>();
    const isNextQueued = !!reportID && queuedNext?.reportID === reportID;
    const canQueuedNextOpen = !!nextReportID || canRequestNextPage || nextPageState.isLoadingNextPage || !hasListCaughtUp;
    const isQueuedForOtherReport = queuedNext !== undefined && !isNextQueued;
    const hasQueuedPageFailed = isNextQueued && nextPageState.didLastPageFail && !queuedNext?.isRetryingFailedPage;
    if (isQueuedForOtherReport || hasQueuedPageFailed || (isNextQueued && (!isFocused || !canQueuedNextOpen))) {
        setQueuedNext(undefined);
    } else if (isNextQueued && queuedNext?.isRetryingFailedPage && !nextPageState.didLastPageFail) {
        setQueuedNext({reportID, isRetryingFailedPage: false});
    }
    useEffect(() => {
        if (!isNextQueued) {
            return;
        }
        if (nextReportID) {
            openReportInPlace(nextReportID);
            return;
        }
        // A page that landed without the report after this one is followed by the next, until one has it or nothing is left.
        if (canRequestNextPage && hasListCaughtUp) {
            loadNextPage({rowCount, skipWaitForWrites: true});
        }
    }, [isNextQueued, nextReportID, canRequestNextPage, hasListCaughtUp, loadNextPage, rowCount]);

    const shouldShowArrows = isExpenseReportSearch && currentIndex !== -1 && total >= 2;

    const goToNextReport = () => {
        if (!nextReportID) {
            if (canRequestNextPage && reportID) {
                setQueuedNext({reportID, isRetryingFailedPage: nextPageState.didLastPageFail});
            }
            return;
        }
        const threshold = Math.min(total * 0.75, total - 2);
        if (currentIndex + 1 >= threshold && canRequestNextPage) {
            requestAnimationFrame(() => loadNextPage({rowCount, skipWaitForWrites: true}));
        }
        openReportInPlace(nextReportID);
    };

    const goToPrevReport = () => {
        if (!previousReportID) {
            return;
        }
        setQueuedNext(undefined);
        openReportInPlace(previousReportID);
    };

    return (
        <>
            {shouldUseFallbackReports && isReportInResults && (
                <MoneyRequestReportNavigationFallback
                    answeredOffset={nextPageState.answeredOffset}
                    onReportsChange={saveFallbackReports}
                />
            )}
            {shouldShowArrows && (
                <View style={[styles.flexRow, styles.alignItemsCenter, styles.gap2]}>
                    {!shouldDisplayNarrowVersion && (
                        <MoneyRequestReportNavigationCounter
                            current={currentIndex + 1}
                            total={total}
                        />
                    )}
                    <PrevNextButtons
                        isPrevButtonDisabled={!previousReportID}
                        isNextButtonDisabled={!nextReportID && (!canRequestNextPage || isNextQueued)}
                        onNext={goToNextReport}
                        onPrevious={goToPrevReport}
                        previousAccessibilityLabel={translate('common.previousReport')}
                        nextAccessibilityLabel={translate('common.nextReport')}
                    />
                </View>
            )}
        </>
    );
}

export default MoneyRequestReportNavigation;
export {isNavigableReportID};
