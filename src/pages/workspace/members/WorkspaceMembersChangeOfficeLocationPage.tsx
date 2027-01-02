import Button from '@components/Button';
import FixedFooter from '@components/FixedFooter';
import HeaderWithBackButtonAndTitle from '@components/Header/composed/HeaderWithBackButtonAndTitle';
import ScreenWrapper from '@components/ScreenWrapper';
import SelectionList from '@components/SelectionList';
import SingleSelectListItem from '@components/SelectionList/ListItem/SingleSelectListItem';
import type {ListItem} from '@components/SelectionList/types';
import Text from '@components/Text';

import useCurrentUserPersonalDetails from '@hooks/useCurrentUserPersonalDetails';
import useGoBackIfFocused from '@hooks/useGoBackIfFocused';
import useLocalize from '@hooks/useLocalize';
import useOnyx from '@hooks/useOnyx';
import usePermissions from '@hooks/usePermissions';
import {usePersonalDetailsByIDs} from '@hooks/usePersonalDetails';
import useRedirectToWorkspaceMembersWithoutSelection from '@hooks/useRedirectToWorkspaceMembersWithoutSelection';
import useThemeStyles from '@hooks/useThemeStyles';

import {updateEmployeeOfficeLocation} from '@libs/actions/Policy/DistanceRate';
import {clearWorkspaceMembersSelectedForBulkEdit} from '@libs/actions/Policy/Member';
import Navigation from '@libs/Navigation/Navigation';
import type {PlatformStackScreenProps} from '@libs/Navigation/PlatformStackNavigation/types';
import type {SettingsNavigatorParamList} from '@libs/Navigation/types';
import {getAssignableOfficeLocations, getMemberOfficeLocation, hasOfficeLocations} from '@libs/OfficeLocationUtils';
import {canMemberWrite} from '@libs/PolicyUtils';

import AccessOrNotFoundWrapper from '@pages/workspace/AccessOrNotFoundWrapper';
import withPolicyAndFullscreenLoading from '@pages/workspace/withPolicyAndFullscreenLoading';
import type {WithPolicyAndFullscreenLoadingProps} from '@pages/workspace/withPolicyAndFullscreenLoading';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import ROUTES from '@src/ROUTES';
import type SCREENS from '@src/SCREENS';

import React, {useState} from 'react';
import {View} from 'react-native';

type WorkspaceMembersChangeOfficeLocationPageProps = Omit<WithPolicyAndFullscreenLoadingProps, 'route'> &
    PlatformStackScreenProps<SettingsNavigatorParamList, typeof SCREENS.WORKSPACE.MEMBERS_CHANGE_OFFICE_LOCATION>;

