import Button from '@components/Button';
import FixedFooter from '@components/FixedFooter';
import Header from '@components/Header';
import ScreenWrapper from '@components/ScreenWrapper';
import SelectionList from '@components/SelectionList';
import SingleSelectListItem from '@components/SelectionList/ListItem/SingleSelectListItem';
import type {ListItem} from '@components/SelectionList/types';
import Text from '@components/Text';

import useCurrentUserPersonalDetails from '@hooks/useCurrentUserPersonalDetails';
import useDynamicBackPath from '@hooks/useDynamicBackPath';
import useGoBackIfFocused from '@hooks/useGoBackIfFocused';
import useLocalize from '@hooks/useLocalize';
import useOnyx from '@hooks/useOnyx';
import usePermissions from '@hooks/usePermissions';
import usePersonalDetailByLogin from '@hooks/usePersonalDetailByLogin';
import {usePersonalDetail, usePersonalDetailsByIDs} from '@hooks/usePersonalDetails';
import useThemeStyles from '@hooks/useThemeStyles';

import {setEmployeeWorkArrangement} from '@libs/actions/Policy/DistanceRate';
import {setWorkspaceInviteWorkArrangementDraft} from '@libs/actions/Policy/Member';
import type {PlatformStackScreenProps} from '@libs/Navigation/PlatformStackNavigation/types';
import type {SettingsNavigatorParamList} from '@libs/Navigation/types';
import {canMemberWrite, isMemberInHomeAndOfficeWorkspace} from '@libs/PolicyUtils';
import {getEffectiveWorkArrangement, getMemberLoginByAccountID, getWorkArrangementLabel} from '@libs/WorkArrangementUtils';

import AccessOrNotFoundWrapper from '@pages/workspace/AccessOrNotFoundWrapper';
import withPolicyAndFullscreenLoading from '@pages/workspace/withPolicyAndFullscreenLoading';
import type {WithPolicyAndFullscreenLoadingProps} from '@pages/workspace/withPolicyAndFullscreenLoading';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import ROUTES, {DYNAMIC_ROUTES} from '@src/ROUTES';
import SCREENS from '@src/SCREENS';
import {loginSelector} from '@src/selectors/PersonalDetails';

import React, {useState} from 'react';
import {View} from 'react-native';

type WorkArrangementOption = ListItem & {
    /** Whether selecting this option sets the member to office-based. */
    value: boolean;
    /** The localized label shown for this work arrangement. */
    text: string;
    /** The localized description shown beneath the label. */
    alternateText: string;
    /** Whether this option matches the member's current work arrangement. */
    isSelected: boolean;
};

type WorkArrangementPageProps = Omit<WithPolicyAndFullscreenLoadingProps, 'route'> &
    (
        | PlatformStackScreenProps<SettingsNavigatorParamList, typeof SCREENS.WORKSPACE.MEMBER_WORK_ARRANGEMENT>
        | PlatformStackScreenProps<SettingsNavigatorParamList, typeof SCREENS.WORKSPACE.INVITE_WORK_ARRANGEMENT>
    );

