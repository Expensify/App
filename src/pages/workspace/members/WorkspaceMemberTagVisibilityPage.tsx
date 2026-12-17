/**
 * Lets a workspace admin choose which of one tag list's enabled tags a member can use, from that member's details
 * page. Saving replaces the member's allowed tags in that list with the checked ones.
 */
import ActivityIndicator from '@components/ActivityIndicator';
import HeaderWithBackButtonAndTitle from '@components/Header/composed/HeaderWithBackButtonAndTitle';
import ScreenWrapper from '@components/ScreenWrapper';

import useLoadPolicyTags from '@hooks/useLoadPolicyTags';
import useLocalize from '@hooks/useLocalize';
import useOnyx from '@hooks/useOnyx';
import usePermissions from '@hooks/usePermissions';
import {usePersonalDetailsByLogins} from '@hooks/usePersonalDetailByLogin';
import usePolicyFeatureWriteAccess from '@hooks/usePolicyFeatureWriteAccess';
import useThemeStyles from '@hooks/useThemeStyles';

import {setPolicyMemberTagVisibility} from '@libs/actions/Policy/Tag';
import {hasSameNames} from '@libs/MemberVisibilityUtils';
import Navigation from '@libs/Navigation/Navigation';
import type {PlatformStackScreenProps} from '@libs/Navigation/PlatformStackNavigation/types';
import type {SettingsNavigatorParamList} from '@libs/Navigation/types';
import {getCleanedTagName, getMemberAccountIDsForWorkspace, getMemberVisibleTagNames, getTagListEntryByOrderWeight, hasDependentTags, isControlPolicy} from '@libs/PolicyUtils';
import {cancelSpan, endSpan} from '@libs/telemetry/activeSpans';

import AccessOrNotFoundWrapper from '@pages/workspace/AccessOrNotFoundWrapper';
import withPolicyAndFullscreenLoading from '@pages/workspace/withPolicyAndFullscreenLoading';
import type {WithPolicyAndFullscreenLoadingProps} from '@pages/workspace/withPolicyAndFullscreenLoading';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import ROUTES from '@src/ROUTES';
import type SCREENS from '@src/SCREENS';

import policyTagsVisibilitySelector from '@selectors/PolicyTags';
import React, {useEffect, useState} from 'react';
import {View} from 'react-native';

import MemberVisibilitySelectionList from './MemberVisibilitySelectionList';

type WorkspaceMemberTagVisibilityPageProps = Omit<WithPolicyAndFullscreenLoadingProps, 'route'> &
    PlatformStackScreenProps<SettingsNavigatorParamList, typeof SCREENS.WORKSPACE.MEMBER_DETAILS_TAG_VISIBILITY>;

