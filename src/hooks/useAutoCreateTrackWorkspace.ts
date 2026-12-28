import Log from '@libs/Log';
import {navigateAfterOnboardingWithMicrotaskQueue} from '@libs/navigateAfterOnboarding';
import {createDisplayName} from '@libs/PersonalDetailsUtils';
import {isPaidGroupPolicy, isPolicyAdmin} from '@libs/PolicyUtils';

import {createWorkspace, generateDefaultWorkspaceName, generatePolicyID} from '@userActions/Policy/Policy';
import {completeOnboarding} from '@userActions/Report';
import {setOnboardingAdminsChatReportID, setOnboardingPolicyID} from '@userActions/Welcome';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {OnboardingPurpose, Policy} from '@src/types/onyx';

import type {OnyxCollection} from 'react-native-onyx';

import {useCallback, useMemo} from 'react';
import Onyx from 'react-native-onyx';

import useDelegateAccountID from './useDelegateAccountID';
import useIsAnonymousUser from './useIsAnonymousUser';
import useOnboardingWorkspaceCreationState from './useOnboardingWorkspaceCreationState';
import useOnyx from './useOnyx';
import usePermissions from './usePermissions';

/**
 * Hook that provides a function to auto-create a workspace for Track (PERSONAL_SPEND)
 * users during onboarding and complete the onboarding flow.
 *
 * Shared by BaseOnboardingPersonalDetails, BaseOnboardingPurpose and BaseOnboardingPersonalTrackGoal.
 */
