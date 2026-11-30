import isSidePanelReportSupported from '@components/SidePanel/isSidePanelReportSupported';

import {createWorkspace, generateDefaultWorkspaceName, generatePolicyID} from '@libs/actions/Policy/Policy';
import {completeOnboarding, extractRHPVariantFromResponse} from '@libs/actions/Report';
import {joinAccountingIntegrationWaitlist, joinIntegrationWaitlist} from '@libs/actions/User';
import {setOnboardingAdminsChatReportID, setOnboardingPolicyID} from '@libs/actions/Welcome';
import type {OnboardingFeatureMapItem} from '@libs/actions/Welcome/OnboardingFeatures';
import type {OnboardingAccountingWaitlist} from '@libs/IntegrationWaitlistUtils';
import {getIntegrationWaitlistField, isOnboardingAccountingWaitlist, isWaitlistIntegration} from '@libs/IntegrationWaitlistUtils';
import Log from '@libs/Log';
import {navigateAfterOnboardingWithMicrotaskQueue} from '@libs/navigateAfterOnboarding';
import TransitionTracker from '@libs/Navigation/TransitionTracker';
import {isGroupPolicy, isPolicyAdmin} from '@libs/PolicyUtils';

import CONST from '@src/CONST';
import type {OnboardingAccounting} from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';

import {hasSeenTourSelector} from '@selectors/Onboarding';
import {useState} from 'react';
import Onyx from 'react-native-onyx';

import useActivePolicy from './useActivePolicy';
import useCurrentUserPersonalDetails from './useCurrentUserPersonalDetails';
import useDelegateAccountID from './useDelegateAccountID';
import useHasActiveAdminPolicies from './useHasActiveAdminPolicies';
import useHasOwnedPaidPolicy from './useHasOwnedPaidPolicy';
import useIsAnonymousUser from './useIsAnonymousUser';
import useLastWorkspaceNumber from './useLastWorkspaceNumber';
import useLocalize from './useLocalize';
import useOnboardingMessages from './useOnboardingMessages';
import useOnyx from './useOnyx';
import usePermissions from './usePermissions';
import useResponsiveLayout from './useResponsiveLayout';

type CompleteOnboardingParams = {
    featuresMap: OnboardingFeatureMapItem[];
    userReportedIntegration?: OnboardingAccounting;
    userReportedIntegrationName?: string;
    /** Only explicitly selected catalog waitlist choices opt the user in; custom software text does not. */
    waitlistConnectionName?: OnboardingAccountingWaitlist;
};

