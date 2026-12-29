import type {GroupedItem, SearchQueryJSON} from '@components/Search/types';

import {useCurrencyListActions} from '@hooks/useCurrencyList';
import useCurrentUserPersonalDetails from '@hooks/useCurrentUserPersonalDetails';
import useLocalize from '@hooks/useLocalize';
import useOnyx from '@hooks/useOnyx';
import {usePersonalDetailsByIDs} from '@hooks/usePersonalDetails';

import {getSections, getSortedSections, isGroupedItemArray, isGroupEntry} from '@libs/SearchUIUtils';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type SearchResults from '@src/types/onyx/SearchResults';

import type {OnyxEntry} from 'react-native-onyx';

import {approvalRulesByPolicyIDSelector} from '@selectors/Rule';

// getSections turns an expense-report query into a list of reports and ignores its group-by,
// so charts, which always plot groups, build their rows as if the query were for expenses
const CHART_ROW_TYPE = CONST.SEARCH.DATA_TYPES.EXPENSE;

/** Returns the accounts named in the snapshot's groups, so the hook can subscribe to just their personal details. */
function getGroupedAccountIDs(data: SearchResults['data'] = {}): number[] {
    return Object.keys(data).flatMap((key) => (isGroupEntry(key) && 'accountID' in data[key] && data[key].accountID ? [data[key].accountID] : []));
}

/**
 * Turns a search snapshot into the sorted rows a chart plots, grouped and ordered the way the query asks for.
 * Returns nothing until the snapshot holds data, which is what a caller reads as "not loaded yet".
 * Caps the rows to the query's limit, since the backend may return more rows than the chart shows.
 */
function useGroupedItems(searchResults: OnyxEntry<SearchResults>, queryJSON: Readonly<SearchQueryJSON> | undefined): GroupedItem[] | undefined {
    const {translate, localeCompare, formatPhoneNumber, dateFnsLocale} = useLocalize();
    const {convertToDisplayString} = useCurrencyListActions();
    const {accountID, login} = useCurrentUserPersonalDetails();
    const [conciergeReportID] = useOnyx(ONYXKEYS.CONCIERGE_REPORT_ID);
    const [approvalRulesByPolicyID] = useOnyx(ONYXKEYS.COLLECTION.RULE, {selector: approvalRulesByPolicyIDSelector});
    const groupBy = queryJSON?.groupBy;
    const shouldLoadGroupPersonalDetails = groupBy === CONST.SEARCH.GROUP_BY.FROM || groupBy === CONST.SEARCH.GROUP_BY.APPROVER || groupBy === CONST.SEARCH.GROUP_BY.PAID_BY;
    const [onyxPersonalDetailsList] = usePersonalDetailsByIDs(shouldLoadGroupPersonalDetails ? getGroupedAccountIDs(searchResults?.data) : undefined);

    const sortedSections =
        searchResults?.data && queryJSON && groupBy && login
            ? getSortedSections(
                  CHART_ROW_TYPE,
                  getSections({
                      dateFnsLocale,
                      type: CHART_ROW_TYPE,
                      data: searchResults.data,
                      groupBy,
                      queryJSON,
                      currentAccountID: accountID,
                      currentUserEmail: login,
                      translate,
                      formatPhoneNumber,
                      bankAccountList: undefined,
                      approvalRulesByPolicyID,
                      conciergeReportID,
                      convertToDisplayString,
                      onyxPersonalDetailsList,
                      reportAttributes: undefined,
                      // accountIDToName is only needed for task/report sections; chart rows are always EXPENSE type.
                      accountIDToName: undefined,
                  })[0],
                  localeCompare,
                  translate,
                  queryJSON.sortBy,
                  queryJSON.sortOrder,
                  groupBy,
              )
            : undefined;

    const limitedSections = sortedSections && queryJSON?.limit ? sortedSections.slice(0, queryJSON.limit) : sortedSections;

    return limitedSections && isGroupedItemArray(limitedSections) ? limitedSections : undefined;
}

export default useGroupedItems;
