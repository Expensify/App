/**
 * Asks which workspace to invite members to, when the Create menu's Invite members row is used by someone who can
 * invite to more than one workspace.
 */
import ActivityIndicator from '@components/ActivityIndicator';
import HeaderWithBackButtonAndTitle from '@components/Header/composed/HeaderWithBackButtonAndTitle';
import ScreenWrapper from '@components/ScreenWrapper';
import SelectionList from '@components/SelectionList';
import type {WorkspaceListItemType} from '@components/SelectionList/ListItem/types';
import UserListItem from '@components/SelectionList/ListItem/UserListItem';
import Text from '@components/Text';

import useDebouncedState from '@hooks/useDebouncedState';
import useDynamicBackPath from '@hooks/useDynamicBackPath';
import {useIsAppLoadPending} from '@hooks/useInFlightRequests';
import useLocalize from '@hooks/useLocalize';
import useNetwork from '@hooks/useNetwork';
import useOnyx from '@hooks/useOnyx';
import useThemeStyles from '@hooks/useThemeStyles';
import useWorkspaceList from '@hooks/useWorkspaceList';

import navigateToInviteMembers from '@libs/Navigation/helpers/navigateToInviteMembers';
import Navigation from '@libs/Navigation/Navigation';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import {DYNAMIC_ROUTES} from '@src/ROUTES';

import {isPolicyOpenForInvites} from '@selectors/Policy';
import {emailSelector} from '@selectors/Session';
import React from 'react';
import {View} from 'react-native';

function DynamicInviteMembersWorkspaceSelectionPage() {
    const styles = useThemeStyles();
    const {translate, localeCompare} = useLocalize();
    const {isOffline} = useNetwork();
    const backPath = useDynamicBackPath(DYNAMIC_ROUTES.INVITE_MEMBERS_WORKSPACE_SELECTION.path);
    const [searchTerm, debouncedSearchTerm, setSearchTerm] = useDebouncedState('');
    const [policies] = useOnyx(ONYXKEYS.COLLECTION.POLICY);
    const [currentUserLogin] = useOnyx(ONYXKEYS.SESSION, {selector: emailSelector});
    const isAppLoadPending = useIsAppLoadPending();
    const shouldShowLoadingIndicator = isAppLoadPending && !isOffline;

    const {data, shouldShowNoResultsFoundMessage, shouldShowSearchInput} = useWorkspaceList({
        policies,
        currentUserLogin,
        shouldShowPendingDeletePolicy: false,
        selectedPolicyIDs: undefined,
        searchTerm: debouncedSearchTerm,
        localeCompare,
        additionalFilter: (policy) => isPolicyOpenForInvites(policy, currentUserLogin),
        shouldSortSelectedToTop: false,
    });

    const textInputOptions = {
        label: shouldShowSearchInput ? translate('common.search') : undefined,
        value: searchTerm,
        onChangeText: setSearchTerm,
        headerMessage: shouldShowNoResultsFoundMessage ? translate('common.noResultsFound') : '',
    };

    return (
        <ScreenWrapper
            testID="DynamicInviteMembersWorkspaceSelectionPage"
            enableEdgeToEdgeBottomSafeAreaPadding
            shouldEnableMaxHeight
        >
            {({didScreenTransitionEnd}) => (
                <>
                    <HeaderWithBackButtonAndTitle
                        title={translate('workspace.invite.members')}
                        onBackButtonPress={() => Navigation.goBack(backPath)}
                    />
                    {shouldShowLoadingIndicator ? (
                        <View style={[styles.flex1, styles.fullScreenLoading]}>
                            <ActivityIndicator size={CONST.ACTIVITY_INDICATOR_SIZE.LARGE} />
                        </View>
                    ) : (
                        <>
                            <Text style={[styles.ph5, styles.mb3]}>{translate('workspace.invite.chooseWorkspace')}</Text>
                            <SelectionList<WorkspaceListItemType>
                                ListItem={UserListItem}
                                data={data}
                                onSelectRow={(option) => {
                                    if (!option.policyID) {
                                        return;
                                    }
                                    navigateToInviteMembers(option.policyID);
                                }}
                                textInputOptions={textInputOptions}
                                shouldShowLoadingPlaceholder={!didScreenTransitionEnd}
                                addBottomSafeAreaPadding
                            />
                        </>
                    )}
                </>
            )}
        </ScreenWrapper>
    );
}

export default DynamicInviteMembersWorkspaceSelectionPage;
