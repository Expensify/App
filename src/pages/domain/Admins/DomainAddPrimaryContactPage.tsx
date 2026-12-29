import HeaderWithBackButtonAndTitle from '@components/Header/composed/HeaderWithBackButtonAndTitle';
import {useLockedAccountActions, useLockedAccountState} from '@components/LockedAccountModalProvider';
import RenderHTML from '@components/RenderHTML';
import ScreenWrapper from '@components/ScreenWrapper';
import SelectionList from '@components/SelectionList';
import InviteMemberListItem from '@components/SelectionList/ListItem/InviteMemberListItem';
import type {ListItem} from '@components/SelectionList/types';

import useCurrentUserPersonalDetails from '@hooks/useCurrentUserPersonalDetails';
import useDebouncedState from '@hooks/useDebouncedState';
import useLocalize from '@hooks/useLocalize';
import useOnyx from '@hooks/useOnyx';
import {useAllPersonalDetails} from '@hooks/usePersonalDetails';
import useRunWithPaymentCard from '@hooks/useRunWithPaymentCard';
import useThemeStyles from '@hooks/useThemeStyles';

import type {PlatformStackScreenProps} from '@libs/Navigation/PlatformStackNavigation/types';
import {getSearchValueForPhoneOrEmail} from '@libs/OptionsListUtils';
import {temporaryGetDisplayNameOrDefault} from '@libs/PersonalDetailsUtils';
import moveInitialSelectionToTop, {shouldMoveInitialSelectionToTop} from '@libs/SelectionListOrderUtils';
import sortAlphabetically from '@libs/sortAlphabetically';
import tokenizedSearch from '@libs/tokenizedSearch';

import Navigation from '@navigation/Navigation';
import type {SettingsNavigatorParamList} from '@navigation/types';

import DomainNotFoundPageWrapper from '@pages/domain/DomainNotFoundPageWrapper';

import {setPrimaryContact} from '@userActions/Domain';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import ROUTES from '@src/ROUTES';
import type SCREENS from '@src/SCREENS';
import type {PersonalDetailsList} from '@src/types/onyx';

import type {OnyxEntry} from 'react-native-onyx';

import {adminAccountIDsSelector, adminPendingActionSelector, domainNameSelector, technicalContactSettingsSelector} from '@selectors/Domain';
import React from 'react';
import {View} from 'react-native';

type AdminOption = Omit<ListItem, 'accountID' | 'login'> & {
    accountID: number;
    login: string;

    /** The admin's account ID as a string, which is what the saved primary contact is matched against to move it to the top */
    value: string;
};
type DomainAddPrimaryContactPageProps = PlatformStackScreenProps<SettingsNavigatorParamList, typeof SCREENS.DOMAIN.ADD_PRIMARY_CONTACT>;

