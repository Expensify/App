import type {LocaleContextProps} from '@components/LocaleContextProvider';
import {useSearchResultsContext} from '@components/Search/SearchContext';

import {getEffectiveSortBy} from '@libs/SearchQueryUtils';
import {getSections, getSortedSections} from '@libs/SearchUIUtils';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type LastSearchParams from '@src/types/onyx/ReportNavigation';

import type {OnyxEntry} from 'react-native-onyx';

import useActionLoadingReportIDs from './useActionLoadingReportIDs';
import {useCurrencyListActions} from './useCurrencyList';
import useCurrentUserPersonalDetails from './useCurrentUserPersonalDetails';
import useFilterPendingDeleteReports from './useFilterPendingDeleteReports';
import useLocalize from './useLocalize';
import useOnyx from './useOnyx';
import useReportAttributes from './useReportAttributes';

type UseSearchSectionsResult = {
    allReports: Array<string | undefined>;
    isSearchLoading: boolean;
    lastSearchQuery: OnyxEntry<LastSearchParams>;
};

function useSortedReportIDs(sectionsOptions: Parameters<typeof getSections>[0] | undefined, localeCompare: LocaleContextProps['localeCompare']): Array<string | undefined> {
    // The hook boundary memoizes on the gated inputs only, so unrelated Onyx writes don't rebuild every row.
    'use memo';

    if (!sectionsOptions) {
        return [];
    }

    const {type, translate, queryJSON, groupBy} = sectionsOptions;
    const [searchData] = getSections(sectionsOptions);
    return getSortedSections(type, searchData, localeCompare, translate, getEffectiveSortBy(queryJSON), queryJSON?.sortOrder, groupBy).map((value) => value.reportID);
}

function useSearchSections(): UseSearchSectionsResult {
    const [lastSearchQuery] = useOnyx(ONYXKEYS.REPORT_NAVIGATION_LAST_SEARCH_QUERY);
    const [currentSearchResults] = useOnyx(`${ONYXKEYS.COLLECTION.SNAPSHOT}${lastSearchQuery?.queryJSON?.hash}`);
    const currentUserDetails = useCurrentUserPersonalDetails();
    const {localeCompare, formatPhoneNumber, translate, dateFnsLocale} = useLocalize();
    const isActionLoadingSet = useActionLoadingReportIDs();
    const {convertToDisplayString} = useCurrencyListActions();

    const [cardFeeds] = useOnyx(ONYXKEYS.COLLECTION.SHARED_NVP_PRIVATE_DOMAIN_MEMBER);
    const [personalAndWorkspaceCards] = useOnyx(ONYXKEYS.DERIVED.PERSONAL_AND_WORKSPACE_CARD_LIST);
    const [nonPersonalAndWorkspaceCards] = useOnyx(ONYXKEYS.DERIVED.NON_PERSONAL_AND_WORKSPACE_CARD_LIST);
    const [bankAccountList] = useOnyx(ONYXKEYS.BANK_ACCOUNT_LIST);

    const [reportNameValuePairs] = useOnyx(ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS);
    const [conciergeReportID] = useOnyx(ONYXKEYS.CONCIERGE_REPORT_ID);
    const {approvalWorkflowRules} = useSearchResultsContext();
    const reportAttributesDerivedValue = useReportAttributes();

    const queryJSON = lastSearchQuery?.queryJSON;
    const type = queryJSON?.type;
    const isTask = type === CONST.SEARCH.DATA_TYPES.TASK;
    // As in the Search list: only chat and task sections read report attributes, and only task sections read name-value pairs.
    // Both get new references on any report write, so passing them for other types would rebuild the sections for nothing.
    const reportAttributesForSections = isTask || type === CONST.SEARCH.DATA_TYPES.CHAT ? reportAttributesDerivedValue : undefined;
    const reportNameValuePairsForSections = isTask ? reportNameValuePairs : undefined;
    const searchResultsData = currentSearchResults?.data;
    const hasSearchResultsInfo = !!currentSearchResults?.search;

    const results = useSortedReportIDs(
        !!type && !!searchResultsData && hasSearchResultsInfo
            ? {
                  dateFnsLocale,
                  type,
                  data: searchResultsData,
                  currentAccountID: currentUserDetails.accountID,
                  currentUserEmail: currentUserDetails.email ?? '',
                  translate,
                  formatPhoneNumber,
                  bankAccountList,
                  rules: approvalWorkflowRules,
                  groupBy: queryJSON?.groupBy,
                  queryJSON,
                  currentSearch: lastSearchQuery?.searchKey,
                  reportNameValuePairs: reportNameValuePairsForSections,
                  isActionLoadingSet,
                  cardFeeds,
                  cardList: personalAndWorkspaceCards,
                  nonPersonalAndWorkspaceCardList: nonPersonalAndWorkspaceCards,
                  conciergeReportID,
                  convertToDisplayString,
                  reportAttributesDerivedValue: reportAttributesForSections,
              }
            : undefined,
        localeCompare,
    );

    return {allReports: useFilterPendingDeleteReports(results), isSearchLoading: !!currentSearchResults?.search?.isLoading, lastSearchQuery};
}

export default useSearchSections;
