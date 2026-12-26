import useLocalize from '@hooks/useLocalize';
import useOnyxState from '@hooks/useOnyxState';
import {selectAllPersonalDetails} from '@hooks/usePersonalDetails';
import useReportAttributes from '@hooks/useReportAttributes';

import {mergeCardListWithWorkspaceFeeds} from '@libs/CardUtils';
import {getAllTaxRates} from '@libs/PolicyUtils';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import {hasUnnamedSavedSearchSelector} from '@src/selectors/SavedSearches';
import type {SaveSearch} from '@src/types/onyx';

import type {OnyxEntry} from 'react-native-onyx';

import {buildFeedKeysWithAssignedCards} from '@selectors/Card';
import {accountIDSelector} from '@selectors/Session';
import {shallowEqual} from 'fast-equals';

import useSavedSearchTitles from './useSavedSearchTitles';

/** Resolves readable titles for saved searches with no custom name. Call it only where titles are shown, because it subscribes to wide Onyx data. */
function useResolvedSavedSearchTitles(savedSearches: OnyxEntry<SaveSearch>, enabled = true): Map<string, string> {
    const {translate, formatPhoneNumber} = useLocalize();

    const shouldResolveTitles = enabled && hasUnnamedSavedSearchSelector(savedSearches);
    const inputs = useOnyxState(
        (state) =>
            shouldResolveTitles
                ? {
                      policies: state[ONYXKEYS.COLLECTION.POLICY],
                      personalDetails: selectAllPersonalDetails(state),
                      cardList: state[ONYXKEYS.CARD_LIST],
                      workspaceCardList: state[ONYXKEYS.COLLECTION.WORKSPACE_CARDS_LIST],
                      reports: state[ONYXKEYS.COLLECTION.REPORT],
                      cardFeeds: state[ONYXKEYS.COLLECTION.SHARED_NVP_PRIVATE_DOMAIN_MEMBER],
                      bankAccountList: state[ONYXKEYS.BANK_ACCOUNT_LIST],
                      currentUserAccountID: accountIDSelector(state[ONYXKEYS.SESSION]),
                  }
                : undefined,
        {shouldUseLiveData: true, selectorEquality: shallowEqual},
    );
    const reportAttributes = useReportAttributes(shouldResolveTitles);

    return useSavedSearchTitles({
        savedSearches,
        PersonalDetails: inputs?.personalDetails,
        reports: inputs?.reports,
        taxRates: inputs ? getAllTaxRates(inputs.policies) : CONST.EMPTY_OBJECT,
        cardList: inputs ? mergeCardListWithWorkspaceFeeds(inputs.workspaceCardList ?? CONST.EMPTY_OBJECT, inputs.cardList) : undefined,
        cardFeeds: inputs?.cardFeeds,
        policies: inputs?.policies,
        currentUserAccountID: inputs?.currentUserAccountID ?? CONST.DEFAULT_MISSING_ID,
        translate,
        formatPhoneNumber,
        feedKeysWithCards: inputs ? buildFeedKeysWithAssignedCards(inputs.workspaceCardList) : undefined,
        reportAttributes,
        bankAccountList: inputs?.bankAccountList,
        enabled: shouldResolveTitles,
    });
}

export default useResolvedSavedSearchTitles;