function WorkspaceMemberTagVisibilityPage({policy, route}: WorkspaceMemberTagVisibilityPageProps) {
    const accountID = Number(route.params.accountID);
    const orderWeight = Number(route.params.orderWeight);
    const policyID = route.params.policyID;
    const styles = useThemeStyles();
    const {translate} = useLocalize();
    const {isBetaEnabled} = usePermissions();
    const {canWrite: canWriteTags} = usePolicyFeatureWriteAccess(policy, CONST.POLICY.POLICY_FEATURE.TAGS);
    const employeeLogins = Object.keys(policy?.employeeList ?? {});
    const employeePersonalDetails = usePersonalDetailsByLogins(employeeLogins);
    const memberLogin = employeeLogins.find((login) => employeePersonalDetails[login]?.accountID === accountID);

    const [policyTags] = useOnyx(`${ONYXKEYS.COLLECTION.POLICY_TAGS}${policyID}`, {selector: policyTagsVisibilitySelector});
    const {isLoadingCompletePolicyTags} = useLoadPolicyTags(policyID);

    // The spinner only shows until the tags first load. A later read, such as the one on reconnect, keeps the list on
    // screen, since swapping it for a spinner would drop the checks the admin hasn't saved yet.
    const [hasLoadedTags, setHasLoadedTags] = useState(!isLoadingCompletePolicyTags);
    if (!hasLoadedTags && !isLoadingCompletePolicyTags) {
        setHasLoadedTags(true);
    }

    const tagList = getTagListEntryByOrderWeight(policyTags, orderWeight)?.[1];
    const tagListName = getCleanedTagName(tagList?.name ?? '');
    const enabledTags = Object.values(tagList?.tags ?? {}).filter((tag) => tag.enabled);

    // An unrestricted member sees every enabled tag, so every row starts checked
    const memberVisibleTags = getMemberVisibleTagNames(tagList, accountID);

    const backToRoute = ROUTES.WORKSPACE_MEMBER_DETAILS.getRoute(policyID, accountID);

    useEffect(() => {
        if (!hasLoadedTags) {
            return;
        }
        endSpan(CONST.TELEMETRY.SPAN_OPEN_MEMBER_TAG_VISIBILITY);
    }, [hasLoadedTags]);

    // A no-op once the span has ended, so this only cancels it when the admin leaves before the list renders.
    useEffect(() => () => cancelSpan(CONST.TELEMETRY.SPAN_OPEN_MEMBER_TAG_VISIBILITY), []);

    const saveTagVisibility = (tagsToSave: string[]) => {
        if (!hasSameNames(tagsToSave, memberVisibleTags) && memberLogin) {
            const policyMemberAccountIDs = Object.values(getMemberAccountIDsForWorkspace(policy?.employeeList, employeePersonalDetails, true, false));
            setPolicyMemberTagVisibility(policyID, [accountID], orderWeight, tagsToSave, policyTags, policyMemberAccountIDs, [memberLogin]);
        }
        Navigation.goBack(backToRoute, {shouldSkipFocusRestore: true});
    };

    return (
        <AccessOrNotFoundWrapper
            policyID={policyID}
            policyFeature={CONST.POLICY.POLICY_FEATURE.MEMBERS}
            policyFeatureAccess={CONST.POLICY.POLICY_FEATURE_ACCESS.WRITE}
            shouldBeBlocked={
                !isBetaEnabled(CONST.BETAS.TAG_VISIBILITY) ||
                !isControlPolicy(policy) ||
                !policy?.areTagsEnabled ||
                !canWriteTags ||
                hasDependentTags(policy, policyTags) ||
                (hasLoadedTags && !tagList) ||
                !memberLogin
            }
        >
            <ScreenWrapper
                testID="WorkspaceMemberTagVisibilityPage"
                shouldEnableMaxHeight
                offlineIndicatorStyle={styles.mtAuto}
                includeSafeAreaPaddingBottom
            >
                <HeaderWithBackButtonAndTitle
                    title={tagListName ? translate('workspace.people.tagVisibility', tagListName) : ''}
                    onBackButtonPress={() => Navigation.goBack(backToRoute)}
                />
                {hasLoadedTags ? (
                    <MemberVisibilitySelectionList
                        options={enabledTags.map((tag) => ({value: tag.name, text: getCleanedTagName(tag.name)}))}
                        initialSelectedValues={memberVisibleTags}
                        onSave={saveTagVisibility}
                        requiredModalTitle={translate('workspace.people.tagVisibilityRequiredModal.title')}
                        requiredModalDescription={translate('workspace.people.tagVisibilityRequiredModal.description', tagListName)}
                        sentryLabel={CONST.SENTRY_LABEL.WORKSPACE.MEMBERS.TAG_VISIBILITY_SAVE}
                    />
                ) : (
                    <View style={[styles.flex1, styles.justifyContentCenter, styles.alignItemsCenter]}>
                        <ActivityIndicator size={CONST.ACTIVITY_INDICATOR_SIZE.LARGE} />
                    </View>
                )}
            </ScreenWrapper>
        </AccessOrNotFoundWrapper>
    );
}

export default withPolicyAndFullscreenLoading(WorkspaceMemberTagVisibilityPage);