function DomainAddPrimaryContactPage({route}: DomainAddPrimaryContactPageProps) {
    const {domainAccountID} = route.params;
    const {translate, formatPhoneNumber, localeCompare} = useLocalize();
    const styles = useThemeStyles();
    const {accountID: currentUserAccountID} = useCurrentUserPersonalDetails();
    const {runWithPaymentCard} = useRunWithPaymentCard();
    const {isAccountLocked} = useLockedAccountState();
    const {showLockedAccountModal} = useLockedAccountActions();
    const [adminAccountIDs] = useOnyx(`${ONYXKEYS.COLLECTION.DOMAIN}${domainAccountID}`, {
        selector: adminAccountIDsSelector,
    });
    const [domainName] = useOnyx(`${ONYXKEYS.COLLECTION.DOMAIN}${domainAccountID}`, {selector: domainNameSelector});
    const [adminPendingActions] = useOnyx(`${ONYXKEYS.COLLECTION.DOMAIN_PENDING_ACTIONS}${domainAccountID}`, {
        selector: adminPendingActionSelector,
    });
    const adminsPersonalDetailsSelector = (personalDetailsList: OnyxEntry<PersonalDetailsList>) => {
        if (!personalDetailsList) {
            return undefined;
        }

        const adminsPersonalDetails: OnyxEntry<PersonalDetailsList> = {};
        for (const accountID of adminAccountIDs ?? []) {
            adminsPersonalDetails[`${accountID}`] = personalDetailsList[accountID];
        }

        return adminsPersonalDetails;
    };
    const [personalDetails] = useAllPersonalDetails(adminsPersonalDetailsSelector);
    const [searchTerm, debouncedSearchTerm, setSearchTerm] = useDebouncedState('');
    const [countryCode = CONST.DEFAULT_COUNTRY_CODE] = useOnyx(ONYXKEYS.COUNTRY_CODE);
    const [technicalContactSettings] = useOnyx(`${ONYXKEYS.COLLECTION.SHARED_NVP_PRIVATE_DOMAIN_MEMBER}${domainAccountID}`, {
        selector: technicalContactSettingsSelector,
    });
    const [domainErrors] = useOnyx(`${ONYXKEYS.COLLECTION.DOMAIN_ERRORS}${domainAccountID}`);

    // While consolidated billing is on, the primary contact's card pays the domain's bills, so admins can only choose
    // themselves and need a card first.
    const isConsolidatedBillingOn = !!technicalContactSettings?.useTechnicalContactBillingCard;

    let technicalContactEmailKey: string | undefined;
    const data: AdminOption[] = [];
    for (const accountID of adminAccountIDs ?? []) {
        if (isConsolidatedBillingOn && accountID !== currentUserAccountID) {
            continue;
        }

        // Don't show admins with errors
        const adminErrors = domainErrors?.adminErrors?.[accountID] ?? {};
        if (Object.keys(adminErrors).length !== 0) {
            continue;
        }

        // Don't show admins being deleted
        const adminPendingAction = adminPendingActions?.[accountID]?.pendingAction;
        if (adminPendingAction === CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE) {
            continue;
        }

        const details = personalDetails?.[accountID];
        let isSelected = false;
        if (!!details?.login && !!technicalContactSettings?.technicalContactEmail && details.login === technicalContactSettings.technicalContactEmail) {
            technicalContactEmailKey = String(accountID);
            isSelected = true;
        }
        data.push({
            isSelected,
            value: String(accountID),
            keyForList: String(accountID),
            accountID,
            login: details?.login ?? '',
            text: temporaryGetDisplayNameOrDefault({passedPersonalDetails: details, translate, formatPhoneNumber}),
            alternateText: formatPhoneNumber(details?.login ?? ''),
            icons: [
                {
                    source: details?.avatar ?? details?.fallbackIcon ?? '',
                    name: formatPhoneNumber(details?.login ?? ''),
                    type: CONST.ICON_TYPE_AVATAR,
                    id: accountID,
                },
            ],
        });
    }

    const filteredApprovers =
        debouncedSearchTerm !== '' ? tokenizedSearch(data, getSearchValueForPhoneOrEmail(debouncedSearchTerm, countryCode), (option) => [option.text ?? '', option.login ?? '']) : data;
    const sortedApprovers = sortAlphabetically(filteredApprovers, 'text', localeCompare);
    // The search input is focused on open, so the keyboard can hide the saved primary contact. It moves to the top when
    // the full list is long enough, which keeps it first in the search results too.
    const filteredData =
        shouldMoveInitialSelectionToTop(data.length) && technicalContactEmailKey ? moveInitialSelectionToTop(sortedApprovers, [technicalContactEmailKey], 0) : sortedApprovers;

    return (
        <DomainNotFoundPageWrapper domainAccountID={domainAccountID}>
            <ScreenWrapper
                testID={DomainAddPrimaryContactPage.displayName}
                enableEdgeToEdgeBottomSafeAreaPadding
            >
                <HeaderWithBackButtonAndTitle
                    title={translate('domain.admins.addPrimaryContact')}
                    onBackButtonPress={() => Navigation.goBack(ROUTES.DOMAIN_ADMINS_SETTINGS.getRoute(domainAccountID))}
                />
                <SelectionList
                    data={filteredData}
                    onSelectRow={(option) => {
                        if (!option.login || !option.accountID) {
                            return;
                        }
                        if (isAccountLocked) {
                            showLockedAccountModal();
                            return;
                        }
                        if (option.login === technicalContactSettings?.technicalContactEmail) {
                            Navigation.goBack(ROUTES.DOMAIN_ADMINS_SETTINGS.getRoute(domainAccountID));
                            return;
                        }
                        const savePrimaryContact = () => {
                            setPrimaryContact(domainAccountID, option.login, technicalContactSettings?.technicalContactEmail);
                            Navigation.goBack(ROUTES.DOMAIN_ADMINS_SETTINGS.getRoute(domainAccountID));
                        };
                        if (isConsolidatedBillingOn) {
                            runWithPaymentCard(CONST.DOMAIN.PAYMENT_CARD_FLOW.PRIMARY_CONTACT, savePrimaryContact);
                            return;
                        }
                        savePrimaryContact();
                    }}
                    ListItem={InviteMemberListItem}
                    canSelectMultiple={false}
                    initiallyFocusedItemKey={technicalContactEmailKey}
                    shouldScrollToFocusedIndex
                    customListHeaderContent={
                        isConsolidatedBillingOn ? (
                            <View style={[styles.renderHTML, styles.ph5, styles.pv3]}>
                                <RenderHTML html={translate('domain.admins.primaryContactConsolidatedBillingMessage', domainName ?? '')} />
                            </View>
                        ) : undefined
                    }
                    shouldShowTextInput={!isConsolidatedBillingOn}
                    textInputOptions={{
                        label: translate('selectionList.findMember'),
                        value: searchTerm,
                        onChangeText: setSearchTerm,
                        headerMessage: searchTerm && !filteredData?.length ? translate('common.noResultsFound') : '',
                    }}
                    addBottomSafeAreaPadding
                    showScrollIndicator
                />
            </ScreenWrapper>
        </DomainNotFoundPageWrapper>
    );
}

DomainAddPrimaryContactPage.displayName = 'DomainAddPrimaryContactPage';

export default DomainAddPrimaryContactPage;
