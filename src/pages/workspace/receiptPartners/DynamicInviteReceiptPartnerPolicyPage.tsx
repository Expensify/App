import ConfirmationPageDefault from '@components/ConfirmationPage/composed/ConfirmationPageDefault';
import HeaderWithBackButtonAndTitle from '@components/Header/composed/HeaderWithBackButtonAndTitle';
import ScreenWrapper from '@components/ScreenWrapper';
import SelectionList from '@components/SelectionList';
import UserListItem from '@components/SelectionList/ListItem/UserListItem';
import Text from '@components/Text';

import useDebouncedState from '@hooks/useDebouncedState';
import useDynamicBackPath from '@hooks/useDynamicBackPath';
import {useMemoizedLazyExpensifyIcons, useMemoizedLazyIllustrations} from '@hooks/useLazyAsset';
import useLocalize from '@hooks/useLocalize';
import useNetwork from '@hooks/useNetwork';
import useOnyx from '@hooks/useOnyx';
import {usePersonalDetailsByLogins} from '@hooks/usePersonalDetailByLogin';
import usePolicy from '@hooks/usePolicy';
import useThemeStyles from '@hooks/useThemeStyles';

import {clearErrors, inviteWorkspaceEmployeesToUber} from '@libs/actions/Policy/Policy';
import Navigation from '@libs/Navigation/Navigation';
import type {PlatformStackScreenProps} from '@libs/Navigation/PlatformStackNavigation/types';
import {formatMemberForList, getHeaderMessage, getSearchValueForPhoneOrEmail} from '@libs/OptionsListUtils';
import type {MemberForList} from '@libs/OptionsListUtils';
import {isDeletedPolicyEmployee} from '@libs/PolicyUtils';
import sortAlphabetically from '@libs/sortAlphabetically';
import tokenizedSearch from '@libs/tokenizedSearch';

import type {WorkspaceSplitNavigatorParamList} from '@navigation/types';

import AccessOrNotFoundWrapper from '@pages/workspace/AccessOrNotFoundWrapper';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import {DYNAMIC_ROUTES} from '@src/ROUTES';
import type SCREENS from '@src/SCREENS';

import React, {useState} from 'react';

type DynamicInviteReceiptPartnerPolicyPageProps = PlatformStackScreenProps<WorkspaceSplitNavigatorParamList, typeof SCREENS.WORKSPACE.DYNAMIC_RECEIPT_PARTNERS_INVITE>;

