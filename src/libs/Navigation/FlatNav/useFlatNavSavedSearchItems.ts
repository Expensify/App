import {usePersonalDetails} from '@components/OnyxListItemProvider';

import useFeedKeysWithAssignedCards from '@hooks/useFeedKeysWithAssignedCards';
import useLocalize from '@hooks/useLocalize';
import useOnyx from '@hooks/useOnyx';
import useReportAttributes from '@hooks/useReportAttributes';

import {mergeCardListWithWorkspaceFeeds} from '@libs/CardUtils';
import {getAllTaxRates} from '@libs/PolicyUtils';

import useSavedSearchIcons from '@pages/Search/hooks/useSavedSearchIcons';
import useSavedSearchTitles from '@pages/Search/hooks/useSavedSearchTitles';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';

import {accountIDSelector} from '@selectors/Session';

import type {FlatNavSavedSearchItem} from './types';

import {buildFlatNavSavedSearchItems} from './FlatNavUtils';

/**
 * The saved searches of the Saved section, with their titles and icons resolved and sorted the way the Spend menu lists them. Resolving a
 * title reads a wide slice of Onyx, so `enabled` lets a consumer that is off screen skip it.
 */
function useFlatNavSavedSearchItems(enabled = true): FlatNavSavedSearchItem[] {
    const {translate, localeCompare, formatPhoneNumber} = useLocalize();

    const [savedSearches] = useOnyx(ONYXKEYS.SAVED_SEARCHES);
    const [allPolicies] = useOnyx(ONYXKEYS.COLLECTION.POLICY);
    const personalDetails = usePersonalDetails();
    const [cardList] = useOnyx(ONYXKEYS.CARD_LIST);
    const [workspaceCardList] = useOnyx(ONYXKEYS.COLLECTION.WORKSPACE_CARDS_LIST);
    const [reports] = useOnyx(ONYXKEYS.COLLECTION.REPORT);
    const [allFeeds] = useOnyx(ONYXKEYS.COLLECTION.SHARED_NVP_PRIVATE_DOMAIN_MEMBER);
    const [bankAccountList] = useOnyx(ONYXKEYS.BANK_ACCOUNT_LIST);
    const [currentUserAccountID = -1] = useOnyx(ONYXKEYS.SESSION, {selector: accountIDSelector});
    const feedKeysWithCards = useFeedKeysWithAssignedCards();
    const reportAttributes = useReportAttributes();

    const savedSearchTitles = useSavedSearchTitles({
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
    const savedSearchIconNames = useSavedSearchIcons(savedSearches);

    return buildFlatNavSavedSearchItems({savedSearches, localeCompare, titlesByQuery: savedSearchTitles, iconNamesByQuery: savedSearchIconNames});
}

export default useFlatNavSavedSearchItems;
