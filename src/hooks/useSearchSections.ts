import {getEffectiveSortBy} from '@libs/SearchQueryUtils';
import {getSections, getSortedSections} from '@libs/SearchUIUtils';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type LastSearchParams from '@src/types/onyx/ReportNavigation';

import type {OnyxEntry} from 'react-native-onyx';

import {approvalRulesByPolicyIDSelector} from '@selectors/Rule';

import useAccountIDToNameMap from './useAccountIDToNameMap';
import useActionLoadingReportIDs from './useActionLoadingReportIDs';
import {useCurrencyListActions} from './useCurrencyList';
import useCurrentUserPersonalDetails from './useCurrentUserPersonalDetails';
import useFilterPendingDeleteReports from './useFilterPendingDeleteReports';
import useLocalize from './useLocalize';
import useNonPersonalAndWorkspaceCardList from './useNonPersonalAndWorkspaceCardList';
import useOnyx from './useOnyx';
import usePermissions from './usePermissions';
import usePersonalAndWorkspaceCardList from './usePersonalAndWorkspaceCardList';
import useReportAttributes from './useReportAttributes';

type UseSearchSectionsResult = {
    allReports: Array<string | undefined>;
    isSearchLoading: boolean;
    lastSearchQuery: OnyxEntry<LastSearchParams>;
};

function useSearchSections(): UseSearchSectionsResult {
    const [lastSearchQuery] = useOnyx(ONYXKEYS.REPORT_NAVIGATION_LAST_SEARCH_QUERY);
    const [currentSearchResults] = useOnyx(`${ONYXKEYS.COLLECTION.SNAPSHOT}${lastSearchQuery?.queryJSON?.hash}`);
    const currentUserDetails = useCurrentUserPersonalDetails();
    const {localeCompare, formatPhoneNumber, translate, dateFnsLocale} = useLocalize();
    const isActionLoadingSet = useActionLoadingReportIDs();
    const {convertToDisplayString} = useCurrencyListActions();

    const [cardFeeds] = useOnyx(ONYXKEYS.COLLECTION.SHARED_NVP_PRIVATE_DOMAIN_MEMBER);
    const personalAndWorkspaceCards = usePersonalAndWorkspaceCardList();
    const nonPersonalAndWorkspaceCards = useNonPersonalAndWorkspaceCardList();
    const [bankAccountList] = useOnyx(ONYXKEYS.BANK_ACCOUNT_LIST);

    const [reportNameValuePairs] = useOnyx(ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS);
    const [conciergeReportID] = useOnyx(ONYXKEYS.CONCIERGE_REPORT_ID);
    const [approvalRulesByPolicyID] = useOnyx(ONYXKEYS.COLLECTION.RULE, {selector: approvalRulesByPolicyIDSelector});
    const reportAttributes = useReportAttributes();
    const accountIDToName = useAccountIDToNameMap();
    const {isBetaEnabled} = usePermissions();
    const isBillPayBetaEnabled = isBetaEnabled(CONST.BETAS.NEW_DOT_BILL_PAY);

    const {type, sortOrder, groupBy} = lastSearchQuery?.queryJSON ?? {};
    const searchResultsData = currentSearchResults?.data;
    const searchResultsSearch = currentSearchResults?.search;
    const currentAccountID = currentUserDetails.accountID;
    const currentUserEmail = currentUserDetails.email ?? '';
    const searchKey = lastSearchQuery?.searchKey;

    let results: Array<string | undefined> = [];
    if (!!type && !!searchResultsData && !!searchResultsSearch) {
        const [searchData] = getSections({
            dateFnsLocale,
            type,
            data: searchResultsData,
            currentAccountID,
            currentUserEmail,
            translate,
            formatPhoneNumber,
            bankAccountList,
            approvalRulesByPolicyID,
            groupBy,
            queryJSON: lastSearchQuery?.queryJSON,
            currentSearch: searchKey,
            reportNameValuePairs,
            isActionLoadingSet,
            cardFeeds,
            cardList: personalAndWorkspaceCards,
            nonPersonalAndWorkspaceCardList: nonPersonalAndWorkspaceCards,
            conciergeReportID,
            convertToDisplayString,
            reportAttributes,
            isBillPayBetaEnabled,
            accountIDToName,
        });
        results = getSortedSections(type, searchData, localeCompare, translate, getEffectiveSortBy(lastSearchQuery?.queryJSON), sortOrder, groupBy).map((value) => value.reportID);
    }

    return {allReports: useFilterPendingDeleteReports(results), isSearchLoading: !!currentSearchResults?.search?.isLoading, lastSearchQuery};
}

export default useSearchSections;