function useAutoCreateTrackWorkspace() {
    const {
        onboardingPolicyID,
        onboardingAdminsChatReportID,
        introSelected,
        isSelfTourViewed,
        currentUserEmail,
        currentUserAccountID,
        localCurrencyCode,
        activePolicy,
        translate,
        formatPhoneNumber,
        isRestrictedPolicyCreation,
        hasActiveAdminPolicies,
        hasOwnedPaidPolicy,
        onboardingMessages,
        lastWorkspaceNumber,
        shouldUseNarrowLayout,
    } = useOnboardingWorkspaceCreationState();

    const paidGroupPolicySelector = useMemo(
        () => (policies: OnyxCollection<Policy>) => Object.values(policies ?? {}).some((policy) => isPaidGroupPolicy(policy) && isPolicyAdmin(policy, currentUserEmail)),
        [currentUserEmail],
    );
    const [hasPaidGroupAdminPolicy] = useOnyx(ONYXKEYS.COLLECTION.POLICY, {selector: paidGroupPolicySelector});

    const [conciergeChatReportID = ''] = useOnyx(ONYXKEYS.CONCIERGE_REPORT_ID);
    const [selfDMReportID] = useOnyx(ONYXKEYS.SELF_DM_REPORT_ID);
    const [selfDMReport] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT}${selfDMReportID}`);
    const [reportNameValuePairs] = useOnyx(ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS);
    const isAnonymousUser = useIsAnonymousUser();
    const {isBetaEnabled} = usePermissions();
    const delegateAccountID = useDelegateAccountID();

    const autoCreateTrackWorkspace = useCallback(
        async (firstName: string, lastName: string, onboardingPurposeSelected: OnboardingPurpose, personalTrackGoalOverride?: string) => {
            const [onboardingPersonalTrackGoal, onboardingValues, conciergeChat, firstDayFreeTrial, lastDayFreeTrial] = await Onyx.multiGet([
                ONYXKEYS.ONBOARDING_PERSONAL_TRACK_GOAL,
                ONYXKEYS.NVP_ONBOARDING,
                `${ONYXKEYS.COLLECTION.REPORT}${conciergeChatReportID}`,
                ONYXKEYS.NVP_FIRST_DAY_FREE_TRIAL,
                ONYXKEYS.NVP_LAST_DAY_FREE_TRIAL,
            ]);
            const mergedAccountConciergeReportID = !onboardingValues?.shouldRedirectToClassicAfterMerge && onboardingValues?.shouldValidate ? conciergeChatReportID : undefined;
            const shouldCreateWorkspace = !isRestrictedPolicyCreation && !onboardingPolicyID && !hasPaidGroupAdminPolicy;
            const displayName = createDisplayName(currentUserEmail, {firstName, lastName}, formatPhoneNumber);
            // A caller that has just chosen the goal passes it explicitly, and it wins over the stored one.
            const personalTrackGoal = personalTrackGoalOverride ?? onboardingPersonalTrackGoal;

            const engagementChoice =
                onboardingPurposeSelected === CONST.ONBOARDING_CHOICES.TRACK_PERSONAL ? CONST.ONBOARDING_CHOICES.TRACK_PERSONAL : CONST.ONBOARDING_CHOICES.TRACK_WORKSPACE;

            const {adminsChatReportID: newAdminsChatReportID, policyID: newPolicyID} = shouldCreateWorkspace
                ? createWorkspace({
                      policyOwner: undefined,
                      makeMeAdmin: true,
                      policyName: generateDefaultWorkspaceName(currentUserEmail, displayName, lastWorkspaceNumber, translate),
                      policyID: generatePolicyID(),
                      engagementChoice,
                      currency: localCurrencyCode,
                      file: undefined,
                      shouldAddOnboardingTasks: false,
                      introSelected,
                      activePolicy,
                      conciergeChat,
                      currentUserAccountIDParam: currentUserAccountID,
                      currentUserEmailParam: currentUserEmail,
                      shouldAddGuideWelcomeMessage: false,
                      onboardingPurposeSelected,
                      isSelfTourViewed,
                      hasActiveAdminPolicies,
                      hasOwnedPaidPolicy,
                      personalTrackGoal: onboardingPurposeSelected === CONST.ONBOARDING_CHOICES.TRACK_PERSONAL && !!personalTrackGoal ? personalTrackGoal : undefined,
                      // Home's Getting started section needs the trial start, and nobody waits for the server's answer here.
                      shouldStartFreeTrial: !firstDayFreeTrial && !lastDayFreeTrial,
                      delegateAccountID,
                  })
                : {adminsChatReportID: onboardingAdminsChatReportID, policyID: onboardingPolicyID};

            try {
                // Track users always land on Home, so the request is queued and nobody waits for the server's answer.
                await completeOnboarding({
                    engagementChoice,
                    onboardingMessage: onboardingMessages[engagementChoice],
                    firstName,
                    lastName,
                    adminsChatReportID: newAdminsChatReportID,
                    onboardingPolicyID: newPolicyID,
                    personalTrackGoal: onboardingPurposeSelected === CONST.ONBOARDING_CHOICES.TRACK_PERSONAL && !!personalTrackGoal ? personalTrackGoal : undefined,
                    introSelected,
                    isSelfTourViewed,
                    conciergeChat,
                    selfDMReport,
                    currentUserAccountID,
                    delegateAccountID,
                });
            } catch (error) {
                Log.warn('[useAutoCreateTrackWorkspace] Error completing onboarding', {error});
            } finally {
                setOnboardingAdminsChatReportID();
                setOnboardingPolicyID();

                navigateAfterOnboardingWithMicrotaskQueue(
                    shouldUseNarrowLayout,
                    isBetaEnabled(CONST.BETAS.DEFAULT_ROOMS),
                    conciergeChatReportID,
                    reportNameValuePairs,
                    isAnonymousUser,
                    newPolicyID,
                    mergedAccountConciergeReportID,
                    false,
                    {variantOverride: CONST.ONBOARDING_RHP_VARIANT.TRACK_EXPENSES_WITH_CONCIERGE},
                );
            }
        },
        [
            currentUserEmail,
            currentUserAccountID,
            lastWorkspaceNumber,
            translate,
            formatPhoneNumber,
            isRestrictedPolicyCreation,
            onboardingPolicyID,
            hasPaidGroupAdminPolicy,
            onboardingAdminsChatReportID,
            localCurrencyCode,
            introSelected,
            activePolicy,
            isSelfTourViewed,
            onboardingMessages,
            hasActiveAdminPolicies,
            hasOwnedPaidPolicy,
            shouldUseNarrowLayout,
            isBetaEnabled,
            conciergeChatReportID,
            reportNameValuePairs,
            isAnonymousUser,
            selfDMReport,
            delegateAccountID,
        ],
    );

    return autoCreateTrackWorkspace;
}

export default useAutoCreateTrackWorkspace;
