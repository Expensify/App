/**
 * Changes whether one member can book travel, from their member details.
 */
import Header from '@components/Header';
import ScreenWrapper from '@components/ScreenWrapper';
import SelectionList from '@components/SelectionList';
import SingleSelectListItem from '@components/SelectionList/ListItem/SingleSelectListItem';

import useAccountingSelectionDraft from '@hooks/useAccountingSelectionDraft';
import useLocalize from '@hooks/useLocalize';
import usePermissions from '@hooks/usePermissions';
import {usePersonalDetail} from '@hooks/usePersonalDetails';
import useThemeStyles from '@hooks/useThemeStyles';

import {setPolicyTravelMemberAccess} from '@libs/actions/Policy/Travel';
import Navigation from '@libs/Navigation/Navigation';
import type {PlatformStackScreenProps} from '@libs/Navigation/PlatformStackNavigation/types';
import type {SettingsNavigatorParamList} from '@libs/Navigation/types';
import {canChangeMemberTravelAccess, canMemberUseTravel} from '@libs/PolicyUtils';
import {getTravelMemberAccessOptions} from '@libs/TravelMemberOptionUtils';
import type {TravelMemberOption} from '@libs/TravelMemberOptionUtils';
import {getMemberLoginByAccountID, isAccountIDGeneratedFromLogin} from '@libs/WorkArrangementUtils';

import AccessOrNotFoundWrapper from '@pages/workspace/AccessOrNotFoundWrapper';
import withPolicyAndFullscreenLoading from '@pages/workspace/withPolicyAndFullscreenLoading';
import type {WithPolicyAndFullscreenLoadingProps} from '@pages/workspace/withPolicyAndFullscreenLoading';

import CONST from '@src/CONST';
import ROUTES from '@src/ROUTES';
import type SCREENS from '@src/SCREENS';
import {loginSelector} from '@src/selectors/PersonalDetails';

import React from 'react';
import {View} from 'react-native';

type WorkspaceMemberTravelSettingPageProps = Omit<WithPolicyAndFullscreenLoadingProps, 'route'> &
    PlatformStackScreenProps<SettingsNavigatorParamList, typeof SCREENS.WORKSPACE.MEMBER_TRAVEL_ACCESS>;

function WorkspaceMemberTravelSettingPage({policy, route}: WorkspaceMemberTravelSettingPageProps) {
    const policyID = route.params.policyID;
    const accountID = Number(route.params.accountID);
    const styles = useThemeStyles();
    const {translate} = useLocalize();
    const {isBetaEnabled} = usePermissions();

    const [memberLoginFromDetails] = usePersonalDetail(accountID, loginSelector);
    const memberLogin = memberLoginFromDetails ?? getMemberLoginByAccountID(policy, accountID);
    const member = {email: memberLogin, accountID};
    // The server doesn't know an accountID the app generated for an invite, which a direct link can still hold after the invite syncs. Requiring the login from personal
    // details also covers an invite sent to a secondary login, where the policy lookup returns the primary login the accountID wasn't generated from.
    const canChangeTravelSetting =
        canChangeMemberTravelAccess(policy, policy?.employeeList?.[memberLogin], isBetaEnabled(CONST.BETAS.TRAVEL_MEMBER_ACCESS)) &&
        !!memberLoginFromDetails &&
        !isAccountIDGeneratedFromLogin(accountID, memberLogin);
    const canUseTravel = canMemberUseTravel(policy, memberLogin);

    const navigateBackToDetails = () => {
        Navigation.goBack(ROUTES.WORKSPACE_MEMBER_DETAILS.getRoute(policyID, accountID));
    };

    const changeTravelAccess = ({value}: TravelMemberOption) => {
        if (!canChangeTravelSetting) {
            return false;
        }
        setPolicyTravelMemberAccess(policy, [member], value);
        navigateBackToDetails();
    };
    const draft = useAccountingSelectionDraft(getTravelMemberAccessOptions(translate, canUseTravel), changeTravelAccess);

    return (
        <AccessOrNotFoundWrapper
            policyID={policyID}
            policyFeature={CONST.POLICY.POLICY_FEATURE.MEMBERS}
            policyFeatureAccess={CONST.POLICY.POLICY_FEATURE_ACCESS.WRITE}
            shouldBeBlocked={!canChangeTravelSetting}
        >
            <ScreenWrapper
                testID="WorkspaceMemberTravelSettingPage"
                enableEdgeToEdgeBottomSafeAreaPadding
            >
                <Header>
                    <Header.BackButton onPress={navigateBackToDetails} />
                    <Header.Title title={translate('workspace.moreFeatures.travel.members.travelAccess')} />
                </Header>
                <View style={[styles.flex1]}>
                    <SelectionList
                        ListItem={SingleSelectListItem}
                        data={draft.data}
                        onSelectRow={draft.selectRow}
                        confirmButtonOptions={draft.confirmButtonOptions}
                        shouldUpdateFocusedIndex
                        alternateNumberOfSupportedLines={2}
                        disableKeyboardShortcuts
                        addBottomSafeAreaPadding
                    />
                </View>
            </ScreenWrapper>
        </AccessOrNotFoundWrapper>
    );
}

export default withPolicyAndFullscreenLoading(WorkspaceMemberTravelSettingPage);