function DynamicInviteReceiptPartnerPolicyPage({route}: DynamicInviteReceiptPartnerPolicyPageProps) {
    const styles = useThemeStyles();
    const illustrations = useMemoizedLazyIllustrations(['ToddInCar']);
    const {translate, localeCompare, formatPhoneNumber} = useLocalize();
    const {isOffline} = useNetwork();
    const backPath = useDynamicBackPath(DYNAMIC_ROUTES.WORKSPACE_RECEIPT_PARTNERS_INVITE.path);
    const [searchTerm, debouncedSearchTerm, setSearchTerm] = useDebouncedState('');
    const [selectedOptions, setSelectedOptions] = useState<MemberForList[]>([]);
    const [isInvitationSent, setIsInvitationSent] = useState(false);
    const [countryCode = CONST.DEFAULT_COUNTRY_CODE] = useOnyx(ONYXKEYS.COUNTRY_CODE);
    const icons = useMemoizedLazyExpensifyIcons(['FallbackAvatar']);

    const policyID = route.params?.policyID;
    const policy = usePolicy(policyID);
    const employeePersonalDetails = usePersonalDetailsByLogins(Object.keys(policy?.employeeList ?? {}));
    const shouldShowTextInput = policy?.employeeList && Object.keys(policy.employeeList).length >= CONST.STANDARD_LIST_ITEM_LIMIT;
    const textInputLabel = shouldShowTextInput ? translate('common.search') : undefined;
    const workspaceMembers: MemberForList[] = [];
    if (policy?.employeeList) {
        const uberEmployees = policy?.receiptPartners?.uber?.employees ?? {};

        for (const [email, policyEmployee] of Object.entries(policy.employeeList)) {
            if (isDeletedPolicyEmployee(policyEmployee, isOffline)) {
                continue;
            }

            // Skip employees who are in the "Linked" section
            const employeeStatus = uberEmployees[email]?.status;
            if (
                employeeStatus === CONST.POLICY.RECEIPT_PARTNERS.UBER_EMPLOYEE_STATUS.LINKED ||
                employeeStatus === CONST.POLICY.RECEIPT_PARTNERS.UBER_EMPLOYEE_STATUS.LINKED_PENDING_APPROVAL ||
                employeeStatus === CONST.POLICY.RECEIPT_PARTNERS.UBER_EMPLOYEE_STATUS.SUSPENDED
            ) {
                continue;
            }

            const personalDetail = employeePersonalDetails[email ?? ''];
            if (personalDetail) {
                workspaceMembers.push(
                    formatMemberForList({
                        text: personalDetail?.displayName ?? email,
                        alternateText: email,
                        login: email,
                        accountID: personalDetail?.accountID,
                        icons: [
                            {
                                source: personalDetail?.avatar ?? icons.FallbackAvatar,
                                name: formatPhoneNumber(email),
                                type: CONST.ICON_TYPE_AVATAR,
                                id: personalDetail?.accountID,
                            },
                        ],
                        reportID: '',
                        keyForList: email,
                        isSelected: true,
                    }),
                );
            }
        }

        sortAlphabetically(workspaceMembers, 'text', localeCompare);
    }

    const allMembersWithState: MemberForList[] = [];
    if (workspaceMembers.length > 0) {
        let membersToDisplay = workspaceMembers;

        // Apply search filter if there's a search term
        if (debouncedSearchTerm) {
            const searchValue = getSearchValueForPhoneOrEmail(debouncedSearchTerm, countryCode).toLowerCase();
            membersToDisplay = tokenizedSearch(workspaceMembers, searchValue, (option) => [option.text ?? '', option.alternateText ?? '']);
        }

        // Filter to show selected members first, then apply search filter to selected members
        let filterSelectedOptions = selectedOptions;
        if (debouncedSearchTerm !== '') {
            const searchValue = getSearchValueForPhoneOrEmail(debouncedSearchTerm, countryCode).toLowerCase();
            filterSelectedOptions = selectedOptions.filter((option) => {
                const isPartOfSearchTerm = !!option.text?.toLowerCase().includes(searchValue) || !!option.login?.toLowerCase().includes(searchValue);
                return isPartOfSearchTerm;
            });
        }

        // Combine selected members with unselected members
        const selectedLogins = new Set(selectedOptions.map(({login}) => login));
        const unselectedMembers = membersToDisplay.filter(({login}) => !selectedLogins.has(login));

        for (const member of filterSelectedOptions) {
            allMembersWithState.push({...member, isSelected: true});
        }
        for (const member of unselectedMembers) {
            allMembersWithState.push({...member, isSelected: false});
        }
    }

    const [hasPreselected, setHasPreselected] = useState(false);
    if (!hasPreselected && workspaceMembers.length > 0) {
        setHasPreselected(true);
        setSelectedOptions(workspaceMembers.map((member) => ({...member, isSelected: true})));
    }

    const toggleOption = (option: MemberForList) => {
        clearErrors(policyID);

        const isOptionInList = selectedOptions.some((selectedOption) => selectedOption.login === option.login);

        let newSelectedOptions: MemberForList[];
        if (isOptionInList) {
            newSelectedOptions = selectedOptions.filter((selectedOption) => selectedOption.login !== option.login);
        } else {
            newSelectedOptions = [...selectedOptions, {...option, isSelected: true}];
        }

        setSelectedOptions(newSelectedOptions);
    };

    const searchValue = debouncedSearchTerm.trim().toLowerCase();
    const headerMessage = getHeaderMessage(translate, allMembersWithState.length !== 0, false, searchValue, countryCode, false);

    const handleConfirm = () => {
        if (selectedOptions.length === 0) {
            return;
        }

        const emails = selectedOptions.map((member) => member.login).filter(Boolean);

        inviteWorkspaceEmployeesToUber(policyID, emails);
        setIsInvitationSent(true);
    };

    // Check if we should skip to "All set" page immediately
    const shouldSkipToAllSet = workspaceMembers.length === 0;

    const confirmButtonOptions = {
        showButton: true,
        onConfirm: handleConfirm,
        text: translate('workspace.receiptPartners.uber.confirm'),
        isDisabled: selectedOptions.length === 0,
    };

    const textInputOptions = {
        headerMessage,
        label: textInputLabel,
        value: searchTerm,
        onChangeText: setSearchTerm,
        shouldBeInsideList: true,
    };

    if (isInvitationSent || shouldSkipToAllSet) {
        return (
            <ScreenWrapper testID="DynamicInviteReceiptPartnerPolicyPage">
                <HeaderWithBackButtonAndTitle
                    title={translate('workspace.receiptPartners.uber.allSet')}
                    onBackButtonPress={() => Navigation.goBack(backPath)}
                />
                <ConfirmationPageDefault
                    illustration={illustrations.ToddInCar}
                    illustrationStyle={styles.toddInCarIllustrationContainer}
                    heading={translate('workspace.receiptPartners.uber.readyToRoll')}
                    description={translate('workspace.receiptPartners.uber.takeBusinessRideMessage')}
                    buttonText={translate('common.buttonConfirm')}
                    buttonSentryLabel={CONST.SENTRY_LABEL.WORKSPACE.CONNECTIONS.UBER_INVITE_READY_CONFIRM}
                    onButtonPress={() => Navigation.goBack(backPath)}
                    descriptionStyle={styles.colorMuted}
                />
            </ScreenWrapper>
        );
    }

    return (
        <AccessOrNotFoundWrapper
            accessVariants={[CONST.POLICY.ACCESS_VARIANTS.ADMIN]}
            policyID={policyID}
            featureName={CONST.POLICY.MORE_FEATURES.ARE_RECEIPT_PARTNERS_ENABLED}
            policyFeature={CONST.POLICY.POLICY_FEATURE.ACCOUNTING}
            policyFeatureAccess={CONST.POLICY.POLICY_FEATURE_ACCESS.WRITE}
        >
            <ScreenWrapper
                testID="DynamicInviteReceiptPartnerPolicyPage"
                enableEdgeToEdgeBottomSafeAreaPadding
            >
                <HeaderWithBackButtonAndTitle
                    title={translate('workspace.receiptPartners.uber.sendInvites')}
                    onBackButtonPress={() => Navigation.goBack(backPath)}
                />
                <SelectionList
                    data={allMembersWithState}
                    ListItem={UserListItem}
                    onSelectRow={toggleOption}
                    customListHeader={<Text style={[styles.ph5, styles.pb3]}>{translate('workspace.receiptPartners.uber.sendInvitesDescription')}</Text>}
                    confirmButtonOptions={confirmButtonOptions}
                    textInputOptions={textInputOptions}
                    shouldShowListEmptyContent={false}
                    disableMaintainingScrollPosition
                    addBottomSafeAreaPadding
                    canSelectMultiple
                />
            </ScreenWrapper>
        </AccessOrNotFoundWrapper>
    );
}

export default DynamicInviteReceiptPartnerPolicyPage;