function useCompleteOnboarding() {
    // We need to use isSmallScreenWidth, see navigateAfterOnboarding function comment
    // eslint-disable-next-line rulesdir/prefer-shouldUseNarrowLayout-instead-of-isSmallScreenWidth
    const {isSmallScreenWidth} = useResponsiveLayout();
    const {translate} = useLocalize();
    const {onboardingMessages} = useOnboardingMessages();
    const currentUserPersonalDetails = useCurrentUserPersonalDetails();
    const delegateAccountID = useDelegateAccountID();
    const {isBetaEnabled} = usePermissions();
    const activePolicy = useActivePolicy();
    const hasActiveAdminPolicies = useHasActiveAdminPolicies();
    const hasOwnedPaidPolicy = useHasOwnedPaidPolicy();
    const lastWorkspaceNumber = useLastWorkspaceNumber();

    const [onboardingPurposeSelected] = useOnyx(ONYXKEYS.ONBOARDING_PURPOSE_SELECTED);
    const [onboardingPolicyID] = useOnyx(ONYXKEYS.ONBOARDING_POLICY_ID);
    const [onboardingAdminsChatReportID] = useOnyx(ONYXKEYS.ONBOARDING_ADMINS_CHAT_REPORT_ID);
    const [onboardingCompanySize] = useOnyx(ONYXKEYS.ONBOARDING_COMPANY_SIZE);
    const [introSelected] = useOnyx(ONYXKEYS.NVP_INTRO_SELECTED);
    const [isSelfTourViewed] = useOnyx(ONYXKEYS.NVP_ONBOARDING, {selector: hasSeenTourSelector});
    const [conciergeReportID = ''] = useOnyx(ONYXKEYS.CONCIERGE_REPORT_ID);
    const [conciergeChat] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT}${conciergeReportID}`);
    const [adminsChatReport] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT}${onboardingAdminsChatReportID}`);
    const [allPolicies] = useOnyx(ONYXKEYS.COLLECTION.POLICY);
    const [reportNameValuePairs] = useOnyx(ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS);
    const isAnonymousUser = useIsAnonymousUser();
    const [isLoading, setIsLoading] = useState(false);

    const groupPolicy = Object.values(allPolicies ?? {}).find((policy) => isGroupPolicy(policy) && isPolicyAdmin(policy, currentUserPersonalDetails.email));

    const completeOnboardingFlow = async ({featuresMap, userReportedIntegration, userReportedIntegrationName, waitlistConnectionName}: CompleteOnboardingParams) => {
        if (!onboardingPurposeSelected || !onboardingCompanySize) {
            return;
        }

        try {
            setIsLoading(true);

            const shouldCreateWorkspace = !onboardingPolicyID && !groupPolicy;
            const isAccountingEnabled = featuresMap.some((feature) => feature.id === CONST.POLICY.MORE_FEATURES.ARE_CONNECTIONS_ENABLED && feature.enabled);
            const resolvedIntegration = isAccountingEnabled ? userReportedIntegration : undefined;
            const resolvedIntegrationName = resolvedIntegration === 'other' ? userReportedIntegrationName : undefined;
            const email = currentUserPersonalDetails.email ?? '';
            // Read signup state before workspace creation writes, so repeated completion attempts don't duplicate confirmed or queued membership.
            const waitlist =
                isAccountingEnabled && resolvedIntegration === 'other' && waitlistConnectionName && isOnboardingAccountingWaitlist(waitlistConnectionName)
                    ? waitlistConnectionName
                    : undefined;
            const waitlistState = waitlist
                ? await Onyx.multiGet([
                      ONYXKEYS.ACCOUNT,
                      ONYXKEYS.NVP_ODOO_WAITLIST,
                      ONYXKEYS.NVP_EXACT_ONLINE_WAITLIST,
                      ONYXKEYS.NVP_ACCOUNTING_INTEGRATION_WAITLIST,
                      ONYXKEYS.ACCOUNTING_INTEGRATION_WAITLIST_REQUESTS,
                  ])
                : undefined;

            const {adminsChatReportID, policyID} = shouldCreateWorkspace
                ? createWorkspace({
                      policyOwner: undefined,
                      makeMeAdmin: true,
                      policyName: generateDefaultWorkspaceName(email, currentUserPersonalDetails.displayName, lastWorkspaceNumber, translate),
                      policyID: generatePolicyID(),
                      engagementChoice: CONST.ONBOARDING_CHOICES.MANAGE_TEAM,
                      currency: currentUserPersonalDetails?.localCurrencyCode ?? '',
                      file: undefined,
                      shouldAddOnboardingTasks: false,
                      companySize: onboardingCompanySize,
                      userReportedIntegration: resolvedIntegration,
                      userReportedIntegrationName: resolvedIntegrationName,
                      featuresMap,
                      introSelected,
                      activePolicy,
                      currentUserAccountIDParam: currentUserPersonalDetails.accountID,
                      currentUserEmailParam: email,
                      shouldAddGuideWelcomeMessage: false,
                      isSelfTourViewed,
                      hasActiveAdminPolicies,
                      hasOwnedPaidPolicy,
                      conciergeChat,
                      delegateAccountID,
                  })
                : {adminsChatReportID: onboardingAdminsChatReportID ?? groupPolicy?.chatReportIDAdmins?.toString(), policyID: onboardingPolicyID ?? groupPolicy?.id};

            if (shouldCreateWorkspace) {
                setOnboardingAdminsChatReportID(adminsChatReportID);
                setOnboardingPolicyID(policyID);
            }

            if (waitlist && waitlistState) {
                const [account, odooWaitlist, exactOnlineWaitlist, accountingWaitlist, requests] = waitlistState;
                // Queue signup after workspace creation and before completion/navigation. Existing actions own retries and server-confirmed membership.
                if (isWaitlistIntegration(waitlist)) {
                    const isJoined = waitlist === CONST.POLICY.CONNECTIONS.NAME.ODOO ? odooWaitlist : exactOnlineWaitlist;
                    const isPending = account?.pendingFields?.[getIntegrationWaitlistField(waitlist)];
                    if (!isJoined && !isPending) {
                        joinIntegrationWaitlist(waitlist);
                    }
                } else if (policyID) {
                    const isJoined = accountingWaitlist?.some((entry) => entry.policyID === policyID && entry.connectionName === waitlist);
                    const isPending = requests?.[policyID]?.[waitlist]?.pendingAction;
                    if (!isJoined && !isPending) {
                        joinAccountingIntegrationWaitlist(policyID, waitlist);
                    }
                }
            }

            const response = await completeOnboarding({
                engagementChoice: onboardingPurposeSelected,
                onboardingMessage: onboardingMessages[onboardingPurposeSelected],
                adminsChatReportID,
                onboardingPolicyID: policyID,
                companySize: onboardingCompanySize,
                userReportedIntegration: resolvedIntegration,
                userReportedIntegrationName: resolvedIntegrationName,
                firstName: currentUserPersonalDetails?.firstName,
                lastName: currentUserPersonalDetails?.lastName,
                selectedInterestedFeatures: featuresMap.filter((feature) => feature.enabled).map((feature) => feature.id),
                shouldWaitForRHPVariantInitialization: isSidePanelReportSupported,
                introSelected,
                isSelfTourViewed,
                conciergeChat,
                adminsChatReport,
                currentUserAccountID: currentUserPersonalDetails.accountID,
                delegateAccountID,
            });
            const rhpVariant = isSidePanelReportSupported ? extractRHPVariantFromResponse(response) : undefined;

            TransitionTracker.runAfterTransitions({
                callback: () => {
                    setOnboardingAdminsChatReportID();
                    setOnboardingPolicyID();
                },
                waitForUpcomingTransition: true,
            });

            navigateAfterOnboardingWithMicrotaskQueue(
                isSmallScreenWidth,
                isBetaEnabled(CONST.BETAS.DEFAULT_ROOMS),
                conciergeReportID,
                reportNameValuePairs,
                isAnonymousUser,
                policyID,
                adminsChatReportID,
                (currentUserPersonalDetails.email ?? '').includes('+'),
                {
                    variantOverride: rhpVariant,
                },
            );
        } catch (error) {
            Log.warn('[useCompleteOnboarding] Error completing onboarding', {error});
            setIsLoading(false);
            return;
        }

        setIsLoading(false);
    };

    return {completeOnboardingFlow, isLoading};
}

export default useCompleteOnboarding;