function WorkArrangementPage({policy, route}: WorkArrangementPageProps) {
    const isInviteFlow = route.name === SCREENS.WORKSPACE.INVITE_WORK_ARRANGEMENT;
    const inviteBackPath = useDynamicBackPath(DYNAMIC_ROUTES.WORKSPACE_INVITE_WORK_ARRANGEMENT.path, isInviteFlow);
    const policyID = route.params.policyID;
    const styles = useThemeStyles();
    const goBackIfFocused = useGoBackIfFocused();
    const {translate} = useLocalize();
    const {login: currentUserLogin = ''} = useCurrentUserPersonalDetails();
    const {isBetaEnabled} = usePermissions();
    const isWorkArrangementBetaEnabled = isBetaEnabled(CONST.BETAS.COMMUTER_EXCLUSIONS_ARRANGEMENTS);

    const [inviteWorkArrangementDraft] = useOnyx(`${ONYXKEYS.COLLECTION.WORKSPACE_INVITE_WORK_ARRANGEMENT_DRAFT}${policyID}`);
    // Only an existing member has an account ID here. The invite flow reads its own arrangement draft and never looks up a member.
    const accountID = route.name === SCREENS.WORKSPACE.MEMBER_WORK_ARRANGEMENT ? Number(route.params.accountID) : CONST.DEFAULT_NUMBER_ID;
    const [memberLoginFromDetails] = usePersonalDetail(accountID, loginSelector);
    const memberLogin = memberLoginFromDetails ?? getMemberLoginByAccountID(policy, accountID);
    const member = policy?.employeeList?.[memberLogin];
    const memberPersonalDetails = usePersonalDetailByLogin(memberLogin);
    const memberAccountID = memberPersonalDetails?.accountID ?? accountID;
    const [personalDetails] = usePersonalDetailsByIDs([memberAccountID]);
    const canWriteMembers = canMemberWrite(policy, currentUserLogin, CONST.POLICY.POLICY_FEATURE.MEMBERS);
    const isHomeAndOfficeWorkspace = policy?.commuterExclusions?.method === CONST.POLICY.COMMUTER_EXCLUSION_METHOD.HOME_AND_OFFICE;
    const canAccessWorkArrangementPage =
        canWriteMembers && isWorkArrangementBetaEnabled && isHomeAndOfficeWorkspace && (isInviteFlow || isMemberInHomeAndOfficeWorkspace(policy, memberLogin));

    // The member-level setting wins; otherwise use the workspace default and the server's office-based fallback.
    const currentIsOffice = getEffectiveWorkArrangement(isInviteFlow ? inviteWorkArrangementDraft : member?.hasOfficeWorkArrangement, policy?.commuterExclusions?.isOfficeWorkArrangement);
    const [chosenIsOffice, setChosenIsOffice] = useState<boolean>();
    const isOffice = chosenIsOffice ?? currentIsOffice;

    const navigateBackToDetails = () => {
        if (isInviteFlow) {
            goBackIfFocused(inviteBackPath);
            return;
        }
        goBackIfFocused(ROUTES.WORKSPACE_MEMBER_DETAILS.getRoute(policyID, memberAccountID));
    };

    const changeWorkArrangement = () => {
        if (!canAccessWorkArrangementPage) {
            return;
        }
        // Preserve inheritance from the workspace default when the effective arrangement is unchanged.
        if (isOffice !== currentIsOffice) {
            if (isInviteFlow) {
                setWorkspaceInviteWorkArrangementDraft(policyID, isOffice);
            } else {
                setEmployeeWorkArrangement(policy, [memberAccountID], isOffice, personalDetails);
            }
        }
        navigateBackToDetails();
    };

    const options: WorkArrangementOption[] = [
        {
            value: true,
            text: getWorkArrangementLabel(translate, true),
            alternateText: translate('workspace.people.workArrangementPage.optionOfficeBasedHelp'),
            isSelected: isOffice,
            keyForList: 'office-based',
        },
        {
            value: false,
            text: getWorkArrangementLabel(translate, false),
            alternateText: translate('workspace.people.workArrangementPage.optionNoRegularWorkspaceHelp'),
            isSelected: !isOffice,
            keyForList: 'no-regular-workspace',
        },
    ];

    return (
        <AccessOrNotFoundWrapper
            policyID={policyID}
            policyFeature={CONST.POLICY.POLICY_FEATURE.MEMBERS}
            policyFeatureAccess={CONST.POLICY.POLICY_FEATURE_ACCESS.WRITE}
            shouldBeBlocked={!canAccessWorkArrangementPage}
        >
            <ScreenWrapper
                testID="WorkArrangementPage"
                enableEdgeToEdgeBottomSafeAreaPadding
            >
                <Header>
                    <Header.BackButton onPress={navigateBackToDetails} />
                    <Header.Title title={translate('workspace.people.workArrangementPage.title')} />
                </Header>
                <View style={[styles.flex1]}>
                    <SelectionList
                        ListItem={SingleSelectListItem}
                        data={options}
                        onSelectRow={({value}) => setChosenIsOffice(value)}
                        shouldUpdateFocusedIndex
                        alternateNumberOfSupportedLines={2}
                        disableKeyboardShortcuts
                    />
                    <View style={[styles.ph5, styles.pb5]}>
                        <Text style={[styles.textLabelSupporting]}>{translate('workspace.people.workArrangementPage.futureOnlyNote')}</Text>
                    </View>
                </View>
                <FixedFooter addBottomSafeAreaPadding>
                    <Button
                        sentryLabel={CONST.SENTRY_LABEL.WORKSPACE.MEMBERS.DETAILS_WORK_ARRANGEMENT_CONFIRM}
                        variant={CONST.BUTTON_VARIANT.SUCCESS}
                        size={CONST.BUTTON_SIZE.LARGE}
                        onPress={changeWorkArrangement}
                        // The invite flow only stores a draft, which is instant
                        shouldShowLoadingImmediatelyOnPress={!isInviteFlow && isOffice !== currentIsOffice}
                    >
                        <Button.KeyboardShortcut />
                        <Button.Text>{translate('common.confirm')}</Button.Text>
                    </Button>
                </FixedFooter>
            </ScreenWrapper>
        </AccessOrNotFoundWrapper>
    );
}

export default withPolicyAndFullscreenLoading(WorkArrangementPage);
