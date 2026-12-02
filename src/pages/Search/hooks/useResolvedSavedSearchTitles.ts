import {usePersonalDetails} from '@components/OnyxListItemProvider';

import useFeedKeysWithAssignedCards from '@hooks/useFeedKeysWithAssignedCards';
import useLocalize from '@hooks/useLocalize';
import useOnyx from '@hooks/useOnyx';

import {mergeCardListWithWorkspaceFeeds} from '@libs/CardUtils';
import {getAllTaxRates} from '@libs/PolicyUtils';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import {hasUnnamedSavedSearchSelector} from '@src/selectors/SavedSearches';
import type {CardList, SaveSearch, WorkspaceCardsList} from '@src/types/onyx';

import type {OnyxCollection, OnyxEntry} from 'react-native-onyx';

import {selectNoReportAttributes} from '@selectors/ReportAttributes';
import {accountIDSelector} from '@selectors/Session';

import useSavedSearchTitles from './useSavedSearchTitles';

// Selectors for subscriptions no title needs while titles are off or every saved search has a name, so their writes never rerender the caller.
const selectNoCardList = (): CardList | undefined => undefined;
const selectNoWorkspaceCardsLists = (): OnyxCollection<WorkspaceCardsList> => undefined;

/** Resolves readable titles for saved searches with no custom name. Call it only where titles are shown, because it subscribes to wide Onyx data. The card and report attribute reads stop while `enabled` is false or every saved search has a name. */
function useResolvedSavedSearchTitles(savedSearches: OnyxEntry<SaveSearch>, enabled = true): Map<string, string> {
    const {translate, formatPhoneNumber} = useLocalize();

    const [allPolicies] = useOnyx(ONYXKEYS.COLLECTION.POLICY);
    const personalDetails = usePersonalDetails();

    const shouldResolveTitles = enabled && hasUnnamedSavedSearchSelector(savedSearches);
    const [cardList] = useOnyx(ONYXKEYS.CARD_LIST, {selector: shouldResolveTitles ? undefined : selectNoCardList});
    const [workspaceCardList] = useOnyx(ONYXKEYS.COLLECTION.WORKSPACE_CARDS_LIST, {selector: shouldResolveTitles ? undefined : selectNoWorkspaceCardsLists});
    const [reportAttributesValue] = useOnyx(ONYXKEYS.DERIVED.REPORT_ATTRIBUTES, {selector: shouldResolveTitles ? undefined : selectNoReportAttributes});
    const [reports] = useOnyx(ONYXKEYS.COLLECTION.REPORT);
    const [allFeeds] = useOnyx(ONYXKEYS.COLLECTION.SHARED_NVP_PRIVATE_DOMAIN_MEMBER);
    const [bankAccountList] = useOnyx(ONYXKEYS.BANK_ACCOUNT_LIST);
    const feedKeysWithCards = useFeedKeysWithAssignedCards();
    const [currentUserAccountID = -1] = useOnyx(ONYXKEYS.SESSION, {selector: accountIDSelector});
    const reportAttributes = reportAttributesValue?.reports;

    return useSavedSearchTitles({
        savedSearches,
        PersonalDetails: personalDetails,
        reports,
        taxRates: getAllTaxRates(allPolicies),
        cardList: mergeCardListWithWorkspaceFeeds(workspaceCardList ?? CONST.EMPTY_OBJECT, cardList),
        cardFeeds: allFeeds,
        policies: allPolicies,
        currentUserAccountID,
        translate,
        formatPhoneNumber,
        feedKeysWithCards,
        reportAttributes,
        bankAccountList,
        enabled,
    });
}

export default useResolvedSavedSearchTitles;
