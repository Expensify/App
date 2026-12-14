import PrevNextButtons from '@components/PrevNextButtons';
import {useSearchResultsActions, useSearchResultsContext} from '@components/Search/SearchContext';

import useFilterPendingDeleteReports from '@hooks/useFilterPendingDeleteReports';
import useLocalize from '@hooks/useLocalize';
import useNetwork from '@hooks/useNetwork';
import useOnyx from '@hooks/useOnyx';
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

const selectIsExpenseReportSearch = (lastSearchQuery: OnyxEntry<LastSearchParams>): boolean => lastSearchQuery?.queryJSON?.type === CONST.SEARCH.DATA_TYPES.EXPENSE_REPORT;

/**
 * Search sections can yield entries that aren't openable reports. An unreported (self-DM) expense is grouped under
 * the "0" placeholder rather than a real report, so paging onto it lands the user on an empty report. It also
 * inflates the "x of y" counter with a report the Reports list never showed them.
 */
const isNavigableReportID = (reportID: string | undefined): reportID is string => !!reportID && reportID !== CONST.REPORT.UNREPORTED_REPORT_ID;

function MoneyRequestReportNavigation({reportID, shouldDisplayNarrowVersion}: MoneyRequestReportNavigationProps) {
    const styles = useThemeStyles();
    const {translate} = useLocalize();
    const {isOffline} = useNetwork();
    const isFocused = useIsFocused();
    const [isExpenseReportSearch] = useOnyx(ONYXKEYS.REPORT_NAVIGATION_LAST_SEARCH_QUERY, {selector: selectIsExpenseReportSearch});
    const {sortedReportIDs, nextPageState} = useSearchResultsContext();
    const {loadNextPage} = useSearchResultsActions();
    const reports = useFilterPendingDeleteReports(sortedReportIDs).filter(isNavigableReportID);

    const liveIndex = reportID ? reports.indexOf(reportID) : -1;
    const [lastIndex, setLastIndex] = useState(-1);
    if (liveIndex !== -1 && liveIndex !== lastIndex) {
        setLastIndex(liveIndex);
    }

    const hasLeftResults = liveIndex === -1 && lastIndex !== -1;
    const currentIndex = hasLeftResults ? lastIndex : liveIndex;
    const total = hasLeftResults ? Math.max(reports.length + 1, lastIndex + 1) : reports.length;
    const nextReportID = hasLeftResults ? reports.at(currentIndex) : reports.at(currentIndex + 1);
    const previousReportID = currentIndex > 0 ? reports.at(Math.min(currentIndex, reports.length) - 1) : undefined;

    const canRequestNextPage = nextPageState.canLoadNextPage && !nextPageState.isLoadingNextPage && !isOffline;

    const [queuedNextFromReportID, setQueuedNextFromReportID] = useState<string>();
    const isNextQueued = !!reportID && queuedNextFromReportID === reportID;
    const hasNothingMoreToLoad = !nextReportID && !nextPageState.canLoadNextPage && !nextPageState.isLoadingNextPage;
    if (isNextQueued && (!isFocused || hasNothingMoreToLoad)) {
        setQueuedNextFromReportID(undefined);
    }
    useEffect(() => {
        if (!isNextQueued || !nextReportID) {
            return;
        }
        setQueuedNextFromReportID(undefined);
        openReportInPlace(nextReportID);
    }, [isNextQueued, nextReportID]);

    if (!isExpenseReportSearch || currentIndex === -1 || total < 2) {
        return null;
    }

    const goToNextReport = () => {
        const threshold = Math.min(total * 0.75, total - 2);
        const shouldRequestNextPage = currentIndex + 1 >= threshold && canRequestNextPage;
        if (shouldRequestNextPage) {
            requestAnimationFrame(loadNextPage);
        }
        if (nextReportID) {
            openReportInPlace(nextReportID);
            return;
        }
        if (shouldRequestNextPage) {
            setQueuedNextFromReportID(reportID);
        }
    };

    const goToPrevReport = () => {
        if (!previousReportID) {
            return;
        }
        setQueuedNextFromReportID(undefined);
        openReportInPlace(previousReportID);
    };

    return (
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
    );
}

export default MoneyRequestReportNavigation;
export {isNavigableReportID};
