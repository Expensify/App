/**
 * Builds the workspace member rows (eligibility, order, search) and the list props shared by the member pickers,
 * so each picker only decides what a row tap does.
 */
import {usePersonalDetails} from '@components/OnyxListItemProvider';
import InviteMemberListItem from '@components/SelectionList/ListItem/InviteMemberListItem';

import {canUseTouchScreen} from '@libs/DeviceCapabilities';
import {getSearchValueForPhoneOrEmail} from '@libs/OptionsListUtils';
import {getMemberAccountIDsForWorkspace, isExpensifyTeam, shouldFilterExpensifyTeam} from '@libs/PolicyUtils';
import moveInitialSelectionToTop from '@libs/SelectionListOrderUtils';
import sortAlphabetically from '@libs/sortAlphabetically';
import tokenizedSearch from '@libs/tokenizedSearch';

import MemberRightIcon from '@pages/workspace/MemberRightIcon';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {Icon} from '@src/types/onyx/OnyxCommon';

import React from 'react';

import useCurrentUserPersonalDetails from './useCurrentUserPersonalDetails';
import useDebouncedState from './useDebouncedState';
import useInitialSelection from './useInitialSelection';
import {useMemoizedLazyExpensifyIcons} from './useLazyAsset';
import useLocalize from './useLocalize';
import useOnyx from './useOnyx';
import {usePersonalDetailsByLogins} from './usePersonalDetailByLogin';
import usePolicy from './usePolicy';
import useScreenWrapperTransitionStatus from './useScreenWrapperTransitionStatus';

type SelectionListApprover = {
    text: string;
    alternateText: string;
    keyForList: string;
    isSelected: boolean;
    login: string;
    rightElement?: React.ReactNode;
    icons: Icon[];
    value: string;
};

function useWorkspaceMemberApproverOptions(policyID: string, selectedApprover: string) {
    const icons = useMemoizedLazyExpensifyIcons(['FallbackAvatar']);
    const {translate, localeCompare} = useLocalize();
    const {didScreenTransitionEnd} = useScreenWrapperTransitionStatus();
    const [searchTerm, debouncedSearchTerm, setSearchTerm] = useDebouncedState('');
    const personalDetails = usePersonalDetails();
    const policy = usePolicy(policyID);
    const currentUserPersonalDetails = useCurrentUserPersonalDetails();
    const [countryCode = CONST.DEFAULT_COUNTRY_CODE] = useOnyx(ONYXKEYS.COUNTRY_CODE);
    const shouldFilterOutExpensifyTeam = shouldFilterExpensifyTeam(policy?.owner, currentUserPersonalDetails?.login);
    const initialSelectedApprover = useInitialSelection(selectedApprover || undefined, {resetOnFocus: true});
    const initialSelectedApprovers = initialSelectedApprover ? [initialSelectedApprover] : [];
    const policyOwner = policy?.owner;
    const policyEmployeeList = policy?.employeeList;
    const employeePersonalDetails = usePersonalDetailsByLogins(Object.keys(policyEmployeeList ?? {}));

    const approvers: SelectionListApprover[] = [];

    if (policyEmployeeList) {
        const policyMemberEmailsToAccountIDs = getMemberAccountIDsForWorkspace(policyEmployeeList, employeePersonalDetails);

        for (const employee of Object.values(policyEmployeeList)) {
            const email = employee.email;

            if (!email || employee.pendingAction === CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE) {
                continue;
            }

            if (shouldFilterOutExpensifyTeam && isExpensifyTeam(email) && selectedApprover !== email) {
                continue;
            }

            const accountID = Number(policyMemberEmailsToAccountIDs[email] ?? '');
            const {avatar, displayName = email, login} = personalDetails?.[accountID] ?? {};

            approvers.push({
                text: displayName,
                alternateText: email,
                keyForList: email,
                value: email,
                isSelected: selectedApprover === email,
                login: email,
                icons: [{source: avatar ?? icons.FallbackAvatar, type: CONST.ICON_TYPE_AVATAR, name: displayName, id: accountID}],
                rightElement: (
                    <MemberRightIcon
                        role={employee.role}
                        owner={policyOwner}
                        login={login}
                    />
                ),
            });
        }
    }

    const sortedApprovers = sortAlphabetically(approvers, 'text', localeCompare);
    const orderedApprovers = moveInitialSelectionToTop(sortedApprovers, initialSelectedApprovers);
    const searchSourceApprovers = debouncedSearchTerm ? sortedApprovers : orderedApprovers;
    const filteredApprovers = tokenizedSearch(searchSourceApprovers, getSearchValueForPhoneOrEmail(debouncedSearchTerm, countryCode), (approver) => [
        approver.text ?? '',
        approver.login ?? '',
    ]);

    const textInputOptions = {
        label: translate('selectionList.nameEmailOrPhoneNumber'),
        value: searchTerm,
        headerMessage: searchTerm && !filteredApprovers.length ? translate('common.noResultsFound') : '',
        onChangeText: setSearchTerm,
    };

    return {
        /** Every eligible member, not narrowed by the search */
        approvers,

        /** The members matching the search, in display order */
        filteredApprovers,

        /** Props every member picker passes to SelectionList */
        listProps: {
            ListItem: InviteMemberListItem,
            textInputOptions,
            searchValueForFocusSync: debouncedSearchTerm,
            initiallyFocusedItemKey: initialSelectedApprover,
            shouldScrollToFocusedIndexOnMount: false,
            shouldUpdateFocusedIndex: true,
            shouldShowLoadingPlaceholder: !didScreenTransitionEnd,
            shouldPreventDefaultFocusOnSelectRow: !canUseTouchScreen(),
            disableMaintainingScrollPosition: true,
            addBottomSafeAreaPadding: true,
            showScrollIndicator: true,
            titleNumberOfLines: 2,
        },
    };
}

export type {SelectionListApprover};

export default useWorkspaceMemberApproverOptions;
