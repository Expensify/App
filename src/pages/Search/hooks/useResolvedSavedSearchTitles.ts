import {usePersonalDetails} from '@components/OnyxListItemProvider';

import useFeedKeysWithAssignedCards from '@hooks/useFeedKeysWithAssignedCards';
import useLocalize from '@hooks/useLocalize';
import useOnyx from '@hooks/useOnyx';
import useReportAttributes from '@hooks/useReportAttributes';

import {mergeCardListWithWorkspaceFeeds} from '@libs/CardUtils';
import {getAllTaxRates} from '@libs/PolicyUtils';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {SaveSearch} from '@src/types/onyx';

import type {OnyxEntry} from 'react-native-onyx';

import {accountIDSelector} from '@selectors/Session';

import useSavedSearchTitles from './useSavedSearchTitles';

/**
 * Resolves readable titles for the saved searches that have no custom name, which needs a wide slice of Onyx
 * (reports, policies, cards, personal details...). Call it only where a title is shown, because every one of those
 * subscriptions rerenders the caller on writes that rarely change a title. `enabled` skips the resolving, as in useSavedSearchTitles.
 */
function useResolvedSavedSearchTitles(savedSearches: OnyxEntry<SaveSearch>, enabled = true): Map<string, string> {
    const {translate, formatPhoneNumber} = useLocalize();

    const [allPolicies] = useOnyx(ONYXKEYS.COLLECTION.POLICY);
    const personalDetails = usePersonalDetails();
    const [cardList] = useOnyx(ONYXKEYS.CARD_LIST);
    const [workspaceCardList] = useOnyx(ONYXKEYS.COLLECTION.WORKSPACE_CARDS_LIST);
    const [reports] = useOnyx(ONYXKEYS.COLLECTION.REPORT);
    const [allFeeds] = useOnyx(ONYXKEYS.COLLECTION.SHARED_NVP_PRIVATE_DOMAIN_MEMBER);
    const [bankAccountList] = useOnyx(ONYXKEYS.BANK_ACCOUNT_LIST);
    const feedKeysWithCards = useFeedKeysWithAssignedCards();
    const [currentUserAccountID = -1] = useOnyx(ONYXKEYS.SESSION, {selector: accountIDSelector});
    const reportAttributes = useReportAttributes();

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