function WorkspaceMembersChangeOfficeLocationPage({policy, route}: WorkspaceMembersChangeOfficeLocationPageProps) {
    const policyID = route.params.policyID;
    const styles = useThemeStyles();
    const goBackIfFocused = useGoBackIfFocused();
    const {translate, localeCompare} = useLocalize();
    const {login: currentUserLogin = ''} = useCurrentUserPersonalDetails();
    const {isBetaEnabled} = usePermissions();
    const [selection] = useOnyx(ONYXKEYS.RAM_ONLY_WORKSPACE_MEMBERS_SELECTED_FOR_BULK_EDIT);
    const [chosenOfficeID, setChosenOfficeID] = useState<string>();

    // Members picked on another workspace's member list are left out, even when they also belong to this one
    const selectedAccountIDs = selection?.policyID === policyID ? selection.accountIDs : undefined;
    const [personalDetails] = usePersonalDetailsByIDs(selectedAccountIDs);

    useRedirectToWorkspaceMembersWithoutSelection({
        policyID,
        selectedMemberCount: selectedAccountIDs?.length ?? 0,
    });

    const canChangeOfficeLocation =
        isBetaEnabled(CONST.BETAS.COMMUTER_EXCLUSIONS_ARRANGEMENTS) && canMemberWrite(policy, currentUserLogin, CONST.POLICY.POLICY_FEATURE.MEMBERS) && hasOfficeLocations(policy);
    const officeLocations = getAssignableOfficeLocations(policy, translate, localeCompare);

    const selectedMembers = (selectedAccountIDs ?? []).map((accountID) => {
        const employee = policy?.employeeList?.[personalDetails?.[accountID]?.login ?? ''];
        return {accountID, isInWorkspace: !!employee, officeID: getMemberOfficeLocation(officeLocations, employee?.officeID)?.officeID};
    });

    // The office the selected members share starts out selected, and none does while their offices differ
    const selectedMembersOfficeIDs = new Set(selectedMembers.map((member) => member.officeID));
    const officeID = chosenOfficeID ?? (selectedMembersOfficeIDs.size === 1 ? [...selectedMembersOfficeIDs].at(0) : undefined);

    // Members already in the chosen office are left out, so a member following the primary office keeps following it.
    // Another admin can remove a selected member while this page is open, and then there is nothing to save for them.
    const accountIDsToUpdate = selectedMembers.filter((member) => member.isInWorkspace && member.officeID !== officeID).map((member) => member.accountID);

    const navigateBackToMembers = () => {
        Navigation.goBack(ROUTES.WORKSPACE_MEMBERS.getRoute(policyID));
    };

    const changeOfficeLocation = () => {
        if (!officeID || !selectedAccountIDs?.length) {
            return;
        }
        if (accountIDsToUpdate.length) {
            updateEmployeeOfficeLocation(policy, accountIDsToUpdate, officeID, personalDetails);
        }
        goBackIfFocused(ROUTES.WORKSPACE_MEMBERS.getRoute(policyID), {afterTransition: clearWorkspaceMembersSelectedForBulkEdit});
    };

    const options: ListItem[] = officeLocations.map((officeLocation) => ({
        text: officeLocation.name,
        alternateText: officeLocation.address,
        keyForList: officeLocation.officeID,
        isSelected: officeLocation.officeID === officeID,
    }));

    return (
        <AccessOrNotFoundWrapper
            policyID={policyID}
            policyFeature={CONST.POLICY.POLICY_FEATURE.MEMBERS}
            policyFeatureAccess={CONST.POLICY.POLICY_FEATURE_ACCESS.WRITE}
            shouldBeBlocked={!canChangeOfficeLocation}
        >
            <ScreenWrapper
                testID="WorkspaceMembersChangeOfficeLocationPage"
                includeSafeAreaPaddingBottom
                shouldEnableMaxHeight
            >
                <HeaderWithBackButtonAndTitle
                    title={translate('workspace.people.changeOfficeLocation')}
                    onBackButtonPress={navigateBackToMembers}
                />
                <View style={[styles.flex1]}>
                    <SelectionList
                        ListItem={SingleSelectListItem}
                        data={options}
                        onSelectRow={({keyForList}) => setChosenOfficeID(keyForList)}
                        initiallyFocusedItemKey={officeID}
                    />
                    <View style={[styles.ph5, styles.pb5]}>
                        <Text style={[styles.textLabelSupporting]}>{translate('workspace.people.workArrangementPage.futureOnlyNote')}</Text>
                    </View>
                </View>
                <FixedFooter>
                    <Button
                        sentryLabel={CONST.SENTRY_LABEL.WORKSPACE.MEMBERS.CHANGE_OFFICE_LOCATION_CONFIRM}
                        variant={CONST.BUTTON_VARIANT.SUCCESS}
                        size={CONST.BUTTON_SIZE.LARGE}
                        onPress={changeOfficeLocation}
                        shouldShowLoadingImmediatelyOnPress={accountIDsToUpdate.length > 0}
                        isDisabled={!officeID}
                    >
                        <Button.KeyboardShortcut />
                        <Button.Text>{translate('common.confirm')}</Button.Text>
                    </Button>
                </FixedFooter>
            </ScreenWrapper>
        </AccessOrNotFoundWrapper>
    );
}

export default withPolicyAndFullscreenLoading(WorkspaceMembersChangeOfficeLocationPage);
